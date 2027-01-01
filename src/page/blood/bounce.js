// Renders the arrangement to files that line up sample by sample. The Render panel and
// tools/render.mjs both call renderArrangement, and the room that plays live is made from
// the same dry parts.
//
// What each file is:
//  mix   what Play gives, with Mute, Solo, Boost and the room.
//  stem  one part as it enters the mixer: its level, its automation and the synth's own
//        effects. No Boost, no pedal, no room. A muted part has no stem.
//  room  what the room gives back for all its sends, and nothing else.
// The stems and the room add up to the raw sum x. With Boost off the mix is .92*tanh(x),
// for each sample and side. With Boost on, its stages work on the parts before and after
// they are added, so no sum of files gives the mix.
//
// Every file starts at the same sample, lead silent frames before bar 1, and is equally long.
// The form 'song' plays once and lets the sound die away. 'loop' is one exact pass, with
// the end of the pass before it still ringing at the start, as it is when the song goes round.
function renderFrame({rate=48000,form='song',lead=0,tail=6}={}){
 if(form!=='song'&&form!=='loop')throw Error('The form is song or loop.');
 if(!(lead>=0&&lead<=30)||!(tail>=0&&tail<=60))throw Error('The lead-in can be 0 to 30 seconds and the tail 0 to 60.');
 const song=Math.round(clipSeconds()*rate);if(form==='loop')lead=tail=0;
 const before=Math.round(lead*rate),after=Math.round(tail*rate);
 return {rate,form,lead:before,song,tail:after,frames:before+song+after}
}
// Runs the engine once, faster than real time. It throws away skip frames, puts lead silent
// ones in front and fades out over the last fade frames. It runs in a worker.
function runEngine(Engine,{options,skip=0,lead=0,frames,fade=0},tell=()=>{}){
 const engine=new Engine({processorOptions:options}),left=new Float32Array(frames),right=new Float32Array(frames),out=[[new Float32Array(128),new Float32Array(128)]],total=skip+frames-lead;
 for(let i=0;i<total;i+=128){
  const on=engine.process([],out);if(engine.port.wrong)throw Error(engine.port.wrong);
  const from=Math.max(0,skip-i),n=Math.min(128,total-i);
  if(from<n){const at=lead+i+from-skip;left.set(out[0][0].subarray(from,n),at);right.set(out[0][1].subarray(from,n),at)}
  if(!on)break;if(i%32768===0)tell(i/total)
 }
 for(let i=Math.max(0,frames-fade);i<frames;i++){const g=(frames-i-1)/fade;left[i]*=g;right[i]*=g}
 return {left,right}
}
// Does a list of runs in up to three workers. Each result is the same whichever worker had it.
async function runEngines(rate,runs,{progress=()=>{},signal}={}){
 if(!runs.length)return [];if(signal?.aborted)throw Error('Stopped.');
 const url=URL.createObjectURL(new Blob([$('engine').textContent+'\n'+runEngine+`
let Engine=null;
onmessage=({data:{rate,run}})=>{try{
 Engine??=createLoom(rate,class{port={postMessage(m){if(m?.error)this.wrong=m.error}}},()=>{});
 const made=runEngine(Engine,run,x=>postMessage({x}));postMessage({made},[made.left.buffer,made.right.buffer])
}catch(e){postMessage({error:e.message})}}`],{type:'text/javascript'})),out=[],shares=runs.map(()=>0),workers=[];
 const tell=(i,x)=>{shares[i]=x;progress(shares.reduce((a,b)=>a+b,0)/runs.length)};
 let next=0,stop;
 const work=()=>new Promise((done,fail)=>{
  const worker=new Worker(url);workers.push(worker);let i;
  const give=()=>{i=next++;if(i<runs.length)worker.postMessage({rate,run:runs[i]});else done()};
  worker.onmessage=({data})=>{if(data.x!==undefined)tell(i,data.x);else if(data.error)fail(Error(data.error));else{out[i]=data.made;tell(i,1);give()}};
  worker.onerror=()=>fail(Error('The renderer stopped.'));give()
 });
 try{
  const halted=new Promise((_,fail)=>signal?.addEventListener('abort',stop=()=>fail(Error('Stopped.'))));
  await Promise.race([halted,Promise.all(Array.from({length:Math.min(runs.length,3,Math.max(1,(globalThis.navigator?.hardwareConcurrency||2)-1))},work))]);return out
 }finally{for(const w of workers)w.terminate();URL.revokeObjectURL(url);signal?.removeEventListener('abort',stop)}
}
// Waits for work that has no way to stop, such as a download. Stopping ends the wait at once.
async function orStop(work,signal){
 if(signal?.aborted)throw Error('Stopped.');let stop;
 try{return await Promise.race([work,new Promise((_,fail)=>signal?.addEventListener('abort',stop=()=>fail(Error('Stopped.'))))])}finally{signal?.removeEventListener('abort',stop)}
}
// Every part with a modeled row is rendered once, ahead of time, and the mix, its stem and the
// room all use that. This is the one way to ask for it, whatever kind of row it is:
// {left,right,rate,gain}, from the first bar, with its tail. makeStem picks the renderer.
// Null means the engine plays the part itself: a synth, a sampled instrument, or the synth
// that stands in while the piano module is missing.
async function partStem(k,rate,{signal,progress}={}){
 if(!modeled[k]||isPiano(modeled[k])&&!pianoModule)return null;
 return stemOption(k,await makeStem(k,rate,{signal,progress,asked:true}))
}
// The take, the sounds and the automation as they are now, without what is rendered ahead.
// songOptions is what Play sends, so nothing the song gains later can be missing here.
function bounceBase(frame){
 // Settings are copied, so an edit during a render cannot reach it. Recordings are large and never change.
 const {stems,pianos,samples,...live}=songOptions(),song=structuredClone(live),loop=frame.form==='loop',end=loop?32:32+(frame.tail/frame.rate+1)*tempoAt(31.99)/60;
 return {song:{...song,duration:end,once:!loop,curves:loop?song.curves:song.curves.map(c=>[...c,[end,c.at(-1)[1]]])},
  samples:samples&&{routes:structuredClone(samples.routes),load:samples.load}}
}
// Everything a render reads from the page while it works. It differs when someone edits meanwhile.
const songMark=({song,samples})=>JSON.stringify([song,samples?.routes,modeledSaved(),!!pianoModule,roomSaved(),clip.title,original]);
const only=(list,k)=>list.map((x,i)=>i===k?x:null);
// Everything the engine needs to play part k alone and dry. ahead holds the parts from partStem.
function dryOptions({song,samples},k,ahead){
 // Without Boost the drums share their voices and their noise with the V4 synths, so the
 // others play too, unheard. That gives the very samples that are in the mix.
 const {polish,...rest}=song,route=samples?.routes[k],shared=k===6&&!polish.power&&!route&&!modeled[6];
 return {...rest,raw:true,mix:Array.from({length:7},(_,i)=>+(i===k)),notes:shared?song.notes:song.notes.filter(n=>n[4]===k),
  // Of Boost only the drums are left: it plays its own.
  ...k===6&&polish?.power&&{polish:{power:true,kit:polish.kit}},
  ...shared?samples&&{samples}:route&&{samples:{routes:only(samples.routes,k),load:{[route.id]:samples.load[route.id]}}},
  ...shared?ahead&&{stems:ahead}:ahead?.[k]&&{stems:{[k]:ahead[k]}}}
}
const runOf=(frame,options)=>({options,skip:frame.form==='loop'?frame.song:0,lead:frame.lead,frames:frame.frames,fade:frame.form==='loop'?0:Math.round(.025*frame.rate)});
// Gives {frame, title, boost, take, files, skipped, missing, room, raw}. files hold planar audio: {id,kind,part,name,left,right}.
// want says which files: {mix,stems,room}. check adds raw, the sum inside the mixer before its last
// stages, to measure the stems against.
// strict stops before rendering when an instrument or the room is not available. Otherwise the
// synth plays or the room stays out, and missing says so.
async function renderArrangement({mix=true,stems=false,room=false,check=false,strict=false,...shape}={},{progress=()=>{},signal}={}){
 const frame=renderFrame(shape),{rate}=frame;if(rate!==44100&&rate!==48000)throw Error('Choose 44100 or 48000 for the sample rate.');
 const stopped=()=>{if(signal?.aborted)throw Error('Stopped.')},missing=[];
 const say=(x,text)=>{stopped();progress(x,text)};say(0,'Getting the instruments ready');
 await orStop(syncModeled(),signal);for(const name of [...await orStop(sampledSettled(),signal),...lostPianos()])missing.push({kind:'instrument',name});
 if(strict&&missing.length)throw Error(missing.map(m=>m.name).join(', ')+(missing.length>1?' are':' is')+' not available here.');
 const levels=mixLevels(),base=bounceBase(frame),mark=songMark(base),title=clip.title,boost=!!polish.power,take=original?'original':'draft',names=parts.map((_,k)=>partName(k)),used=new Set(base.song.notes.map(n=>n[4])),places=roomUsed()?{id:roomSend.id,sends:roomSend.sends.slice()}:null;
 const heard=[0,1,2,3,4,5,6].filter(k=>used.has(k)&&levels[k]),skipped=[0,1,2,3,4,5,6].filter(k=>!heard.includes(k)).map(k=>({part:mixLanes[k],why:used.has(k)?'muted':'no notes'}));
 const ahead={};for(const k of heard){say(.02,'Rendering '+names[k]);try{const made=await partStem(k,rate,{signal,progress:x=>progress(.02,'Rendering '+names[k]+' · '+Math.floor(100*x)+'%')});if(made)ahead[k]=made}catch(e){stopped();if(e.stale)throw Error('The song changed while it was being rendered. Render it again.');if(strict||e.stopped)throw e;missing.push({kind:'instrument',name:names[k],why:e.message})}}
 const rows={},wet=places?heard.filter(k=>places.sends[k]>0):[];
 if(mix||room||check)for(const [i,k] of wet.entries())try{rows[k]=await roomWet(k,rate,{made:ahead[k],signal,progress:x=>say(.05+.35*(i+x)/wet.length,'Rendering the room · '+names[k])})}
  catch(e){stopped();if(strict)throw e;missing.push({kind:'room',name:catalogList.rooms.find(r=>r.id===places.id).name,why:e.message});for(const k in rows)delete rows[k];break}
 // Parts and the room are made one after another, so an edit in between would mix two versions of the song.
 if(songMark(bounceBase(frame))!==mark)throw Error('The song changed while it was being rendered. Render it again.');
 const returned=Object.keys(rows).length?{room:{rows,sends:places.sends}}:{},whole={...base.song,...base.samples&&{samples:base.samples},...Object.keys(ahead).length&&{stems:ahead},...returned};
 const files=[],runs=[],add=(file,options)=>{files.push(file);runs.push(runOf(frame,options))};
 if(mix)add({id:'mix',kind:'mix',name:'Mix'},whole);
 if(stems)for(const k of heard)add({id:k+1+'-'+mixLanes[k],kind:'stem',part:mixLanes[k],name:names[k]},dryOptions(base,k,ahead));
 // The return alone is the same engine with nobody playing.
 if(room&&returned.room)add({id:'room',kind:'room',name:'Room'},{...base.song,polish:undefined,notes:[],raw:true,...returned});
 if(check)runs.push(runOf(frame,{...whole,raw:true}));
 const made=await runEngines(rate,runs,{signal,progress:x=>say(.4+.45*x,'Rendering')});
 return {frame,title,boost,take,files:files.map((f,i)=>({...f,...made[i]})),...check&&{raw:made[files.length]},skipped,missing,room:returned.room?places:null}
}
// Measures a file and draws its sheet.
const measureFile=(file,{rate,form},title,how)=>measureRender({L:file.left,R:file.right,rate,title:title+' · '+file.name+(form==='loop'?' · loop':'')},how);
// What a person should know about a file, in plain words. An empty list is a good sign.
function renderNotes(m,{kind,part},{form}){
 const notes=[],dB=x=>x.toFixed(1)+' dB';
 if(m.lufs===null&&m.samplePeak===null)return ['This file is silent.'];
 if(m.broken)notes.push('It holds '+m.broken+' broken sample'+(m.broken>1?'s':'')+'.');
 if(m.samplePeak>0)notes.push(kind==='mix'?'It goes '+dB(m.samplePeak)+' over full scale and is cut off there.':'It peaks '+dB(m.samplePeak)+' over full scale. This file keeps that, but turn it down before you save it as 24 or 16 bits.');
 else if(m.truePeak>0)notes.push('Its true peak is '+dB(m.truePeak)+' over full scale, so some players may distort.');
 if(form==='loop'&&m.seam&&!m.seam.ok)notes.push('The loop may click where it starts again.');
 // The first instant of a hard snare is as steep as a click, and alone it has nothing to hide it.
 if(m.clicks.length&&part!=='drums')notes.push(m.clicks.length+' possible click'+(m.clicks.length>1?'s':'')+', the first at '+m.clicks[0].at.toFixed(2)+' s.');
 return notes
}
// A WAV file: 24-bit for the mix, and 32-bit float for the parts, which may pass full scale.
function waveFile({left,right,kind},rate){
 const float=kind!=='mix',size=float?4:3,head=float?58:44,bytes=left.length*2*size,buffer=new ArrayBuffer(head+bytes),v=new DataView(buffer);
 const text=(p,s)=>{for(let i=0;i<s.length;i++)v.setUint8(p+i,s.charCodeAt(i))};
 text(0,'RIFF');v.setUint32(4,head-8+bytes,true);text(8,'WAVEfmt ');v.setUint32(16,float?18:16,true);
 v.setUint16(20,float?3:1,true);v.setUint16(22,2,true);v.setUint32(24,rate,true);v.setUint32(28,2*size*rate,true);v.setUint16(32,2*size,true);v.setUint16(34,8*size,true);
 if(float){text(38,'fact');v.setUint32(42,4,true);v.setUint32(46,left.length,true)}
 text(head-8,'data');v.setUint32(head-4,bytes,true);let at=head;
 for(let i=0;i<left.length;i++)for(const x of [left[i],right[i]])if(float){v.setFloat32(at,x,true);at+=4}else{const y=Math.round(8388607*Math.max(-1,Math.min(1,x)));v.setUint8(at++,y);v.setUint8(at++,y>>8);v.setUint8(at++,y>>16)}
 return buffer
}
// One zip with files stored as they are: [{name, bytes}]. Its dates are fixed, so the same files give the same zip.
function zipFiles(list){
 const table=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^n>>>1:n>>>1;return n}),sum=b=>{let c=~0;for(let i=0;i<b.length;i++)c=table[(c^b[i])&255]^c>>>8;return ~c>>>0};
 const parts=[],index=[];let at=0;
 const row=(central,name,b,crc,offset)=>{
  const h=new Uint8Array((central?46:30)+name.length),v=new DataView(h.buffer);v.setUint32(0,central?0x02014b50:0x04034b50,true);
  const p=central?6:4;if(central)v.setUint16(4,20,true);v.setUint16(p,20,true);v.setUint16(p+2,0x800,true);v.setUint16(p+8,33,true);
  v.setUint32(p+10,crc,true);v.setUint32(p+14,b.length,true);v.setUint32(p+18,b.length,true);v.setUint16(p+22,name.length,true);
  if(central)v.setUint32(42,offset,true);h.set(name,central?46:30);return h
 };
 for(const f of list){const name=new TextEncoder().encode(f.name),b=new Uint8Array(f.bytes),crc=sum(b),h=row(false,name,b,crc);index.push(row(true,name,b,crc,at));parts.push(h,b);at+=h.length+b.length}
 const end=new Uint8Array(22),v=new DataView(end.buffer),size=index.reduce((n,h)=>n+h.length,0);
 v.setUint32(0,0x06054b50,true);v.setUint16(8,list.length,true);v.setUint16(10,list.length,true);v.setUint32(12,size,true);v.setUint32(16,at,true);
 return new Blob([...parts,...index,end],{type:'application/zip'})
}
// What a render was and how each file measures, as plain data for report.json.
function renderReport({frame,title,boost,take,files,skipped,missing,room},measured){
 const place=room&&catalogList.rooms.find(r=>r.id===room.id);
 return {format:'MIDImancy render',version:1,title,revision:revision(),take,...frame,seconds:frame.frames/frame.rate,
  room:place?{id:place.id,name:place.name,...place.credit&&{credit:place.credit},sends:Object.fromEntries(mixLanes.map((n,k)=>[n,room.sends[k]]))}:null,
  relation:boost?'stems + room = the parts before Boost. Boost is on, so the mix is not a sum of the files.':'mix = 0.92*tanh(stems + room)',
  files:files.map((f,i)=>{const {sheet,...m}=measured[i];return {id:f.id,file:renderPath(f),kind:f.kind,...f.part&&{part:f.part},instrument:f.name,format:f.kind==='mix'?'24-bit':'32-bit float',...m,notes:renderNotes(m,f,frame)}}),skipped,missing}
}
const renderPath=f=>(f.kind==='stem'?'stems/':'')+f.id+'.wav';
