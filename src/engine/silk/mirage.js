// Percussion and tape returns for the Astral performance. All delays in beats.
class Mirage {
 constructor(bpm){
  this.beat=sampleRate*60/bpm;
  this.splice=new Splice(this.beat);
  this.colorL=new Patina();this.colorR=new Patina();
  this.tape=[new Float32Array(Math.ceil(4*this.beat)),new Float32Array(Math.ceil(4*this.beat))];
  this.hits=Array.from({length:16},()=>({n:0,i:0,end:0,g:0,p:0,z:0,filter:new Band()}));
  this.faults=this.block=0;
  this.reset()
 }
 // Once per block: flush decayed filter state. If anything is not finite,
 // clear the returns and tapes but keep the clock so the arrangement holds.
 flush(){
  this.veilL=quiet(this.veilL);this.veilR=quiet(this.veilR);this.low=quiet(this.low);
  const sum=this.colorL.flush()+this.colorR.flush()+this.veilL+this.veilR+this.low
   +this.left+this.right+this.roomL+this.roomR+this.duck+this.target;
  if(Number.isFinite(sum))return;
  this.colorL.reset();this.colorR.reset();
  this.veilL=this.veilR=this.low=this.left=this.right=this.roomL=this.roomR=0;
  this.duck=this.target=1;
  for(const h of this.hits)h.end=0;
  for(const t of this.tape)t.fill(0);
  this.faults++
 }
 reset(){
  this.splice.reset();this.colorL.reset();this.colorR.reset();
  this.veilL=this.veilR=0;this.openness=1;this.gain=1;
  this.time=this.until=this.read=this.left=this.right=this.roomL=this.roomR=0;
  this.duck=this.target=1;this.cloudEnd=this.low=0;this.seed=8943;
  for(const h of this.hits)h.end=0;
  for(const t of this.tape)t.fill(0)
 }
 hit(n){
  if(n[2]===2){this.splice.cue(n[5]);return}
  if(n[2]===1){
   // Scatter the preceding phrase into short pitched fragments. Each grain
   // reads at a fixed ratio so only the gaps change, never the pitch.
   this.cloudStart=this.time;
   this.cloudEnd=this.time+this.beat*n[1]/480;
   this.cloudLevel=n[7];
   return
  }
  if(n[2]===0){
   this.read=this.time-2;this.speed=n[5].rate;this.level=n[7];
   this.length=this.beat*n[1]/480;this.until=this.time+this.length;
   return
  }
  let h=this.hits[0];
  for(const v of this.hits)if(v.end-v.i<h.end-h.i)h=v;
  const k=h.n=n[2];
  h.g=(n[3]/100)**1.6;h.i=h.z=0;h.p=n[7];
  h.end=sampleRate*(k===36?.31:k===38?.24:k===46?.32:k===42?.074:k===49?1.2:k===70?.12:.38);
  h.filter.x=h.filter.y=0;
  h.filter.tune(k===38?2070:k===70?6300:k<42?910:4700,1.13);
  if(k===36)this.target=.36
 }
 next(){
  if((this.block++&127)===0)this.flush();
  let l=0,r=0,sl=0,sr=0;
  this.target+=(1-this.target)*25/sampleRate;
  this.duck+=(this.target-this.duck)*750/sampleRate;
  for(const h of this.hits){
   if(h.i>=h.end)continue;
   const t=h.i/sampleRate,k=h.n;
   this.seed=(1664525*this.seed+1013904223)>>>0;
   const w=this.seed/2147483648-1,noise=w-h.z;h.z=w;
   const ring=h.filter.sample(w);
   let x=0;
   if(k===36){
    const ph=48*t+1.64*(1-Math.exp(-52*t))+.49*(1-Math.exp(-570*t));
    x=.52*drive(1.52*sine(ph))*Math.exp(-10*t)+.18*noise*Math.exp(-600*t)
   }else if(k===38){
    const clap=t%0.009;
    x=.24*sine(183*t+.48*(1-Math.exp(-110*t)))*Math.exp(-33*t)
     +(.45*ring+.105*noise)*(t<.027?.35+.65*Math.exp(-310*clap):Math.exp(-24*(t-.027)))
   }else if(k===42||k===46||k===49||k===70){
    const metal=sine(4367*t+.42*sine(3319*t))+sine(6831*t+.25*sine(5129*t));
    const env=k===70?Math.min(1,t*100)*Math.exp(-32*t):Math.exp(-(k===42?62:k===46?17:4)*t);
    x=env*(.17*noise+.22*ring+(k===70?0:.054*metal))
   }else{
    // Membrane fundamental, inharmonic rim and fingertip transient.
    const f=440*2**((k-69)/12),u=f*t+.32*(1-Math.exp(-80*t));
    x=.26*(sine(u)+.44*sine(1.59*u)*Math.exp(-18*t)+.25*sine(2.18*u))*Math.exp(-14*t)
     +.33*ring*Math.exp(-90*t)
   }
   x*=h.g*Math.min(1,t*1500,(h.end-h.i)/(.01*sampleRate));
   h.i++;
   l+=x*(1-h.p);r+=x*(1+h.p);
   if(k!==36){sl+=x*(1-h.p);sr+=x*(1+h.p)}
  }
  this.left=l;this.right=r;this.roomL=sl*.32;this.roomR=sr*.32
 }
 // Pull the band back beneath the soloist before the bass returns.
 perspective(l,r,wet){
  if((this.time&31)===0){
   const b=this.time/this.beat;
   const intro=clip((14-b)/5);
   const dip=clip((b-45)/2.3)*clip((55.8-b)/2);
   const inhale=clip((b-54.5)/.9)*clip((56-b)/.32);
   this.gain=1-.20*intro-.24*dip-.36*inhale-.06*clip((b-16)/2)*clip((32-b)/2);
   this.openness=1-(.41*intro+.85*dip+.75*inhale)*wet
  }
  this.veilL+=this.openness*(l-this.veilL);this.veilR+=this.openness*(r-this.veilR);
 }
 record(l,r,focusL,focusR,wet){
  const fx=this.splice;
  fx.next(.5*(focusL+focusR));
  const heat=.09+1.45*fx.duck;
  const dirtL=this.colorL.sample(focusL+.38*this.roomL+fx.left,heat);
  const dirtR=this.colorR.sample(focusR+.38*this.roomR+fx.right,heat);
  this.left+=wet*(fx.left+dirtL-fx.duck*focusL);
  this.right+=wet*(fx.right+dirtR-fx.duck*focusR);
  this.roomL+=.37*fx.left+.18*dirtL;this.roomR+=.37*fx.right+.18*dirtR;
  const [a,b]=this.tape,n=a.length,j=this.time%n;
  a[j]=l;b[j]=r;
  if(this.time<this.until){
   const pos=(this.read+n)%n,k=pos|0,f=pos-k,q=(k+1)%n;
   const t=(this.until-this.time)/this.length;
   const gain=wet*this.level*sine(.5*t)**2;
   this.right+=gain*(a[k]+f*(a[q]-a[k]));
   this.left+=gain*(b[k]+f*(b[q]-b[k]));
   this.read-=this.speed
  }
  if(this.time<this.cloudEnd){
   const elapsed=(this.time-this.cloudStart)/this.beat;
   const slot=Math.floor(elapsed*6),u=elapsed*6-slot;
   const ratio=slot%5===3?1.5:slot%3===1?3:2;
   const offset=(slot*7%13)/10+.5;
   const pos=(n+this.cloudStart+this.beat*(u*ratio/6-offset))%n;
   const i=pos|0,f=pos-i,q=(i+1)%n;
   const raw=(a[i]+b[i])*(1-f)+(a[q]+b[q])*f;
   this.low+=.046*(raw-this.low);
   const env=sine(.5*(this.time-this.cloudStart)/(this.cloudEnd-this.cloudStart));
   const sparkle=wet*(raw-this.low)*this.cloudLevel*env*sine(.5*u)**2;
   const pan=.82*sine(slot*.38197);
   this.left+=sparkle*(1-pan);this.right+=sparkle*(1+pan);
   this.roomL+=sparkle*.6;this.roomR+=sparkle*.6
  }
  this.time++
 }
}
