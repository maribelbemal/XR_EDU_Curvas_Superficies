// Prueba de la «AR con hoja»: se genera una foto sintética de la hoja con una pose conocida,
// se detectan los marcadores y se comprueba que la pose calculada coincide.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as Hj from '../docs/hoja.mjs';

// Los archivos de js-aruco2 son scripts clásicos (en el navegador se cargan con <script>).
const lib={};
for(const f of ['cv.js','aruco.js'])new Function(readFileSync(new URL('../docs/vendor/aruco/'+f,import.meta.url),'utf8')).call(lib);
const {AR}=lib;
const dic=new AR.Dictionary(Hj.SHEET.dictionary);

function sheetVal(x,y){
  if(Math.abs(x)>0.1485||Math.abs(y)>0.105)return 90;
  for(const id of [0,1,2,3]){
    const [cx,cy]=Hj.SHEET.centers[id],a=Hj.SHEET.side,m=a/8;
    const u=(x-(cx-a/2))/m,v=((cy+a/2)-y)/m;
    if(u>=0&&u<8&&v>=0&&v<8){
      const i=Math.floor(v),j=Math.floor(u);
      if(i===0||j===0||i===7||j===7)return 0;
      return dic.codeList[id][(i-1)*6+(j-1)]==='1'?255:0;
    }
  }
  if(Math.abs(y)<0.0008&&Math.abs(x)<0.07)return 30;
  if(Math.abs(x)<0.0008&&Math.abs(y)<0.05)return 30;
  return 245;
}
const m3=(a,b)=>{const c=new Array(9).fill(0);for(let i=0;i<3;i++)for(let j=0;j<3;j++)for(let k=0;k<3;k++)c[i*3+j]+=a[i*3+k]*b[k*3+j];return c;};
const rotX=a=>{const c=Math.cos(a),s=Math.sin(a);return [1,0,0,0,c,-s,0,s,c];};
const rotZ=a=>{const c=Math.cos(a),s=Math.sin(a);return [c,-s,0,s,c,0,0,0,1];};

function render(W,H,f,R,t,hide=[]){
  const data=new Uint8ClampedArray(W*H*4),cx=W/2,cy=H/2;
  const RT=[R[0],R[3],R[6],R[1],R[4],R[7],R[2],R[5],R[8]];
  const C=[0,1,2].map(i=>-(RT[i*3]*t[0]+RT[i*3+1]*t[1]+RT[i*3+2]*t[2]));
  let seed=7;const rnd=()=>((seed=(seed*16807)%2147483647)/2147483647);
  for(let v=0;v<H;v++)for(let u=0;u<W;u++){
    let acc=0;
    for(const [du,dv] of [[.25,.25],[.75,.25],[.25,.75],[.75,.75]]){
      const k=[(u+du-cx)/f,(v+dv-cy)/f,1];
      const d=[0,1,2].map(i=>RT[i*3]*k[0]+RT[i*3+1]*k[1]+RT[i*3+2]*k[2]);
      const s=-C[2]/d[2],x=C[0]+s*d[0],y=C[1]+s*d[1];
      let val=s>0?sheetVal(x,y):60;
      for(const id of hide){const [hx,hy]=Hj.SHEET.centers[id];if(Math.abs(x-hx)<0.03&&Math.abs(y-hy)<0.03)val=150;}
      acc+=val;
    }
    const p=(v*W+u)*4;data[p]=data[p+1]=data[p+2]=acc/4+(rnd()-.5)*8;data[p+3]=255;
  }
  return {width:W,height:H,data};
}

const det=new AR.Detector({dictionaryName:Hj.SHEET.dictionary,maxHammingDistance:5});
const W=640,H=480,f=0.85*W;
const cases=[
  {yaw:0,tilt:.6,d:.35},{yaw:.5,tilt:.9,d:.45},{yaw:-.8,tilt:1,d:.5},{yaw:2.5,tilt:.4,d:.6},
  {yaw:.2,tilt:1.1,d:.4},{yaw:1.2,tilt:.8,d:.45,hide:[0,2]}
];

for(const c of cases){
  test(`pose de la hoja (giro ${c.yaw}, inclinación ${c.tilt}${c.hide?', marcadores tapados '+c.hide:''})`,()=>{
    const R=m3(rotX(Math.PI-c.tilt),rotZ(c.yaw)),t=[0.01,-0.005,c.d];
    const img=render(W,H,f,R,t,c.hide);
    const corr=Hj.correspondences(det.detect(img));
    assert.equal(corr.ids.length,4-(c.hide?.length||0));
    const Hm=Hj.homography(corr.obj,corr.img);
    assert.ok(Hj.reprojectionError(Hm,corr.obj,corr.img)<1.5);
    const p=Hj.refinePose(Hj.poseFromHomography(Hm,f,W/2,H/2),corr.obj,corr.img,f,W/2,H/2);
    const rerr=Math.max(...p.R.map((v,i)=>Math.abs(v-R[i])));
    const terr=Math.hypot(...p.t.map((v,i)=>v-t[i]));
    assert.ok(rerr<0.03,'rotación '+rerr);
    assert.ok(terr<0.01,'traslación '+terr);
  });
}

test('la matriz final lleva el origen de la escena al centro de la hoja en la imagen',()=>{
  const R=m3(rotX(Math.PI-.7),rotZ(.3)),t=[0,0,.4];
  const P=Hj.cameraProjection(f,W,H,W,H),V=Hj.viewFromPose({R,t}),M=Hj.sheetModelMatrix(.06);
  const mvp=Hj.mul4(P,Hj.mul4(V,M));
  const clip=[0,1,2,3].map(i=>mvp[12+i]);const ndc=[clip[0]/clip[3],clip[1]/clip[3]];
  // centro de la hoja en la imagen: proyección de t
  const u=f*t[0]/t[2]+W/2,v=f*t[1]/t[2]+H/2;
  assert.ok(Math.abs((ndc[0]+1)/2*W-u)<1e-3);
  assert.ok(Math.abs((1-ndc[1])/2*H-v)<1e-3);
  // un punto de la escena con z matemática > 0 queda por encima del papel (más cerca de la cámara)
  const up=[0,1,2,3].map(i=>mvp[4+i]+mvp[12+i]);assert.ok(up[3]<clip[3]);
});

test('la focal se recupera cuando la hoja se ve inclinada',()=>{
  const R=m3(rotX(Math.PI-1),rotZ(.6)),t=[0.02,0,.45];
  const corr=Hj.correspondences(det.detect(render(W,H,f,R,t)));
  const fe=Hj.focalFromHomography(Hj.homography(corr.obj,corr.img),W/2,H/2);
  assert.ok(fe&&Math.abs(fe/f-1)<0.08,'focal '+fe/f);
});
