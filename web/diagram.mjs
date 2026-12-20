// Layered, deterministic gate diagram using standard AND/OR/NOT symbol geometry.
export function graphLayout(netlist) {
  const layers=Array.from({length:netlist.layerCount},()=>[]);
  const positions={}; const valuesByLayer=netlist.nodes.reduce((m,n)=>(m[n.layer]=(m[n.layer]||0)+1,m),{});
  const height=Math.max(310,Math.max(...Object.values(valuesByLayer))*96+70);
  const width=Math.max(470,netlist.layerCount*170+22);
  netlist.nodes.forEach(n=>layers[n.layer].push(n));
  layers.forEach((layer,index)=>{
    if(index>0) layer.sort((a,b)=>mean(a.inputs.map(id=>positions[id].y))-mean(b.inputs.map(id=>positions[id].y)));
    const gap=Math.min(110,(height-60)/Math.max(1,layer.length));
    let arranged;
    if(index===0) arranged=layer.map((_,i)=>height/2+(i-(layer.length-1)/2)*gap);
    else {
      arranged=layer.map(n=>mean(n.inputs.map(id=>positions[id].y)));
      for(let i=1;i<arranged.length;i++) arranged[i]=Math.max(arranged[i],arranged[i-1]+88);
      const adjust=Math.max(0,arranged.at(-1)-(height-48)); arranged=arranged.map(y=>y-adjust);
      if(arranged[0]<48){const offset=48-arranged[0];arranged=arranged.map(y=>y+offset);}
    }
    layer.forEach((node,i)=>{positions[node.id]={x:96+index*170,y:arranged[i]};});
  });
  return {positions,width,height};
}
const mean = arr => arr.reduce((a,b)=>a+b,0)/arr.length;
const NS='http://www.w3.org/2000/svg';
const HIGH='#55e2b5', LOW='#708498', DARK='#0b1420';
function el(tag, attributes={}, content) { const node=document.createElementNS(NS,tag); Object.entries(attributes).forEach(([k,v])=>node.setAttribute(k,String(v))); if(content!==undefined) node.textContent=content; return node; }
function drawText(parent,text,x,y,attrs={}){parent.append(el('text',{x,y,'text-anchor':'middle','font-family':'ui-monospace, SFMono-Regular, Consolas, monospace','font-size':12,fill:'#a8b9c9',...attrs},text));}
function outputX(node,p) { return p.x+(node.kind==='gate'&&['NOT','NAND','NOR','XNOR'].includes(node.name)?45:node.kind==='input'||node.kind==='constant'?39:38); }
function inputPort(node,p,port) { let dx=-38; if(node.kind==='output') dx=-25; else if(['OR','NOR','XOR','XNOR'].includes(node.name)) dx=-33; return {x:p.x+dx,y:p.y+(node.inputs.length===2?(port===0?-13:13):0)}; }
function makeShape(g,node,on) {
  const common={fill:on?'#123d31':'#172737',stroke:on?HIGH:LOW,'stroke-width':2.2,'stroke-linejoin':'round'};
  if(node.kind==='input'||node.kind==='constant') {
    g.append(el('rect',{x:-39,y:-23,width:78,height:46,rx:7,...common}));
    drawText(g,node.name,-17,5,{fill:'#e9f0f5','font-size':17,'font-weight':700});
    drawText(g,on?'1':'0',19,5,{fill:on?HIGH:'#a5b6c6','font-size':16,'font-weight':700});
    drawText(g,node.kind==='input'?'INPUT':'CONST',0,41,{'font-size':10,'letter-spacing':1}); return;
  }
  if(node.kind==='output') {
    g.append(el('circle',{cx:0,cy:0,r:25,fill:on?HIGH:'#243648',stroke:on?HIGH:LOW,'stroke-width':2}));
    drawText(g,on?'1':'0',0,6,{fill:on?'#0a241c':'#dce6ed','font-size':20,'font-weight':700});
    drawText(g,`${node.name} · OUTPUT`,0,44,{'font-size':10,fill:on?HIGH:'#a8b9c9','font-weight':700});return;
  }
  const op=node.name;
  if(op==='NOT') {g.append(el('path',{d:'M -38 -26 L 36.5 0 L -38 26 Z',...common}));}
  else if(op==='AND'||op==='NAND') {g.append(el('path',{d:'M -38 -27 H 3 A 35 27 0 0 1 3 27 H -38 Z',...common}));}
  else {g.append(el('path',{d:'M -39 -27 Q -21 0 -39 27 Q 12 31 38 0 Q 12 -31 -39 -27 Z',...common})); if(op==='XOR'||op==='XNOR')g.append(el('path',{d:'M -47 -27 Q -29 0 -47 27',fill:'none',stroke:on?HIGH:LOW,'stroke-width':2.2}));}
  if(['NOT','NAND','NOR','XNOR'].includes(op)) g.append(el('circle',{cx:41.5,cy:0,r:5,fill:DARK,stroke:on?HIGH:LOW,'stroke-width':2.2}));
  drawText(g,`${op} · ${on?'1':'0'}`,0,44,{'font-size':11,fill:on?HIGH:'#a8b9c9','font-weight':600});
}
export function drawDiagram(svg,netlist,layout,signals,output) {
  svg.replaceChildren(); const {positions,width,height}=layout;
  svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
  svg.setAttribute('aria-label',`Logic circuit; output ${output} = ${signals.output}. Green lines are high and gray lines are low.`);
  svg.append(el('title',{},`Live circuit output ${output} = ${signals.output}`));
  const nodeMap=Object.fromEntries(netlist.nodes.map(n=>[n.id,n]));
  // Draw wires first so signal routes remain beneath gate symbols.
  for(const [i,edge] of netlist.edges.entries()) {
    const from=nodeMap[edge.from],to=nodeMap[edge.to],fp=positions[from.id],tp=positions[to.id];
    const sx=outputX(from,fp),sy=fp.y,port=inputPort(to,tp,edge.port);
    const on=signals[from.id]===1;
    const mid=sx+(port.x-sx)*(.43+((i%3)-1)*.07);
    const path=el('path',{d:`M ${sx} ${sy} H ${mid} V ${port.y} H ${port.x}`,stroke:on?HIGH:LOW,'stroke-width':on?2.6:1.9,fill:'none','stroke-linejoin':'round','stroke-linecap':'round','data-signal':on?'1':'0'});
    path.append(el('title',{},`${from.name} → ${to.name}: ${on?'1':'0'}`));svg.append(path);
  }
  for(const node of netlist.nodes) {
    const p=positions[node.id],on=signals[node.id]===1;
    const g=el('g',{transform:`translate(${p.x} ${p.y})`,'data-node':node.id,'data-value':on?'1':'0'});
    g.append(el('title',{},`${node.name}: ${on?'HIGH (1)':'LOW (0)'}`));makeShape(g,node,on);svg.append(g);
  }
}
