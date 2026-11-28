import test from 'node:test';
import assert from 'node:assert/strict';
import {frenetFrame,implicitMesh,sectionSegments,projectToImplicit,gradient,toScene,fromScene,normalToScene,
  cross,dot,norm,planeBoxPolygon,cutPlane,rayImplicit,invertMat4,transformPoint,partialsVec,ColorMesh} from '../docs/geometry.mjs';

const close=(a,b,eps=1e-4)=>assert.ok(Math.abs(a-b)<eps,`${a} ≠ ${b}`);

test('hélice circular: curvatura a/(a²+b²) y torsión b/(a²+b²)',()=>{
  for(const [a,b] of [[2,0.5],[1,1],[3,-0.4]]){
    const r=t=>[a*Math.cos(t),a*Math.sin(t),b*t];
    for(const t of [0,1.3,5]){
      const f=frenetFrame(r,t);
      close(f.kappa,a/(a*a+b*b));close(f.tau,b/(a*a+b*b));
      // N apunta hacia el eje de la hélice: N = (−cos t, −sin t, 0)
      close(f.N[0],-Math.cos(t));close(f.N[1],-Math.sin(t));close(f.N[2],0);
      // Triedro ortonormal y dextrógiro
      close(dot(f.T,f.N),0);close(dot(f.T,f.B),0);close(norm(f.B),1);
      const TxN=cross(f.T,f.N);for(let i=0;i<3;i++)close(TxN[i],f.B[i]);
    }
  }
});
test('curva plana: torsión nula; recta: curvatura nula',()=>{
  const c=frenetFrame(t=>[2*Math.cos(t),2*Math.sin(t),0],0.7);
  close(c.kappa,0.5);close(c.tau,0);close(Math.abs(c.B[2]),1);
  const l=frenetFrame(t=>[t,2*t,3],1);assert.equal(l.straight,true);close(l.kappa,0);
});
test('la orientación de la escena conserva x × y = z',()=>{
  const view={S:[1,1,1]};
  const ex=toScene([1,0,0],view),ey=toScene([0,1,0],view),ez=toScene([0,0,1],view);
  const c=cross(ex,ey);for(let i=0;i<3;i++)close(c[i],ez[i]);
  const p=[0.3,-1.2,2.5],q=fromScene(toScene(p,{S:[2,3,4]}),{S:[2,3,4]});
  for(let i=0;i<3;i++)close(p[i],q[i],1e-12);
});
test('la normal sigue siendo perpendicular tras escalar de forma no uniforme',()=>{
  const view={S:[1,1,3]};
  const n=[1,1,1],t1=[1,-1,0],t2=[1,0,-1];
  const ns=normalToScene(n,view);
  close(dot(ns,toScene(t1,view)),0,1e-12);close(dot(ns,toScene(t2,view)),0,1e-12);
});
test('esfera implícita: los vértices están sobre la superficie',()=>{
  const F=p=>p[0]**2+p[1]**2+p[2]**2-4;
  const pts=implicitMesh(F,{min:[-3,-3,-3],max:[3,3,3]},24);
  assert.ok(pts.length>9*500);
  for(let k=0;k<pts.length;k+=3)close(Math.hypot(pts[k],pts[k+1],pts[k+2]),2,0.05);
});
test('sección de la esfera x²+y²+z²=4 por z=1: circunferencia de radio √3 a altura 1',()=>{
  const F=p=>p[0]**2+p[1]**2+p[2]**2-4;
  const {n,d}=cutPlane('z',1,0);
  const segs=sectionSegments(F,n,d,{min:[-3,-3,-3],max:[3,3,3]},120);
  assert.ok(segs.length>50);
  for(const s of segs)for(const p of s){close(p[2],1,1e-9);close(Math.hypot(p[0],p[1]),Math.sqrt(3),0.01);}
});
test('sección del cono por un plano paralelo a una generatriz es una parábola',()=>{
  // x²+y²=z² cortado por z = x + 1  →  y² = 2x + 1
  const F=p=>p[0]**2+p[1]**2-p[2]**2;
  const {n,d}=cutPlane('zx',1,1);
  const segs=sectionSegments(F,n,d,{min:[-2.5,-2.5,-2.5],max:[2.5,2.5,2.5]},140);
  assert.ok(segs.length>30);
  for(const s of segs)for(const [x,y,z] of s){close(z,x+1,1e-9);close(y*y,2*x+1,0.02);}
});
test('polígono del plano dentro de la caja',()=>{
  const poly=planeBoxPolygon([0,0,1],0.5,{min:[-1,-1,-1],max:[1,1,1]});
  assert.equal(poly.length,4);for(const p of poly)close(p[2],0.5);
  assert.equal(planeBoxPolygon([0,0,1],3,{min:[-1,-1,-1],max:[1,1,1]}).length,0);
});
test('proyección sobre el elipsoide y vector gradiente',()=>{
  const F=p=>p[0]**2/9+p[1]**2/4+p[2]**2-1;
  const p=projectToImplicit(F,[1,1,1]);close(F(p),0,1e-9);
  const g=gradient(F,[3,0,0]);close(g[0],2/3);close(g[1],0);close(g[2],0);
});
test('rayo contra superficie implícita',()=>{
  const F=p=>p[0]**2+p[1]**2+p[2]**2-1;
  const hit=rayImplicit(F,[0,0,5],[0,0,-1],10);close(hit[2],1,1e-6);
});
test('vectores r_u, r_v de la esfera paramétrica',()=>{
  const r=(u,v)=>[Math.sin(u)*Math.cos(v),Math.sin(u)*Math.sin(v),Math.cos(u)];
  const {ru,rv}=partialsVec(r,Math.PI/2,0);
  close(ru[2],-1);close(rv[1],1);
  const N=cross(ru,rv);close(N[0],1); // normal exterior
});
test('inversa de matriz 4×4',()=>{
  const m=new Float32Array([2,0,0,0,0,3,0,0,0,0,4,0,1,2,3,1]);
  const q=transformPoint(invertMat4(m),transformPoint(m,[0.5,-1,2]));
  close(q[0],0.5,1e-5);close(q[1],-1,1e-5);close(q[2],2,1e-5);
});
test('las flechas y tubos generan triángulos válidos',()=>{
  const m=new ColorMesh();m.arrow([0,0,0],[0,1,0],0.02,[1,0,0]);m.tube([[0,0,0],[1,0,0],[1,1,0]],0.01,[1,1,1]);
  assert.ok(m.count>0&&m.count%3===0);assert.ok(m.data.every(Number.isFinite));
});
test('curva implícita: la elipse x²/9 + y²/4 = 1 y su recta tangente en (3/√2, √2)',()=>{
  const F=p=>p[0]**2/9+p[1]**2/4-1;
  const segs=sectionSegments(F,[0,0,1],0,{min:[-3.5,-3.5,-1],max:[3.5,3.5,1]},200);
  assert.ok(segs.length>100);
  for(const s of segs)for(const p of s)close(F(p),0,0.01);
  const P=projectToImplicit(F,[2.1,1.4,0]);close(F(P),0,1e-9);close(P[2],0,1e-12);
  const g=gradient(F,[3/Math.SQRT2,Math.SQRT2,0]);close(g[0],2*(3/Math.SQRT2)/9);close(g[1],Math.SQRT2/2);close(g[2],0);
});
import {projectToTwo,intersectionSegments} from '../docs/geometry.mjs';
test('curva de Viviani como intersección de esfera y cilindro',()=>{
  const F=p=>p[0]**2+p[1]**2+p[2]**2-4,G=p=>(p[0]-1)**2+p[1]**2-1;
  const mesh=implicitMesh(F,{min:[-2.3,-2.3,-2.3],max:[2.3,2.3,2.3]},40);
  const segs=intersectionSegments(F,G,mesh);
  assert.ok(segs.length>80);
  for(const s of segs)for(const p of s){close(F(p),0,1e-2);close(G(p),0,1e-2);}
  const q=projectToTwo(F,G,[1.2,0.9,1.4]);close(F(q),0,1e-9);close(G(q),0,1e-9);
  // vector tangente ∇F × ∇G perpendicular a ambos gradientes
  const t=cross(gradient(F,q),gradient(G,q));close(dot(t,gradient(F,q)),0,1e-6);close(dot(t,gradient(G,q)),0,1e-6);
});
test('superficies tangentes: no hay proyección única',()=>{
  const F=p=>p[0]**2+p[1]**2-p[2]**2-1,G=p=>p[0]-1; // se cortan en dos rectas que pasan por (1,0,0)
  const q=projectToTwo(F,G,[1.05,0.5,0.4]);close(F(q),0,1e-9);close(G(q),0,1e-9);
  assert.ok(G.length===1);
});
