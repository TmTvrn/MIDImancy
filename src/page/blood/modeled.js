// Which parts play a modeled instrument. Two kinds of row live here. A piano row is the one
// validPiano describes, plus frozen when the part should play from a stem. Pianos play live
// when the computer can keep up. A rendered row names an instrument or a drum kit of the
// catalog, {id, gain, seed, dry, articulation}, and always plays from a stem. The synth has the
// part until that stem is ready. The session keeps the rows, never the audio.
const modeled=Array(7).fill(null),modeledWatch=[];
const isPiano=r=>!!r&&pianoBank.some(p=>p.id===r.id),isRendered=r=>!!r&&!isPiano(r);
const kitOf=id=>catalogList.kits.find(x=>x.id===id);
// What the catalog knows about a rendered row. The six pianos in it play live instead.
const catalogOf=id=>pianoBank.some(p=>p.id===id)?undefined:catalogList.instruments.find(x=>x.id===id)??kitOf(id);
const pianoRow=r=>({id:r.id,preset:r.preset,room:r.room,mix:r.mix,gain:r.gain,touch:r.touch,knobs:{...r.knobs},...r.frozen&&{frozen:true}});
const renderedRow=r=>({id:r.id,gain:r.gain,seed:r.seed,dry:r.dry,...r.articulation&&{articulation:r.articulation}});
const modeledRow=r=>isPiano(r)?pianoRow(r):renderedRow(r);
const freshPiano=id=>({id,preset:pianoBank.find(p=>p.id===id).preset,room:1,mix:null,gain:0,touch:1,knobs:{}});
const freshRow=id=>pianoBank.some(p=>p.id===id)?freshPiano(id):{id,gain:0,seed:1,dry:false};
// Articulations of single notes, by note ID. A note without one takes its part's. They belong
// to the take, so they stay when the part changes its instrument, and Undo brings them back.
let noteMarks={};
// The band that gave every part its instrument, and what the parts had before it.
let bandName='',bandBefore=null;
const markNote=(i,name)=>{const {[i]:_,...rest}=noteMarks;noteMarks=name?{...rest,[i]:name}:rest};
function modeledSaved(){
 if(!modeled.some(Boolean))return null;
 return modeled.map((r,k)=>{
  if(!r)return null;
  const marks=isRendered(r)&&k<6?Object.entries(noteMarks).filter(([i])=>draft[i]?.[4]===k):[];
  return {...structuredClone(r),...marks.length&&{notes:Object.fromEntries(marks)}}
 })
}
// Marks whose part has no rendered instrument now. They wait for the next one.
function marksSaved(){
 const rest=Object.entries(noteMarks).filter(([i])=>draft[i]&&draft[i][4]!==6&&!isRendered(modeled[draft[i][4]]));return rest.length?Object.fromEntries(rest):null
}
const validMarks=(m,take)=>!!m&&typeof m==='object'&&!Array.isArray(m)&&Object.entries(m).every(([i,x])=>String(+i)===i&&!!take[i]&&take[i][4]!==6&&catalogList.articulations.includes(x));
// A kit plays the drum part and nothing else does. take is the draft that the notes of a row name.
function validRendered(r,k,take){
 const about=typeof r?.id==='string'&&catalogOf(r.id),plays=x=>catalogList.articulations.includes(x);
 return !!about&&!!kitOf(r.id)===(k===6)&&Object.keys(r).every(x=>['id','gain','seed','dry','articulation','notes'].includes(x))&&
  Number.isFinite(r.gain)&&r.gain>=-24&&r.gain<=12&&Number.isInteger(r.seed)&&r.seed>0&&r.seed<2**31&&typeof r.dry==='boolean'&&
  (r.articulation===undefined||k<6&&r.articulation!=='normal'&&plays(r.articulation))&&
  (r.notes===undefined||k<6&&!!take&&!!r.notes&&typeof r.notes==='object'&&!Array.isArray(r.notes)&&
   Object.entries(r.notes).every(([i,x])=>String(+i)===i&&take[i]?.[4]===k&&plays(x)))
}
// A part has one instrument, and the drum part has no piano.
const validModeled=(a,samples,take)=>Array.isArray(a)&&a.length===7&&Array.from(a).every((r,k)=>r===null||!samples?.[k]&&
 (isPiano(r)?k!==6&&validPiano(r)&&(r.frozen===undefined||r.frozen===true):validRendered(r,k,take)));
const modeledName=k=>(pianoBank.find(p=>p.id===modeled[k].id)??catalogOf(modeled[k].id)).name;
// The compiled module, once it has arrived, or the reason it could not.
let pianoModule=null,pianoTrouble='';
const pianoReady=k=>isPiano(modeled[k])&&!!pianoModule&&(k||trial===null);
// The pedals an imported clip has, in the numbers the engine uses.
function pedalCurves(k){
 const c=clip.controls?.[k],out={};
 for(const [name,cc] of [['sustain',64],['sostenuto',66],['soft',67]])if(c?.[name])out[cc]=c[name];
 return out
}
// Decibels that bring a rendered instrument toward the level of the synths, measured on the
// V4 parts. Quiet ones keep a little of their distance.
const catalogTrim={electric_bass:2,bowed_cello:6,solo_violin:6,viola:4,folk_harp:-2,harpsichord:-3,pizzicato_strings:3,felt_grand:3,glockenspiel:2,xylophone:3,timpani:6,mug_struck:4,mug_kit:3,brushed_bronze:-2,bowed_vibes:8,bowed_piano:9,bowed_glass:6,mug_bowed:5,trumpet:10,chamber_strings:5,tonewheel_organ:-3,barrel_organ:-2,music_box:-3,muted_trumpet:3,trombone:7,french_horn:6,tuba:6,tenor_sax:2,alto_sax:4,bari_sax:5,concert_flute:2,piccolo:3,ocarina:2,oboe:2,clarinet:4,bassoon:4,harmonica:2,reese:2,glass:-3,braam:2,modal_wood:3,brass_section:4,mandolin:2,jazz_brush:7,jazz_stick:6};
// The notes of a rendered part as indices of its take, in time order, and the articulation of one.
const takeNow=()=>original?source:draft,noteHowOf=(i,row)=>!original&&noteMarks[i]||row.articulation;
function renderedIds(k){
 const take=takeNow(),ids=[];take.forEach((n,i)=>{if(n[4]===k&&(original||!gone.has(i)))ids.push(i)});return ids.sort((a,b)=>take[a][0]-take[b][0])
}
// A rendered part as the catalog takes it, without the rate. Times follow the tempo map.
function renderedJob(k){
 const row=modeled[k],about=catalogOf(row.id),kit=!!kitOf(row.id),c=clip.controls?.[k]??{},take=takeNow();
 // The last value at or before t. An imported clip can have thousands of them, so this halves its way there.
 const at=(list,t,rest)=>{let a=0,b=list?.length??0;while(a<b){const m=a+b>>1;if(list[m][0]>t)b=m;else a=m+1}return a?list[a-1][1]:rest};
 const ids=renderedIds(k),notes=ids.map(i=>{
  const [t,d,key,v]=take[i],loud=about.dynamics?1:at(c.expression,t,127)/127,how=noteHowOf(i,row);
  return {at:clipSeconds(t),key,velocity:Math.max(.01,v/127*loud),...!kit&&{length:clipSeconds(t+d,t)},...!kit&&how&&how!=='normal'&&{articulation:how}}
 });
 const lanes={},lane=(name,list,f)=>{if(list?.length)lanes[name]=list.map(([t,v])=>({at:clipSeconds(t),value:f(v)}))};
 // The song goes round with its pedals back where they start. So does the tail of a stem.
 for(const [name,list] of [['sustain',c.sustain],['sostenuto',c.sostenuto],['soft',c.soft]])if(list)lane(name,[...list.filter(e=>e[0]<clipTicks),[clipTicks,list[0][0]===0?list[0][1]:0]],v=>v/127);
 lane('bend',c.bend,v=>v/4096);
 // Expression scales how hard a wind, a bow or an organ plays. The modulation wheel adds the
 // upper half of it where a track has one. Others take expression as velocity.
 if(!about.dynamics)lane('modulation',c.modulation,v=>v/127);
 else if(c.expression||c.modulation){
  const times=[...new Set([0,...[...c.expression??[],...c.modulation??[]].map(e=>e[0])])].sort((a,b)=>a-b);
  lane('dynamics',times.map(t=>[t,at(c.expression,t,127)/127*(c.modulation?.5+at(c.modulation,t,0)/254:1)]),v=>v)
 }
 return {[kit?'kit':'instrument']:row.id,notes,ids,...Object.keys(lanes).length&&{lanes},bpm:bpm(),seed:row.seed,dry:row.dry,duration:clipSeconds()+8,trim:true}
}
// Rendered stems by part: {key, left, right, rate, unsupported}. stemsKept holds a few more,
// for an undo or an export at another rate. stemsSent is what the running engine has.
const stemsReady=new Map(),strain=new Set(),stemTrouble=new Map(),stemsSent=new Map();let stemsKept=[],stemJob=null,stemTimer=0;
const keptBytes=128e6;
const freezes=k=>pianoReady(k)&&(!!modeled[k].frozen||strain.has(k));
const renders=k=>isRendered(modeled[k])&&(k||trial===null);
const wantsStem=k=>freezes(k)||renders(k);
// What a stem was made from. A part whose notes, pedals, tempo or sound moved needs a new one,
// and so does one made by another version of the sound module. The level is not part of it.
function stemKey(k){
 // The panel asks for this all through a render, so it holds what the job is made from and not the job.
 const {frozen,gain,...row}=modeled[k],take=takeNow();
 if(isRendered(row))return JSON.stringify([row,bloodList.modules.catalog.sha256,clip.us,clip.imported,clip.tempos,clip.controls?.[k],renderedIds(k).map(i=>[...take[i],noteHowOf(i,row)])]);
 return JSON.stringify([row,bloodList.modules.piano.sha256,clip.us,clip.imported,clip.tempos,performed(notes).filter(n=>n[4]===k),pedalCurves(k)])
}
// The rate of this computer's sound output. Before the first Play nothing has asked for it, and
// stems made at another rate would all have to be made again.
let outputRate=0;
function stemRate(){
 if(ctx)return ctx.sampleRate;
 if(!outputRate){outputRate=48000;try{const c=new AudioContext();outputRate=c.sampleRate;c.close()}catch{}}
 return outputRate
}
// The stem for a part as it is now. Without a rate, one made for another rate will do.
function stemFor(k,rate){
 const key=stemKey(k),all=[stemsReady.get(k),...stemsKept].filter(s=>s?.key===key);
 return all.find(s=>s.rate===(rate??stemRate()))??(rate?null:all[0]??null)
}
const stemFits=(k,rate=stemRate())=>!!stemFor(k,rate);
// The last try failed or was cancelled, and nothing has changed since.
const stemFailed=k=>stemTrouble.has(k)&&stemTrouble.get(k).key===stemKey(k);
const stemDue=k=>wantsStem(k)&&!stemFits(k)&&!stemFailed(k);
const stemOption=(k,{left,right,rate})=>({left,right,rate,gain:modeled[k].gain+(catalogTrim[modeled[k].id]??0)});
function keepStem(k,made){
 const old=stemsReady.get(k),now=made.rate===stemRate()||!old||old.key!==made.key;
 stemsKept=[now?old:made,...stemsKept].filter((s,i,all)=>s&&s!==(now?made:old)&&all.indexOf(s)===i);if(now)stemsReady.set(k,made);
 let bytes=0;stemsKept=stemsKept.filter((s,i)=>(bytes+=8*s.left.length)<=keptBytes||i<7);return made
}
// What the engine needs for these parts. With a rate it is for an export, which takes only
// stems made for that rate and refuses a part that would sound different.
function modeledPlay(rate){
 if(!modeled.some(Boolean))return {};
 const live=[],stems={};
 for(let k=0;k<7;k++){
  const stem=wantsStem(k)?stemFor(k,rate):null;live.push(pianoReady(k)&&!stem?pianoRow(modeled[k]):null);if(stem)stems[k]=stemOption(k,stem);
  else if(rate&&renders(k))throw Error(modeledName(k)+' changed while the export was being prepared. Try again.')
 }
 return {...pianoModule&&modeled.some(isPiano)&&{pianos:{module:pianoModule,routes:live,pedals:modeled.map((r,k)=>isPiano(r)?pedalCurves(k):null)}},...Object.keys(stems).length&&{stems}}
}
// A new engine has the stems that mainOptions just gave it.
function stemsGiven({stems={}}){stemsSent.clear();for(const k in stems)stemsSent.set(+k,stems[k])}
// Tells the running engine. A stem is large, so only a new one goes. A level goes alone.
function sendModeled(){
 if(!node)return;
 const {pianos,stems={}}=modeledPlay(),change={};
 for(let k=0;k<7;k++){
  const now=stems[k],was=stemsSent.get(k);if(now?.left===was?.left&&now?.gain===was?.gain)continue;
  change[k]=now?now.left===was?.left?{gain:now.gain}:now:null;if(now)stemsSent.set(k,now);else stemsSent.delete(k)
 }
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
 if(!Number.isInteger(part)||part<0||part>6||row&&!validModeled(modeled.map((r,k)=>k===part?row:null),null,draft))throw Error('Invalid instrument.');
 if(row&&sampled[part]){sampled[part]=null;syncSampled()}
 strain.delete(part);stemTrouble.delete(part);modeled[part]=row&&modeledRow(row);if(!row)stemsReady.delete(part);
 if(row?.notes)for(const i in row.notes)markNote(i,row.notes[i]);
 nameRows();send({notes:performed(notes)});
 // A choice is not an edit in progress, so its render begins at once.
 return syncModeled().then(()=>{if(row&&stemDue(part)){clearTimeout(stemTimer);freezeNext().catch(()=>{})}})
}
// A session brings its own notes, so their articulations come with it. A sound bank does not.
function restoreModeled(rows,take=false,marks){
 if(take){noteMarks=Object.assign({},marks,...(rows??[]).map(r=>r?.notes));bandName='';bandBefore=null}
 modeled.forEach((_,k)=>{modeled[k]=rows?.[k]?modeledRow(rows[k]):null});stemsReady.clear();stemTrouble.clear();strain.clear();if(take)stemsKept=[];nameRows();return syncModeled()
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
// After an edit, a frozen piano plays live at once and a rendered part plays its synth. The
// stem is made again when the editing rests. A render of what is no longer wanted stops.
function scoreMoved(){
 for(const i in noteMarks)if(!draft[i])markNote(i);
 if(!modeled.some(Boolean)){stemJob?.stop(true);return}
 const due=modeled.some((_,k)=>stemDue(k));
 // An undo can bring back a part whose stem is still here, with nothing due and nothing sent.
 if(stemsSent.size||modeled.some((_,k)=>wantsStem(k)))sendModeled();
 if(stemJob&&(!modeled[stemJob.part]||!stemJob.asked&&!wantsStem(stemJob.part)||stemKey(stemJob.part)!==stemJob.key))stemJob.stop(true);
 clearTimeout(stemTimer);if(due)stemTimer=setTimeout(()=>freezeNext().catch(()=>{}),500);drawModeled()
}
async function freezeNext(){
 if(stemJob)return stemJob.done.catch(()=>{}).then(freezeNext);
 const k=modeled.findIndex((_,k)=>stemDue(k));if(k<0)return;
 try{await makeStem(k,stemRate())}catch(e){
  if(e.stale){if(modeled.some((_,k)=>stemDue(k))){clearTimeout(stemTimer);stemTimer=setTimeout(()=>freezeNext().catch(()=>{}),500)}drawModeled();return}
  if(isRendered(modeled[k])){
   if(!e.stopped)$('status').textContent=modeledName(k)+' could not be rendered. '+e.message+' The synth plays instead.'
  }else{strain.delete(k);if(modeled[k])delete modeled[k].frozen;if(!e.stopped)$('status').textContent='The part could not be frozen. '+e.message}
 }
 sendModeled();drawModeled();return freezeNext()
}
// Tries again after an error or a cancel.
function renderAgain(k){stemTrouble.delete(k);scoreMoved()}
// Renders part k as it enters the mixer, in a worker. A piano runs in the same engine that
// plays live, a catalog instrument in its own module. One at a time, because each fills a core.
// asked means that a file or the room needs the part, so a piano is rendered even if it plays
// live. signal stops this caller's render and no other.
async function makeStem(k,rate,{signal,asked=false,progress=()=>{}}={}){
 while(stemJob)await orStop(stemJob.done.catch(()=>{}),signal);
 if(!modeled[k])throw Error('The part has another instrument now.');
 const had=stemFor(k,rate);if(had)return keepStem(k,had);
 const job=stemJob={part:k,key:stemKey(k),share:0,phase:'render',asked,progress,stop:()=>{}},rendered=isRendered(modeled[k]);
 // stale: an edit ended it, and a new one follows. Otherwise someone pressed Cancel.
 const ended=stale=>Object.assign(Error('Stopped.'),stale?{stale}:{stopped:true});
 job.done=(rendered?renderPart(k,rate,job,ended):freezePart(k,rate,job,ended)).finally(()=>{if(stemJob===job)stemJob=null;drawModeled()});
 const stop=()=>job.stop();if(signal?.aborted)stop();signal?.addEventListener('abort',stop);
 let made;try{made=await job.done}catch(e){
  // The same notes would fail again, so nothing tries them until something changes.
  if(rendered&&!e.stale&&!signal?.aborted&&modeled[k])stemTrouble.set(k,{key:job.key,stopped:!!e.stopped,message:e.message});throw e
 }finally{signal?.removeEventListener('abort',stop)}
 if(rendered)stemTrouble.delete(k);
 if(!modeled[k])return made;
 // Whoever asked for it, the running engine gets it too.
 const kept=keepStem(k,{key:job.key,...made});sendModeled();return kept
}
async function renderPart(k,rate,job,ended){
 const {ids,...part}=renderedJob(k),cancel=new AbortController(),{signal}=cancel;job.stop=stale=>cancel.abort(ended(stale));
 job.phase='fetch';drawModeled();
 // A download goes on after a cancel, so the next try finds it done.
 await Promise.race([bloodModule('catalog'),new Promise((_,no)=>signal.addEventListener('abort',()=>no(signal.reason)))]);
 job.phase='render';drawModeled();
 const {left,right,unsupported}=await renderCatalog({...part,rate},{signal,progress:x=>{job.share=x;job.progress(x);drawModeled()}});
 return {rate,left,right,unsupported,notes:part.notes}
}
async function freezePart(k,rate,job,ended){
 const tail=8*(clip.tempos?tempoAt(31.99):bpm())/60,pedals=Array(7).fill(null),routes=Array(7).fill(null),rest={};
 // The song goes round with its pedals back where they start. So does the tail of a stem.
 for(const [cc,list] of Object.entries(pedalCurves(k)))rest[cc]=[...list.filter(e=>e[0]<clipTicks),[clipTicks,list[0][0]===0?list[0][1]:0]];
 pedals[k]=rest;routes[k]={...pianoRow(modeled[k]),gain:0};
 const level=[50,75,70,80,100,0];
 const options={raw:true,once:true,duration:32+tail,bpm:bpm(),...clip.tempos&&{tempos:clip.tempos},tone:'prism',notes:performed(notes).filter(n=>n[4]===k),auto:false,held:level,curves:level.map(x=>[[0,x],[32+tail,x]]),silk:silkState(),pianos:{module:pianoModule,routes,pedals}};
 return {rate,...await renderAway(options,rate,(clipSeconds()+8)*rate|0,job,ended)}
}
// Runs an engine faster than real time, away from the page. Resolves to the two channels
// with the silence at the end cut off.
function renderAway(options,rate,frames,job,ended){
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
  job.stop=stale=>{finish();reject(ended(stale))};
  worker.onerror=()=>{finish();reject(Error('The renderer stopped.'))};
  worker.onmessage=({data})=>{if(data.share!==undefined){job.share=data.share;job.progress?.(data.share);drawModeled()}else{finish();data.error?reject(Error(data.error)):resolve(data)}};
  worker.postMessage({options,rate,frames})
 })
}
const lostPianos=()=>pianoModule?[]:[...new Set(modeled.filter(isPiano).map(r=>pianoBank.find(p=>p.id===r.id).name))];
// Renders what an export at this rate still needs, and stops between parts when tell returns
// false. It throws, with the reason, when a part would not sound as it does here, because an
// export must never swap an instrument in silence.
async function modeledSettled(rate,tell=()=>{}){
 await syncModeled();
 const lost=lostPianos();
 if(lost.length)throw Error(lost.join(' and ')+' cannot play. '+pianoTrouble+' Nothing was exported. Choose another instrument for the part to export without it.');
 let quit=false;const watch=()=>{if(stemJob&&tell(stemJob)===false)quit=true};modeledWatch.push(watch);
 try{for(let k=0;k<7;k++)while(!quit&&renders(k)&&!stemFor(k,rate))try{await makeStem(k,rate)}catch(e){
  if(!e.stale)throw Error(e.stopped?'The render was stopped. Nothing was exported.':modeledName(k)+' could not be rendered. '+e.message+' Nothing was exported. Choose another instrument for the part to export without it.')
 }}finally{modeledWatch.splice(modeledWatch.indexOf(watch),1)}
 return []
}
// What a render could not do, as short sentences. The notes and controllers stay in the
// project. notes is the list the render was given.
const artName=a=>a==='normal'?'Normal':a[0].toUpperCase()+a.slice(1).replace('-',' ');
const laneWords={sustain:'The sustain pedal',sostenuto:'The sostenuto pedal',soft:'The soft pedal',bend:'Pitch bend',modulation:'The modulation wheel',dynamics:'Dynamics'};
function renderGaps(list,notes,kit){
 const groups=new Map(),add=(text,n)=>groups.set(text,(groups.get(text)??0)+n),out=[];
 const count=(n,one,many)=>n+' '+(n===1?one:many);
 for(const u of list){
  if(u.lane!==undefined){if(!groups.has(u.lane+u.type)){groups.set(u.lane+u.type,0);out.push((laneWords[u.lane]??u.lane)+(u.type==='point'?' has a step that cannot be read.':kit?' has no effect on drums.':' has no effect on this instrument.'))}continue}
  const n=notes[u.note];
  if(u.type==='key')add(drumName(u.value)+' ('+u.value+') is not in this kit|silent',1);
  else if(u.type==='stand-in')add(drumName(n.key)+' ('+n.key+') plays '+(catalogList.pieces.find(x=>x.id===u.value)?.name??u.value).toLowerCase()+' instead|',1);
  else if(u.type==='articulation')add(artName(u.value)+' does not work here, so it plays normally|',1);
  else if(u.type==='range')add('Outside the usual range of this instrument|',1);
  else if(u.type==='fraction')add('Tuned to the nearest key|',1);
  else add('Could not be played|silent',1)
 }
 for(const [text,n] of groups)if(n){const [say,silent]=text.split('|');out.push(say+': '+count(n,kit?'hit':'note',kit?'hits':'notes')+(silent?' left out.':'.'))}
 return out
}
// The articulation of the chosen note, beside the other note commands. It shows while the
// part in the editor has a rendered instrument that knows more than one.
let noteHowList='';
function drawNoteHow(){
 const box=$('noteHow'),row=modeled[editing],can=isRendered(row)&&editing!==6?catalogOf(row.id).articulations:[],n=draft[chosen];
 box.hidden=!can.length;if(box.hidden)return;
 const own=noteMarks[chosen]??'',all=['normal',...can],base=row.articulation??'normal';if(own&&!all.includes(own))all.push(own);
 // A render in progress draws often, and a list someone has open must stay as it is.
 const now=[base,...all].join();if(noteHowList!==now){noteHowList=now;box.replaceChildren(new Option('As the part · '+artName(base),''),...all.map(a=>new Option(artName(a),a)))}
 if(box.value!==own)box.value=own;box.disabled=!n||n[4]!==editing||gone.has(chosen)||locks.has(chosen)
}
$('noteHow').onchange=()=>{checkpoint();markNote(chosen,$('noteHow').value);original=false;update()};
modeledWatch.push(drawNoteHow);
