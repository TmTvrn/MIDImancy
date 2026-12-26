// Resample the featured instrument before its room send. Cue each splice
// with a lookback and a score of [length, pitch ratio, pan, grit, accent].
// Lengths and lookbacks are sixteenths. Negative speed reads backwards.
// Below this a decaying filter is inaudible and about to go subnormal.
function quiet(v){return v<1e-15&&v>-1e-15?0:v}
class Splice {
 constructor(beat){
  this.faults=0;
  this.unit=beat/4;
  this.history=new Float32Array(Math.ceil(beat*8));
  this.comb=new Float32Array(Math.ceil(sampleRate*.018));
  this.color=new Band();
  this.reset()
 }
 reset(){
  this.history.fill(0);this.comb.fill(0);
  this.tick=this.left=this.right=this.low=this.held=this.hold=0;
  this.index=this.stop=this.start=this.source=this.smooth=this.duck=0;
  this.color.x=this.color.y=0;this.rows=null
 }
 cue(shape){
  this.low=this.held=this.smooth=this.color.x=this.color.y=0;
  this.rows=shape.slices;this.source=this.tick-shape.back*this.unit;
  this.start=this.stop=this.tick;this.index=0
 }
 // Once per block: flush near-zero filter state, and drop the splice if
 // anything stopped being finite, since a NaN would stay in the comb.
 flush(){
  const c=this.color;
  this.low=quiet(this.low);this.smooth=quiet(this.smooth);c.x=quiet(c.x);c.y=quiet(c.y);
  if(Number.isFinite(this.low+this.smooth+this.held+c.x+c.y+this.left+this.right))return;
  this.reset();this.faults++
 }
 next(input){
  if((this.tick&127)===0)this.flush();
  const t=this.tick++,buf=this.history,n=buf.length;
  buf[t%n]=input;
  this.left=this.right=this.duck=0;
  if(!this.rows){this.comb[t%this.comb.length]=0;return}
  if(t>=this.stop){
   if(this.index>=this.rows.length){this.rows=null;return}
   const row=this.rows[this.index++];
   this.start=this.stop;this.stop+=row[0]*this.unit;
   this.speed=row[1];this.pan=row[2];this.grit=row[3];this.level=row[4];
   this.hold=0
  }
  const u=(t-this.start)/(this.stop-this.start),d=this.grit;
  const env=clip(Math.min(t-this.start,this.stop-t)/(.003*sampleRate));
  // A pitch fall on the slowest chops, with fractional playback.
  const distance=(t-this.start)*this.speed*(Math.abs(this.speed)<.8?1-.45*u:1);
  const pos=(this.source+distance+n)%n,i=pos|0;
  const x=buf[i]+(pos-i)*(buf[(i+1)%n]-buf[i]);
  this.low+=(x-this.low)*800/sampleRate;
  const high=x-this.low;
  // Parallel asymmetric saturation and stepped sample-rate reduction.
  if(--this.hold<=0){
   this.hold=Math.max(1,Math.round(sampleRate*(1+10*d*d)/48000));
   const q=1024/(1+26*d*d);
   this.held=Math.round(q*drive(high*(3+9*d)+.12)*.47)/q-.056
  }
  this.smooth+=Math.min(1,24000/sampleRate)*(this.held-this.smooth);
  const c=this.comb,m=c.length;
  const tap=(t+m-sampleRate*(.0018+.004*u+.0003*this.pan))%m,j=tap|0;
  const z=c[j]+(tap-j)*(c[(j+1)%m]-c[j]);
  c[t%m]=drive(this.smooth+.59*z);
  if((t&15)===0)this.color.tune(480+3100*(this.speed<0?u:1-u)**2,2.4);
  const rasp=this.color.sample(this.smooth+.68*z);
  const y=env*this.level*((1-.68*d)*high+d*(.32*this.smooth+.8*rasp+.21*z));
  this.left=y*(1-this.pan);this.right=y*(1+this.pan);
  this.duck=env*d*.58
 }
}

// Parallel return. Slow input gain compensation brings up pick noise,
// filter tails and ghost strokes without flattening the dry transients.
class Patina {
 constructor(){this.reset()}
 reset(){this.bass=this.high=this.env=this.last=0;this.dc=drive(.18)}
 // Per block. Returns a sum that is not finite if any state is not.
 flush(){
  this.bass=quiet(this.bass);this.high=quiet(this.high);this.env=quiet(this.env);this.last=quiet(this.last);
  return this.bass+this.high+this.env+this.last+this.dc
 }
 sample(x,amount){
  this.bass+=Math.min(1,1280/sampleRate)*(x-this.bass);
  const band=x-this.bass;
  this.high+=Math.min(1,18600/sampleRate)*(band-this.high);
  const energy=Math.abs(this.high);
  this.env+=(energy-this.env)*(energy>this.env?320:11)/sampleRate;
  const pushed=this.high*(4+12*amount)/(1+6*this.env);
  const grit=.5*(drive(.5*(pushed+this.last)+.18)+drive(pushed+.18));
  this.last=pushed;
  this.dc+=250/sampleRate*(grit-this.dc);
  return (grit-this.dc)*(.085+.145*amount)+.19*(band-this.high)
 }
}
