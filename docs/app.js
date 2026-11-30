// XR-EDU · Curvas y superficies. Basado en Surface Lab (v1.5) y ampliado con
// superficies implícitas, curvas parametrizadas, triedro de Frenet, planos de corte y plano tangente.
import {parseSurfaceEquation} from './parser.mjs';
import {XRPanel,clamp,rayFromMatrix,modelXRMatrix,quatMultiply,quatAxisAngle,quaternionFromPose,relativeControllerRotation,menuPositionFromRay,translatedMenuCenter,nextMeshResolution} from './xr-panel.mjs';
import {XRPlanarShadow,planeFromHitMatrix,modelClearance} from './xr-spatial.mjs';
import {findTableFit,fitScaleFromWidth,measureShortEdge} from './xr-table-fit.mjs';
import * as G from './geometry.mjs';
import * as S from './symbolic.mjs';
import {buildUSDZ,splitByColor} from './usdz.mjs';
import {ACTIVIDADES} from './actividades.mjs';
import * as HJ from './tarjeta.mjs';
import {PRESETS,MODE_LABEL,paramDefault} from './presets.mjs';

const $=id=>document.getElementById(id);
const canvas=$('gl-canvas'),stage=$('stage-wrap'),video=$('camera-video');
const equation=$('equation'),feedback=$('feedback'),notice=$('notice');
const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true,xrCompatible:true})||canvas.getContext('webgl',{alpha:true,antialias:true,preserveDrawingBuffer:true,xrCompatible:true});
if(!gl){$('surface-stats').textContent='Este navegador no dispone de WebGL.';throw new Error('WebGL no disponible');}

// Colores de las herramientas (los mismos que se citan en el cuaderno del taller).
const COL={T:[1,.55,.12],N:[1,.38,.78],B:[1,.9,.2],normal:[1,.9,.2],ru:[1,.55,.12],rv:[1,.38,.78],
  point:[1,1,1],section:[1,1,1],cutPlane:[.82,.86,.9],tanPlane:[.25,.9,1],curve:[.42,.86,1],osc:[.95,.7,1]};

const LIGHT_COL={point:[.12,.16,.22],osc:[.72,.2,.62],curve:[.1,.45,.72],B:[.85,.66,0],normal:[.85,.66,0],cutPlane:[.42,.48,.56]};
const isLight=()=>!state.xrSession&&state.background&&state.background!=='dark';
const CURVE_COLORS={ugr:[.8,.17,.19],black:[.1,.1,.12],green:[.15,.55,.3],purple:[.45,.25,.72],orange:[.92,.5,.1]};
const CURVE_COLOR_NAMES={auto:'Azul',ugr:'Granate UGR',black:'Negro',green:'Verde',purple:'Morado',orange:'Naranja'};
const C=name=>name==='curve'&&state.curveColor!=='auto'?CURVE_COLORS[state.curveColor]:isLight()&&LIGHT_COL[name]?LIGHT_COL[name]:COL[name];
const state={zoom2d:1.72,tickLabels:[],csub:'space',curveW:1,curveColor:'auto',psub:'general',gen:{s:1,play:false,show:true},genMesh:null,genInfo:null,showSurfaces:true,scurveTrans:[],lastIcurve:'icurve',type:'explicit',domain:5,height:1,realScale:false,resolution:55,style:'both',palette:0,axes:true,grid:true,mode:'3d',
  yaw:2.27,pitch:.45,distance:5.8,target:[0,0,0],compiled:null,parameters:{},view:{S:[1,1,1]},box:null,data:null,
  pointer:null,cameraStream:null,xrSession:null,xrSpace:null,xrModel:null,lastVP:null,
  surface:null,wire:null,curveMesh:null,axesBuffer:null,axesMesh:null,gridBuffer:null,overlay:null,overlayTrans:[],
  pick:null,curve:null,
  tools:{cut:{on:false,orient:'z',k:0,m:1,family:false},tan:{on:false,vals:[1,0,0],osc:false,coord:false,nline:false},arc:{on:false,a:0,b:1},fr:{on:true,s:.125,play:false,osc:false,el:{lT:false,lN:false,lB:false,pO:false,pN:false,pR:false}},show:false,
    pickMode:false,cutDrag:false},
  info:{frenet:[],cut:[],tangent:[],arc:[]}};

// ---------------------------------------------------------------------------
// WebGL: programas
function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;}
function program(v,f){const p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,v));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));return p;}
const surfProg=program(`attribute vec3 aPosition;attribute vec3 aNormal;attribute float aHeat;
uniform mat4 uMVP;varying vec3 vNormal;varying float vHeat;
void main(){gl_Position=uMVP*vec4(aPosition,1.0);vNormal=aNormal;vHeat=aHeat;}`,
`precision mediump float;varying vec3 vNormal;varying float vHeat;uniform float uPalette;
vec3 getColor(float t){
  vec3 low=vec3(.12,.47,.74),mid=vec3(.27,.80,.76),high=vec3(.98,.47,.31);
  if(uPalette>2.5){low=vec3(.25,.47,.64);mid=vec3(.40,.68,.78);high=vec3(.68,.86,.90);}
  else if(uPalette>1.5){low=vec3(.43,.29,.81);mid=vec3(.73,.48,.87);high=vec3(.99,.58,.70);}
  else if(uPalette>.5){low=vec3(.04,.47,.57);mid=vec3(.30,.76,.70);high=vec3(1.0,.75,.38);}
  return t<.5?mix(low,mid,t*2.0):mix(mid,high,(t-.5)*2.0);
}
void main(){vec3 n=normalize(vNormal);vec3 l=normalize(vec3(-.38,.85,.47));float light=.53+.47*abs(dot(n,l));
  vec3 color=getColor(clamp(vHeat,0.,1.));float highlight=pow(max(dot(n,normalize(vec3(.15,1.,.65))),0.),12.)*.13;
  gl_FragColor=vec4(color*light+highlight,1.0);}`);
const lineProg=program(`attribute vec3 aPosition;attribute vec3 aColor;uniform mat4 uMVP;varying vec3 vColor;
void main(){gl_Position=uMVP*vec4(aPosition,1.0);vColor=aColor;}`,
`precision mediump float;varying vec3 vColor;uniform float uOpacity;void main(){gl_FragColor=vec4(vColor,uOpacity);}`);
const colorProg=program(`attribute vec3 aPosition;attribute vec3 aNormal;attribute vec3 aColor;uniform mat4 uMVP;varying vec3 vN;varying vec3 vC;
void main(){gl_Position=uMVP*vec4(aPosition,1.0);vN=aNormal;vC=aColor;}`,
`precision mediump float;varying vec3 vN;varying vec3 vC;uniform float uAlpha;
void main(){vec3 n=normalize(vN);float li=.58+.42*abs(dot(n,normalize(vec3(-.38,.85,.47))));gl_FragColor=vec4(vC*li,uAlpha);}`);
const A={
  surf:{p:gl.getAttribLocation(surfProg,'aPosition'),n:gl.getAttribLocation(surfProg,'aNormal'),t:gl.getAttribLocation(surfProg,'aHeat'),mvp:gl.getUniformLocation(surfProg,'uMVP'),palette:gl.getUniformLocation(surfProg,'uPalette')},
  line:{p:gl.getAttribLocation(lineProg,'aPosition'),c:gl.getAttribLocation(lineProg,'aColor'),mvp:gl.getUniformLocation(lineProg,'uMVP'),opacity:gl.getUniformLocation(lineProg,'uOpacity')},
  col:{p:gl.getAttribLocation(colorProg,'aPosition'),n:gl.getAttribLocation(colorProg,'aNormal'),c:gl.getAttribLocation(colorProg,'aColor'),mvp:gl.getUniformLocation(colorProg,'uMVP'),alpha:gl.getUniformLocation(colorProg,'uAlpha')}};
gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);

function useAttribs(locs){for(let i=0;i<8;i++)if(!locs.includes(i))gl.disableVertexAttribArray(i);for(const l of locs)if(l>=0)gl.enableVertexAttribArray(l);}
function createLineBuffer(values){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(values),gl.STATIC_DRAW);return {buffer:b,count:values.length/6};}
function uploadColor(mesh){if(!mesh||!mesh.count)return null;const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh.data),gl.STATIC_DRAW);return {buffer:b,count:mesh.count,stride:36,cpu:mesh.data};}
function drop(b){if(b?.buffer)gl.deleteBuffer(b.buffer);if(b?.indices)gl.deleteBuffer(b.indices);}
function pushLine(dest,a,b,color){dest.push(...a,...color,...b,...color);}
function drawLines(buffer,mvp,opacity=1){if(!buffer||!buffer.count)return;
  gl.useProgram(lineProg);useAttribs([A.line.p,A.line.c]);gl.uniformMatrix4fv(A.line.mvp,false,mvp);gl.uniform1f(A.line.opacity,opacity);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer.buffer);
  gl.vertexAttribPointer(A.line.p,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(A.line.c,3,gl.FLOAT,false,24,12);
  gl.drawArrays(gl.LINES,0,buffer.count);}
function drawColored(desc,mvp,alpha=1){if(!desc?.count)return;
  gl.useProgram(colorProg);useAttribs([A.col.p,A.col.n,A.col.c]);gl.uniformMatrix4fv(A.col.mvp,false,mvp);gl.uniform1f(A.col.alpha,alpha);
  gl.bindBuffer(gl.ARRAY_BUFFER,desc.buffer);
  gl.vertexAttribPointer(A.col.p,3,gl.FLOAT,false,36,0);gl.vertexAttribPointer(A.col.n,3,gl.FLOAT,false,36,12);gl.vertexAttribPointer(A.col.c,3,gl.FLOAT,false,36,24);
  gl.drawArrays(gl.TRIANGLES,0,desc.count);}
function drawSurface(mvp){const s=state.surface;if(!s?.count)return;
  gl.useProgram(surfProg);useAttribs([A.surf.p,A.surf.n,A.surf.t]);gl.uniformMatrix4fv(A.surf.mvp,false,mvp);gl.uniform1f(A.surf.palette,state.palette);
  gl.bindBuffer(gl.ARRAY_BUFFER,s.buffer);
  gl.vertexAttribPointer(A.surf.p,3,gl.FLOAT,false,28,0);gl.vertexAttribPointer(A.surf.n,3,gl.FLOAT,false,28,12);gl.vertexAttribPointer(A.surf.t,1,gl.FLOAT,false,28,24);
  if(s.indices){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,s.indices);gl.drawElements(gl.TRIANGLES,s.count,gl.UNSIGNED_SHORT,0);}
  else gl.drawArrays(gl.TRIANGLES,0,s.count);}
function drawScene(mvp){
  if(state.grid){gl.disable(gl.DEPTH_TEST);drawLines(state.gridBuffer,mvp,isFlat()&&state.mode!=='tarjeta'?.9:state.mode==='camera'||state.mode==='tarjeta'?.65:isLight()?.8:.52);gl.enable(gl.DEPTH_TEST);}
  if(state.type==='curve'||state.type==='icurve'||state.type==='scurve')drawColored(state.curveMesh,mvp);
  else{
    if(state.style!=='wire')drawSurface(mvp);
    if(state.style!=='solid'){if(state.style==='wire')gl.disable(gl.DEPTH_TEST);drawLines(state.wire,mvp,state.style==='wire'?1:.75);gl.enable(gl.DEPTH_TEST);}
  }
  if(state.type==='parametric')drawColored(state.genMesh,mvp);
  drawColored(state.overlay,mvp);
  if(state.axes){gl.disable(gl.DEPTH_TEST);drawLines(state.axesBuffer,mvp,.95);drawColored(state.axesMesh,mvp,.95);gl.enable(gl.DEPTH_TEST);}
  if(state.overlayTrans.length){gl.depthMask(false);for(const t of state.overlayTrans)drawColored(t.desc,mvp,t.alpha);gl.depthMask(true);}
  if(state.type==='scurve'&&state.showSurfaces&&state.scurveTrans?.length){
    gl.depthMask(false);for(const t of state.scurveTrans)drawColored(t.desc,mvp,scurveAlpha());gl.depthMask(true);
    // Profundidad de las superficies (sin color, algo desplazada hacia atrás) para repasar con nitidez
    // la parte de la curva que queda delante; la parte oculta se ve tenue, a través de la superficie.
    gl.colorMask(false,false,false,false);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(2,4);
    for(const t of state.scurveTrans)drawColored(t.desc,mvp,1);
    gl.disable(gl.POLYGON_OFFSET_FILL);gl.colorMask(true,true,true,true);
    drawColored(state.curveMesh,mvp);
    gl.disable(gl.DEPTH_TEST);drawColored(state.curveMesh,mvp,.3);gl.enable(gl.DEPTH_TEST);}
}

// ---------------------------------------------------------------------------
// Ecuaciones
const P=(src,vars)=>parseSurfaceEquation(String(src),vars);
function evalConst(src,label){
  const e=P(src,[]);
  if(e.parameters.length)throw new Error(`El extremo «${label}» debe ser un número o una expresión como 2*pi.`);
  const v=e.evaluate({});if(!Number.isFinite(v))throw new Error(`El extremo «${label}» no es un número válido.`);return v;
}
function union(...lists){const s=[...new Set(lists.flat())];if(s.length>4)throw new Error('Se admiten hasta cuatro parámetros libres.');return s;}
function parseEquation(raw,vars,name){
  const r=String(raw).replace(/[−–]/g,'-'),parts=r.split('=');
  if(parts.length>2)throw new Error('Escribe un único signo «=» en '+name+'.');
  if(!parts[0].trim())throw new Error('Falta el miembro izquierdo de '+name+'.');
  const hasR=parts.length>1&&parts[1].trim(),L=P(parts[0],vars),R=P(hasR?parts[1]:'0',vars);
  const scope=(p,s)=>{const o={...s};vars.forEach((v,i)=>o[v]=p[i]);return o;};
  return {tree:{type:'op',op:'-',left:L.tree,right:R.tree},fn:(p,s)=>{const o=scope(p,s);return L.evaluate(o)-R.evaluate(o);},params:[...L.parameters,...R.parameters],label:L.expression+' = '+(hasR?R.expression:'0')};
}
// ---- Superficies generadas por curvas (notación de las clases de teoría) ----
function rangeFrom(a,b,name){
  const lo=evalConst($(a).value,name+' desde'),hi=evalConst($(b).value,name+' hasta');
  if(hi<=lo)throw new Error('El intervalo de '+name+' debe ser creciente.');return [lo,hi];
}
const vecExpr=(ids,vars)=>ids.map(id=>P($(id).value,vars));
const evalVec=(E,scope)=>E.map(e=>e.evaluate(scope));
const exprList=E=>E.map(e=>e.expression);
// Punto de corte de dos curvas α(u), β(v): búsqueda en rejilla y refinamiento local.
function crossingPoint(alpha,beta,U,V){
  let best={d:Infinity,u:U[0],v:V[0]};
  const scan=(u0,u1,v0,v1,n)=>{
    const As=[],Bs=[];
    for(let i=0;i<=n;i++){As.push([u0+(u1-u0)*i/n,alpha(u0+(u1-u0)*i/n)]);Bs.push([v0+(v1-v0)*i/n,beta(v0+(v1-v0)*i/n)]);}
    for(const [u,a] of As)if(a.every(Number.isFinite))for(const [v,b] of Bs)if(b.every(Number.isFinite)){
      const d=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);if(d<best.d)best={d,u,v};
    }
  };
  scan(U[0],U[1],V[0],V[1],90);
  let du=(U[1]-U[0])/90,dv=(V[1]-V[0])/90;
  for(let k=0;k<6;k++){scan(Math.max(U[0],best.u-du),Math.min(U[1],best.u+du),Math.max(V[0],best.v-dv),Math.min(V[1],best.v+dv),20);du/=8;dv/=8;}
  const a=alpha(best.u),b=beta(best.v);
  return {p0:a.map((x,i)=>(x+b[i])/2),dist:best.d,u:best.u,v:best.v};
}
const SM=(a,b)=>({type:'op',op:'*',left:a,right:b}),SA=(a,b)=>({type:'op',op:'+',left:a,right:b});
function compileGenerated(sub){
  if(sub==='revolution'){
    const X=P($('rev-x').value,['u']),Z=P($('rev-z').value,['u']),u=rangeFrom('rev-u0','rev-u1','u'),v=[0,2*Math.PI];
    const gen=(a,s)=>[X.evaluate({...s,u:a}),0,Z.evaluate({...s,u:a})];
    const r=(a,b,s)=>{const x=X.evaluate({...s,u:a});return [x*Math.cos(b),x*Math.sin(b),Z.evaluate({...s,u:a})];};
    const vv={type:'var',name:'v'};
    return {type:'parametric',sub,sym:{surf:[SM(X.tree,{type:'call',name:'cos',args:[vv]}),SM(X.tree,{type:'call',name:'sin',args:[vv]}),Z.tree]},params:union(X.parameters,Z.parameters),r,u,v,sweep:'v',gen,
      parts:{X:X.expression,Z:Z.expression},label:`Revolución · α(u) = (${X.expression}, 0, ${Z.expression})`};
  }
  if(sub==='translation'){
    const A=vecExpr(['tr-ax','tr-ay','tr-az'],['u']),B=vecExpr(['tr-bx','tr-by','tr-bz'],['v']);
    const u=rangeFrom('tr-u0','tr-u1','u'),v=rangeFrom('tr-v0','tr-v1','v');
    const alpha=(a,s)=>evalVec(A,{...s,u:a}),beta=(b,s)=>evalVec(B,{...s,v:b});
    const cache=new Map();
    const cross=s=>{const k=JSON.stringify(s);if(!cache.has(k)){if(cache.size>200)cache.clear();cache.set(k,crossingPoint(a=>alpha(a,s),b=>beta(b,s),u,v));}return cache.get(k);};
    const r=(a,b,s)=>{const p=cross(s).p0,x=alpha(a,s),y=beta(b,s);return [x[0]+y[0]-p[0],x[1]+y[1]-p[1],x[2]+y[2]-p[2]];};
    return {type:'parametric',sub,sym:{surf:[0,1,2].map(i=>SA(A[i].tree,B[i].tree))},params:union(...A.map(e=>e.parameters),...B.map(e=>e.parameters)),r,u,v,sweep:'v',alpha,beta,cross,
      parts:{A:exprList(A),B:exprList(B)},label:`Traslación · α(u) = (${exprList(A).join(', ')}) · β(v) = (${exprList(B).join(', ')})`};
  }
  const A=vecExpr(['rg-ax','rg-ay','rg-az'],['u']),Gd=vecExpr(['rg-gx','rg-gy','rg-gz'],['u']);
  const u=rangeFrom('rg-u0','rg-u1','u'),v=rangeFrom('rg-v0','rg-v1','v');
  const alpha=(a,s)=>evalVec(A,{...s,u:a}),g=(a,s)=>evalVec(Gd,{...s,u:a});
  const r=(a,b,s)=>{const x=alpha(a,s),d=g(a,s);return [x[0]+b*d[0],x[1]+b*d[1],x[2]+b*d[2]];};
  return {type:'parametric',sub:'ruled',sym:{surf:[0,1,2].map(i=>SA(A[i].tree,SM({type:'var',name:'v'},Gd[i].tree)))},params:union(...A.map(e=>e.parameters),...Gd.map(e=>e.parameters)),r,u,v,sweep:'u',alpha,g,
    parts:{A:exprList(A),G:exprList(Gd)},label:`Reglada · α(u) = (${exprList(A).join(', ')}) · g(u) = (${exprList(Gd).join(', ')})`};
}
// Texto con la parametrización resultante y sus componentes (para copiarlas a «General»).
const PI_FMT=v=>{const k=v/Math.PI;for(const d of [1,2,3,4,6]){const n=Math.round(k*d);if(Math.abs(k*d-n)<1e-9&&n!==0){const num=n===1?'π':n===-1?'−π':n+'π';return d===1?num:num+'/'+d;}}return G.fmtNum(v,3);};
const fmtRange=r=>'['+PI_FMT(r[0])+', '+PI_FMT(r[1])+']';
const numStr=v=>{const r=Math.round(v*1e4)/1e4;return Object.is(r,-0)?'0':String(r);};
// Escritura limpia de sumas: quita ceros y paréntesis innecesarios.
function hasTopSum(e){let d=0;for(let i=0;i<e.length;i++){const ch=e[i];if(ch==='(')d++;else if(ch===')')d--;else if(d===0&&i>0&&(ch==='+'||ch==='-')&&!'^*/('.includes(e[i-1].trim()||'('))return true;}return false;}
function sumTerms(list){ // list: [[signo, expresión], ...]
  let out='',k=0;
  for(let [sg,e] of list){
    e=String(e).replace(/\s+/g,'');if(!e||/^\(?0(\.0+)?\)?$/.test(e))continue;
    if(/^-?\d+(\.\d+)?$/.test(e)){k+=sg*Number(e);continue;} // las constantes se suman al final
    if(e.startsWith('-')&&!hasTopSum(e.slice(1))){sg=-sg;e=e.slice(1);}
    if(hasTopSum(e)&&out)e='('+e+')';
    out+=out?(sg<0?' - ':' + ')+e:(sg<0?'-':'')+e;
  }
  k=Math.round(k*1e4)/1e4;
  if(k)out+=out?(k<0?' - ':' + ')+numStr(Math.abs(k)):numStr(k);
  return out||'0';
}
const factor=e=>hasTopSum(e)?'('+e+')':e;
function timesV(g){ // v·g(u) como texto
  const e=String(g).replace(/\s+/g,'');if(/^\(?0(\.0+)?\)?$/.test(e))return null;
  if(e==='1')return [1,'v'];if(e==='-1')return [-1,'v'];
  if(e.startsWith('-')&&!hasTopSum(e.slice(1)))return [-1,'v*'+factor(e.slice(1))];
  return [1,'v*'+factor(e)];
}
const pretty=e=>e.replace(/\*/g,'·');
function generatedInfo(c){
  const s=state.parameters;
  if(c.sub==='revolution'){
    const X=c.parts.X,Z=c.parts.Z,fx=factor(X);
    const comps=[fx+'*cos(v)',fx+'*sen(v)',Z];
    return {lines:['Generatriz (plano XZ): α(u) = ('+pretty(X)+', 0, '+pretty(Z)+'),  u ∈ '+fmtRange(c.u),'Eje de rotación: eje Z,  v ∈ [0, 2π]','φ(u,v) = (x(u)·cos v, x(u)·sen v, z(u))','φ(u,v) = ('+comps.map(pretty).join(', ')+')'],comps,u:c.u,v:c.v};
  }
  if(c.sub==='translation'){
    const cr=c.cross(s),p=cr.p0,A=c.parts.A,B=c.parts.B;
    const comps=[0,1,2].map(i=>sumTerms([[1,A[i]],[1,B[i]],[-1,Math.abs(p[i])<5e-5?'0':numStr(p[i])]]));
    const lines=['Generatriz: α(u) = ('+A.map(pretty).join(', ')+'),  u ∈ '+fmtRange(c.u),'Directriz: β(v) = ('+B.map(pretty).join(', ')+'),  v ∈ '+fmtRange(c.v)];
    if(cr.dist>1e-3)lines.push('⚠ α y β no se cortan (distancia mínima '+G.fmtNum(cr.dist,3)+'). Revisa las dos curvas; mientras tanto se toma el punto medio.');
    lines.push('Punto de corte: P₀ = '+G.fmtVec(p,3),'φ(u,v) = α(u) + β(v) − P₀','φ(u,v) = ('+comps.map(pretty).join(', ')+')');
    return {lines,comps,u:c.u,v:c.v};
  }
  const A=c.parts.A,Gd=c.parts.G,comps=[0,1,2].map(i=>{const t=timesV(Gd[i]);return sumTerms(t?[[1,A[i]],t]:[[1,A[i]]]);});
  return {lines:['Directriz: α(u) = ('+A.map(pretty).join(', ')+'),  u ∈ '+fmtRange(c.u),'Dirección de las generatrices: g(u) = ('+Gd.map(pretty).join(', ')+')','φ(u,v) = α(u) + v·g(u),  v ∈ '+fmtRange(c.v),'φ(u,v) = ('+comps.map(pretty).join(', ')+')'],comps,u:c.u,v:c.v};
}
function compileType(type){
  if(type==='scurve'){
    const F=parseEquation($('scurve-f').value,['x','y','z'],'la primera superficie'),Gq=parseEquation($('scurve-g').value,['x','y','z'],'la segunda superficie');
    return {type,sym:{F:F.tree,G:Gq.tree},params:union(F.params,Gq.params),F:F.fn,G:Gq.fn,label:'F: '+F.label+'   ·   G: '+Gq.label};
  }
  if(type==='explicit'){
    const e=P(equation.value,['x','y']);
    return {type,sym:{fxy:e.tree},params:e.parameters,f:(x,y,s)=>e.evaluate({...s,x,y}),label:'z = '+e.expression};
  }
  if(type==='implicit'){
    const raw=$('implicit-eq').value.replace(/[−–]/g,'-'),parts=raw.split('=');
    if(parts.length>2)throw new Error('Escribe un único signo «=».');
    if(!parts[0].trim())throw new Error('Falta el miembro izquierdo de la ecuación.');
    const L=P(parts[0],['x','y','z']),R=P(parts.length>1&&parts[1].trim()?parts[1]:'0',['x','y','z']);
    const F=(p,s)=>L.evaluate({...s,x:p[0],y:p[1],z:p[2]})-R.evaluate({...s,x:p[0],y:p[1],z:p[2]});
    return {type,sym:{F3:{type:'op',op:'-',left:L.tree,right:R.tree}},params:union(L.parameters,R.parameters),F,label:L.expression+' = '+(parts.length>1&&parts[1].trim()?R.expression:'0')};
  }
  if(type==='icurve'){
    const raw=$('icurve-eq').value.replace(/[−–]/g,'-'),parts=raw.split('=');
    if(parts.length>2)throw new Error('Escribe un único signo «=».');
    if(!parts[0].trim())throw new Error('Falta el miembro izquierdo de la ecuación.');
    const L=P(parts[0],['x','y']),R=P(parts.length>1&&parts[1].trim()?parts[1]:'0',['x','y']);
    const f=(x,y,s)=>L.evaluate({...s,x,y})-R.evaluate({...s,x,y});
    return {type,sym:{f:{type:'op',op:'-',left:L.tree,right:R.tree}},params:union(L.parameters,R.parameters),f,label:L.expression+' = '+(parts.length>1&&parts[1].trim()?R.expression:'0')};
  }
  if(type==='parametric'&&state.psub!=='general')return compileGenerated(state.psub);
  if(type==='parametric'){
    const X=P($('param-x').value,['u','v']),Y=P($('param-y').value,['u','v']),Z=P($('param-z').value,['u','v']);
    const u=[evalConst($('u-min').value,'u desde'),evalConst($('u-max').value,'u hasta')],v=[evalConst($('v-min').value,'v desde'),evalConst($('v-max').value,'v hasta')];
    if(u[1]<=u[0]||v[1]<=v[0])throw new Error('Los intervalos de u y v deben ser crecientes.');
    const r=(a,b,s)=>{const sc={...s,u:a,v:b};return [X.evaluate(sc),Y.evaluate(sc),Z.evaluate(sc)];};
    return {type,sym:{surf:[X.tree,Y.tree,Z.tree]},params:union(X.parameters,Y.parameters,Z.parameters),r,u,v,label:`φ(u,v) = (${X.expression}, ${Y.expression}, ${Z.expression})`};
  }
  if(state.csub==='plane'){
    const X=P($('pc-x').value,['t']),Y=P($('pc-y').value,['t']);
    const t=[evalConst($('pc-t0').value,'t desde'),evalConst($('pc-t1').value,'t hasta')];
    if(t[1]<=t[0])throw new Error('El intervalo de t debe ser creciente.');
    const r=(a,s)=>{const sc={...s,t:a};return [X.evaluate(sc),Y.evaluate(sc),0];};
    return {type:'curve',planar:true,sym:{comps:[X.tree,Y.tree]},params:union(X.parameters,Y.parameters),r,t,label:`α(t) = (${X.expression}, ${Y.expression})`};
  }
  const X=P($('curve-x').value,['t']),Y=P($('curve-y').value,['t']),Z=P($('curve-z').value,['t']);
  const t=[evalConst($('t-min').value,'t desde'),evalConst($('t-max').value,'t hasta')];
  if(t[1]<=t[0])throw new Error('El intervalo de t debe ser creciente.');
  const r=(a,s)=>{const sc={...s,t:a};return [X.evaluate(sc),Y.evaluate(sc),Z.evaluate(sc)];};
  return {type:'curve',sym:{comps:[X.tree,Y.tree,Z.tree]},params:union(X.parameters,Y.parameters,Z.parameters),r,t,label:`α(t) = (${X.expression}, ${Y.expression}, ${Z.expression})`};
}
const ok3=p=>p&&p.every(v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<1e6);
const safe=fn=>(...a)=>{try{return fn(...a);}catch{return NaN;}};
// Funciones "ligadas" a los parámetros actuales, en coordenadas matemáticas.
function bound(){
  const c=state.compiled,s=state.parameters;
  if(!c)return {};
  if(c.type==='explicit'){const f=safe((x,y)=>c.f(x,y,s));return {f,F:p=>p[2]-f(p[0],p[1])};}
  if(c.type==='implicit')return {F:safe(p=>c.F(p,s))};
  if(c.type==='icurve'){const f=safe((x,y)=>c.f(x,y,s));return {f,F:p=>f(p[0],p[1])};}
  if(c.type==='scurve')return {F:safe(p=>c.F(p,s)),G:safe(p=>c.G(p,s))};
  if(c.type==='parametric')return {r:(a,b)=>{const p=c.r(a,b,s);return ok3(p)?p:null;}};
  return {r:a=>{const p=c.r(a,s);return ok3(p)?p:null;}};
}

// ---------------------------------------------------------------------------
// Generación de geometría
function fmt(v){return Math.abs(v)>=1000?v.toExponential(2):Number(v.toFixed(3)).toLocaleString('es-ES');}
function uploadGrid(samples,res,heat){ // samples: (res+1)² puntos matemáticos o null
  const n=res+1,view=state.view,pos=samples.map(p=>p&&G.toScene(p,view));
  const verts=[],tri=[],lines=[],wireColor=[.18,.32,.41];let minY=Infinity;
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const k=i*n+j,p=pos[k];if(!p){verts.push(0,0,0,0,1,0,0);continue;}
    minY=Math.min(minY,p[1]);
    const l=j?pos[k-1]:null,r=j<res?pos[k+1]:null,b=i?pos[k-n]:null,f=i<res?pos[k+n]:null;
    const du=l&&r?G.sub(r,l):r?G.sub(r,p):l?G.sub(p,l):[0,0,0],dv=b&&f?G.sub(f,b):f?G.sub(f,p):b?G.sub(p,b):[0,0,0];
    const nn=G.normalize(G.cross(dv,du),[0,1,0]);
    verts.push(...p,...nn,heat(samples[k]));
  }
  const okk=k=>Boolean(pos[k]);
  for(let i=0;i<res;i++)for(let j=0;j<res;j++){const a=i*n+j,b=a+1,c=a+n,d=c+1;if(okk(a)&&okk(b)&&okk(c))tri.push(a,c,b);if(okk(b)&&okk(c)&&okk(d))tri.push(b,c,d);}
  const seg=(a,b)=>{if(!okk(a)||!okk(b))return;const p=[...pos[a]],q=[...pos[b]];p[1]+=.003;q[1]+=.003;pushLine(lines,p,q,wireColor);};
  for(let i=0;i<=res;i++)for(let j=0;j<res;j++)seg(i*n+j,i*n+j+1);
  for(let j=0;j<=res;j++)for(let i=0;i<res;i++)seg(i*n+j,(i+1)*n+j);
  drop(state.surface);drop(state.wire);
  const vbo=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
  const ibo=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(tri),gl.STATIC_DRAW);
  state.surface={buffer:vbo,indices:ibo,count:tri.length,stride:28};state.wire=createLineBuffer(lines);state.surfaceCPU={verts,idx:tri};
  const flat=[];for(const p of pos)flat.push(...(p||[1e9,1e9,1e9]));
  return {triangles:tri.length/3,minSceneY:minY,flat};
}
function regenerateExplicit(c){
  const {f}=bound(),res=state.resolution,n=res+1,D=state.domain,samples=new Array(n*n);
  let zmin=Infinity,zmax=-Infinity,valid=0;
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const x=-D+2*D*j/res,y=-D+2*D*i/res,z=f(x,y);
    if(Number.isFinite(z)&&Math.abs(z)<1e6){samples[i*n+j]=[x,y,z];zmin=Math.min(zmin,z);zmax=Math.max(zmax,z);valid++;}else samples[i*n+j]=null;
  }
  if(!valid)throw new Error('La ecuación no tiene valores reales y finitos en este dominio.');
  const amp=Math.max(Math.abs(zmin),Math.abs(zmax),1e-8),h=state.height;
  if(state.realScale){const s=1.2/Math.max(D,amp);state.view={S:[s,s,s*h]};}
  else state.view={S:[1.2/D,1.2/D,1.12*h/amp]};
  const span=zmax-zmin||1;
  const g=uploadGrid(samples,res,p=>p?(p[2]-zmin)/span:0);
  const pad=Math.max(.05*span,.05);
  state.box={min:[-D,-D,zmin-pad],max:[D,D,zmax+pad]};
  state.data={minSceneY:g.minSceneY};state.pick={flat:g.flat,res};
  $('surface-stats').textContent=`${valid.toLocaleString('es-ES')} puntos · ${g.triangles.toLocaleString('es-ES')} triángulos · z ∈ [${fmt(zmin)}, ${fmt(zmax)}]`+(state.realScale?' · proporción 1:1:1':' · eje z reescalado');
}
const GEN_COL={gen:[.86,.18,.16],genLight:[.98,.5,.42],dir:[.5,.25,.78],ruling:[.32,.36,.42],p0:[.1,.1,.12]};
function regenerateParametric(c){
  const {r}=bound(),res=state.resolution,n=res+1;
  // Escala con el dominio completo (no cambia mientras se construye la superficie).
  let maxAbs=0;
  for(let i=0;i<=30;i++)for(let j=0;j<=30;j++){const p=r(c.u[0]+(c.u[1]-c.u[0])*j/30,c.v[0]+(c.v[1]-c.v[0])*i/30);if(p)maxAbs=Math.max(maxAbs,...p.map(Math.abs));}
  if(!maxAbs&&maxAbs!==0||!Number.isFinite(maxAbs))throw new Error('La superficie no tiene valores reales y finitos en este dominio.');
  const sc=1.2/(maxAbs||1);state.view={S:[sc,sc,sc*state.height]};
  const sw=c.sweep?clamp(state.gen.s,.004,1):1;
  const U=c.sweep==='u'?[c.u[0],c.u[0]+(c.u[1]-c.u[0])*sw]:c.u,V=c.sweep==='v'?[c.v[0],c.v[0]+(c.v[1]-c.v[0])*sw]:c.v;
  const samples=new Array(n*n),uv=new Array(n*n);let valid=0,zmin=Infinity,zmax=-Infinity;
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const u=U[0]+(U[1]-U[0])*j/res,v=V[0]+(V[1]-V[0])*i/res,p=r(u,v);
    samples[i*n+j]=p;uv[i*n+j]=[u,v];
    if(p){valid++;zmin=Math.min(zmin,p[2]);zmax=Math.max(zmax,p[2]);}
  }
  if(!valid)throw new Error('La superficie no tiene valores reales y finitos en este dominio.');
  const span=zmax-zmin||1,g=uploadGrid(samples,res,p=>p?(p[2]-zmin)/span:0);
  state.box={min:[-maxAbs,-maxAbs,-maxAbs],max:[maxAbs,maxAbs,maxAbs]};
  state.data={minSceneY:g.minSceneY};state.pick={flat:g.flat,uv,res};
  buildGenerators(c,U,V);
  $('surface-stats').textContent=`${valid.toLocaleString('es-ES')} puntos · ${g.triangles.toLocaleString('es-ES')} triángulos · z ∈ [${fmt(zmin)}, ${fmt(zmax)}] · proporción 1:1:1`;
}
function buildGenerators(c,U,V){
  drop(state.genMesh);state.genMesh=null;
  const info=c.sub&&c.sub!=='general'?generatedInfo(c):null;
  state.genInfo=info;
  $('gen-formula').textContent=info?info.lines.join('\n'):'';
  if(!c.sub||c.sub==='general'||!state.gen.show)return;
  const s=state.parameters,view=state.view,m=new G.ColorMesh(),N=160;
  const curve=(fn,range,col,rad)=>{const pts=[];for(let k=0;k<=N;k++){const p=fn(range[0]+(range[1]-range[0])*k/N);pts.push(p&&p.every(Number.isFinite)?G.toScene(p,view):null);}m.tube(pts,rad,col,8);};
  const partial=state.gen.s<.999;
  if(c.sub==='revolution'){
    curve(a=>c.gen(a,s),c.u,GEN_COL.gen,.016);
    if(partial){const t=V[1];curve(a=>{const p=c.gen(a,s);return [p[0]*Math.cos(t),p[0]*Math.sin(t),p[2]];},c.u,GEN_COL.genLight,.013);}
  }else if(c.sub==='translation'){
    const p0=c.cross(s).p0;
    curve(a=>c.alpha(a,s),c.u,GEN_COL.gen,.016);
    curve(b=>c.beta(b,s),c.v,GEN_COL.dir,.016);
    m.sphere(G.toScene(p0,view),.03,GEN_COL.p0);
    if(partial){const b=c.beta(V[1],s);curve(a=>{const x=c.alpha(a,s);return [x[0]+b[0]-p0[0],x[1]+b[1]-p0[1],x[2]+b[2]-p0[2]];},c.u,GEN_COL.genLight,.013);}
  }else{
    curve(a=>c.alpha(a,s),c.u,GEN_COL.dir,.016);
    const K=16;
    for(let k=0;k<=K;k++){
      const a=c.u[0]+(c.u[1]-c.u[0])*k/K;if(a>U[1]+1e-9)break;
      const x=c.alpha(a,s),d=c.g(a,s);
      m.cylinder(G.toScene(G.add(x,G.mulS(d,c.v[0])),view),G.toScene(G.add(x,G.mulS(d,c.v[1])),view),.006,GEN_COL.ruling,6);
    }
    const x=c.alpha(U[1],s),d=c.g(U[1],s);
    m.cylinder(G.toScene(G.add(x,G.mulS(d,c.v[0])),view),G.toScene(G.add(x,G.mulS(d,c.v[1])),view),.013,GEN_COL.gen,8);
  }
  state.genMesh=uploadColor(m);
}
function regenerateImplicit(c){
  const {F}=bound(),D=state.domain,N=clamp(Math.round(state.resolution*.62),16,60);
  const box={min:[-D,-D,-D],max:[D,D,D]};
  const pts=G.implicitMesh(F,box,N);
  if(!pts.length)throw new Error('La superficie no aparece dentro de la caja ±'+D+'. Prueba otra ecuación o amplía la caja.');
  const s=1.2/D;state.view={S:[s,s,s]};
  const verts=new Float32Array(pts.length/3*7),flat=new Array(pts.length);let minY=Infinity;
  for(let k=0,o=0;k<pts.length;k+=3,o+=7){
    const p=[pts[k],pts[k+1],pts[k+2]],q=G.toScene(p,state.view),nn=G.normalToScene(G.gradient(F,p,1e-4),state.view);
    verts.set([q[0],q[1],q[2],nn[0],nn[1],nn[2],(p[2]+D)/(2*D)],o);flat[k]=q[0];flat[k+1]=q[1];flat[k+2]=q[2];minY=Math.min(minY,q[1]);
  }
  drop(state.surface);drop(state.wire);
  const vbo=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,verts,gl.STATIC_DRAW);
  state.surface={buffer:vbo,indices:null,count:pts.length/3,stride:28};state.surfaceCPU={verts,idx:null};
  // "Malla" de una superficie implícita: curvas de nivel x = cte, y = cte, z = cte.
  const lines=[],wireColor=[.18,.32,.41];
  for(const [axis,n] of [['x',[1,0,0]],['y',[0,1,0]],['z',[0,0,1]]])for(let q=-4;q<=4;q++){
    for(const [a,b] of G.sectionSegments(F,n,q*D/5,box,70)){const pa=G.toScene(a,state.view),pb=G.toScene(b,state.view);pushLine(lines,pa,pb,wireColor);}
  }
  state.wire=createLineBuffer(lines);
  state.box=box;state.data={minSceneY:minY};state.pick={flat};
  $('surface-stats').textContent=`${(pts.length/9).toLocaleString('es-ES')} triángulos · caja [−${D}, ${D}]³ · rejilla ${N}³ · proporción 1:1:1`;
}
function regenerateIcurve(c){
  const {F}=bound(),D=state.domain,N=clamp(state.resolution*5,120,420);
  const box={min:[-D,-D,-1],max:[D,D,1]};
  const segs=G.sectionSegments(F,[0,0,1],0,box,N);
  if(!segs.length)throw new Error('La curva no aparece en la ventana [−'+D+', '+D+']². Prueba otra ecuación o amplía la ventana.');
  const s=1.2/D;state.view={S:[s,s,s]};
  const mesh=new G.ColorMesh(),col=C('curve'),flat=[];
  for(const [a,b] of segs){const pa=G.toScene(a,state.view),pb=G.toScene(b,state.view);mesh.cylinder(pa,pb,.014*state.curveW,col,8);flat.push(...pa);}
  drop(state.curveMesh);state.curveMesh=uploadColor(mesh);
  state.box={min:[-D,-D,-D],max:[D,D,D]};state.data={minSceneY:-.02};state.pick={flat};
  $('surface-stats').textContent=`${segs.length.toLocaleString('es-ES')} segmentos · ventana [−${D}, ${D}]² · rejilla ${N}² · proporción 1:1`;
}
function surfaceColorMesh(F,pts,color){
  const m=new G.ColorMesh();
  for(let k=0;k<pts.length;k+=9){
    const v=[0,3,6].map(o=>[pts[k+o],pts[k+o+1],pts[k+o+2]]);
    const sc=v.map(p=>G.toScene(p,state.view)),nn=v.map(p=>G.normalToScene(G.gradient(F,p,1e-4),state.view));
    m.vertex(sc[0],nn[0],color);m.vertex(sc[1],nn[1],color);m.vertex(sc[2],nn[2],color);
  }
  return m;
}
// Superficies de la curva intersección: F azul y G naranja, bien saturados para que se distingan sobre fondo blanco.
// Nombres de las dos superficies: los del ejemplo cargado, si las ecuaciones no se han cambiado.
const normEq=t=>String(t).replace(/\s+/g,'');
function scurveNames(){
  const f=normEq($('scurve-f').value),g=normEq($('scurve-g').value);
  const p=PRESETS.scurve.find(q=>normEq(q.F)===f&&normEq(q.G)===g);
  return p?[p.fn,p.gn]:['Superficie F','Superficie G'];
}
const NORMAL_LINE=[.48,.26,.82],ARC_COL=[.96,.66,.08];
// Planos del triedro: osculador (T, N), normal (N, B) y rectificante (T, B)
const FR_PLANE={O:[.2,.55,.95],N:[.55,.36,.85],R:[.25,.72,.42]};
const SURF_F=[.1,.4,.86],SURF_G=[.97,.5,.06],SCURVE_COL={light:[.08,.08,.14],dark:[1,1,1]};
const scurveAlpha=()=>isLight()?.55:.42;
function regenerateScurve(c){
  const {F,G:Gf}=bound(),D=state.domain,N=clamp(Math.round(state.resolution*.62),16,60);
  const box={min:[-D,-D,-D],max:[D,D,D]};
  const s=1.2/D;state.view={S:[s,s,s]};
  const mF=G.implicitMesh(F,box,N),mG=G.implicitMesh(Gf,box,N);
  if(!mF.length||!mG.length)throw new Error('Alguna de las dos superficies no aparece en la caja ±'+D+'. Prueba otras ecuaciones o amplía la caja.');
  const segs=G.intersectionSegments(F,Gf,mF);
  if(!segs.length)throw new Error('Las dos superficies no se cortan dentro de la caja ±'+D+'.');
  const mesh=new G.ColorMesh(),col=state.curveColor!=='auto'?C('curve'):SCURVE_COL[isLight()?'light':'dark'],flat=[];let minY=Infinity;
  for(const [a,b] of segs){const pa=G.toScene(a,state.view),pb=G.toScene(b,state.view);mesh.cylinder(pa,pb,.02*state.curveW,col,8);flat.push(...pa);}
  for(let k=2;k<mF.length;k+=3)minY=Math.min(minY,mF[k]*s);
  drop(state.curveMesh);state.curveMesh=uploadColor(mesh);
  for(const t of state.scurveTrans||[])drop(t.desc);
  state.scurveTrans=[{desc:uploadColor(surfaceColorMesh(F,mF,SURF_F))},{desc:uploadColor(surfaceColorMesh(Gf,mG,SURF_G))}].filter(t=>t.desc);
  state.box=box;state.data={minSceneY:Number.isFinite(minY)?minY:-1.2};state.pick={flat};
  $('surface-stats').textContent=`${segs.length.toLocaleString('es-ES')} segmentos de curva · caja [−${D}, ${D}]³ · rejilla ${N}³ · proporción 1:1:1`;
}
function regenerateCurve(c){
  const {r}=bound(),M=state.resolution*8,pts=[],ts=[];let maxAbs=0,valid=0;
  for(let k=0;k<=M;k++){const t=c.t[0]+(c.t[1]-c.t[0])*k/M,p=r(t);pts.push(p);ts.push(t);if(p){valid++;maxAbs=Math.max(maxAbs,...p.map(Math.abs));}}
  if(valid<2)throw new Error('La curva no tiene valores reales y finitos en este intervalo.');
  const s=1.2/(maxAbs||1);state.view={S:[s,s,s]};
  const scene=pts.map(p=>p&&G.toScene(p,state.view));
  const mesh=new G.ColorMesh();mesh.tube(scene,.016*state.curveW,C('curve'),10);
  drop(state.curveMesh);state.curveMesh=uploadColor(mesh);
  if(state.curveMesh)state.curveMesh.stride=36;
  const flat=[];for(const p of scene)flat.push(...(p||[1e9,1e9,1e9]));
  state.box={min:[-maxAbs,-maxAbs,-maxAbs],max:[maxAbs,maxAbs,maxAbs]};
  state.data={minSceneY:Math.min(...scene.filter(Boolean).map(p=>p[1]))};state.pick={flat,ts};
  const len=pts.reduce((L,p,k)=>k&&p&&pts[k-1]?L+G.norm(G.sub(p,pts[k-1])):L,0);
  $('surface-stats').textContent=`${valid.toLocaleString('es-ES')} puntos · t ∈ [${fmt(c.t[0])}, ${fmt(c.t[1])}] · longitud ≈ ${fmt(len)} · proporción 1:1:1`;
}
function regenerate(){
  const c=state.compiled;if(!c)return;
  if(c.type==='explicit')regenerateExplicit(c);
  else if(c.type==='parametric')regenerateParametric(c);
  else if(c.type==='implicit')regenerateImplicit(c);
  else if(c.type==='icurve')regenerateIcurve(c);
  else if(c.type==='scurve')regenerateScurve(c);
  else regenerateCurve(c);
  buildAxes();rebuildOverlays();
}

// Ejes con marcas en cada unidad y flechas en el sentido positivo.
function niceStep(extent){const raw=extent/6,p=10**Math.floor(Math.log10(raw)),m=raw/p;return (m<1.5?1:m<3.5?2:m<7.5?5:10)*p;}
// Curvas planas en el ordenador: vista 2D (sin perspectiva, x horizontal, y vertical).
const isFlat=()=>!state.xrSession&&(state.type==='icurve'||(state.type==='curve'&&state.csub==='plane'));
function buildAxes(){
  if(isFlat())return buildAxes2D();
  state.tickLabels=[];
  const lt=isLight(),axes=[],grid=[],cx=lt?[.85,.25,.22]:[1,.44,.42],cy=lt?[.18,.6,.32]:[.45,.88,.62],cz=lt?[.2,.42,.85]:[.39,.66,1],L=1.45,S=state.view.S;
  pushLine(axes,[-L,0,0],[L,0,0],cx);pushLine(axes,[0,0,L],[0,0,-L],cy);pushLine(axes,[0,-L,0],[0,L,0],cz);
  const tick=.03;
  [[0,cx],[1,cy],[2,cz]].forEach(([i,col])=>{
    const ext=L/S[i],step=Math.max(1,niceStep(ext));
    for(let v=step;v<ext;v+=step)for(const sg of [1,-1]){
      const p=[0,0,0];p[i]=sg*v;const q=G.toScene(p,state.view);
      if(i===2){pushLine(axes,[q[0]-tick,q[1],q[2]],[q[0]+tick,q[1],q[2]],col);pushLine(axes,[q[0],q[1],q[2]-tick],[q[0],q[1],q[2]+tick],col);}
      else{pushLine(axes,[q[0],q[1]-tick,q[2]],[q[0],q[1]+tick,q[2]],col);}
    }
  });
  const lightBg=state.background&&state.background!=='dark';
  for(let i=-6;i<=6;i++){const c=lightBg?(i===0?[.38,.48,.55]:[.6,.67,.72]):(i===0?[.16,.34,.39]:[.12,.21,.27]),a=i*.2;pushLine(grid,[a,-.015,-1.2],[a,-.015,1.2],c);pushLine(grid,[-1.2,-.015,a],[1.2,-.015,a],c);}
  drop(state.axesBuffer);drop(state.gridBuffer);drop(state.axesMesh);
  state.axesBuffer=createLineBuffer(axes);state.gridBuffer=createLineBuffer(grid);
  const m=new G.ColorMesh();
  m.arrow([L-.001,0,0],[.12,0,0],.012,cx);m.arrow([0,0,-L+.001],[0,0,-.12],.012,cy);m.arrow([0,L-.001,0],[0,.12,0],.012,cz);
  state.axesMesh=uploadColor(m);
}

function buildAxes2D(){
  const lt=isLight(),axes=[],grid=[],cx=lt?[.85,.25,.22]:[1,.44,.42],cy=lt?[.18,.6,.32]:[.45,.88,.62],S=state.view.S,L=1.45,tick=.025;
  const labels=[];
  // Papel cuadriculado en unidades reales y ejes con números
  const step=Math.max(.5,niceStep(L/S[0]));
  const gridCol=lt?[.78,.81,.84]:[.2,.3,.36];
  for(let v=-Math.floor(L/S[0]/step)*step;v<=L/S[0]+1e-9;v+=step){
    const a=v*S[0];if(Math.abs(a)>L)continue;
    pushLine(grid,[a,-.02,-L],[a,-.02,L],gridCol);pushLine(grid,[-L,-.02,-a],[L,-.02,-a],gridCol);
    if(Math.abs(v)>1e-9){
      pushLine(axes,[a,0,-tick],[a,0,tick],cx);pushLine(axes,[-tick,0,-a],[tick,0,-a],cy);
      const t=G.fmtNum(v,2);labels.push({p:[a,0,0],text:t,dx:0,dy:14},{p:[0,0,-a],text:t,dx:-10,dy:0,right:true});
    }
  }
  labels.push({p:[0,0,0],text:'0',dx:-8,dy:12,right:true});
  pushLine(axes,[-L,0,0],[L,0,0],cx);pushLine(axes,[0,0,L],[0,0,-L],cy);
  labels.push({p:[L+.14,0,0],text:'x',dx:4,dy:-12,axis:true},{p:[0,0,-L-.14],text:'y',dx:12,dy:0,axis:true});
  drop(state.axesBuffer);drop(state.gridBuffer);drop(state.axesMesh);
  state.axesBuffer=createLineBuffer(axes);state.gridBuffer=createLineBuffer(grid);
  const m=new G.ColorMesh();m.arrow([L-.001,0,0],[.12,0,0],.012,cx);m.arrow([0,0,-L+.001],[0,0,-.12],.012,cy);
  state.axesMesh=uploadColor(m);state.tickLabels=labels;buildTickLabels();
}
function buildTickLabels(){
  const box=$('tick-labels');box.replaceChildren();
  for(const l of state.tickLabels||[]){const d=document.createElement('span');d.className='tick-label'+(l.axis?' axis':'');d.textContent=l.text;box.append(d);l.el=d;}
}
function placeTickLabels(vp){
  const box=$('tick-labels'),flat=isFlat()&&state.axes&&state.mode!=='tarjeta';box.hidden=!flat;if(!flat)return;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  for(const l of state.tickLabels||[]){
    const p=G.transformPoint(vp,l.p);const x=(p[0]*.5+.5)*w+l.dx,y=(1-(p[1]*.5+.5))*h+l.dy;
    l.el.style.transform=`translate(${x}px,${y}px) translate(${l.right?'-100%':'-50%'},-50%)`;
  }
}

// ---------------------------------------------------------------------------
// Herramientas: triedro de Frenet, plano de corte, plano tangente
const F2=v=>G.fmtNum(v,3),V3=v=>G.fmtVec(v,3);
// ---- Derivadas simbólicas (se calculan una vez por ecuación) ----
const SV=v=>'('+v.map(S.show).join(', ')+')';
const EX=(v,o)=>{const e=S.exactForm(v,o);return e?F2(v)+' (= '+e+')':F2(v);};
function symData(c){
  if(c._sym!==undefined)return c._sym;
  let r=null;
  try{
    const z=c.sym;
    if(z?.comps){const a=z.comps.map(S.prepare),d1=a.map(n=>S.d(n,'t')),d2=d1.map(n=>S.d(n,'t')),d3=d2.map(n=>S.d(n,'t'));r={a,d1,d2,d3};}
    else if(z?.f){const f=S.prepare(z.f);r={grad:[S.d(f,'x'),S.d(f,'y')]};}
    else if(z?.F){const F=S.prepare(z.F),Gg=S.prepare(z.G),gF=['x','y','z'].map(v=>S.d(F,v)),gG=['x','y','z'].map(v=>S.d(Gg,v));r={gF,gG,cr:S.crossSym(gF,gG)};}
    else if(z?.F3){const F=S.prepare(z.F3);r={g3:['x','y','z'].map(v=>S.d(F,v))};}
    else if(z?.fxy){const f=S.prepare(z.fxy);r={fx:S.d(f,'x'),fy:S.d(f,'y')};}
    else if(z?.surf){const a=z.surf.map(S.prepare),ru=a.map(n=>S.d(n,'u')),rv=a.map(n=>S.d(n,'v'));r={ru,rv,cr:S.crossSym(ru,rv)};}
  }catch(e){r=null;}
  c._sym=r;return r;
}
const symEval=(v,scope)=>v.map(n=>S.evaluate(n,{...state.parameters,...scope}));
function paramLine(c){const ks=c.params||[];return ks.length?'con '+ks.map(k=>k+' = '+F2(state.parameters[k])).join('; '):'';}
function planeTerm(c,name,v){const vv=Math.abs(v)<5e-4?name:`(${name} ${v<0?'+':'−'} ${G.fmtNum(Math.abs(v),3)})`,ac=Math.abs(c);return {zero:ac<5e-4,neg:c<-5e-4,txt:(Math.abs(ac-1)<5e-4?'':`${G.fmtNum(ac,3)}·`)+vv};}
// Sin términos con coeficiente 0 y sin «1·»
function joinTerms(terms,lead=true){const ts=terms.filter(t=>!t.zero);if(!ts.length)return lead?'0':'';return ts.map((t,i)=>i===0&&lead?(t.neg?'−':'')+t.txt:(t.neg?' − ':' + ')+t.txt).join('');}
function tangentBasisPatch(m,P,n,half,color){
  const {e1,e2}=G.planeBasis(n);
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>G.toScene(G.add(P,G.add(G.mulS(e1,a*half),G.mulS(e2,b*half))),state.view));
  m.polygon(corners,color);
}
let panelRepaintAt=0;
function rebuildOverlays(){
  const c=state.compiled;if(!c)return;
  const T=state.tools,view=state.view,op=new G.ColorMesh(),trans=[],b=bound();
  const info={frenet:[],cut:[],tangent:[],arc:[]};
  const ext=Math.max(...state.box.max.map((v,i)=>v-state.box.min[i]))/2;
  if(c.type==='curve'){
    const t=c.t[0]+(c.t[1]-c.t[0])*T.fr.s;
    info.frenet.push('t₀ = '+EX(t,{pi:true}));
    const EL=T.fr.el,anyEl=!c.planar&&Object.values(EL).some(Boolean);
    if(T.fr.on||anyEl){
      const f=G.frenetFrame(b.r,t,Math.max(1e-3,(c.t[1]-c.t[0])*2e-4));
      if(!f){info.frenet.push('La curva no está definida en este punto.');}
      else{
        const P=G.toScene(f.point,view);op.sphere(P,.028,C('point'));
        info.frenet.push('α(t₀) = '+(c.planar?'('+F2(f.point[0])+', '+F2(f.point[1])+')':V3(f.point)));
        const sd=symData(c);
        const L=.4,dir=v=>G.mulS(G.normalize(G.toScene(v,view)),L);
        const P2=v=>'('+F2(v[0])+', '+F2(v[1])+')';
        if(f.singular)info.frenet.push(c.planar?"α'(t) = 0: punto singular, no hay recta tangente.":"α'(t) = 0: punto singular, no hay triedro.");
        else if(c.planar){
          // Curva plana: solo las rectas tangente y normal en α(t)
          const p=f.point,d=f.d1,u=G.normalize([d[0],d[1],0]),nn=[-u[1],u[0],0],Ln=ext*.75;
          op.cylinder(G.toScene(G.add(p,G.mulS(u,-Ln)),view),G.toScene(G.add(p,G.mulS(u,Ln)),view),.009,COL.tanPlane,8);
          op.cylinder(G.toScene(G.add(p,G.mulS(nn,-Ln)),view),G.toScene(G.add(p,G.mulS(nn,Ln)),view),.009,NORMAL_LINE,8);
          if(T.show){
            if(sd)info.frenet.push("α'(t) = "+SV(sd.d1));
            info.frenet.push("α'(t₀) = "+P2(d),"‖α'(t₀)‖ = "+EX(f.speed),
              'Recta tangente: '+joinTerms([planeTerm(d[1],'x',p[0]),planeTerm(-d[0],'y',p[1])])+' = 0',
              'Recta normal: '+joinTerms([planeTerm(d[0],'x',p[0]),planeTerm(d[1],'y',p[1])])+' = 0');
          }else info.frenet.push("Calcula α'(t), ‖α'(t)‖ y las rectas tangente y normal,",'y marca «Comprobar mis cálculos».');
        }else{
          if(T.fr.on){op.arrow(P,dir(f.T),.011,COL.T);
          if(f.N){op.arrow(P,dir(f.N),.011,COL.N);op.arrow(P,dir(f.B),.011,C('B'));}}
          // Rectas y planos del triedro, cada uno por separado
          const p=f.point,Ln=ext*.8,line=(u,col)=>op.cylinder(G.toScene(G.add(p,G.mulS(u,-Ln)),view),G.toScene(G.add(p,G.mulS(u,Ln)),view),.008,col,8);
          const plane=(n,col)=>{const pm=new G.ColorMesh();tangentBasisPatch(pm,p,n,ext*.32,col);trans.push({mesh:pm,alpha:.52});};
          if(EL.lT)line(f.T,COL.T);
          if(f.N){if(EL.lN)line(f.N,COL.N);if(EL.lB)line(f.B,C('B'));
            if(EL.pO)plane(f.B,FR_PLANE.O);if(EL.pN)plane(f.T,FR_PLANE.N);if(EL.pR)plane(f.N,FR_PLANE.R);}
          else if(EL.pN)plane(f.T,FR_PLANE.N);
          if(T.show){
            // Con derivadas exactas, κ y τ salen sin error de aproximación
            let d1=f.d1,d2=f.d2,kap=f.kappa,tau=f.tau,sp=f.speed;
            if(sd){
              d1=symEval(sd.d1,{t});d2=symEval(sd.d2,{t});const d3=symEval(sd.d3,{t}),cr=G.cross(d1,d2),nc=G.norm(cr);
              if([...d1,...d2,...d3].every(Number.isFinite)){sp=G.norm(d1);kap=nc/sp**3;tau=nc>1e-12?G.dot(cr,d3)/(nc*nc):0;}
              info.frenet.push("α'(t) = "+SV(sd.d1),"α''(t) = "+SV(sd.d2));
            }
            info.frenet.push("α'(t₀) = "+V3(d1),"α''(t₀) = "+V3(d2),"‖α'(t₀)‖ = "+EX(sp),'T = '+V3(f.T));
            if(f.N)info.frenet.push('N = '+V3(f.N),'B = '+V3(f.B),'Curvatura κ = '+EX(kap),'Torsión τ = '+EX(tau),'Radio de curvatura 1/κ = '+EX(1/kap));
            else info.frenet.push('κ = 0 (tramo recto): N y B no están definidos.');
            if(anyEl){
              const cr=G.cross(d1,d2),nn=G.cross(cr,d1),P0=V3(p),pt=n=>joinTerms([planeTerm(n[0],'x',p[0]),planeTerm(n[1],'y',p[1]),planeTerm(n[2],'z',p[2])])+' = 0';
              if(EL.lT)info.frenet.push('Recta tangente: (x, y, z) = '+P0+' + λ·'+V3(d1));
              if(EL.pN)info.frenet.push('Plano normal: '+pt(d1));
              if(f.N){
                if(EL.lN)info.frenet.push('Recta normal principal: (x, y, z) = '+P0+' + λ·'+V3(nn));
                if(EL.lB)info.frenet.push('Recta binormal: (x, y, z) = '+P0+" + λ·"+V3(cr));
                if(EL.pO)info.frenet.push('Plano osculador: '+pt(cr));
                if(EL.pR)info.frenet.push('Plano rectificante: '+pt(nn));
              }
            }
          }else info.frenet.push('Calcula T, N, B, κ, τ, el radio de curvatura'+(anyEl?' y las rectas y planos marcados':'')+',','y marca «Comprobar mis cálculos».');
        }
      }
    }
  }
  if(c.type==='curve'&&T.arc.on){
    // Longitud de arco entre t₁ y t₂: tramo resaltado y L = ∫ ‖α'(t)‖ dt (regla de Simpson con la derivada exacta)
    const t1=T.arc.a,t2=T.arc.b,sd=symData(c),h0=Math.max(1e-4,Math.abs(t2-t1)*1e-4);
    const speed=t=>{if(sd){const v=symEval(sd.d1,{t});if(v.every(Number.isFinite))return Math.hypot(...v);}
      const p=b.r(t+h0),q=b.r(t-h0);return p&&q?G.norm(G.sub(p,q))/(2*h0):NaN;};
    const M=200,pts=[];for(let k=0;k<=M;k++){const p=b.r(t1+(t2-t1)*k/M);pts.push(p&&G.toScene(p,view));}
    op.tube(pts,.024*state.curveW,ARC_COL,10);
    const pa=b.r(t1),pb=b.r(t2);if(pa)op.sphere(G.toScene(pa,view),.03,ARC_COL);if(pb)op.sphere(G.toScene(pb,view),.03,ARC_COL);
    let L=0;const n=600,hh=(t2-t1)/n;for(let k=0;k<=n;k++){const w=k===0||k===n?1:k%2?4:2;L+=w*speed(t1+k*hh);}L*=hh/3;
    info.arc.push('t ∈ ['+EX(t1,{pi:true})+', '+EX(t2,{pi:true})+']');
    if(T.show){
      if(sd){try{info.arc.push("‖α'(t)‖ = "+S.show(S.normSym(sd.d1)));}catch{}}
      info.arc.push(Number.isFinite(L)?'L = ∫ ‖α\'(t)‖ dt = '+EX(L,{pi:true}):'La curva no está definida en todo el tramo.');
    }else info.arc.push("Calcula ‖α'(t)‖ y L = ∫ ‖α'(t)‖ dt entre t₁ y t₂,",'y marca «Comprobar mis cálculos».');
  }
  if((c.type==='explicit'||c.type==='implicit')&&T.cut.on){
    const pl=G.cutPlane(T.cut.orient,T.cut.k,T.cut.m);
    const poly=G.planeBoxPolygon(pl.n,pl.d,state.box);
    if(poly.length){const pm=new G.ColorMesh(),lb=!state.xrSession&&state.background&&state.background!=='dark';pm.polygon(poly.map(p=>G.toScene(p,view)),lb?[.42,.48,.56]:COL.cutPlane);trans.push({mesh:pm,alpha:lb?.32:.26});}
    const segs=G.sectionSegments(b.F,pl.n,pl.d,state.box,state.cutDragActive?90:150);
    const lightBg=!state.xrSession&&state.background&&state.background!=='dark',secCol=lightBg?[.08,.1,.16]:COL.section;
    for(const [a,q] of segs)op.cylinder(G.toScene(a,view),G.toScene(q,view),.011,secCol,6);
    info.cut.push(pl.label);
    info.cut.push(segs.length?'¿Qué cónica es la curva resaltada? Compruébalo con tu cálculo.':'El plano no corta la superficie dentro de la caja.');
  }
  if((c.type==='explicit'||c.type==='implicit')&&T.cut.family){
    // Familia de secciones paralelas al plano elegido (como las curvas de nivel de un mapa topográfico)
    const o=T.cut.orient,ax=o==='x'?0:o==='y'?1:2,lo=state.box.min[ax],hi=state.box.max[ax],NF=9,ks=[];
    for(let i=0;i<NF;i++){
      const k=lo+(hi-lo)*(i+.5)/NF,pl=G.cutPlane(o,k,T.cut.m),q=i/(NF-1),col=[.15+.75*q,.35-.1*q,.85-.65*q];
      const segs=G.sectionSegments(b.F,pl.n,pl.d,state.box,80);
      for(const [a,qq] of segs)op.cylinder(G.toScene(a,view),G.toScene(qq,view),.0075,col,5);
      if(segs.length)ks.push(F2(k));
    }
    info.cut.push('Familia de secciones '+({x:'x = k',y:'y = k',z:'z = k',zx:'z = '+F2(T.cut.m)+'·x + k',zy:'z = '+F2(T.cut.m)+'·y + k'}[o])+' para k = '+(ks.join('; ')||'—'),'De azul (k menor) a rojo (k mayor).');
  }
  if(c.type==='icurve'&&T.tan.on){
    const v=T.tan.vals,Pm=G.projectToImplicit(b.F,[v[0],v[1],0]);
    if(!Pm){info.tangent.push('No se puede situar el punto sobre la curva.','Prueba con otras coordenadas o señálalo directamente sobre ella.');}
    else{
      Pm[2]=0;T.tan.vals=[Pm[0],Pm[1],0];
      const n=G.gradient(b.F,Pm),Ps=G.toScene(Pm,view);op.sphere(Ps,.026,C('point'));
      info.tangent.push('P = ('+F2(Pm[0])+', '+F2(Pm[1])+')');
      if(G.norm(n)<1e-8)info.tangent.push('∇f(P) = 0: punto singular (no hay recta tangente única).');
      else{
        const d=G.normalize([-n[1],n[0],0]),nu=G.normalize([n[0],n[1],0]),L=ext*.75;
        op.cylinder(G.toScene(G.add(Pm,G.mulS(d,-L)),view),G.toScene(G.add(Pm,G.mulS(d,L)),view),.009,COL.tanPlane,8);
        op.cylinder(G.toScene(G.add(Pm,G.mulS(nu,-L)),view),G.toScene(G.add(Pm,G.mulS(nu,L)),view),.009,NORMAL_LINE,8);
        if(T.show){
          const sd=symData(c);let nn=n;
          if(sd){info.tangent.push('∇f(x, y) = '+SV(sd.grad));const g=symEval(sd.grad,{x:Pm[0],y:Pm[1]});if(g.every(Number.isFinite))nn=g;}
          info.tangent.push('∇f(P) = ('+F2(nn[0])+', '+F2(nn[1])+')','‖∇f(P)‖ = '+EX(Math.hypot(nn[0],nn[1])),
            'Recta tangente: '+joinTerms([planeTerm(n[0],'x',Pm[0]),planeTerm(n[1],'y',Pm[1])])+' = 0',
            'Recta normal: '+joinTerms([planeTerm(n[1],'x',Pm[0]),planeTerm(-n[0],'y',Pm[1])])+' = 0');
        }else info.tangent.push('Calcula ∇f(P), ‖∇f(P)‖ y las rectas tangente y normal,','y marca «Comprobar mis cálculos».');
      }
    }
  }
  if(c.type==='scurve'&&T.tan.on){
    const v=T.tan.vals,Pm=G.projectToTwo(b.F,b.G,[v[0],v[1],v[2]]);
    if(!Pm){info.tangent.push('No se puede situar el punto sobre la curva.','Prueba con otro punto o señálalo directamente sobre ella.');}
    else{
      T.tan.vals=[...Pm];
      const gF=G.gradient(b.F,Pm),gG=G.gradient(b.G,Pm),t=G.cross(gF,gG),Ps=G.toScene(Pm,view);
      op.sphere(Ps,.026,C('point'));
      op.arrow(Ps,G.mulS(G.normalToScene(gF,view),.36),.009,[.06,.32,.75]);
      op.arrow(Ps,G.mulS(G.normalToScene(gG,view),.36),.009,[.9,.42,.02]);
      info.tangent.push('P = '+V3(Pm));
      if(G.norm(t)<1e-8*Math.max(1,G.norm(gF)*G.norm(gG)))info.tangent.push('∇F × ∇G = 0: las superficies son tangentes en P','(punto singular de la curva).');
      else{
        const d=G.normalize(t),L=ext*.7;
        op.cylinder(G.toScene(G.add(Pm,G.mulS(d,-L)),view),G.toScene(G.add(Pm,G.mulS(d,L)),view),.008,COL.tanPlane,8);
        op.arrow(Ps,G.mulS(G.normalize(G.toScene(d,view)),.42),.011,COL.N);
        {const pm=new G.ColorMesh();tangentBasisPatch(pm,Pm,t,ext*.3,[.48,.26,.82]);trans.push({mesh:pm,alpha:.6});}
        if(T.show){
          const sd=symData(c);let a=gF,bb=gG;
          if(sd){const P3={x:Pm[0],y:Pm[1],z:Pm[2]},ea=symEval(sd.gF,P3),eb=symEval(sd.gG,P3);if([...ea,...eb].every(Number.isFinite)){a=ea;bb=eb;}
            info.tangent.push('∇F(x, y, z) = '+SV(sd.gF),'∇G(x, y, z) = '+SV(sd.gG),'∇F × ∇G = '+SV(sd.cr));}
          const tt=G.cross(a,bb);
          info.tangent.push('∇F(P) = '+V3(a),'∇G(P) = '+V3(bb),'Vector tangente ∇F(P) × ∇G(P) = '+V3(tt),'Recta tangente: (x, y, z) = P + λ·(∇F × ∇G)','Plano normal: '+joinTerms([planeTerm(tt[0],'x',Pm[0]),planeTerm(tt[1],'y',Pm[1]),planeTerm(tt[2],'z',Pm[2])])+' = 0');
        }
        else info.tangent.push('Calcula ∇F(P), ∇G(P) y ∇F × ∇G','y marca «Comprobar mis cálculos».');
      }
    }
  }
  if(c.type==='parametric'&&T.tan.coord){
    // Curvas coordenadas por P (independientes del plano tangente): v = v₀ (tangente φ_u, naranja) y u = u₀ (tangente φ_v, rosa)
    const v=T.tan.vals,P0=b.r(v[0],v[1]);
    if(P0){
      if(!T.tan.on)op.sphere(G.toScene(P0,view),.026,C('point'));
      const M=140,cu=[],cv=[];
      for(let k2=0;k2<=M;k2++){
        const a=c.u[0]+(c.u[1]-c.u[0])*k2/M,bb=c.v[0]+(c.v[1]-c.v[0])*k2/M;
        const p1=b.r(a,v[1]),p2=b.r(v[0],bb);cu.push(p1&&G.toScene(p1,view));cv.push(p2&&G.toScene(p2,view));
      }
      op.tube(cu,.008,COL.ru,8);op.tube(cv,.008,COL.rv,8);
    }
  }
  if(c.type!=='curve'&&c.type!=='icurve'&&c.type!=='scurve'&&T.tan.on){
    let Pm=null,n=null,extra=null;const v=T.tan.vals;
    if(c.type==='implicit'){
      Pm=G.projectKeepXY(b.F,[v[0],v[1],v[2]]);
      if(Pm){T.tan.vals=[...Pm];n=G.gradient(b.F,Pm);}
    }else if(c.type==='explicit'){
      const z=b.f(v[0],v[1]);
      if(Number.isFinite(z)){Pm=[v[0],v[1],z];const d=G.partials(b.f,v[0],v[1]);n=[-d.fa,-d.fb,1];extra=d;}
    }else{
      const p=b.r(v[0],v[1]),d=p&&G.partialsVec(b.r,v[0],v[1]);
      if(p&&d){Pm=p;n=G.cross(d.ru,d.rv);extra=d;}
    }
    if(!Pm){info.tangent.push('No se puede situar el punto sobre la superficie.','Prueba con otras coordenadas o señálalo directamente sobre ella.');}
    else{
      const Ps=G.toScene(Pm,view);op.sphere(Ps,.026,C('point'));
      info.tangent.push((c.type==='parametric'?`(u₀, v₀) = (${F2(v[0])}, ${F2(v[1])})   P = `:'P = ')+V3(Pm));
      if(G.norm(n)<1e-8){info.tangent.push('El vector normal es nulo: punto singular.');}
      else{
        const pm=new G.ColorMesh();tangentBasisPatch(pm,Pm,n,ext*.28,COL.tanPlane);trans.push({mesh:pm,alpha:.42});
        op.arrow(Ps,G.mulS(G.normalToScene(n,view),.42),.011,C('normal'));
        if(T.tan.nline){const u=G.normalize(n),Ln=ext*.8;op.cylinder(G.toScene(G.add(Pm,G.mulS(u,-Ln)),view),G.toScene(G.add(Pm,G.mulS(u,Ln)),view),.007,C('normal'),8);}
        if(c.type==='parametric'){
          const ru=G.toScene(extra.ru,view),rv=G.toScene(extra.rv,view),k=.42/Math.max(G.norm(ru),G.norm(rv),1e-9);
          op.arrow(Ps,G.mulS(ru,k),.009,COL.ru);op.arrow(Ps,G.mulS(rv,k),.009,COL.rv);
        }
        if(T.show){
          const sd=symData(c),ok=v=>v.every(Number.isFinite);
          if(c.type==='implicit'){
            let g=n;if(sd){info.tangent.push('∇F(x, y, z) = '+SV(sd.g3));const e=symEval(sd.g3,{x:Pm[0],y:Pm[1],z:Pm[2]});if(ok(e))g=e;}
            info.tangent.push('∇F(P) = '+V3(g),'Plano tangente:',joinTerms([planeTerm(g[0],'x',Pm[0]),planeTerm(g[1],'y',Pm[1]),planeTerm(g[2],'z',Pm[2])])+' = 0');
            if(T.tan.nline)info.tangent.push('Recta normal: (x, y, z) = '+V3(Pm)+' + λ·'+V3(g));}
          else if(c.type==='explicit'){
            let fa=extra.fa,fb=extra.fb;
            if(sd){info.tangent.push('f_x(x, y) = '+S.show(sd.fx),'f_y(x, y) = '+S.show(sd.fy));const e=symEval([sd.fx,sd.fy],{x:Pm[0],y:Pm[1]});if(ok(e))[fa,fb]=e;}
            info.tangent.push(`f_x(P) = ${F2(fa)}   ·   f_y(P) = ${F2(fb)}`,'Plano tangente:','z = '+F2(Pm[2])+joinTerms([planeTerm(fa,'x',Pm[0]),planeTerm(fb,'y',Pm[1])],false),'Normal: (−f_x, −f_y, 1) = '+V3([-fa,-fb,1]));
            if(sd){try{info.tangent.push('Elemento de área √(1 + f_x² + f_y²) = '+S.show(S.normSym([sd.fx,sd.fy,{type:'num',v:1}])));}catch{}}
            info.tangent.push('√(1 + f_x² + f_y²) en P = '+EX(Math.hypot(1,fa,fb)));
            if(T.tan.nline)info.tangent.push('Recta normal: (x, y, z) = '+V3(Pm)+' + λ·'+V3([-fa,-fb,1]));}
          else{
            const nm='φ';let ru=extra.ru,rv=extra.rv;
            if(sd){info.tangent.push(nm+'_u(u, v) = '+SV(sd.ru),nm+'_v(u, v) = '+SV(sd.rv),nm+'_u × '+nm+'_v = '+SV(sd.cr));
              const sc={u:v[0],v:v[1]},a1=symEval(sd.ru,sc),a2=symEval(sd.rv,sc);if(ok([...a1,...a2])){ru=a1;rv=a2;}}
            const nn=G.cross(ru,rv);
            info.tangent.push(nm+'_u(u₀, v₀) = '+V3(ru),nm+'_v(u₀, v₀) = '+V3(rv),nm+'_u × '+nm+'_v = '+V3(nn),'Normal unitario = '+V3(G.normalize(nn)));
            if(sd){try{info.tangent.push('Elemento de área ‖'+nm+'_u × '+nm+'_v‖ = '+S.show(S.normSym(sd.cr)));}catch{}}
            info.tangent.push('‖'+nm+'_u × '+nm+'_v‖ en (u₀, v₀) = '+EX(G.norm(nn)));
            if(T.tan.nline)info.tangent.push('Recta normal: (x, y, z) = '+V3(Pm)+' + λ·'+V3(nn));
          }
        }else info.tangent.push('Calcula el plano tangente y el vector normal','y marca «Comprobar mis cálculos».');
      }
    }
  }
  drop(state.overlay);for(const t of state.overlayTrans)drop(t.desc);
  state.overlay=uploadColor(op);state.overlayTrans=trans.map(t=>({desc:uploadColor(t.mesh),alpha:t.alpha})).filter(t=>t.desc);
  state.info=info;
  const all=[];if(c.type==='curve'&&state.info.frenet.length)all.push(c.planar?'RECTAS TANGENTE Y NORMAL':'TRIEDRO DE FRENET',...info.frenet);
  if(c.type==='curve'&&T.arc.on&&info.arc.length)all.push((all.length?'\n':'')+'LONGITUD DE ARCO',...info.arc);
  if((T.cut.on||T.cut.family)&&info.cut.length)all.push((all.length?'\n':'')+'PLANO DE CORTE',...info.cut);
  if(T.tan.on&&info.tangent.length)all.push((all.length?'\n':'')+(c.type==='icurve'?'RECTAS TANGENTE Y NORMAL':c.type==='scurve'?'VECTOR TANGENTE Y PLANO NORMAL':'PLANO TANGENTE'),...info.tangent);
  if(T.show&&all.length&&(c.type==='curve'||c.type==='icurve'||c.type==='scurve')&&paramLine(c))all.splice(1,0,'Parámetros: '+paramLine(c).slice(4));
  $('tool-info').textContent=all.join('\n');
  const now=performance.now();
  if(xrPanel&&(!T.fr.play||now-panelRepaintAt>250)){xrPanel.dirty=true;panelRepaintAt=now;}
  syncToolInputs();
}

// ---------------------------------------------------------------------------
// Interfaz del ordenador
function setFeedback(message,error=false){feedback.textContent=message;feedback.classList.toggle('error',error);}
let noticeTimer;
function showNotice(msg){notice.textContent=msg;notice.hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>notice.hidden=true,7000);}
function makeParams(keys){const parent=$('params');parent.replaceChildren();$('params-section').classList.toggle('hidden',!keys.length);
  for(const key of keys){if(!(key in state.parameters))state.parameters[key]=paramDefault(key);
    const wrap=document.createElement('div'),hdr=document.createElement('div'),lab=document.createElement('label'),out=document.createElement('output'),r=document.createElement('input');
    wrap.className='param-item';hdr.className='field-head';lab.textContent=key;out.textContent=Number(state.parameters[key]).toFixed(2);
    r.type='range';r.min='-5';r.max='5';r.step='0.05';r.value=state.parameters[key];r.setAttribute('aria-label',`Parámetro ${key}`);
    r.addEventListener('input',()=>{state.parameters[key]=Number(r.value);out.textContent=Number(r.value).toFixed(2);try{regenerate();setFeedback('Parámetros actualizados.');}catch(e){setFeedback(e.message,true);}});
    hdr.append(lab,out);wrap.append(hdr,r);parent.append(wrap);
  }
}
function submit(){
  const prev={compiled:state.compiled,parameters:state.parameters};
  try{
    const next=compileType(state.type);state.compiled=next;
    const params={};for(const k of next.params)params[k]=prev.parameters[k]??paramDefault(k);state.parameters=params;
    regenerate();makeParams(next.params);
    setFeedback('Representado correctamente.');
    if(next.type==='scurve'){
      const [fn,gn]=scurveNames(),el=$('scene-name'),sp=(c,t)=>{const e=document.createElement('span');e.className=c;e.textContent=t;return e;};
      $('scurve-fn').textContent=fn;$('scurve-gn').textContent=gn;
      el.replaceChildren(sp('sn-f',fn+' '),'F: '+$('scurve-f').value.trim()+'   ·   ',sp('sn-g',gn+' '),'G: '+$('scurve-g').value.trim());
    }else $('scene-name').textContent=next.label.slice(0,70);
    return '';
  }catch(error){
    state.compiled=prev.compiled;state.parameters=prev.parameters;
    try{if(state.compiled)regenerate();}catch{}
    setFeedback(error.message,true);return error.message;
  }
}
function resetToolPoint(){
  const c=state.compiled,T=state.tools;if(!c)return;
  if(c.type==='implicit'){const D=state.domain;T.tan.vals=[D*.35,D*.25,D*.45];}
  else if(c.type==='icurve'){const D=state.domain;T.tan.vals=[D*.4,D*.3,0];}
  else if(c.type==='scurve'&&state.pick?.flat?.length){const f=state.pick.flat,k=3*Math.floor(f.length/3*0.37);T.tan.vals=G.fromScene([f[k],f[k+1],f[k+2]],state.view);}
  else if(c.type==='explicit')T.tan.vals=[state.domain*.2,state.domain*.15,0];
  else if(c.type==='parametric')T.tan.vals=[c.u[0]+(c.u[1]-c.u[0])/3,c.v[0]+(c.v[1]-c.v[0])/8,0];
  T.fr.s=.125;T.cut.k=c.type==='implicit'?0:T.cut.k;
  if(c.type==='curve'){T.arc.a=c.t[0];T.arc.b=c.t[0]+(c.t[1]-c.t[0])/4;$('arc-a').value=S.exactForm(T.arc.a,{pi:true}).replace('π','*pi').replace(/^\*/,'').replace('−','-')||String(+T.arc.a.toFixed(4));$('arc-b').value=S.exactForm(T.arc.b,{pi:true}).replace('π','*pi').replace(/^\*/,'').replace('−','-')||String(+T.arc.b.toFixed(4));}
}
// ---- Secciones: Curvas / Superficies (pantalla de inicio) ----
const SECTION_OF={icurve:'curves',scurve:'curves',curve:'curves',implicit:'surfaces',parametric:'surfaces',explicit:'surfaces'};
const SECTION_NAME={curves:'Curvas',surfaces:'Superficies'};
const lastBySection={curves:'icurve',surfaces:'implicit'};
function applySectionUI(sec){
  state.section=sec;
  document.body.classList.toggle('sec-curves',sec==='curves');document.body.classList.toggle('sec-surfaces',sec==='surfaces');
  for(const el of document.querySelectorAll('[data-in]'))el.classList.toggle('off',el.dataset.in!==sec);
  $('section-title').textContent=SECTION_NAME[sec];$('brand-title').textContent=SECTION_NAME[sec];
  $('crumb-section').textContent=SECTION_NAME[sec].toUpperCase();
  $('section-help').textContent=sec==='curves'?'Elige curvas implícitas (en el plano o en el espacio) o parametrizadas, escribe la ecuación o carga un ejemplo.':'Elige superficies implícitas o parametrizadas (general, de revolución, de traslación o regladas), escribe la ecuación o carga un ejemplo.';
}
function enterSection(sec){
  $('home').classList.add('hidden');
  applySectionUI(sec);
  try{localStorage.setItem('xredu-section',sec);}catch{}
  const target=lastBySection[sec];
  if(state.type!==target||!state.compiled)selectType(target);
  if(xrPanel){xrPanel.page='main';xrPanel.dirty=true;}
}
function goHome(){$('home').classList.remove('hidden');if(xrPanel){xrPanel.page='home';xrPanel.dirty=true;}}
const domainByType={explicit:5,implicit:2.5,icurve:3,scurve:2.3};
function selectType(type,{compile=true}={}){
  const prevType=state.type;
  const sec=SECTION_OF[type];if(sec){lastBySection[sec]=type;if(state.section!==sec)applySectionUI(sec);}
  if(compile&&type!==state.type){
    if(state.type in domainByType)domainByType[state.type]=state.domain;
    if(type in domainByType){state.domain=domainByType[type];$('domain').value=String(state.domain);}
  }
  state.type=type;
  for(const b of document.querySelectorAll('[data-mode]'))b.classList.toggle('active',b.dataset.mode===type);
  for(const d of document.querySelectorAll('[data-fields]'))d.classList.toggle('hidden',d.dataset.fields!==type);
  $('crumb').textContent={explicit:'SUPERFICIE EXPLÍCITA',implicit:'SUPERFICIE IMPLÍCITA',parametric:{general:'SUPERFICIE PARAMETRIZADA',revolution:'SUPERFICIE DE REVOLUCIÓN',translation:'SUPERFICIE DE TRASLACIÓN',ruled:'SUPERFICIE REGLADA'}[state.psub]||'SUPERFICIE PARAMETRIZADA',curve:state.csub==='plane'?'CURVA PARAMETRIZADA PLANA':'CURVA PARAMETRIZADA EN EL ESPACIO',icurve:'CURVA IMPLÍCITA PLANA',scurve:'CURVA IMPLÍCITA EN R³'}[type];
  if(type==='icurve'||type==='scurve')state.lastIcurve=type;
  if(type!==prevType&&!state.xrSession){state.target=[0,0,0];state.zoom2d=1.72;state.pitch=type==='icurve'||(type==='curve'&&state.csub==='plane')?1.2:.45;}
  for(const b of document.querySelectorAll('[data-mode]'))if(b.dataset.mode==='icurve'&&type==='scurve')b.classList.add('active');
  for(const b of document.querySelectorAll('[data-sub]'))b.classList.toggle('active',b.dataset.sub===type);
  $('icurve-sub').classList.toggle('hidden',!(type==='icurve'||type==='scurve'));
  renderPresets();updateVisibility();
  if(type==='parametric')selectPsub(state.psub,{compile:false});
  if(type==='curve')selectCsub(state.csub,{compile:false});
  if(compile){const err=submit();if(!err){resetToolPoint();rebuildOverlays();}return err;}
  return '';
}
const GEN_LEGEND={revolution:'Generatriz en rojo; la copia que gira, en rojo claro.',translation:'Generatriz α en rojo, directriz β en violeta y P₀ en negro; la copia que se traslada, en rojo claro.',ruled:'Directriz α en violeta, generatrices en gris y la generatriz actual en rojo.'};
const PSUB_FIELDS={general:{ids:['param-x','param-y','param-z'],names:['x(u,v)','y(u,v)','z(u,v)']},
  revolution:{ids:['rev-x','rev-z'],names:['x(u)','z(u)']},
  translation:{ids:['tr-ax','tr-ay','tr-az','tr-bx','tr-by','tr-bz'],names:['α₁(u)','α₂(u)','α₃(u)','β₁(v)','β₂(v)','β₃(v)']},
  ruled:{ids:['rg-ax','rg-ay','rg-az','rg-gx','rg-gy','rg-gz'],names:['α₁(u)','α₂(u)','α₃(u)','g₁(u)','g₂(u)','g₃(u)']}};
function syncGenUI(){
  const g=state.gen;$('gen-s').value=String(Math.round(g.s*1000));$('gen-s-label').textContent=Math.round(g.s*100)+' %';
  $('gen-play').textContent=g.play?'⏸ Pausar':'▶ Generar la superficie';$('gen-show').checked=g.show;
  $('gen-legend').textContent=GEN_LEGEND[state.psub]||'';
  if(xrPanel)xrPanel.dirty=true;
}
function syncPickers(){
  const key=state.type==='curve'?'curve:'+state.csub:state.type==='parametric'?'param:'+state.psub:state.type;
  for(const b of document.querySelectorAll('[data-pick]'))b.classList.toggle('active',b.dataset.pick===key);
  if(xrPanel)xrPanel.dirty=true;
}
function pickCurve(key){
  if(key==='icurve'||key==='scurve'||key==='implicit')return selectType(key);
  if(key.startsWith('param:')){
    const sub=key.split(':')[1];
    if(state.type==='parametric')return selectPsub(sub);
    state.psub=sub;selectType('parametric',{compile:false});return selectPsub(sub);
  }
  const sub=key.split(':')[1];
  if(state.type==='curve')return selectCsub(sub);
  state.csub=sub;selectType('curve',{compile:false});return selectCsub(sub);
}
function selectCsub(sub,{compile=true}={}){
  state.csub=sub;
  if(state.type==='curve')$('crumb').textContent=sub==='plane'?'CURVA PARAMETRIZADA PLANA':'CURVA PARAMETRIZADA EN EL ESPACIO';
  for(const b of document.querySelectorAll('[data-csub]'))b.classList.toggle('active',b.dataset.csub===sub);
  for(const d of document.querySelectorAll('[data-csubf]'))d.classList.toggle('hidden',d.dataset.csubf!==sub);
  renderPresets();updateVisibility();
  if(!state.xrSession){state.pitch=sub==='plane'?1.2:.45;state.target=[0,0,0];state.zoom2d=1.72;}
  if(compile&&state.type==='curve'){
    const ids=sub==='plane'?['pc-x','pc-y']:['curve-x','curve-y','curve-z'];
    if(ids.some(id=>!$(id).value.trim()))return applyPreset('curve',0);
    const err=submit();if(!err){resetToolPoint();rebuildOverlays();}return err;
  }
  return '';
}
function selectPsub(sub,{compile=true}={}){
  state.psub=sub;
  if(state.type==='parametric')$('crumb').textContent={general:'SUPERFICIE PARAMETRIZADA',revolution:'SUPERFICIE DE REVOLUCIÓN',translation:'SUPERFICIE DE TRASLACIÓN',ruled:'SUPERFICIE REGLADA'}[sub];
  for(const b of document.querySelectorAll('[data-psub]'))b.classList.toggle('active',b.dataset.psub===sub);
  for(const d of document.querySelectorAll('[data-psubf]'))d.classList.toggle('hidden',d.dataset.psubf!==sub);
  renderPresets();updateVisibility();
  if(compile&&state.type==='parametric'){
    // Si los campos están vacíos, carga el primer ejemplo de este tipo.
    if(PSUB_FIELDS[sub].ids.some(id=>!$(id).value.trim()))return applyPreset('parametric',0);
    state.gen.s=1;state.gen.play=false;const err=submit();if(!err){resetToolPoint();rebuildOverlays();}syncGenUI();return err;
  }
  return '';
}
function presetKey(type){return type==='parametric'&&state.psub!=='general'?state.psub:type==='curve'&&state.csub==='plane'?'pcurve':type;}
function applyPreset(type,i){
  const p=PRESETS[presetKey(type)][i];if(!p)return;
  if(type==='explicit'){equation.value=p.expr;}
  else if(type==='implicit'){$('implicit-eq').value=p.expr;}
  else if(type==='icurve'){$('icurve-eq').value=p.expr;}
  else if(type==='scurve'){$('scurve-f').value=p.F;$('scurve-g').value=p.G;}
  else if(type==='parametric'&&state.psub==='revolution'){$('rev-x').value=p.x;$('rev-z').value=p.z;[$('rev-u0').value,$('rev-u1').value]=p.u;}
  else if(type==='parametric'&&state.psub==='translation'){['tr-ax','tr-ay','tr-az'].forEach((id,i)=>$(id).value=p.a[i]);['tr-bx','tr-by','tr-bz'].forEach((id,i)=>$(id).value=p.b[i]);[$('tr-u0').value,$('tr-u1').value]=p.u;[$('tr-v0').value,$('tr-v1').value]=p.v;}
  else if(type==='parametric'&&state.psub==='ruled'){['rg-ax','rg-ay','rg-az'].forEach((id,i)=>$(id).value=p.a[i]);['rg-gx','rg-gy','rg-gz'].forEach((id,i)=>$(id).value=p.g[i]);[$('rg-u0').value,$('rg-u1').value]=p.u;[$('rg-v0').value,$('rg-v1').value]=p.v;}
  else if(type==='parametric'){$('param-x').value=p.x;$('param-y').value=p.y;$('param-z').value=p.z;[$('u-min').value,$('u-max').value]=p.u;[$('v-min').value,$('v-max').value]=p.v;}
  else if(type==='curve'&&state.csub==='plane'){$('pc-x').value=p.x;$('pc-y').value=p.y;[$('pc-t0').value,$('pc-t1').value]=p.t;}
  else{$('curve-x').value=p.x;$('curve-y').value=p.y;$('curve-z').value=p.z;[$('t-min').value,$('t-max').value]=p.t;}
  if(p.domain){state.domain=p.domain;$('domain').value=String(p.domain);if(type in domainByType)domainByType[type]=p.domain;}
  if(p.params)state.parameters={...state.parameters,...p.params};
  selectType(type,{compile:false});
  state.gen.s=1;state.gen.play=false;
  const err=submit();if(!err){resetToolPoint();rebuildOverlays();}
  updateLabels();syncGenUI();return err;
}
function renderPresets(){
  const box=$('presets');box.replaceChildren();
  PRESETS[presetKey(state.type)].forEach((p,i)=>{const b=document.createElement('button');b.type='button';b.textContent=p.name;b.addEventListener('click',()=>applyPreset(state.type,i));box.append(b);});
}
function updateHelp(){if(state.xrSession||state.mode==='camera'||state.mode==='tarjeta')return;$('stage-help').textContent=isFlat()?'Arrastra para desplazar · Usa la rueda para acercar · Doble clic para elegir un punto':HELP_3D;}
function updateVisibility(){
  syncPickers();updateHelp();
  const t=state.type;
  $('tool-frenet').classList.toggle('hidden',t!=='curve');$('tool-arc').classList.toggle('hidden',t!=='curve');
  {const pl=t==='icurve'||(t==='curve'&&state.csub==='plane');
   $('grid-label').textContent=pl?'Mostrar cuadrícula':'Mostrar plano de referencia z = 0';
   $('axes-label').textContent=pl?'Mostrar ejes (x rojo · y verde)':'Mostrar ejes (x rojo · y verde · z azul)';}
  $('tool-cut').classList.toggle('hidden',!(t==='explicit'||t==='implicit'));
  $('tool-tangent').classList.toggle('hidden',t==='curve');
  $('tool-gen').classList.toggle('hidden',!(t==='parametric'&&state.psub!=='general'));
  $('note-curves').classList.toggle('hidden',t!=='icurve');

  $('fr-extra').classList.toggle('hidden',state.csub==='plane');
  $('tan-nline-wrap').classList.toggle('hidden',!(t==='implicit'||t==='explicit'||t==='parametric'));
  $('tan-coord-wrap').classList.toggle('hidden',t!=='parametric');$('tan-coord-note').classList.toggle('hidden',t!=='parametric'||!state.tools.tan.coord);
  $('fr-title').textContent=state.csub==='plane'?'Rectas tangente y normal':'Triedro de Frenet, κ y τ';
  const isCurves=SECTION_OF[t]==='curves';
  $('surf-vis').classList.toggle('hidden',isCurves);$('curve-vis').classList.toggle('hidden',!isCurves);
  $('tan-title').textContent=t==='icurve'?'Rectas tangente y normal':t==='scurve'?'Vector tangente y plano normal (∇F × ∇G)':'Plano tangente y vector normal';
  $('surf-toggle').classList.toggle('hidden',t!=='scurve');
  $('domain-wrap').classList.toggle('hidden',!(t==='explicit'||t==='implicit'||t==='icurve'||t==='scurve'));
  $('height-wrap').classList.toggle('hidden',t!=='explicit');
  $('domain-name').textContent=t==='implicit'||t==='scurve'?'Caja de dibujo [−a, a]³':t==='icurve'?'Ventana [−a, a]²':'Dominio [−a, a]²';
  $('resolution-label').textContent=t==='icurve'?(n=>n+' × '+n+' puntos')(clamp(state.resolution*5,120,420)):t==='curve'?state.resolution*8+' puntos':t==='implicit'||t==='scurve'?(n=>n+' × '+n+' × '+n+' puntos')(clamp(Math.round(state.resolution*.62),16,60)):state.resolution+' × '+state.resolution+' puntos';
  const labels=t==='parametric'?['u₀','v₀']:t==='explicit'||t==='icurve'?['x₀','y₀']:['x₀','y₀','z₀'];
  labels.forEach((l,i)=>$('tan-l'+i).textContent=l);$('tan-w2').classList.toggle('hidden',t!=='implicit');
  $('tan-help').textContent=t==='scurve'?'Escribe un punto aproximado y la aplicación lo llevará a la curva (a las dos superficies a la vez). También puedes hacer doble clic sobre la curva.':t==='icurve'?'Escribe un punto aproximado y la aplicación lo llevará a la curva. También puedes hacer doble clic sobre ella.':t==='implicit'?'Escribe un punto aproximado y la aplicación lo llevará a la superficie. También puedes hacer doble clic sobre ella.':'También puedes hacer doble clic sobre la superficie.';
}
function updateLabels(){$('domain-label').textContent='±'+state.domain;$('height-label').textContent=state.height.toFixed(1)+'×';updateVisibility();}
function cutRange(){
  const b=state.box||{min:[-3,-3,-3],max:[3,3,3]},o=state.tools.cut.orient,i=o==='x'?0:o==='y'?1:2;
  if(o==='zx'||o==='zy'){const e=Math.max(...b.max.map(Math.abs),...b.min.map(Math.abs));return [-2*e,2*e];}
  return [b.min[i],b.max[i]];
}
function syncToolInputs(){
  const T=state.tools,c=state.compiled;
  $('fr-on').checked=T.fr.on;document.querySelectorAll('[data-frel]').forEach(i=>i.checked=!!T.fr.el[i.dataset.frel]);$('fr-osc').checked=T.fr.osc;$('fr-t').value=String(Math.round(T.fr.s*1000));
  $('fr-play').textContent=T.fr.play?'⏸ Pausar el recorrido':'▶ Recorrer la curva';
  if(c?.type==='curve')$('fr-t-label').textContent=F2(c.t[0]+(c.t[1]-c.t[0])*T.fr.s);
  $('cut-on').checked=T.cut.on;$('cut-family').checked=!!T.cut.family;$('cut-orient').value=T.cut.orient;
  const [lo,hi]=cutRange();const k=$('cut-k');k.min=String(lo);k.max=String(hi);k.step=String((hi-lo)/200);k.value=String(T.cut.k);
  $('cut-k-label').textContent=F2(T.cut.k);$('cut-m').value=String(T.cut.m);$('cut-m-label').textContent=F2(T.cut.m);
  $('cut-m-wrap').classList.toggle('hidden',!(T.cut.orient==='zx'||T.cut.orient==='zy'));
  $('tan-on').checked=T.tan.on;$('tan-osc').checked=!!T.tan.osc;$('tan-coord').checked=!!T.tan.coord;$('tan-nline').checked=!!T.tan.nline;$('show-values').checked=T.show;
  if(document.activeElement?.id?.startsWith('tan-')!==true)T.tan.vals.forEach((v,i)=>{if($('tan-'+i))$('tan-'+i).value=String(Math.round(v*1000)/1000);});
}
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>selectType(b.dataset.mode==='icurve'?state.lastIcurve:b.dataset.mode)));
$('equation-form').addEventListener('submit',e=>{e.preventDefault();submit();});
for(const [id,prop] of [['domain','domain'],['height','height'],['resolution','resolution']]){
  $(id).addEventListener('input',()=>{state[prop]=Number($(id).value);updateLabels();try{regenerate();setFeedback('Vista actualizada.');}catch(e){setFeedback(e.message,true);}});
}
$('real-scale').addEventListener('change',e=>{state.realScale=e.target.checked;try{regenerate();}catch(err){setFeedback(err.message,true);}});
$('style').addEventListener('change',e=>state.style=e.target.value);
const BG_FILL={dark:'#0c1926',light:'#e9eef2',white:'#ffffff'};
function setBackground(v){state.background=v;stage.classList.remove('bg-light','bg-white');if(v!=='dark')stage.classList.add('bg-'+v);document.body.classList.toggle('theme-light',v!=='dark');document.querySelector('meta[name=theme-color]')?.setAttribute('content',v==='dark'?'#0a121c':'#ffffff');try{localStorage.setItem('xredu-bg',v);}catch{}try{regenerate();}catch{}}
$('background').addEventListener('change',e=>setBackground(e.target.value));
$('palette').addEventListener('change',e=>state.palette=Number(e.target.value));
$('axes').addEventListener('change',e=>state.axes=e.target.checked);
$('grid').addEventListener('change',e=>state.grid=e.target.checked);
$('fr-on').addEventListener('change',e=>{state.tools.fr.on=e.target.checked;rebuildOverlays();});
function applyArc(){
  try{const a=evalConst($('arc-a').value,'t₁'),b=evalConst($('arc-b').value,'t₂');
    if(b<=a)throw new Error('t₂ tiene que ser mayor que t₁.');
    state.tools.arc.a=a;state.tools.arc.b=b;state.tools.arc.on=true;$('arc-on').checked=true;$('arc-msg').textContent='';rebuildOverlays();}
  catch(e){$('arc-msg').textContent=e.message;}
}
$('arc-on').addEventListener('change',e=>{state.tools.arc.on=e.target.checked;rebuildOverlays();});
$('arc-go').addEventListener('click',applyArc);
['arc-a','arc-b'].forEach(id=>$(id).addEventListener('keydown',e=>{if(e.key==='Enter')applyArc();}));
document.querySelectorAll('[data-frel]').forEach(i=>i.addEventListener('change',e=>{state.tools.fr.el[i.dataset.frel]=e.target.checked;rebuildOverlays();}));
$('fr-osc').addEventListener('change',e=>{state.tools.fr.osc=e.target.checked;rebuildOverlays();});
$('fr-t').addEventListener('input',e=>{state.tools.fr.s=Number(e.target.value)/1000;rebuildOverlays();});
$('fr-go').addEventListener('click',()=>{
  const c=state.compiled;if(c?.type!=='curve')return;
  try{const t=evalConst($('fr-t-input').value,'t');state.tools.fr.s=clamp((t-c.t[0])/(c.t[1]-c.t[0]),0,1);state.tools.fr.play=false;rebuildOverlays();}
  catch(e){setFeedback(e.message,true);}
});
$('fr-play').addEventListener('click',()=>{state.tools.fr.play=!state.tools.fr.play;rebuildOverlays();});
$('cut-on').addEventListener('change',e=>{state.tools.cut.on=e.target.checked;rebuildOverlays();});
$('cut-family').addEventListener('change',e=>{state.tools.cut.family=e.target.checked;rebuildOverlays();});
$('cut-orient').addEventListener('change',e=>{state.tools.cut.orient=e.target.value;const [lo,hi]=cutRange();state.tools.cut.k=clamp(state.tools.cut.k,lo,hi);rebuildOverlays();});
$('cut-k').addEventListener('input',e=>{state.tools.cut.k=Number(e.target.value);rebuildOverlays();});
$('cut-m').addEventListener('input',e=>{state.tools.cut.m=Number(e.target.value);rebuildOverlays();});
document.querySelectorAll('[data-section]').forEach(b=>b.addEventListener('click',()=>enterSection(b.dataset.section)));
$('go-home').addEventListener('click',goHome);
$('brand-logo').addEventListener('click',goHome);$('brand-logo').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();goHome();}});
document.querySelectorAll('[data-pick]').forEach(b=>b.addEventListener('click',()=>pickCurve(b.dataset.pick)));
document.querySelectorAll('[data-csub]').forEach(b=>b.addEventListener('click',()=>selectCsub(b.dataset.csub)));
$('tan-nline').addEventListener('change',e=>{state.tools.tan.nline=e.target.checked;if(e.target.checked)state.tools.tan.on=true;syncToolInputs();rebuildOverlays();});
$('tan-coord').addEventListener('change',e=>{state.tools.tan.coord=e.target.checked;$('tan-coord-note').classList.toggle('hidden',!e.target.checked);syncToolInputs();rebuildOverlays();});
$('tan-osc').addEventListener('change',e=>{state.tools.tan.osc=e.target.checked;if(e.target.checked)state.tools.tan.on=true;rebuildOverlays();});
$('curve-w').addEventListener('input',e=>{state.curveW=Number(e.target.value);$('curve-w-label').textContent=G.fmtNum(state.curveW,1)+'×';try{regenerate();}catch{}});
$('curve-color').addEventListener('change',e=>{state.curveColor=e.target.value;try{regenerate();}catch{}});
document.querySelectorAll('[data-psub]').forEach(b=>b.addEventListener('click',()=>selectPsub(b.dataset.psub)));
$('gen-s').addEventListener('input',e=>{state.gen.s=Number(e.target.value)/1000;state.gen.play=false;try{regenerate();}catch(err){setFeedback(err.message,true);}syncGenUI();});
$('gen-play').addEventListener('click',()=>{const g=state.gen;if(!g.play&&g.s>=.999)g.s=0;g.play=!g.play;syncGenUI();});
$('gen-show').addEventListener('change',e=>{state.gen.show=e.target.checked;try{regenerate();}catch{}});
$('gen-copy').addEventListener('click',copyToGeneral);
function copyToGeneral(){
  const info=state.genInfo;if(!info)return;
  ['param-x','param-y','param-z'].forEach((id,i)=>$(id).value=info.comps[i]);
  $('u-min').value=numStr(info.u[0]);$('u-max').value=numStr(info.u[1]);$('v-min').value=numStr(info.v[0]);$('v-max').value=numStr(info.v[1]);
  selectPsub('general');setFeedback('Parametrización copiada a «General φ(u, v)».');
}
document.querySelectorAll('[data-sub]').forEach(b=>b.addEventListener('click',()=>selectType(b.dataset.sub)));
$('show-surfaces').addEventListener('change',e=>{state.showSurfaces=e.target.checked;});
$('tan-on').addEventListener('change',e=>{state.tools.tan.on=e.target.checked;rebuildOverlays();});
$('show-values').addEventListener('change',e=>{state.tools.show=e.target.checked;rebuildOverlays();});
$('tan-apply').addEventListener('click',()=>{
  try{state.tools.tan.vals=[0,1,2].map(i=>evalConst($('tan-'+i).value||'0','coordenada'));state.tools.tan.on=true;$('tan-apply').focus();rebuildOverlays();}
  catch(e){setFeedback(e.message,true);}
});
function resetView(){state.yaw=2.27;state.pitch=isFlat()?1.2:.45;state.distance=5.8;state.target=[0,0,0];state.zoom2d=1.72;}
$('reset-view').addEventListener('click',resetView);
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{if(state.xrSession)return;state.pointer={id:e.pointerId,x:e.clientX,y:e.clientY,button:e.button};canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{const p=state.pointer;if(!p||p.id!==e.pointerId||state.mode==='tarjeta')return;
  const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
  if(isFlat()){const k=2*state.zoom2d/canvas.clientHeight;state.target[0]-=dx*k;state.target[2]-=dy*k;return;}
  if(p.button===2||e.shiftKey){const s=state.distance*.0016;state.target[0]-=dx*s*Math.cos(state.yaw);state.target[2]+=dx*s*Math.sin(state.yaw);state.target[1]+=dy*s;}
  else{state.yaw-=dx*.008;state.pitch=Math.max(-1.2,Math.min(1.45,state.pitch+dy*.008));}
});
for(const t of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(t,()=>state.pointer=null);
canvas.addEventListener('wheel',e=>{e.preventDefault();if(state.mode==='tarjeta')return;if(isFlat()){state.zoom2d=Math.max(.25,Math.min(8,state.zoom2d*Math.exp(e.deltaY*.001)));return;}state.distance=Math.max(1.2,Math.min(19,state.distance*Math.exp(e.deltaY*.001)));},{passive:false});
canvas.addEventListener('dblclick',e=>{
  if(!state.lastVP)return;const rect=canvas.getBoundingClientRect();
  const x=(e.clientX-rect.left)/rect.width*2-1,y=1-(e.clientY-rect.top)/rect.height*2,inv=G.invertMat4(state.lastVP);if(!inv)return;
  const a=G.transformPoint(inv,[x,y,-1]),b=G.transformPoint(inv,[x,y,1]);
  pickAt(a,G.normalize(G.sub(b,a)));
});
// Selección de un punto con un rayo en coordenadas de escena (modelo).
function pickAt(origin,dir){
  const c=state.compiled,T=state.tools;if(!c||!state.pick)return false;
  if(c.type==='scurve'){
    const k=G.nearestToRay(state.pick.flat,origin,dir,.12);if(k<0)return false;
    const f=state.pick.flat;T.tan.vals=G.fromScene([f[3*k],f[3*k+1],f[3*k+2]],state.view);T.tan.on=true;rebuildOverlays();return true;
  }
  if(c.type==='curve'){
    const k=G.nearestToRay(state.pick.flat,origin,dir,.12);if(k<0)return false;
    T.fr.s=k/(state.pick.flat.length/3-1);T.fr.on=true;rebuildOverlays();return true;
  }
  if(c.type==='parametric'){
    const k=G.nearestToRay(state.pick.flat,origin,dir,.1);if(k<0)return false;
    T.tan.vals=[...state.pick.uv[k],0];if(!(T.tan.coord&&!T.tan.on))T.tan.on=true;syncToolInputs();rebuildOverlays();return true;
  }
  if(c.type==='icurve'){
    const o=G.fromScene(origin,state.view),d=G.fromScene(dir,state.view);
    if(Math.abs(d[2])<1e-9)return false;const t=-o[2]/d[2];if(t<0)return false;
    T.tan.vals=[o[0]+t*d[0],o[1]+t*d[1],0];T.tan.on=true;rebuildOverlays();return true;
  }
  const b=bound(),box=state.box,inside=p=>p.every((v,i)=>v>=box.min[i]&&v<=box.max[i]);
  const Fb=p=>inside(p)?b.F(p):NaN;
  const o=G.fromScene(origin,state.view),d=G.fromScene(dir,state.view);
  const hit=G.rayImplicit(Fb,o,d,G.norm(origin)+4,900);if(!hit)return false;
  T.tan.vals=c.type==='explicit'?[hit[0],hit[1],0]:hit;T.tan.on=true;rebuildOverlays();return true;
}

// ---------------------------------------------------------------------------
// Render en el ordenador
function ortho(l,r,b,t,n,f){return new Float32Array([2/(r-l),0,0,0,0,2/(t-b),0,0,0,0,-2/(f-n),0,-(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1]);}
function perspective(fov,aspect,near,far){const f=1/Math.tan(fov/2),r=1/(near-far);return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*r,-1,0,0,2*far*near*r,0]);}
function lookAt(eye,at,up=[0,1,0]){
  const z=G.normalize(G.sub(eye,at)),x=G.normalize(G.cross(up,z)),y=G.cross(z,x);
  return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-G.dot(x,eye),-G.dot(y,eye),-G.dot(z,eye),1]);
}
function mul(a,b){const c=new Float32Array(16);for(let j=0;j<4;j++)for(let i=0;i<4;i++)for(let k=0;k<4;k++)c[j*4+i]+=a[k*4+i]*b[j*4+k];return c;}
function resize(){const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(window.devicePixelRatio||1,2);
  const bw=Math.max(1,Math.round(w*dpr)),bh=Math.max(1,Math.round(h*dpr));if(canvas.width!==bw||canvas.height!==bh){canvas.width=bw;canvas.height=bh;}}
let lastAnim=0;
function tickAnimation(now){
  const fr=state.tools.fr,dt=lastAnim?Math.min(.05,(now-lastAnim)/1000):0;lastAnim=now;
  if(fr.play&&state.type==='curve'){fr.s=(fr.s+dt/14)%1;rebuildOverlays();}
  const gen=state.gen;
  if(gen.play&&state.type==='parametric'&&state.compiled?.sweep){
    gen.s=Math.min(1,gen.s+dt/7);if(gen.s>=1)gen.play=false;
    try{regenerate();}catch{}syncGenUI();
  }
}
function frame(now){if(state.xrSession)return;resize();tickAnimation(now);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,canvas.width,canvas.height);
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  let vp;
  if(state.mode==='tarjeta'){vp=tarjetaViewProjection();if(!vp){state.lastVP=null;$('tick-labels').hidden=true;requestAnimationFrame(frame);return;}}
  else if(isFlat()){
    const a=canvas.width/canvas.height,hh=state.zoom2d,t=state.target;
    vp=mul(ortho(-hh*a,hh*a,-hh,hh,.1,40),lookAt([t[0],10,t[2]],[t[0],0,t[2]],[0,0,-1]));
  }else{
    const eye=[state.target[0]+Math.sin(state.yaw)*Math.cos(state.pitch)*state.distance,state.target[1]+Math.sin(state.pitch)*state.distance,state.target[2]+Math.cos(state.yaw)*Math.cos(state.pitch)*state.distance];
    vp=mul(perspective(Math.PI/4,canvas.width/canvas.height,.03,100),lookAt(eye,state.target));
  }
  placeTickLabels(vp);
  state.lastVP=vp;drawScene(vp);requestAnimationFrame(frame);
}

async function stopCamera(){if(state.cameraStream){state.cameraStream.getTracks().forEach(track=>track.stop());state.cameraStream=null;}video.srcObject=null;stage.classList.remove('camera-on','tarjeta-on');$('camera-badge').hidden=true;$('tarjeta-bar').hidden=true;tarjeta.pose=null;}
function setMode(mode){state.mode=mode;$('view-3d').classList.toggle('active',mode==='3d');$('view-camera').classList.toggle('active',mode==='camera');$('view-tarjeta').classList.toggle('active',mode==='tarjeta');}
const HELP_3D='Arrastra para girar · Usa la rueda para acercar · Botón derecho para desplazar · Doble clic para elegir un punto';
$('view-3d').addEventListener('click',async()=>{await stopCamera();setMode('3d');$('stage-help').textContent=HELP_3D;});
async function startCamera(deviceId){
  if(!navigator.mediaDevices?.getUserMedia){showNotice('Para usar la webcam, abre la página en Chrome o en Edge.');return;}
  try{
    await stopCamera();
    const video$={width:{ideal:1280},height:{ideal:720}};
    if(deviceId)video$.deviceId={exact:deviceId};else video$.facingMode='user';
    const s=await navigator.mediaDevices.getUserMedia({video:video$,audio:false});
    state.cameraStream=s;video.srcObject=s;await video.play();stage.classList.add('camera-on');$('camera-badge').hidden=false;setMode('camera');
    $('stage-help').textContent='Imagen de tu webcam con la figura encima · puedes girarla con el ratón · la figura no se ancla al espacio';
    const track=s.getVideoTracks()[0],current=track?.getSettings?.().deviceId;
    track?.addEventListener('ended',()=>{stopCamera();setMode('3d');});
    // Lista de cámaras: Windows puede tener cámaras virtuales (móvil, OBS, Teams…).
    const cams=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput');
    const sel=$('camera-select');sel.replaceChildren();
    cams.forEach((d,i)=>{const o=document.createElement('option');o.value=d.deviceId;o.textContent=d.label||('Cámara '+(i+1));o.selected=d.deviceId===current;sel.append(o);});
    sel.parentElement.hidden=cams.length<2;
    if(current)try{localStorage.setItem('xredu-camera',current);}catch{}
  }catch(e){
    if(deviceId){try{localStorage.removeItem('xredu-camera');}catch{}return startCamera(null);}
    showNotice('No se ha podido activar la cámara. Comprueba que has dado permiso y que ninguna otra aplicación la está usando.');setMode('3d');
  }
}
// ---- AR con tarjeta: el alumno sostiene una tarjeta con un marcador y la figura la sigue ----
const tarjeta={detector:null,pose:null,seen:0,f:null,fs:[],scale:.025,busy:false,last:0,w:0,h:0,canvas:null,ctx:null};
function loadScript(src){return new Promise((ok,ko)=>{const el=document.createElement('script');el.src=src;el.onload=ok;el.onerror=ko;document.head.append(el);});}
async function loadAruco(){
  if(window.AR?.Detector)return;
  await loadScript('vendor/aruco/cv.js');await loadScript('vendor/aruco/aruco.js');
}
function tarjetaStatus(found){
  const el=$('tarjeta-status');if(!el)return;
  el.textContent=found?'● Tarjeta detectada':'○ Buscando la tarjeta…';el.classList.toggle('ok',!!found);
}
async function startTarjeta(){
  if(!navigator.mediaDevices?.getUserMedia){showNotice('Para usar la cámara, abre la página en Chrome, Edge o Safari.');return;}
  try{
    await loadAruco();
    await stopCamera();
    if(state.xrSession)state.xrSession.end();
    let s;
    try{s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false});}
    catch{s=await navigator.mediaDevices.getUserMedia({video:true,audio:false});}
    state.cameraStream=s;video.srcObject=s;await video.play();
    if(!tarjeta.detector)tarjeta.detector=new window.AR.Detector({dictionaryName:HJ.SHEET.dictionary,maxHammingDistance:5});
    tarjeta.pose=null;tarjeta.seen=0;tarjeta.f=null;tarjeta.fs=[];
    stage.classList.add('camera-on','tarjeta-on');$('tarjeta-bar').hidden=false;tarjetaStatus(false);setMode('tarjeta');
    $('stage-help').textContent='Sostén la tarjeta delante de la cámara: la figura aparece encima y se mueve con ella · doble toque para elegir un punto';
    s.getVideoTracks()[0]?.addEventListener('ended',()=>{stopCamera();setMode('3d');});
  }catch(e){
    showNotice('No se ha podido activar la cámara. Comprueba que has dado permiso y que ninguna otra aplicación la está usando.');stopCamera();setMode('3d');
  }
}
function tarjetaDetect(now){
  if(video.readyState<2||now-tarjeta.last<Math.max(40,1.6*(tarjeta.cost||0)))return;tarjeta.last=now;
  const vw=video.videoWidth,vh=video.videoHeight;if(!vw||!vh)return;
  const k=Math.min(1,640/Math.max(vw,vh)),w=Math.round(vw*k),h=Math.round(vh*k);
  if(!tarjeta.canvas){tarjeta.canvas=document.createElement('canvas');tarjeta.ctx=tarjeta.canvas.getContext('2d',{willReadFrequently:true});}
  if(tarjeta.canvas.width!==w||tarjeta.canvas.height!==h){tarjeta.canvas.width=w;tarjeta.canvas.height=h;tarjeta.f=null;tarjeta.fs=[];}
  tarjeta.w=w;tarjeta.h=h;
  tarjeta.ctx.drawImage(video,0,0,w,h);
  let markers=[];const t0=performance.now();try{markers=tarjeta.detector.detect(tarjeta.ctx.getImageData(0,0,w,h));}catch{}
  tarjeta.cost=.8*(tarjeta.cost||0)+.2*(performance.now()-t0);
  const c=HJ.correspondences(markers);
  if(c.ids.length){
    const H=HJ.homography(c.obj,c.img);
    if(H&&HJ.reprojectionError(H,c.obj,c.img)<4){
      if(c.ids.length>=2){const fe=HJ.focalFromHomography(H,w/2,h/2);
        if(fe&&fe>.45*Math.max(w,h)&&fe<2.2*Math.max(w,h)){tarjeta.fs.push(fe);if(tarjeta.fs.length>40)tarjeta.fs.shift();
          if(tarjeta.fs.length>=8){const a=[...tarjeta.fs].sort((x,y)=>x-y);tarjeta.f=a[a.length>>1];}}}
      const f=tarjeta.f||.85*Math.max(w,h);
      const p0=HJ.poseFromHomography(H,f,w/2,h/2);
      if(p0){const p=HJ.refinePose(p0,c.obj,c.img,f,w/2,h/2,4);
        tarjeta.pose=HJ.blendPose(tarjeta.pose,p,tarjeta.pose?.5:1);tarjeta.seen=now;tarjetaStatus(true);return;}
    }
  }
  if(now-tarjeta.seen>450){if(tarjeta.pose)tarjetaStatus(false);tarjeta.pose=null;}
}
function tarjetaViewProjection(){
  const now=performance.now();tarjetaDetect(now);
  if(!tarjeta.pose)return null;
  const f=tarjeta.f||.85*Math.max(tarjeta.w,tarjeta.h);
  const P=HJ.cameraProjection(f,tarjeta.w,tarjeta.h,canvas.width,canvas.height,.005,10);
  const M=HJ.sheetModelMatrix(tarjeta.scale,1.25*tarjeta.scale);
  return HJ.mul4(P,HJ.mul4(HJ.viewFromPose(tarjeta.pose),M));
}
$('view-tarjeta').addEventListener('click',()=>{if(state.mode==='tarjeta'){stopCamera();setMode('3d');$('stage-help').textContent=HELP_3D;}else startTarjeta();});
$('tarjeta-size-minus').addEventListener('click',()=>{tarjeta.scale=Math.max(.015,tarjeta.scale/1.2);});
$('tarjeta-size-plus').addEventListener('click',()=>{tarjeta.scale=Math.min(.12,tarjeta.scale*1.2);});
$('view-camera').addEventListener('click',()=>{let id=null;try{id=localStorage.getItem('xredu-camera');}catch{}startCamera(id);});
$('camera-select').addEventListener('change',e=>startCamera(e.target.value));
$('save-image').addEventListener('click',()=>{
  const c=document.createElement('canvas');c.width=canvas.width;c.height=canvas.height;
  const cx=c.getContext('2d');cx.fillStyle=BG_FILL[state.background||'dark'];cx.fillRect(0,0,c.width,c.height);
  if((state.mode==='camera'||state.mode==='tarjeta')&&video.readyState>=2){const vw=video.videoWidth,vh=video.videoHeight;
    const scale=Math.max(c.width/vw,c.height/vh),w=vw*scale,h=vh*scale;
    cx.save();if(state.mode==='camera'){cx.translate(c.width,0);cx.scale(-1,1);}cx.drawImage(video,(c.width-w)/2,(c.height-h)/2,w,h);cx.restore();}
  cx.drawImage(canvas,0,0);const a=document.createElement('a');a.href=c.toDataURL('image/png');a.download='xr-edu-captura.png';a.click();
});

// ---------------------------------------------------------------------------
// Meta Quest: menú 3D, mandos, mesa y sombras (Surface Lab v1.5) + herramientas nuevas
let xrPanel=null,xrGrab=null,xrRotate=null,xrMenuDrag=null,xrMenuPlacing=false,
  xrMenuPlacementSource=null,xrMenuResetButtons=new Map(),xrTransform=null,
  xrLaser=null,xrLastTime=0,xrPose=null,xrCutDrag=null;
let xrSpatial=null,xrShadow=null,xrReticle=null,xrFrameHits=new Map();
function placeXRModel(pose){
  const m=pose.transform.matrix,forward=[-m[8],-m[9],-m[10]];
  const d=state.xrMobile?.6:1.55,dy=state.xrMobile?.12:.35;
  xrTransform={position:[m[12]+forward[0]*d,m[13]+forward[1]*d-dy,m[14]+forward[2]*d],yaw:0,pitch:0,rotation:[0,0,0,1],scale:state.xrMobile?.12:.48};
  state.xrModel=modelXRMatrix(xrTransform);
}
function xrRay(frame,src){if(!src.targetRaySpace)return null;const p=frame.getPose(src.targetRaySpace,state.xrSpace);return p?rayFromMatrix(p.transform.matrix):null;}
function modelRay(ray){
  const inv=state.xrModel&&G.invertMat4(state.xrModel);if(!inv||!ray)return null;
  return {origin:G.transformPoint(inv,ray.origin),dir:G.normalize(G.transformDir(inv,ray.dir))};
}
function isNearModel(ray){
  if(!ray||!xrTransform)return false;
  const to=xrTransform.position.map((v,i)=>v-ray.origin[i]),along=to.reduce((v,x,i)=>v+x*ray.dir[i],0);
  if(along<.10||along>6)return false;
  return to.reduce((v,x)=>v+x*x,0)-along*along<Math.pow(1.78*xrTransform.scale,2);
}
function startGrab(event,requireHit){
  if(xrGrab||!xrTransform)return;
  const src=event.inputSource,ray=xrRay(event.frame,src);
  if(requireHit&&!isNearModel(ray))return;
  const space=src.gripSpace||src.targetRaySpace;if(!space)return;
  const p=event.frame.getPose(space,state.xrSpace);if(!p)return;
  xrGrab={src,space,origin:[p.transform.position.x,p.transform.position.y,p.transform.position.z],position:[...xrTransform.position]};
}
async function initXRSpatial(session){
  const enabled=typeof session.requestHitTestSource==='function'&&(!session.enabledFeatures||session.enabledFeatures.includes('hit-test'));
  xrSpatial={supported:enabled,scanning:false,preview:null,plane:null,shadow:true,autoFit:true,measuring:false,measurePoints:[],fitStatus:'',
    lightAngle:35,opacity:0.31,viewerSource:null,controllerSources:new Map(),error:''};
  xrShadow=new XRPlanarShadow(gl);
  if(!enabled){xrSpatial.error='Este navegador no detecta mesas ni suelos.';return;}
  try{
    const viewerSpace=await session.requestReferenceSpace('viewer');
    const source=await session.requestHitTestSource({space:viewerSpace});
    if(session!==state.xrSession){source.cancel();return;}
    xrSpatial.viewerSource=source;
  }catch(e){xrSpatial.error='No se detectan superficies con la mirada: apunta con el mando.';}
}
function getSpatialHit(frame,source){
  if(!source)return null;
  try{for(const result of frame.getHitTestResults(source)){const pose=result.getPose(state.xrSpace),plane=pose&&planeFromHitMatrix(pose.transform.matrix);if(plane)return plane;}}catch{}
  return null;
}
function updateXRSpatial(frame){
  const sp=xrSpatial;if(!sp?.supported||!sp.scanning)return;
  const inputs=Array.from(frame.session.inputSources);
  for(const source of inputs){
    if(!source.targetRaySpace||sp.controllerSources.has(source))continue;
    sp.controllerSources.set(source,{pending:true});
    frame.session.requestHitTestSource({space:source.targetRaySpace}).then(hitSource=>{
      if(xrSpatial!==sp||!state.xrSession){hitSource.cancel();return;}
      sp.controllerSources.set(source,{hitSource});
    }).catch(()=>sp.controllerSources.set(source,{failed:true}));
  }
  for(const [input,entry] of sp.controllerSources)if(!inputs.includes(input)){entry.hitSource?.cancel();sp.controllerSources.delete(input);}
  xrFrameHits.clear();let preview=null;
  for(const input of inputs){const found=getSpatialHit(frame,sp.controllerSources.get(input)?.hitSource);if(found){xrFrameHits.set(input,found);preview??=found;}}
  preview??=getSpatialHit(frame,sp.viewerSource);
  const before=Boolean(sp.preview);sp.preview=preview;
  if(before!==Boolean(preview)&&xrPanel)xrPanel.dirty=true;
  updateXRReticle(preview);
}
function updateXRReticle(hit){
  if(!hit){if(xrReticle)xrReticle.count=0;return;}
  const n=hit.normal,p=hit.point,r=.105;
  let u=[1-n[0]*n[0],-n[0]*n[1],-n[0]*n[2]];const len=Math.hypot(...u)||1;u=u.map(v=>v/len);
  const v=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]];
  const xy=t=>p.map((x,i)=>x+n[i]*.012+r*(Math.cos(t)*u[i]+Math.sin(t)*v[i]));
  const lines=[];
  for(let i=0;i<32;i++)pushLine(lines,xy(i*Math.PI/16),xy((i+1)*Math.PI/16),[.28,1,.68]);
  pushLine(lines,xy(0),xy(Math.PI),[.28,1,.68]);pushLine(lines,xy(Math.PI/2),xy(Math.PI*1.5),[.28,1,.68]);
  if(!xrReticle)xrReticle={buffer:gl.createBuffer(),count:0};
  gl.bindBuffer(gl.ARRAY_BUFFER,xrReticle.buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(lines),gl.DYNAMIC_DRAW);xrReticle.count=lines.length/6;
}
function placeOnRealSurface(hit,frame){
  if(!hit||!xrTransform||!xrSpatial)return;
  const fit=xrSpatial.autoFit&&frame?findTableFit(frame,state.xrSpace,hit.point):null;
  if(fit)xrTransform.scale=fit.scale;
  const center=fit?.center||hit.point,clearance=modelClearance(state.data,xrTransform.scale,state.height);
  xrTransform.position=center.map((x,i)=>x+hit.normal[i]*clearance);
  xrTransform.yaw=0;xrTransform.pitch=0;xrTransform.rotation=[0,0,0,1];state.xrModel=modelXRMatrix(xrTransform);
  xrSpatial.plane={point:[...center],normal:[...hit.normal]};
  xrSpatial.scanning=false;xrSpatial.preview=null;xrSpatial.measuring=false;xrSpatial.measurePoints=[];
  xrSpatial.fitStatus=fit?'Mesa aprox. '+fit.width.toFixed(2)+' × '+fit.depth.toFixed(2)+' m; escala ajustada.':xrSpatial.autoFit?'No se ha detectado el contorno: mide el lado corto de la mesa con 2 puntos.':'Figura colocada; ajusta tú el tamaño.';
  if(xrReticle)xrReticle.count=0;if(xrPanel)xrPanel.dirty=true;
  if(state.xrMobile)arStatus();
}
function recordTableWidth(hit){
  const sp=xrSpatial;if(!hit||!sp?.measuring||!xrTransform)return;
  if(sp.measurePoints.length===0){sp.measurePoints=[hit];sp.fitStatus='Primer extremo marcado. Marca el segundo sobre el borde corto.';xrPanel.dirty=true;return;}
  const distance=measureShortEdge(sp.measurePoints[0],hit);
  if(!distance){sp.fitStatus='Esos puntos no sirven: tienen que estar en el mismo borde de la mesa.';sp.measurePoints=[];xrPanel.dirty=true;return;}
  const fitted=fitScaleFromWidth(distance);
  if(fitted===null){sp.fitStatus='La mesa es demasiado estrecha para ajustar la figura.';sp.measurePoints=[];xrPanel.dirty=true;return;}
  xrTransform.scale=fitted;
  const anchor=sp.plane?.point||hit.point,normal=sp.plane?.normal||hit.normal,clearance=modelClearance(state.data,fitted,state.height);
  xrTransform.position=anchor.map((v,i)=>v+normal[i]*clearance);state.xrModel=modelXRMatrix(xrTransform);
  if(!sp.plane)sp.plane={point:[...anchor],normal:[...normal]};
  sp.fitStatus='Ancho medido: '+distance.toFixed(2)+' m · figura ajustada a la mesa.';
  sp.measuring=false;sp.measurePoints=[];sp.scanning=false;sp.preview=null;if(xrReticle)xrReticle.count=0;xrPanel.dirty=true;
}
const ORIENTS=['z','x','y','zx'],ORIENT_LABEL={z:'z = k',x:'x = k',y:'y = k',zx:'z = m·x + k',zy:'z = m·y + k'};
function tanStep(i){const c=state.compiled;if(c?.type==='parametric')return (i===0?c.u[1]-c.u[0]:c.v[1]-c.v[0])/48;return Math.max(...state.box.max.map(Math.abs))>6?.25:.1;}
function tanNudge(i,sign){
  const c=state.compiled,T=state.tools,st=tanStep(i),o=c?.type==='parametric'?(i===0?c.u[0]:c.v[0]):0;
  T.tan.vals[i]=o+Math.round((T.tan.vals[i]-o)/st+sign)*st;T.tan.vals[i]=Math.round(T.tan.vals[i]*1e6)/1e6;
}
function menuCommand(cmd,arg){
  const T=state.tools;
  if(cmd==='menu-place'){xrMenuPlacing=!xrMenuPlacing;if(!xrMenuPlacing)xrMenuPlacementSource=null;if(xrPanel)xrPanel.dirty=true;return;}
  if(cmd==='menu-reset'){resetXRMenu();return;}
  if(cmd==='cut-family'){T.cut.family=!T.cut.family;rebuildOverlays();return;}
  if(cmd==='mode'){T.pickMode=false;T.cutDrag=false;return selectType(arg==='icurve'?state.lastIcurve:arg);}
  if(cmd==='sub:plane'||cmd==='sub:space'){T.pickMode=false;return selectType(cmd==='sub:plane'?'icurve':'scurve');}
  if(cmd==='section'){enterSection(arg);return;}
  if(cmd.startsWith('psub:'))return selectPsub(cmd.slice(5));
  if(cmd==='csub:plane'||cmd==='csub:space')return selectCsub(cmd.slice(5));
  if(cmd.startsWith('pick:'))return pickCurve(cmd.slice(5));
  if(cmd==='tan-nline'){T.tan.nline=!T.tan.nline;if(T.tan.nline)T.tan.on=true;rebuildOverlays();return;}
  if(cmd==='tan-coord'){T.tan.coord=!T.tan.coord;$('tan-coord').checked=T.tan.coord;updateVisibility();rebuildOverlays();return;}
  if(cmd==='tan-osc'){T.tan.osc=!T.tan.osc;if(T.tan.osc)T.tan.on=true;rebuildOverlays();return;}
  if(cmd==='curve-color'){const ks=Object.keys(CURVE_COLOR_NAMES);state.curveColor=ks[(ks.indexOf(state.curveColor)+1)%ks.length];$('curve-color').value=state.curveColor;try{regenerate();}catch{}return;}
  if(cmd.startsWith('curve-w:')){state.curveW=Math.round(clamp(state.curveW+(cmd.endsWith('+')?.2:-.2),.4,3)*10)/10;$('curve-w').value=String(state.curveW);$('curve-w-label').textContent=G.fmtNum(state.curveW,1)+'×';try{regenerate();}catch{}return;}
  if(cmd==='gen-play'){const g=state.gen;if(!g.play&&g.s>=.999)g.s=0;g.play=!g.play;syncGenUI();return;}
  if(cmd==='gen-show'){state.gen.show=!state.gen.show;try{regenerate();}catch{}syncGenUI();return;}
  if(cmd.startsWith('gen-s:')){state.gen.play=false;state.gen.s=clamp(Math.round(state.gen.s*20+(cmd.endsWith('+')?1:-1))/20,0,1);try{regenerate();}catch{}syncGenUI();return;}
  if(cmd==='gen-copy'){copyToGeneral();return;}
  if(cmd==='surfaces'){state.showSurfaces=!state.showSurfaces;$('show-surfaces').checked=state.showSurfaces;return;}
  if(cmd==='preset')return applyPreset(state.type,arg);
  if(cmd==='equation'){
    const input=state.type==='implicit'?$('implicit-eq'):state.type==='icurve'?$('icurve-eq'):equation,old=input.value;input.value=arg;
    const err=submit();if(err){input.value=old;submit();}return err;
  }
  if(cmd==='components'){
    const ids=state.type==='curve'?(state.csub==='plane'?['pc-x','pc-y']:['curve-x','curve-y','curve-z']):state.type==='scurve'?['scurve-f','scurve-g']:PSUB_FIELDS[state.psub].ids;
    const old=ids.map(id=>$(id).value);ids.forEach((id,i)=>$(id).value=arg[i]||'0');
    const err=submit();if(err){ids.forEach((id,i)=>$(id).value=old[i]);submit();}return err;
  }
  if(cmd==='fr-on'){T.fr.on=!T.fr.on;rebuildOverlays();return;}
  if(cmd==='arc-on'){T.arc.on=!T.arc.on;$('arc-on').checked=T.arc.on;rebuildOverlays();return;}
  if(cmd.startsWith('arc-a:')||cmd.startsWith('arc-b:')){const c=state.compiled;if(c?.type!=='curve')return;
    const st=(c.t[1]-c.t[0])/48*(cmd.endsWith('+')?1:-1),k=cmd[4];
    if(k==='a')T.arc.a=Math.min(T.arc.a+st,T.arc.b-Math.abs(st));else T.arc.b=Math.max(T.arc.b+st,T.arc.a+Math.abs(st));
    T.arc.on=true;$('arc-on').checked=true;$('arc-a').value=String(+T.arc.a.toFixed(4));$('arc-b').value=String(+T.arc.b.toFixed(4));rebuildOverlays();return;}
  if(cmd.startsWith('frel:')){const k=cmd.slice(5);T.fr.el[k]=!T.fr.el[k];rebuildOverlays();return;}
  if(cmd==='fr-play'){T.fr.play=!T.fr.play;rebuildOverlays();return;}
  if(cmd==='fr-osc'){T.fr.osc=!T.fr.osc;rebuildOverlays();return;}
  if(cmd.startsWith('fr-t:')){T.fr.play=false;T.fr.s=clamp(Math.round(T.fr.s*96+(cmd.endsWith('+')?1:-1))/96,0,1);rebuildOverlays();return;}
  if(cmd==='show-values'){T.show=!T.show;rebuildOverlays();return;}
  if(cmd==='cut-on'){T.cut.on=!T.cut.on;rebuildOverlays();return;}
  if(cmd==='cut-orient'){T.cut.orient=ORIENTS[(ORIENTS.indexOf(T.cut.orient)+1)%ORIENTS.length];const [lo,hi]=cutRange();T.cut.k=clamp(T.cut.k,lo,hi);T.cut.on=true;rebuildOverlays();return;}
  if(cmd.startsWith('cut-k:')){const [lo,hi]=cutRange();T.cut.k=clamp(Math.round((T.cut.k+(cmd.endsWith('+')?1:-1)*(hi-lo)/40)*1000)/1000,lo,hi);T.cut.on=true;rebuildOverlays();return;}
  if(cmd.startsWith('cut-m:')){T.cut.m=clamp(Math.round((T.cut.m+(cmd.endsWith('+')?.1:-.1))*100)/100,-5,5);rebuildOverlays();return;}
  if(cmd==='cut-drag'){T.cutDrag=!T.cutDrag;T.pickMode=false;if(T.cutDrag)T.cut.on=true;rebuildOverlays();return;}
  if(cmd==='tan-on'){T.tan.on=!T.tan.on;rebuildOverlays();return;}
  if(cmd==='tan-pick'){T.pickMode=!T.pickMode;T.cutDrag=false;if(xrPanel)xrPanel.dirty=true;return;}
  if(/^tan-\d:/.test(cmd)){tanNudge(Number(cmd[4]),cmd.endsWith('+')?1:-1);T.tan.on=true;rebuildOverlays();return;}
  if(cmd==='real-scale'){if(state.type==='explicit'){state.realScale=!state.realScale;$('real-scale').checked=state.realScale;try{regenerate();}catch(e){setFeedback(e.message,true);}}return;}
  if(cmd==='recenter'){
    if(xrPose)placeXRModel(xrPose);
    if(xrSpatial){xrSpatial.plane=null;xrSpatial.preview=null;xrSpatial.scanning=false;xrSpatial.measuring=false;xrSpatial.measurePoints=[];xrSpatial.fitStatus='';}
    return;
  }
  if(cmd==='fit-toggle'){if(xrSpatial){xrSpatial.autoFit=!xrSpatial.autoFit;xrSpatial.fitStatus='';}return;}
  if(cmd==='measure-width'){
    if(!xrSpatial?.supported)return;
    xrSpatial.measuring=!xrSpatial.measuring;xrSpatial.scanning=xrSpatial.measuring;xrSpatial.measurePoints=[];
    xrSpatial.fitStatus=xrSpatial.measuring?'Marca dos extremos del lado más corto de la mesa.':'Medición cancelada.';
    if(xrReticle)xrReticle.count=0;xrPanel.dirty=true;return;
  }
  if(cmd==='place-mode'){
    if(!xrSpatial?.supported)return;
    xrSpatial.scanning=!xrSpatial.scanning;xrSpatial.measuring=false;xrSpatial.measurePoints=[];xrSpatial.preview=null;
    if(xrReticle)xrReticle.count=0;xrPanel.dirty=true;return;
  }
  if(cmd==='reset-plane'){
    if(xrSpatial){xrSpatial.plane=null;xrSpatial.scanning=false;xrSpatial.preview=null;xrSpatial.measuring=false;xrSpatial.measurePoints=[];xrSpatial.fitStatus='';}
    if(xrReticle)xrReticle.count=0;return;
  }
  if(cmd==='shadow'){if(xrSpatial)xrSpatial.shadow=!xrSpatial.shadow;return;}
  if(cmd.startsWith('light:')&&xrSpatial){xrSpatial.lightAngle=((xrSpatial.lightAngle+(cmd.endsWith('+')?15:-15))%360+360)%360;return;}
  if(cmd.startsWith('opacity:')&&xrSpatial){xrSpatial.opacity=Math.round(clamp(xrSpatial.opacity+(cmd.endsWith('+')?.05:-.05),.05,.55)*100)/100;return;}
  if(cmd==='exit'){state.xrSession?.end();return;}
  if(cmd==='style'){const names=['both','solid','wire'];state.style=names[(names.indexOf(state.style)+1)%names.length];$('style').value=state.style;return;}
  if(cmd==='palette'){state.palette=(state.palette+1)%4;$('palette').value=String(state.palette);return;}
  if(cmd==='axes'){state.axes=!state.axes;$('axes').checked=state.axes;return;}
  if(cmd==='grid'){state.grid=!state.grid;$('grid').checked=state.grid;return;}
  if(cmd.startsWith('param:')){
    const [,name,sign]=cmd.split(':');if(!Object.hasOwn(state.parameters,name))return;
    state.parameters[name]=Math.round(clamp(state.parameters[name]+(sign==='+'?.1:-.1),-5,5)*100)/100;
    try{regenerate();makeParams(state.compiled.params);}catch(e){setFeedback(e.message,true);}return;
  }
  const [field,sign]=cmd.split(':');
  if(field==='resolution'){const next=nextMeshResolution(state.resolution,sign==='+'?5:-5);if(next!==state.resolution){$('resolution').value=String(next);$('resolution').dispatchEvent(new Event('input'));}return;}
  if(field==='domain'||field==='height'){
    const inc=field==='domain'?.5:.1,min=field==='domain'?1:.2,max=field==='domain'?10:2.5;
    $(field).value=String(Math.round(clamp(state[field]+(sign==='+'?inc:-inc),min,max)*10)/10);$(field).dispatchEvent(new Event('input'));
  }else if(field==='scale'&&xrTransform){
    xrTransform.scale=clamp(Math.round((xrTransform.scale+(sign==='+'?.08:-.08))*100)/100,.08,1.35);state.xrModel=modelXRMatrix(xrTransform);
  }
}
function startMenuDrag(e){
  const src=e.inputSource,space=src.gripSpace||src.targetRaySpace;if(!xrPanel?.pose||!space)return;
  const pose=e.frame.getPose(space,state.xrSpace);if(!pose)return;const p=pose.transform.position;
  xrMenuDrag={src,space,origin:[p.x,p.y,p.z],center:[...xrPanel.pose.center]};
}
function startRotation(e){
  if(!xrTransform||xrGrab||xrRotate)return;
  const src=e.inputSource,space=src.gripSpace||src.targetRaySpace,ray=xrRay(e.frame,src);
  if(!isNearModel(ray)||!space)return;
  const q=quaternionFromPose(e.frame.getPose(space,state.xrSpace));if(!q)return;
  xrRotate={src,space,startOrientation:q,startModel:[...(xrTransform.rotation||[0,0,0,1])]};
}
function controllerMath(frame,space){
  const p=frame.getPose(space,state.xrSpace)?.transform?.position;if(!p)return null;
  const inv=G.invertMat4(state.xrModel);if(!inv)return null;
  return G.fromScene(G.transformPoint(inv,[p.x,p.y,p.z]),state.view);
}
function startCutDrag(e){
  const src=e.inputSource,space=src.gripSpace||src.targetRaySpace;if(!space)return;
  const p0=controllerMath(e.frame,space);if(!p0)return;
  xrCutDrag={src,space,p0,k0:state.tools.cut.k};state.cutDragActive=true;
}
function updateCutDrag(frame){
  if(!xrCutDrag)return;
  const p=controllerMath(frame,xrCutDrag.space);if(!p){xrCutDrag=null;state.cutDragActive=false;return;}
  const pl=G.cutPlane(state.tools.cut.orient,0,state.tools.cut.m),[lo,hi]=cutRange();
  const k=clamp(xrCutDrag.k0+G.dot(pl.n,G.sub(p,xrCutDrag.p0)),lo,hi);
  if(Math.abs(k-state.tools.cut.k)>1e-4){state.tools.cut.k=k;rebuildOverlays();}
}
function updateMenuDrag(frame){
  if(!xrMenuDrag||!xrPanel?.pose)return;
  const p=frame.getPose(xrMenuDrag.space,state.xrSpace)?.transform?.position;if(!p){xrMenuDrag=null;return;}
  xrPanel.pose.center=translatedMenuCenter(xrMenuDrag.center,xrMenuDrag.origin,[p.x,p.y,p.z]);
}
function updateXRRotation(frame){
  if(!xrRotate||!xrTransform)return;
  const now=quaternionFromPose(frame.getPose(xrRotate.space,state.xrSpace));if(!now){xrRotate=null;return;}
  xrTransform.rotation=relativeControllerRotation(xrRotate.startOrientation,now,xrRotate.startModel);
}
function placeMenuAtRay(ray,viewerMatrix){if(!ray||!xrPanel||!viewerMatrix)return;xrPanel.placeAt(menuPositionFromRay(ray,1.20),viewerMatrix);}
function resetXRMenu(){if(xrPanel&&xrPose){xrMenuPlacing=false;xrMenuDrag=null;xrPanel.setPose(xrPose.transform.matrix,true);xrPanel.dirty=true;}}
function updateMenuPlacement(frame){
  if(!xrMenuPlacing||!xrPose||!xrPanel)return;
  const active=xrMenuPlacementSource&&frame.session.inputSources.includes(xrMenuPlacementSource)?xrMenuPlacementSource:Array.from(frame.session.inputSources).find(s=>s.targetRaySpace);
  const ray=active&&xrRay(frame,active);if(ray)placeMenuAtRay(ray,xrPose.transform.matrix);
}
function xrSelectStart(e){
  if(!state.xrSession)return;
  const ray=xrRay(e.frame,e.inputSource);
  if(xrMenuPlacing){if(ray&&xrPose)placeMenuAtRay(ray,xrPose.transform.matrix);xrMenuPlacing=false;xrMenuPlacementSource=null;if(xrPanel)xrPanel.dirty=true;return;}
  const hit=ray&&xrPanel?.hit(ray);
  if(hit){
    if(hit.id==='menu-handle'){startMenuDrag(e);return;}
    if(hit.id){if(hit.id==='menu-place')xrMenuPlacementSource=e.inputSource;xrPanel.activate(hit.id);}
    return;
  }
  if(xrSpatial?.scanning){
    const detected=xrFrameHits.get(e.inputSource)??xrSpatial.preview;
    if(detected){if(xrSpatial.measuring)recordTableWidth(detected);else placeOnRealSurface(detected,e.frame);}
    return;
  }
  if(state.tools.pickMode){
    const mr=modelRay(ray);
    if(mr&&pickAt(mr.origin,mr.dir)){state.tools.pickMode=false;if(xrPanel)xrPanel.dirty=true;}
    return;
  }
  if(state.tools.cutDrag){startCutDrag(e);return;}
  startRotation(e);
}
function xrGrabUpdate(frame){
  if(!xrGrab)return;
  const p=frame.getPose(xrGrab.space,state.xrSpace);if(!p){xrGrab=null;return;}
  const now=p.transform.position;xrTransform.position=xrGrab.position.map((v,i)=>v+[now.x,now.y,now.z][i]-xrGrab.origin[i]);
}
function xrControllerInputs(frame,t){
  if(!xrTransform||!xrPanel)return;
  xrGrabUpdate(frame);updateXRRotation(frame);updateMenuDrag(frame);updateMenuPlacement(frame);updateCutDrag(frame);
  const dt=clamp((t-(xrLastTime||t))/1000,0,.05);xrLastTime=t;
  const rays=[];let hovered=null;
  for(const src of frame.session.inputSources){
    const ray=xrRay(frame,src);
    if(ray){
      const hit=xrPanel.hit(ray);if(hit?.id&&!hovered)hovered=hit.id;
      const tip=ray.origin.map((v,i)=>v+ray.dir[i]*(hit?.distance??2.5));
      pushLine(rays,ray.origin,tip,hit?.id?[.37,1,.75]:state.tools.pickMode?[1,.9,.2]:[.30,.73,1]);
    }
    const axes=src.gamepad?.axes;if(!axes||axes.length<2)continue;
    const ax=axes.length>=4?axes[2]:axes[0],ay=axes.length>=4?axes[3]:axes[1];
    const x=Math.abs(ax)>.15?ax:0,y=Math.abs(ay)>.15?ay:0;
    if(src.handedness==='left'&&!xrRotate){
      if(x)xrTransform.rotation=quatMultiply(quatAxisAngle([0,1,0],-x*dt*1.65),xrTransform.rotation);
      if(y)xrTransform.rotation=quatMultiply(xrTransform.rotation,quatAxisAngle([1,0,0],y*dt*1.5));
    }else if(src.handedness==='right')xrTransform.scale=clamp(xrTransform.scale*(1-y*dt*1.4),.08,1.35);
    const pressed=!!src.gamepad?.buttons?.[4]?.pressed;
    if(pressed&&!xrMenuResetButtons.get(src))resetXRMenu();
    xrMenuResetButtons.set(src,pressed);
  }
  xrPanel.hover(hovered);
  if(!xrLaser)xrLaser={buffer:gl.createBuffer(),count:0};
  gl.bindBuffer(gl.ARRAY_BUFFER,xrLaser.buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(rays),gl.DYNAMIC_DRAW);xrLaser.count=rays.length/6;
  state.xrModel=modelXRMatrix(xrTransform);
}
function panelState(){
  const T=state.tools,c=state.compiled,type=state.type;
  const comps=type==='curve'?(state.csub==='plane'?['pc-x','pc-y']:['curve-x','curve-y','curve-z']):type==='scurve'?['scurve-f','scurve-g']:PSUB_FIELDS[state.psub].ids;
  const tanLabels=type==='parametric'?['u₀','v₀']:type==='explicit'||type==='icurve'?['x₀','y₀']:['x₀','y₀','z₀'];
  return {
    scNames:type==='scurve'?scurveNames():null,mode:type,expression:type==='implicit'?$('implicit-eq').value:type==='icurve'?$('icurve-eq').value:equation.value,components:comps.map(id=>$(id).value),
    section:state.section||SECTION_OF[type],showSurfaces:state.showSurfaces,psub:state.psub,presetKey:presetKey(type),fieldNames:type==='parametric'?PSUB_FIELDS[state.psub].names:type==='curve'&&state.csub==='plane'?['x(t)','y(t)']:null,csub:state.csub,planar:!!state.compiled?.planar,curveColorName:CURVE_COLOR_NAMES[state.curveColor],curveW:state.curveW,
    gen:{s:state.gen.s,play:state.gen.play,show:state.gen.show,lines:state.genInfo?.lines||[],legend:GEN_LEGEND[state.psub]||''},params:state.parameters,domain:state.domain,height:state.height,realScale:state.realScale,
    scale:xrTransform?.scale??.48,style:state.style,palette:state.palette,resolution:state.resolution,axes:state.axes,grid:state.grid,
    hitAvailable:!!xrSpatial?.supported,scanning:!!xrSpatial?.scanning,hitReady:!!xrSpatial?.preview,placed:!!xrSpatial?.plane,
    shadowOn:!!xrSpatial?.shadow,lightAngle:xrSpatial?.lightAngle??35,opacity:xrSpatial?.opacity??.31,autoFit:!!xrSpatial?.autoFit,
    measuring:!!xrSpatial?.measuring,measureProgress:xrSpatial?.measurePoints?.length??0,fitStatus:xrSpatial?.fitStatus??'',
    tools:{
      arcOn:T.arc.on,arcA:EX(T.arc.a,{pi:true}),arcB:EX(T.arc.b,{pi:true}),arcInfo:state.info.arc||[],cutFamily:!!T.cut.family,frOn:T.fr.on,frEl:{...T.fr.el},frPlay:T.fr.play,frOsc:T.fr.osc,showValues:T.show,
      frTLabel:c?.type==='curve'?F2(c.t[0]+(c.t[1]-c.t[0])*T.fr.s):'—',
      info:type==='curve'?state.info.frenet:state.info.tangent,
      cutOn:T.cut.on,cutOrient:T.cut.orient,cutOrientLabel:ORIENT_LABEL[T.cut.orient],kLabel:F2(T.cut.k),mLabel:F2(T.cut.m),
      cutDrag:T.cutDrag,cutLabel:state.info.cut[0]||G.cutPlane(T.cut.orient,T.cut.k,T.cut.m).label,cutHint:state.info.cut.slice(1),
      tanOn:T.tan.on,tanOsc:!!T.tan.osc,tanCoord:!!T.tan.coord,tanNline:!!T.tan.nline,pickMode:T.pickMode,tanCoords:tanLabels.map((l,i)=>({label:'Coordenada '+l,value:F2(T.tan.vals[i])}))
    }
  };
}
async function enterXR(mobile=false){
  if(!navigator.xr){showNotice('Para entrar en realidad mixta, abre esta página en el navegador de las gafas (Meta Quest Browser).');return;}
  let session;
  try{
    const opts=mobile?{requiredFeatures:['local'],optionalFeatures:['hit-test','dom-overlay'],domOverlay:{root:$('ar-overlay')}}
      :{requiredFeatures:['local'],optionalFeatures:['hit-test','plane-detection']};
    if(mobile){$('ar-overlay').hidden=false;mountArSidebar(true);}
    session=await navigator.xr.requestSession('immersive-ar',opts);
    state.xrMobile=mobile;
    await stopCamera();setMode('3d');
    if(gl.makeXRCompatible)await gl.makeXRCompatible();
    const layer=new XRWebGLLayer(session,gl,{alpha:true,antialias:true,depth:true});
    session.updateRenderState({baseLayer:layer,depthNear:0.025,depthFar:30});
    const space=await session.requestReferenceSpace('local');
    state.xrSession=session;state.xrSpace=space;state.xrModel=null;
    xrPose=null;xrGrab=null;xrRotate=null;xrMenuDrag=null;xrMenuPlacing=false;xrCutDrag=null;
    xrMenuPlacementSource=null;xrMenuResetButtons.clear();xrTransform=null;xrLastTime=0;
    xrFrameHits.clear();await initXRSpatial(session);
    if(!mobile)xrPanel=new XRPanel(gl,panelState,menuCommand);
    else{if(xrSpatial?.supported){xrSpatial.scanning=true;xrSpatial.autoFit=false;}arStatus();}
    try{regenerate();}catch{}
    session.addEventListener('selectstart',xrSelectStart);
    session.addEventListener('selectend',e=>{
      if(xrRotate?.src===e.inputSource)xrRotate=null;
      if(xrMenuDrag?.src===e.inputSource)xrMenuDrag=null;
      if(xrGrab?.src===e.inputSource)xrGrab=null;
      if(xrCutDrag?.src===e.inputSource){xrCutDrag=null;state.cutDragActive=false;rebuildOverlays();}
    });
    session.addEventListener('squeezestart',e=>startGrab(e,false));
    session.addEventListener('squeezeend',e=>{if(xrGrab?.src===e.inputSource)xrGrab=null;});
    session.addEventListener('end',()=>{
      state.xrSession=null;state.xrSpace=null;state.xrModel=null;
      xrPose=null;xrGrab=null;xrRotate=null;xrMenuDrag=null;xrMenuPlacing=false;xrCutDrag=null;state.cutDragActive=false;
      xrMenuPlacementSource=null;xrMenuResetButtons.clear();xrTransform=null;xrLastTime=0;
      xrPanel?.dispose();xrPanel=null;xrShadow?.dispose();xrShadow=null;
      if(xrSpatial){xrSpatial.viewerSource?.cancel();for(const entry of xrSpatial.controllerSources.values())entry.hitSource?.cancel();}
      xrSpatial=null;xrFrameHits.clear();
      if(xrReticle){gl.deleteBuffer(xrReticle.buffer);xrReticle=null;}
      if(xrLaser){gl.deleteBuffer(xrLaser.buffer);xrLaser=null;}
      $('view-xr').classList.remove('active');$('view-armobile').classList.remove('active');$('stage-help').textContent=HELP_3D;
      if(state.xrMobile){state.xrMobile=false;$('ar-overlay').hidden=true;mountArSidebar(false);}
      try{regenerate();}catch{}
      requestAnimationFrame(frame);
    });
    $(mobile?'view-armobile':'view-xr').classList.add('active');
    $('stage-help').textContent='En las gafas: gatillo sobre la figura para girarla · arrastra la cabecera para mover el menú · botón de agarre para desplazar la figura';
    session.requestAnimationFrame(xrFrame);
  }catch(e){
    if(session&&!state.xrSession)await session.end().catch(()=>{});
    if(mobile){state.xrMobile=false;$('ar-overlay').hidden=true;mountArSidebar(false);}
    showNotice('No se ha podido iniciar la realidad mixta: '+e.message);
  }
}
function xrFrame(t,frame){
  const session=frame.session;if(!state.xrSession)return;
  session.requestAnimationFrame(xrFrame);
  const pose=frame.getViewerPose(state.xrSpace);if(!pose)return;
  xrPose=pose;if(!xrTransform)placeXRModel(pose);
  xrPanel?.setPose(pose.transform.matrix);
  tickAnimation(t);updateXRSpatial(frame);xrControllerInputs(frame,t);
  const layer=session.renderState.baseLayer;
  gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer);gl.enable(gl.SCISSOR_TEST);
  const shadowMesh=['curve','icurve','scurve'].includes(state.type)?state.curveMesh:state.surface;
  for(const view of pose.views){
    const viewport=layer.getViewport(view);
    gl.viewport(viewport.x,viewport.y,viewport.width,viewport.height);gl.scissor(viewport.x,viewport.y,viewport.width,viewport.height);
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const viewProjection=mul(view.projectionMatrix,view.transform.inverse.matrix);
    if(xrSpatial?.plane&&xrSpatial.shadow&&xrShadow)xrShadow.draw(shadowMesh,viewProjection,state.xrModel,xrSpatial.plane,xrSpatial.lightAngle,xrSpatial.opacity);
    drawScene(mul(viewProjection,state.xrModel));
    gl.disable(gl.DEPTH_TEST);
    if(xrLaser?.count)drawLines(xrLaser,viewProjection,.85);
    if(xrSpatial?.scanning&&xrReticle?.count)drawLines(xrReticle,viewProjection,1);
    gl.enable(gl.DEPTH_TEST);
    xrPanel?.draw(viewProjection,mul);
  }
  gl.disable(gl.SCISSOR_TEST);
}
// ---------------------------------------------------------------- AR en el móvil
const isIOS=()=>/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const isQuest=()=>/OculusBrowser|Quest/i.test(navigator.userAgent);
// Paleta de la superficie (la misma que el sombreador)
const PAL=[[[.12,.47,.74],[.27,.80,.76],[.98,.47,.31]],[[.04,.47,.57],[.30,.76,.70],[1,.75,.38]],[[.43,.29,.81],[.73,.48,.87],[.99,.58,.70]],[[.25,.47,.64],[.40,.68,.78],[.68,.86,.90]]];
function paletteColor(t){const [lo,mi,hi]=PAL[state.palette|0]||PAL[0],mix=(a,b,u)=>a.map((x,i)=>x+(b[i]-x)*u);return t<.5?mix(lo,mi,t*2):mix(mi,hi,(t-.5)*2);}
function usdzParts(){
  const parts=[],add=(desc,op=1,two=false)=>{if(desc?.cpu?.length)parts.push(...splitByColor(desc.cpu,op,two));};
  const curveType=['curve','icurve','scurve'].includes(state.type);
  if(!curveType&&state.surfaceCPU){
    // La superficie en 12 franjas de color según la altura, como en la pantalla
    const {verts,idx}=state.surfaceCPU,NB=12,bands=Array.from({length:NB},()=>[]);
    const P=k=>[verts[k*7],verts[k*7+1],verts[k*7+2]],H=k=>verts[k*7+6];
    const nT=idx?idx.length/3:verts.length/21;
    for(let t=0;t<nT;t++){
      const ks=idx?[idx[3*t],idx[3*t+1],idx[3*t+2]]:[3*t,3*t+1,3*t+2],h=(H(ks[0])+H(ks[1])+H(ks[2]))/3;
      const b=Math.min(NB-1,Math.max(0,Math.floor((Number.isFinite(h)?h:.5)*NB)));for(const k of ks)bands[b].push(...P(k));
    }
    bands.forEach((pos,b)=>{if(pos.length)parts.push({pos,color:paletteColor((b+.5)/NB),opacity:1,twoSided:true});});
  }
  add(state.curveMesh);if(state.type==='parametric')add(state.genMesh);add(state.overlay);
  for(const t of state.overlayTrans||[])add(t.desc,t.alpha,true);
  if(state.type==='scurve'&&state.showSurfaces)for(const t of state.scurveTrans||[])add(t.desc,.55,true);
  // Ejes con flechas (x rojo, y verde, z azul), como en la pantalla
  if(state.axes){
    let ext=0;for(const p of parts)for(let i=0;i<p.pos.length;i+=3){const a=Math.max(Math.abs(p.pos[i]),Math.abs(p.pos[i+1]),Math.abs(p.pos[i+2]));if(Number.isFinite(a)&&a<1e6)ext=Math.max(ext,a);}
    ext=(ext||1.5)*1.15;const m=new G.ColorMesh(),r=ext*.006;
    for(const [dir,col] of [[[1,0,0],[.85,.33,.31]],[[0,0,-1],[.25,.65,.42]],[[0,1,0],[.25,.5,.85]]]){
      m.cylinder(G.mulS(dir,-ext),G.mulS(dir,ext*.9),r,col,8);m.arrow(G.mulS(dir,ext*.88),G.mulS(dir,ext*.14),r*1.6,col);
    }
    parts.push(...splitByColor(m.data,1,false));
  }
  return parts;
}
function openQuickLook(){
  // AR Quick Look (iPhone/iPad): la figura, con las herramientas activadas, como modelo 3D sobre la mesa
  const parts=usdzParts();if(!parts.length){showNotice('No hay ninguna figura que enseñar.');return;}
  const url=URL.createObjectURL(buildUSDZ(parts,{size:.4}));
  const a=document.createElement('a');a.rel='ar';a.href=url+'#allowsContentScaling=1';
  const img=document.createElement('img');img.alt='';a.appendChild(img);document.body.appendChild(a);a.click();
  setTimeout(()=>{a.remove();URL.revokeObjectURL(url);},60000);
}
// En el móvil Android la barra lateral se muestra como un panel desplegable sobre la cámara
let arSidebarHome=null;
function mountArSidebar(on){
  const side=document.querySelector('.sidebar');
  if(on){arSidebarHome={parent:side.parentNode,next:side.nextSibling};$('ar-drawer').appendChild(side);}
  else if(arSidebarHome){arSidebarHome.parent.insertBefore(side,arSidebarHome.next);arSidebarHome=null;$('ar-drawer').hidden=true;}
}
function arStatus(){
  const sp=xrSpatial;
  $('ar-status').textContent=sp?.scanning?'Mueve el móvil despacio hacia la mesa y tócala cuando aparezca el círculo.'
    :'Un dedo: girar · dos dedos: acercar o alejar · «Recolocar» para moverla a otro sitio.';
}
{
  // Gestos sobre la imagen de la cámara: un dedo gira la figura, dos dedos cambian el tamaño
  const pts=new Map();let last=null;
  const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
  const qaxis=(ax,ang)=>{const s=Math.sin(ang/2);return [ax[0]*s,ax[1]*s,ax[2]*s,Math.cos(ang/2)];};
  const el=$('ar-touch');
  const snap=()=>{const v=[...pts.values()];return v.length>=2?{d:Math.hypot(v[0].x-v[1].x,v[0].y-v[1].y),n:2}:v.length?{x:v[0].x,y:v[0].y,n:1}:null;};
  el.addEventListener('pointerdown',e=>{pts.set(e.pointerId,{x:e.clientX,y:e.clientY});last=snap();});
  el.addEventListener('pointermove',e=>{
    if(!pts.has(e.pointerId)||!xrTransform||!state.xrMobile)return;
    pts.set(e.pointerId,{x:e.clientX,y:e.clientY});const now=snap();
    if(now&&last&&now.n===last.n){
      if(now.n===1){
        const dx=now.x-last.x,dy=now.y-last.y,m=xrPose?.transform.matrix,right=m?G.normalize([m[0],m[1],m[2]]):[1,0,0];
        let q=xrTransform.rotation||[0,0,0,1];q=qmul(qaxis([0,1,0],dx*.01),q);q=qmul(qaxis(right,dy*.01),q);
        const L=Math.hypot(...q);xrTransform.rotation=q.map(x=>x/L);
      }else if(last.d>0)xrTransform.scale=clamp(xrTransform.scale*now.d/last.d,.03,1.2);
      state.xrModel=modelXRMatrix(xrTransform);
    }
    last=now;
  });
  const up=e=>{pts.delete(e.pointerId);last=snap();};
  el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
  // Los toques sobre los botones y el panel no llegan a la escena
  $('ar-ui').addEventListener('beforexrselect',e=>e.preventDefault());
  $('ar-exit').addEventListener('click',()=>state.xrSession?.end());
  $('ar-place').addEventListener('click',()=>{if(xrSpatial?.supported){xrSpatial.scanning=true;xrSpatial.plane=null;arStatus();}});
  $('ar-menu').addEventListener('click',()=>{$('ar-drawer').hidden=!$('ar-drawer').hidden;$('ar-menu').classList.toggle('active',!$('ar-drawer').hidden);});
}
$('view-armobile').addEventListener('click',async()=>{
  if(state.xrSession){state.xrSession.end();return;}
  if(isIOS()){openQuickLook();return;}
  let ok=false;try{ok=!!navigator.xr&&!isQuest()&&await navigator.xr.isSessionSupported('immersive-ar');}catch{}
  if(ok){enterXR(true);return;}
  showNotice(isQuest()?'En las gafas usa el botón «Gafas».':'La realidad aumentada funciona en el móvil: abre esta misma página en un Android (Chrome) o en un iPhone (Safari) y pulsa «AR móvil». Con el botón «Enlace» copias la dirección con todo lo que tienes preparado.');
});
$('view-xr').addEventListener('click',()=>{if(state.xrSession)state.xrSession.end();else enterXR();});
async function checkXR(){const text=$('device-status'),btn=$('view-xr');
  if(!navigator.xr){text.textContent='En este dispositivo puedes usar la vista 3D y la webcam; la realidad mixta funciona en las gafas';btn.title='Ábrela en el navegador de las gafas (Meta Quest Browser)';return;}
  try{const ok=await navigator.xr.isSessionSupported('immersive-ar');text.textContent=ok?'Realidad mixta disponible: pulsa «Gafas»':'Este navegador no permite la realidad mixta: ábrela en las gafas';
    if(!ok)btn.title='Este navegador no permite la realidad mixta: ábrela en las gafas';}
  catch{text.textContent='No se ha podido comprobar si hay realidad mixta';}
}
// Enlaces directos: ?modo=curve&ejemplo=0 abre un ejemplo concreto (útil para cada estación del taller).
// «?act=A7»: enlace corto de una actividad del cuaderno (códigos QR pequeños y fáciles de leer)
const qs0=new URLSearchParams(location.search),qs=qs0.get('act')&&ACTIVIDADES[qs0.get('act')]?new URLSearchParams(ACTIVIDADES[qs0.get('act')]):qs0,qMode=qs.get('modo'),qPreset=Number(qs.get('ejemplo')??0);
const qTipo=qs.get('tipo');if(qMode==='curve'&&(qTipo==='plano'||qTipo==='espacio'))state.csub=qTipo==='plano'?'plane':'space';if(qMode==='parametric'&&['revolution','translation','ruled','general'].includes(qTipo)){state.psub=qTipo;}
if(qMode&&PRESETS[qMode]){if(qMode==='parametric')selectPsub(state.psub,{compile:false});if(qMode==='curve')selectCsub(state.csub,{compile:false});applyPreset(qMode,Number.isInteger(qPreset)?qPreset:0);
  if(qs.get('corte')==='1'){state.tools.cut.on=true;rebuildOverlays();}
  if(qs.get('tangente')==='1'){state.tools.tan.on=true;rebuildOverlays();}
}else{
  applyPreset('icurve',1);
  const qSec=({curvas:'curves',superficies:'surfaces',curves:'curves',surfaces:'surfaces'})[qs.get('seccion')||''];
  if(qSec)enterSection(qSec);else{applySectionUI('curves');goHome();}
}
if(qMode&&PRESETS[qMode])$('home').classList.add('hidden');
// ---- Enlace con el estado actual: ecuación, parámetros, punto y herramientas ----
function buildLink(){
  const T=state.tools,u=new URL(location.href.split('?')[0]),q=u.searchParams,t=state.type;
  q.set('modo',t);
  if(t==='curve')q.set('tipo',state.csub==='plane'?'plano':'espacio');
  if(t==='parametric')q.set('tipo',state.psub);
  for(const el of document.querySelectorAll('[data-fields] input[id]'))if(!el.closest('.hidden')&&el.type!=='checkbox')q.set('e.'+el.id,el.value);
  for(const [k,v] of Object.entries(state.parameters||{}))if((state.compiled?.params||[]).includes(k))q.set('p.'+k,String(+Number(v).toFixed(4)));
  q.set('dom',String(state.domain));
  const r=x=>String(+Number(x).toFixed(4));
  if(T.tan.on||T.tan.coord)q.set('pt',T.tan.vals.map(r).join(','));
  if(T.tan.on)q.set('tangente','1');if(T.tan.coord)q.set('coord','1');if(T.tan.nline)q.set('nline','1');
  if(t==='curve'){q.set('t',r(T.fr.s));if(!T.fr.on)q.set('fr','0');const el=Object.keys(T.fr.el).filter(k=>T.fr.el[k]);if(el.length)q.set('frel',el.join(','));
    if(T.arc.on)q.set('arco',String(+T.arc.a.toPrecision(14))+','+String(+T.arc.b.toPrecision(14)));}
  if(T.cut.on)q.set('corte','1');if(T.cut.family)q.set('familia','1');
  if(T.cut.on||T.cut.family){q.set('co',T.cut.orient);q.set('ck',r(T.cut.k));q.set('cm',r(T.cut.m));}
  if(T.show)q.set('calc','1');
  return u.toString();
}
function restoreLink(qs){
  const T=state.tools;let fields=false;
  for(const [k,v] of qs)if(k.startsWith('e.')&&$(k.slice(2))){$(k.slice(2)).value=v;fields=true;}
  if(qs.has('dom')){const d=Number(qs.get('dom'));if(Number.isFinite(d)&&d>0){state.domain=d;$('domain').value=String(d);}}
  if(fields||qs.has('dom'))submit();
  let par=false;for(const [k,v] of qs)if(k.startsWith('p.')){const n=Number(v);if(Number.isFinite(n)){state.parameters[k.slice(2)]=n;par=true;}}
  if(par){try{regenerate();makeParams(state.compiled.params);}catch{}}
  if(qs.has('pt'))T.tan.vals=qs.get('pt').split(',').map(Number).concat([0,0,0]).slice(0,3);
  if(qs.get('coord')==='1')T.tan.coord=true;if(qs.get('nline')==='1')T.tan.nline=true;
  if(qs.has('t'))T.fr.s=clamp(Number(qs.get('t'))||0,0,1);if(qs.get('fr')==='0')T.fr.on=false;
  if(qs.has('frel'))for(const k of qs.get('frel').split(','))if(k in T.fr.el)T.fr.el[k]=true;
  if(qs.has('arco')){const [a,b]=qs.get('arco').split(',').map(Number);if(b>a){T.arc.a=a;T.arc.b=b;T.arc.on=true;}}
  if(qs.get('familia')==='1')T.cut.family=true;
  if(qs.has('co'))T.cut.orient=qs.get('co');if(qs.has('ck'))T.cut.k=Number(qs.get('ck'))||0;if(qs.has('cm'))T.cut.m=Number(qs.get('cm'))||1;
  if(qs.get('calc')==='1')T.show=true;
  updateVisibility();syncToolInputs();rebuildOverlays();
}
if(qMode&&PRESETS[qMode]){try{restoreLink(qs);}catch(e){console.warn(e);}}
$('copy-link').addEventListener('click',async()=>{
  const url=buildLink();let ok=false;
  try{await navigator.clipboard.writeText(url);ok=true;}catch{}
  const toast=$('link-toast');toast.textContent=ok?'Enlace copiado. Pégalo en la guía o envíalo: abre la app tal como la ves ahora.':'Copia este enlace: '+url;
  toast.hidden=false;clearTimeout(toast._t);toast._t=setTimeout(()=>toast.hidden=true,ok?3500:12000);
});
{let bg='white';try{const saved=localStorage.getItem('xredu-bg');if(saved&&BG_FILL[saved])bg=saved;}catch{}$('background').value=bg;setBackground(bg);}
updateLabels();requestAnimationFrame(frame);checkXR();
// Exposición mínima para pruebas automáticas en el navegador.
window.__xredu={state,menuCommand,applyPreset,selectType,pickAt,rebuildOverlays,panelState,usdzParts,mountArSidebar};
