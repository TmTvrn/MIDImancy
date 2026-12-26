// Sampled instruments on the arrangement's parts. A part with a sampled sound leaves
// its synth silent, except for keys the instrument does not have. Voices are rendered
// a few frames at a time, one buffer per part, so each part keeps its own mixer
// channel. A note still starts on its exact frame.
const playerSpan=32,playerParts=7;
// Decibels that bring the packs level with the synths they replace.
const playerTrim=[3,0,2,1,1,0,4];
class Players{
 constructor(o){
  this.sampler=new Sampler(48);this.routes=Array(playerParts).fill(null);this.gain=new Float64Array(playerParts).fill(1);
  this.L=Array.from({length:playerParts},()=>new Float32Array(playerSpan));this.R=Array.from({length:playerParts},()=>new Float32Array(playerSpan));
  this.live=new Uint8Array(playerParts);this.at=0;this.quiet=0;this.on=false;
  if(o)this.configure(o)
 }
 // {load:{id:zones}, unload:[ids], routes:[{id,gain}|null × 7]}
 configure(o){
  if(o.load)for(const id in o.load)this.sampler.load(id,o.load[id]);
  if(o.unload)for(const id of o.unload)this.sampler.unload(id);
  if(Array.isArray(o.routes))for(let k=0;k<playerParts;k++){
   const r=o.routes[k],id=r?.id??null;
   if(id!==this.routes[k])this.hush(k);
   this.routes[k]=id;this.gain[k]=10**(((r?.gain??0)+playerTrim[k])/20)
  }
  this.on=this.routes.some(id=>id!==null&&this.sampler.instruments.has(id))
 }
 hush(part){for(const v of this.sampler.voices)if(!v.dead&&v.lane===part)v.stop(.02)}
 reset(){this.sampler.reset();this.live.fill(0);this.at=0;this.quiet=0;for(let k=0;k<playerParts;k++){this.L[k].fill(0);this.R[k].fill(0)}}
 // True when a sample answers the note.
 note(n,frames){
  const part=n[4],id=this.routes[part];if(id==null)return false;
  const s=this.sampler,from=s.serial,vel=Math.max(1,Math.min(127,Math.round(n[3])));
  if(!s.note(id,n[2],vel,frames/s.rate,this.gain[part]))return s.instruments.get(id)?.covers(n[2],vel)??false;
  const bend=n[5]?.bend?2**(n[5].bend/1200):1,at=this.at,L=this.L[part],R=this.R[part];
  this.live[part]=1;this.quiet=0;
  for(let i=0;i<s.voices.length;i++){
   const v=s.voices[i];if(v.dead||v.serial<=from)continue;
   v.lane=part;v.step*=bend;
   // The rest of this span, which fill() has already begun. Later spans follow in turn.
   v.render(L,R,at,playerSpan-at)
  }
  return true
 }
 // Fills the next span. Call before reading frame 0 of it.
 fill(){
  const {sampler:s,live,L,R}=this;
  for(let k=0;k<playerParts;k++)if(live[k]){L[k].fill(0);R[k].fill(0);live[k]=0}
  let n=0;
  for(let pass=0;pass<2;pass++){
   const list=pass?s.retiring:s.voices;
   for(let i=0;i<list.length;i++){const v=list[i];if(v.dead)continue;const k=v.lane;live[k]=1;v.render(L[k],R[k],0,playerSpan);if(!v.dead)n++}
  }
  s.count=n
 }
}
