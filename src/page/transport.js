function send(m){
 node?.port.postMessage(m);
 if(m.held&&preview?.node)preview.node.port.postMessage({held:m.held.map((v,i)=>v??preview.base[i])})
}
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
const scale='<svg class="scale" viewBox="0 0 100 100" aria-hidden="true">'+Array.from({length:41},(_,i)=>'<path transform="rotate('+(i*6.75-135)+' 50 50)" d="M50 7V'+(i%5?4:1)+'" stroke="'+(i%5?'#85919e':'#e1ebf3')+'" stroke-width="'+(i%5?1:1.6)+'"/>').join('')+'</svg>';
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
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const knobs=names.map((n,k)=>{
 let box=document.createElement('label');box.innerHTML='<small id="knob'+k+'">'+n+'</small><div class="dial">'+scale+'</div><input type="range" aria-label="'+n+'" min="0" max="100"><output aria-hidden="true"></output><button type="button" id="knobMode'+k+'" aria-labelledby="knobMode'+k+' knob'+k+'">Score</button>';
 $('rack').append(box);let s=box.querySelector('input'),b=box.querySelector('button');let gesture;s.oninput=()=>hold(k,+s.value,gesture??={});s.onchange=s.onblur=()=>gesture=null;b.onclick=()=>hold(k,held[k]===null?Math.round(p[k]):null);
 return [box,s,b,box.querySelector('output')]
})
function draw(id){
 let c=$(id),d=devicePixelRatio||1,w=c.clientWidth,h=c.clientHeight;
 if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
 let g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);return [g,w,h]
}
function paint(t,values,l,r){
 beat=t;p=values;cursorAt(t);
 if(clip.tempos)$('tempo').textContent=+tempoAt(t).toFixed(2);
 $('bar').textContent=String(clip.bar+Math.floor(t/4)).padStart(3,'0')+'.'+(1+Math.floor(t%4))+'.'+String(Math.floor(t%1*480)).padStart(3,'0');
 document.querySelectorAll('.meter i').forEach((e,i)=>e.style.width=Math.max(0,100+40*Math.log10(.00001+(i?r:l)))+'%');
 knobs.forEach(([box,s,b,o],k)=>{let v=Math.round(p[k]);box.style.setProperty('--v',p[k]*2.7+'deg');o.value=v+'%';if(held[k]===null||!playing)s.value=v;s.ariaValueText=s.value+'%';box.classList.toggle('held',held[k]!==null);b.textContent=held[k]!==null?'Release':auto?'Score':'Hold'});
 arrangement();
 let [g,w,h]=draw('scope');if(!w||!h)return;const waveform=currentCart().id;g.scale(1,h/100);g.strokeStyle='#393349';g.beginPath();g.moveTo(0,50);g.lineTo(w,50);g.stroke();
 for(let z=4;z>=0;z--){let m=p[0]/100;g.beginPath();for(let i=0;i<=w;i+=2){let a=i*4*Math.PI/w+.08*z,x=.76*Math.sin(a)+.15*Math.sin(2*a)+.09*Math.sin(5*a),y=0;for(let j=1;j<=16;j+=2)y+=1.02*Math.sin(j*a)/j*(1-j/17);if(waveform==='bell')g.lineTo(i,50+z*2-29*Math.sin(a+(.75+2.1*m)*Math.sin(a*2.01)));
 else if(waveform==='pulse')g.lineTo(i,46+z*2+(a/6.283185%1>1-(.17+.31*m)?-25:25));
 else if(waveform==='prism'){let u=(a/6.283185)*(1+z*m*.014);g.lineTo(i,42+z*5-31*(2*(u%1)-1))}else g.lineTo(i,48+z*4-38*(x+(y-x)*m))}g.strokeStyle=z?'#9d7cdb55':'#86f1cd';g.lineWidth=z?1:2;g.stroke()}
}
// The options Play sends to the processor. The QA renderer uses the same function.
function mainOptions(){return {silk:silkState(),polish:{...polish},bpm:bpm(),frozen,mix:parts.map((_,i)=>+audible(i)),notes:performed(notes),curves,held,auto,tone:currentCart().id,...clip.tempos&&{tempos:clip.tempos},...sampledPlay()}}
// Sleep, a phone call or the browser can stop the sound without the button. Follow it.
let speaker=null,monitor=null,trim=1;
function followAudio(){
 const now=ctx;
 now.onstatechange=()=>{
  if(ctx!==now||$('play').disabled||playing===(now.state==='running'))return;
  playing=!playing;showPlaying();if(!playing){paint(beat,p,0,0);$('status').textContent='The sound was interrupted. Press Play to continue.'}
 }
}
function showPlaying(){$('play').textContent=playing?'Ⅱ Pause':'▶ Play';if(trial!==null)previewControls()}
// Level of the speakers only. Exports and saved sessions never use it.
function trimOutput(v){trim=v;if(ctx&&speaker)speaker.gain.setTargetAtTime(v,ctx.currentTime,.02)}
async function toggle(){
 stopPreview();
 $('play').disabled=true;
 try{
 if(!node){
 ctx=new AudioContext();followAudio();await ctx.resume();await loadEngine(ctx);
 node=engineNode(ctx,{...mainOptions(),lite:slowDevice()});playedBefore([]);
 node.port.onmessage=e=>{if(playing){paint(...e.data);followRecording(e.data[0],e.data[5])}};
 speaker=ctx.createGain();speaker.gain.value=trim;node.connect(speaker);monitor=ctx.createGain();speaker.connect(monitor);monitor.connect(ctx.destination);levelRecording()
 }
 if(playing){await ctx.suspend();playing=false;paint(beat,p,0,0)}else{await ctx.resume();playing=true}
 $('status').textContent='Drag to take control. Release a knob to return it to the score. ';showPlaying()
 }catch(e){$('status').textContent='Audio unavailable. Open in a current browser on localhost. '+e.message}finally{$('play').disabled=false}
}
$('play').onclick=toggle;$('reset').onclick=()=>{send({reset:true});paint(0,targets(0),0,0)};
$('auto').onclick=()=>{controlCheckpoint();auto=!auto;frozen=auto?null:curveValues(beat);send({auto,frozen});$('auto').textContent=auto?'Pause moves':'Resume moves';paint(beat,p,0,0)};
$('release').onclick=()=>{if(!held.some(v=>v!==null))return;controlCheckpoint();held.fill(null);send({held});if(!playing)paint(beat,targets(beat),0,0)};
$('apply').onclick=()=>{try{apply(JSON.parse($('score').value))}catch(e){$('msg').textContent=e.message}};
$('restore').onclick=()=>apply(demo);
