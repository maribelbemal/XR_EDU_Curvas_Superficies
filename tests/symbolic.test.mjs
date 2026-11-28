import test from 'node:test';
import assert from 'node:assert/strict';
import {parseSurfaceEquation as P} from '../docs/parser.mjs';
import {d,show,prepare,evaluate,exactForm} from '../docs/symbolic.mjs';

const D=(e,v='t',vars=['t','x','y','z'])=>show(d(P(e,vars).tree,v));

test('derivadas simbólicas con notación de clase', () => {
  assert.equal(D('a*cos(t)'), '−a·sen(t)');
  assert.equal(D('a*sen(t)'), 'a·cos(t)');
  assert.equal(D('b*t'), 'b');
  assert.equal(D('t^3'), '3t²');
  assert.equal(D('2*t^2-3*t+1'), '4t − 3');
  assert.equal(D('sqrt(t)'), '1/(2√t)');
  assert.equal(D('t/(1+t)'), '1/(1 + t)²');
  assert.equal(D('x^3+y^3-3*x*y','x'), '3x² − 3y');
  assert.equal(D('x^2/9+y^2/4-1','x'), '2x/9');
});

test('la derivada simbólica coincide con la numérica', () => {
  const exprs=['exp(-t)*sin(2*t)','1/(1+t^2)','t*cos(t)^2','ln(1+t^2)','atan(t)','sqrt(1+t^2)*sen(t)','tg(t/2)'];
  for(const e of exprs){
    const tr=P(e,['t']).tree, d1=d(tr,'t'), f=t=>evaluate(prepare(tr),{t});
    for(const t of [0.3,0.7,1.1]){
      const num=(f(t+1e-5)-f(t-1e-5))/2e-5;
      assert.ok(Math.abs(evaluate(d1,{t})-num)<1e-5, e+' en t='+t);
    }
  }
});

test('reconoce valores exactos', () => {
  assert.equal(exactForm(8/17),'8/17');
  assert.equal(exactForm(Math.sqrt(17)/2),'√17/2');
  assert.equal(exactForm(Math.PI/2,{pi:true}),'π/2');
  assert.equal(exactForm(0.4714),'');
});
