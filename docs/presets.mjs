// Ejemplos predefinidos. Los usan la barra lateral del ordenador y el menú de las gafas.
// Los extremos de los intervalos admiten expresiones como 2*pi.
// Orden de las pestañas: curvas implícitas, curvas parametrizadas, superficies implícitas, superficies parametrizadas.
// (El tipo 'explicit' se conserva por compatibilidad: una superficie explícita es la implícita z − f(x,y) = 0.)
export const MODES=['icurve','curve','implicit','parametric'];
export const MODE_LABEL={icurve:'Curvas implícitas',scurve:'Curvas implícitas en R³',curve:'Curvas parametrizadas',implicit:'Superficies implícitas',parametric:'Superficies parametrizadas',explicit:'Superficie explícita'};
export const MODE_SHORT={icurve:'Curvas impl.',scurve:'Curvas impl. R³',curve:'Curvas param.',implicit:'Superf. impl.',parametric:'Superf. param.',explicit:'Explícita'};

// Curvas planas en forma implícita f(x, y) = 0 (se dibujan en el plano z = 0).
export const ICURVE_PRESETS=[
  {name:'Circunferencia',expr:'x^2+y^2 = 4',domain:3},
  {name:'Elipse',expr:'x^2/9+y^2/4 = 1',domain:3.5},
  {name:'Hipérbola',expr:'x^2/4-y^2 = 1',domain:4},
  {name:'Parábola',expr:'y = x^2/2-1',domain:3},
  {name:'Par de rectas',expr:'x^2-y^2 = 0',domain:3},
  {name:'Lemniscata',expr:'(x^2+y^2)^2 = 4*(x^2-y^2)',domain:2.5},
  {name:'Folium de Descartes',expr:'x^3+y^3 = 3*x*y',domain:2.5},
  {name:'Cardioide',expr:'(x^2+y^2-x)^2 = x^2+y^2',domain:2.5},
  {name:'Curva explícita',expr:'y = sin(2*x)',domain:3.5}
];
// Curvas en el espacio como intersección de dos superficies: F(x,y,z) = 0 y G(x,y,z) = 0.
export const SCURVE_PRESETS=[
  // fn y gn: nombre de cada superficie (se muestra junto a su ecuación, en su color)
  {name:'Viviani: esfera y cilindro',fn:'Esfera',gn:'Cilindro',F:'x^2+y^2+z^2 = 4',G:'(x-1)^2+y^2 = 1',domain:2.3},
  {name:'Dos cilindros perpendiculares',fn:'Cilindro de eje x',gn:'Cilindro de eje y',F:'y^2+z^2 = 1',G:'x^2+z^2 = 1',domain:1.6},
  {name:'Esfera y plano',fn:'Esfera',gn:'Plano',F:'x^2+y^2+z^2 = 4',G:'x+y+z = 1',domain:2.6},
  {name:'Cono y plano',fn:'Cono',gn:'Plano',F:'x^2+y^2 = z^2',G:'z = 0.5*x+1',domain:2.5},
  {name:'Cilindro y plano',fn:'Cilindro',gn:'Plano',F:'x^2+y^2 = 1',G:'z = x+y',domain:1.8},
  {name:'Paraboloide y plano',fn:'Paraboloide elíptico',gn:'Plano',F:'z = x^2+y^2',G:'z = x+1',domain:2.8},
  {name:'Paraboloide hiperbólico y cilindro',fn:'Paraboloide hiperbólico (silla)',gn:'Cilindro',F:'z = x^2-y^2',G:'x^2+y^2 = 1',domain:1.5},
  {name:'Dos esferas',fn:'Esfera',gn:'Esfera',F:'x^2+y^2+z^2 = 4',G:'(x-2)^2+y^2+z^2 = 4',domain:2.6},
  {name:'Hiperboloide y plano tangente',fn:'Hiperboloide de una hoja',gn:'Plano tangente en (1, 0, 0)',F:'x^2+y^2-z^2 = 1',G:'x = 1',domain:2}
];
export const EXPLICIT_PRESETS=[
  {name:'Ondas',expr:'sin(1.5*x)*cos(1.5*y)',domain:5},
  {name:'Silla de montar',expr:'x^2-y^2',domain:2.5},
  {name:'Paraboloide',expr:'x^2+y^2',domain:2.5},
  {name:'Gaussiana',expr:'2*exp(-(x^2+y^2))',domain:3},
  {name:'Semiesfera',expr:'sqrt(9-x^2-y^2)',domain:3.5},
  {name:'Parámetros A, k',expr:'A*sin(k*x)*cos(k*y)',domain:5}
];
export const PARAMETRIC_PRESETS=[
  {name:'Esfera',x:'2*sin(u)*cos(v)',y:'2*sin(u)*sin(v)',z:'2*cos(u)',u:['0','pi'],v:['0','2*pi']},
  {name:'Toro',x:'(2+0.6*cos(v))*cos(u)',y:'(2+0.6*cos(v))*sin(u)',z:'0.6*sin(v)',u:['0','2*pi'],v:['0','2*pi']},
  {name:'Helicoide',x:'u*cos(v)',y:'u*sin(v)',z:'v/3',u:['-2','2'],v:['-2*pi','2*pi']},
  {name:'Cilindro',x:'cos(u)',y:'sin(u)',z:'v',u:['0','2*pi'],v:['-1.5','1.5']},
  {name:'Cono',x:'v*cos(u)',y:'v*sin(u)',z:'v',u:['0','2*pi'],v:['-1.5','1.5']},
  {name:'Hiperboloide de una hoja',x:'cosh(v)*cos(u)',y:'cosh(v)*sin(u)',z:'sinh(v)',u:['0','2*pi'],v:['-1.3','1.3']},
  {name:'Paraboloide',x:'u*cos(v)',y:'u*sin(v)',z:'u^2/2',u:['0','2'],v:['0','2*pi']},
  {name:'Banda de Möbius',x:'(2+v*cos(u/2))*cos(u)',y:'(2+v*cos(u/2))*sin(u)',z:'v*sin(u/2)',u:['0','2*pi'],v:['-0.6','0.6']},
  {name:'Paraboloide hiperbólico (gráfica)',x:'u',y:'v',z:'u^2-v^2',u:['-1.5','1.5'],v:['-1.5','1.5']}
];
// Tipos de superficie parametrizada: general φ(u,v) y tres familias generadas por curvas.
export const PSUBS=['general','revolution','translation','ruled'];
export const PSUB_LABEL={general:'General φ(u, v)',revolution:'De revolución',translation:'De traslación',ruled:'Regladas'};
// Superficies de revolución: generatriz α(u) = (x(u), 0, z(u)) en el plano XZ, girando alrededor del eje Z.
// φ(u,v) = (x(u)·cos v, x(u)·sen v, z(u)), v ∈ [0, 2π].
export const REVOLUTION_PRESETS=[
  {name:'Toro',x:'R+r*cos(u)',z:'r*sen(u)',u:['0','2*pi'],params:{R:2,r:0.7}},
  {name:'Esfera',x:'2*cos(u)',z:'2*sen(u)',u:['-pi/2','pi/2'],params:{}},
  {name:'Cilindro',x:'3',z:'u',u:['0','6'],params:{}},
  {name:'Cono',x:'u',z:'4-2*u',u:['0','2'],params:{}},
  {name:'Paraboloide',x:'u',z:'u^2',u:['0','1.5'],params:{}},
  {name:'Hiperboloide de una hoja',x:'cosh(u)',z:'senh(u)',u:['-1.3','1.3'],params:{}},
  {name:'Catenoide',x:'cosh(u)',z:'u',u:['-1.2','1.2'],params:{}},
  {name:'Columna',x:'1+0.25*sen(3*u)',z:'u',u:['0','2*pi'],params:{}},
  {name:'Pseudoesfera',x:'1/cosh(u)',z:'u-tgh(u)',u:['-3','3'],params:{}}
];
// Superficies de traslación: generatriz α(u), directriz β(v), φ(u,v) = α(u) + β(v) − P₀ (P₀: punto de corte).
export const TRANSLATION_PRESETS=[
  {name:'Paraboloide hiperbólico (Ej. 6.3.5)',a:['0','u','-u^2'],b:['v','0','v^2'],u:['-1.5','1.5'],v:['-1.5','1.5'],params:{}},
  {name:'Paraboloide elíptico',a:['0','u','u^2'],b:['v','0','v^2'],u:['-1.5','1.5'],v:['-1.5','1.5'],params:{}},
  {name:'Cilindro (ejercicio)',a:['2+3*cos(u)','1+3*sen(u)','0'],b:['5','1','v'],u:['0','2*pi'],v:['0','6'],params:{}},
  {name:'Bóveda de cañón',a:['0','2*cos(u)','2*sen(u)'],b:['v','2','0'],u:['0','pi'],v:['0','5'],params:{}},
  {name:'Cilindro parabólico',a:['u','0','u^2/2'],b:['0','v','0'],u:['-2','2'],v:['-2','2'],params:{}},
  {name:'Superficie ondulada',a:['u','0','0.5*sen(2*u)'],b:['0','v','0.5*sen(2*v)'],u:['-3','3'],v:['-3','3'],params:{}}
];
// Superficies regladas: directriz α(u) y dirección g(u) de las generatrices, φ(u,v) = α(u) + v·g(u).
export const RULED_PRESETS=[
  {name:'Helicoide (Ej. 6.3.8)',a:['cos(u)','sen(u)','u'],g:['cos(u)','sen(u)','0'],u:['0','2*pi'],v:['-1','0'],params:{}},
  {name:'Cilindro (ejercicio)',a:['2+3*cos(u)','1+3*sen(u)','0'],g:['0','0','1'],u:['0','2*pi'],v:['0','6'],params:{}},
  {name:'Cono (ejercicio)',a:['2*cos(u)','2*sen(u)','0'],g:['-2*cos(u)','-2*sen(u)','4'],u:['0','2*pi'],v:['0','1'],params:{}},
  {name:'Hiperboloide de una hoja',a:['cos(u)','sen(u)','0'],g:['-sen(u)','cos(u)','1'],u:['0','2*pi'],v:['-1.5','1.5'],params:{}},
  {name:'Paraboloide hiperbólico',a:['u','u','0'],g:['1','-1','4*u'],u:['-1','1'],v:['-1','1'],params:{}},
  {name:'Banda de Möbius',a:['2*cos(u)','2*sen(u)','0'],g:['cos(u/2)*cos(u)','cos(u/2)*sen(u)','sen(u/2)'],u:['0','2*pi'],v:['-0.5','0.5'],params:{}}
];
// Superficies en forma implícita F(x,y,z) = 0. Se admite escribir «izquierda = derecha».
export const IMPLICIT_PRESETS=[
  {name:'Esfera',expr:'x^2+y^2+z^2 = 4',domain:2.6},
  {name:'Elipsoide',expr:'x^2/9+y^2/4+z^2 = 1',domain:3.2},
  {name:'Hiperboloide de una hoja',expr:'x^2+y^2-z^2 = 1',domain:2.5},
  {name:'Hiperboloide de dos hojas',expr:'x^2+y^2-z^2 = -1',domain:2.5},
  {name:'Cono',expr:'x^2+y^2 = z^2',domain:2.5},
  {name:'Paraboloide elíptico',expr:'z = x^2+y^2',domain:2.2},
  {name:'Paraboloide hiperbólico',expr:'z = x^2-y^2',domain:2},
  {name:'Cilindro elíptico',expr:'x^2/4+y^2 = 1',domain:2.5},
  {name:'Toro',expr:'(x^2+y^2+z^2+3)^2 = 16*(x^2+y^2)',domain:3.2}
];
// Curvas parametrizadas EN EL ESPACIO α(t) = (x(t), y(t), z(t)). a, b, c son parámetros libres.
export const CURVE_PRESETS=[
  {name:'Hélice circular',x:'a*cos(t)',y:'a*sen(t)',z:'b*t',t:['0','4*pi'],params:{a:2,b:0.5}},
  {name:'Hélice cónica',x:'t*cos(3*t)/2',y:'t*sen(3*t)/2',z:'t/2',t:['0','2*pi'],params:{}},
  {name:'Hélice elíptica',x:'a*cos(t)',y:'b*sen(t)',z:'t/4',t:['0','4*pi'],params:{a:2,b:1}},
  {name:'Cúbica alabeada',x:'t',y:'t^2',z:'t^3',t:['-1.3','1.3'],params:{}},
  {name:'Curva de Viviani',x:'1+cos(t)',y:'sen(t)',z:'2*sen(t/2)',t:['0','4*pi'],params:{}},
  {name:'Curva de la silla',x:'cos(t)',y:'sen(t)',z:'cos(2*t)',t:['0','2*pi'],params:{}},
  {name:'Nudo de trébol',x:'sen(t)+2*sen(2*t)',y:'cos(t)-2*cos(2*t)',z:'-sen(3*t)',t:['0','2*pi'],params:{}}
];
// Curvas parametrizadas EN EL PLANO r(t) = (x(t), y(t)) (se dibujan en z = 0).
export const PCURVE_PRESETS=[
  {name:'Espiral de Arquímedes',x:'a*t*cos(t)',y:'a*t*sen(t)',t:['0','6*pi'],params:{a:0.15}},
  {name:'Circunferencia',x:'a*cos(t)',y:'a*sen(t)',t:['0','2*pi'],params:{a:2}},
  {name:'Elipse',x:'a*cos(t)',y:'b*sen(t)',t:['0','2*pi'],params:{a:3,b:2}},
  {name:'Parábola',x:'t',y:'t^2/2',t:['-2','2'],params:{}},
  {name:'Cicloide',x:'t-sen(t)',y:'1-cos(t)',t:['0','4*pi'],params:{}},
  {name:'Cardioide',x:'a*(2*cos(t)-cos(2*t))',y:'a*(2*sen(t)-sen(2*t))',t:['0','2*pi'],params:{a:0.7}},
  {name:'Astroide',x:'a*cos(t)^3',y:'a*sen(t)^3',t:['0','2*pi'],params:{a:2}},
  {name:'Lemniscata',x:'a*cos(t)/(1+sen(t)^2)',y:'a*sen(t)*cos(t)/(1+sen(t)^2)',t:['0','2*pi'],params:{a:2}},
  {name:'Rosa de 3 pétalos',x:'a*cos(3*t)*cos(t)',y:'a*cos(3*t)*sen(t)',t:['0','pi'],params:{a:2}}
];
export const PRESETS={pcurve:PCURVE_PRESETS,revolution:REVOLUTION_PRESETS,translation:TRANSLATION_PRESETS,ruled:RULED_PRESETS,icurve:ICURVE_PRESETS,scurve:SCURVE_PRESETS,curve:CURVE_PRESETS,implicit:IMPLICIT_PRESETS,parametric:PARAMETRIC_PRESETS,explicit:EXPLICIT_PRESETS};
export const PARAM_DEFAULTS={a:2,b:0.5,c:1,k:1.5,A:1,r:1,R:2};
export function paramDefault(key){return Object.hasOwn(PARAM_DEFAULTS,key)?PARAM_DEFAULTS[key]:1;}
