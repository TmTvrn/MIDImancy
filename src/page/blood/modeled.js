// Which parts play a modeled instrument. A piano row is the one validPiano describes,
// plus frozen when the part should play from a stem. Pianos play live when the computer
// can keep up. The session keeps the rows, never the audio.
const modeled=Array(7).fill(null),modeledWatch=[];
const modeledSaved=()=>modeled.some(Boolean)?structuredClone(modeled):null;
const pianoRow=r=>({id:r.id,preset:r.preset,room:r.room,mix:r.mix,gain:r.gain,touch:r.touch,knobs:{...r.knobs},...r.frozen&&{frozen:true}});
const freshPiano=id=>({id,preset:pianoBank.find(p=>p.id===id).preset,room:1,mix:null,gain:0,touch:1,knobs:{}});
const isPiano=r=>!!r&&pianoBank.some(p=>p.id===r.id);
// A part has one instrument, and the drum part has no piano.
const validModeled=(a,samples)=>Array.isArray(a)&&a.length===7&&Array.from(a).every((r,k)=>r===null||k!==6&&!samples?.[k]&&validPiano(r)&&(r.frozen===undefined||r.frozen===true));
const modeledName=k=>pianoBank.find(p=>p.id===modeled[k].id).name;
// The compiled module, once it has arrived, or the reason it could not.
let pianoModule=null,pianoTrouble='';
const pianoReady=k=>isPiano(modeled[k])&&!!pianoModule&&(k||trial===null);
// The pedals an imported clip has, in the numbers the engine uses.
function pedalCurves(k){
 const c=clip.controls?.[k],out={};
 for(const [name,cc] of [['sustain',64],['sostenuto',66],['soft',67]])if(c?.[name])out[cc]=c[name];
 return out
}
// Rendered stems by part: {key, left, right, rate}. stemsSent is what the running engine has.
const stemsReady=new Map(),strain=new Set();let stemsSent=new Map(),stemJob=null,stemTimer=0;
const freezes=k=>pianoReady(k)&&(!!modeled[k].frozen||strain.has(k));
// What a stem was made from. A part whose notes, pedals, tempo or sound moved needs a new one.
const stemKey=(k,rate)=>{const {frozen,gain,...row}=modeled[k];return JSON.stringify([row,rate,clip.us,clip.imported,clip.tempos,performed(notes).filter(n=>n[4]===k),pedalCurves(k)])};
const stemRate=()=>ctx?.sampleRate??48000;
const stemFits=(k,rate=stemRate())=>stemsReady.get(k)?.key===stemKey(k,rate);
const stemOption=k=>{const {left,right,rate}=stemsReady.get(k);return {left,right,rate,gain:modeled[k].gain}};
function modeledPlay(rate){
 if(!pianoModule||!modeled.some(Boolean))return {};
 const live=[],stems={};
 for(let k=0;k<7;k++){const held=freezes(k)&&stemFits(k,rate);live.push(pianoReady(k)&&!held?pianoRow(modeled[k]):null);if(held)stems[k]=stemOption(k)}
 return {pianos:{module:pianoModule,routes:live,pedals:modeled.map((r,k)=>r&&pedalCurves(k))},...Object.keys(stems).length&&{stems}}
}
// Tells the running engine. A stem is large, so only a new one goes.
function sendModeled(){
 if(!node)return;
 const {pianos,stems={}}=modeledPlay(),change={};
 for(let k=0;k<7;k++){const has=stems[k]?stemsReady.get(k):null;if((stemsSent.get(k)??null)!==has){change[k]=stems[k]??null;if(has)stemsSent.set(k,has);else stemsSent.delete(k)}}
 send({...(pianos||pianoModule)&&{pianos:pianos??{routes:Array(7).fill(null)}},...Object.keys(change).length&&{stems:change}})
}
const drawModeled=()=>{for(const f of modeledWatch)f()};
async function syncModeled(){
 if(modeled.some(isPiano)&&!pianoModule&&!pianoTrouble){
  try{pianoModule=(await bloodModule('piano')).module}catch(e){pianoTrouble=e.message;$('status').textContent=e.message+' The synths play instead.'}
  // The notes change too: a piano takes the pedals, a synth takes longer notes.
  if(pianoModule)send({notes:performed(notes)})
 }
 sendModeled();scoreMoved();drawModeled()
}
function setModeled(part,row){
 if(!Number.isInteger(part)||part<0||part>5||row&&!validModeled(modeled.map((r,k)=>k===part?row:null)))throw Error('Invalid instrument.');
 if(row&&sampled[part]){sampled[part]=null;syncSampled()}
 strain.delete(part);modeled[part]=row&&pianoRow(row);if(!row)stemsReady.delete(part);nameRows();send({notes:performed(notes)});return syncModeled()
}
function restoreModeled(rows){
 modeled.forEach((_,k)=>{modeled[k]=rows?.[k]?pianoRow(rows[k]):null});stemsReady.clear();strain.clear();nameRows();return syncModeled()
}
function clearModeled(ks){let any=false;for(const k of ks)if(modeled[k]){modeled[k]=null;stemsReady.delete(k);any=true}if(any){nameRows();send({notes:performed(notes)});syncModeled()}}
// The engine gave up on the module. The synths have the parts again.
function bloodFailed({error}){pianoTrouble=error;pianoModule=null;nameRows();send({notes:performed(notes)});$('status').textContent=error+' The synths play instead. Reload to try again.';drawModeled()}
// The audio thread reports its load. A grand that is too much for it is frozen in the
// background, and the live one goes on with a shallower pedal until the stem is ready.
function strained(load){
 if(!(load>.8))return;
 const k=modeled.findIndex((r,k)=>pianoReady(k)&&!freezes(k)&&pianoBank.find(p=>p.id===r.id).heavy);if(k<0)return;
 strain.add(k);$('status').textContent=modeledName(k)+' is heavy for this computer, so MIDImancy is freezing the part. It will sound the same.';scoreMoved();drawModeled()
}
// After an edit, a frozen piano plays live at once and is rendered again when the editing rests.
function scoreMoved(){
 if(!modeled.some(Boolean))return;
 const stale=modeled.some((r,k)=>freezes(k)&&!stemFits(k));
 // A render may have left a stem that fits already. It only has to be sent.
 if(modeled.some((r,k)=>freezes(k))||stemsSent.size)sendModeled();
 clearTimeout(stemTimer);if(stale)stemTimer=setTimeout(()=>freezeNext().catch(()=>{}),500)
}
async function freezeNext(){
 if(stemJob)return stemJob.done;
 const k=modeled.findIndex((r,k)=>freezes(k)&&!stemFits(k));if(k<0)return;
 const rate=stemRate();
 try{await makeStem(k,rate)}catch(e){if(e.message==='Stopped.')return;strain.delete(k);if(modeled[k])delete modeled[k].frozen;$('status').textContent='The part could not be frozen. '+e.message}
 sendModeled();drawModeled();return freezeNext()
}
// Renders part k as it enters the mixer, in a worker that runs the same engine.
async function makeStem(k,rate,{signal}={}){
 const key=stemKey(k,rate),had=stemsReady.get(k);if(had?.key===key)return had;
 const tail=8*(clip.tempos?tempoAt(31.99):bpm())/60,pedals=Array(7).fill(null),routes=Array(7).fill(null),rest={};
 // The song goes round with its pedals back where they start. So does the tail of a stem.
 for(const [cc,list] of Object.entries(pedalCurves(k)))rest[cc]=[...list.filter(e=>e[0]<clipTicks),[clipTicks,list[0][0]===0?list[0][1]:0]];
 pedals[k]=rest;routes[k]={...pianoRow(modeled[k]),gain:0};
 const level=[50,75,70,80,100,0];
 const options={raw:true,once:true,duration:32+tail,bpm:bpm(),...clip.tempos&&{tempos:clip.tempos},tone:'prism',notes:performed(notes).filter(n=>n[4]===k),auto:false,held:level,curves:level.map(x=>[[0,x],[32+tail,x]]),silk:silkState(),pianos:{module:pianoModule,routes,pedals}};
 const job=stemJob={part:k,share:0,worker:null};
 job.done=renderAway(options,rate,(clipSeconds()+8)*rate|0,job).finally(()=>{if(stemJob===job)stemJob=null;drawModeled()});
 // job.stop is this render's own: another part may be rendering for the room or a frozen part.
 const stop=()=>job.stop();if(signal?.aborted)stop();signal?.addEventListener('abort',stop);
 let made;try{made={key,rate,...await job.done}}finally{signal?.removeEventListener('abort',stop)}
 // A render at another rate must not push out the stem that plays now.
 if(modeled[k]&&rate===stemRate()){stemsReady.set(k,made);drawModeled()}return made
}
// Runs an engine faster than real time, away from the page. Resolves to the two channels
// with the silence at the end cut off.
function renderAway(options,rate,frames,job){
 return new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(new Blob([$('engine').textContent+`;
onmessage=({data:{options,rate,frames}})=>{try{
 let wrong='';const Engine=createLoom(rate,class{port={postMessage:m=>{if(m?.error)wrong=m.error}}},()=>{}),engine=new Engine({processorOptions:options}),left=new Float32Array(frames),right=new Float32Array(frames),out=[[new Float32Array(128),new Float32Array(128)]];
 for(let i=0;i<frames;i+=128){
  const on=engine.process([],out);if(wrong)throw Error(wrong);
  left.set(i+128>frames?out[0][0].subarray(0,frames-i):out[0][0],i);right.set(i+128>frames?out[0][1].subarray(0,frames-i):out[0][1],i);
  if(!on)break;if(i%65536===0)postMessage({share:i/frames})
 }
 let end=frames;while(end>rate&&Math.abs(left[end-1])<1e-5&&Math.abs(right[end-1])<1e-5)end--;
 const a=left.slice(0,end),b=right.slice(0,end);postMessage({left:a,right:b},[a.buffer,b.buffer])
}catch(e){postMessage({error:e.message})}}`],{type:'text/javascript'})),worker=job.worker=new Worker(url),finish=()=>{worker.terminate();URL.revokeObjectURL(url)};
  job.stop=()=>{finish();reject(Error('Stopped.'))};
  worker.onerror=()=>{finish();reject(Error('The renderer stopped.'))};
  worker.onmessage=({data})=>{if(data.share!==undefined){job.share=data.share;drawModeled()}else{finish();data.error?reject(Error(data.error)):resolve(data)}};
  worker.postMessage({options,rate,frames})
 })
}
// Waits until every modeled part can be exported at a rate. Returns the names of those that cannot.
async function modeledSettled(rate){
 await syncModeled();
 return modeled.some(isPiano)&&!pianoModule?[...new Set(modeled.filter(isPiano).map(r=>pianoBank.find(p=>p.id===r.id).name))]:[]
}
