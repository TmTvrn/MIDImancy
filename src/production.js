// A standalone transport inside Loom. The private clock keeps the V4 take intact.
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
  this.once=!!options.once;this.ended=false;
  this.update(c);
  port.onmessage=({data:m})=>{
   if(m.dispose)this.done=true;
   if(m.production)this.update(m.production)
  }
 }
 update(c){
  this.config=c;
  this.low.beat=sampleRate*60/Math.max(20,Math.min(400,c.bpm||96));
  this.silk.bpm=c.bpm;
  this.low.configure(c.low);this.deck.configure(c.fx);this.space.configure(c.space,c.bpm);
  this.silk.configure({settings:c.settings,pewterBody:c.pewterBody??'shell',stringTouch:c.stringTouch??{},models:c.models??{}});
  this.line=syllables(c.words);
  this.clock=new StepTimeline(c,sampleRate);
  this.cursor=0;let word=0;
  for(const e of this.clock.events){
   if(e.row===5)e.syllable=this.line.length?this.line[word++%this.line.length]:null;
   if(e.frame<this.frame)this.cursor++
  }
 }
 hit(e){
  const c=this.config,{row,step,velocity:v}=e;
  if(c.mute[row])return;
  const n=c.pitch[row][step],len=c.length[row][step];
  const frames=Math.round(len*this.clock.stepFrames);
  switch(row){
   case 0:this.low.kick(n,v);break;
   case 1:this.low.bass(n,v,len/4);break;
   case 2:this.kit.hit([0,0,n,v,6,null,null,(step%3-1)*.24]);break;
   case 3:case 4:{
    const s=this.silk,patch=s.index[c.instruments[row-3]];
    s.note([0,0,n,v,row],frames,null,patch);
    if(row===4)for(const interval of [7,c.color[step]])if(interval&&n+interval<=108)
     s.note([0,0,n+interval,v*.74,row],frames,null,patch);
    break
   }
   case 5:this.voice.sing(e.syllable,n,frames,v,c.voice);break;
   case 6:{
    // Split the current selection before pitching, stretching or reversing.
    const {start,end}=c.slice,region=c.region?.[step]||0,span=(end-start)/8;
    this.deck.trigger({...c.slice,start:region?start+(region-1)*span:start,
     end:region?start+region*span:end,pitch:c.slice.pitch+n-60,gain:v*.006});
    break
   }
  }
 }
 process([l,r]){
  if(this.done)return false;
  const t=this.clock,s=this.silk,low=this.low,kit=this.kit,d=this.deck,space=this.space;
  for(let i=0;i<l.length;i++){
   if(this.frame>=t.frames&&!this.ended){
    if(this.once){this.ended=true;this.send=t.value('send',t.frames-1,.45);this.throw=0}
    else{this.frame=this.cursor=0;this.step=-1}
   }
   const f=this.frame++;
   while(this.cursor<t.events.length&&t.events[this.cursor].frame<=f)this.hit(t.events[this.cursor++]);
   if(!this.ended&&Math.floor(f/t.stepFrames)!==this.step){
    this.step=Math.floor(f/t.stepFrames);this.port.postMessage(this.step)
   }
   if(!this.ended&&!(f&15)){
    this.send=t.value('send',f,.45);this.throw=t.value('throw',f,0)
   }
   const bass=low.next(),voice=this.voice.next();
   kit.next();s.render();
   // The low end stays mono and clear of the insert chain. Throw just the
   // upper mix into the spaces, allowing previous sends to decay across bars.
   d.next(s.left+voice+.84*kit.left,s.right+voice+.84*kit.right);
   space.process(d.left,d.right,this.send,this.throw);
   const gain=.84*(.47+.53*low.duck);
   l[i]=.94*Math.tanh(bass+gain*space.left);r[i]=.94*Math.tanh(bass+gain*space.right)
  }
  return true
 }
}
