// The source array defines stable IDs. Never sort it when editing the draft.
// The initial V4 snapshot is taken before the panel is mounted.
let silkSession=null;
// Whether the Produce project differs from the last one saved or opened. desk.js fills it in.
let produceChanged=()=>false;
function session(){
 return structuredClone({format:'MIDImancy',version:1,silk:silkSession?.capture(),clip,source,draft,locks:[...locks],chosen,page,original,variant,
  tone:library[installed].id,muted:[...muted],solo:[...solo],auto,frozen,held,score:Object.fromEntries(names.map((n,i)=>[n,curves[i]])),...flags&&{flags},...lineage.length&&{lineage},
  // Written only when used, so a session with plain lead edits keeps its older form.
  ...editing&&{part:editing},...!leadOnly(source,draft,gone,leadSpan(source,clip.imported))&&{noteEdits:{deleted:[...gone].sort((a,b)=>a-b)}},...polishSaved()&&{polish:polishSaved()},...sampledSaved()&&{samples:sampledSaved()},...modeledSaved()&&{instruments:modeledSaved()},...marksSaved()&&{articulations:marksSaved()},...opinionsSaved()&&{opinions:opinionsSaved()},...roomSaved()&&{room:roomSaved()}})
}
function validateSession(s){
 const integer=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
 const list=(v,n,fn)=>Array.isArray(v)&&v.length<=n&&new Set(v).size===v.length&&v.every(fn);
 if(s?.format!=='MIDImancy'||s.version!==1)throw Error('Expected a MIDImancy session v1. Older control snapshots cannot be reopened.');
 const c=s.clip;
 if(typeof c?.title!=='string'||!c.title.trim()||c.title.length>160||typeof c.imported!=='boolean'||
    !integer(c.bar,1,99992)||!integer(c.us,150000,3000000))throw Error('Invalid clip information.');
 if(c.tempos!==undefined&&!(c.imported&&Array.isArray(c.tempos)&&integer(c.tempos.length,2,1024)&&c.tempos.every((e,i)=>Array.isArray(e)&&e.length===2&&
    integer(e[0],0,clipTicks-1)&&integer(e[1],150000,3000000)&&(i?e[0]>c.tempos[i-1][0]&&e[1]!==c.tempos[i-1][1]:e[0]===0&&e[1]===c.us))))throw Error('Invalid tempo map.');
 const text=v=>typeof v==='string'&&v.length<=80;
 if(c.parts!==undefined&&!(c.imported&&Array.isArray(c.parts)&&c.parts.length===7&&c.parts.every((x,k)=>x===null||typeof x==='object'&&integer(x.track,1,256)&&
    integer(x.channel,0,15)&&(x.channel===9)===(k===6)&&text(x.title)&&(x.program===null||integer(x.program,0,127)))&&
    new Set(c.parts.filter(Boolean).map(x=>x.track*16+x.channel)).size===c.parts.filter(Boolean).length))throw Error('Invalid source parts.');
 if(c.file!==undefined&&!(c.imported&&c.file&&(c.file.format===0||c.file.format===1)&&text(c.file.name)))throw Error('Invalid source file.');
 let controlled=0;
 if(c.controls!==undefined&&!(c.imported&&Array.isArray(c.controls)&&c.controls.length===7&&c.controls.every(x=>x===null||typeof x==='object'&&!Array.isArray(x)&&
    Object.keys(x).length&&Object.entries(x).every(([kind,list])=>Object.hasOwn(controlRest,kind)&&Array.isArray(list)&&list.length&&(controlled+=list.length)<=16384&&
    list.every((e,i)=>Array.isArray(e)&&e.length===2&&integer(e[0],0,clipTicks)&&(kind==='bend'?integer(e[1],-8192,8191):integer(e[1],0,127))&&(!i||e[0]>=list[i-1][0]))))))
  throw Error('Invalid controller data.');
 if(!Array.isArray(s.source)||!integer(s.source.length,1,4096)||!Array.isArray(s.draft)||
    (s.noteEdits===undefined?s.draft.length!==s.source.length:!integer(s.draft.length,s.source.length,maxRows)))
  throw Error('Invalid note count.');
 const valid=n=>Array.isArray(n)&&n.length===5&&integer(n[0],0,clipTicks-1)&&integer(n[1],1,clipTicks-n[0])&&
  integer(n[2],0,127)&&integer(n[3],1,127)&&integer(n[4],0,6);
 // noteEdits opens every part to every edit and lists the deleted IDs. Rows after the source are added notes.
 const free=s.noteEdits!==undefined,ids=[];
 if(free&&!(s.noteEdits&&typeof s.noteEdits==='object'&&list(s.noteEdits.deleted,s.draft.length,i=>integer(i,0,s.draft.length-1))))throw Error('Invalid note edits.');
 const off=new Set(free?s.noteEdits.deleted:[]);
 for(let i=0;i<s.draft.length;i++){
  const n=s.source[i],d=s.draft[i],own=i<s.source.length;
  if(!valid(d)||own&&(!valid(n)||i&&s.source[i-1][0]>n[0]))throw Error('Invalid note at ID '+i+'.');
  if(!free&&(n[1]!==d[1]||n[3]!==d[3]||n[4]!==d[4]||(n[4]&&(n[0]!==d[0]||n[2]!==d[2]))))throw Error('Invalid note at ID '+i+'.');
  if(own&&!n[4])ids.push(i)
 }
 if(!ids.length||s.draft.length-off.size>maxNotes)throw Error('Invalid note count.');
 for(const seq of [s.source,s.draft.filter((_,i)=>!off.has(i))]){
  const ends=new Map();
  for(const [t,d,n,,k] of seq.slice().sort(order)){
   const key=k*128+n;
   if(t<ends.get(key))throw Error('Overlapping pitches in part '+(k+1)+'.');
   ends.set(key,t+d)
  }
 }
 if(!c.imported&&(c.us!==571429||c.bar!==17||JSON.stringify(s.source)!==JSON.stringify(factoryNotes)||!free&&ids.some(i=>s.draft[i][2]<60||s.draft[i][2]>84)))throw Error('The original V4 notes have changed.');
 if(!free&&ids.some((id,j)=>j&&s.draft[id][0]<s.draft[ids[j-1]][0]))throw Error('Lead notes are out of order.');
 if(c.imported&&!free){
  const [min,max]=leadSpan(s.source,true);
  if(ids.some(i=>s.draft[i][2]<min||s.draft[i][2]>max))throw Error('Draft outside lead range.');
 }
 const hex=v=>typeof v==='string'&&/^[0-9a-f]{16}$/.test(v);
 if(s.lineage!==undefined&&!(Array.isArray(s.lineage)&&s.lineage.length<=256&&s.lineage.every(e=>e&&typeof e==='object'&&hex(e.id)&&hex(e.parent)&&
    (e.seed===null||integer(e.seed,0,Number.MAX_SAFE_INTEGER))&&['edits','score','suggest'].includes(e.kind))))throw Error('Invalid revision lineage.');
 if(s.flags!==undefined){
  const entries=s.flags&&typeof s.flags==='object'&&!Array.isArray(s.flags)?Object.entries(s.flags):[null];
  if(!entries.every(e=>e&&integer(+e[0],0,s.source.length-1)&&String(+e[0])===e[0]&&e[1]&&typeof e[1]==='object'&&
     (e[1].reason===null||typeof e[1].reason==='string'&&/^[\w .,:;()+#'-]{1,40}$/.test(e[1].reason))&&
     (e[1].sourceSeconds===null||Number.isFinite(e[1].sourceSeconds)&&e[1].sourceSeconds>=0)))throw Error('Invalid review flags.')
 }
 const part=s.part??0;
 if(!integer(part,0,6)||!(s.chosen===-1?!s.draft.some(n=>n[4]===part):integer(s.chosen,0,s.draft.length-1)&&s.draft[s.chosen][4]===part))throw Error('Invalid note selection.');
 if(!list(s.locks,s.draft.length,i=>integer(i,0,s.draft.length-1)&&!off.has(i))||!integer(s.variant,0,Number.MAX_SAFE_INTEGER)||
    !integer(s.page,0,3)||typeof s.original!=='boolean')throw Error('Invalid approvals or page.');
 if(s.auto?s.frozen!==null:!Array.isArray(s.frozen)||s.frozen.length!==6||
    !s.frozen.every(v=>Number.isFinite(v)&&v>=0&&v<=100))throw Error('Invalid paused automation.');
 const tone=silkSession?.resolve(s.tone)??s.tone;
 if(!library.some(t=>t.id===tone)||![s.solo,s.muted].every(a=>list(a,7,k=>integer(k,0,6)))||
    typeof s.auto!=='boolean'||!Array.isArray(s.held)||s.held.length!==6||
    !s.held.every(v=>v===null||Number.isFinite(v)&&v>=0&&v<=100))throw Error('Invalid cartridge or mixer settings.');
 if(s.silk!==undefined){
  silkSession.validate(s.silk);
  if(s.silk.lead!==s.tone)throw Error('Inconsistent Silk lead cartridge.')
 }
 if(s.polish!==undefined&&!validPolish(s.polish))throw Error('Invalid Boost settings.');
 if(s.samples!==undefined&&!validSampled(s.samples))throw Error('Invalid sampled instruments.');
 if(s.instruments!==undefined&&!validModeled(s.instruments,s.samples,s.draft))throw Error('Invalid modeled instruments.');
 if(s.opinions!==undefined&&!validOpinions(s.opinions,s))throw Error('Invalid second opinion.');
 if(s.articulations!==undefined&&!validMarks(s.articulations,s.draft))throw Error('Invalid articulations.');
 if(s.room!==undefined&&!validRoom(s.room))throw Error('Invalid room.');
 return {tone,lanes:validateScore(s.score)}
}
function restoreSession(input){
 const s=structuredClone(input),{lanes,tone}=validateSession(s);
 if($('play').disabled)throw Error('Wait for playback to finish starting.');
 stopPreview();playing=false;
 if(node){node.port.onmessage=null;node.port.postMessage({dispose:true});node.disconnect();node=null}
 if(ctx){ctx.close().catch(()=>{});ctx=null}
 $('play').textContent='▶ Play';beat=0;
 // Keep only known fields, so unknown data in a file is not carried into later saves.
 const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>o[k]!==undefined).map(k=>[k,o[k]]));
 clip=pick(s.clip,['title','bar','us','imported','tempos','parts','file','controls']);source=s.source;draft=s.draft.map(n=>n.slice());gone=new Set(s.noteEdits?.deleted);editing=s.part??0;locks=new Set(s.locks);
 chosen=s.chosen;page=s.page;original=s.original;variant=s.variant;history=[];
 flags=s.flags?Object.fromEntries(Object.entries(s.flags).map(([id,f])=>[id,pick(f,['reason','sourceSeconds'])])):null;
 regroup();
 lineage=(s.lineage??[]).map(e=>pick(e,['id','parent','seed','kind']));
 polishRestore(s.polish);
 curves=lanes;held=s.held;auto=s.auto;frozen=s.frozen;p=targets(0);
 for(const [set,tracks] of [[muted,s.muted],[solo,s.solo]]){
  set.clear();for(const k of tracks)set.add(k)
 }
 for(const [button,set,k] of monitorButtons)button.setAttribute('aria-pressed',set.has(k));
 $('auto').textContent=auto?'Pause moves':'Resume moves';
 $('projectTitle').textContent=clip.title;
 $('projectTitle').title=clip.title;
 $('clipInfo').textContent=clip.imported?'Bars '+clip.bar+'–'+(clip.bar+7)+'  /  4⁄4':'Chorus  /  E minor  /  4⁄4';
 $('tempo').textContent=+bpm().toFixed(2);
 $('reset').title='Return to bar '+clip.bar;
 labelBars();
 $('suggest').disabled=clip.imported;
 clearReview();$('reply').value=$('receipt').textContent=$('msg').textContent=$('io').textContent='';
 labelParts();silkSession.restore(s.silk);
 restoreOpinions(s.opinions);setRecording(null);
 drawKeys();edit();window.midimancy.insert(tone);
 restoreRoom(s.room);restoreModeled(s.instruments,true,s.articulations);restoreSampled((s.samples??sampled.map(()=>null)).map(r=>r&&{id:r.id,name:r.name,gain:r.gain}));update();
 $('status').textContent='Loaded '+clip.title+' · '+source.length+' notes. Press Play to listen.';
 recovery.markClean()
}
function download(data,type,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function fileStem(){return clip.imported?clip.title.replace(/[^a-z0-9_-]+/gi,'-')+'-bar-'+clip.bar:'duath-v4'}
function saveSession(){download(JSON.stringify(session()),'application/json',fileStem()+'.midimancy.json');recovery.markClean()}
const demoSession=session();
let pending=null,readID=0;
function clearFile(){
 pending=null;readID++;stopListening();$('listenOptions').hidden=true;$('loadClip').disabled=true;$('importOptions').hidden=true;
 $('fileStatus').textContent=$('unsupported').textContent='';$('songFile').value=''
}
$('files').onclick=()=>{clearFile();$('filePanel').showModal()};
$('saveProject').onclick=$('save').onclick=saveSession;
$('loadDemo').onclick=()=>{clearFile();pending={saved:demoSession};describeFile()};
// What an import keeps from the selection, and what the file holds that it cannot keep.
function importSummary(song,s){
 const c=s.clip,list=a=>a.length>1?a.slice(0,-1).join(', ')+' and '+a.at(-1):a[0];
 const plural=(n,word)=>n+' '+word+(n===1?'':'s'),total=kind=>(c.controls||[]).reduce((n,x)=>n+(x?.[kind]?.length||0),0);
 const kept=[c.tempos?'the tempo map ('+plural(c.tempos.length-1,'change')+')':'one tempo'];
 const moves=['sustain','sostenuto','soft','modulation','expression','bend'].filter(total).map(kind=>total(kind)+' '+kind);
 if(moves.length)kept.push(list(moves)+' events');
 const from=(c.parts||[]).filter(Boolean),programs=from.filter(x=>x.program!==null).length,named=from.filter(x=>x.title).length;
 if(programs)kept.push(plural(programs,'program'));
 if(named)kept.push(plural(named,'track name'));
 const drops=Object.entries(song.dropped||{}).sort((a,b)=>b[1]-a[1]).map(([kind,n])=>n+' '+kind);
 return 'Keeps '+list(kept)+'. Drops: '+(drops.length?drops.join(', '):'0 events')+'.'
}
function describeFile(){
 const info=$('fileStatus');$('unsupported').textContent='';
 try{
  if(pending.invalid)throw Error(pending.invalid);
  const s=pending.saved||excerpt(pending.song,+$('melody').value,+$('startBar').value,pending.title,pending.selectors.map(el=>+el.value));
  validateSession(s);
  info.textContent=s.clip.title+' · '+tempoText(s.clip)+' · '+s.source.length+' notes · '+s.locks.length+' approved';
  if(pending.song){
   const skipped=pending.song.lanes.length-1-pending.selectors.filter(el=>+el.value!==-1).length;
   if(skipped)info.textContent+=' · '+skipped+' unselected';
   $('unsupported').textContent=importSummary(pending.song,s)
  }
  $('loadClip').disabled=false;return s
 }catch(e){info.textContent=e.message;$('loadClip').disabled=true}
}
$('melody').onchange=()=>{mapParts();describeFile()};
$('startBar').oninput=()=>{if(pending)describeFile()};
function offerSong(song,title){
 const select=$('melody');
 select.innerHTML='';
 song.lanes.forEach((lane,i)=>{
  if(lane.channel!==9){const option=document.createElement('option');option.value=i;option.textContent=lane.label;select.append(option)}
 });
 pending={song,title};
 select.value=defaultLead(song);
 mapParts();$('startBar').value=openingBar(song);$('importOptions').hidden=false
}
// Recordings: listen once, then rebuild the song whenever a timing choice changes.
async function openRecordings(files,id){
 const say=x=>{if(id===readID)$('fileStatus').textContent='Listening · '+Math.round(100*x)+'%'};say(0);
 const tracks=await listenTo(files,say);if(id!==readID)return;
 const beat=findBeat(tracks.flatMap(t=>t.notes.filter(n=>!n.doubt)).sort((a,b)=>a.start-b.start));
 $('listenBpm').value=beat.bpm;$('listenFirst').value=+beat.first.toFixed(3);$('listenClean').checked=true;$('listenSnap').checked=false;
 const title=files.length>1?'Recordings':tracks[0].name;
 const build=()=>{
  const bpm=+$('listenBpm').value,first=+$('listenFirst').value,bar=$('startBar').value,lead=$('melody').value,parts=pending?.selectors.map(el=>el.value),shape=song=>song.lanes.map(l=>l.track).join(),was=pending&&shape(pending.song);
  try{
   if(!(bpm>=20&&bpm<=400)||!(first>=0))throw Error('Set a tempo from 20 to 400 BPM and a start time of zero or later.');
   offerSong(listenSong(tracks,{bpm,first,clean:$('listenClean').checked,snap:$('listenSnap').checked}),title);
   pending.recording={tracks,bpm,first,snap:$('listenSnap').checked};
   // A timing change keeps the chosen parts, unless it changed which files have notes.
   if(was!==null){$('startBar').value=bar;if(was===shape(pending.song)){$('melody').value=lead;mapParts();pending.selectors.forEach((el,k)=>{el.value=parts[k]})}}
   describeFile()
  }catch(e){if(pending)pending.invalid=e.message;$('fileStatus').textContent=e.message;$('loadClip').disabled=true}
 };
 for(const x of ['listenBpm','listenFirst','listenClean','listenSnap'])$(x).onchange=build;
 build();$('listenOptions').hidden=false;$('importOptions').hidden=false
}
$('songFile').onchange=async e=>{
 const files=[...e.target.files],file=files[0];clearFile();if(!file)return;
 const id=readID;
 try{
  if(files.every(isRecording))return await openRecordings(files,id);
  if(files.length>1)throw Error('Choose one session or MIDI file, or only recordings.');
  if(file.size>8*1024*1024)throw Error('Choose a file under 8 MB.');
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(id!==readID)return;
  if(/\.json$/i.test(file.name)){
   const saved=JSON.parse(new TextDecoder().decode(bytes));validateSession(saved);pending={saved}
  }else{
   offerSong(parseMidi(bytes),file.name.replace(/\.midi?$/i,'').slice(0,160)||'Imported MIDI')
  }
  describeFile()
 }catch(err){if(id===readID)$('fileStatus').textContent=err.message}
};
$('filePanel').addEventListener('close',stopListening);
$('loadClip').onclick=()=>{
 if(!pending)return;
 const s=describeFile();if(!s)return;
 if(recovery.dirty()&&!window.confirm('Replace the current session? Its unsaved changes will be lost. Save it first if you want to keep them.'))return;
 const {recording:kept,song}=pending,bar=+$('startBar').value,picks=kept&&[+$('melody').value,...pending.selectors.map(el=>+el.value)];
 try{restoreSession(s);if(kept)setRecording(recordingFor(kept,song,bar,picks));clearFile();$('filePanel').close()}catch(err){$('fileStatus').textContent=err.message}
};
Object.assign(window.midimancy,{session,restoreSession,history:()=>structuredClone(lineage)});
