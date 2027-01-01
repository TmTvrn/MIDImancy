// A standalone transport inside Loom. The private clock keeps the V4 take intact.
// Everything that decides which events exist and when they fall.
const scoreKeys=['rows','bars','bpm','timing','swing','human','transition','locked','seed','automation','words'];
function sameScore(a,b){
 if(a===b||a!==a&&b!==b)return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;
 if(a.length!==b.length)return false;
 if(a.length>=0){for(let i=0;i<a.length;i++)if(!sameScore(a[i],b[i]))return false;return true}
 let n=0;
 for(const k in a){if(!sameScore(a[k],b[k]))return false;n++}
 for(const k in b)n--;
 return !n
}
// Decibels that bring sampled percussion, melody and harmony level with the synths.
const sampledLane=[0,4.5,2];
class Production{
 constructor(options,port){
  this.port=port;this.frame=this.cursor=0;this.step=-1;
  const c=options.production;
  this.low=new Pocket(c.bpm,c.low);
  this.silk=new SilkRack({silkSolo:true,silk:{effect:false,settings:c.settings}},c.bpm);
  this.kit=new Mirage(c.bpm);
  this.voice=new PhonemeVoice();
  this.deck=new Rework(c.fx);this.deck.load(options.sample);
  this.space=new OrbitSpace(sampleRate,c.bpm,c.space);
  this.players=options.samples?new Players(options.samples):null;this.sampledNote=[0,0,0,0,0];
  // Rendered stems for rows 2 to 4, as {row:{left,right,rate,gain}|null}. They start with the loop.
  this.stems=null;this.stemL=new Float32Array(128);this.stemR=new Float32Array(128);this.laneL=new Float32Array(128);this.laneR=new Float32Array(128);this.open=new Float64Array(7).fill(1);
  this.once=!!options.once;this.ended=false;this.builds=0;
  // Reused for every hit: the players copy what they need before returning.
  this.drum=[0,0,0,0,6,null,null,0];this.key=[0,0,0,0,0];this.cut={};
  this.update(c);if(options.stems)this.furnish(options.stems);
  port.onmessage=({data:m})=>{
   if(m.dispose)this.done=true;
   if(m.samples)(this.players??=new Players()).configure(m.samples);
   if(m.production)this.update(m.production);
   if(m.stems)this.furnish(m.stems)
  }
 }
 furnish(rows){
  this.stems??=new Stems();for(const k in rows)if(!this.stems.rows[k])this.open[k]=this.config.mute[k]?0:1;
  this.stems.configure(rows,this.frame/sampleRate)
 }
 // The next n frames of every stem, with a new pass beginning where the loop does.
 lay(n){
  const {stems,stemL,stemR,laneL,laneR,open,clock,config}=this,turn=this.once||this.ended?n:Math.max(0,Math.min(n,clock.frames-this.frame));
  stemL.fill(0);stemR.fill(0);
  for(let from=0,to=turn;;from=to,to=n){
   for(let k=2;k<5;k++){
    const aim=config.mute[k]?0:1;laneL.fill(0);laneR.fill(0);if(!stems.read(k,laneL,laneR,from,to)){open[k]=aim;continue}
    let g=open[k];for(let i=from;i<to;i++){g+=(aim-g)*.004;stemL[i]+=laneL[i]*g;stemR[i]+=laneR[i]*g}open[k]=g
   }
   if(to===n)break;stems.seek(0,true)
  }
 }
 update(c){
  this.low.beat=sampleRate*60/clip(c.bpm||96,20,400);
  this.silk.bpm=c.bpm;
  this.low.configure(c.low);this.deck.configure(c.fx);this.space.configure(c.space,c.bpm);
  this.silk.configure({settings:c.settings,forms:c.forms??{}});
  // A slider move leaves the events alone. Only a changed score recompiles.
  const old=this.config;
  this.config=c;this.route();
  // The same object may have been edited in place, so it always recompiles.
  if(old&&old!==c&&scoreKeys.every(k=>sameScore(old[k],c[k])))return;
  this.builds++;
  this.line=syllables(c.words);
  this.clock=new StepTimeline(c,sampleRate);
  this.cursor=0;let word=0;
  for(const e of this.clock.events){
   if(e.row===5)e.syllable=this.line.length?this.line[word++%this.line.length]:null;
   if(e.frame<this.frame)this.cursor++
  }
 }
 // Percussion, melody and harmony may play a sampled instrument in place of the synth.
 route(){
  if(!this.players)return;
  const routes=Array(7).fill(null),s=this.config.samples;
  if(s)for(let k=0;k<3;k++)if(s[k])routes[k+2]={id:s[k].id,gain:sampledLane[k]};
  this.players.configure({routes})
 }
 sampled(row,n,v,frames){
  if(!this.players?.on)return false;
  const k=this.sampledNote;k[2]=n;k[3]=v;k[4]=row;return this.players.note(k,frames)
 }
 hit(e){
  const c=this.config,{row,step,velocity:v}=e;
  if(c.mute[row]||this.stems?.rows[row])return;
  const n=c.pitch[row][step],len=c.length[row][step];
  const frames=Math.round(len*this.clock.stepFrames);
  switch(row){
   case 0:this.low.kick(n,v);break;
   case 1:this.low.bass(n,v,len/4);break;
   case 2:{if(this.sampled(2,n,v,frames))break;const d=this.drum;d[2]=n;d[3]=v;d[7]=(step%3-1)*.24;this.kit.hit(d);break}
   case 3:case 4:{
    const s=this.silk,patch=s.index[c.instruments[row-3]],k=this.key;
    k[2]=n;k[3]=v;k[4]=row;
    if(!this.sampled(row,n,v,frames))s.note(k,frames,null,patch);
    if(row===4)for(let j=0;j<2;j++){
     const interval=j?c.color[step]:7;
     if(interval&&n+interval<=108){k[2]=n+interval;k[3]=v*.74;if(!this.sampled(row,k[2],k[3],frames))s.note(k,frames,null,patch)}
    }
    break
   }
   case 5:this.voice.sing(e.syllable,n,frames,v,c.voice);break;
   case 6:{
    // Split the current selection before pitching, stretching or reversing.
    const {start,end}=c.slice,region=c.region?.[step]||0,span=(end-start)/8;
    const o=Object.assign(this.cut,c.slice);
    o.start=region?start+(region-1)*span:start;o.end=region?start+region*span:end;
    o.pitch=c.slice.pitch+n-60;o.gain=v*.006;
    this.deck.trigger(o);
    break
   }
  }
 }
 process([l,r]){
  if(this.done)return false;
  const t=this.clock,s=this.silk,low=this.low,kit=this.kit,d=this.deck,space=this.space,P=this.players?.on||this.players?.sampler.count?this.players:null;
  const stems=this.stems?.on?this.stems:null;if(stems)this.lay(l.length);
  // Silk has rendered up to here: the next event, the loop point or the end of the block.
  let ahead=0;
  for(let i=0;i<l.length;i++){
   if(this.frame>=t.frames&&!this.ended){
    if(this.once){this.ended=true;this.send=t.value('send',t.frames-1,.45);this.throw=0}
    else{this.frame=this.cursor=0;this.step=-1}
   }
   const f=this.frame++;
   if(P&&P.at===0)P.fill();
   while(this.cursor<t.events.length&&t.events[this.cursor].frame<=f)this.hit(t.events[this.cursor++]);
   if(!this.ended&&Math.floor(f/t.stepFrames)!==this.step){
    this.step=Math.floor(f/t.stepFrames);this.port.postMessage(this.step)
   }
   if(!this.ended&&!(f&15)){
    this.send=t.value('send',f,.45);this.throw=t.value('throw',f,0)
   }
   const bass=low.next(),voice=this.voice.next();
   if(i===ahead){
    const next=this.cursor<t.events.length?t.events[this.cursor].frame:this.ended?Infinity:t.frames;
    ahead=Math.min(l.length,i+Math.max(1,next-f));s.run(i,ahead)
   }
   kit.next();
   let left=s.outL[i]+voice+.84*kit.left,right=s.outR[i]+voice+.84*kit.right;
   if(P){const q=P.at;P.at=q+1===playerSpan?0:q+1;for(let k=2;k<5;k++)if(P.live[k]){left+=P.L[k][q];right+=P.R[k][q]}}
   if(stems){left+=this.stemL[i];right+=this.stemR[i]}
   // The low end stays mono and clear of the insert chain. Throw just the
   // upper mix into the spaces, allowing previous sends to decay across bars.
   d.next(left,right);
   space.process(d.left,d.right,this.send,this.throw);
   const gain=.84*(.47+.53*low.duck);
   l[i]=.94*Math.tanh(bass+gain*space.left);r[i]=.94*Math.tanh(bass+gain*space.right)
  }
  return true
 }
}
