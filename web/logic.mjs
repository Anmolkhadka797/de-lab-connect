// Boolean expression engine: lexer, recursive-descent parser, evaluator and netlist.
const WORDS = new Set(['AND', 'NAND', 'OR', 'NOR', 'XOR', 'XNOR', 'NOT']);
const SYMBOLS = { '+':'OR', '|':'OR', '||':'OR', '∨':'OR', '*':'AND', '·':'AND', '.':'AND', '&':'AND', '&&':'AND', '∧':'AND', '^':'XOR', '⊕':'XOR', '~':'NOT', '!':'NOT', '¬':'NOT', "'":'POSTNOT', '′':'POSTNOT', '’':'POSTNOT', '(':'(', ')':')' };
export const LIMITS = Object.freeze({ characters: 200, tokens: 100, variables: 8, gates: 32, depth: 20 });
export class ExpressionError extends Error { constructor(message, position) { super(position == null ? message : `${message} (character ${position + 1}).`); this.name = 'ExpressionError'; this.position = position; } }
export function tokenize(input) {
  const tokens = []; const text = input.toUpperCase();
  let i = 0;
  function add(type, value, pos) { tokens.push({type, value, pos}); if (tokens.length > LIMITS.tokens) throw new ExpressionError(`Use at most ${LIMITS.tokens} tokens`); }
  while (i < text.length) {
    if (/\s/.test(text[i])) { i++; continue; }
    const pos = i;
    if (/[A-Z]/.test(text[i])) {
      let end = i + 1; while (end < text.length && /[A-Z]/.test(text[end])) end++;
      const word = text.slice(i,end);
      if (WORDS.has(word)) add(word,word,pos);
      else for (let j = i; j < end; j++) add('VAR',text[j],j);
      i = end; continue;
    }
    if (text[i] === '0' || text[i] === '1') { add('CONST',Number(text[i]),i++); continue; }
    const two = text.slice(i,i+2), sym = SYMBOLS[two] ? two : text[i];
    if (SYMBOLS[sym]) { add(SYMBOLS[sym],sym,pos); i += sym.length; continue; }
    throw new ExpressionError(`Unexpected symbol “${input[i]}”`,i);
  }
  tokens.push({type:'EOF',pos:text.length}); return tokens;
}
export function parseExpression(source) {
  if (typeof source !== 'string') throw new ExpressionError('Enter a Boolean expression');
  if (source.length > LIMITS.characters) throw new ExpressionError(`Use at most ${LIMITS.characters} characters`);
  const eq = source.indexOf('='); let output = 'Y'; let body = source;
  if (eq >= 0) {
    const label = source.slice(0,eq).trim().toUpperCase();
    if (!/^[A-Z]$/.test(label)) throw new ExpressionError('The output label must be one letter, such as Y or F');
    output = label; body = source.slice(eq + 1);
  }
  if (!body.trim()) throw new ExpressionError('Enter a Boolean expression to build a circuit');
  const tokens = tokenize(body); let index = 0, gates = 0, nesting = 0;
  const variables = new Set();
  const peek = () => tokens[index]; const take = () => tokens[index++];
  const err = (message, token = peek()) => new ExpressionError(message, token.pos + (eq >= 0 ? eq + 1 : 0));
  const gate = (op, inputs) => { if (++gates > LIMITS.gates) throw new ExpressionError(`Use at most ${LIMITS.gates} gates`); return {type:'gate',op,inputs}; };
  function primary() {
    const token = take();
    if (token.type === 'VAR') { variables.add(token.value); if (variables.size > LIMITS.variables) throw new ExpressionError(`Use at most ${LIMITS.variables} different inputs`); return {type:'variable',name:token.value}; }
    if (token.type === 'CONST') return {type:'constant',value:token.value};
    if (token.type === '(') { if (++nesting > LIMITS.depth) throw new ExpressionError('Too many nested parentheses'); const node = or(); if (peek().type !== ')') throw err('Expected a closing parenthesis'); take(); nesting--; return node; }
    throw err('Expected a variable, 0, 1, NOT, or an opening parenthesis', token);
  }
  function unary() { if (peek().type === 'NOT') { take(); return gate('NOT',[unary()]); } let node = primary(); while (peek().type === 'POSTNOT') { take(); node = gate('NOT',[node]); } return node; }
  function and() { let node = unary(); for (;;) { const t = peek().type; if (t === 'AND' || t === 'NAND') { take(); node=gate(t,[node,unary()]); } else if (['VAR','CONST','(','NOT'].includes(t)) { node=gate('AND',[node,unary()]); } else return node; } }
  function xor() { let node=and(); while (['XOR','XNOR'].includes(peek().type)) { const op=take().type; node=gate(op,[node,and()]); } return node; }
  function or() { let node=xor(); while (['OR','NOR'].includes(peek().type)) { const op=take().type; node=gate(op,[node,xor()]); } return node; }
  const tree=or(); if (peek().type !== 'EOF') throw err('Unexpected token; check for missing operators or parentheses');
  function depth(node) { return node.type === 'gate' ? 1 + Math.max(...node.inputs.map(depth)) : 0; }
  if (depth(tree) > LIMITS.depth) throw new ExpressionError(`Circuit depth must not exceed ${LIMITS.depth}`);
  return {source:source.trim(),output,tree,variables:[...variables].sort(),gateCount:gates,depth:depth(tree)};
}
export function applyGate(op, inputs) {
  const [a,b] = inputs.map(Boolean);
  switch (op) { case 'NOT':return +!a; case 'AND':return +(a&&b); case 'NAND':return +!(a&&b); case 'OR':return +(a||b); case 'NOR':return +!(a||b); case 'XOR':return +(a!==b); case 'XNOR':return +(a===b); default:throw new Error(`Unknown gate ${op}`); }
}
export function evaluate(node, values = {}) { if (node.type === 'constant') return node.value; if (node.type === 'variable') return +(values[node.name] === 1 || values[node.name] === true); return applyGate(node.op,node.inputs.map(child=>evaluate(child,values))); }
export function truthTable(circuit) {
  return Array.from({length:2 ** circuit.variables.length},(_,i)=>{
    const values=Object.fromEntries(circuit.variables.map((name,j)=>[name,(i >> (circuit.variables.length-1-j)) & 1]));
    return { values, output:evaluate(circuit.tree,values) };
  });
}
export function truthCSV(circuit) { return [[...circuit.variables,circuit.output].join(','),...truthTable(circuit).map(row=>[...circuit.variables.map(v=>row.values[v]),row.output].join(','))].join('\n')+'\n'; }
export function buildNetlist(circuit) {
  const nodes=[], edges=[], inputMap=new Map(), layerCounts=new Map();
  function add(node) { nodes.push(node); layerCounts.set(node.layer,(layerCounts.get(node.layer)||0)+1); return node; }
  circuit.variables.forEach(name=>inputMap.set(name,add({id:`input-${name}`,kind:'input',name,layer:0})));
  function walk(node) {
    if (node.type === 'variable') return inputMap.get(node.name);
    if (node.type === 'constant') { const key=`const-${node.value}`; if (!inputMap.has(key)) inputMap.set(key,add({id:key,kind:'constant',name:String(node.value),value:node.value,layer:0})); return inputMap.get(key); }
    const args=node.inputs.map(walk); const g=add({id:`g${nodes.length}`,kind:'gate',name:node.op,layer:1+Math.max(...args.map(a=>a.layer)),inputs:args.map(a=>a.id)});
    args.forEach((arg,port)=>edges.push({from:arg.id,to:g.id,port})); return g;
  }
  const root=walk(circuit.tree); const output=add({id:'output',kind:'output',name:circuit.output,layer:root.layer+1,inputs:[root.id]}); edges.push({from:root.id,to:output.id,port:0});
  return {nodes,edges,layerCount:output.layer+1};
}
export function signalValues(netlist, values) {
  const result={}; for (const n of netlist.nodes) { if(n.kind==='input') result[n.id]=+(values[n.name]===1||values[n.name]===true); else if(n.kind==='constant') result[n.id]=n.value; else if(n.kind==='output') result[n.id]=result[n.inputs[0]]; else result[n.id]=applyGate(n.name,n.inputs.map(id=>result[id])); } return result;
}
export const EXAMPLES = Object.freeze([
  {name:'AND + inverter', expression:'Y = (A AND B) OR NOT C', note:'Three inputs · 3 gates'},
  {name:'Half adder — sum', expression:'S = A XOR B', note:'Two inputs · XOR'},
  {name:'Full adder — carry', expression:'F = AB + AC + BC', note:'Three inputs · majority'},
  {name:'NAND / NOR', expression:'Y = (A NAND B) NOR C', note:'Three inputs · inverted logic'},
  {name:'Multiplexer', expression:"Y = A S' + B S", note:'Two data inputs · select'},
  {name:'Equality check', expression:'Y = (A XNOR B) AND (C XNOR D)', note:'Four inputs · compare'}
]);
