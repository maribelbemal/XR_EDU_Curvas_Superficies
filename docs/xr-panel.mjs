import {PRESETS,MODE_LABEL,MODES} from './presets.mjs';
// In-world UI for WebXR. Uses WebGL directly, with no external dependencies.
export const PANEL_W = 0.65;
export const PANEL_H = 0.94;
export const SCREEN_W = 768;
export const SCREEN_H = 1111;

export function clamp(v,lo,hi){return Math.max(lo,Math.min(hi,v));}
export function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
export function rayFromMatrix(m){
  const d=[-m[8],-m[9],-m[10]],len=Math.hypot(...d)||1;
  return {origin:[m[12],m[13],m[14]],dir:d.map(v=>v===0?0:v/len)};
}
export function panelPose(viewerMatrix) {
  const m=viewerMatrix, right=[m[0],m[1],m[2]],up=[m[4],m[5],m[6]],back=[m[8],m[9],m[10]];
  const eye=[m[12],m[13],m[14]];
  const center=eye.map((v,i)=>v-right[i]*0.30-up[i]*0.02-back[i]*1.30);
  return {center,right,up,back};
}
export function menuPositionFromRay(ray,distance=1.2){
  return ray.origin.map((v,i)=>v+ray.dir[i]*distance);
}
export function translatedMenuCenter(center,controllerStart,controllerNow){
  return center.map((v,i)=>v+controllerNow[i]-controllerStart[i]);
}
export function intersectPanel(ray,pose,width=PANEL_W,height=PANEL_H) {
  if(!ray||!pose)return null;
  const diff=ray.origin.map((v,i)=>v-pose.center[i]);
  const rz=dot(ray.dir,pose.back),z=dot(diff,pose.back);
  if(Math.abs(rz)<1e-7)return null;
  const distance=-z/rz;
  if(distance<0.04||distance>5)return null;
  const px=dot(diff,pose.right)+distance*dot(ray.dir,pose.right);
  const py=dot(diff,pose.up)+distance*dot(ray.dir,pose.up);
  if(Math.abs(px)>width/2||Math.abs(py)>height/2)return null;
  return {u:px/width+0.5,v:0.5-py/height,distance,x:(px/width+0.5)*SCREEN_W,y:(0.5-py/height)*SCREEN_H};
}
// Quaternions are [x,y,z,w]. Full controller rotation includes yaw, pitch and roll.
export function normaliseQuat(q){
  const len=Math.hypot(...q)||1;return q.map(v=>v/len);
}
export function quatMultiply(a,b){
  const [x,y,z,w]=a,[u,v,t,r]=b;
  return normaliseQuat([w*u+x*r+y*t-z*v,w*v-x*t+y*r+z*u,w*t+x*v-y*u+z*r,w*r-x*u-y*v-z*t]);
}
export function quatInverse(q){
  const n=q.reduce((v,x)=>v+x*x,0)||1;
  return [-q[0]/n,-q[1]/n,-q[2]/n,q[3]/n];
}
export function quatAxisAngle(axis,angle){
  const n=Math.hypot(...axis)||1,s=Math.sin(angle/2)/n;
  return [axis[0]*s,axis[1]*s,axis[2]*s,Math.cos(angle/2)];
}
export function quaternionFromPose(pose){
  const q=pose?.transform?.orientation;
  return q?[q.x,q.y,q.z,q.w]:null;
}
export function relativeControllerRotation(initial,current,modelAtStart){
  return quatMultiply(quatMultiply(current,quatInverse(initial)),modelAtStart);
}
export function modelXRMatrix(model) {
  const s=model.scale;
  if(model.rotation){
    const [x,y,z,w]=normaliseQuat(model.rotation);
    return new Float32Array([
      s*(1-2*(y*y+z*z)),s*(2*(x*y+z*w)),s*(2*(x*z-y*w)),0,
      s*(2*(x*y-z*w)),s*(1-2*(x*x+z*z)),s*(2*(y*z+x*w)),0,
      s*(2*(x*z+y*w)),s*(2*(y*z-x*w)),s*(1-2*(x*x+y*y)),0,
      model.position[0],model.position[1],model.position[2],1
    ]);
  }
  // Legacy yaw/pitch representation remains available for existing callers.
  const a=model.yaw||0,b=model.pitch||0;
  const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
  return new Float32Array([
    ca*s,0,-sa*s,0,
    sa*sb*s,cb*s,ca*sb*s,0,
    sa*cb*s,-sb*s,ca*cb*s,0,
    model.position[0],model.position[1],model.position[2],1
  ]);
}
function makeShader(gl,type,src){
  const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));
  return s;
}
function rounded(ctx,x,y,w,h,r,fill,stroke){
  ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r);
  ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();
  if(fill){ctx.fillStyle=fill;ctx.fill();}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke();}
}
// Teclado matemático: la fila de variables cambia según el tipo de objeto.
const VARS={scurve:['x','y','z','='],icurve:['x','y','=','k'],explicit:['x','y','A','k'],implicit:['x','y','z','='],parametric:['u','v','a','b'],curve:['t','a','b','c']};
export function mathKeys(mode='explicit'){
  const v=VARS[mode]||VARS.explicit;
  return [
    ['sin(','cos(','tan(','sqrt(','exp(','log('],
    ['7','8','9','(',')','^'],
    ['4','5','6','*','/',v[0]],
    ['1','2','3','+','-',v[1]],
    ['0','.',v[2],v[3],'pi','←']
  ];
}
const LETTER_KEYS=[
  ['a','b','c','d','e','f'],
  ['g','h','i','j','k','l'],
  ['m','n','o','p','q','r'],
  ['s','t','u','v','w','x'],
  ['y','z','A','B','=','←']
];
const COMPONENT_VARS={parametric:'(u, v)',curve:'(t)'};
const FIELD_NAMES={scurve:['F = 0','G = 0']};
const fieldCount=(mode,st)=>st?.fieldNames?.length||(mode==='scurve'?2:3);
const SECTION_TABS={curves:[['icurve','Implícitas'],['curve','Parametrizadas']],surfaces:[['implicit','Implícitas'],['parametric','Parametrizadas']]};
const SECTION_TITLE={curves:'CURVAS',surfaces:'SUPERFICIES'};
const PSUB_BTN=[['general','General'],['revolution','Revolución'],['translation','Traslación'],['ruled','Regladas']];
function wrapLine(t,max=50){const out=[];let s=String(t);while(s.length>max){let k=s.lastIndexOf(', ',max);if(k<max*.5)k=s.lastIndexOf(' ',max);if(k<max*.5)k=max;out.push(s.slice(0,k+1));s='   '+s.slice(k+1).trimStart();}out.push(s);return out;}
export function nextMeshResolution(current,step){
  const n=Math.round((current+step)/5)*5;
  return clamp(n,20,100);
}
const isMulti=mode=>mode==='parametric'||mode==='curve'||mode==='scurve';
export class XRPanel {
  constructor(gl,getState,onCommand) {
    this.gl=gl;this.getState=getState;this.onCommand=onCommand;
    this.page='main';this.editValue='';this.editValues=['','','','','',''];this.editField=0;
    this.keyLayout='math';this.error='';this.dirty=true;
    this.hoverId=null;this.hits=[];this.pose=null;
    this.canvas=document.createElement('canvas');this.canvas.width=SCREEN_W;this.canvas.height=SCREEN_H;
    this.ctx=this.canvas.getContext('2d');
    const vs=makeShader(gl,gl.VERTEX_SHADER,'attribute vec3 aPosition;attribute vec2 aUV;uniform mat4 uMVP;varying vec2 vUV;void main(){gl_Position=uMVP*vec4(aPosition,1.0);vUV=aUV;}');
    const fs=makeShader(gl,gl.FRAGMENT_SHADER,'precision mediump float;varying vec2 vUV;uniform sampler2D uTex;void main(){gl_FragColor=texture2D(uTex,vUV);}');
    this.program=gl.createProgram();gl.attachShader(this.program,vs);gl.attachShader(this.program,fs);gl.linkProgram(this.program);
    if(!gl.getProgramParameter(this.program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(this.program));
    this.attrib={p:gl.getAttribLocation(this.program,'aPosition'),uv:gl.getAttribLocation(this.program,'aUV'),
      mvp:gl.getUniformLocation(this.program,'uMVP'),tex:gl.getUniformLocation(this.program,'uTex')};
    this.quad=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([
      -0.5,-0.5,0,0,0, 0.5,-0.5,0,1,0, -0.5,0.5,0,0,1,
      -0.5,0.5,0,0,1, 0.5,-0.5,0,1,0, 0.5,0.5,0,1,1
    ]),gl.STATIC_DRAW);
    this.texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  }
  // Anchor in room coordinates instead of following the viewer every frame.
  setPose(matrix,force=false){if(!this.pose||force)this.pose=panelPose(matrix);}
  placeAt(center,matrix){
    const view=panelPose(matrix);
    this.pose={...view,center:[...center]};
  }
  moveBy(delta){if(this.pose)this.pose.center=this.pose.center.map((v,i)=>v+delta[i]);}
  hit(ray){
    const v=intersectPanel(ray,this.pose);
    if(!v)return null;
    const item=this.hits.find(b=>v.x>=b.x&&v.x<=b.x+b.w&&v.y>=b.y&&v.y<=b.y+b.h);
    return {...v,id:item?.id??null};
  }
  hover(id){if(id!==this.hoverId){this.hoverId=id;this.dirty=true;}}
  button(id,label,x,y,w,h,accent=false,selected=false) {
    const ctx=this.ctx;this.hits.push({id,x,y,w,h});
    const active=id===this.hoverId;
    rounded(ctx,x,y,w,h,12,active?'#b23a3e':selected?'#9E1F24':accent?'#5e2a2e':'#1d3647',active?'#ffd0d1':selected?'#ff9a9d':accent?'#a5474b':'#426171');
    ctx.fillStyle='#effaff';ctx.textAlign='center';ctx.textBaseline='middle';
    let fs=accent||selected?23:22;const wt=accent||selected?'bold ':'';
    const fits=t=>{ctx.font=wt+fs+'px system-ui, sans-serif';return ctx.measureText(t).width<=w-18;};
    while(!fits(label)&&fs>19)fs--;
    if(!fits(label)&&label.includes(' ')&&h>=44){
      // Etiqueta larga: dos líneas, partiendo por el espacio más cercano al centro
      const sp=[...label.matchAll(/ /g)].map(m=>m.index),k=sp.reduce((a,c)=>Math.abs(c-label.length/2)<Math.abs(a-label.length/2)?c:a);
      const l1=label.slice(0,k),l2=label.slice(k+1);fs=Math.min(fs,20);
      while((!fits(l1)||!fits(l2))&&fs>14)fs--;
      ctx.fillText(l1,x+w/2,y+h/2-fs*.55,w-18);ctx.fillText(l2,x+w/2,y+h/2+fs*.55,w-18);
    }else{
      while(!fits(label)&&fs>15)fs--;
      ctx.fillText(label,x+w/2,y+h/2,w-18);
    }
  }
  text(t,x,y,size=22,color='#c6dbe5',align='left') {
    const ctx=this.ctx;ctx.fillStyle=color;ctx.font=size+'px system-ui,sans-serif';
    ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(t,x,y,SCREEN_W-70);
  }
  adj(label,value,minus,plus,y) {
    this.text(label,40,y+5,19,'#96bac8');
    this.button(minus,'−',40,y+18,115,55);
    this.text(String(value),384,y+47,26,'#e6f7fb','center');
    this.button(plus,'+',613,y+18,115,55);
  }
  back(y=115){this.button('back','‹ Volver al menú',38,y,363,62);}
  info(lines,y,step=33,max=9,bottom=0){
    lines=(lines||[]).filter(Boolean);
    // Si hay muchas líneas (derivadas, valores…), se compactan para que quepan hasta «bottom»
    if(bottom&&lines.length*step>bottom-y){step=Math.max(21,Math.floor((bottom-y)/lines.length));max=Math.floor((bottom-y)/step)+1;}
    const size=Math.min(21,Math.round(step*.72));
    lines.slice(0,max).forEach((l,i)=>this.text(l,44,y+i*step,size,i===0?'#e9fbff':'#bfe0ea'));
  }
  repaint() {
    this.hits=[];
    const ctx=this.ctx;ctx.clearRect(0,0,SCREEN_W,SCREEN_H);
    rounded(ctx,0,0,SCREEN_W,SCREEN_H,26,'rgba(8,25,40,0.96)','#4c7186');
    rounded(ctx,17,17,SCREEN_W-34,80,18,'#ffffff','#CB2C30');
    // Logo XR-EDU (texto en negrita: XR #4659DC, -EDU #B90C64)
    const atHome=this.page==='home',ly=atHome?58:67,lf=atHome?46:38;
    if(!atHome){
      // «‹ Inicio» discreto arriba a la izquierda, encima del logo (como en el ordenador)
      const hov=this.hoverId==='home';
      this.text('‹ Inicio',38,33,18,hov?'#CB2C30':'#8a7c7e');
    }
    ctx.font='bold '+lf+'px Arial, Helvetica, "Liberation Sans", sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';
    ctx.fillStyle='#4659DC';ctx.fillText('XR',38,ly);const wXR=ctx.measureText('XR').width;
    ctx.fillStyle='#B90C64';ctx.fillText('-EDU',38+wXR,ly);const wLogo=wXR+ctx.measureText('-EDU').width;
    const hs=this.getState()||{};
    this.text(atHome?'Curvas y superficies':hs.section==='surfaces'?'Superficies':'Curvas',38+wLogo+24,ly,atHome?27:25,'#9E1F24');
    // «Inicio» y el logo forman una zona amplia que vuelve a la portada (fácil de apuntar con el mando)
    if(!atHome)this.hits.push({id:'home',x:20,y:19,w:wLogo+40,h:77});
    this.text('ARRASTRAR ⇆',714,56,16,'#8a7c7e','right');
    // The heading can be grabbed with the trigger; do not interpret it as a button click.
    this.hits.push({id:'menu-handle',x:17,y:17,w:734,h:81});
    const s=this.getState(),mode=s.mode||'explicit',t=s.tools||{};
    if(this.page==='home'){
      this.text('UNIVERSIDAD DE GRANADA · PID XR-EDU',384,150,20,'#f2b9bb','center');
      this.text('Curvas y superficies',384,205,44,'#ffffff','center');
      this.text('Enrique García | M. Isabel Berenguer',384,248,20,'#f2b9bb','center');
      this.ctx.font='italic 16px system-ui, sans-serif';
      ['Una herramienta que te permitirá ver, recorrer y manipular curvas','y superficies para comprender sus propiedades geométricas.']
        .forEach((l,i)=>{this.ctx.fillStyle='#a9b7bf';this.ctx.textAlign='center';this.ctx.fillText(l,384,276+i*20);});
      this.button('section:curves','CURVAS',59,310,650,250,true,s.section==='curves');
      this.text('implícitas (plano y espacio) · parametrizadas · Frenet',384,505,19,'#e4f2f6','center');
      this.button('section:surfaces','SUPERFICIES',59,600,650,250,true,s.section==='surfaces');
      this.text('implícitas · parametrizadas · revolución · traslación · regladas',384,795,19,'#e4f2f6','center');
      this.button('exit','Salir de realidad mixta',59,920,650,62);
      this.text('Pulsa un botón con el gatillo para entrar',384,1040,18,'#95b1be','center');
    }else if(this.page==='main'){
      const sec=s.section||'curves';
      if(sec==='curves'){
        // Dos columnas: Implícitas / Parametrizadas, cada una con «En el plano» y «En el espacio».
        this.text('CURVAS',42,123,22,'#f2b9bb');
        this.text('IMPLÍCITAS',205,160,18,'#f6c9cb','center');this.text('PARAMETRIZADAS',560,160,18,'#f6c9cb','center');
        const key=mode==='curve'?'curve:'+(s.csub||'space'):mode;
        [['icurve','En el plano · f(x,y)=0',0,0],['scurve','En el espacio · F=0, G=0',0,1],['curve:plane','En el plano · (x, y)(t)',1,0],['curve:space','En el espacio · (x, y, z)(t)',1,1]]
          .forEach(([k,l,c,r])=>this.button('pick:'+k,l,c?391:39,174+r*46,c?337:333,40,false,key===k));
      }else{
        // Superficies: Implícitas (F = 0) | Parametrizadas (general, revolución, traslación, regladas)
        this.text('SUPERFICIES',42,123,22,'#f2b9bb');
        this.text('IMPLÍCITAS',205,160,18,'#f6c9cb','center');this.text('PARAMETRIZADAS',560,160,18,'#f6c9cb','center');
        const key=mode==='parametric'?'param:'+(s.psub||'general'):mode;
        this.button('pick:implicit','F(x, y, z) = 0',39,174,333,86,false,key==='implicit');
        [['general','General φ(u, v)'],['revolution','Revolución'],['translation','Traslación'],['ruled','Regladas']]
          .forEach(([k,l],i)=>this.button('pick:param:'+k,l,391+(i%2)*173,174+Math.floor(i/2)*46,164,40,false,key==='param:'+k));
      }
      const isIc=mode==='icurve'||mode==='scurve';
      if(isIc&&sec!=='curves'){
        this.button('sub:plane','En el plano · f(x,y)=0',39,214,333,40,false,mode==='icurve');
        this.button('sub:space','En el espacio · F=0, G=0',391,214,337,40,false,mode==='scurve');
      }
      const isPs=mode==='parametric',psub=s.psub||'general';
      if(mode==='curve'&&sec!=='curves'){const cs=s.csub||'space';this.button('csub:plane','En el plano · (x(t), y(t))',39,214,333,40,false,cs==='plane');this.button('csub:space','En el espacio · (x, y, z)(t)',391,214,337,40,false,cs==='space');}
      if(isPs&&psub!=='general'){
        const c=s.components||[];
        const lines=psub==='revolution'?['α(u) = ('+c[0]+', 0, '+c[1]+')']:['α(u) = ('+c.slice(0,3).join(', ')+')',(psub==='ruled'?'g(u) = (':'β(v) = (')+c.slice(3,6).join(', ')+')'];
        lines.forEach((l,i)=>this.text(l.slice(0,52),42,(lines.length>1?278:290)+i*19,17,'#f5fcff'));
      }else if(isPs){
        ['x','y','z'].forEach((cc,i)=>this.text(cc+'(u, v) = '+((s.components||[])[i]||'').slice(0,40),42,272+i*15,14,'#f5fcff'));
      }else if(mode==='scurve'){
        (s.components||[]).slice(0,2).forEach((c,i)=>{const y=(sec==='curves'?276:265)+i*19,nm=(s.scNames||[])[i]||(i?'Superficie G':'Superficie F');this.ctx.font='bold 16px system-ui,sans-serif';const w=this.ctx.measureText(nm).width;this.text(nm,42,y,16,i?'#ffae5c':'#7fb3ff');this.ctx.font='bold 16px system-ui,sans-serif';this.text((i?'G: ':'F: ')+String(c).slice(0,40),54+w,y,15,'#f5fcff');});
      }else if(isIc){this.text((s.expression||'').slice(0,40),42,sec==='curves'?290:272,22,'#f5fcff');
      }else if(mode==='curve'){
        const c=s.components||[],names=s.csub==='plane'?['x','y']:['x','y','z'];
        names.forEach((n,i)=>this.text(n+'(t) = '+(c[i]||'').slice(0,40),42,(sec==='curves'?272:264)+i*15,14,'#f5fcff'));
      }else if(isMulti(mode)){
        const v=COMPONENT_VARS[mode];
        ['x','y','z'].forEach((c,i)=>this.text(c+v+' = '+((s.components||[])[i]||'').slice(0,40),42,225+i*25,19,'#f5fcff'));
      }else this.text((mode==='explicit'?'z = ':'')+(s.expression||'').slice(0,40),42,290,22,'#f5fcff');
      this.button('edit',mode==='implicit'?'✎ ESCRIBIR F(x, y, z) = 0':mode==='icurve'?'✎ ESCRIBIR f(x, y) = 0':mode==='scurve'?'✎ ESCRIBIR F = 0 Y G = 0':isMulti(mode)?'✎ ESCRIBIR LAS COMPONENTES':'✎ ESCRIBIR MI ECUACIÓN',39,316,689,38,true);
      this.text('Ejemplos:',42,364,19,'#b5d3df');
      (PRESETS[s.presetKey||mode]||[]).slice(0,9).forEach((p,i)=>{
        const col=i%3,row=Math.floor(i/3);
        this.button('preset:'+i,p.name,39+col*233,380+row*52,220,46);
      });
      if(mode==='curve'){this.button('page:frenet',s.planar?'★ Rectas tangente y normal':'★ Triedro de Frenet, κ y τ',39,544,452,58,true);this.button('page:arc','Longitud de arco',505,544,223,58);}
      else if(mode==='parametric'&&psub!=='general'){this.button('page:tangent','★ Plano tangente',39,544,333,58,true);this.button('page:gen','★ Construcción',391,544,337,58,true);}
      else if(mode==='parametric')this.button('page:tangent','★ Plano tangente, φ_u, φ_v y normal',39,544,689,58,true);
      else if(mode==='icurve')this.button('page:tangent','★ Rectas tangente y normal',39,544,689,58,true);
      else if(mode==='scurve'){this.button('page:tangent','★ Vector tangente y plano normal',39,544,452,58,true);this.button('surfaces','Superficies: '+(s.showSurfaces?'SÍ':'NO'),505,544,223,58);}
      else{
        this.button('page:cut','★ Plano de corte',39,544,333,58,true);
        this.button('page:tangent','★ Plano tangente',391,544,337,58,true);
      }
      this.adj(mode==='curve'?'Puntos de la curva':'Resolución (20–100)',s.resolution+(mode==='curve'?' ×8':' × '+s.resolution),'resolution:-','resolution:+',612);
      if(mode==='explicit'||mode==='implicit'||mode==='icurve'||mode==='scurve')this.adj(mode==='implicit'||mode==='scurve'?'Caja de dibujo ±':mode==='icurve'?'Ventana ±':'Dominio (±)',Number(s.domain).toFixed(1),'domain:-','domain:+',692);
      else this.text('Los intervalos de '+(mode==='curve'?'t':'u y v')+' se cambian con los ejemplos o desde el ordenador.',42,728,18,'#95b1be');
      this.adj('Tamaño en la habitación',Number(s.scale).toFixed(2)+' ×','scale:-','scale:+',772);
      this.button('settings','Aspecto y parámetros',39,866,331,60);
      this.button('menu-place','Mover menú',390,866,338,60,true);
      this.button('scene','Mesa / suelo / sombra',39,940,478,60);
      this.button('exit','Salir de RM',530,940,198,60);
      this.text('Arrastra la cabecera para mover el menú · gatillo sobre la figura para girarla',384,1060,18,'#95b1be','center');
    }else if(this.page==='frenet'){
      this.back();
      this.text(s.planar?'RECTAS TANGENTE Y NORMAL':'TRIEDRO DE FRENET, κ Y τ',42,213,29,'#e4f8ff');
      this.button('fr-on',(s.planar?'Rectas tangente y normal: ':'Triedro T, N, B: ')+(t.frOn?'VISIBLES':'OCULTOS'),39,245,689,62,true);
      this.adj('Parámetro t (mueve el punto)',t.frTLabel||'—','fr-t:-','fr-t:+',318);
      this.button('fr-play',t.frPlay?'⏸  Pausar el recorrido':'▶  Recorrer la curva',39,412,689,62);
      if(!s.planar){this.button('page:frenet2','Rectas y planos del triedro ›',39,486,689,58);this.button('show-values','Comprobar mis cálculos: '+(t.showValues?'SÍ':'NO'),39,556,689,58);this.info(t.info,648,33,9,982);}
      else{this.button('show-values','Comprobar mis cálculos: '+(t.showValues?'SÍ':'NO'),39,486,689,58);this.info(t.info,578,33,9,982);}
      this.text(s.planar?'Recta tangente cian · recta normal violeta':'T naranja · N rosa · B amarillo · ejes: x rojo, y verde, z azul',384,1000,17,'#a6c6d0','center');
      this.button('settings','Parámetros a, b…',39,1030,689,56);
    }else if(this.page==='arc'){
      this.back();
      this.text('LONGITUD DE ARCO',42,213,29,'#e4f8ff');
      this.button('arc-on','Tramo resaltado: '+(t.arcOn?'SÍ':'NO'),39,245,689,62,true);
      this.adj('t₁ (inicio del tramo)',t.arcA||'—','arc-a:-','arc-a:+',318);
      this.adj('t₂ (final del tramo)',t.arcB||'—','arc-b:-','arc-b:+',404);
      this.button('show-values','Comprobar mis cálculos: '+(t.showValues?'SÍ':'NO'),39,500,689,58);
      this.info(t.arcInfo,600,33,9,960);
      this.text('El tramo entre t₁ y t₂ se resalta en amarillo.',384,1000,17,'#a6c6d0','center');
    }else if(this.page==='frenet2'){
      this.button('page:frenet','‹ Volver al triedro',38,115,363,62);
      this.text('RECTAS Y PLANOS DEL TRIEDRO',42,213,27,'#e4f8ff');
      const el=t.frEl||{},row=(k,l,y)=>this.button('frel:'+k,l+': '+(el[k]?'SÍ':'NO'),39,y,689,58,false,!!el[k]);
      this.text('Rectas por α(t₀)',42,262,19,'#96bac8');
      row('lT','Recta tangente',282);row('lN','Recta normal principal',350);row('lB','Recta binormal',418);
      this.text('Planos por α(t₀)',42,508,19,'#96bac8');
      row('pO','Plano osculador (T, N)',528);row('pN','Plano normal (N, B)',596);row('pR','Plano rectificante (T, B)',664);
      this.text('Tangente naranja · normal principal rosa · binormal amarilla',384,770,17,'#a6c6d0','center');
      this.text('Osculador azul · normal violeta · rectificante verde',384,798,17,'#a6c6d0','center');
      this.text('Las ecuaciones aparecen en «Comprobar mis cálculos».',384,850,17,'#a6c6d0','center');
    }else if(this.page==='gen'){
      const g=s.gen||{};
      this.back();
      this.text('CONSTRUCCIÓN DE LA SUPERFICIE',42,213,27,'#e4f8ff');
      this.button('gen-play',g.play?'⏸  Pausar':'▶  Generar la superficie',39,245,689,62,true);
      this.adj('Parte generada',Math.round((g.s??1)*100)+' %','gen-s:-','gen-s:+',318);
      this.button('gen-show','Curvas generadoras: '+(g.show?'VISIBLES':'OCULTAS'),39,410,689,56);
      const lines=(g.lines||[]).flatMap(l=>wrapLine(l));
      lines.slice(0,13).forEach((l,i)=>this.text(l,44,500+i*31,20,i===0?'#e9fbff':'#bfe0ea'));
      wrapLine(g.legend||'',66).slice(0,2).forEach((l,i)=>this.text(l.trim(),384,908+i*24,17,'#a6c6d0','center'));
      this.button('gen-copy','Copiar φ(u, v) a «General φ(u, v)»',39,960,689,56);
      this.button('page:tangent','Plano tangente ›',39,1028,689,52);
    }else if(this.page==='cut'){
      this.back();
      this.text('PLANO DE CORTE',42,213,29,'#e4f8ff');
      this.button('cut-on','Plano de corte: '+(t.cutOn?'VISIBLE':'OCULTO'),39,245,689,62,true);
      this.button('cut-orient','Tipo de plano: '+(t.cutOrientLabel||'z = k')+'   (cambiar)',39,320,689,60);
      this.adj('Valor de k',t.kLabel||'0','cut-k:-','cut-k:+',392);
      if(t.cutOrient==='zx'||t.cutOrient==='zy')this.adj('Pendiente m',t.mLabel||'0','cut-m:-','cut-m:+',478);
      else this.text('Elige «z = m·x + k» si quieres un plano inclinado.',42,520,19,'#95b1be');
      this.button('cut-drag',t.cutDrag?'Mover con el mando: ACTIVO (mantén el gatillo y desliza)':'Mover el plano con el mando',39,572,689,60,t.cutDrag);
      this.button('cut-family','Familia de secciones: '+(t.cutFamily?'SÍ':'NO'),39,644,689,58,false,!!t.cutFamily);
      this.info([t.cutLabel?'Plano: '+t.cutLabel:'',...(t.cutHint||[])],740,33,5);
      this.text('Sección: curva oscura · familia de azul (k menor) a rojo (k mayor)',384,920,17,'#a6c6d0','center');
      this.button('page:tangent','Ir a plano tangente ›',39,1010,689,62);
    }else if(this.page==='tangent'){
      this.back();
      this.text(mode==='icurve'?'RECTAS TANGENTE Y NORMAL':mode==='scurve'?'VECTOR TANGENTE Y PLANO NORMAL':'PLANO TANGENTE Y VECTOR NORMAL',42,213,27,'#e4f8ff');
      this.button('tan-on',(mode==='icurve'?'Rectas tangente y normal: ':mode==='scurve'?'Vector tangente y plano normal: ':'Plano tangente: ')+(t.tanOn?'VISIBLE':'OCULTO'),39,245,689,62,true);
      this.button('tan-pick',t.pickMode?'Apunta a la superficie y pulsa el gatillo…':'◎ Señalar el punto con el mando',39,320,689,60,false,t.pickMode);
      (t.tanCoords||[]).slice(0,3).forEach((c,i)=>this.adj(c.label,c.value,'tan-'+i+':-','tan-'+i+':+',390+i*86));
      if(mode==='parametric'){this.button('tan-coord','Curvas coordenadas: '+(t.tanCoord?'SÍ':'NO'),39,566,333,56,false,!!t.tanCoord);this.button('tan-nline','Recta normal: '+(t.tanNline?'SÍ':'NO'),391,566,337,56,false,!!t.tanNline);}
      else if(mode==='implicit'||mode==='explicit')this.button('tan-nline','Recta normal por P: '+(t.tanNline?'SÍ':'NO'),39,566,689,56,false,!!t.tanNline);
      this.button('show-values','Comprobar mis cálculos: '+(t.showValues?'SÍ':'NO'),39,652,689,56);
      this.info(t.info,738,32,8,985);
      this.text(mode==='parametric'?'φ_u y v = v₀ naranja · φ_v y u = u₀ rosa · normal amarilla':mode==='icurve'?'Recta tangente cian · recta normal violeta':mode==='scurve'?'∇F azul · ∇G naranja · ∇F×∇G rosa · plano normal violeta':'Normal amarilla · plano tangente cian',384,1010,17,'#a6c6d0','center');
      if(mode!=='parametric'&&mode!=='icurve'&&mode!=='scurve')this.button('page:cut','‹ Plano de corte',39,1035,689,52);
    }else if(this.page==='settings'){
      this.back(122);
      this.text('ASPECTO DE LA SUPERFICIE',40,235,29,'#e1f8ff');
      if(s.section==='curves'){
        this.button('curve-color','Color de la curva: '+(s.curveColorName||'Azul')+'  (cambiar)',39,272,689,66,true);
        this.text('Grosor de la curva',40,358,19,'#96bac8');this.button('curve-w:-','−',390,350,150,66);this.button('curve-w:+','+',578,350,150,66);
        this.text(Number(s.curveW||1).toFixed(1)+' ×',200,383,24,'#e6f7fb');
      }else{
      this.button('style','Estilo: '+(s.style==='both'?'Sólido y malla':s.style==='wire'?'Malla':'Sólido'),
        39,272,689,66,true);
      this.button('palette','Cambiar colores',39,350,331,66);
      this.button('real-scale',mode==='explicit'?'Proporción 1:1:1: '+(s.realScale?'SÍ':'NO'):'Proporción 1:1:1 fija',390,350,338,66);
      }
      this.button('axes','Ejes: '+(s.axes?'visibles':'ocultos'),39,428,331,66);
      this.button('grid','Plano base: '+(s.grid?'visible':'oculto'),390,428,338,66);
      if(mode==='explicit')this.adj('Escala vertical',Number(s.height||1).toFixed(1)+' ×','height:-','height:+',508);
      this.text('PARÁMETROS DE LA ECUACIÓN',40,628,26,'#e1f8ff');
      const keys=Object.keys(s.params||{});
      if(!keys.length)this.text('Tu ecuación no tiene parámetros libres.',40,691,21,'#b4d3de');
      else keys.slice(0,4).forEach((key,i)=>{
        const y=659+i*93;
        this.text('Parámetro '+key,40,y+7,21,'#acd2de');
        this.button('param:'+key+':-','−',216,y+21,106,58);
        this.text(Number(s.params[key]).toFixed(2),403,y+50,24,'#e6f7fb','center');
        this.button('param:'+key+':+','+',565,y+21,106,58);
      });
      this.button('edit','✎ Nueva ecuación',39,1031,689,59,true);
    }else if(this.page==='scene'){
      this.back();
      this.text('MESA, SUELO Y SOMBRAS',42,213,29,'#e4f8ff');
      this.text('Coloca la figura sobre una mesa o el suelo',42,260,18,'#96bfcb');
      if(!s.hitAvailable){
        this.text('Este navegador no detecta mesas ni suelos.',42,340,21,'#ffbcae');
        this.text('Puedes seguir moviendo la figura y cambiando su tamaño.',42,400,20,'#bdd7df');
      }else{
        this.button('place-mode',s.scanning&&!s.measuring?'Cancelar detección':'Detectar mesa / suelo',
          39,301,689,72,true);
        this.button('fit-toggle','Ajuste automático: '+(s.autoFit?'ACTIVADO':'DESACTIVADO'),
          39,392,689,58);
        this.button('measure-width',s.measuring?'Cancelar medición':'Medir borde corto (2 puntos)',
          39,466,689,57);
        this.text((s.measureProgress===1?'Primer punto marcado. Señala el segundo extremo.':
          s.scanning?'Apunta a la mesa o al suelo y pulsa el gatillo.':
          s.fitStatus||'La figura se ajustará a la mesa si se detecta su contorno.')
          .slice(0,68),42,558,19,s.measureProgress===1?'#74e7be':'#c7dce6');
      }
      this.button('shadow','Sombra: '+(s.shadowOn?'activada':'desactivada'),
        39,601,689,68);
      this.adj('Dirección de luz',s.lightAngle+'°','light:-','light:+',688);
      this.adj('Opacidad de sombra',Math.round(s.opacity*100)+' %',
        'opacity:-','opacity:+',784);
      this.button('reset-plane','Quitar plano detectado',39,901,689,64);
      this.text('Escala uniforme · conserva las proporciones de la figura',
        42,991,18,'#9fc0c9');
      this.button('exit','Salir de realidad mixta',39,1022,689,59);
    }else{
      const multi=isMulti(mode);
      this.button('back','‹ Volver',39,119,190,63);
      this.button('layout',this.keyLayout==='math'?'ABC':'123 / f(x)',244,119,173,63);
      this.button('current','Cargar ecuación actual',432,119,296,63);
      if(multi){
        const fn=s.fieldNames;
        if(fn&&fn.length===6)fn.forEach((c,i)=>this.button('field:'+i,c,38+(i%3)*232,186+Math.floor(i/3)*36,222,32,false,i===this.editField));
        else if(fn&&fn.length===2)fn.forEach((c,i)=>this.button('field:'+i,c,38+i*352,198,333,50,false,i===this.editField));
        else if(mode==='scurve')FIELD_NAMES.scurve.forEach((c,i)=>this.button('field:'+i,c,38+i*352,198,333,50,false,i===this.editField));
        else ['x','y','z'].forEach((c,i)=>this.button('field:'+i,c+COMPONENT_VARS[mode],38+i*232,198,222,50,false,i===this.editField));
      }else this.text(mode==='implicit'?'ESCRIBE F(x,y,z) = 0  (o «izq = der»)':mode==='icurve'?'ESCRIBE f(x,y) = 0  (o «izq = der»)':'ESCRIBE z = f(x, y)',42,226,26,'#d2eaf2');
      rounded(ctx,38,259,690,80,12,'#091a2a','#477080');
      const v=multi?this.editValues[this.editField]:this.editValue;
      const prefix=s.fieldNames?s.fieldNames[this.editField]+' = ':mode==='scurve'?(this.editField?'G: ':'F: '):multi?['x','y','z'][this.editField]+' = ':mode==='explicit'?'z = ':'';
      this.text(prefix+(v.length>42?'…'+v.slice(-42):v),56,300,25,'#e7feff');
      (this.keyLayout==='math'?mathKeys(mode):LETTER_KEYS).forEach((row,r)=>row.forEach((key,c)=>{
        const x=38+c*119,y=362+r*112;
        this.button('key:'+key,key,x,y,108,96);
      }));
      this.button('clear','Borrar',38,944,215,77);
      this.button('apply','✓ REPRESENTAR',264,944,464,77,true);
      this.text(this.error?this.error.slice(0,57):
        'Pulsa las teclas con el gatillo · ABC: letras · ←: borrar',
        40,1072,19,this.error?'#ffb9a6':'#a6c6d0');
    }
    this.dirty=false;
    const gl=this.gl;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,this.canvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  }
  openEditor(){
    this.page='edit';this.editValue='';this.editValues=['','','','','',''];this.editField=0;this.keyLayout='math';this.error='';
  }
  activate(id){
    if(!id)return;
    const st=this.getState()||{},mode=st.mode||'explicit',multi=isMulti(mode);
    if(this.page==='edit'){
      if(id==='back'){this.page='main';this.error='';}
      else if(id==='clear'){if(multi)this.editValues[this.editField]='';else this.editValue='';this.error='';}
      else if(id==='layout')this.keyLayout=this.keyLayout==='math'?'letters':'math';
      else if(id==='current'){
        if(multi)this.editValues=[...(st.components||[]),'','','','','',''].slice(0,6);else this.editValue=st.expression||'';
        this.error='';
      }
      else if(id.startsWith('field:'))this.editField=Number(id.slice(6))||0;
      else if(id==='apply'){
        const error=multi?this.onCommand('components',this.editValues.slice(0,fieldCount(mode,st))):this.onCommand('equation',this.editValue);
        if(!error){this.page='main';this.error='';}
        else this.error=error;
      }else if(id.startsWith('key:')){
        const key=id.slice(4);
        const cur=multi?this.editValues[this.editField]:this.editValue;
        let next=cur;
        if(key==='←')next=cur.slice(0,-1);
        else if(cur.length+key.length<=245)next=cur+key;
        if(multi)this.editValues[this.editField]=next;else this.editValue=next;
        this.error='';
      }
    }else if(id==='home')this.page='home';
    else if(id.startsWith('section:')){this.onCommand('section',id.slice(8));this.page='main';}
    else if(id==='back')this.page='main';
    else if(id==='edit')this.openEditor();
    else if(id==='scene'||id==='settings')this.page=id;
    else if(id.startsWith('page:'))this.page=id.slice(5);
    else if(id.startsWith('mode:'))this.onCommand('mode',id.slice(5));
    else if(id.startsWith('preset:'))this.onCommand('preset',Number(id.split(':')[1]));
    else this.onCommand(id);
    this.hoverId=null;this.dirty=true;
  }
  draw(viewProjection,mul){
    const gl=this.gl;if(this.dirty)this.repaint();
    if(!this.pose)return;
    const {center,right,up,back}=this.pose;
    const m=new Float32Array([
      right[0]*PANEL_W,right[1]*PANEL_W,right[2]*PANEL_W,0,
      up[0]*PANEL_H,up[1]*PANEL_H,up[2]*PANEL_H,0,
      back[0],back[1],back[2],0,
      center[0],center[1],center[2],1
    ]);
    const oldDepth=gl.isEnabled(gl.DEPTH_TEST),oldDepthMask=gl.getParameter(gl.DEPTH_WRITEMASK);
    gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND);
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(this.attrib.mvp,false,mul(viewProjection,m));
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);
    gl.uniform1i(this.attrib.tex,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);
    // Attribute arrays are global context state, not per-program.
    for(let i=0;i<Math.min(gl.getParameter(gl.MAX_VERTEX_ATTRIBS),8);i++)if(i!==this.attrib.p&&i!==this.attrib.uv)gl.disableVertexAttribArray(i);
    gl.enableVertexAttribArray(this.attrib.p);gl.enableVertexAttribArray(this.attrib.uv);
    gl.vertexAttribPointer(this.attrib.p,3,gl.FLOAT,false,20,0);
    gl.vertexAttribPointer(this.attrib.uv,2,gl.FLOAT,false,20,12);
    gl.drawArrays(gl.TRIANGLES,0,6);
    gl.depthMask(oldDepthMask);
    if(oldDepth)gl.enable(gl.DEPTH_TEST);
  }
  dispose(){
    const gl=this.gl;gl.deleteBuffer(this.quad);gl.deleteTexture(this.texture);gl.deleteProgram(this.program);
  }
}
