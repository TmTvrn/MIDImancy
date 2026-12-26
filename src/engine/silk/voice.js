// One pooled Silk voice: pitch, envelopes, drift, sends and the shared drive.
// The patch supplies the sound. A patch in silkPatch is an object with
//   begin(v)          set phases and state for a new note (optional)
//   shape(v)          once per span: write targets into v.k from time and controls
//   render(v,L,R)     add SPAN samples into the cleared stereo buffers
//   vibrato, drift    pitch movement in cents (optional)
//   fx                sends [hall, shimmer, chorus, echo, dub], scaled by Space
const silkPatch={};
const silkSlew=1-Math.exp(-SPAN/(.018*sampleRate));
const wanderSlew=1-Math.exp(-SPAN/(.31*sampleRate));
const silkDry=[1,0,0,.21,0];
class SilkVoice{
 constructor(){
  this.L=new Float64Array(SPAN);this.R=new Float64Array(SPAN);
  this.ph=new Float64Array(32);this.st=new Float64Array(256);
  this.k=new Float64Array(32);this.q=new Float64Array(32);this.rng=new Int32Array(1);
  this.course=new SilkCourse();
  this.falloff=Math.exp(-SPAN/(.022*sampleRate));
  // Every number a voice uses exists from the start, so all pooled voices
  // share one layout whatever they play first.
  this.dead=true;this.end=false;this.lite=false;this.secondary=false;this.organ=false;
  this.patch=this.slot=this.key=this.parent=this.cabinet=null;this.sound=null;
  this.part=this.age=this.serial=this.form=0;
  this.energy=this.left=this.right=this.amp=this.rel=this.release=this.attack=0;
  this.note=this.hz=this.fund=this.velocity=this.gain=this.hold=this.pan=this.blend=0;
  this.w0=this.dw=this.f=this.bend=this.glide=this.startOffset=this.pressure=this.vibrato=this.throw=0;
  this.brightness=this.motion=this.space=this.driveMix=this.spin=0;
  this.time=this.beat=this.lfo=this.slow=this.wander=this.wanderTo=this.airLift=0;
  this.fx=this.aura=this.wash=this.echo=this.dub=this.warmL=this.warmR=this.pole=0;
  this.bpm=105;
 }
 begin(n,patch,slot,hold,serial,from,liveKey,offset=0,secondary=false){
  this.patch=patch;this.sound=silkPatch[patch.id];this.organ=patch.id==='orbit';this.slot=slot;this.part=n[4];this.serial=serial;
  this.note=clip(n[2]+offset,12,108);this.key=liveKey;this.secondary=secondary;
  this.hz=440*Math.pow(2,(this.note-69)/12);
  this.fund=this.hz/sampleRate;
  this.velocity=clip(n[3]/100,.01,1.27);
  // Pivot dynamics at a normal playing velocity, preserving the default gain.
  this.gain=this.velocity**1.66*patch.level*(this.velocity/.84)**(2*(slot[5]-.5));
  this.driveMix=slot[6];this.warmL=this.warmR=0;this.pole=1-Math.exp(-TAU*9200/sampleRate);
  this.hold=hold;this.age=0;this.dead=false;this.end=false;
  this.amp=this.energy=this.left=this.right=0;this.rel=1;this.release=0;
  const exp=n[5]&&typeof n[5]==='object'?n[5]:null;
  this.vibrato=exp?.vib??1;
  this.pressure=exp?.pressure??0;
  this.bend=(exp?.bend??0)/1200;
  this.glide=exp?.glide??(from?patch.glide??.038:0);
  this.startOffset=from&&this.glide>0?clip(Math.log2(from/this.hz),-.75,.75):0;
  this.throw=secondary?0:exp?.throw??0;
  this.brightness=slot[0];this.motion=slot[1];this.space=slot[3];
  this.attack=1/Math.max(1,sampleRate*patch.attack*2**(8*(slot[4]-.5)));
  this.spin=wrap(serial*.381966+this.note*.1527);
  this.rng[0]=Math.imul(serial*16807+this.note*7919+1|0,2654435761|0);
  this.wander=this.wanderTo=2*this.spin-1;
  this.fx=this.aura=this.wash=this.echo=this.dub=0;
  this.st.fill(0);this.k.fill(0);this.q.fill(0);
  // Golden-ratio phases: every note starts with a different interference.
  for(let j=0;j<32;j++)this.ph[j]=wrap(this.spin+j*.6180339887);
  this.sound.begin?.(this)
 }
 off(seconds){
  if(this.dead||this.end&&seconds==null)return;
  this.end=true;this.key=null;
  const time=seconds??this.patch.release*(.25+1.6*this.slot[2]);
  this.release=this.rel/Math.max(1,time*sampleRate)
 }
 // Once per span: smooth the panel's controls, then pitch, drift and sends.
 modulate(p,frame,solo){
  const t=this.time=this.age/sampleRate,s=this.slot,sound=this.sound;
  const morph=this.part===0&&!solo?(p[0]-50)*.0045:0;
  const sweep=solo?0:(p[4]-65)*.002;
  const slew=this.age?silkSlew:1;
  this.brightness+=(clip(s[0]+morph+sweep)-this.brightness)*slew;
  this.motion+=(s[1]-this.motion)*slew;
  this.driveMix+=(s[6]-this.driveMix)*slew;
  if(this.parent)this.blend+=(2*this.parent[7]-this.blend)*slew;
  this.space+=(s[3]-this.space)*slew;
  this.beat=(frame/sampleRate)*(this.bpm/60);
  this.lfo=sine(.158*t+this.spin);this.slow=sine(.087*t+.16+this.spin*.77);
  const lift=this.airLift=this.pressure?this.pressure*clip(t*10)*clip((this.hold-this.age)/(.12*sampleRate)):0;
  // Analog drift: a small fixed offset per note plus a slow random walk.
  if((this.age&8191)===0){const r=this.rng[0]=Math.imul(1664525,this.rng[0])+1013904223|0;this.wanderTo=r*4.656612873e-10}
  this.wander+=(this.wanderTo-this.wander)*wanderSlew;
  let cents=(sound.drift??1.4)*(.45*(2*this.spin-1)+.55*this.wander);
  if(sound.vibrato)cents+=sound.vibrato*(.35+.9*this.motion)*this.vibrato*clip((t-.18)*2.6)*sine((5.02+.34*this.spin+.12*this.wander)*t);
  if(this.pressure)cents+=lift*(9*sine(2.1*t)+4*sine(7.37*t+this.spin))-32*this.pressure*clip((this.age-this.hold)/(.1*sampleRate));
  let pitch=cents/1200;
  if(this.startOffset){const slide=Math.max(0,1-t/Math.max(.00001,this.glide));pitch+=this.startOffset*slide*slide}
  if(this.bend)pitch+=this.bend*Math.exp(-12*t);
  const next=Math.min(.23,this.fund*2**pitch);
  this.w0=this.age?this.f:next;this.dw=(next-this.w0)*spanStep;this.f=next;
  // Sends. A throw opens the echoes as the note ends.
  const fx=sound.fx??silkDry,x=this.space,thrown=this.throw*clip(1-(this.hold-this.age)/(.16*sampleRate));
  this.fx=x*fx[0];this.aura=x*fx[1];this.wash=x*fx[2];this.echo=x*fx[3]+thrown*.8;this.dub=x*fx[4]+(fx[4]?thrown:0);
  sound.shape(this);
  if(!this.age)this.q.set(this.k)
 }
 // Render the next SPAN samples with envelopes, gain and pan. A voice whose
 // release ended in the previous span is freed here. A note's written end is
 // exact; a key released by hand takes effect at the next span.
 fill(p,frame,solo){
  if(this.rel<=0){this.dead=true;return}
  const L=this.L,R=this.R;
  this.modulate(p,frame,solo);
  L.fill(0);R.fill(0);
  this.sound.render(this,L,R);this.q.set(this.k);
  // Parallel saturation from the Drive control, rounded off above 9 kHz.
  const d=this.driveMix;
  if(d>1e-6){
   let a=this.warmL,b=this.warmR;const c=this.pole;
   for(let i=0;i<SPAN;i++){
    const x=2.6*L[i]+.14,y=2.6*R[i]+.14;
    a+=c*(.72*(x/Math.sqrt(1+x*x)-.13864)-a);b+=c*(.72*(y/Math.sqrt(1+y*y)-.13864)-b);
    L[i]+=d*(a-L[i]);R[i]+=d*(b-R[i])
   }
   this.warmL=a;this.warmR=b
  }
  const l=this.blend*this.gain*(1-this.pan),r=this.blend*this.gain*(1+this.pan),rise=this.attack;
  let amp=this.amp,rel=this.rel,peak=this.energy*this.falloff,i=0;
  for(;i<SPAN&&!this.end;i++){
   if(this.age+i>=this.hold){this.off();break}
   amp=Math.min(1,amp+rise);
   const g=amp*(2-amp)*rel*rel,x=L[i]*=l*g,y=R[i]*=r*g;
   const now=Math.abs(x)+Math.abs(y);if(now>peak)peak=now
  }
  const drop=this.release,shape=amp*(2-amp);
  for(;i<SPAN;i++){
   rel=Math.max(0,rel-drop);
   const g=shape*rel*rel,x=L[i]*=l*g,y=R[i]*=r*g;
   const now=Math.abs(x)+Math.abs(y);if(now>peak)peak=now
  }
  // Releases are ranked by this recent level when a voice must be stolen.
  this.amp=amp;this.rel=rel;this.energy=peak;this.left=L[SPAN-1];this.right=R[SPAN-1]
 }
 // One sample at a time into left and right, for scores that drive a single voice.
 next(p,frame,solo){
  const i=this.age&(SPAN-1);
  if(i===0)this.fill(p,frame,solo);
  if(this.dead){this.left=this.right=0;return}
  this.left=this.L[i];this.right=this.R[i];this.age++
 }
}
