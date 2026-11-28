// Exporta la figura actual a USDZ para verla en realidad aumentada en iPhone/iPad (AR Quick Look).
// Un USDZ es un ZIP sin compresión, con los datos de cada archivo alineados a 64 bytes, que contiene un .usda.
// parts: [{pos:Float32Array|number[] (triángulos sueltos, x y z...), color:[r,g,b], opacity}]

const CRC_TABLE=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
function crc32(bytes){let c=0xFFFFFFFF;for(let i=0;i<bytes.length;i++)c=CRC_TABLE[(c^bytes[i])&0xFF]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}

function zipStore(files){
  // files: [{name, data:Uint8Array}] → Uint8Array (ZIP «store», datos alineados a 64 bytes)
  const enc=new TextEncoder(),chunks=[],central=[];let offset=0;
  for(const f of files){
    const name=enc.encode(f.name),crc=crc32(f.data),size=f.data.length;
    const headerLen=30+name.length;let pad=(64-((offset+headerLen+4)%64))%64;
    const extraLen=4+pad,h=new DataView(new ArrayBuffer(30));
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0,true);h.setUint16(8,0,true);
    h.setUint16(10,0,true);h.setUint16(12,0x21,true);h.setUint32(14,crc,true);h.setUint32(18,size,true);h.setUint32(22,size,true);
    h.setUint16(26,name.length,true);h.setUint16(28,extraLen,true);
    const extra=new DataView(new ArrayBuffer(extraLen));extra.setUint16(0,0x1986,true);extra.setUint16(2,pad,true);
    chunks.push(new Uint8Array(h.buffer),name,new Uint8Array(extra.buffer),f.data);
    central.push({name,crc,size,offset});
    offset+=30+name.length+extraLen+size;
  }
  const cdStart=offset;
  for(const c of central){
    const h=new DataView(new ArrayBuffer(46));
    h.setUint32(0,0x02014b50,true);h.setUint16(4,20,true);h.setUint16(6,20,true);h.setUint16(8,0,true);h.setUint16(10,0,true);
    h.setUint16(12,0,true);h.setUint16(14,0x21,true);h.setUint32(16,c.crc,true);h.setUint32(20,c.size,true);h.setUint32(24,c.size,true);
    h.setUint16(28,c.name.length,true);h.setUint16(30,0,true);h.setUint16(32,0,true);h.setUint16(34,0,true);h.setUint16(36,0,true);
    h.setUint32(38,0,true);h.setUint32(42,c.offset,true);
    chunks.push(new Uint8Array(h.buffer),c.name);offset+=46+c.name.length;
  }
  const e=new DataView(new ArrayBuffer(22));
  e.setUint32(0,0x06054b50,true);e.setUint16(8,central.length,true);e.setUint16(10,central.length,true);
  e.setUint32(12,offset-cdStart,true);e.setUint32(16,cdStart,true);chunks.push(new Uint8Array(e.buffer));
  const total=chunks.reduce((a,c)=>a+c.length,0),out=new Uint8Array(total);let o=0;for(const c of chunks){out.set(c,o);o+=c.length;}
  return out;
}

function reversed(pos){const out=[];for(let k=0;k+8<pos.length;k+=9)out.push(pos[k],pos[k+1],pos[k+2],pos[k+6],pos[k+7],pos[k+8],pos[k+3],pos[k+4],pos[k+5]);return out;}
const f=v=>Number.isFinite(v)?(+v.toFixed(5)).toString():'0';

export function buildUSDA(parts,{size=.3}={}){
  // Escala: lo más largo de la figura mide «size» metros, apoyada en el suelo (y mínima = 0) y centrada.
  let mn=[Infinity,Infinity,Infinity],mx=[-Infinity,-Infinity,-Infinity];
  for(const p of parts)for(let i=0;i<p.pos.length;i+=3)for(let k=0;k<3;k++){const v=p.pos[i+k];if(!Number.isFinite(v)||Math.abs(v)>1e6)continue;if(v<mn[k])mn[k]=v;if(v>mx[k])mx[k]=v;}
  const ext=Math.max(mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2])||1,s=size/ext,c=[(mn[0]+mx[0])/2,mn[1],(mn[2]+mx[2])/2];
  const mats=[],meshes=[];
  parts.forEach((p,i)=>{
    // Vértices compartidos (por posición) con normales suavizadas: el archivo ocupa varias veces menos
    const map=new Map(),P=[],N=[],idx=[];let side=0;
    const vid=v=>{const k=side+':'+v.map(x=>Math.round(x*1e4)).join(',');let id=map.get(k);if(id===undefined){id=P.length;map.set(k,id);P.push(v);N.push([0,0,0]);}return id;};
    // Superficies abiertas y planos: se duplican las caras al revés para que las dos caras se vean iluminadas
    const dup=p.twoSided&&(p.opacity??1)>=1,src=dup?[...p.pos,...reversed(p.pos)]:p.pos;
    for(let k=0;k+8<src.length;k+=9){
      const tri=[0,3,6].map(o=>[src[k+o],src[k+o+1],src[k+o+2]]);
      if(tri.some(v=>v.some(x=>!Number.isFinite(x)||Math.abs(x)>1e6)))continue;
      const a=tri[0],b=tri[1],cc=tri[2],u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[cc[0]-a[0],cc[1]-a[1],cc[2]-a[2]];
      const n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];
      side=dup&&k>=p.pos.length?1:0;const ids=tri.map(vid);if(ids[0]===ids[1]||ids[1]===ids[2]||ids[0]===ids[2])continue;
      for(const id of ids){N[id][0]+=n[0];N[id][1]+=n[1];N[id][2]+=n[2];}
      idx.push(...ids);
    }
    const pts=P.map(v=>`(${f((v[0]-c[0])*s)}, ${f((v[1]-c[1])*s)}, ${f((v[2]-c[2])*s)})`);
    const nor=N.map(n=>{const L=Math.hypot(...n)||1;return `(${f(n[0]/L)}, ${f(n[1]/L)}, ${f(n[2]/L)})`;});
    if(!pts.length)return;
    const nTri=idx.length/3,col=p.color.map(x=>f(Math.min(1,Math.max(0,x)))).join(', ');
    mats.push(`        def Material "mat${i}"
        {
            token outputs:surface.connect = </Root/Materials/mat${i}/PreviewSurface.outputs:surface>
            def Shader "PreviewSurface"
            {
                uniform token info:id = "UsdPreviewSurface"
                color3f inputs:diffuseColor = (${col})
                float inputs:opacity = ${f(p.opacity??1)}
                float inputs:roughness = 0.55
                float inputs:metallic = 0
                token outputs:surface
            }
        }`);
    meshes.push(`    def Mesh "m${i}" (
        prepend apiSchemas = ["MaterialBindingAPI"]
    )
    {
        uniform bool doubleSided = ${p.twoSided&&!dup?1:0}
        int[] faceVertexCounts = [${new Array(nTri).fill(3).join(', ')}]
        int[] faceVertexIndices = [${idx.join(', ')}]
        point3f[] points = [${pts.join(', ')}]
        normal3f[] normals = [${nor.join(', ')}] (
            interpolation = "vertex"
        )
        uniform token subdivisionScheme = "none"
        rel material:binding = </Root/Materials/mat${i}>
    }`);
  });
  return `#usda 1.0
(
    defaultPrim = "Root"
    metersPerUnit = 1
    upAxis = "Y"
)

def Xform "Root"
{
    def Scope "Materials"
    {
${mats.join('\n')}
    }
${meshes.join('\n')}
}
`;
}

export function buildUSDZ(parts,opts){
  const usda=new TextEncoder().encode(buildUSDA(parts,opts));
  return new Blob([zipStore([{name:'figura.usda',data:usda}])],{type:'model/vnd.usdz+zip'});
}

// Separa una malla de colores por vértice (x y z nx ny nz r g b) en partes de un solo color.
export function splitByColor(data,opacity=1,twoSided=false){
  const groups=new Map();
  for(let k=0;k+26<data.length;k+=27){
    const col=[data[k+6],data[k+7],data[k+8]],key=col.map(x=>Math.round(x*20)).join(',');
    let g=groups.get(key);if(!g){g={pos:[],color:col,opacity,twoSided};groups.set(key,g);}
    for(const o of [0,9,18])g.pos.push(data[k+o],data[k+o+1],data[k+o+2]);
  }
  return [...groups.values()];
}
