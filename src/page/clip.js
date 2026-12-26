// Identity follows the original attack, even when the event moves in time.
const factoryNotes=structuredClone(notes);
let clip={title:'Duath Maethor V4',bar:17,us:571429,imported:false};
const partNames=['Prism Lead','Electric keys','Rubber bass','Glass reply','Aurora pad','Pulse clav','Volt kit'];
const bpm=()=>clip.imported?60000000/clip.us:105;
// Imported clips may carry clip.tempos: [tick, µs per quarter] pairs at 480 PPQ from the first bar.
function tempoAt(b){let us=clip.us;for(const [t,u] of clip.tempos||[])if(t<=b*480)us=u;return clip.imported?60000000/us:105}
// Seconds from tick a to tick b, following the tempo map.
function clipSeconds(b=15360,a=0){
 const map=clip.tempos||[[0,clip.imported?clip.us:60000000/105]];let s=0;
 map.forEach(([t,us],i)=>{const lo=Math.max(a,t),hi=Math.min(b,map[i+1]?.[0]??Infinity);if(hi>lo)s+=(hi-lo)/480*us/1e6});
 return s
}
function tempoText(c=clip){
 if(!c.tempos)return (c.imported?60000000/c.us:105).toFixed(2)+' BPM';
 const all=c.tempos.map(([,us])=>60000000/us);
 return Math.min(...all).toFixed(2)+'–'+Math.max(...all).toFixed(2)+' BPM, '+(c.tempos.length-1)+' tempo change'+(c.tempos.length>2?'s':'')
}
// The rows of the editor, top to bottom, as MIDI pitches.
let lanes=[],rows=25;
let source=notes.map(n=>n.slice()),lead=source.map((n,i)=>n[4]===0?i:-1).filter(i=>i>=0);
let harmony=false;
// draft holds one row per source ID, then a row for each added note. Rows are replaced, never
// changed in place, so an undo step can share them. A deleted note keeps its row and its ID and
// is listed in gone. lead holds the live notes of part 0. shown holds every note of the part in
// the editor, deleted ones included. chosen is -1 when that part is empty.
let editing=0,gone=new Set(),shown=lead.slice();
const maxNotes=4096,maxRows=8192;
let draft=source.map(n=>n.slice()),locks=new Set(),chosen=lead[0],page=0,original=false,history=[],variant=0;
// Review notes from a Spectrum trace: note ID → {reason, sourceSeconds}. A null reason is not flagged.
let flags=null;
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
