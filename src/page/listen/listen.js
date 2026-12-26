// Listen: recordings to an editable draft, inside this browser. Each file becomes one
// track, so separated stems land on separate parts. The model runs in a worker.
const listenLimit=8*60,listenFiles=6,isDrums=name=>/(^|[^a-z])(drum|perc|beat|kit(?![a-z]))/i.test(name)&&!/(^|[^a-z])(no|without|minus)[^a-z]*drum|drumless/i.test(name);
let listening=null;
const isRecording=file=>/^audio\//.test(file.type||'')&&!/midi?/i.test(file.type)||/\.(wav|wave|mp3|flac|m4a|aac|ogg|opus|aif|aiff)$/i.test(file.name);
// The steady tempo and beat that the attacks agree on best: they should fall near beats,
// half beats and quarter beats, in that order. Returns BPM and the time of the first beat.
function findBeat(notes){
 const list=notes.map(n=>[n.start,Math.max(.1,n.strength)]),span=list.length?list.at(-1)[0]-list[0][0]:0;
 if(list.length<8||span<3)return {bpm:120,first:list[0]?.[0]??0,sure:false};
 const pull=(bpm,k)=>{let a=0,b=0,w=0;const f=2*Math.PI*bpm/60*k;for(const [t,v] of list){a+=v*Math.cos(f*t);b+=v*Math.sin(f*t);w+=v}return [Math.hypot(a,b)/w,Math.atan2(b,a)/f]};
 const score=bpm=>(pull(bpm,1)[0]+pull(bpm,2)[0]+pull(bpm,4)[0])*Math.exp(-.5*(Math.log2(bpm/110)/.9)**2);
 let best=0,bpm=120;const grid=Math.min(.25,6/span);
 for(let x=60;x<=190;x+=grid){const s=score(x);if(s>best){best=s;bpm=x}}
 for(let d=grid/2;d>.002;d/=2)for(const x of [bpm-d,bpm+d]){const s=score(x);if(s>best){best=s;bpm=x}}
 // Recorded music usually has a whole tempo. Take it when it fits as well.
 if(Math.abs(bpm-Math.round(bpm))<.25&&score(Math.round(bpm))>best*.985)bpm=Math.round(bpm);
 // Bar 1 starts with the first attack, placed exactly by the sixteenth grid all notes share.
 const step16=15/bpm,phase=pull(bpm,4)[1],from=list[0][0];
 return {bpm:+bpm.toFixed(2),first:Math.max(0,phase+Math.round((from-phase)/step16)*step16),sure:best>.9}
}
// A song in the form parseMidi returns, so the import panel handles both alike.
function listenSong(tracks,{bpm,first,clean=true,snap=false}){
 const division=480,us=Math.round(6e7/bpm),beat=60/bpm,lanes=[];let left=0;
 for(const [k,{name,notes,drums}] of tracks.entries()){
  const kept=notes.filter(n=>!clean||!n.doubt),loud=kept.map(n=>n.level).sort((a,b)=>a-b),top=loud[Math.floor(loud.length*.95)]??0;left+=notes.length-kept.length;
  const last=new Map(),events=[];
  for(const n of kept){
   let a=(n.start-first)/beat*division,b=(n.end-first)/beat*division;if(b<=0)continue;
   if(snap){a=Math.round(a/120)*120;b=Math.max(a+60,Math.round(b/60)*60)}
   a=Math.max(0,Math.round(a));b=Math.max(a+20,Math.round(b));
   const before=last.get(n.pitch);if(before){if(a<=before[0])continue;if(before[1]>=a)before[1]=a-1}
   const reason=n.doubt==='echo'?'may be an echo':n.doubt==='overtone'?'may be an overtone':n.strength<.42?'faint':null;
   const row=[a,b,n.pitch,Math.round(Math.max(25,Math.min(120,104+(n.level-top)*1.6))),{reason,sourceSeconds:+n.start.toFixed(3)}];
   last.set(n.pitch,row);events.push(row)
  }
  if(!events.length)continue;
  events.sort((x,y)=>x[0]-y[0]||x[2]-y[2]);
  lanes.push({track:k+1,channel:drums?9:k,title:name,program:null,controls:{},events,label:name+' · '+events.length+' notes'})
 }
 if(!lanes.some(l=>l.channel!==9))throw Error(lanes.length?'Add a recording of a melody. Drums need a lead beside them.':'No notes found. Try a recording of a single instrument.');
 return {format:1,division,us,tempos:[[0,us]],meters:[],lanes,names:['',...lanes.map(l=>l.title)],name:'',dropped:left?{'likely echoes and overtones':left}:{}}
}
function stopListening(){if(listening){for(const w of listening.workers)w.terminate();listening=null}}
async function listenTo(files,progress){
 stopListening();const job=listening={workers:[]};
 const beats=files.filter(f=>isDrums(f.name)).length;
 if(beats>1||files.length-beats>listenFiles)throw Error('Choose up to six recordings of melodic parts and one of drums.');
 const decoder=new (window.OfflineAudioContext||window.webkitOfflineAudioContext)(1,1,22050),code=URL.createObjectURL(new Blob([createEar+'\n'+hearDrums+'\n'+decodeDrums+`;
onmessage=async({data:{packed,sound,drums}})=>{try{if(drums)return postMessage({notes:decodeDrums(hearDrums(sound)),loud:null});const ear=createEar(packed),heard=await ear.hear(sound,x=>postMessage({x}));const loud=heard.loud.slice(0,heard.frames*88);postMessage({notes:ear.decode(heard,{echo:6}),loud},[loud.buffer])}catch(e){postMessage({error:e.message})}}`],{type:'text/javascript'}));
 const packed=Uint8Array.from(atob(earWeights),c=>c.charCodeAt(0)),done=files.map(()=>0),queue=files.map((f,i)=>i),tracks=[];
 try{
  const one=async()=>{
   for(let i;(i=queue.shift())!==undefined;){
    const file=files[i];if(file.size>200*1024*1024)throw Error(file.name+' is over 200 MB.');
    let audio;try{audio=await decoder.decodeAudioData(await file.arrayBuffer())}catch{throw Error(file.name+' could not be decoded by this browser. Try WAV or MP3.')}
    if(listening!==job)throw Error('Stopped.');
    if(audio.duration>listenLimit)throw Error(file.name+' is longer than eight minutes.');
    const sound=audio.getChannelData(0).slice();for(let c=1;c<audio.numberOfChannels;c++){const d=audio.getChannelData(c);for(let j=0;j<sound.length;j++)sound[j]+=d[j]}
    if(audio.numberOfChannels>1)for(let j=0;j<sound.length;j++)sound[j]/=audio.numberOfChannels;
    const worker=new Worker(code);job.workers.push(worker);
    const heard=await new Promise((resolve,reject)=>{
     worker.onmessage=({data})=>{if(data.x!==undefined){done[i]=data.x;progress(done.reduce((a,b)=>a+b)/files.length)}else if(data.error)reject(Error(data.error));else resolve(data)};
     worker.onerror=()=>reject(Error('The listener stopped unexpectedly.'));worker.postMessage({packed,sound,drums:isDrums(file.name)})
    });
    worker.terminate();tracks[i]={name:file.name.replace(/\.[^.]+$/,'').slice(0,60)||'Part '+(i+1),notes:heard.notes,loud:heard.loud,sound,drums:isDrums(file.name)}
   }
  };
  await Promise.all(Array.from({length:Math.min(files.length,Math.max(1,Math.min(3,(navigator.hardwareConcurrency||2)-1)))},one));
  return tracks
 }finally{URL.revokeObjectURL(code);if(listening===job)stopListening()}
}
