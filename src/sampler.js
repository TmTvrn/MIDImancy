// Optional sampling. Zones hold PCM that the user imported locally; the core
// ships no sample data. Voices add into the caller's buffers and never
// allocate, so one implementation serves the audio thread, the chunked WAV
// renderer and the library audition.
const sampleLoops={no_loop:0,one_shot:1,loop_continuous:2,loop_sustain:3};
const sampleSilence=new Float32Array(4);
// Four-point Catmull-Rom. Exact at the sample points, so a loop whose ends
// match stays continuous across the seam.
function sampleCubic(xm,x0,x1,x2,f){
 return (((.5*(x2-xm)+1.5*(x0-x1))*f+xm-2.5*x0+2*x1-.5*x2)*f+.5*(x1-xm))*f+x0
}
class SampleZone{
 constructor(z={}){
  const num=(x,d,lo=-Infinity,hi=Infinity)=>x==null||x===''||!Number.isFinite(+x)?d:Math.min(hi,Math.max(lo,+x));
  this.data=Array.isArray(z.data)?z.data.slice(0,2):[];
  this.channels=this.data.length;
  const frames=this.frames=this.channels?this.data[0].length:0;
  if(this.channels>1&&this.data[1].length!==frames)this.data.length=this.channels=1;
  this.sampleRate=num(z.sampleRate,48000,1);
  this.lokey=num(z.lokey,0,0,127)|0;this.hikey=num(z.hikey,127,0,127)|0;
  this.lovel=num(z.lovel,1,0,127)|0;this.hivel=num(z.hivel,127,0,127)|0;
  this.root=num(z.root,60,-127,254);this.tune=num(z.tune,0,-9600,9600);
  this.gain=num(z.gain,0,-144,48);this.pan=num(z.pan,0,-100,100);
  const top=Math.max(0,frames-1);
  this.offset=num(z.offset,0,0,top)|0;
  this.end=num(z.end,top,this.offset,top)|0;
  // Without loop points a looping mode cycles the whole played range, as in sfizz.
  const marked=Number.isFinite(z.loopStart)&&Number.isFinite(z.loopEnd)&&z.loopEnd>z.loopStart;
  this.loopStart=marked?Math.min(this.end,Math.max(0,z.loopStart|0)):this.offset;
  this.loopEnd=marked?Math.min(this.end,Math.max(this.loopStart,z.loopEnd|0)):this.end;
  let mode=Object.hasOwn(sampleLoops,z.loopMode)?z.loopMode:marked?'loop_continuous':'no_loop';
  if(mode.startsWith('loop')&&this.loopEnd<=this.loopStart)mode='no_loop';
  this.loopMode=mode;
  this.ampAttack=num(z.ampAttack,0,0,100);this.ampHold=num(z.ampHold,0,0,100);
  this.ampDecay=num(z.ampDecay,0,0,100);this.ampSustain=num(z.ampSustain,100,0,100);
  this.ampRelease=num(z.ampRelease,.001,0,100);
  this.ampVeltrack=num(z.ampVeltrack,100,-100,100);this.pitchKeytrack=num(z.pitchKeytrack,100,-1200,1200);
  this.interpolation=z.interpolation==='linear'?'linear':'cubic';
  this.name=String(z.name??'')
 }
 get bytes(){let n=0;for(const d of this.data)n+=d.byteLength;return n}
}
class SampleInstrument{
 constructor(zones=[]){
  this.zones=zones.map(z=>z instanceof SampleZone?z:new SampleZone(z)).filter(z=>z.frames>1);
  this.hits=new Array(this.zones.length).fill(null)
 }
 // Fills this.hits and returns the count. Overlapping zones are layers.
 match(pitch,vel){
  const zones=this.zones,hits=this.hits;let n=0;
  for(let i=0;i<zones.length;i++){
   const z=zones[i];
   if(pitch>=z.lokey&&pitch<=z.hikey&&vel>=z.lovel&&vel<=z.hivel)hits[n++]=z
  }
  return n
 }
 find(pitch,vel){return this.hits.slice(0,this.match(pitch,vel))}
 // Decoded bytes actually held. Zones that share one recording count it once.
 get bytes(){
  const seen=new Set();let n=0;
  for(const z of this.zones)for(const d of z.data)if(!seen.has(d.buffer)){seen.add(d.buffer);n+=d.buffer.byteLength}
  return n
 }
}
class SampleVoice{
 constructor(rate=sampleRate,owner=null){
  this.rate=rate;this.owner=owner;this.zone=null;this.inst=null;this.a=this.b=sampleSilence;
  this.dead=true;this.stereo=false;this.cubic=true;this.released=false;this.pedaled=false;this.looping=false;this.wrapped=false;
  this.key=-1;this.serial=0;this.pos=0;this.step=0;this.last=0;this.ls=0;this.le=0;this.len=1;this.mode=0;
  this.stage=6;this.level=0;this.attack=1;this.count=0;this.holdN=0;this.decayN=1;this.decayK=0;this.sus=1;
  this.releaseK=0;this.floor=0;this.fall=0;this.gl=0;this.gr=0;this.countdown=-1;this.edge=1
 }
 // time: seconds before an automatic release, or null to hold until release().
 // gain: a linear trim from the caller, such as a mixer lane.
 start(zone,pitch,vel,time=null,gain=1){
  const r=this.rate,v=Math.min(1,Math.max(0,vel/127)),t=zone.ampVeltrack/100,w=Math.abs(t),u=t<0?1-v:v;
  // SFZ velocity curve: at amp_veltrack=100 the gain is (velocity/127)².
  const amp=gain*Math.pow(10,zone.gain/20)*(1-w+w*u*u);
  const th=(zone.pan/100+1)*Math.PI/4,c=Math.cos(th),s=Math.sin(th);
  this.stereo=zone.channels>1;
  // Mono: constant power, −3 dB per side at centre. Stereo: balance, unity at centre.
  this.gl=amp*(this.stereo?Math.min(1,Math.SQRT2*c):c);
  this.gr=amp*(this.stereo?Math.min(1,Math.SQRT2*s):s);
  this.a=zone.data[0];this.b=this.stereo?zone.data[1]:this.a;
  this.step=Math.pow(2,((pitch-zone.root)*zone.pitchKeytrack/100+zone.tune/100)/12)*zone.sampleRate/r;
  this.pos=zone.offset;this.last=zone.end;this.mode=sampleLoops[zone.loopMode];
  this.ls=zone.loopStart;this.le=zone.loopEnd;this.len=this.le-this.ls+1;
  this.looping=this.mode>=2&&this.len>1;this.wrapped=false;
  this.cubic=zone.interpolation!=='linear';
  this.attack=zone.ampAttack>0?1/(zone.ampAttack*r):1;
  this.holdN=Math.round(zone.ampHold*r);
  // Decay and release fall 60 dB over their stated times. Floors keep a zero
  // time from stepping the gain.
  this.decayN=Math.max(1,Math.round(Math.max(zone.ampDecay,.001)*r));
  this.decayK=Math.exp(Math.log(1e-3)/this.decayN);
  this.sus=zone.ampSustain/100;
  this.releaseK=Math.exp(Math.log(1e-3)/(Math.max(zone.ampRelease,.002)*r));
  this.edge=Math.max(1,.002*r);
  this.stage=0;this.level=0;this.count=0;this.fall=0;this.floor=0;
  this.released=this.pedaled=false;this.dead=false;this.zone=zone;this.key=pitch;
  this.countdown=time==null||!(time<Infinity)?-1:Math.max(1,Math.round(time*r));
  return this
 }
 // One-shots ignore note-off. A held sustain pedal defers the release.
 release(force=false){
  if(this.dead||this.released||this.mode===1)return;
  if(!force&&this.owner?.sustain){this.pedaled=true;this.countdown=-1;return}
  this.released=true;this.pedaled=false;this.countdown=-1;
  if(this.stage<4){this.stage=4;this.floor=Math.max(this.level*1e-4,1e-7)}
  if(this.mode===3)this.looping=false
 }
 // Steals and panics fade linearly from the current level, never under 2 ms.
 stop(seconds=.005){
  if(this.dead)return;
  this.stage=5;this.released=true;this.pedaled=false;this.countdown=-1;
  this.fall=Math.max(this.level,1e-6)/(Math.max(.002,seconds)*this.rate)
 }
 kill(){this.dead=true;this.stage=6;this.level=0;this.zone=this.inst=null;this.a=this.b=sampleSilence;this.key=-1}
 render(L,R,o,n){
  while(n>0&&!this.dead){
   const m=this.countdown>0&&this.countdown<n?this.countdown:n;
   this.run(L,R,o,m);
   if(this.countdown>0&&(this.countdown-=m)===0)this.release();
   o+=m;n-=m
  }
 }
 run(L,R,o,n){
  const a=this.a,b=this.b,stereo=this.stereo,cubic=this.cubic,step=this.step,last=this.last,stop=last+1;
  const ls=this.ls,le=this.le,len=this.len,wrapAt=le+1,gl=this.gl,gr=this.gr,edge=this.edge;
  const sus=this.sus,dk=this.decayK,rk=this.releaseK,atk=this.attack,fall=this.fall,floor=this.floor;
  let pos=this.pos,level=this.level,stage=this.stage,count=this.count,looping=this.looping,wrapped=this.wrapped,alive=true;
  for(let i=o,e=o+n;i<e;i++){
   switch(stage){
    case 0:level+=atk;if(level>=1){level=1;stage=1;count=this.holdN}break;
    case 1:if(count--<=0){stage=2;count=this.decayN}break;
    case 2:level=sus+(level-sus)*dk;if(--count<=0){level=sus;stage=3}break;
    case 3:if(sus<=0)alive=false;break;
    case 4:level*=rk;if(level<floor)alive=false;break;
    case 5:level-=fall;if(level<=0)alive=false
   }
   if(!alive)break;
   const k=pos|0,f=pos-k;
   let x,y;
   if(cubic){
    let km=k-1,k1=k+1,k2=k+2;
    if(looping){if(k1>le)k1-=len;if(k2>le)k2-=len;if(wrapped&&km<ls)km+=len}
    else{if(k1>last)k1=last;if(k2>last)k2=last}
    if(km<0)km=0;
    x=sampleCubic(a[km],a[k],a[k1],a[k2],f);
    y=stereo?sampleCubic(b[km],b[k],b[k1],b[k2],f):x
   }else{
    let k1=k+1;
    if(looping){if(k1>le)k1-=len}else if(k1>last)k1=last;
    x=a[k]+(a[k1]-a[k])*f;y=stereo?b[k]+(b[k1]-b[k])*f:x
   }
   let g=level;
   // An unlooped sample fades over its last 2 ms in case the file ends off zero.
   if(!looping){const rest=(stop-pos)/step;if(rest<edge)g*=rest/edge}
   L[i]+=x*g*gl;R[i]+=y*g*gr;
   pos+=step;
   if(looping){if(pos>=wrapAt){pos-=len;wrapped=true;if(pos>=wrapAt)pos=ls+(pos-ls)%len}}
   else if(pos>=stop){alive=false;break}
  }
  this.pos=pos;this.level=level;this.stage=stage;this.count=count;this.looping=looping;this.wrapped=wrapped;
  if(!alive)this.kill()
 }
}
// A fixed pool. When it is full the oldest voice, released ones first, moves
// to a retiring slot and fades out, so a steal never cuts a sounding note.
class Sampler{
 constructor(maxVoices=32,rate=sampleRate){
  this.rate=rate;this.sustain=false;
  this.voices=Array.from({length:maxVoices},()=>new SampleVoice(rate,this));
  this.retiring=Array.from({length:8},()=>new SampleVoice(rate,this));
  this.instruments=new Map();
  this.steals=this.count=this.serial=this.left=this.right=0;
  this.one=[new Float32Array(1),new Float32Array(1)]
 }
 load(id,instrument){
  if(!(instrument instanceof SampleInstrument))instrument=new SampleInstrument(Array.isArray(instrument)?instrument:instrument?.zones??[]);
  this.unload(id);this.instruments.set(id,instrument);return instrument
 }
 unload(id){
  const voices=this.voices;
  for(let i=0;i<voices.length;i++)if(!voices[i].dead&&voices[i].inst===id)voices[i].stop();
  return this.instruments.delete(id)
 }
 allocate(){
  const voices=this.voices;let chosen=-1,best=Infinity;
  for(let i=0;i<voices.length;i++){
   const v=voices[i];
   if(v.dead)return v;
   const rank=v.serial-(v.released?1e15:0);
   if(rank<best){best=rank;chosen=i}
  }
  const retiring=this.retiring;let slot=0;
  for(let j=0;j<retiring.length;j++){
   if(retiring[j].dead){slot=j;break}
   if(retiring[j].level<retiring[slot].level)slot=j
  }
  const old=retiring[slot];old.kill();
  retiring[slot]=voices[chosen];voices[chosen]=old;
  retiring[slot].stop();this.steals++;
  return old
 }
 // Starts every zone that matches. Returns the number of voices started.
 note(id,pitch,vel,length=null,gain=1){
  const inst=this.instruments.get(id);
  if(!inst||!(vel>0))return 0;
  const n=inst.match(pitch,vel);
  for(let k=0;k<n;k++){
   const v=this.allocate();
   v.start(inst.hits[k],pitch,vel,length,gain);v.inst=id;v.serial=++this.serial
  }
  this.count=this.active();
  return n
 }
 noteOff(id,pitch){
  const voices=this.voices;
  for(let i=0;i<voices.length;i++){const v=voices[i];if(!v.dead&&v.inst===id&&v.key===pitch&&!v.released)v.release()}
 }
 pedal(down){
  this.sustain=!!down;
  const voices=this.voices;
  if(!this.sustain)for(let i=0;i<voices.length;i++)if(!voices[i].dead&&voices[i].pedaled)voices[i].release(true)
 }
 stop(seconds=.005){const voices=this.voices;for(let i=0;i<voices.length;i++)voices[i].stop(seconds);this.sustain=false}
 // Transport reset: silence at once, as the rack does for its own voices.
 reset(){for(const v of this.voices)v.kill();for(const v of this.retiring)v.kill();this.sustain=false;this.count=0;this.left=this.right=0}
 active(){
  let n=0;const voices=this.voices,retiring=this.retiring;
  for(let i=0;i<voices.length;i++)if(!voices[i].dead)n++;
  for(let i=0;i<retiring.length;i++)if(!retiring[i].dead)n++;
  return n
 }
 // Adds into L and R from offset for frames samples.
 render(L,R,offset,frames){
  const voices=this.voices,retiring=this.retiring;let n=0;
  for(let i=0;i<voices.length;i++){const v=voices[i];if(!v.dead){v.render(L,R,offset,frames);if(!v.dead)n++}}
  for(let i=0;i<retiring.length;i++){const v=retiring[i];if(!v.dead){v.render(L,R,offset,frames);if(!v.dead)n++}}
  this.count=n
 }
 // One frame into this.left and this.right, for the rack's per-sample loop.
 next(){
  if(this.count===0){this.left=this.right=0;return}
  const l=this.one[0],r=this.one[1];l[0]=r[0]=0;this.render(l,r,0,1);this.left=l[0];this.right=r[0]
 }
 // Port protocol. Zones arrive with transferred Float32Arrays.
 message(m){
  if(!m)return;
  if(m.load&&m.load.id!=null)this.load(m.load.id,new SampleInstrument(m.load.zones||[]));
  if(m.unload!=null)this.unload(m.unload);
  if(m.on)this.note(m.on.id,m.on.pitch,m.on.velocity??m.on.vel??100,m.on.length??null);
  if(m.off)this.noteOff(m.off.id,m.off.pitch);
  if(typeof m.pedal==='boolean')this.pedal(m.pedal);
  if(m.panic)this.stop()
 }
}
