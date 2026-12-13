// Mono kick and rolling bass. Supply MIDI note numbers and lengths in beats.
// Controls span 0–100, sampled at each trigger. All clocks run in samples.
class Pocket{
 constructor(bpm,settings={}){
  this.beat=sampleRate*60/Math.max(20,Math.min(400,bpm||140));
  this.controls={punch:55,tail:50,duck:75,phase:50,groove:0,bite:50};
  this.configure(settings);this.reset()
 }
 configure(settings){
  for(const k in this.controls)if(Number.isFinite(settings[k]))
   this.controls[k]=Math.max(0,Math.min(100,settings[k]))
 }
 reset(){
  this.kAge=this.kEnd=this.bAge=this.bEnd=this.pending=0;
  this.kickOut=this.bassOut=this.bDry=0;this.duck=1
 }
 hz(note){return 440*2**((Math.max(12,Math.min(84,note))-69)/12)}
 kick(midi=30,velocity=100){
  if(!(velocity>0))return;
  const c=this.controls;
  this.kStart=this.kickOut;this.kAge=0;
  this.kEnd=Math.round(Math.min(sampleRate*.44,this.beat*(.20+.004*c.tail)));
  this.kLevel=.44*Math.min(1.27,velocity*.01);
  this.kHz=this.hz(midi);
  this.snap=.30+.018*c.punch;this.sweep=.85+.017*c.punch;
  this.depth=c.duck*.01;this.duckStart=this.duck;
  this.recover=Math.min(.32*this.beat,.87*this.kEnd)
 }
 // Integral of a rapid click sweep followed by the slower body sweep.
 // Evaluate the same curve when placing the bass under the kick tail.
 turns(t){
  return this.kHz*t+this.snap*(1-Math.exp(-920*t))+this.sweep*(1-Math.exp(-58*t))
 }
 bass(midi=30,velocity=90,lengthBeats=.22){
  this.pending=0;
  if(!(velocity>0&&lengthBeats>0))return;
  this.bStart=this.bDry;this.bAge=0;
  this.bEnd=Math.max(1,Math.round(this.beat*lengthBeats));
  this.bRelease=Math.min(.009*sampleRate,.33*this.bEnd);
  this.bHz=this.hz(midi);
  this.bLevel=.32*Math.min(1.27,velocity*.01);
  this.bite=this.controls.bite*.01;
  // Align just past the bass attack. The phase knob shifts ±180°.
  this.bPhase=this.controls.phase*.01-.5;
  if(this.kAge<this.kEnd){
   const ahead=Math.min(.012,(this.kEnd-this.kAge)/sampleRate*.5);
   this.bPhase+=this.turns(this.kAge/sampleRate+ahead)-this.bHz*ahead
  }
 }
 // Optional KBBB sequencer. Delay alternate sixteenths without moving
 // the next downbeat. Explicit bass() calls use the host's own timing.
 pattern(step,midi=30){
  const i=step&3;
  this.pending=0;
  if(!i){this.kick(midi);return}
  this.pending=1+((i&1)?Math.round(this.beat*.0008*this.controls.groove):0);
  this.pitch=midi;this.velocity=i===1?84:i===2?98:90;
  this.length=.22-(this.pending-1)/this.beat
 }
 next(){
  if(this.pending>0&&--this.pending===0)this.bass(this.pitch,this.velocity,this.length);
  if(this.kAge<this.kEnd){
   const n=this.kAge++,t=n/sampleRate,u=n/this.kEnd;
   const s=Math.sin(2*Math.PI*this.turns(t));
   const amp=this.kLevel*(1-u*u*(3-2*u));
   const attack=Math.min(1,t*3800);
   this.kickOut=this.kStart*(1-attack)+attack*amp*s*(1.32-.32*s*s);
   const release=Math.max(0,Math.min(1,(n/this.recover-.36)/.64));
   const gain=1-this.depth*(1-release*release*(3-2*release));
   this.duck=this.duckStart+(gain-this.duckStart)*Math.min(1,t*750)
  }else{this.kickOut=0;this.duck=1}
  if(this.bAge<this.bEnd){
   const n=this.bAge++,t=n/sampleRate;
   const ph=2*Math.PI*(this.bPhase+this.bHz*t);
   // A short bright edge collapses into the fundamental. Each successive
   // harmonic decays faster, with no resonant filter to rotate the sub.
   const snap=Math.exp(-t*(38-21*this.bite));
   const a=.13+.30*this.bite+(.22+.35*this.bite)*snap;
   const s=Math.sin(ph),c=2*Math.cos(ph);
   const h2=c*s,h3=c*h2-s,h4=c*h3-h2,h5=c*h4-h3,h6=c*h5-h4;
   const x=s+a*(.48*h2+a*(.32*h3+a*(.24*h4+a*(.18*h5+a*.14*h6))));
   const amp=this.bLevel*(.72+.28*snap)*Math.min(1,(this.bEnd-n)/this.bRelease);
   const attack=Math.min(1,t*800);
   this.bDry=this.bStart*(1-attack)+attack*amp*1.25*x/Math.sqrt(1+.69*x*x)
  }else this.bDry=0;
  this.bassOut=this.bDry*this.duck;
  return this.kickOut+this.bassOut
 }
}
