// Separate sends let a bass stay dry while a held chord fills the stereo field.
// No audio-rate memory allocation. The eight delay lengths are deliberately
// unequal. The orthogonal feedback transform preserves energy before damping.
class SilkSpace{
 constructor(bpm){
  this.bpm=bpm;
  this.echoL=new Float32Array(Math.round(sampleRate*45/bpm));
  this.echoR=new Float32Array(Math.round(sampleRate*30/bpm));
  this.dubL=new Float32Array(Math.round(sampleRate*45/bpm));
  this.dubR=new Float32Array(Math.round(sampleRate*60/bpm));
  this.dubFL=new Band();this.dubFR=new Band();
  this.ensemble=new SilkEnsemble();
  this.preL=new Float32Array(Math.round(sampleRate*.0197));
  this.preR=new Float32Array(Math.round(sampleRate*.0241));
  this.lines=[.0297,.0353,.0411,.0479,.0527,.0617,.0673,.0797].map(t=>new Float32Array(Math.round(sampleRate*t)));
  this.z=new Float64Array(8);this.lp=new Float64Array(8);
  this.indices=new Int32Array(8);
  // Sends arrive in a typed array and the echo, dub and pre-delay heads wrap
  // in place: a call with six number arguments would box them every sample.
  this.input=new Float64Array(6);this.heads=new Int32Array(6);
  this.lengths=Int32Array.from([this.echoL,this.echoR,this.dubL,this.dubR,this.preL,this.preR],d=>d.length);
  this.air=1-Math.exp(-TAU*5350/sampleRate);
  this.roll=1-Math.exp(-TAU*215/sampleRate);
  this.decay=Float64Array.from(this.lines,d=>Math.pow(.001,d.length/(sampleRate*2.82)));
  this.reset()
 }
 reset(){
  this.tick=this.left=this.right=this.eL=this.eR=this.hpL=this.hpR=0;
  this.tailL=this.tailR=this.dL=this.dR=0;
  this.dubFL.x=this.dubFL.y=this.dubFR.x=this.dubFR.y=0;
  this.dubFL.tune(1150,2.1);this.dubFR.tune(1480,2.1);
  this.ensemble.reset();this.echoL.fill(0);this.echoR.fill(0);this.dubL.fill(0);this.dubR.fill(0);
  this.preL.fill(0);this.preR.fill(0);
  this.z.fill(0);this.lp.fill(0);this.indices.fill(0);this.input.fill(0);this.heads.fill(0);
  for(const d of this.lines)d.fill(0)
 }
 flush(){
  this.eL=tiny(this.eL);this.eR=tiny(this.eR);this.hpL=tiny(this.hpL);this.hpR=tiny(this.hpR);
  this.tailL=tiny(this.tailL);this.tailR=tiny(this.tailR);
  const a=this.dubFL,b=this.dubFR;a.x=tiny(a.x);a.y=tiny(a.y);b.x=tiny(b.x);b.y=tiny(b.y);
  const lp=this.lp;for(let n=0;n<8;n++)lp[n]=tiny(lp[n]);
  this.ensemble.low=tiny(this.ensemble.low)
 }
 // A method of its own, called with the integer tick, so its numbers stay unboxed.
 drift(i){
  const t=i/sampleRate,sw=sine(t*.17),sw2=sine(t*.11+.31);
  this.dubFL.tune(920+680*(.5+.5*sw),2.15);
  this.dubFR.tune(1120+760*(.5+.5*sw2),2.15)
 }
 next(){
  const s=this.input,l=s[0],r=s[1],u=s[2],v=s[3],du=s[4],dv=s[5];
  const at=this.heads,i=this.tick++,a=at[0],b=at[1];
  this.eL+=.37*(this.echoL[a]-this.eL);
  this.eR+=.37*(this.echoR[b]-this.eR);
  this.echoL[a]=v+.39*this.eR;this.echoR[b]=u+.34*this.eL;
  // Resonant dub delay with slow stereo filter drift for Ott/Shpongle trails.
  if((i&63)===0)this.drift(i);
  const da=at[2],db=at[3];
  const dlRaw=this.dubL[da],drRaw=this.dubR[db];
  const dlF=this.dubFL.sample(dlRaw),drF=this.dubFR.sample(drRaw);
  this.dL=dlF*.68+dlRaw*.22;this.dR=drF*.68+drRaw*.22;
  this.dubL[da]=drive(dv+.44*this.dR);
  this.dubR[db]=drive(du+.41*this.dL);
  const c=at[4],d=at[5];
  const p=this.preL[c],q=this.preR[d];
  this.hpL+=this.roll*(l-this.hpL);this.hpR+=this.roll*(r-this.hpR);
  const chorus=this.ensemble;
  chorus.input=.5*(l+r-this.hpL-this.hpR);chorus.next(i);
  this.preL[c]=l-this.hpL+.23*this.eL+.18*this.dL+.14*chorus.l;
  this.preR[d]=r-this.hpR+.23*this.eR+.18*this.dR+.14*chorus.r;
  const z=this.z,ix=this.indices,lp=this.lp,lines=this.lines;
  for(let n=0;n<8;n++){
   const buf=lines[n],x=buf[ix[n]];
   lp[n]+=this.air*(x-lp[n]);z[n]=lp[n]*this.decay[n]
  }
  // Sum/difference butterfly, scaled by 1 / sqrt(8).
  const h0=z[0]+z[1],h1=z[0]-z[1],h2=z[2]+z[3],h3=z[2]-z[3];
  const h4=z[4]+z[5],h5=z[4]-z[5],h6=z[6]+z[7],h7=z[6]-z[7];
  const g=.35355339059;
  lines[0][ix[0]]=g*(h0+h2+h4+h6)+p;
  lines[1][ix[1]]=g*(h1+h3+h5+h7)-q;
  lines[2][ix[2]]=g*(h0-h2+h4-h6)-p;
  lines[3][ix[3]]=g*(h1-h3+h5-h7)+q;
  lines[4][ix[4]]=g*(h0+h2-h4-h6)+q;
  lines[5][ix[5]]=g*(h1+h3-h5-h7)+p;
  lines[6][ix[6]]=g*(h0-h2-h4+h6)-q;
  lines[7][ix[7]]=g*(h1-h3-h5+h7)-p;
  // Heads wrap without a branch of their own: a store that first runs after
  // a long delay has no type feedback and would discard the compiled code.
  for(let n=0;n<8;n++){const j=ix[n]+1;ix[n]=j===lines[n].length?0:j}
  const lengths=this.lengths;
  for(let n=0;n<6;n++){const j=at[n]+1;at[n]=j===lengths[n]?0:j}
  const wl=.174*(z[0]+z[2]-z[5]+z[6])+.15*p;
  const wr=.174*(z[1]-z[3]+z[4]+z[7])+.15*q;
  this.tailL+=.006*(wl-this.tailL);this.tailR+=.006*(wr-this.tailR);
  this.left=wl-this.tailL+.5*this.eL+.48*this.dL+.32*chorus.l;
  this.right=wr-this.tailR+.5*this.eR+.48*this.dR+.32*chorus.r
 }
}
