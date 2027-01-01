// The second opinion in the editor. A part keeps its recording after Listen. On request the voice
// module hears it again, opinion.js compares, and each difference becomes a proposal beside the
// notes: hear it, adjust it, then accept or reject it. Accepting is an ordinary edit of the draft,
// so locks, Undo, Revert and Original work as they do everywhere else.
// Per part: {trust, share, unclear, agreed, proposals}. The proposals never change once made, apart
// from adjust(). What was decided is kept beside them under their keys, so Undo can take it back.
let opinions={},decided={},carried=[],opinionRuns=0;
let secondJob=null,secondNote=null,opinionOpen=false,opinionAt=null,looping=true,region=null;
const liveNote=i=>!!draft[i]&&!gone.has(i);
// The live note of the same key that a repeat joins, or that a new strike cuts.
function holder(p){
 const [t,,n,,k]=p.row??p.was;let best=-1;
 draft.forEach((o,i)=>{if(o[4]===k&&o[2]===n&&o[0]<t&&!gone.has(i)&&(best<0||o[0]>draft[best][0]))best=i});
 return best>=0&&(p.kind==='join'||draft[best][0]+draft[best][1]>t)?best:-1
}
// A new note stops where the next one of its key begins.
function trimmed([t,d,n,v,k]){for(const [i,o] of draft.entries())if(o[4]===k&&o[2]===n&&o[0]>t&&!gone.has(i))d=Math.min(d,o[0]-t);return [t,d,n,v,k]}
// Whether a proposal still fits: undecided, its note neither approved nor changed since.
function stands(p){
 if(decided[p.key])return false;
 if(p.kind==='add')return fits(-1,trimmed(p.row));
 const i=p.kind==='split'?holder(p):p.id;
 if(i<0||!liveNote(i)||locks.has(i)||p.kind!=='split'&&(p.kind==='slide'?[0,2,4]:[0,1,2,3,4]).some(j=>draft[i][j]!==p.was[j]))return false;
 return !['pitch','timing'].includes(p.kind)||fits(i,p.row)
}
const openProposals=(k=editing)=>opinions[k]?.proposals.filter(stands)??[];
const chosenProposal=()=>{const list=openProposals();return list.find(p=>p.key===opinionAt)??list[0]??null};
// The synth plays the bend at a note's start and lets it settle, so a slide into a note is carried
// into the part's controllers. {rows} or {why} it stays in the proposal.
const playsBends=k=>!modeled[k]&&!sampled[k]&&(k?silkRoutes[k]:silkBank.some(v=>v.id===library[installed].id));
function bendPlan(p,t){
 const s=p.slide,k=(p.row??p.was)[4];if(!s)return {};
 if(Math.abs(s.from)>200)return {why:'A part can bend 2 semitones, so the slide stays here as a note.'};
 if(!clip.imported||!playsBends(k))return {why:'The sound on this part cannot bend, so the slide stays here as a note. Silk sounds can.'};
 const ticks=x=>Math.round(x*tempoAt(t/480)*8),end=t+Math.max(1,ticks(s.seconds)),own=clip.controls?.[k]?.bend??[];
 if(end>clipTicks)return {why:'The slide runs past the end of the clip.'};
 if(own.some(e=>e[0]>=t&&e[0]<=end)||(own.filter(e=>e[0]<t).at(-1)?.[1]??0))return {why:'The part already bends here.'};
 if(draft.some((o,i)=>o[4]===k&&!gone.has(i)&&o[0]!==t&&o[0]<end&&o[0]+o[1]>t))return {why:'Another note of the part would bend with it, so the slide stays here as a note.'};
 const rows=[[t,s.from]];for(const [x,c] of s.curve)if(t+ticks(x)>rows.at(-1)[0]&&t+ticks(x)<end)rows.push([t+ticks(x),c]);
 // A session holds 16,384 controller events.
 if((clip.controls??[]).reduce((n,c)=>n+Object.values(c??{}).reduce((m,l)=>m+l.length,0),0)+rows.length>=16384)return {why:'The controllers of this clip are full.'};
 return {rows:[...rows,[end,0]].map(([a,c])=>[a,Math.max(-8192,Math.min(8191,Math.round(c/200*8192)))])}
}
function carryBend(k,rows){
 const all=clip.controls?.slice()??Array(7).fill(null);
 all[k]={...all[k],bend:[...all[k]?.bend??[],...rows].sort(order)};clip.controls=all;carried=[...carried,{part:k,rows}]
}
// Original has the controllers it came with.
playedControls=()=>{
 if(!original||!carried.length||!clip.controls)return clip.controls;
 return clip.controls.map((c,k)=>{
  const mine=new Set(carried.filter(x=>x.part===k).flatMap(x=>x.rows.map(String)));if(!c||!mine.size)return c;
  const {bend,...rest}=c,left=bend.filter(e=>!mine.has(String(e)));return {...rest,...left.length&&{bend:left}}
 })
};
// Carries one proposal out on the draft. Returns the note it touched, or -1.
function enact(p,bends=true){
 if(!stands(p))return -1;
 if((p.kind==='split'||p.kind==='add')&&(draft.length>=maxRows||draft.length-gone.size>=maxNotes))return -1;
 let i=p.id;
 if(p.kind==='remove'||p.kind==='join'){
  const h=p.kind==='join'?holder(p):-1,end=p.was[0]+p.was[1];gone.add(i);
  if(h>=0&&end>draft[h][0]+draft[h][1])amend(h,[draft[h][0],end-draft[h][0],...draft[h].slice(2)]);
  return h>=0?h:i
 }
 if(p.kind==='split'){const h=holder(p),[t,d,...rest]=draft[h];draft[h]=[t,p.row[0]-t,...rest]}
 if(p.kind==='split'||p.kind==='add')i=draft.push(trimmed(p.row))-1;
 else if(p.row){draft[i]=p.row.slice();if(flagOf(i))flags={...flags,[i]:{...flags[i],reason:null}}}
 const plan=bends?bendPlan(p,draft[i][0]):{};if(plan.rows)carryBend(draft[i][4],plan.rows);else if(p.kind==='slide')return -1;
 return i
}
const reviewState=()=>({draft,gone,flags,controls:clip.controls,carried});
const setControls=c=>{if(c)clip.controls=c;else delete clip.controls};
takeKeeps.push({
 save:()=>Object.keys(opinions).length||carried.length?{decided,carried,controls:clip.controls}:{},
 load(h){if(h.decided){decided=h.decided;carried=h.carried;setControls(h.controls)}}
});
// Accept all leaves the slides out, because some of them are false.
function accept(list,bends=true){
 const parent=revision(),was={decided,draft:draft.slice()};checkpoint();draft=draft.slice();gone=new Set(gone);
 // Notes leave before others take their place.
 const first=['remove','join','pitch','timing','split','add','slide'],done=[];let at=-1;
 for(const p of list.slice().sort((a,b)=>first.indexOf(a.kind)-first.indexOf(b.kind))){const i=enact(p,bends);if(i>=0){done.push(p.key);at=i}}
 if(!done.length){history.pop();draft=was.draft;renderReview();$('hint').textContent='This no longer fits the draft.';return 0}
 decided={...decided,...Object.fromEntries(done.map(k=>[k,'accepted']))};
 if(list.length===1&&liveNote(at))chosen=at;else if(!liveNote(chosen)){const own=live=>draft.findIndex((n,i)=>n[4]===editing&&!(live&&gone.has(i))),i=own(true);chosen=i<0?own():i}
 original=false;descend(parent,'edits');update();nextProposal(0);
 $('hint').textContent=(done.length===1?'Accepted.':done.length+' changes accepted.'+(done.length<list.length?' '+(list.length-done.length)+' did not fit.':'')+(!bends&&list.some(p=>p.slide)?' Slides were left out.':''))+' Undo takes '+(done.length===1?'it':'them')+' back.';return done.length
}
function reject(p){checkpoint();decided={...decided,[p.key]:'rejected'};nextProposal(0);$('hint').textContent='Rejected. The draft is as it was. Undo brings the proposal back.'}
// Notes that both listeners heard, and nobody has touched since, get the same lock as Approve.
const agreedNotes=()=>opinions[editing]?.agreed.filter(([i,t,n])=>liveNote(i)&&!locks.has(i)&&draft[i][0]===t&&draft[i][2]===n).map(a=>a[0])??[];
function approveAgreed(){
 const ids=agreedNotes();if(!ids.length)return;
 checkpoint();for(const i of ids){locks.add(i);if(flagOf(i))flags={...flags,[i]:{...flags[i],reason:null}}}
 renderReview();$('hint').textContent=ids.length+' notes approved. Undo unlocks them.'
}
function showProposal(p){
 stopRegion();opinionAt=p?.key??null;
 if(p){page=pageAt((p.row??p.was)[0]);if(liveNote(p.id))chosen=p.id}
 renderReview()
}
// Steps through the open proposals. 0 stays, or takes the next one once this one is settled.
function nextProposal(d){
 const list=openProposals(),all=opinions[editing]?.proposals??[],here=Math.max(0,all.findIndex(p=>p.key===opinionAt));
 const at=list.findIndex(p=>all.indexOf(p)>=here);if(!list.length)return showProposal(null);
 showProposal(list[((at<0?0:at)+d+list.length)%list.length])
}
// Moves what is proposed, not the draft.
function adjust(dt,dp){
 const p=chosenProposal();if(!p?.row)return;
 const [t,d,n,v,k]=p.row,row=[t+dt,d,n+dp,v,k];
 if(row[0]<0||row[0]+d>clipTicks||row[2]<0||row[2]>127)return;
 const moved={...p,row,adjusted:true};if(!stands(moved)){$('hint').textContent='Another note is in the way.';return}
 opinions[k]={...opinions[k],proposals:opinions[k].proposals.map(x=>x===p?moved:x)};showProposal(moved)
}
// What the draft's notes are in the recording. Notes nobody moved keep the time Listen heard them at.
function heardNotes(k){
 const {origin,beat,snap}=recording,at=t=>origin+t/480*beat;
 return draft.flatMap(([t,d,n,,part],i)=>{
  if(part!==k||gone.has(i))return [];
  const own=source[i]?.[0]===t?flags?.[i]?.sourceSeconds:null,start=Math.max(origin,own??at(t));
  return [{id:i,start,end:Math.max(start+.03,at(t+d)),pitch:n,flag:flagOf(i)}]
 })
}
function proposalsFrom({proposals,agreed,trust,share,unclear},k){
 const {origin,beat,snap}=recording,run=++opinionRuns,tick=s=>{const t=(s-origin)/beat*480;return Math.max(0,Math.min(clipTicks-20,snap?Math.round(t/120)*120:Math.round(t)))};
 const loud=draft.filter((n,i)=>n[4]===k&&!gone.has(i)).map(n=>n[3]).sort((a,b)=>a-b),usual=loud[loud.length>>1]??90;
 return {trust,share,unclear,agreed:agreed.map(i=>[i,draft[i][0],draft[i][2]]),proposals:proposals.map((p,j)=>{
  const id=['add','split'].includes(p.kind)?-1:p.ids[0],was=id<0?null:draft[id].slice(),t=tick(p.start),d=Math.max(20,Math.min(clipTicks,Math.round((p.end-origin)/beat*480))-t);let row=null;
  if(id<0)row=[t,d,p.pitch,usual,k];
  else if(p.kind==='pitch')row=[was[0],was[1],p.pitch,was[3],k];
  else if(p.kind==='timing')row=[t,Math.max(20,was[0]+was[1]-t),...was.slice(2)];
  const {from,seconds,curve}=p.slide??{};
  return {key:run+'.'+j,kind:p.kind,id,was,row,source:[+p.start.toFixed(3),+p.end.toFixed(3)],confidence:p.confidence,reason:p.reason,doubt:p.doubt,slide:p.slide&&{from:Math.round(from),seconds:+seconds.toFixed(3),curve:curve.map(([a,c])=>[+a.toFixed(3),Math.round(c)])}}
 })}
}
const partSound=k=>{const p=recording?.parts.get(k);return p?p.sound??p.buffer.getChannelData(0):null};
async function askSecond(){
 const k=editing,sound=partSound(k);if(secondJob)return;
 const no=k===6?'Drums have no melody to follow. The second listener is for one sung, hummed or played line.':!sound?'There is no recording behind this part. Sessions do not store recordings, so open yours again to check it.':opinionBars(heardNotes(k));
 secondNote=no?{part:k,text:no}:null;if(no)return renderReview();
 stopRegion();const job=secondJob={part:k,share:0,stop:new AbortController()};renderReview();
 try{
  const {origin,beat}=recording,rate=22050,a=Math.max(0,origin-.25),until=origin+32*beat,L=sound.slice(Math.round(a*rate),Math.round((until+.25)*rate));
  const {melody}=await hearVoice({L,rate},{melody:{}},{signal:job.stop.signal,progress:x=>{job.share=x;if(secondJob===job)drawOpinion()}});
  if(secondJob!==job)return;
  const heard=melody.notes.map(n=>({...n,start:n.start+a,end:n.end+a})).filter(n=>n.end>origin+.03&&n.start<until-.03).map(n=>({...n,...n.start<origin&&{start:origin,bend:[]},end:Math.min(until,n.end)}));
  opinions={...opinions,[k]:proposalsFrom(secondOpinion(heardNotes(k),heard),k)};if(opinions[k].trust==='none')opinions[k]={...opinions[k],proposals:[],agreed:[]}
 }catch(e){if(secondJob===job)secondNote={part:k,text:(e.message==='Stopped.'?'Stopped.':e.message)+' The draft is unchanged.'}}
 finally{if(secondJob===job){secondJob=null;if(editing===k&&opinionOpen)nextProposal(0);else renderReview()}}
}
function clearOpinions(){secondJob?.stop.abort();secondJob=secondNote=opinionAt=null;opinions={};decided={};carried=[];opinionOpen=false;stopRegion()}
// Written only once a part was checked. Keys are made again when the session opens. Undo may have
// taken back a note that was checked, and a file that names a missing note cannot be opened.
function opinionsSaved(){
 const parts=Object.entries(opinions).map(([part,{proposals,agreed,...o}])=>({part:+part,...o,agreed:agreed.filter(a=>a[0]<draft.length),proposals:proposals.filter(p=>p.id<draft.length).map(({key,...p})=>({...p,...decided[key]&&{state:decided[key]}}))}));
 return parts.length||carried.length?{parts,...carried.length&&{carried}}:null
}
function validOpinions(o,{draft:rows,source:from}){
 const int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b,num=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b,text=(t,max)=>typeof t==='string'&&t.length<=max;
 const note=(n,k)=>Array.isArray(n)&&n.length===5&&int(n[0],0,clipTicks-1)&&int(n[1],1,clipTicks)&&int(n[2],0,127)&&int(n[3],1,127)&&n[4]===k;
 const points=(a,max)=>Array.isArray(a)&&a.length<=max&&a.every(e=>Array.isArray(e)&&e.length===2&&e.every(Number.isFinite));
 const slide=s=>s===null||!!s&&num(s.from,-12800,12800)&&num(s.seconds,0,60)&&points(s.curve,4096);
 const kinds={pitch:[1,1],timing:[1,1],split:[0,1],add:[0,1],join:[1,0],remove:[1,0],slide:[1,0]};
 const proposal=(p,k)=>!!p&&Object.hasOwn(kinds,p.kind)&&(kinds[p.kind][0]?int(p.id,0,rows.length-1)&&note(p.was,k):p.id===-1&&p.was===null)&&(kinds[p.kind][1]?note(p.row,k):p.row===null)&&
  Array.isArray(p.source)&&p.source.length===2&&p.source.every(x=>num(x,0,1e6))&&(p.confidence===null||num(p.confidence,0,1))&&text(p.reason,120)&&(p.doubt===null||text(p.doubt,40))&&slide(p.slide)&&(p.kind!=='slide'||p.slide!==null)&&[undefined,'accepted','rejected'].includes(p.state)&&[undefined,true].includes(p.adjusted);
 return !!o&&Array.isArray(o.parts)&&new Set(o.parts.map(x=>x?.part)).size===o.parts.length&&o.parts.every(x=>x&&int(x.part,0,5)&&['good','mixed','none'].includes(x.trust)&&num(x.share,0,1)&&int(x.unclear,0,1e5)&&
   Array.isArray(x.agreed)&&x.agreed.length<=maxRows&&x.agreed.every(a=>Array.isArray(a)&&a.length===3&&int(a[0],0,rows.length-1)&&int(a[1],0,clipTicks-1)&&int(a[2],0,127))&&Array.isArray(x.proposals)&&x.proposals.length<=maxRows&&x.proposals.every(p=>proposal(p,x.part)))&&
  (o.carried===undefined||Array.isArray(o.carried)&&o.carried.length<=maxRows&&o.carried.every(c=>c&&int(c.part,0,5)&&points(c.rows,4096)))
}
function restoreOpinions(o){
 clearOpinions();if(!o)return;
 for(const {part,trust,share,unclear,agreed,proposals} of o.parts){
  const run=++opinionRuns;
  opinions[part]={trust,share,unclear,agreed,proposals:proposals.map(({kind,id,was,row,source,confidence,reason,doubt,slide,state,adjusted},j)=>{const key=run+'.'+j;if(state)decided[key]=state;return {key,kind,id,was,row,source,confidence,reason,doubt,slide:slide&&{from:slide.from,seconds:slide.seconds,curve:slide.curve},...adjusted&&{adjusted}}})}
 }
 carried=(o.carried??[]).map(({part,rows})=>({part,rows}))
}
// What an agent or a script reads. Ticks and pitch have the form a reply uses.
const proposalList=k=>openProposals(k).map(p=>({kind:p.kind,part:k,...p.id>=0&&{id:p.id},...p.row&&{ticks:p.row[0],pitch:p.row[2]},sourceSeconds:p.source[0],confidence:p.confidence,reason:p.reason,...p.doubt&&{draftFlag:p.doubt},...p.slide&&{slideCents:p.slide.from}}));
const readTake=window.midimancy.read;
window.midimancy.read=()=>{const list=Object.keys(opinions).flatMap(k=>proposalList(+k));return {...readTake(),...list.length&&{proposals:list}}};
function opinionPrompt(){
 const list=proposalList(0);if(!list.length)return '';
 const reply=p=>['pitch','timing'].includes(p.kind);
 return ' A second listener heard the recording differently from this draft. These are its open proposals, each with the time in the recording, its confidence and the reason. Weigh them as evidence, not as facts. A reply can take up a pitch or timing proposal as an edit: '+JSON.stringify(list.filter(reply))+'. It cannot add, remove or join notes, so mention these to the musician instead: '+JSON.stringify(list.filter(p=>!reply(p)))
}
// ---- Hearing one place alone: the recording, the draft, or the draft with the proposal.
let regionContext=null,regionTurn=0;
function stopRegion(){
 regionTurn++;const old=region;region=null;old?.job?.stop?.();
 if(old?.source){const t=regionContext.currentTime;old.gain.gain.setTargetAtTime(0,t,.005);old.source.onended=null;old.source.stop(t+.03)}
}
// Whatever else starts to play stops a preview first. That stops this too.
const previewOff=stopPreview;stopPreview=()=>{previewOff();if(region?.source){stopRegion();drawOpinion()}};
$('audition').addEventListener('click',()=>{if(region){stopRegion();drawOpinion()}});
// Seconds of the clip around a proposal.
function regionSpan(p){
 const rows=[p.row,p.was].filter(Boolean),a=Math.min(...rows.map(r=>r[0])),b=Math.max(...rows.map(r=>r[0]+r[1]));
 return [Math.max(0,clipSeconds(a)-.5),Math.min(clipSeconds(),Math.min(clipSeconds(b),clipSeconds(a)+3)+.4)]
}
// The part alone through the same engine, away from the page. It starts a beat early, so a note
// already sounding is there.
async function renderRegion(p,which,[from,to],job){
 const k=(p.row??p.was)[4],was=reviewState(),wasOriginal=original;let rows;
 try{original=false;draft=draft.slice();gone=new Set(gone);if(which==='proposal')enact(p);rows=performed(draft.filter((n,i)=>n[4]===k&&!gone.has(i)).sort(order))}
 finally{({draft,gone,flags,carried}=was);setControls(was.controls);original=wasOriginal}
 const beat=Math.max(0,Math.floor(beatAt(from))-2),start=beat*480,rate=48000,lead=from-clipSeconds(start),frames=Math.ceil((to-from+lead)*rate),hold=(auto?targets(beat):p0()).slice(),end=clipSeconds(start)+frames/rate;
 const near=rows.filter(n=>n[0]+n[1]>start&&clipSeconds(n[0])<end).map(([t,d,...rest])=>[Math.max(0,t-start),d-Math.max(0,start-t),...rest]);
 const {stems,room,...options}=mainOptions(),routes=modeled.map((r,i)=>i===k&&pianoReady(i)?pianoRow(r):null);
 const {left,right}=await renderAway({...options,once:true,duration:64,notes:near,held:hold,auto:false,mix:parts.map((_,i)=>+(i===k)),bpm:tempoAt(beat),...clip.tempos&&{tempos:tempoSlice(start)},...options.pianos&&{pianos:{...options.pianos,routes,pedals:Array(7).fill(null)}}},rate,frames,job);
 // The renderer drops silence from the end. Put it back, so all three last as long.
 return [left,right].map(x=>{const out=new Float32Array(frames-Math.round(lead*rate));out.set(x.subarray(Math.round(lead*rate),frames));return out})
}
const p0=()=>p;
function beatAt(seconds){let lo=0,hi=32;for(let i=0;i<24;i++){const m=(lo+hi)/2;if(clipSeconds(m*480)<seconds)lo=m;else hi=m}return lo}
async function hearRegion(which){
 const p=chosenProposal();if(!p)return;
 if(region?.which===which){stopRegion();return drawOpinion()}
 const at=region?.source?(regionContext.currentTime-region.began)%region.buffer.duration:0;stopRegion();
 const turn=regionTurn,mine=region={which,key:p.key,job:{}};drawOpinion();
 try{
  stopPreview();if(playing)await toggle();
  regionContext??=new AudioContext();await regionContext.resume();
  if(turn!==regionTurn)return;
  const span=regionSpan(p);let rate=48000,channels;
  if(which==='recording'){
   const sound=partSound(editing),a=recording.origin+span[0];rate=22050;channels=[new Float32Array(Math.round((span[1]-span[0])*rate))];
   channels[0].set(sound.subarray(Math.round(a*rate),Math.round(a*rate)+channels[0].length))
  }else channels=await renderRegion(p,which,span,mine.job);
  if(turn!==regionTurn)return;
  // Play or a preview began while this was being made.
  if(playing||preview||$('play').disabled){region=null;return drawOpinion()}
  // All three at one level, so the louder one does not win. Short fades keep the loop from clicking.
  let sum=0,peak=0;for(const c of channels)for(const v of c){sum+=v*v;peak=Math.max(peak,Math.abs(v))}
  const level=sum?Math.min(.9/peak,.1/Math.sqrt(sum/channels.length/channels[0].length)):1,fade=Math.round(.008*rate),buffer=regionContext.createBuffer(channels.length,channels[0].length,rate);
  channels.forEach((c,i)=>{const y=buffer.getChannelData(i);for(let j=0;j<c.length;j++)y[j]=c[j]*level*Math.min(1,j/fade,(c.length-1-j)/fade)});
  const source=regionContext.createBufferSource(),gain=regionContext.createGain(),from=looping?at%buffer.duration:0;
  source.buffer=buffer;source.loop=looping;source.connect(gain);gain.connect(regionContext.destination);
  Object.assign(mine,{source,gain,buffer,began:regionContext.currentTime-from});
  source.onended=()=>{if(region===mine){region=null;drawOpinion()}};source.start(0,from)
 }catch(e){if(turn===regionTurn){region=null;$('hint').textContent='This place could not be played. '+e.message}}
 drawOpinion()
}
// ---- Drawing.
const signedText=(x,unit)=>(x>0?'+':'−')+Math.abs(x)+' '+unit;
function proposalTitle(p){
 const name=n=>pname(n[2]);
 switch(p.kind){
  case 'pitch':return name(p.was)+' → '+name(p.row)+(p.row[0]!==p.was[0]?', '+signedText(p.row[0]-p.was[0],'ticks'):'');
  case 'timing':return name(p.row)+', start '+signedText(p.row[0]-p.was[0],'ticks');
  case 'split':return 'Strike '+name(p.row)+' again';
  // An approved note keeps its length, so then only the repeat goes.
  case 'join':return locks.has(holder(p))?'Remove the repeat of '+name(p.was):'Join '+name(p.was)+' to the one before';
  case 'remove':return 'Remove '+name(p.was);
  case 'add':return 'Add '+name(p.row);
  default:return 'Slide into '+name(p.was)
 }
}
const slideText=s=>'Slides '+(s.from<0?'up ':'down ')+(Math.abs(s.from)/100).toFixed(1)+' semitones in '+Math.round(s.seconds*1000)+' ms.';
function opinionSummary(k){
 if(secondJob)return secondJob.part===k?'Listening again · '+Math.round(100*secondJob.share)+'%':'Listening to '+partName(secondJob.part)+' · '+Math.round(100*secondJob.share)+'%';
 if(secondNote?.part===k)return secondNote.text;
 const o=opinions[k];if(!o)return recording?'A second listener can check this part against its recording.':'This part was not checked.';
 if(o.trust==='none')return 'The two listeners hear different things in this part, so nothing is proposed. That is usual for chords and for a mix of instruments.';
 const open=openProposals(k),moves=open.filter(p=>p.kind!=='slide').length,slides=open.length-moves;
 return 'Both heard '+o.agreed.length+' notes. '+(open.length?[moves&&moves+(moves===1?' change':' changes'),slides&&slides+(slides===1?' slide':' slides')].filter(Boolean).join(' and ')+' to review.':'Nothing is left to review.')+
  (o.trust==='mixed'&&moves?' The second listener was often unsure in this part. In our tests more than half of its changes to such parts were wrong, so listen to each one.':'')+(o.unclear?' '+o.unclear+' unclear places are left out.':'')
}
function drawOpinion(){
 const k=editing,has=!!recording||Object.keys(opinions).length>0,open=has&&opinionOpen,o=opinions[k],p=open&&!secondJob?chosenProposal():null,list=open?openProposals():[],moves=list.filter(x=>x.kind!=='slide');
 put($('second'),'hidden',!has);$('second').setAttribute('aria-expanded',String(open));put($('opinion'),'hidden',!open);if(!open)return;
 put($('opinionText'),'textContent',opinionSummary(k));
 $('opinionStop').hidden=!secondJob;$('opinionRun').hidden=!!secondJob||!recording;put($('opinionRun'),'textContent',o?'Check again':'Check this part');
 const agreed=secondJob?0:agreedNotes().length;$('opinionAgree').hidden=!agreed;$('opinionAgree').textContent='Approve the '+agreed+' agreed';
 // Offered only where the second listener was sure of nearly everything it heard.
 $('opinionAll').hidden=!!secondJob||o?.trust!=='good'||moves.length<2;$('opinionAll').textContent='Accept all '+moves.length;
 $('opinionItem').hidden=!p;if(!p)return;
 const plan=p.slide?bendPlan(p,(p.row??p.was)[0]):null;
 $('opinionCount').textContent=(list.indexOf(p)+1)+' of '+list.length;$('opinionName').textContent=proposalTitle(p);
 $('opinionWhy').textContent=[p.source[0].toFixed(2)+' s in the recording',p.confidence===null?'':Math.round(100*p.confidence)+'% sure',p.adjusted?'adjusted by you':'',p.doubt?'draft flag: '+p.doubt:''].filter(Boolean).join(' · ')+'. '+p.reason+(p.slide?' '+slideText(p.slide)+' '+(plan.rows?'Accepting writes it as a pitch bend.':p.kind==='slide'?plan.why:'The bend stays in this note.'):'');
 for(const [id,which] of [['hearSource','recording'],['hearDraft','draft'],['hearProposal','proposal']]){$(id).setAttribute('aria-pressed',String(region?.which===which&&region.key===p.key));$(id).classList.toggle('waiting',region?.which===which&&!region.source)}
 $('hearSource').disabled=!partSound(k);$('hearSource').title=partSound(k)?'Play this place in your recording':'Sessions do not store recordings';
 $('hearLoop').setAttribute('aria-pressed',String(looping));
 $('opinionNudge').hidden=!p.row;$('opinionAccept').disabled=p.kind==='slide'&&!plan.rows
}
// Dashed mint frames over the notes. A removal is crossed out.
function drawProposals(){
 if(!opinionOpen||original||secondJob)return;
 const grid=$('grid'),start=page*pageTicks,at=chosenProposal();
 for(const p of openProposals()){
  const [t,d,n]=p.row??p.was;if(t+d<=start||t>=start+pageTicks||rowOf(n)<0)continue;
  const x=document.createElement('span');x.className='event proposal '+p.kind+(p===at?' at':'');x.title=proposalTitle(p)+'. '+p.reason;x.onclick=()=>showProposal(p);
  const a=Math.max(t,start);x.style.left=(a-start)*100/pageTicks+'%';x.style.width=(Math.min(t+d,start+pageTicks)-a)*100/pageTicks+'%';x.style.top=rowOf(n)*100/rows+'%';grid.append(x)
 }
}
// The rows reach far enough to show the proposal in hand.
extraKeys=()=>{const p=opinionOpen&&!original&&!secondJob?chosenProposal():null;return p?.row?[p.row[2]]:[]};
reviewWatch.push(()=>{if(region&&region.key!==chosenProposal()?.key)stopRegion();drawProposals();drawOpinion()});
$('second').onclick=()=>{opinionOpen=!opinionOpen;if(!opinionOpen)stopRegion();if(opinionOpen&&!opinions[editing]&&recording&&!secondJob)askSecond();else if(opinionOpen)nextProposal(0);else renderReview()};
$('opinionRun').onclick=askSecond;$('opinionStop').onclick=()=>secondJob?.stop.abort();$('opinionClose').onclick=()=>{$('second').click();$('second').focus()};
$('opinionAgree').onclick=approveAgreed;$('opinionAll').onclick=()=>accept(openProposals().filter(p=>p.kind!=='slide'),false);
$('opinionPrev').onclick=()=>nextProposal(-1);$('opinionNext').onclick=()=>nextProposal(1);
$('opinionAccept').onclick=()=>{const p=chosenProposal();if(p)accept([p])};$('opinionReject').onclick=()=>{const p=chosenProposal();if(p)reject(p)};
$('hearSource').onclick=()=>hearRegion('recording');$('hearDraft').onclick=()=>hearRegion('draft');$('hearProposal').onclick=()=>hearRegion('proposal');
$('hearLoop').onclick=()=>{looping=!looping;if(region?.source)region.source.loop=looping;drawOpinion()};
for(const [id,dt,dp] of [['opinionLeft',-1,0],['opinionRight',1,0],['opinionUp',0,1],['opinionDown',0,-1]])$(id).onclick=()=>adjust(dt*+$('step').value,dp);
