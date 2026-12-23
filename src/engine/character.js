// Character. Four treatments for one lane or the whole mix, each 0 to 1 and
// exactly transparent at 0: bite distorts three frequency ranges separately and
// keeps the loudness, wobble bends pitch like worn tape, dust adds vinyl crackle
// and rolls off the edges, stutter repeats slices at the end of a phrase.
class PolishCharacter{
 constructor(){
  this.want=new Float64Array(4);this.now=new Float64Array(4);const n=polishBlock;
  this.low=new PolishFilter('lp',240);this.high=new PolishFilter('hp',2600);this.heats=[new PolishHeat(9,.1),new PolishHeat(24,.3),new PolishHeat(16,.05)];
  this.buf=Array.from({length:6},()=>new Float64Array(n));
  this.tn=Math.ceil(.05*sampleRate);this.tape=[new Float32Array(this.tn),new Float32Array(this.tn)];this.dull=new PolishFilter('lp',9000);
  this.rim=[new PolishFilter('hp',85),new PolishFilter('lp',7600)];
  this.sn=Math.ceil(.55*sampleRate);this.slice=[new Float32Array(this.sn),new Float32Array(this.sn)];this.reset()
 }
 reset(){
  for(const f of [this.low,this.high,...this.heats,this.dull,...this.rim])f.reset();for(const t of [...this.tape,...this.slice])t.fill(0);
  this.at=this.t=this.live=this.pop=this.popL=this.popR=this.hiss=this.length=0;this.e0=this.e1=1e-6;this.seed=77;this.full=false
 }
 get idle(){return !(this.want[0]||this.want[1]||this.want[2]||this.want[3]||this.now[0]||this.now[1]||this.now[2]||this.now[3])}
 run(L,R,n,beat,step){
  const {now,want}=this;
  for(let j=0;j<4;j++){const d=want[j]-now[j];now[j]=Math.abs(d)<.002?want[j]:now[j]+.14*d}
  const [bite,wobble,dust,stutter]=now;
  if(stutter)this.repeat(L,R,n,beat,step,stutter);
  if(bite){
   const [a,b,c,d,x,y]=this.buf;let e0=this.e0,e1=this.e1;
   for(let i=0;i<n;i++){a[i]=c[i]=L[i];b[i]=d[i]=R[i]}
   this.low.run(a,b,n);this.high.run(c,d,n);for(let i=0;i<n;i++){x[i]=L[i]-a[i]-c[i];y[i]=R[i]-b[i]-d[i]}
   this.heats[0].run(a,b,n,.8*bite);this.heats[1].run(x,y,n,bite);this.heats[2].run(c,d,n,.9*bite);
   let p=0,q=0;for(let i=0;i<n;i++){p+=L[i]*L[i]+R[i]*R[i];L[i]=a[i]+x[i]+c[i];R[i]=b[i]+y[i]+d[i];q+=L[i]*L[i]+R[i]*R[i]}
   // Loudness follows the dry signal, so more bite is never just more level.
   const g0=Math.sqrt(e0/e1),k=1-Math.exp(-n/(.12*sampleRate));e0+=k*(p/n+1e-9-e0);e1+=k*(q/n+1e-9-e1);this.e0=e0;this.e1=e1;
   const g1=Math.sqrt(e0/e1),dg=(g1-g0)/n;let g=g0;for(let i=0;i<n;i++){g+=dg;L[i]*=g;R[i]*=g}
  }
  if(wobble){
   const [a,b]=this.tape,N=this.tn,ms=sampleRate*.001,swing=t=>wobble*ms*(3.4+2.4*sine(.53*t)+.55*sine(1.37*t+.2)+.07*sine(6.3*t));
   const w=this.length,to=swing(this.t+=n/sampleRate),dw=(to-w)/n;let at=this.at;this.length=to;
   for(let i=0;i<n;i++){
    a[at]=L[i];b[at]=R[i];let p=at-w-dw*(i+1);if(p<0)p+=N;const j=p|0,k=j+1===N?0:j+1,f=p-j;
    L[i]=a[j]+f*(a[k]-a[j]);R[i]=b[j]+f*(b[k]-b[j]);if(++at===N)at=0
   }
   this.at=at;this.dull.run(L,R,n,.7*wobble)
  }else this.length=0;
  if(dust){
   for(const f of this.rim)f.run(L,R,n,Math.min(1,1.2*dust));
   let {live,seed,popL,popR,hiss}=this;
   for(let i=0;i<n;i++){
    // Crackle only while the lane is playing, and for a second after.
    const x=Math.min(1,20*(Math.abs(L[i])+Math.abs(R[i])));live+=(x-live)*(x>live?.002:1/(.5*sampleRate));
    seed=Math.imul(1664525,seed)+1013904223|0;const u=(seed>>>0)/4294967296;
    if(u<dust*9/sampleRate){const g=.02+.16*(u*sampleRate/(dust*9))**5;popL=g*(seed&256?1:-1);popR=popL*(seed&4096?.35:1)}
    popL*=.88;popR*=.88;hiss+=.35*((u-.5)*.012-hiss);const g=dust*live;L[i]+=g*(popL+hiss);R[i]+=g*(popR+hiss*.8)
   }
   this.live=tiny(live);this.seed=seed;this.popL=tiny(popL);this.popR=tiny(popR);this.hiss=tiny(hiss)
  }
 }
 // Sixteenth-note repeats on the last beat of every fourth, second or single bar.
 repeat(L,R,n,beat,step,amount){
  const every=amount>.67?1:amount>.34?2:4,[a,b]=this.slice,fade=Math.min(96,.02/step);
  for(let i=0;i<n;i++,beat+=step){
   const bar=Math.floor(beat/4),pos=beat-4*bar-3;if(pos<0||bar%every!==every-1){this.full=false;continue}
   const len=.25,k=Math.floor(pos/len),fine=amount>.5&&pos>=.5?len/2:len,u=(pos%fine)/step,j=Math.floor(u);
   if(k===0){if(j<2)this.full=true;if(j<this.sn){a[j]=L[i];b[j]=R[i]}continue}
   if(!this.full||j>=this.sn)continue;
   const g=Math.min(1,u/fade,(fine/step-u)/fade)*Math.min(1,3*amount),keep=1-Math.min(1,3*amount);L[i]=keep*L[i]+g*a[j];R[i]=keep*R[i]+g*b[j]
  }
 }
}
