// Play, Rewind and the picture that follows the playhead.
function send(m){
 node?.port.postMessage(m);roomMoved();
 if(m.held&&preview?.node)preview.node.port.postMessage({held:m.held.map((v,i)=>v??preview.base[i])})
}
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
// Sizes of the canvases in CSS pixels. layout.js observes them, because asking for a size
// in the middle of a frame makes the browser lay out the whole page.
const canvasSizes=new Map();
// A canvas sized to its box, cleared and ready to draw in CSS pixels. Nothing while it is hidden.
function draw(id){
 let c=$(id),d=devicePixelRatio||1,[w,h]=canvasSizes.get(c)??[0,0];if(!w||!h)return [];
 if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
 let g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);return [g,w,h]
}
// Writes a property only when it changes. An equal write still costs style and layout.
function put(el,key,value){if(el[key]!==value)el[key]=value}
// Everything that follows the playhead: the readouts, the dials and the canvases.
function paint(t,values,l,r){
 beat=t;p=values;cursorAt(t);
 if(clip.tempos)put($('tempo'),'textContent',String(+tempoAt(t).toFixed(2)));
 $('bar').textContent=String(clip.bar+Math.floor(t/4)).padStart(3,'0')+'.'+(1+Math.floor(t%4))+'.'+String(Math.floor(t%1*480)).padStart(3,'0');
 meters.forEach((e,i)=>e.style.width=Math.max(0,100+40*Math.log10(.00001+(i?r:l)))+'%');
 knobs.forEach(([box,input,button,output,dial],k)=>{
  const v=Math.round(p[k]),taken=held[k]!==null;
  dial.style.setProperty('--v',p[k]*2.7+'deg');put(output,'value',v+'%');if(!taken||!playing)put(input,'value',String(v));put(input,'ariaValueText',input.value+'%');
  box.classList.toggle('held',taken);put(button,'textContent',taken?'Release':auto?'Score':'Hold')
 });
 arrangement(); drawScope(p[0]/100)
}
// A picture of the lead cartridge's waveform, five traces deep. Morph, from 0 to 1, bends it.
// Each shape gives a height for a phase a and a trace z, 0 at the front.
const tau=6.283185,shapes={
 bell:(a,z,m)=>50+z*2-29*Math.sin(a+(.75+2.1*m)*Math.sin(a*2.01)),
 pulse:(a,z,m)=>46+z*2+(a/tau%1>1-(.17+.31*m)?-25:25),
 prism:(a,z,m)=>{const u=a/tau*(1+z*m*.014);return 42+z*5-31*(2*(u%1)-1)},
 table:(a,z,m)=>{
  const x=.76*Math.sin(a)+.15*Math.sin(2*a)+.09*Math.sin(5*a);let y=0;
  for(let j=1;j<=16;j+=2)y+=1.02*Math.sin(j*a)/j*(1-j/17);
  return 48+z*4-38*(x+(y-x)*m)
 }};
function drawScope(morph){
 const [g,w,h]=draw('scope'),shape=shapes[currentCart().id]??shapes.table;if(!g)return;
 g.scale(1,h/100);g.strokeStyle='#393349';g.beginPath();g.moveTo(0,50);g.lineTo(w,50);g.stroke();
 for(let z=4;z>=0;z--){
  g.beginPath();for(let i=0;i<=w;i+=2)g.lineTo(i,shape(i*4*Math.PI/w+.08*z,z,morph));
  g.strokeStyle=z?'#9d7cdb55':'#86f1cd';g.lineWidth=z?1:2;g.stroke()
 }
}
// The options Play sends to the processor. The QA renderer uses the same function. The room is
// made from songOptions, so it is added after.
function songOptions(){return {silk:silkState(),polish:{...polish},bpm:bpm(),frozen,mix:mixLevels(),notes:performed(notes),curves,held,auto,tone:currentCart().id,...clip.tempos&&{tempos:clip.tempos},...sampledPlay(),...modeledPlay()}}
function mainOptions(){return {...songOptions(),...roomPlay()}}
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
 node=engineNode(ctx,{...mainOptions(),lite:slowDevice(),live:true});playedBefore([]);stemsSent=new Map([...stemsReady].filter(([k])=>freezes(k)&&stemFits(k)));roomStarted();if(beat)send({seek:beat});
 node.port.onmessage=e=>{if(e.data.blood)return bloodFailed(e.data);if(playing){
  // A hidden page keeps its place and draws nothing.
  if(document.hidden)[beat,p]=e.data;else paint(...e.data);
  strained(e.data[6]);
  followRecording(e.data[0],e.data[5])}};
 speaker=ctx.createGain();speaker.gain.value=trim;node.connect(speaker);monitor=ctx.createGain();speaker.connect(monitor);monitor.connect(ctx.destination);levelRecording()
 }
 if(playing){await ctx.suspend();playing=false;paint(beat,p,0,0)}else{await ctx.resume();playing=true}
 $('status').textContent='Drag to take control. Release a knob to return it to the score. ';showPlaying()
 }catch(e){$('status').textContent='Audio unavailable. Open in a current browser on localhost. '+e.message}finally{$('play').disabled=false}
}
$('play').onclick=toggle;$('reset').onclick=()=>{send({reset:true});paint(0,targets(0),0,0)};
