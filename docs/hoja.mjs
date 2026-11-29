// AR con hoja: la hoja impresa (A4 apaisado) con cuatro marcadores ArUco es el origen de coordenadas.
// Coordenadas de la hoja en metros: origen en el centro, x hacia la derecha, y hacia el borde superior
// de la hoja (lejos de quien la mira), z hacia arriba (perpendicular al papel).

export const SHEET={
  dictionary:'ARUCO_MIP_36h12',
  side:0.050,                        // lado del cuadrado negro de cada marcador
  centers:{0:[-0.105,0.065],1:[0.105,0.065],2:[0.105,-0.065],3:[-0.105,-0.065]}
};

// Esquinas de un marcador en el orden en que las devuelve el detector: sup. izq., sup. der., inf. der., inf. izq.
export function markerCorners(id,sheet=SHEET){
  const c=sheet.centers[id];if(!c)return null;const a=sheet.side/2;
  return [[c[0]-a,c[1]+a],[c[0]+a,c[1]+a],[c[0]+a,c[1]-a],[c[0]-a,c[1]-a]];
}

// Pares (punto de la hoja, punto de la imagen) a partir de los marcadores detectados.
export function correspondences(markers,sheet=SHEET){
  const obj=[],img=[],ids=[];
  for(const m of markers||[]){
    const pc=markerCorners(m.id,sheet);if(!pc||ids.includes(m.id))continue;
    ids.push(m.id);
    for(let k=0;k<4;k++){obj.push(pc[k]);img.push([m.corners[k].x,m.corners[k].y]);}
  }
  return {obj,img,ids};
}

function normalizer(pts){
  let mx=0,my=0;for(const p of pts){mx+=p[0];my+=p[1];}mx/=pts.length;my/=pts.length;
  let d=0;for(const p of pts)d+=Math.hypot(p[0]-mx,p[1]-my);d/=pts.length;const s=Math.SQRT2/(d||1);
  return {T:[s,0,-s*mx,0,s,-s*my,0,0,1],f:p=>[s*(p[0]-mx),s*(p[1]-my)]};
}
const m3=(a,b)=>{const c=new Array(9).fill(0);for(let i=0;i<3;i++)for(let j=0;j<3;j++)for(let k=0;k<3;k++)c[i*3+j]+=a[i*3+k]*b[k*3+j];return c;};
function inv3(m){
  const [a,b,c,d,e,f,g,h,i]=m,A=e*i-f*h,B=-(d*i-f*g),C=d*h-e*g,det=a*A+b*B+c*C;
  if(Math.abs(det)<1e-14)return null;
  return [A/det,-(b*i-c*h)/det,(b*f-c*e)/det,B/det,(a*i-c*g)/det,-(a*f-c*d)/det,C/det,-(a*h-b*g)/det,(a*e-b*d)/det];
}
function solve(A,b){ // eliminación gaussiana con pivote parcial
  const n=b.length,M=A.map((r,i)=>[...r,b[i]]);
  for(let c=0;c<n;c++){
    let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;
    if(Math.abs(M[p][c])<1e-12)return null;[M[c],M[p]]=[M[p],M[c]];
    for(let r=0;r<n;r++)if(r!==c){const k=M[r][c]/M[c][c];for(let j=c;j<=n;j++)M[r][j]-=k*M[c][j];}
  }
  return M.map((r,i)=>r[n]/r[i]);
}

// Homografía H (3×3, por filas) que lleva puntos de la hoja a píxeles: [u v 1] ~ H [x y 1].
export function homography(obj,img){
  if(obj.length<4)return null;
  const no=normalizer(obj),ni=normalizer(img);
  const N=Array.from({length:8},()=>new Array(8).fill(0)),r=new Array(8).fill(0);
  const add=(row,val)=>{for(let i=0;i<8;i++){r[i]+=row[i]*val;for(let j=0;j<8;j++)N[i][j]+=row[i]*row[j];}};
  for(let k=0;k<obj.length;k++){
    const [X,Y]=no.f(obj[k]),[u,v]=ni.f(img[k]);
    add([X,Y,1,0,0,0,-u*X,-u*Y],u);add([0,0,0,X,Y,1,-v*X,-v*Y],v);
  }
  const h=solve(N,r);if(!h)return null;
  const Hn=[...h,1],Ti=inv3(ni.T);if(!Ti)return null;
  const H=m3(m3(Ti,Hn),no.T);const s=H[8]||1;return H.map(v=>v/s);
}

export function reprojectionError(H,obj,img){
  let e=0;for(let k=0;k<obj.length;k++){const [x,y]=obj[k],w=H[6]*x+H[7]*y+H[8];
    e+=Math.hypot((H[0]*x+H[1]*y+H[2])/w-img[k][0],(H[3]*x+H[4]*y+H[5])/w-img[k][1]);}
  return e/obj.length;
}

// Estimación de la focal (en píxeles) a partir de H, con el punto principal en el centro de la imagen.
// Solo es fiable si la hoja se ve inclinada; devuelve null en otro caso.
export function focalFromHomography(H,cx,cy){
  const G=m3([1,0,-cx,0,1,-cy,0,0,1],H);
  const [h11,h12,,h21,h22,,h31,h32]=G;
  const n1=Math.hypot(h11,h21),n2=Math.hypot(h12,h22);
  const out=[];
  const d1=h31*h32;if(Math.abs(d1)*1e6>1e-6){const f2=-(h11*h12+h21*h22)/d1;if(f2>0)out.push(f2);}
  const d2=h32*h32-h31*h31;if(Math.abs(d2)>1e-12){const f2=(h11*h11+h21*h21-h12*h12-h22*h22)/d2;if(f2>0)out.push(f2);}
  // grado de inclinación: si la perspectiva es casi nula, no hay información sobre la focal
  const persp=Math.hypot(h31,h32)*Math.max(n1,n2)/Math.max(1e-9,Math.hypot(...G.slice(0,6)));
  if(!out.length||persp<1e-4)return null;
  return Math.sqrt(out.reduce((a,b)=>a+b,0)/out.length);
}

function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
function nearestRotation(R){ // iteración polar: R ← (R + R^{-T})/2
  let M=R.slice();
  for(let it=0;it<12;it++){const I=inv3(M);if(!I)break;const IT=[I[0],I[3],I[6],I[1],I[4],I[7],I[2],I[5],I[8]];M=M.map((v,i)=>(v+IT[i])/2);}
  return M;
}

// Pose de la cámara respecto de la hoja (convenio de visión: x derecha, y abajo, z hacia delante).
// Devuelve R (3×3 por filas) y t tales que Pcam = R·Phoja + t.
export function poseFromHomography(H,f,cx,cy){
  const Ki=[1/f,0,-cx/f,0,1/f,-cy/f,0,0,1],B=m3(Ki,H);
  let b1=[B[0],B[3],B[6]],b2=[B[1],B[4],B[7]],b3=[B[2],B[5],B[8]];
  const n=Math.sqrt(Math.hypot(...b1)*Math.hypot(...b2));if(!n)return null;
  let s=1/n;if(b3[2]*s<0)s=-s;
  const r1=b1.map(v=>v*s),r2=b2.map(v=>v*s),t=b3.map(v=>v*s),r3=cross(r1,r2);
  const R=nearestRotation([r1[0],r2[0],r3[0],r1[1],r2[1],r3[1],r1[2],r2[2],r3[2]]);
  return {R,t};
}

// Refinamiento de la pose (Gauss-Newton sobre el error de reproyección, 6 parámetros).
export function refinePose(pose,obj,img,f,cx,cy,iters=6){
  let {R,t}=pose;
  const proj=(R,t,p)=>{const X=R[0]*p[0]+R[1]*p[1]+t[0],Y=R[3]*p[0]+R[4]*p[1]+t[1],Z=R[6]*p[0]+R[7]*p[1]+t[2];return [f*X/Z+cx,f*Y/Z+cy];};
  const rot=(w)=>{const th=Math.hypot(...w);if(th<1e-12)return [1,0,0,0,1,0,0,0,1];const k=w.map(v=>v/th),c=Math.cos(th),s=Math.sin(th),C=1-c;
    return [c+k[0]*k[0]*C,k[0]*k[1]*C-k[2]*s,k[0]*k[2]*C+k[1]*s,k[1]*k[0]*C+k[2]*s,c+k[1]*k[1]*C,k[1]*k[2]*C-k[0]*s,k[2]*k[0]*C-k[1]*s,k[2]*k[1]*C+k[0]*s,c+k[2]*k[2]*C];};
  const resid=(R,t)=>{const r=[];for(let k=0;k<obj.length;k++){const q=proj(R,t,obj[k]);r.push(q[0]-img[k][0],q[1]-img[k][1]);}return r;};
  for(let it=0;it<iters;it++){
    const r0=resid(R,t),J=[],eps=1e-6;
    for(let p=0;p<6;p++){
      const d=[0,0,0,0,0,0];d[p]=eps;
      const R2=m3(rot(d.slice(0,3)),R),t2=[t[0]+d[3],t[1]+d[4],t[2]+d[5]];
      const r1=resid(R2,t2);J.push(r1.map((v,i)=>(v-r0[i])/eps));
    }
    const N=Array.from({length:6},(_,i)=>Array.from({length:6},(_,j)=>J[i].reduce((a,v,k)=>a+v*J[j][k],0)+(i===j?1e-9:0)));
    const g=J.map(col=>-col.reduce((a,v,k)=>a+v*r0[k],0));
    const d=solve(N,g);if(!d)break;
    R=m3(rot(d.slice(0,3)),R);t=[t[0]+d[3],t[1]+d[4],t[2]+d[5]];
    if(Math.hypot(...d)<1e-9)break;
  }
  return {R:nearestRotation(R),t};
}

// Suavizado de la pose entre fotogramas.
export function blendPose(prev,next,a){
  if(!prev)return next;
  const R=nearestRotation(prev.R.map((v,i)=>v*(1-a)+next.R[i]*a));
  return {R,t:prev.t.map((v,i)=>v*(1-a)+next.t[i]*a)};
}

// Matrices 4×4 por columnas (como WebGL).
export function mul4(a,b){const c=new Float32Array(16);for(let j=0;j<4;j++)for(let i=0;i<4;i++)for(let k=0;k<4;k++)c[j*4+i]+=a[k*4+i]*b[j*4+k];return c;}

// Proyección de la cámara real sobre el lienzo. La imagen (w×h) se muestra con object-fit: cover
// en un lienzo de cw×ch píxeles.
export function cameraProjection(f,w,h,cw,ch,near=.01,far=20){
  const s=Math.max(cw/w,ch/h),r=1/(near-far);
  return new Float32Array([2*s*f/cw,0,0,0, 0,2*s*f/ch,0,0, 0,0,(far+near)*r,-1, 0,0,2*far*near*r,0]);
}

// Vista: de coordenadas de la hoja a coordenadas de cámara de WebGL (y arriba, z hacia atrás).
export function viewFromPose({R,t}){
  return new Float32Array([
    R[0],-R[3],-R[6],0,
    R[1],-R[4],-R[7],0,
    R[2],-R[5],-R[8],0,
    t[0],-t[1],-t[2],1]);
}

// Modelo: la escena de la aplicación (x, y arriba = z matemática, z = −y matemática) sobre la hoja.
// scale: metros por unidad de la escena; lift: altura del origen sobre el papel (en metros).
export function sheetModelMatrix(scale,lift=0){
  const s=scale;
  return new Float32Array([s,0,0,0, 0,0,s,0, 0,-s,0,0, 0,0,lift,1]);
}
