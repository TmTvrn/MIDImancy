// Four damped delay lines coupled by a lossless Householder reflection.
// A stereo all-pass diffuser breaks up the first few reflections.
// Input arrives in inL and inR and each line keeps its own head, so the
// per-sample call passes no numbers and needs no integer division.
class OrbitRoom{
 constructor(rate,ms,rt60,cutoff){
  this.lines=ms.map(t=>new Float32Array(Math.round(rate*t/1000)));
  this.gain=Float64Array.from(this.lines.slice(0,4),a=>.001**(a.length/(rate*rt60)));
  this.pole=1-Math.exp(-2*Math.PI*cutoff/rate);
  this.lp=new Float64Array(4);this.heads=new Int32Array(6);
  this.reset()
 }
 reset(){
  this.left=this.right=this.inL=this.inR=0;
  this.lp.fill(0);this.heads.fill(0);
  for(const line of this.lines)line.fill(0)
 }
 process(){
  const d=this.lines,z=this.lp,g=this.gain,at=this.heads;
  let l=this.inL,r=this.inR;
  const a=d[4],b=d[5],i=at[4],j=at[5];
  const u=a[i],v=b[j];
  a[i]=l+.61*u;b[j]=r+.61*v;
  l=u-.61*a[i];r=v-.61*b[j];
  for(let n=0;n<4;n++)z[n]+=this.pole*(d[n][at[n]]-z[n]);
  const h=.5*(z[0]+z[1]+z[2]+z[3]);
  d[0][at[0]]= l+g[0]*(z[0]-h);
  d[1][at[1]]= r+g[1]*(z[1]-h);
  d[2][at[2]]=-r+g[2]*(z[2]-h);
  d[3][at[3]]=-l+g[3]*(z[3]-h);
  for(let n=0;n<6;n++){const k=at[n]+1;at[n]=k===d[n].length?0:k}
  this.left=.5*(z[0]+z[1]-z[2]-z[3]);
  this.right=.5*(z[0]-z[1]+z[2]-z[3])
 }
}
// Filter state below -300 dB is cleared every 128 samples: subnormal numbers
// are slow on most CPUs, and a silent space otherwise sinks into them.
function orbitTiny(x){return x<1e-15&&x>-1e-15?0:x}

// Normalized controls, delay in quarter-note beats. Levels control the
// sends, so a closed send leaves its tail intact. No per-sample allocation.
class OrbitSpace{
 constructor(rate,bpm,opts={}){
  this.rate=rate;
  this.near=new OrbitRoom(rate,[9.7,13.3,17.9,22.7,2.9,4.3],.76,7900);
  this.far=new OrbitRoom(rate,[37.1,46.3,59.9,71.3,7.9,11.3],5.6,4100);
  this.lineL=new Float32Array(4*rate+1);
  this.lineR=new Float32Array(this.lineL.length);
  this.split=1-Math.exp(-2*Math.PI*165/rate);
  this.slew=1-Math.exp(-1/(.008*rate));
  this.room=.18;this.hall=.32;this.delay=.2;this.feedback=.52;
  this.motion=.24;this.tone=.55;this.beats=.75;
  this.configure(opts,bpm);
  this.reset()
 }
 configure(opts={},bpm=this.bpm){
  for(const k of ['room','hall','delay','feedback','motion','tone','beats']){
   if(Number.isFinite(opts[k]))this[k]=k==='beats'?Math.min(2,Math.max(.125,opts[k])):Math.min(1,Math.max(0,opts[k]))
  }
  if(Number.isFinite(bpm))this.bpm=Math.max(30,Math.min(300,bpm));
  else this.bpm=96;
  this.tap=Math.round(this.beats*60*this.rate/this.bpm);
  this.air=1-Math.exp(-2*Math.PI*(680*12**this.tone)/this.rate);
  this.speed=2*Math.PI*this.bpm/(16*60*this.rate)
 }
 reset(){
  this.near.reset();this.far.reset();this.lineL.fill(0);this.lineR.fill(0);
  this.tick=this.head=this.left=this.right=this.lowL=this.lowR=this.phase=0;
  this.panL=this.panR=this.targetL=this.targetR=0;
  this.echoL=this.echoR=this.bassL=this.bassR=0;
  this.roomIn=this.room;this.hallIn=this.hall;this.echoIn=this.delay;
  this.oldTap=this.nextTap=this.tap;this.fade=1
 }
 flush(){
  this.lowL=orbitTiny(this.lowL);this.lowR=orbitTiny(this.lowR);
  this.bassL=orbitTiny(this.bassL);this.bassR=orbitTiny(this.bassR);
  this.echoL=orbitTiny(this.echoL);this.echoR=orbitTiny(this.echoR);
  const u=this.near.lp,v=this.far.lp;
  for(let n=0;n<4;n++){u[n]=orbitTiny(u[n]);v[n]=orbitTiny(v[n])}
 }
 process(l,r,send=1,throwAmount=0){
  const t=this.tick++,s=this.slew;
  if((t&127)===0)this.flush();
  // A source that has gone subnormal in silence must not drag the space with it.
  l=orbitTiny(l);r=orbitTiny(r);
  this.lowL+=this.split*(l-this.lowL);this.lowR+=this.split*(r-this.lowR);
  const x=l-this.lowL,y=r-this.lowR;
  // Move only the upper band. A mono bass stays anchored in the centre.
  if((t&31)===0){
   const pan=.82*this.motion*Math.sin(this.phase);
   this.targetL=Math.sqrt(1-pan)-1;this.targetR=Math.sqrt(1+pan)-1
  }
  this.phase+=this.speed;
  if(this.phase>=2*Math.PI)this.phase-=2*Math.PI;
  this.panL+=s*(this.targetL-this.panL);this.panR+=s*(this.targetR-this.panR);
  this.roomIn+=s*(this.room-this.roomIn);this.hallIn+=s*(this.hall-this.hallIn);
  this.echoIn+=s*(this.delay-this.echoIn);
  const a=this.lineL,b=this.lineR,n=a.length,i=this.head;
  this.head=i+1===n?0:i+1;
  // Crossfade the read heads after a tempo or subdivision edit. A further
  // edit waits for this short fade instead of clearing the delay memory.
  if(this.nextTap!==this.tap&&this.fade===1){
   this.oldTap=this.nextTap;this.nextTap=this.tap;this.fade=0
  }
  let j=i-this.nextTap;if(j<0)j+=n;
  let dl=a[j],dr=b[j];
  if(this.fade<1){
   let k=i-this.oldTap;if(k<0)k+=n;
   dl+=(1-this.fade)*(a[k]-dl);dr+=(1-this.fade)*(b[k]-dr);
   this.fade=Math.min(1,this.fade+70/this.rate)
  }
  // Band-limit every repeat. Asymmetric injection makes mono throws travel
  // between the speakers, even when the normal delay send is closed.
  this.bassL+=this.split*(dl-this.bassL);this.bassR+=this.split*(dr-this.bassR);
  this.echoL+=this.air*(dl-this.bassL-this.echoL);
  this.echoR+=this.air*(dr-this.bassR-this.echoR);
  const el=this.echoL,er=this.echoR,feed=.92*this.feedback;
  const level=send*this.echoIn+throwAmount;
  a[i]=level*(.82*x+.24*y)+feed*er/(1+.3*Math.abs(er));
  b[i]=level*.46*y+feed*el/(1+.3*Math.abs(el));
  const p=send*x+.23*el,q=send*y+.23*er;
  const near=this.near,far=this.far;
  near.inL=p*this.roomIn;near.inR=q*this.roomIn;near.process();
  far.inL=p*this.hallIn;far.inR=q*this.hallIn;far.process();
  this.left=l+this.panL*x+.64*el+.38*this.near.left+.23*this.far.left;
  this.right=r+this.panR*y+.64*er+.38*this.near.right+.23*this.far.right
 }
}
