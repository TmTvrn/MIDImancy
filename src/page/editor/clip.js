// Identity follows the original attack, even when the event moves in time.
const factoryNotes=structuredClone(notes);
// A note is a row: [start, length, pitch, velocity, part]. Time is in ticks, 480 to a quarter.
// A clip is eight bars of 4/4 and a page of the editor is two of them.
const clipTicks=15360,pageTicks=3840,pageAt=t=>Math.floor(t/pageTicks);
let clip={title:'Duath Maethor V4',bar:17,us:571429,imported:false};
const partNames=['Prism Lead','Electric keys','Rubber bass','Glass reply','Aurora pad','Pulse clav','Volt kit'];
const bpm=()=>clip.imported?60000000/clip.us:105;
// Imported clips may carry clip.tempos: [tick, µs per quarter] pairs at 480 PPQ from the first bar.
function tempoAt(b){let us=clip.us;for(const [t,u] of clip.tempos||[])if(t<=b*480)us=u;return clip.imported?60000000/us:105}
// Seconds from tick a to tick b, following the tempo map.
function clipSeconds(b=clipTicks,a=0){
 const map=clip.tempos||[[0,clip.imported?clip.us:60000000/105]];let s=0;
 map.forEach(([t,us],i)=>{const lo=Math.max(a,t),hi=Math.min(b,map[i+1]?.[0]??Infinity);if(hi>lo)s+=(hi-lo)/480*us/1e6});
 return s
}
function tempoText(c=clip){
 if(!c.tempos)return (c.imported?60000000/c.us:105).toFixed(2)+' BPM';
 const all=c.tempos.map(([,us])=>60000000/us);
 return Math.min(...all).toFixed(2)+'–'+Math.max(...all).toFixed(2)+' BPM, '+(c.tempos.length-1)+' tempo change'+(c.tempos.length>2?'s':'')
}
// What the engine hears from an imported clip. A held pedal lengthens notes
// to its release, bends and modulation become the voice's per-note expression
// (slot 5), CC11 scales velocity, and a note that crosses a tempo change is
// measured at the tempo where it starts. Stored notes never change.
// review.js leaves out what it added to the controllers while Original plays.
let playedControls=()=>clip.controls;
function performed(seq){
 const map=clip.tempos,controls=playedControls();
 if(!map&&!controls)return seq;
 const last=(list,t)=>{let lo=0,hi=list.length;while(lo<hi){const m=lo+hi>>1;if(list[m][0]<=t)lo=m+1;else hi=m}return lo-1};
 const at=(list,t,rest)=>{const i=list?last(list,t):-1;return i<0?rest:list[i][1]};
 const starts=new Map();
 for(const [t,,n,,k] of seq){const key=k*128+n;if(!starts.has(key))starts.set(key,[]);starts.get(key).push(t)}
 return seq.map(n=>{
  // A modeled piano has real pedals, so its keys go up when the player lifted them.
  const [t,d,pitch,v,k]=n,c=controls?.[k],own=pianoReady(k);let end=t+d,vel=v,expr=null;
  if(c){
   const pedal=own?null:c.sustain;let i=pedal?last(pedal,end-1):-1;
   if(i>=0&&pedal[i][1]>=64){
    while(++i<pedal.length&&pedal[i][1]>=64);
    end=Math.max(end,Math.min(pedal[i]?.[0]??clipTicks,starts.get(k*128+pitch).find(s=>s>t)??clipTicks,clipTicks))
   }
   vel=Math.max(1,Math.round(v*at(c.expression,t,127)/127));
   const bend=at(c.bend,t,0),mod=at(c.modulation,t,0);
   if(!own&&(bend||mod))expr={bend:bend/8192*200,vib:1+2*mod/127}
  }
  let len=end-t;
  if(map?.some(([m])=>m>t&&m<end))len=clipSeconds(end,t)*1e6/at(map,t,clip.us)*480;
  if(len===d&&vel===v&&!expr)return n;
  const out=[t,len,pitch,vel,k];if(expr)out[5]=expr;return out
 })
}
