// The six performance controls: the score each one follows, the dials that take over and the editor for the score.
function edit(){ $('score').value='{\n'+names.map((n,i)=>'  "'+n+'": '+JSON.stringify(curves[i])).join(',\n')+'\n}' }
function validateScore(obj){
 let next=names.map(n=>obj?.[n]);
 if(!obj||typeof obj!=='object'||Object.keys(obj).length!==6||!next.every(c=>Array.isArray(c)&&c.length>=2&&c.length<=128&&c.every(point=>Array.isArray(point)&&point.length===2)&&c[0][0]===0&&c.at(-1)[0]===32&&c.every(([t,v],i)=>Number.isFinite(t)&&Number.isFinite(v)&&v>=0&&v<=100&&(!i||c[i-1][0]<t))))throw Error('Use all six controls with ascending beats from 0 to 32, values 0–100.');
 return structuredClone(next)
}
function apply(obj){
 const next=validateScore(obj);controlCheckpoint();curves=next;held.fill(null);auto=true;frozen=null;send({curves,held,auto});edit();$('auto').textContent='Pause moves';$('msg').textContent='Score applied';if(!playing)paint(beat,targets(beat),0,0)
}
function curveValues(b){return curves.map(c=>{let i=c.findIndex(q=>q[0]>b);if(i<1)i=c.length-1;let [a,x]=c[i-1],[d,y]=c[i];return x+(y-x)*(b-a)/(d-a)})}
function targets(b){return (frozen??curveValues(b)).map((v,k)=>held[k]??v)}
function hold(k,v,gesture){if(!Number.isInteger(k)||k<0||k>5||!(v===null||Number.isFinite(v)&&v>=0&&v<=100))throw Error('Invalid control');if(held[k]===v)return;controlCheckpoint(gesture);held[k]=v;send({held});if(!playing)paint(beat,targets(beat),0,0)}
// 41 ticks over 270 degrees, every fifth one longer. One path for each kind keeps two dozen dials light.
const scale=(()=>{
 const ticks=(long,end)=>Array.from({length:41},(_,i)=>i).filter(i=>i%5===0===long).map(i=>{
  const a=(i*6.75-135)*Math.PI/180,at=r=>(50+r*Math.sin(a)).toFixed(3)+' '+(50-r*Math.cos(a)).toFixed(3);return 'M'+at(43)+'L'+at(end)}).join('');
 return '<svg class="scale" viewBox="0 0 100 100" aria-hidden="true"><path d="'+ticks(false,46)+'" stroke="#85919e"/><path d="'+ticks(true,49)+'" stroke="#e1ebf3" stroke-width="1.6"/></svg>'
})();
// A machined dial over a hidden range input. Drag up or down to turn, with Shift for
// fine steps, or double-click to go home. set receives whole numbers from 0 to 100.
function turnable(face,input,{set,done,home,grab=()=>{}}){
 const to=v=>set(Math.max(0,Math.min(100,Math.round(v))));
 face.innerHTML=scale;
 face.onpointerdown=e=>{
  if(e.button!==0||input.disabled)return;
  e.preventDefault();input.focus();grab();face.setPointerCapture(e.pointerId);
  let y=e.clientY,v=+input.value;
  face.onpointermove=m=>{v=Math.max(0,Math.min(100,v+(y-m.clientY)*(m.shiftKey?.15:.7)));y=m.clientY;to(v)};
  face.onpointerup=face.onpointercancel=()=>{face.onpointermove=face.onpointerup=face.onpointercancel=null;done()}
 };
 face.ondblclick=()=>{if(input.disabled)return;grab();to(home());done()}
}
const knobs=names.map((n,k)=>{
 const box=document.createElement('label');box.innerHTML='<small id="knob'+k+'">'+n+'</small><div class="dial">'+scale+'</div><input type="range" aria-label="'+n+'" min="0" max="100"><output aria-hidden="true"></output><button type="button" id="knobMode'+k+'" aria-labelledby="knobMode'+k+' knob'+k+'">Score</button>';
 $('rack').append(box);
 const [input,button,output,dial]=['input','button','output','.dial'].map(q=>box.querySelector(q));let gesture;
 input.oninput=()=>hold(k,+input.value,gesture??={});input.onchange=input.onblur=()=>gesture=null;
 button.onclick=()=>hold(k,held[k]===null?Math.round(p[k]):null);
 // Turning starts from the score's value, not the last one held. Double-click follows the score again.
 dial.onpointerdown=e=>{
  const y=e.clientY,v=p[k],turn={};dial.setPointerCapture(e.pointerId);
  dial.onpointermove=m=>{input.value=Math.max(0,Math.min(100,Math.round(v+(y-m.clientY)*(m.shiftKey?.2:.8))));hold(k,+input.value,turn)};
  dial.onpointerup=dial.onpointercancel=()=>dial.onpointermove=null
 };
 dial.ondblclick=()=>hold(k,null);
 return [box,input,button,output,dial]
}),meters=document.querySelectorAll('.meter i');
$('auto').onclick=()=>{controlCheckpoint();auto=!auto;frozen=auto?null:curveValues(beat);send({auto,frozen});$('auto').textContent=auto?'Pause moves':'Resume moves';paint(beat,p,0,0)};
$('release').onclick=()=>{if(!held.some(v=>v!==null))return;controlCheckpoint();held.fill(null);send({held});if(!playing)paint(beat,targets(beat),0,0)};
$('apply').onclick=()=>{try{apply(JSON.parse($('score').value))}catch(e){$('msg').textContent=e.message}};
$('restore').onclick=()=>apply(demo);
