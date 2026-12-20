import test from 'node:test';
import assert from 'node:assert/strict';
import {parseExpression,evaluate,truthTable,truthCSV,buildNetlist,signalValues,applyGate,EXAMPLES,ExpressionError} from '../web/logic.mjs';
import {graphLayout} from '../web/diagram.mjs';
const cases=[
  ['A XOR B',v=>v.A!==v.B],
  ['(A AND B) OR NOT C',v=>v.A&&v.B||!v.C],
  ['(A NAND B) NOR C',v=>!(!(v.A&&v.B)||v.C)],
  ["AB + AC + BC",v=>v.A&&v.B||v.A&&v.C||v.B&&v.C],
  ["A S' + B S",v=>v.S?v.B:v.A],
  ['(A XNOR B) XOR C',v=>(v.A===v.B)!==!!v.C],
  ['((A+B) AND (C+D)) XOR ((E NAND F) NOR (G XNOR H))',v=>!!((v.A||v.B)&&(v.C||v.D))!==!(!(v.E&&v.F)||(v.G===v.H))]
];
let checked=0;
for(const [expression,reference] of cases)test(`truth table and netlist agree with independent reference: ${expression}`,()=>{
  const c=parseExpression(expression),net=buildNetlist(c),rows=truthTable(c);
  for(const row of rows){assert.equal(row.output,+Boolean(reference(row.values)));assert.equal(signalValues(net,row.values).output,row.output);checked++;}
  assert.equal(rows.length,2**c.variables.length);
});
test('all 300 reference input combinations verified',()=>assert.equal(checked,300));
for(const op of ['AND','OR','XOR','NAND','NOR','XNOR'])test(`gate ${op} exhaustive`,()=>{
  const expected={AND:'0001',OR:'0111',XOR:'0110',NAND:'1110',NOR:'1000',XNOR:'1001'};
  assert.equal([0,0,1,1].map((a,i)=>applyGate(op,[a,i%2])).join(''),expected[op]);
});
test('NOT and constants',()=>{assert.equal(applyGate('NOT',[0]),1);assert.equal(applyGate('NOT',[1]),0);assert.deepEqual(truthTable(parseExpression('F = NOT 0')), [{values:{},output:1}]);});
test('precedence, associativity, parentheses',()=>{
  assert.equal(evaluate(parseExpression('A + B C').tree,{A:1,B:0,C:0}),1);
  assert.equal(evaluate(parseExpression('(A+B)C').tree,{A:1,B:0,C:0}),0);
  assert.equal(evaluate(parseExpression('A NAND B NAND C').tree,{A:1,B:1,C:1}),1);
  assert.equal(evaluate(parseExpression('NOT A XOR B').tree,{A:1,B:1}),1);
});
test('algebra and Unicode aliases',()=>{for(const expression of ["A'B",'¬A∧B','!A && B','~a*b',"a′·b"]){const c=parseExpression(expression);assert.deepEqual(truthTable(c).map(r=>r.output),[0,1,0,0]);}});
test('output label and repeated input nodes',()=>{const c=parseExpression('F = A OR (A AND B)');assert.equal(c.output,'F');assert.deepEqual(c.variables,['A','B']);const net=buildNetlist(c);assert.equal(net.nodes.filter(n=>n.kind==='input').length,2);assert.equal(net.edges.filter(e=>e.from==='input-A').length,2);assert.equal(c.gateCount,2);assert.equal(c.depth,2);});
test('truth CSV and row order',()=>assert.equal(truthCSV(parseExpression('F=A XOR B')),'A,B,F\n0,0,0\n0,1,1\n1,0,1\n1,1,0\n'));
test('all built-in examples and graph layout',()=>{for(const e of EXAMPLES){const c=parseExpression(e.expression),n=buildNetlist(c),l=graphLayout(n);for(const node of n.nodes){assert.ok(l.positions[node.id].x>=0&&l.positions[node.id].x<=l.width);assert.ok(l.positions[node.id].y>=0&&l.positions[node.id].y<=l.height);}assert.equal(n.nodes.at(-1).kind,'output');}});
for(const invalid of ['', 'A AND', '(A+B', 'A + )', 'Y==A', 'OUT = A', 'A $ B', 'A B C D E F G H I', 'A'.repeat(40), '('.repeat(22)+'A'+')'.repeat(22)])test(`reject invalid input ${JSON.stringify(invalid)}`,()=>assert.throws(()=>parseExpression(invalid),ExpressionError));
