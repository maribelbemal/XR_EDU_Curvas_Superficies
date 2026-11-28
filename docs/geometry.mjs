// Geometría pura (sin WebGL): curvas, triedro de Frenet, superficies implícitas,
// secciones planas, plano tangente y utilidades de mallas. Se puede probar con Node.

export const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const mulS=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const norm=a=>Math.hypot(a[0],a[1],a[2]);
export function normalize(a,fallback=[0,0,0]){const n=norm(a);return n>1e-14?[a[0]/n,a[1]/n,a[2]/n]:[...fallback];}
const finite3=p=>Array.isArray(p)&&p.length===3&&p.every(v=>typeof v==='number'&&Number.isFinite(v));

// ---------------------------------------------------------------------------
// Coordenadas: el usuario trabaja en (x, y, z) matemáticas, sistema DEXTRÓGIRO con z hacia arriba.
// La escena WebGL usa X a la derecha, Y hacia arriba, Z hacia el observador.
// Escena = (x·Sx, z·Sz, −y·Sy). El signo de y conserva la orientación (x × y = z).
export function toScene(p,view){const S=view.S;return [p[0]*S[0],p[2]*S[2],-p[1]*S[1]];}
export function fromScene(q,view){const S=view.S;return [q[0]/S[0],-q[2]/S[1],q[1]/S[2]];}
// Un vector normal es un covector: se transforma con la inversa traspuesta.
export function normalToScene(n,view){const S=view.S;return normalize([n[0]/S[0],n[2]/S[2],-n[1]/S[1]],[0,1,0]);}

// ---------------------------------------------------------------------------
// Derivadas numéricas (diferencias centradas de 5 puntos).
export function curveDerivatives(r,t,h=2e-3){
  const p=[-2,-1,0,1,2].map(k=>r(t+k*h));
  if(!p.every(finite3))return null;
  const d1=[0,1,2].map(i=>(p[0][i]-8*p[1][i]+8*p[3][i]-p[4][i])/(12*h));
  const d2=[0,1,2].map(i=>(-p[0][i]+16*p[1][i]-30*p[2][i]+16*p[3][i]-p[4][i])/(12*h*h));
  const d3=[0,1,2].map(i=>(p[4][i]-2*p[3][i]+2*p[1][i]-p[0][i])/(2*h*h*h));
  return {r:p[2],d1,d2,d3};
}
// Triedro de Frenet, curvatura y torsión de r(t).
export function frenetFrame(r,t,h){
  const d=curveDerivatives(r,t,h);if(!d)return null;
  const speed=norm(d.d1);if(speed<1e-10)return {point:d.r,singular:true};
  const c=cross(d.d1,d.d2),cn=norm(c);
  const T=mulS(d.d1,1/speed),kappa=cn/speed**3;
  if(cn<1e-7*speed**3)return {point:d.r,T,kappa:0,tau:0,speed,straight:true,d1:d.d1,d2:d.d2};
  const B=mulS(c,1/cn),N=cross(B,T),tau=dot(c,d.d3)/(cn*cn);
  return {point:d.r,T,N,B,kappa,tau,speed,d1:d.d1,d2:d.d2,d3:d.d3};
}
export function gradient(F,p,h=1e-5){
  const g=[0,0,0];
  for(let i=0;i<3;i++){const a=[...p],b=[...p];a[i]+=h;b[i]-=h;g[i]=(F(a)-F(b))/(2*h);}
  return g;
}
export function partials(f,a,b,h=1e-5){ // derivadas parciales de f(a,b) escalar
  return {fa:(f(a+h,b)-f(a-h,b))/(2*h),fb:(f(a,b+h)-f(a,b-h))/(2*h)};
}
export function partialsVec(r,a,b,h=1e-5){
  const pa=r(a+h,b),ma=r(a-h,b),pb=r(a,b+h),mb=r(a,b-h);
  if(![pa,ma,pb,mb].every(finite3))return null;
  return {ru:mulS(sub(pa,ma),1/(2*h)),rv:mulS(sub(pb,mb),1/(2*h))};
}
// Proyección de un punto sobre F = 0 (método de Newton a lo largo del gradiente).
export function projectToImplicit(F,p,maxIter=40){
  let q=[...p];
  for(let k=0;k<maxIter;k++){
    const v=F(q);if(!Number.isFinite(v))return null;
    if(Math.abs(v)<1e-11)return q;
    const g=gradient(F,q),g2=dot(g,g);if(!(g2>1e-18))return null;
    let step=mulS(g,v/g2);
    const sn=norm(step);if(sn>1)step=mulS(step,1/sn); // pasos acotados
    q=sub(q,step);
  }
  return Math.abs(F(q))<1e-6?q:null;
}

// Punto de F = 0 con las mismas x, y: se resuelve z (Newton en z). Si no hay solución,
// se proyecta a lo largo del gradiente.
export function projectKeepXY(F,p,maxIter=60){
  let z=p[2];
  for(let k=0;k<maxIter;k++){
    const q=[p[0],p[1],z],v=F(q);if(!Number.isFinite(v))break;
    if(Math.abs(v)<1e-12)return q;
    const h=1e-6,dz=(F([p[0],p[1],z+h])-F([p[0],p[1],z-h]))/(2*h);
    if(!(Math.abs(dz)>1e-12))break;
    let step=v/dz;if(Math.abs(step)>1)step=Math.sign(step);
    z-=step;
  }
  const q=[p[0],p[1],z];
  if(Number.isFinite(F(q))&&Math.abs(F(q))<1e-8)return q;
  return projectToImplicit(F,p);
}

// ---------------------------------------------------------------------------
// Superficie implícita F(x,y,z)=0 en la caja [-D,D]^3 mediante tetraedros (marching tetrahedra).
// Devuelve un array plano de vértices (x,y,z) en coordenadas matemáticas, 9 números por triángulo.
const TETS=[[0,1,2,6],[0,1,5,6],[0,3,2,6],[0,3,7,6],[0,4,5,6],[0,4,7,6]];
const CORNERS=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]];
export function implicitMesh(F,box,N){
  const lo=box.min,hi=box.max,n1=N+1;
  const step=[0,1,2].map(i=>(hi[i]-lo[i])/N);
  const vals=new Float64Array(n1*n1*n1);
  for(let i=0;i<n1;i++)for(let j=0;j<n1;j++)for(let k=0;k<n1;k++){
    let v;try{v=F([lo[0]+i*step[0],lo[1]+j*step[1],lo[2]+k*step[2]]);}catch{v=NaN;}
    vals[(i*n1+j)*n1+k]=typeof v==='number'?v:NaN;
  }
  const out=[];
  const P=new Array(8),V=new Array(8);
  const edge=(a,b)=>{const t=V[a]/(V[a]-V[b]);return [P[a][0]+(P[b][0]-P[a][0])*t,P[a][1]+(P[b][1]-P[a][1])*t,P[a][2]+(P[b][2]-P[a][2])*t];};
  const tri=(a,b,c)=>out.push(...a,...b,...c);
  for(let i=0;i<N;i++)for(let j=0;j<N;j++)for(let k=0;k<N;k++){
    let anyIn=false,anyOut=false,bad=false;
    for(let c=0;c<8;c++){
      const [di,dj,dk]=CORNERS[c],v=vals[((i+di)*n1+(j+dj))*n1+(k+dk)];
      V[c]=v;if(!Number.isFinite(v)){bad=true;break;}
      if(v<0)anyIn=true;else anyOut=true;
    }
    if(bad||!anyIn||!anyOut)continue;
    for(let c=0;c<8;c++){const [di,dj,dk]=CORNERS[c];P[c]=[lo[0]+(i+di)*step[0],lo[1]+(j+dj)*step[1],lo[2]+(k+dk)*step[2]];}
    for(const t of TETS){
      const ins=t.filter(c=>V[c]<0),outs=t.filter(c=>V[c]>=0);
      if(ins.length===0||ins.length===4)continue;
      if(ins.length===1||ins.length===3){
        const s=ins.length===1?ins[0]:outs[0],o=ins.length===1?outs:ins;
        tri(edge(s,o[0]),edge(s,o[1]),edge(s,o[2]));
      }else{
        const [a,b]=ins,[c,d]=outs;
        const p1=edge(a,c),p2=edge(a,d),p3=edge(b,d),p4=edge(b,c);
        tri(p1,p2,p3);tri(p1,p3,p4);
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Planos y secciones.
export function planeBasis(n){
  const u=normalize(n,[0,0,1]);
  const a=Math.abs(u[2])<0.9?[0,0,1]:[1,0,0];
  const e1=normalize(cross(a,u)),e2=cross(u,e1);
  return {u,e1,e2};
}
// Plano n·p = d. Polígono de intersección con una caja (convexo, ordenado).
export function planeBoxPolygon(n,d,box){
  const c=[0,1,2].map(i=>[box.min[i],box.max[i]]);
  const corners=[];for(const x of c[0])for(const y of c[1])for(const z of c[2])corners.push([x,y,z]);
  const pts=[];
  for(let a=0;a<8;a++)for(let b=a+1;b<8;b++){
    const pa=corners[a],pb=corners[b];
    const diff=[0,1,2].filter(i=>pa[i]!==pb[i]).length;if(diff!==1)continue; // aristas
    const fa=dot(n,pa)-d,fb=dot(n,pb)-d;
    if(fa===0)pts.push(pa);
    if((fa<0&&fb>0)||(fa>0&&fb<0)){const t=fa/(fa-fb);pts.push(add(pa,mulS(sub(pb,pa),t)));}
  }
  if(pts.length<3)return [];
  const {e1,e2}=planeBasis(n);
  const ctr=mulS(pts.reduce((s,p)=>add(s,p),[0,0,0]),1/pts.length);
  const uniq=[];for(const p of pts)if(!uniq.some(q=>norm(sub(p,q))<1e-9))uniq.push(p);
  uniq.sort((p,q)=>Math.atan2(dot(sub(p,ctr),e2),dot(sub(p,ctr),e1))-Math.atan2(dot(sub(q,ctr),e2),dot(sub(q,ctr),e1)));
  return uniq.length>=3?uniq:[];
}
// Curva de intersección {F=0} ∩ {n·p=d} dentro de la caja: segmentos [[pA,pB],...].
export function sectionSegments(F,n,d,box,N=160){
  const {u,e1,e2}=planeBasis(n),nl=norm(n);
  const ctr=box.min.map((v,i)=>(v+box.max[i])/2);
  const p0=add(ctr,mulS(u,d/nl-dot(u,ctr)));
  const R=norm(sub(box.max,box.min))/2;
  const inside=p=>p.every((v,i)=>v>=box.min[i]-1e-9&&v<=box.max[i]+1e-9);
  const n1=N+1,vals=new Float64Array(n1*n1),pt=(i,j)=>add(p0,add(mulS(e1,-R+2*R*i/N),mulS(e2,-R+2*R*j/N)));
  for(let i=0;i<n1;i++)for(let j=0;j<n1;j++){
    const p=pt(i,j);let v=NaN;
    if(inside(p)){try{v=F(p);}catch{v=NaN;}}
    vals[i*n1+j]=Number.isFinite(v)?v:NaN;
  }
  const segs=[];
  const lerp=(pa,pb,va,vb)=>add(pa,mulS(sub(pb,pa),va/(va-vb)));
  for(let i=0;i<N;i++)for(let j=0;j<N;j++){
    const v00=vals[i*n1+j],v10=vals[(i+1)*n1+j],v11=vals[(i+1)*n1+j+1],v01=vals[i*n1+j+1];
    if(![v00,v10,v11,v01].every(Number.isFinite))continue;
    const s=[v00<0,v10<0,v11<0,v01<0];
    if(s.every(x=>x)||s.every(x=>!x))continue;
    const P00=pt(i,j),P10=pt(i+1,j),P11=pt(i+1,j+1),P01=pt(i,j+1);
    const e=[];
    e[0]=s[0]!==s[1]?lerp(P00,P10,v00,v10):null;
    e[1]=s[1]!==s[2]?lerp(P10,P11,v10,v11):null;
    e[2]=s[3]!==s[2]?lerp(P01,P11,v01,v11):null;
    e[3]=s[0]!==s[3]?lerp(P00,P01,v00,v01):null;
    const live=e.map((p,k)=>p?k:-1).filter(k=>k>=0);
    if(live.length===2)segs.push([e[live[0]],e[live[1]]]);
    else if(live.length===4){
      const center=(v00+v10+v11+v01)/4;
      if((center<0)===s[0]){segs.push([e[0],e[1]]);segs.push([e[2],e[3]]);}
      else{segs.push([e[0],e[3]]);segs.push([e[1],e[2]]);}
    }
  }
  return segs;
}
// Ecuación del plano de corte según su orientación.
export function cutPlane(orient,k,m){
  if(orient==='x')return {n:[1,0,0],d:k,label:'x = '+fmtNum(k)};
  if(orient==='y')return {n:[0,1,0],d:k,label:'y = '+fmtNum(k)};
  if(orient==='zx')return {n:[-m,0,1],d:k,label:'z = '+fmtNum(m)+'·x '+(k<0?'− ':'+ ')+fmtNum(Math.abs(k))};
  if(orient==='zy')return {n:[0,-m,1],d:k,label:'z = '+fmtNum(m)+'·y '+(k<0?'− ':'+ ')+fmtNum(Math.abs(k))};
  return {n:[0,0,1],d:k,label:'z = '+fmtNum(k)};
}
export function fmtNum(v,dec=2){
  if(!Number.isFinite(v))return '—';
  const r=Math.round(v*10**dec)/10**dec;
  return (Object.is(r,-0)?0:r).toLocaleString('es-ES',{maximumFractionDigits:dec,minimumFractionDigits:0}).replace('-','−');
}
export const fmtVec=(v,dec=3)=>'('+v.map(x=>fmtNum(x,dec)).join(', ')+')';

// ---------------------------------------------------------------------------
// Rayo (en coordenadas matemáticas) contra F=0: primer cambio de signo + bisección.
export function rayImplicit(F,origin,dir,tMax,steps=600){
  let prevT=0,prevV=F(origin);
  for(let s=1;s<=steps;s++){
    const t=tMax*s/steps,v=F(add(origin,mulS(dir,t)));
    if(Number.isFinite(v)&&Number.isFinite(prevV)&&(v<0)!==(prevV<0)){
      let a=prevT,b=t,fa=prevV;
      for(let k=0;k<50;k++){const m=(a+b)/2,fm=F(add(origin,mulS(dir,m)));if((fm<0)===(fa<0)){a=m;fa=fm;}else b=m;}
      return add(origin,mulS(dir,(a+b)/2));
    }
    prevT=t;prevV=v;
  }
  return null;
}
// Vértice más próximo a un rayo (escena). points: array plano xyz.
export function nearestToRay(points,origin,dir,maxDist){
  let best=-1,bestScore=Infinity;
  for(let k=0;k<points.length/3;k++){
    const p=[points[3*k],points[3*k+1],points[3*k+2]];
    const w=sub(p,origin),along=dot(w,dir);if(along<=0)continue;
    const dist=norm(sub(w,mulS(dir,along)));
    if(dist>maxDist)continue;
    const score=along+dist*8;
    if(score<bestScore){bestScore=score;best=k;}
  }
  return best;
}

// ---------------------------------------------------------------------------
// Matrices 4×4 (orden de columnas, como WebGL).
export function invertMat4(m){
  const a=Array.from(m),inv=new Array(16);
  inv[0]=a[5]*a[10]*a[15]-a[5]*a[11]*a[14]-a[9]*a[6]*a[15]+a[9]*a[7]*a[14]+a[13]*a[6]*a[11]-a[13]*a[7]*a[10];
  inv[4]=-a[4]*a[10]*a[15]+a[4]*a[11]*a[14]+a[8]*a[6]*a[15]-a[8]*a[7]*a[14]-a[12]*a[6]*a[11]+a[12]*a[7]*a[10];
  inv[8]=a[4]*a[9]*a[15]-a[4]*a[11]*a[13]-a[8]*a[5]*a[15]+a[8]*a[7]*a[13]+a[12]*a[5]*a[11]-a[12]*a[7]*a[9];
  inv[12]=-a[4]*a[9]*a[14]+a[4]*a[10]*a[13]+a[8]*a[5]*a[14]-a[8]*a[6]*a[13]-a[12]*a[5]*a[10]+a[12]*a[6]*a[9];
  inv[1]=-a[1]*a[10]*a[15]+a[1]*a[11]*a[14]+a[9]*a[2]*a[15]-a[9]*a[3]*a[14]-a[13]*a[2]*a[11]+a[13]*a[3]*a[10];
  inv[5]=a[0]*a[10]*a[15]-a[0]*a[11]*a[14]-a[8]*a[2]*a[15]+a[8]*a[3]*a[14]+a[12]*a[2]*a[11]-a[12]*a[3]*a[10];
  inv[9]=-a[0]*a[9]*a[15]+a[0]*a[11]*a[13]+a[8]*a[1]*a[15]-a[8]*a[3]*a[13]-a[12]*a[1]*a[11]+a[12]*a[3]*a[9];
  inv[13]=a[0]*a[9]*a[14]-a[0]*a[10]*a[13]-a[8]*a[1]*a[14]+a[8]*a[2]*a[13]+a[12]*a[1]*a[10]-a[12]*a[2]*a[9];
  inv[2]=a[1]*a[6]*a[15]-a[1]*a[7]*a[14]-a[5]*a[2]*a[15]+a[5]*a[3]*a[14]+a[13]*a[2]*a[7]-a[13]*a[3]*a[6];
  inv[6]=-a[0]*a[6]*a[15]+a[0]*a[7]*a[14]+a[4]*a[2]*a[15]-a[4]*a[3]*a[14]-a[12]*a[2]*a[7]+a[12]*a[3]*a[6];
  inv[10]=a[0]*a[5]*a[15]-a[0]*a[7]*a[13]-a[4]*a[1]*a[15]+a[4]*a[3]*a[13]+a[12]*a[1]*a[7]-a[12]*a[3]*a[5];
  inv[14]=-a[0]*a[5]*a[14]+a[0]*a[6]*a[13]+a[4]*a[1]*a[14]-a[4]*a[2]*a[13]-a[12]*a[1]*a[6]+a[12]*a[2]*a[5];
  inv[3]=-a[1]*a[6]*a[11]+a[1]*a[7]*a[10]+a[5]*a[2]*a[11]-a[5]*a[3]*a[10]-a[9]*a[2]*a[7]+a[9]*a[3]*a[6];
  inv[7]=a[0]*a[6]*a[11]-a[0]*a[7]*a[10]-a[4]*a[2]*a[11]+a[4]*a[3]*a[10]+a[8]*a[2]*a[7]-a[8]*a[3]*a[6];
  inv[11]=-a[0]*a[5]*a[11]+a[0]*a[7]*a[9]+a[4]*a[1]*a[11]-a[4]*a[3]*a[9]-a[8]*a[1]*a[7]+a[8]*a[3]*a[5];
  inv[15]=a[0]*a[5]*a[10]-a[0]*a[6]*a[9]-a[4]*a[1]*a[10]+a[4]*a[2]*a[9]+a[8]*a[1]*a[6]-a[8]*a[2]*a[5];
  const det=a[0]*inv[0]+a[1]*inv[4]+a[2]*inv[8]+a[3]*inv[12];
  if(Math.abs(det)<1e-20)return null;
  return new Float32Array(inv.map(v=>v/det));
}
export function transformPoint(m,p){
  const w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];
  return [0,1,2].map(i=>(m[i]*p[0]+m[4+i]*p[1]+m[8+i]*p[2]+m[12+i])/w);
}
export function transformDir(m,d){return [0,1,2].map(i=>m[i]*d[0]+m[4+i]*d[1]+m[8+i]*d[2]);}

// ---------------------------------------------------------------------------
// Constructor de mallas coloreadas: posición(3) normal(3) color(3) por vértice, sin índices.
export class ColorMesh{
  constructor(){this.data=[];}
  get count(){return this.data.length/9;}
  vertex(p,n,c){this.data.push(p[0],p[1],p[2],n[0],n[1],n[2],c[0],c[1],c[2]);}
  triangle(a,b,c,col,na,nb,nc){
    const n=normalize(cross(sub(b,a),sub(c,a)),[0,1,0]);
    this.vertex(a,na||n,col);this.vertex(b,nb||n,col);this.vertex(c,nc||n,col);
  }
  // Cilindro o prisma entre dos puntos.
  cylinder(a,b,r,col,sides=10,r2=r){
    const axis=sub(b,a),len=norm(axis);if(len<1e-9)return;
    const {e1,e2}=planeBasis(axis);
    for(let s=0;s<sides;s++){
      const t0=2*Math.PI*s/sides,t1=2*Math.PI*(s+1)/sides;
      const d0=add(mulS(e1,Math.cos(t0)),mulS(e2,Math.sin(t0))),d1=add(mulS(e1,Math.cos(t1)),mulS(e2,Math.sin(t1)));
      const p0=add(a,mulS(d0,r)),p1=add(a,mulS(d1,r)),q0=add(b,mulS(d0,r2)),q1=add(b,mulS(d1,r2));
      this.triangle(p0,p1,q1,col,d0,d1,d1);this.triangle(p0,q1,q0,col,d0,d1,d0);
    }
  }
  arrow(origin,vec,r,col){
    const len=norm(vec);if(len<1e-9)return;
    const head=Math.min(len*0.32,r*5.5),u=mulS(vec,1/len);
    const neck=add(origin,mulS(u,len-head));
    this.cylinder(origin,neck,r,col,10);
    this.cylinder(neck,add(origin,vec),r*2.6,col,14,0.0001);
    this.disc(neck,u,r*2.6,col);
  }
  disc(c,n,r,col,sides=14){
    const {e1,e2}=planeBasis(n);
    for(let s=0;s<sides;s++){
      const t0=2*Math.PI*s/sides,t1=2*Math.PI*(s+1)/sides;
      this.triangle(c,add(c,add(mulS(e1,r*Math.cos(t0)),mulS(e2,r*Math.sin(t0)))),add(c,add(mulS(e1,r*Math.cos(t1)),mulS(e2,r*Math.sin(t1)))),col);
    }
  }
  sphere(c,r,col,lat=8,lon=14){
    const P=(i,j)=>{const th=Math.PI*i/lat,ph=2*Math.PI*j/lon;return [Math.sin(th)*Math.cos(ph),Math.cos(th),Math.sin(th)*Math.sin(ph)];};
    for(let i=0;i<lat;i++)for(let j=0;j<lon;j++){
      const a=P(i,j),b=P(i+1,j),cc=P(i+1,j+1),d=P(i,j+1);
      const pa=add(c,mulS(a,r)),pb=add(c,mulS(b,r)),pc=add(c,mulS(cc,r)),pd=add(c,mulS(d,r));
      this.triangle(pa,pb,pc,col,a,b,cc);this.triangle(pa,pc,pd,col,a,cc,d);
    }
  }
  polygon(pts,col){ // abanico, polígono convexo
    for(let k=1;k+1<pts.length;k++)this.triangle(pts[0],pts[k],pts[k+1],col);
  }
  // Tubo suave a lo largo de una poligonal (transporte paralelo del marco).
  tube(points,r,col,sides=10){
    const pts=points.filter(Boolean);if(pts.length<2)return;
    let prevT=normalize(sub(pts[1],pts[0]),[1,0,0]);
    let {e1}=planeBasis(prevT);
    const rings=[];
    for(let k=0;k<pts.length;k++){
      const T=normalize(k===0?sub(pts[1],pts[0]):k===pts.length-1?sub(pts[k],pts[k-1]):sub(pts[k+1],pts[k-1]),prevT);
      const b=cross(prevT,T);
      if(norm(b)>1e-9){ // rotación mínima
        const ax=normalize(b),ang=Math.acos(Math.max(-1,Math.min(1,dot(prevT,T))));
        e1=add(add(mulS(e1,Math.cos(ang)),mulS(cross(ax,e1),Math.sin(ang))),mulS(ax,dot(ax,e1)*(1-Math.cos(ang))));
      }
      e1=normalize(sub(e1,mulS(T,dot(e1,T))),planeBasis(T).e1);
      const e2=cross(T,e1);prevT=T;
      const ring=[];for(let s=0;s<=sides;s++){const t=2*Math.PI*s/sides;ring.push(add(mulS(e1,Math.cos(t)),mulS(e2,Math.sin(t))));}
      rings.push({c:pts[k],ring});
    }
    for(let k=0;k+1<rings.length;k++){
      const A=rings[k],B=rings[k+1];
      if(norm(sub(A.c,B.c))>r*60)continue; // saltos (puntos no definidos)
      for(let s=0;s<sides;s++){
        const a0=add(A.c,mulS(A.ring[s],r)),a1=add(A.c,mulS(A.ring[s+1],r)),b0=add(B.c,mulS(B.ring[s],r)),b1=add(B.c,mulS(B.ring[s+1],r));
        this.triangle(a0,a1,b1,col,A.ring[s],A.ring[s+1],B.ring[s+1]);
        this.triangle(a0,b1,b0,col,A.ring[s],B.ring[s+1],B.ring[s]);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Curvas en el espacio dadas como intersección de dos superficies F = 0, G = 0.
// Proyección de un punto sobre {F = 0} ∩ {G = 0} (Gauss-Newton con dos restricciones).
export function projectToTwo(F,G,p,maxIter=40){
  let q=[...p];
  for(let k=0;k<maxIter;k++){
    const f=F(q),g=G(q);if(!Number.isFinite(f)||!Number.isFinite(g))return null;
    if(Math.abs(f)<1e-11&&Math.abs(g)<1e-11)return q;
    const a=gradient(F,q),b=gradient(G,q);
    const aa=dot(a,a),ab=dot(a,b),bb=dot(b,b),det=aa*bb-ab*ab;
    if(!(det>1e-14))return null; // superficies tangentes: no hay solución única
    const l1=(bb*f-ab*g)/det,l2=(aa*g-ab*f)/det; // (J Jᵀ)⁻¹ [f; g]
    let step=add(mulS(a,l1),mulS(b,l2));const sn=norm(step);if(sn>1)step=mulS(step,1/sn);
    q=sub(q,step);
  }
  return Math.abs(F(q))<1e-6&&Math.abs(G(q))<1e-6?q:null;
}
// Segmentos de la curva intersección: contorno de G sobre la malla de F (9 números por triángulo).
export function intersectionSegments(F,G,meshF){
  const segs=[],gv=new Float64Array(meshF.length/3);
  for(let k=0;k<gv.length;k++){let v;try{v=G([meshF[3*k],meshF[3*k+1],meshF[3*k+2]]);}catch{v=NaN;}gv[k]=v;}
  const P=k=>[meshF[3*k],meshF[3*k+1],meshF[3*k+2]];
  const cut=(i,j)=>{const t=gv[i]/(gv[i]-gv[j]);const a=P(i),b=P(j);return add(a,mulS(sub(b,a),t));};
  for(let t=0;t<gv.length;t+=3){
    const ids=[t,t+1,t+2];if(!ids.every(i=>Number.isFinite(gv[i])))continue;
    const pts=[];
    for(const [i,j] of [[0,1],[1,2],[2,0]]){const a=ids[i],b=ids[j];if((gv[a]<0)!==(gv[b]<0))pts.push(cut(a,b));}
    if(pts.length===2)segs.push(pts);
  }
  // Refinamiento: cada extremo se lleva exactamente a F = 0 y G = 0.
  for(const s of segs)for(let e=0;e<2;e++){const q=projectToTwo(F,G,s[e],10);if(q&&norm(sub(q,s[e]))<0.2)s[e]=q;}
  return segs;
}
