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
let low=60,high=84,rows=25;
let source=notes.map(n=>n.slice()),lead=source.map((n,i)=>n[4]===0?i:-1).filter(i=>i>=0);
let harmony=false;
let draft=source.map(n=>n.slice()),locks=new Set(),chosen=lead[0],page=0,original=false,history=[],variant=0;
// Review notes from a Spectrum trace: lead ID → {reason, sourceSeconds}. A null reason is not flagged.
let flags=null;
// Where each take came from: {id, parent, seed, kind} per accepted reply or suggestion.
// It is not hashed. Undo checkpoints record how many entries had ever been added, not the
// length, which stops changing at the 256-entry cap, so undo trims it there too.
let lineage=[],descents=0;
function descend(parent,kind,seed=null){lineage.push({id:revision(),parent,seed,kind});descents++;if(lineage.length>256)lineage.shift()}
const flagOf=i=>flags?.[i]?.reason??null,flagCount=()=>lead.filter(flagOf).length;
const order=(a,b)=>a[0]-b[0];
const changes=i=>draft[i][0]!==source[i][0]||draft[i][2]!==source[i][2];
