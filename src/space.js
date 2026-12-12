// Separate sends let a bass stay dry while a held chord fills the stereo field.
// No audio-rate memory allocation. The eight delay lengths are deliberately
// unequal. The orthogonal feedback transform preserves energy before damping.
class SilkSpace{
 constructor(bpm){
  this.echoL=new Float32Array(Math.round(sampleRate*45/bpm));
  this.echoR=new Float32Array(Math.round(sampleRate*30/bpm));
  this.ensemble=new SilkEnsemble();
  this.preL=new Float32Array(Math.round(sampleRate*.0197));
  this.preR=new Float32Array(Math.round(sampleRate*.0241));
  this.lines=[.0297,.0353,.0411,.0479,.0527,.0617,.0673,.0797].map(t=>new Float32Array(Math.round(sampleRate*t)));
  this.z=new Float64Array(8);this.lp=new Float64Array(8);
  this.indices=new Int32Array(8);
  this.air=1-Math.exp(-TAU*5350/sampleRate);
  this.roll=1-Math.exp(-TAU*215/sampleRate);
  this.decay=Float64Array.from(this.lines,d=>Math.pow(.001,d.length/(sampleRate*2.82)));
  this.reset()
 }
 reset(){
  this.tick=this.left=this.right=this.eL=this.eR=this.hpL=this.hpR=0;
  this.tailL=this.tailR=0;
  this.ensemble.reset();this.echoL.fill(0);this.echoR.fill(0);this.preL.fill(0);this.preR.fill(0);
  this.z.fill(0);this.lp.fill(0);this.indices.fill(0);
  for(const d of this.lines)d.fill(0)
 }
 next(l,r,u,v){
  const i=this.tick++,a=i%this.echoL.length,b=i%this.echoR.length;
  this.eL+=.37*(this.echoL[a]-this.eL);
  this.eR+=.37*(this.echoR[b]-this.eR);
  this.echoL[a]=v+.39*this.eR;this.echoR[b]=u+.34*this.eL;
  const c=i%this.preL.length,d=i%this.preR.length;
  const p=this.preL[c],q=this.preR[d];
  this.hpL+=this.roll*(l-this.hpL);this.hpR+=this.roll*(r-this.hpR);
  const chorus=this.ensemble;
  chorus.next(i/sampleRate,.5*(l+r-this.hpL-this.hpR));
  this.preL[c]=l-this.hpL+.23*this.eL+.14*chorus.l;
  this.preR[d]=r-this.hpR+.23*this.eR+.14*chorus.r;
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
  for(let n=0;n<8;n++)if(++ix[n]===lines[n].length)ix[n]=0;
  const wl=.174*(z[0]+z[2]-z[5]+z[6])+.15*p;
  const wr=.174*(z[1]-z[3]+z[4]+z[7])+.15*q;
  this.tailL+=.006*(wl-this.tailL);this.tailR+=.006*(wr-this.tailR);
  this.left=wl-this.tailL+.5*this.eL+.32*chorus.l;this.right=wr-this.tailR+.5*this.eR+.32*chorus.r
 }
}
