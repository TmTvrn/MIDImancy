// The take under edit: its notes, the rules for changing them, suggestions and undo.
let source=notes.map(n=>n.slice()),lead=source.map((n,i)=>n[4]===0?i:-1).filter(i=>i>=0);
// draft holds one row per source ID, then a row for each added note. Rows are replaced, never
// changed in place, so an undo step can share them. A deleted note keeps its row and its ID and
// is listed in gone. lead holds the live notes of part 0. shown holds every note of the part in
// the editor, deleted ones included. chosen is -1 when that part is empty.
let editing=0,gone=new Set(),shown=lead.slice();
const maxNotes=4096,maxRows=8192;
let draft=source.map(n=>n.slice()),locks=new Set(),chosen=lead[0],page=0,original=false,history=[],variant=0;
// Review notes from a Spectrum trace: note ID → {reason, sourceSeconds}. A null reason is not flagged.
let flags=null;
// The rows of notes that differ from the source, for the arrangement. update() keeps both.
let edited=new Set();
// Where each take came from: {id, parent, seed, kind} per accepted reply or suggestion.
// It is not hashed. Undo checkpoints record how many entries had ever been added, not the
// length, which stops changing at the 256-entry cap, so undo trims it there too.
let lineage=[],descents=0;
function descend(parent,kind,seed=null){lineage.push({id:revision(),parent,seed,kind});descents++;if(lineage.length>256)lineage.shift()}
const flagOf=i=>gone.has(i)?null:flags?.[i]?.reason??null,flagCount=()=>draft.reduce((n,_,i)=>n+!!flagOf(i),0);
const order=(a,b)=>a[0]-b[0];
const changes=i=>i>=source.length||gone.has(i)||source[i].some((v,j)=>v!==draft[i][j]);
function regroup(){
 lead=[];shown=[];
 draft.forEach((n,i)=>{if(n[4]===0&&!gone.has(i))lead.push(i);if(n[4]===editing)shown.push(i)})
}
// True when the draft moves lead notes in pitch or start only, in order and in range. Sessions
// made before the other parts could be edited all pass, and are still written the same way.
function leadOnly(from,take,off,[min,max]){
 let last=0;
 return !off.size&&take.length===from.length&&take.every((d,i)=>{
  const n=from[i],free=n[4]===0;
  if(free&&(d[0]<last||d[2]<min||d[2]>max))return false;
  if(free)last=d[0];
  return n.every((v,j)=>v===d[j]||free&&(j===0||j===2))
 })
}
const leadSpan=(from,imported)=>imported?pitchRange(from.filter(n=>n[4]===0).map(n=>n[2])):[60,84];
// The pitches a pasted reply may use: the original range, plus any lead note already outside it.
function leadRange(){
 const [min,max]=leadSpan(source,clip.imported),own=lead.map(i=>draft[i][2]);
 return [Math.min(min,...own),Math.max(max,...own)]
}
function pitchRange(pitches){
 const min=Math.max(0,Math.min(103,Math.min(...pitches)-3));
 return [min,Math.min(127,Math.max(min+24,Math.max(...pitches)+3))]
}
// Whether a row can stand as note i: inside the clip and clear of its own pitch in that part.
function fits(i,[t,d,n,v,k],take=draft){
 return [t,d,n,v,k].every(Number.isInteger)&&t>=0&&d>0&&t+d<=clipTicks&&n>=0&&n<=127&&v>0&&v<=127&&k>=0&&k<=6&&
  !take.some((o,j)=>j!==i&&o[2]===n&&o[4]===k&&Math.max(t,o[0])<Math.min(t+d,o[0]+o[1])&&!gone.has(j))
}
function amend(i,row,take=draft){
 if(!take[i]||locks.has(i)||gone.has(i)||String(row)===String(take[i])||!fits(i,row,take))return false;
 take[i]=row;return true
}
// The stricter rule for suggestions and pasted replies: lead only, in range, no crossing the next attack.
function revise(i,dt,dp,take=draft,[min,max]=leadRange()){
 if(!lead.includes(i)||!Number.isInteger(dt)||!Number.isInteger(dp))return false;
 const [t,d,n,v,k]=take[i],a=t+dt,p=n+dp,gap=clip.imported?0:24;
 if(p<min||p>max)return false;
 if(dt)for(const j of lead){
  if(j===i)continue;
  const at=take[j][0];if(at<t||at===t&&j<i?a<at+gap:a>at-gap)return false
 }
 return amend(i,[a,d,p,v,k],take)
}
function proposal(){
 if(clip.imported)return [];
 const edits=variant%2===0?[[1,-30,0],[3,60,2],[8,30,0],[14,-60,4],[19,0,-2],[24,60,0],[29,-30,3],[38,30,0],[41,0,3]]:[[1,0,2],[3,-30,0],[8,0,3],[14,30,0],[19,0,-4],[24,-30,4],[29,0,6],[38,-30,2],[41,30,0]];
 const ids=source.flatMap((n,i)=>n[4]===0?[i]:[]);
 return edits.map(([j,t,p])=>({id:ids[j],ticks:source[ids[j]][0]+t,pitch:source[ids[j]][2]+p})).filter(e=>lead.includes(e.id))
}
// What other files want an undo step to hold: {save, load}. save returns fields for the snapshot.
const takeKeeps=[];
function snapshot(){return {...Object.assign({},...takeKeeps.map(k=>k.save())),notes:draft.slice(),gone:[...gone],editing,locks:[...locks],chosen,variant,lineage:descents,marks:noteMarks,...flags&&{flags:structuredClone(flags)}}}
function checkpoint(entry=snapshot()){
 history.push(entry);if(history.length>64)history.shift()
}
function controlCheckpoint(gesture){
 if(gesture&&history.at(-1)?.gesture===gesture)return;
 checkpoint({gesture,curves,held:held.slice(),auto,frozen,lineage:descents});$('undo').disabled=false
}
function update(){
 regroup();
 const seq=(original?source.slice():draft.filter((_,i)=>!gone.has(i))).sort(order);
 notes.splice(0,notes.length,...seq);edited=new Set(original?[]:draft.filter((_,i)=>changes(i)));send({notes:performed(seq)});scoreMoved();renderReview();
 if(!playing)paint(beat,p,0,0)
}
const notesUpdated=n=>n+(n===1?' note':' notes')+' updated.';
function propose(edits){
 if(!Array.isArray(edits)||edits.length>lead.length)throw Error('Invalid edits');
 checkpoint();let applied=[];const range=leadRange();
 for(const e of edits){
  if(!e||!lead.includes(e.id)||!Number.isInteger(e.ticks)||!Number.isInteger(e.pitch))continue;
  let n=draft[e.id];if(revise(e.id,e.ticks-n[0],e.pitch-n[2],draft,range))applied.push(e.id)
 }
 if(applied.length){chosen=applied[0];editing=0;page=pageAt(draft[chosen][0]);original=false;update()}else history.pop();
 $('hint').textContent=notesUpdated(applied.length)+' Approved notes stay locked. Undo restores the previous take.';
 return applied
}
$('undo').onclick=()=>{
 const h=history.pop();if(!h)return;
 if(h.lineage<descents){lineage.length=Math.max(0,lineage.length-(descents-h.lineage));descents=h.lineage}
 if(h.curves){
  curves=h.curves;held=h.held;auto=h.auto;frozen=h.frozen;send({curves,held,auto,frozen});edit();
  $('auto').textContent=auto?'Pause moves':'Resume moves';$('undo').disabled=!history.length;
  if(!playing)paint(beat,targets(beat),0,0);
  $('status').textContent='Restored previous controls.';return
 }
 draft=h.notes;gone=new Set(h.gone);editing=h.editing;locks=new Set(h.locks);chosen=h.chosen;variant=h.variant;if(h.flags)flags=h.flags;noteMarks=h.marks;for(const k of takeKeeps)k.load(h);
 if(draft[chosen])page=pageAt(draft[chosen][0]);original=false;update()
};
$('original').onclick=()=>{original=true;update()};$('draft').onclick=()=>{original=false;update()};
$('suggest').onclick=()=>{const parent=revision();if(propose(proposal()).length)descend(parent,'suggest',variant);variant++};
