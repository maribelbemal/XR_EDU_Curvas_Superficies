// Derivación simbólica sobre el árbol que produce parser.mjs (sin eval).
// Nodos: {type:'num',v,name?} · {type:'var',name} · {type:'neg',a} · {type:'op',op,left,right} · {type:'call',name,args}
// d(n, v) deriva respecto de v; simplify(n) hace simplificaciones sencillas; show(n) escribe la expresión
// con la notación de clase (sen, cos, tg, ln, √, ², ·, coma decimal).

const CANON={sen:'sin',tg:'tan',senh:'sinh',tgh:'tanh',arcsen:'asin',arctg:'atan',ln:'log'};
const SHOW_NAME={sin:'sen',cos:'cos',tan:'tg',asin:'arcsen',acos:'arccos',atan:'arctg',sinh:'senh',cosh:'cosh',tanh:'tgh',log:'ln',log10:'log₁₀',exp:'exp',sign:'signo'};
const TRIG=new Set(['sin','cos','tan','sinh','cosh','tanh']);
const MATH={sin:Math.sin,cos:Math.cos,tan:Math.tan,asin:Math.asin,acos:Math.acos,atan:Math.atan,atan2:Math.atan2,sinh:Math.sinh,cosh:Math.cosh,tanh:Math.tanh,
  sqrt:Math.sqrt,abs:Math.abs,exp:Math.exp,log:Math.log,log10:Math.log10,floor:Math.floor,ceil:Math.ceil,round:Math.round,sign:Math.sign,min:Math.min,max:Math.max,pow:Math.pow,hypot:Math.hypot};

export class Unsupported extends Error {}

const N=v=>({type:'num',v});
const isNum=n=>n.type==='num'&&!n.name;
const neg=a=>({type:'neg',a});
const op=(o,l,r)=>({type:'op',op:o,left:l,right:r});
const add=(a,b)=>op('+',a,b),sub=(a,b)=>op('-',a,b),mul=(a,b)=>op('*',a,b),div=(a,b)=>op('/',a,b),pw=(a,b)=>op('^',a,b);
const call=(name,...args)=>({type:'call',name,args});
const cname=n=>CANON[n]||n;

export function canon(n){
  switch(n.type){
    case 'neg':return neg(canon(n.a));
    case 'op':return op(n.op,canon(n.left),canon(n.right));
    case 'call':{const name=cname(n.name),args=n.args.map(canon);return name==='pow'?pw(args[0],args[1]):call(name,...args);}
    default:return n;
  }
}
export function depends(n,v){
  switch(n.type){case 'var':return n.name===v;case 'num':return false;case 'neg':return depends(n.a,v);
    case 'op':return depends(n.left,v)||depends(n.right,v);case 'call':return n.args.some(a=>depends(a,v));}
  return false;
}
function D(n,v){
  if(!depends(n,v))return N(0);
  switch(n.type){
    case 'var':return N(1);
    case 'neg':return neg(D(n.a,v));
    case 'op':{
      const a=n.left,b=n.right;
      if(n.op==='+')return add(D(a,v),D(b,v));
      if(n.op==='-')return sub(D(a,v),D(b,v));
      if(n.op==='*')return add(mul(D(a,v),b),mul(a,D(b,v)));
      if(n.op==='/'){if(!depends(b,v))return div(D(a,v),b);return div(sub(mul(D(a,v),b),mul(a,D(b,v))),pw(b,N(2)));}
      if(n.op==='^'){
        if(!depends(b,v))return mul(mul(b,pw(a,sub(b,N(1)))),D(a,v));
        if(!depends(a,v))return mul(mul(n,call('log',a)),D(b,v));
        return mul(n,add(mul(D(b,v),call('log',a)),div(mul(b,D(a,v)),a)));
      }
      break;
    }
    case 'call':{
      const u=n.args[0],du=()=>D(u,v);
      switch(n.name){
        case 'sin':return mul(call('cos',u),du());
        case 'cos':return neg(mul(call('sin',u),du()));
        case 'tan':return div(du(),pw(call('cos',u),N(2)));
        case 'asin':return div(du(),call('sqrt',sub(N(1),pw(u,N(2)))));
        case 'acos':return neg(div(du(),call('sqrt',sub(N(1),pw(u,N(2))))));
        case 'atan':return div(du(),add(N(1),pw(u,N(2))));
        case 'sinh':return mul(call('cosh',u),du());
        case 'cosh':return mul(call('sinh',u),du());
        case 'tanh':return div(du(),pw(call('cosh',u),N(2)));
        case 'sqrt':return div(du(),mul(N(2),call('sqrt',u)));
        case 'exp':return mul(call('exp',u),du());
        case 'log':return div(du(),u);
        case 'log10':return div(du(),mul(u,call('log',N(10))));
        case 'abs':return mul(call('sign',u),du());
        case 'atan2':{const y=n.args[0],x=n.args[1];return div(sub(mul(x,D(y,v)),mul(y,D(x,v))),add(pw(x,N(2)),pw(y,N(2))));}
      }
      throw new Unsupported('La función '+n.name+' no se puede derivar simbólicamente.');
    }
  }
  throw new Unsupported('Expresión no derivable.');
}

// ---------------------------------------------------------------- simplificación
const shortDecimal=a=>Math.abs(a*100-Math.round(a*100))<1e-9;
const near=(a,b)=>Math.abs(a-b)<1e-12*Math.max(1,Math.abs(a),Math.abs(b));
const key=n=>show(n);
// Producto: coeficiente numérico + lista de factores {base, exp(número)}; los exponentes no numéricos quedan dentro de base.
function addFactor(out,base,e){const k=key(base),f=out.f.find(q=>q.k===k);if(f)f.e+=e;else out.f.push({k,base,e});}
function factors(n,out,sign=1){
  const intE=Number.isInteger(sign);
  if(isNum(n)){out.c*=Math.pow(n.v,sign);return;}
  if(n.type==='neg'&&intE){if(sign%2)out.c*=-1;factors(n.a,out,sign);return;}
  if(n.type==='op'&&n.op==='*'){factors(n.left,out,sign);factors(n.right,out,sign);return;}
  if(n.type==='op'&&n.op==='/'){factors(n.left,out,sign);factors(n.right,out,-sign);return;}
  if(n.type==='op'&&n.op==='^'&&isNum(n.right)){
    const b=n.left;
    if(Number.isInteger(n.right.v)&&(b.type==='neg'||b.type==='op'&&(b.op==='*'||b.op==='/'))){factors(b,out,sign*n.right.v);return;}
    addFactor(out,b,sign*n.right.v);return;
  }
  addFactor(out,n,sign);
}
// Si un factor suma del numerador es múltiplo de otro del denominador, se simplifican: (−2 − 2t)/(1 + t)⁴ = −2/(1 + t)³
function sumTerms(n){const o={k:0,ki:-1,t:[]};terms(n,o);return o;}
function sumRatio(a,b){
  const A=sumTerms(a),B=sumTerms(b);let r=null;
  const chk=(x,y)=>{if(near(y,0))return near(x,0);const q=x/y;if(r===null)r=q;return near(q,r);};
  if(!chk(A.k,B.k))return null;
  if(A.t.length!==B.t.length)return null;
  for(const t of A.t){const u=B.t.find(q=>q.k===t.k);if(!u||!chk(t.c,u.c))return null;}
  return r;
}
function cancelSums(fs){
  let c=1;
  for(const f of fs){
    if(!(f.e>0&&isSumLike(f.base)))continue;
    for(const g of fs){
      if(g===f||!(g.e<0&&isSumLike(g.base)))continue;
      const r=sumRatio(f.base,g.base);
      if(r!==null&&!near(r,0)){const m=Math.min(f.e,-g.e);if(!Number.isInteger(m))continue;c*=Math.pow(r,m);f.e-=m;g.e+=m;}
    }
  }
  return c;
}
// (√u)^e con |e| ≥ 2: se pasa u^⌊e/2⌋ fuera de la raíz
function fixRoots(out){
  for(const f of [...out.f]){
    if(f.base.type==='call'&&f.base.name==='sqrt'&&Number.isInteger(f.e)&&Math.abs(f.e)>=2){
      const k=Math.trunc(f.e/2);f.e-=2*k;addFactor(out,f.base.args[0],k);
    }
  }
}
function powNode(b,e){return e===1?b:pw(b,N(e));}
function buildProduct(c,fs){
  if(c===0)return N(0);
  {const o={f:fs};fixRoots(o);fs=o.f;c*=cancelSums(fs);}
  const rank=f=>f.base.type==='var'?0:1;
  // orden canónico: variables (alfabético) y después el resto por su escritura, para que u·v y v·u se reconozcan iguales
  const ks=f=>f.k||key(f.base);
  fs=[...fs].sort((a,b)=>rank(a)-rank(b)||(rank(a)===0?a.base.name.localeCompare(b.base.name):(ks(a)<ks(b)?-1:ks(a)>ks(b)?1:0)));
  const num=fs.filter(f=>f.e>0&&!near(f.e,0)).map(f=>powNode(f.base,f.e)),den=fs.filter(f=>f.e<0&&!near(f.e,0)).map(f=>powNode(f.base,-f.e));
  const neg_=c<0;let a=Math.abs(c);
  // Coeficiente racional: el denominador pasa abajo si ya hay cociente o si no es un decimal corto (2/9, 1/3…)
  const fq=asFraction(a,60);
  if(fq&&fq[1]>1){a=fq[0];den.unshift(N(fq[1]));}
  let top=num.length?num.reduce(mul):null;
  if(!near(a,1)||!top){top=top?mul(N(a),top):N(a);}
  let res=den.length?div(top,den.reduce(mul)):top;
  if(near(a,1)&&!num.length&&den.length)res=div(N(1),den.reduce(mul));
  return neg_?neg(res):res;
}
// Suma: lista de términos {c, rest(nodo sin coeficiente)}
function pushTerm(out,c,fl){
  fl=fl.filter(f=>!near(f.e,0));
  if(!fl.length){if(out.ki<0)out.ki=out.t.length;out.k+=c;return;}
  const rest=buildProduct(1,fl.map(f=>({...f}))),k=key(rest),t=out.t.find(q=>q.k===k);
  if(t)t.c+=c;else out.t.push({k,rest,c,f:fl.map(f=>({...f}))});
}
function mergeFactors(a,b){const o={f:a.map(f=>({...f}))};for(const f of b)addFactor(o,f.base,f.e);return o.f;}
function terms(n,out,sign=1){
  if(n.type==='op'&&n.op==='+'){terms(n.left,out,sign);terms(n.right,out,sign);return;}
  if(n.type==='op'&&n.op==='-'){terms(n.left,out,sign);terms(n.right,out,-sign);return;}
  if(n.type==='neg'){terms(n.a,out,-sign);return;}
  if(isNum(n)){if(out.ki<0)out.ki=out.t.length;out.k+=sign*n.v;return;}
  const p={c:1,f:[]};factors(n,p);
  // c·u·(a + b): se reparte si hay un único factor suma y no hay denominadores
  if(out.dist&&p.f.every(f=>f.e>0)){
    const sums=p.f.filter(f=>Number.isInteger(f.e)&&f.e>=1&&f.e<=3&&isSumLike(f.base));
    if(sums.length===1){
      const sf=sums[0],others=p.f.filter(f=>f!==sf),inner={k:0,ki:-1,t:[],dist:true};terms(sf.base,inner,1);
      // términos de la suma (con la constante en su sitio), elevados a e
      let list=inner.t.map(it=>({c:it.c,f:it.f}));
      if(!near(inner.k,0))list.splice(Math.max(0,inner.ki),0,{c:inner.k,f:[]});
      let acc=list;
      for(let r=1;r<sf.e;r++){const nx=[];for(const x of acc)for(const y of list)nx.push({c:x.c*y.c,f:mergeFactors(x.f,y.f)});acc=nx;}
      for(const it of acc)pushTerm(out,sign*p.c*it.c,mergeFactors(others,it.f));
      return;
    }
  }
  pushTerm(out,sign*p.c,p.f);
}
// sen²(w) + cos²(w) = 1 (con el mismo coeficiente y los mismos demás factores)
function pythagoras(out){
  // c·sen^p(w)·R + c·cos^q(w)·R' con sen^(p−2)·R = cos^(q−2)·R'  →  c·sen^(p−2)·R   (p, q ≥ 2)
  const trig=(f,name)=>f.base.type==='call'&&f.base.name===name&&Number.isInteger(f.e)&&f.e>=2;
  const reduce=(fl,g)=>fl.map(f=>f===g?{...f,e:f.e-2}:{...f}).filter(f=>!near(f.e,0));
  const kOf=fl=>key(buildProduct(1,fl.map(f=>({...f}))));
  let changed=true;
  while(changed){
    changed=false;
    outer: for(const a of out.t){
      if(near(a.c,0))continue;
      for(const sa of a.f.filter(f=>trig(f,'sin'))){
        const arg=key(sa.base.args[0]),ra=reduce(a.f,sa),kA=kOf(ra);
        for(const b of out.t){
          if(b===a||near(b.c,0)||!near(b.c,a.c))continue;
          const cb=b.f.find(f=>trig(f,'cos')&&key(f.base.args[0])===arg);
          if(!cb)continue;
          if(kOf(reduce(b.f,cb))!==kA)continue;
          const c=a.c;a.c=0;b.c=0;pushTerm(out,c,ra);changed=true;break outer;
        }
      }
    }
  }
}
function buildSum(out){
  pythagoras(out);
  const ts=out.t.map(t=>({c:t.c,rest:t.rest}));
  if(!near(out.k,0))ts.splice(Math.max(0,out.ki),0,{c:out.k,rest:null});
  for(let i=ts.length-1;i>=0;i--)if(near(ts[i].c,0))ts.splice(i,1);
  if(!ts.length)return N(0);
  const term=t=>t.rest?(near(Math.abs(t.c),1)?t.rest:simplifyProd(mul(N(Math.abs(t.c)),t.rest))):N(Math.abs(t.c));
  let r=ts[0].c<0?neg(term(ts[0])):term(ts[0]);
  for(const t of ts.slice(1))r=t.c<0?sub(r,term(t)):add(r,term(t));
  return r;
}
function simplifyProd(n){const p={c:1,f:[]};factors(n,p);return buildProduct(p.c,p.f);}
// √(c·A²·B) = √c·|A|·√B  (saca los factores con exponente par y los cuadrados perfectos)
function sqrtExtract(arg){
  if(isSumLike(arg))return null;
  if(isNum(arg)&&arg.v>0){
    // √(p/q) = o·√m / q
    const g=asFraction(arg.v,400);if(!g)return null;
    let m=g[0]*g[1],o=1;for(let k=2;k*k<=m;k++)while(m%(k*k)===0){m/=k*k;o*=k;}
    const q=g[1],h=gcd(o,q),oo=o/h,qq=q/h;
    let node=m===1?N(oo):(oo===1?call('sqrt',N(m)):mul(N(oo),call('sqrt',N(m))));
    if(qq!==1)node=div(node,N(qq));
    return m===1&&qq===1?N(oo):node;
  }
  const p={c:1,f:[]};factors(arg,p);
  if(p.c<0)return null;
  const sc=Math.sqrt(p.c),fq=asFraction(sc,60);
  const outF=[],inF=[];let outC=1,inC=p.c;
  if(fq){outC=sc;inC=1;}
  for(const f of p.f){
    if(!Number.isInteger(f.e)){inF.push(f);continue;}
    const k=Math.trunc(f.e/2),r=f.e-2*k;
    if(k!==0){const odd=Math.abs(k)%2===1;
      const evenBase=f.base.type==='call'&&['exp','cosh'].includes(f.base.name);
      outF.push({k:'',base:odd&&!evenBase?call('abs',f.base):f.base,e:k});}
    if(r!==0)inF.push({...f,e:r});
  }
  if(!outF.length&&near(outC,1))return null;
  let res=buildProduct(outC,outF.map(f=>({...f,k:key(f.base)})));
  if(inF.length||!near(inC,1)){const inner=buildProduct(inC,inF.map(f=>({...f})));res=simplifyProd(mul(res,call('sqrt',inner)));}
  return res;
}
export function normSym(v){return simplify(call('sqrt',v.map(c=>pw(c,N(2))).reduce((a,b)=>add(a,b))));}
const FOLD_OK=v=>Number.isFinite(v)&&Math.abs(v-Math.round(v))<1e-12;
export function simplify(n){
  switch(n.type){
    case 'num':case 'var':return n;
    case 'neg':{const a=simplify(n.a);if(isNum(a))return N(-a.v);if(a.type==='neg')return a.a;return simplify2(neg(a));}
    case 'call':{
      const args=n.args.map(simplify);
      if(args.every(isNum)&&MATH[n.name]){const v=MATH[n.name](...args.map(a=>a.v));if(FOLD_OK(v))return N(Math.round(v)+0);}
      if(n.name==='sqrt'){const r=sqrtExtract(args[0]);if(r)return r;}
      return call(n.name,...args);
    }
    case 'op':{
      const l=simplify(n.left),r=simplify(n.right);
      if(n.op==='^'){
        if(isNum(r)&&r.v===0)return N(1);
        if(isNum(r)&&r.v===1)return l;
        if(isNum(l)&&isNum(r)){const v=Math.pow(l.v,r.v);if(FOLD_OK(v))return N(v);}
        if(isNum(l)&&l.v===1)return N(1);
        if(l.type==='op'&&l.op==='^'&&isNum(l.right)&&isNum(r))return simplify(pw(l.left,N(l.right.v*r.v)));
        if(isNum(r))return simplifyProd(pw(l,r));
        return pw(l,r);
      }
      return simplify2(op(n.op,l,r));
    }
  }
  return n;
}
function simplify2(n){
  if(n.type==='op'&&(n.op==='+'||n.op==='-')||n.type==='neg'&&isSumLike(n.a)){const out={k:0,ki:-1,t:[],dist:true};terms(n,out);return buildSum(out);}
  if(n.type==='op'&&(n.op==='*'||n.op==='/')||n.type==='neg'){
    const p={c:1,f:[]};factors(n,p);
    if(near(p.c,0))return N(0);
    return buildProduct(p.c,p.f);
  }
  return n;
}
const isSumLike=n=>n.type==='op'&&(n.op==='+'||n.op==='-');

export function d(n,v){return simplify(D(canon(n),v));}
export function prepare(n){return simplify(canon(n));}

// ---------------------------------------------------------------- escritura
const SUP={'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹'};
export function fmtNumber(v){
  if(Number.isInteger(v)||near(v,Math.round(v)))return String(Math.round(v)).replace('-','−');
  let s=Number(v.toPrecision(5)).toString();
  return s.replace('.',',').replace('-','−');
}
function prec(n){
  if(n.type==='op')return n.op==='+'||n.op==='-'?1:n.op==='^'?4:2;
  if(n.type==='neg')return 1.5;
  if(n.type==='num'&&!n.name&&n.v<0)return 1.5;
  if(n.type==='call'&&n.name==='sqrt')return 4.6;
  return 5;
}
const par=(n,min)=>prec(n)<min?'('+show(n)+')':show(n);
const startsWord=s=>/^[A-Za-zα-ωπ√(|]/.test(s);
export function show(n){
  switch(n.type){
    case 'num':return n.name||fmtNumber(n.v);
    case 'var':return n.name;
    case 'neg':return '−'+par(n.a,2);
    case 'call':{
      const nm=n.name,args=n.args.map(show);
      if(nm==='sqrt'){const a=n.args[0];return '√'+(a.type==='var'||isNum(a)?args[0]:'('+args[0]+')');}
      if(nm==='abs')return '|'+args[0]+'|';
      return (SHOW_NAME[nm]||nm)+'('+args.join(', ')+')';
    }
    case 'op':{
      const {left:l,right:r}=n;
      if(n.op==='+')return show(l)+' + '+par(r,1.5);
      if(n.op==='-')return show(l)+' − '+par(r,2);
      if(n.op==='*'){
        const ls=par(l,2),rs=par(r,2);
        if(isNum(l)&&startsWord(rs))return ls+rs;
        return ls+'·'+rs;
      }
      if(n.op==='/')return par(l,2)+'/'+par(r,4);
      if(n.op==='^'){
        const intExp=isNum(r)&&Number.isInteger(r.v)&&r.v>=2&&r.v<=9;
        if(intExp&&l.type==='call'&&TRIG.has(l.name))return (SHOW_NAME[l.name]||l.name)+SUP[r.v]+'('+l.args.map(show).join(', ')+')';
        if(intExp)return par(l,5)+SUP[r.v];
        return par(l,5)+'^'+par(r,5);
      }
    }
  }
  return '?';
}

// ---------------------------------------------------------------- evaluación
export function evaluate(n,scope){
  switch(n.type){
    case 'num':return n.v;
    case 'var':return scope[n.name];
    case 'neg':return -evaluate(n.a,scope);
    case 'call':return MATH[n.name](...n.args.map(a=>evaluate(a,scope)));
    case 'op':{const a=evaluate(n.left,scope),b=evaluate(n.right,scope);
      switch(n.op){case '+':return a+b;case '-':return a-b;case '*':return a*b;case '/':return a/b;case '^':return Math.pow(a,b);}}
  }
  return NaN;
}

// ---------------------------------------------------------------- reconocer valores exactos
function gcd(a,b){a=Math.abs(a);b=Math.abs(b);while(b){[a,b]=[b,a%b];}return a;}
function asFraction(x,maxQ=200){
  for(let q=1;q<=maxQ;q++){const p=Math.round(x*q);if(Math.abs(x-p/q)<1e-9*Math.max(1,Math.abs(x)))return [p,q];}
  return null;
}
const fr=(p,q)=>{const s=p<0?'−':'';p=Math.abs(p);return q===1?s+p:s+p+'/'+q;};
// Devuelve una forma exacta sencilla (8/17, √17/2, π/2, 3π/4…) o '' si no la reconoce.
export function exactForm(x,{pi=false}={}){
  if(!Number.isFinite(x))return '';
  const f=asFraction(x);
  if(f)return f[1]===1?'':fr(f[0],f[1]);
  if(pi){const g=asFraction(x/Math.PI,24);if(g){const [p,q]=g,s=p<0?'−':'',a=Math.abs(p);return s+(a===1?'':a)+'π'+(q===1?'':'/'+q);}}
  if(pi){const e=exactForm(x/Math.PI);if(e.includes('√'))return e.replace('√','π√');}
  const g=asFraction(x*x,400);
  if(g&&g[0]>0&&g[0]<=100000){
    // x = ±√(p/q) = ±√(p·q)/q ; se sacan los cuadrados de la raíz
    let m=g[0]*g[1],out=1;for(let k=2;k*k<=m;k++)while(m%(k*k)===0){m/=k*k;out*=k;}
    if(m===1)return '';
    let q=g[1];const h=gcd(out,q);const o=out/h;q=q/h;
    return (x<0?'−':'')+(o===1?'':o)+'√'+m+(q===1?'':'/'+q);
  }
  return '';
}

// Producto vectorial simbólico (simplificado)
export function crossSym(a,b){
  const m=(x,y)=>({type:'op',op:'*',left:x,right:y}),sb=(x,y)=>({type:'op',op:'-',left:x,right:y});
  return [sb(m(a[1],b[2]),m(a[2],b[1])),sb(m(a[2],b[0]),m(a[0],b[2])),sb(m(a[0],b[1]),m(a[1],b[0]))].map(simplify);
}
