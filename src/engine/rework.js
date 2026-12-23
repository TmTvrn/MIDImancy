// Stereo slice player and insert rack. All playback positions are relative
// to the selection. Even the resampling kernel cannot read a neighbouring chop.
const reworkRange=(x,min,max,fallback)=>Number.isFinite(x)?Math.min(max,Math.max(min,x)):fallback;
class ReworkSlice{
 constructor(rate){
  this.rate=rate;this.sinc=new Float32Array(128*16);this.match=new Float64Array(36);this.reset()
 }
 reset(){this.left=this.right=this.frames=this.age=0}
 begin(sample,o){
  const n=sample.left.length;
  this.lo=Math.round(reworkRange(o.start,0,1,0)*n);
  this.span=Math.round(reworkRange(o.end,0,1,1)*n)-this.lo;
  this.reset();
  if(this.span<2)return;
  this.sample=sample;this.reverse=!!o.reverse;
  const ratio=sample.rate/this.rate,stretch=reworkRange(o.stretch,.25,4,1);
  this.frames=Math.max(1,Math.round(this.span*stretch/ratio));
  this.speed=ratio*2**(reworkRange(o.pitch,-24,24,0)/12);
  this.scan=ratio/stretch;
  this.gain=reworkRange(o.gain,0,4,1);
  this.hop=Math.max(1,Math.min(Math.round(this.rate*reworkRange(o.grain,10,200,70)/2000),Math.floor(this.span/(2*this.speed))));
  this.single=Math.abs(this.scan-this.speed)<1e-8;
  this.upcoming=0;
  // Hann-windowed sinc, with a reduced cutoff on upward transpositions.
  if((this.speed!==1||!this.single)&&this.cutoff!==this.speed){
   this.cutoff=this.speed;
   const k=Math.PI/Math.max(1,this.speed);
   for(let p=0;p<128;p++){
    let sum=0;
    for(let j=0;j<16;j++){
     const x=j-7-p/128;
     sum+=this.sinc[p*16+j]=(x?Math.sin(k*x)/(k*x):1)*(.5+.5*Math.cos(Math.PI*x/8))
    }
    for(let j=0;j<16;j++)this.sinc[p*16+j]/=sum
   }
  }
 }
 read(pos){
  const {left,right}=this.sample;
  // Reflect at the selection edges when a grain extends past either end.
  const hi=this.span-1;
  if(pos<0||pos>hi)pos=hi-Math.abs(Math.abs(pos)%(2*hi)-hi);
  if(this.reverse)pos=hi-pos;
  const i=Math.floor(pos),row=Math.floor((pos-i)*128)*16;
  if(!row&&this.speed<=1){
   this.l=left[this.lo+i];this.r=right[this.lo+i];return
  }
  let l=0,r=0;
  for(let j=0;j<16;j++){
   const a=this.lo+Math.min(hi,Math.max(0,i+j-7)),w=this.sinc[row+j];
   l+=left[a]*w;r+=right[a]*w
  }
  this.l=l;this.r=r
 }
 // Match both channels with one bounded search near each grain centre.
 // Leave very short grains loose for granular textures. The target always
 // follows the original time map, so phase corrections cannot drift.
 align(target){
  const {left,right,rate}=this.sample,step=this.hop*this.speed;
  const radius=Math.floor(Math.min(.007*rate,.32*step));
  if(radius<1||this.hop<this.rate*.014||target-step<radius||target>this.span-radius-2||this.head+step>=this.span)return target;
  const dir=this.reverse?-1:1,base=this.lo+(this.reverse?this.span-1:0),m=this.match;
  for(let j=0;j<12;j++){
   const p=step*(.15+.7*j/11);
   const i=base+dir*Math.round(this.head+p);
   m[3*j]=left[i];m[3*j+1]=right[i];m[3*j+2]=base+dir*Math.round(target-step+p)
  }
  let best=.36,move=0,stride=Math.max(1,Math.round(radius/36));
  for(let pass=0;pass<2;pass++){
   const reach=pass?stride:radius,centre=move;
   if(pass)stride=1;
   for(let d=Math.max(-radius,centre-reach);d<=Math.min(radius,centre+reach);d+=stride){
    let err=0,power=1e-9;
    for(let j=0;j<36;j+=3){
     const i=m[j+2]+dir*d,l=left[i],r=right[i];
     err+=(l-m[j])**2+(r-m[j+1])**2;power+=l*l+r*r+m[j]**2+m[j+1]**2
    }
    const score=err/power+.008*(d/radius)**2;
    if(score<best){best=score;move=d}
   }
  }
  return target+move
 }
 next(){
  const t=this.age++;
  const a=t%this.hop;
  // Two complementary raised cosines. Grain centres advance with the
  // stretch control while their read heads advance at the desired pitch.
  if(!a&&!this.single){
   this.head=this.upcoming;this.upcoming=this.align((t+this.hop)*this.scan)
  }
  this.read(this.single?t*this.speed:this.head+a*this.speed);
  let l=this.l,r=this.r;
  if(!this.single&&a){
   const mix=.5-.5*Math.cos(Math.PI*a/this.hop);
   this.read(this.upcoming+(a-this.hop)*this.speed);
   l+=mix*(this.l-l);r+=mix*(this.r-r)
  }
  const g=this.gain*Math.min(1,t/(.002*this.rate),(this.frames-1-t)/(.004*this.rate));
  this.left=Number.isFinite(l)?g*l:0;this.right=Number.isFinite(r)?g*r:0
 }
 stop(){this.frames=Math.min(this.frames,this.age+Math.ceil(this.rate*.004))}
}

// Two fourth-order allpass cascades in z^-2 with a one-sample offset
// form a quadrature pair for single-sideband frequency translation.
// Feedback state below this is inaudible and would decay into subnormals,
// which run several times slower. NaN passes through for the caller to catch.
const reworkTiny=v=>v<1e-15&&v>-1e-15?0:v;
const reworkAllpass=[.479400866,.876218494,.97659759,.997499256,.161758498,.733028932,.9453497,.990599157];
class ReworkChannel{
 constructor(rate){
  this.low=1-Math.exp(-2*Math.PI*162/rate);this.high=1-Math.exp(-2*Math.PI*3400/rate);
  this.damp=1-Math.exp(-2*Math.PI*5400/rate);
  this.line=new Float32Array(Math.ceil(.016*rate)+2);
  this.stages=new Float64Array(6);this.quad=new Float64Array(16);
  this.reset()
 }
 reset(){
  this.line.fill(0);this.stages.fill(0);this.quad.fill(0);
  this.lo=this.hi=this.mid0=this.top0=this.dc=this.fb=this.memory=this.tap=this.delay=this.parity=0
 }
 // Once per block, never per sample. Returns false when any state is not
 // finite. The delay line holds float32, so it is only swept while its
 // damping filter is already silent, over the block just written.
 flush(comb){
  const f=reworkTiny,s=this.stages,q=this.quad;
  let sum=(this.lo=f(this.lo))+(this.hi=f(this.hi))+(this.mid0=f(this.mid0))+(this.top0=f(this.top0))
   +(this.dc=f(this.dc))+(this.fb=f(this.fb))+(this.memory=f(this.memory))+(this.delay=f(this.delay));
  for(let j=0;j<6;j++)sum+=s[j]=f(s[j]);
  for(let j=0;j<16;j++)sum+=q[j]=f(q[j]);
  if(comb&&!this.memory){
   const b=this.line,n=b.length;
   for(let j=1,i=this.tap;j<=128;j++){i=i?i-1:n-1;b[i]=f(b[i])}
  }
  return Number.isFinite(sum)
 }
 crunch(x,d){
  this.lo+=this.low*(x-this.lo);this.hi+=this.high*(x-this.hi);
  // The sub passes untouched. Integrate each soft clipper across the
  // previous sample interval to soften aliasing from the two upper bands.
  // Signal-dependent asymmetry keeps a silent input exactly silent.
  const band=this.hi-this.lo,m=band*(1+14*d)+1.8*d*Math.abs(band),h=(x-this.hi)*(1+28*d);
  const body=(m+this.mid0)/(Math.sqrt(1+m*m)+Math.sqrt(1+this.mid0*this.mid0));
  const grit=(h+this.top0)/(Math.sqrt(1+h*h)+Math.sqrt(1+this.top0*this.top0));
  this.mid0=m;this.top0=h;
  const dirt=(.58*body+.26*grit)/(1+1.3*d);
  this.dc+=this.low*(dirt-this.dc);
  return x+d*(this.lo+dirt-this.dc-x)
 }
 phaser(x,d){
  let y=x+.56*d*this.fb;
  for(let j=0;j<6;j++){
   const z=this.stages[j]-this.pole*y;
   this.stages[j]=y+this.pole*z;y=z
  }
  this.fb=y;
  return x+.53*d*(y-x)
 }
 comb(x,d){
  const b=this.line,n=b.length;
  let pos=this.tap-this.distance;
  if(pos<0)pos+=n;
  const i=pos|0,t=b[i]+(pos-i)*(b[(i+1)%n]-b[i]);
  this.memory+=this.damp*(t-this.memory);
  b[this.tap]=Math.tanh(x+(.28+.61*d)*this.memory);
  this.tap=(this.tap+1)%n;
  return x+d*(.68*t-.31*x)
 }
 translate(x,c,s){
  let q=x,i=x;
  for(let j=0;j<8;j++){
   const k=this.parity+j*2,a=reworkAllpass[j],v=j<4?q:i;
   const out=this.quad[k]-a*v;
   this.quad[k]=v+a*out;
   if(j<4)q=out;else i=out
  }
  this.parity^=1;
  const v=i*c-this.delay*s;
  this.delay=q;
  return v
 }
}
const reworkModules=['crunch','phaser','comb','shift'];
class Rework{
 constructor(fx={},rate=sampleRate){
  this.rate=rate;
  this.a=new ReworkChannel(rate);this.b=new ReworkChannel(rate);
  this.main=new ReworkSlice(rate);this.tail=new ReworkSlice(rate);
  this.fx={crunch:0,phaser:0,comb:0,shift:0,order:reworkModules};
  this.faults=0;
  this.configure(fx);this.reset()
 }
 // One NaN would otherwise circulate through the feedback paths forever.
 // Clear the inserts, keep the playing slice, and count the event.
 guard(){
  const comb=this.comb,ok=this.a.flush(comb)&this.b.flush(comb);
  if(ok&&Number.isFinite(this.left+this.right))return;
  this.a.reset();this.b.reset();this.left=this.right=0;this.faults++
 }
 configure(o){
  for(const k of reworkModules){
   const shift=k==='shift';
   this.fx[k]=reworkRange(o[k],shift?-400:0,shift?400:1,this.fx[k])
  }
  if(Array.isArray(o.order))this.fx.order=[...new Set([...o.order,...reworkModules])].filter(k=>reworkModules.includes(k))
 }
 reset(){
  this.a.reset();this.b.reset();this.main.reset();this.tail.reset();
  this.tick=this.left=this.right=this.phase=0;
  for(const k of reworkModules)this[k]=this.fx[k];
  this.wet=this.shift?1:0
 }
 load(sample){
  this.main.reset();this.tail.reset();
  const {left,right=left,rate=this.rate}=sample||{};
  this.sample=left?.length&&right?.length===left.length&&Number.isFinite(rate)&&rate>0?{left,right,rate}:null
 }
 trigger(o={}){
  if(!this.sample)return 0;
  this.main.stop();
  const previous=this.tail;this.tail=this.main;this.main=previous;
  this.main.begin(this.sample,o);
  return this.main.frames
 }
 stop(){this.main.stop();this.tail.stop()}
 next(l=0,r=l){
  if(this.main.age<this.main.frames){this.main.next();l+=this.main.left;r+=this.main.right}
  if(this.tail.age<this.tail.frames){this.tail.next();l+=this.tail.left;r+=this.tail.right}
  const a=this.a,b=this.b;
  if((this.tick&15)===0){
   const t=this.tick/this.rate;
   if((this.tick&127)===0)this.guard();
   for(const k of reworkModules){
    const diff=this.fx[k]-this[k];
    this[k]=Math.abs(diff)<1e-5?this.fx[k]:this[k]+diff*(1-Math.exp(-16/(.006*this.rate)))
   }
   if(this.phaser){
    const p=2*Math.PI*.19*t;
    a.pole=Math.tan(Math.PI*660*2**(1.9*Math.sin(p))/this.rate);
    b.pole=Math.tan(Math.PI*660*2**(1.9*Math.sin(p+.72))/this.rate);
    a.pole=(1-a.pole)/(1+a.pole);b.pole=(1-b.pole)/(1+b.pole)
   }
   if(this.comb){
    a.distance=this.rate*(.0058+.0038*Math.sin(.79*t));
    b.distance=this.rate*(.0063+.0038*Math.sin(.79*t+.84))
   }
  }
  this.tick++;
  for(let j=0;j<4;j++)switch(this.fx.order[j]){
   case 'crunch':if(this.crunch){l=a.crunch(l,this.crunch);r=b.crunch(r,this.crunch)}break;
   case 'phaser':if(this.phaser){l=a.phaser(l,this.phaser);r=b.phaser(r,this.phaser)}break;
   case 'comb':if(this.comb){l=a.comb(l,this.comb);r=b.comb(r,this.comb)}break;
   case 'shift':
    this.wet+=Math.max(-180/this.rate,Math.min(180/this.rate,(this.fx.shift?1:0)-this.wet));
    if(this.wet){
     const c=Math.cos(this.phase),s=Math.sin(this.phase);
     this.phase=(this.phase+2*Math.PI*this.shift/this.rate)%(2*Math.PI);
     l+=this.wet*(a.translate(l,c,s)-l);r+=this.wet*(b.translate(r,c,s)-r)
    }
  }
  this.left=l;this.right=r
 }
 // Offline bounce. Preserve any playing voice and the running insert state.
 print(o={}){
  const deck=new Rework(this.fx,this.rate);
  deck.load(this.sample);
  const frames=deck.trigger(o),total=frames?frames+Math.round(reworkRange(o.tail,0,5,0)*this.rate):0;
  const n=Math.min(total,30*this.rate,2880000);
  const fade=n<total||reworkModules.some(k=>this.fx[k]);
  const left=new Float32Array(n),right=new Float32Array(n);
  for(let i=0;i<n;i++){
   deck.next();
   const gain=fade?Math.min(1,(n-i-1)/(.003*this.rate)):1;
   left[i]=deck.left*gain;right[i]=deck.right*gain
  }
  return {left,right,rate:this.rate}
 }
}
