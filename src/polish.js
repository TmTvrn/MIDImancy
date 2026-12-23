// Polish: the mix engine. Each lane gets a channel strip (low cut, EQ, compressor,
// saturation, width, sidechain), the lanes share a plate, and the sum runs
// through a master chain. Blocks of up to 128 samples, no allocation while running.
//
// Five switches turn the stages on and off:
//   carve   per-lane EQ, plus a dip in the backing that opens while the lead plays
//   pump    the kick pushes every other lane down for a moment (sidechain)
//   punch   layered drums, compression and saturation
//   wide    ensemble width, the plate and mono bass
//   master  glue compression, tone, clipping and the limiter
const polishStages=['carve','pump','punch','wide','master'];
const polishBlock=128;
const db=x=>10**(x/20);
// One state-variable filter section over a stereo block. The bell and shelves
// add a scaled band to the input, so a zero gain is exactly transparent.
class PolishFilter{
 constructor(kind,hz,gain=0,q=.707){
  this.kind=kind;const g=Math.tan(Math.PI*Math.min(.45,hz/sampleRate));
  this.k=1/q;this.a=1/(1+g*(g+this.k));this.b=g*this.a;this.c=g*this.b;this.m=db(gain)-1;this.reset()
 }
 reset(){this.x=this.y=this.u=this.v=0}
 // amount scales the effect. key, when given, scales it per sample.
 run(L,R,n,amount=1,key=null){
  const {a,b,c,k,kind}=this;let {x,y,u,v}=this;const m=this.m*amount;
  for(let i=0;i<n;i++){
   const l=L[i],r=R[i],h=l-y,H=r-v;
   const p=x*a+h*b,q=y+x*b+h*c,P=u*a+H*b,Q=v+u*b+H*c;
   x=2*p-x;y=2*q-y;u=2*P-u;v=2*Q-v;
   if(kind==='bell'){const g=key?m*key[i]:m;L[i]=l+g*k*p;R[i]=r+g*k*P}
   else if(kind==='low'){L[i]=l+m*q;R[i]=r+m*Q}
   else if(kind==='high'){L[i]=l+m*(l-k*p-q);R[i]=r+m*(r-k*P-Q)}
   else if(kind==='lp'){L[i]=l+amount*(q-l);R[i]=r+amount*(Q-r)}
   else{L[i]=l-amount*(k*p+q);R[i]=r-amount*(k*P+Q)}
  }
  this.x=tiny(x);this.y=tiny(y);this.u=tiny(u);this.v=tiny(v)
 }
}
// Feed-forward compressor, linked in stereo. Gain is worked out every eight
// samples and interpolated. mix below one keeps some of the dry signal.
class PolishComp{
 constructor({at=-18,ratio=3,attack=12,release=120,make=0,mix=1,key=0}){
  this.at=at;this.s=1/ratio-1;this.up=1-Math.exp(-1/(attack*.001*sampleRate));this.down=1-Math.exp(-1/(release*.001*sampleRate));
  this.make=db(make);this.mix=mix;this.hp=key?1-Math.exp(-TAU*key/sampleRate):0;this.reset()
 }
 reset(){this.env=0;this.g=1;this.lo=0;this.cut=0}
 run(L,R,n,amount){
  let {env,g,lo}=this;const {hp,up,down}=this;
  for(let i=0;i<n;i+=8){
   const end=Math.min(n,i+8);
   for(let j=i;j<end;j++){
    let s=.5*(L[j]+R[j]);const d=.5*(L[j]-R[j]);if(hp){lo+=hp*(s-lo);s-=lo}
    const e=s*s+d*d;env+=(e-env)*(e>env?up:down)
   }
   const over=10*Math.log10(env+1e-12)-this.at,w=6;
   const cut=over<=-w/2?0:over>=w/2?over:(over+w/2)**2/(2*w);
   const to=1+amount*this.mix*(db(this.s*cut)*this.make-1)+amount*(1-this.mix)*(this.make-1)*.0;
   const step=(to-g)/(end-i);this.cut=this.s*cut;
   for(let j=i;j<end;j++){g+=step;L[j]*=g;R[j]*=g}
  }
  this.env=tiny(env);this.g=g;this.lo=tiny(lo)
 }
}
// Antialiased soft saturation (the slope between neighbouring samples of the
// curve's integral). bias adds even harmonics, the warm half of the effect.
class PolishHeat{
 constructor(drive,bias=.12,mix=1){this.d=db(drive);this.bias=bias;this.mix=mix;this.off=soft(bias);this.norm=(1+bias*bias)**1.5/this.d**.62;this.reset()}
 reset(){this.x=this.bias;this.y=this.bias;this.r=this.q=Math.sqrt(1+this.bias**2)}
 run(L,R,n,amount){
  const {d,bias,off,norm}=this,m=amount*this.mix;let {x,y,r,q}=this;if(!m)return;
  for(let i=0;i<n;i++){
   const a=d*L[i]+bias,b=d*R[i]+bias,s=Math.sqrt(1+a*a),t=Math.sqrt(1+b*b);
   L[i]+=m*(norm*((a+x)/(s+r)-off)-L[i]);R[i]+=m*(norm*((b+y)/(t+q)-off)-R[i]);x=a;y=b;r=s;q=t
  }
  this.x=x;this.y=y;this.r=r;this.q=q
 }
}
// Two slowly moving taps added to the sides only. The mono sum is untouched.
class PolishWidth{
 constructor(amount){this.g=amount;this.n=Math.ceil(.03*sampleRate);this.b=new Float32Array(this.n);this.reset()}
 reset(){this.b.fill(0);this.at=0;this.t=0;this.lo=0;this.cut=1-Math.exp(-TAU*260/sampleRate)}
 run(L,R,n,amount){
  const {b,cut}=this,N=this.n,g=this.g*amount;let {at,lo}=this,t=this.t;
  const ms=sampleRate*.001,w=(9.2+2.1*sine(t*.31))*ms,z=(17.4-2.6*sine(t*.23+.3))*ms;t+=n/sampleRate;
  const dw=((9.2+2.1*sine(t*.31))*ms-w)/n,dz=((17.4-2.6*sine(t*.23+.3))*ms-z)/n;
  for(let i=0;i<n;i++){
   const m=.5*(L[i]+R[i]);lo+=cut*(m-lo);b[at]=m-lo;
   let p=at-w-dw*i,q=at-z-dz*i;if(p<0)p+=N;if(q<0)q+=N;
   let j=p|0,k=j+1===N?0:j+1;const u=b[j]+(p-j)*(b[k]-b[j]);j=q|0;k=j+1===N?0:j+1;
   const s=g*(u-b[j]-(q-j)*(b[k]-b[j]));L[i]+=s;R[i]-=s;if(++at===N)at=0
  }
  this.at=at;this.t=t;this.lo=tiny(lo)
 }
}
// Drums. Every hit is synthesized once, with its layers, saturation and room,
// then played back. Several takes of each hit alternate so no two are alike.
// A family's settings are [version, punch, body, click, tail]. 50 is the middle.
const kitForms={kick:['Studio','Deep','Tight','Dusty'],snare:['Studio','Crack','Gate','Snap'],clap:['Studio','Wide','Tight','Hall'],hats:['Studio','Crisp','Soft','Digital']};
const kitDefault=()=>({kick:[0,50,50,50,50],snare:[0,50,50,50,50],clap:[0,50,50,50,50],hats:[0,50,50,50,50]});
// sweep: start pitches and speeds of the drop, base Hz, hold and decay, drive.
const kickForms=[
 {base:56,mid:74,midAt:31,top:310,topAt:205,hold:.05,decay:17,drive:2.5,knock:.42,click:.62,mud:-4,len:.36},
 {base:47,mid:46,midAt:24,top:190,topAt:150,hold:.09,decay:7.2,drive:1.7,knock:.16,click:.34,mud:-5,len:.72},
 {base:58,mid:120,midAt:44,top:520,topAt:240,hold:.035,decay:24,drive:3.4,knock:.3,click:.85,mud:-6,len:.27},
 {base:61,mid:52,midAt:36,top:150,topAt:120,hold:.03,decay:19,drive:6,knock:.75,click:.4,mud:-1,len:.32}
];
const snareForms=[
 {tone:189,skin:1,ring:17,wire:.62,wireAt:13.5,hiss:2300,drive:1.7,snap:.35,room:1.05,size:.2,gate:.17,len:.42},
 {tone:214,skin:.85,ring:24,wire:.85,wireAt:17,hiss:3100,drive:2.6,snap:.7,room:.5,size:.12,gate:.1,len:.34},
 {tone:172,skin:1.1,ring:13,wire:.7,wireAt:11,hiss:1900,drive:2,snap:.4,room:2.4,size:.3,gate:.24,len:.46},
 {tone:236,skin:.75,ring:30,wire:.6,wireAt:27,hiss:2700,drive:1.5,snap:.9,room:.35,size:.09,gate:.08,len:.26}
];
const clapForms=[
 {gap:1,tail:17,tone:1150,drive:.8,room:.8,size:.18,spread:0},{gap:1.7,tail:14,tone:980,drive:.7,room:1.1,size:.24,spread:.004},
 {gap:.7,tail:34,tone:1500,drive:1.5,room:.35,size:.1,spread:0},{gap:1.15,tail:9,tone:1050,drive:.8,room:2,size:.34,spread:.002}
];
const hatForms=[
 {hp:6600,ratio:1.62,metal:.55,decay:58,open:8.5,top:12500},{hp:7600,ratio:1.95,metal:.85,decay:66,open:7,top:14500},
 {hp:5200,ratio:1.4,metal:.12,decay:50,open:10,top:9500},{hp:5600,ratio:2.63,metal:1,decay:84,open:12,top:11000}
];
function bakeFamily(family,p=[0,50,50,50,50]){
 const R=sampleRate,{sin,exp,tanh,min,max,abs}=Math;let seed=90210+family.length*977;
 const punch=p[1]/50,bodyOf=p[2]/50,clickOf=p[3]/50,long=2**((p[4]-50)/42);
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),hiss=()=>2*rnd()-1;
 const make=(sec,f)=>{const n=Math.round(sec*R),x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=f(i/R,i)*min(1,(n-i)/(.012*R));return x};
 const filt=(x,kind,hz,g,q)=>{const f=new PolishFilter(kind,hz,g,q);f.run(x,Float32Array.from(x),x.length);return x};
 // Early reflections: sparse random taps that thin out, darker with time.
 const room=(x,sec,size,level,gate=0)=>{
  const burst=min(x.length,Math.round(.11*R)),n=x.length+Math.round(sec*R),out=[new Float32Array(n),new Float32Array(n)];
  for(let c=0;c<2;c++){
   const wet=new Float32Array(n);
   for(let k=0;k<64;k++){
    const t=size*(.06+(k+rnd())/64),at=Math.round(t*R),g=(rnd()<.5?-1:1)*exp(-3.2*t/size)*(1-.3*rnd())*(gate&&t>gate?.08:1);
    for(let i=0;i<burst&&i+at<n;i++)wet[i+at]+=g*x[i]
   }
   filt(wet,'lp',5200);filt(wet,'hp',240);
   for(let i=0;i<n;i++)out[c][i]=(x[i]??0)+level*.19*wet[i]
  }
  return out
 };
 // Peak level of every family, so a strip can rely on the balance.
 const set=(hits,peak)=>{let m=0;for(const h of hits)for(const x of h)for(const v of x)m=max(m,abs(v));for(const h of new Set(hits.flat()))for(let i=0;i<h.length;i++)h[i]*=peak/m;return hits};
 const metal=[205.3,304.4,369.6,522.7,540,800];
 const cymbal=(sec,env,hp,ratio,tone,pan,top=12500)=>[0,1].map(c=>{
  const ph=metal.map(()=>rnd()),skew=1+(c?.004:-.004);
  const x=make(sec,t=>{let s=0;for(let j=0;j<6;j++){ph[j]=(ph[j]+metal[j]*ratio*skew/R)%1;s+=ph[j]<.5?1:-1}return (tone*s*.2+(1-tone)*hiss())*env(t)});
  filt(x,'hp',hp);filt(x,'hp',hp*.8);filt(x,'bell',hp*1.25,4,1.2);filt(x,'lp',top);
  const g=1+(c?pan:-pan);for(let i=0;i<x.length;i++)x[i]*=g;return x});
 if(family==='kick'){
  const f=kickForms[p[0]];let a=0,b=0;const click=filt(filt(make(.03,t=>hiss()*exp(-t*420)),'bell',3400,9,1.1),'hp',1300);
  const decay=f.decay/long,x=make(min(1.1,f.len*max(1,long)),(t,i)=>{
   a+=(f.base+f.mid*(.4+.6*punch)*exp(-t*f.midAt)+f.top*punch*exp(-t*f.topAt))/R;b+=(150+90*exp(-t*70))/R;
   const body=sin(TAU*a)*min(1,i/9)*(t<f.hold?1:exp(-(t-f.hold)*decay)),knock=f.knock*bodyOf*sin(TAU*b)*exp(-t*52);
   return tanh(f.drive*(.55+.45*punch)*(body+knock))*.82+(click[i]??0)*f.click*clickOf
  });
  filt(filt(x,'hp',f.base*.6),'bell',280,f.mud+5*(bodyOf-1),.9);if(p[0]===3)filt(x,'lp',5200);
  return {kick:set([[x,x]],.74)}
 }
 if(family==='snare'){
  const f=snareForms[p[0]],hits=[0,1,2].map(k=>{
   let a=0,b=0,c=0;const tune=(1+.012*(k-1))*f.tone/189,len=min(.9,f.len*max(1,long)),q=1/long;
   const wire=make(len,t=>hiss()*(f.wire*exp(-t*f.wireAt*q)+.75*exp(-t*62)));filt(wire,'hp',1100);filt(wire,'bell',f.hiss+140*k,7,1.1);filt(wire,'bell',5400,4,.8);filt(wire,'lp',10500);
   const x=make(len,(t,i)=>{
    a+=tune*(189+120*punch*exp(-t*85))/R;b+=tune*(338+70*punch*exp(-t*85))/R;c+=tune*511/R;
    const skin=.95*sin(TAU*a)*exp(-t*f.ring*q)+.5*sin(TAU*b)*exp(-t*27*q)+.24*sin(TAU*c)*exp(-t*40);
    return tanh(f.drive*(.6+.4*punch)*(f.skin*bodyOf*skin*min(1,i/6)+.62*wire[i]))*.72+f.snap*clickOf*hiss()*exp(-t*900)
   });
   return room(filt(x,'bell',480,-3,1.2),.24,f.size,f.room*long,f.gate)
  });
  return {snare:set(hits,.74)}
 }
 if(family==='clap'){
  const f=clapForms[p[0]],hits=[0,1].map(k=>{
   const out=[0,1].map(c=>{
    const last=.0287*f.gap,x=make(min(.8,.4*max(1,long)),t=>{let e=0;t-=c*f.spread;for(const q of [0,.0098,.0201,.0287])if(t>=q*f.gap)e=max(e,exp(-(t-q*f.gap)*(q>.028?f.tail/long:250/(.4+.6*clickOf))));return hiss()*e});
    filt(x,'bell',f.tone+90*c+40*k,6+6*bodyOf,1.6);filt(x,'hp',620);filt(x,'lp',8200);for(let i=0;i<x.length;i++)x[i]=tanh(f.drive*(.3+.7*punch)*x[i]);return x});
   const l=room(out[0],.2,f.size,f.room*long)[0],r=room(out[1],.2,f.size,f.room*long)[1];return [l,r]
  });
  return {clap:set(hits,.4)}
 }
 if(family==='hats'){
  const f=hatForms[p[0]],hp=f.hp*2**(.5*(1-bodyOf));
  const hat=k=>cymbal(min(.4,.13*max(1,long)),t=>min(1,t*4000)*(.75*exp(-t*(f.decay+7*k)/long)+.4*clickOf*exp(-t*300)),hp+260*k,f.ratio+.02*k,f.metal,.16,f.top);
  const open=k=>cymbal(min(1.1,.42*max(1,long)),t=>min(1,t*4000)*(.7*exp(-t*f.open/long)+.3*clickOf*exp(-t*70)),hp*.925+200*k,f.ratio-.02,f.metal*.91,-.2,f.top);
  const grit=hits=>{for(const h of hits)for(const x of h){let m=0;for(const v of x)m=max(m,abs(v));for(let i=0;i<x.length;i++)x[i]=punch>1?tanh(x[i]/m*(1+2*(punch-1))):x[i]}return hits};
  return {hat:set(grit([0,1,2,3].map(hat)),.2),open:set(grit([0,1].map(open)),.2)}
 }
 const ride=()=>cymbal(1.1,t=>.55*exp(-t*3.6)+.6*exp(-t*60),4600,1.31,.72,.3);
 const crash=k=>cymbal(2.7,t=>min(1,t*900)*(.62*exp(-t*1.75)+.5*exp(-t*11)),3300+300*k,1.93+.08*k,.34,k?.25:-.25);
 const shaker=k=>cymbal(.11,t=>min(1,t/.014)*exp(-max(0,t-.014)*(48+6*k)),5200,1.5,.05,.4);
 const tom=p=>{let a=0;const f=82*2**((p-41)/12*1.05);const x=make(.55,(t,i)=>{a+=f*(1+.75*exp(-t*34))/R;return tanh(1.9*sin(TAU*a)*min(1,i/8)*exp(-t*6.8))*.8+.3*hiss()*exp(-t*160)});
  return room(x,.24,.21,.8,.18).map((y,c)=>{const g=1+(c?1:-1)*.055*(p-45);for(let i=0;i<y.length;i++)y[i]*=g;return y})};
 const rim=()=>{let a=0,b=0;return room(make(.09,t=>{a+=1720/R;b+=455/R;return tanh(2*(sin(TAU*a)*exp(-t*105)+.7*sin(TAU*b)*exp(-t*80)))*.6}),.16,.14,.8)};
 return {crash:set([0,1].map(crash),.3),shaker:set([0,1,2].map(shaker),.12),ride:set([ride()],.16),rim:set([rim()],.4),toms:set([41,45,47,50].map(tom),.72)}
}
// Finished families are kept, so a second engine starts at once.
const kitShelf=new Map();
function bakeKit(kit={}){
 const all={};
 for(const f of ['kick','snare','clap','hats','rest']){
  const p=kit[f]??[0,50,50,50,50],key=f+sampleRate+p;let hits=kitShelf.get(key);
  if(!hits){hits=bakeFamily(f,p);if(kitShelf.size>24)kitShelf.clear();kitShelf.set(key,hits)}
  Object.assign(all,hits)
 }
 return all
}
const kitMap=Array.from({length:128},(_,p)=>p===35||p===36?'kick':p===38||p===40?'snare':p===37?'rim':p===39?'clap':p===42||p===44?'hat':p===46?'open':p===49||p===55||p===57||p===52?'crash':p===51||p===53||p===59?'ride':p===70||p===69||p===82||p===54?'shaker':'toms');
class PolishKit{
 constructor(kit){this.hits=bakeKit(kit);this.voices=Array.from({length:20},()=>({l:null,r:null,at:0,g:0,cut:0,yl:0,yr:0,open:false,fade:0,k:1}));this.reset()}
 reset(){for(const v of this.voices)v.l=null;this.turn=0}
 hit(pitch,gain,offset=0){
  const name=kitMap[pitch],takes=this.hits[name],take=takes[name==='toms'?(pitch<43?0:pitch<46?1:pitch<49?2:3):this.turn++%takes.length],closed=pitch===42||pitch===44;
  let v=this.voices[0];for(const z of this.voices){if(closed&&z.l&&z.open)z.k=.985;if(!z.l){if(v.l)v=z}else if(v.l&&z.at>v.at)v=z}
  v.l=take[0];v.r=take[1];v.at=-offset;v.g=gain;v.yl=v.yr=0;v.open=pitch===46;v.fade=v.k=1;
  // Softer hits are darker. The kick keeps its click.
  v.cut=pitch<37?1:Math.min(1,.4+.62*gain)
 }
 run(L,R,n,level=1){
  for(const v of this.voices){
   if(!v.l)continue;
   const l=v.l,r=v.r,len=l.length,g=v.g*level,c=v.cut;let at=v.at,yl=v.yl,yr=v.yr,f=v.fade,i=0;
   if(at<0){i=Math.min(n,-at);at+=i}
   for(;i<n&&at<len;i++,at++){yl+=c*(l[at]-yl);yr+=c*(r[at]-yr);f*=v.k;L[i]+=g*f*yl;R[i]+=g*f*yr}
   v.at=at;v.yl=yl;v.yr=yr;v.fade=f;if(at>=len||f<1e-4)v.l=null
  }
 }
}
// Character. Four treatments for one lane or the whole mix, each 0 to 1 and
// exactly transparent at 0: bite distorts three frequency ranges separately and
// keeps the loudness, wobble bends pitch like worn tape, dust adds vinyl crackle
// and rolls off the edges, stutter repeats slices at the end of a phrase.
const polishTreats=['bite','wobble','dust','stutter'];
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
// Strip recipes. eq rows are [kind, Hz, dB, Q]. duck is how far the kick pushes
// the lane down and yield how far the lane dips around 1.9 kHz under the lead.
// Each part owns one range. Everything above the bass gives up its low end
// twice over (two filters, 24 dB per octave), and the 200-500 Hz band is cut
// rather than boosted. Only the parts that need control are compressed.
const polishStrips={
 lead:{gain:1,eq:[['hp',260],['bell',380,-3,.9],['bell',1500,2.5,.7],['bell',3000,1.5,.9],['high',8000,-3]],comp:{at:-19,ratio:2.5,attack:14,release:120,make:1.5},heat:[4,.15,.6],wide:.1,send:.12,duck:.12},
 keys:{gain:-3,eq:[['hp',260],['hp',240],['bell',420,-4,.8],['bell',1000,1.5,.9],['high',5500,-4]],heat:[3,.15,.5],wide:.35,send:.05,duck:.5,yield:6},
 bass:{gain:-.5,eq:[['hp',38],['low',60,-2],['bell',300,-4,.8],['bell',900,3,.9],['lp',3200]],comp:{at:-20,ratio:3.5,attack:20,release:90,make:2},heat:[7,.2,.7],wide:0,send:0,duck:.85},
 reply:{gain:-1,eq:[['hp',600],['bell',2600,2,.8],['high',9000,-2]],wide:.45,send:.22,duck:.2},
 pad:{gain:-6,eq:[['hp',420],['hp',380],['bell',600,-3,.8],['bell',2000,-3,.7],['high',6500,-2]],wide:.6,send:.05,duck:.8,yield:6},
 pluck:{gain:-2,eq:[['hp',650],['bell',1600,1.5,.8],['high',8000,-2]],wide:.4,send:.12,duck:.3,yield:4},
 drums:{gain:1,eq:[['bell',350,-4,.9],['bell',5200,1.5,.8]],comp:{at:-13,ratio:2.5,attack:28,release:80,make:1.5,mix:.6},heat:[3,.08,.5],wide:0,send:.03,duck:0}
};
const polishLanes=['lead','keys','bass','reply','pad','pluck','drums'];
// Raw level of each workstation lane, evened out before its strip. The first row
// is for the built-in tones, the second for Silk, the third for Silk on its own.
const polishTrim=[[1,1,1,1,1,1],[1,1,1,1,1,1],[1,1,1,1,1,1]];
class PolishStrip{
 constructor(o){
  this.gain=db(o.gain??0);this.duck=o.duck??0;this.send=o.send??0;
  this.eq=(o.eq??[]).map(([k,f,g,q])=>new PolishFilter(k,f,g,q));
  this.dip=o.yield?new PolishFilter('bell',o.yieldAt??1900,-o.yield,.75):null;
  this.comp=o.comp?new PolishComp(o.comp):null;this.heat=o.heat?new PolishHeat(...o.heat):null;this.width=o.wide?new PolishWidth(o.wide):null;
  this.L=new Float64Array(polishBlock);this.R=new Float64Array(polishBlock);this.idle=true
 }
 reset(){for(const x of [...this.eq,this.dip,this.comp,this.heat,this.width])x?.reset();this.L.fill(0);this.R.fill(0)}
}
const polishMaster={glue:{at:-15,ratio:1.7,attack:35,release:140,make:1,key:110},eq:[['hp',29],['bell',1200,1,.6],['bell',4200,-1.5,.9],['high',9500,2.5]],side:2.5,push:1.6,heat:[2,.05,.3],ceiling:-1.4};
class Polish{
 constructor(bpm=105,o={}){
  this.strips=(o.strips??polishLanes.map(k=>polishStrips[k])).map(s=>new PolishStrip(s));
  this.on=Object.fromEntries(polishStages.map(k=>[k,1]));this.now={...this.on};
  this.key=new Float64Array(polishBlock);this.voice=new Float64Array(polishBlock);
  this.sendL=new Float64Array(polishBlock);this.sendR=new Float64Array(polishBlock);
  this.L=new Float64Array(polishBlock);this.R=new Float64Array(polishBlock);
  // Echo and hall returns that belong to no single lane.
  this.backL=new Float64Array(polishBlock);this.backR=new Float64Array(polishBlock);this.kitLevel=1;this.power=1;
  this.low=new Float64Array(12);this.sum=new Float64Array(12);
  this.leadAt=o.lead??0;this.kit=new PolishKit(o.kitSound);this.beat=0;this.step=bpm/60/sampleRate;
  // One box per lane and one for the mix, made when first needed.
  this.boxes=Array(this.strips.length+1).fill(null);this.kitAt=o.kit===undefined?6:o.kit;
  this.room=new OrbitSpace(sampleRate,bpm,{room:.6,hall:.07,delay:.08,feedback:.15,motion:.2,tone:.5});
  // Only the band from 500 Hz to 7 kHz reaches the room, so it adds depth without
  // mud. Echo and hall returns lose their low mids too.
  this.sendCut=[new PolishFilter('hp',500),new PolishFilter('lp',7000)];this.backCut=new PolishFilter('hp',380);
  const m={...polishMaster,...o.master};
  this.glue=new PolishComp(m.glue);this.tone=m.eq.map(([k,f,g,q])=>new PolishFilter(k,f,g,q));this.heat=new PolishHeat(...m.heat);
  this.side=db(m.side)-1;this.push=db(m.push);this.ceiling=db(m.ceiling);
  this.release=1-Math.exp(-1/(.13*sampleRate));
  this.look=96;this.dl=new Float64Array(96);this.dr=new Float64Array(96);this.att=1-Math.exp(-6/96);
  this.lowCut=1-Math.exp(-TAU*130/sampleRate);this.sideCut=1-Math.exp(-TAU*420/sampleRate);this.follow=1-Math.exp(-1/(.012*sampleRate));this.fall=1-Math.exp(-1/(.16*sampleRate));
  this.reset()
 }
 configure(o){if('power' in o)this.power=o.power?1:0;for(const k of polishStages)if(k in o)this.on[k]=o[k]?1:0;if(o.character)this.dress(o.character)}
 dress(c){
  for(let i=0;i<this.boxes.length;i++){
   const row=c[i<this.strips.length?polishLanes[i]:'mix'];if(!row)continue;
   if(!this.boxes[i]&&row.some(x=>x>0))this.boxes[i]=new PolishCharacter();
   this.boxes[i]?.want.set(row.map(x=>clip(x*.01)))
  }
 }
 reset(){
  for(const s of this.strips)s.reset();for(const b of this.boxes)b?.reset();for(const f of [...this.tone,...this.sendCut,this.backCut])f.reset();this.glue.reset();this.heat.reset();this.kit.reset();this.room.reset?.();
  this.backL.fill(0);this.backR.fill(0);this.low.fill(0);this.sum.fill(0);this.dl.fill(0);this.dr.fill(0);this.at=this.timer=this.env=this.s1=this.s2=this.s3=0;this.hold=this.g=1;this.since=1e9;this.next=-1;this.amount=1;this.faults=0;
  this.a1=this.a2=this.a3=this.b1=this.b2=this.b3=0
 }
 // A kick retriggers the sidechain from the exact sample it lands on.
 drum(pitch,gain,offset=0){
  this.kit.hit(pitch,gain,offset);if(pitch===35||pitch===36){this.next=offset;this.amount=Math.min(1,.35+.75*gain)}
 }
 // Lanes are in strips[k].L and R. Mixes n samples into outL and outR.
 run(outL,outR,n){
  const w=this.now,L=this.L,R=this.R,key=this.key,voice=this.voice,sl=this.sendL,sr=this.sendR;
  for(const k of polishStages){const d=this.on[k]-w[k];w[k]=Math.abs(d)<.02?this.on[k]:w[k]+.12*d}
  L.fill(0);R.fill(0);sl.fill(0);sr.fill(0);
  // Duck curve: down in 3 ms, held, then a smooth climb over about a quarter second.
  let t=this.since;
  for(let i=0;i<n;i++){
   if(i===this.next){t=0;this.next=-1}
   const s=t/sampleRate;key[i]=this.amount*(s>.34?0:s<.003?s/.003:s<.045?1:(.5+.5*Math.cos(Math.PI*(s-.045)/.295))**1.35);t++
  }
  this.since=t;if(this.next>=0)this.next=Math.max(0,this.next-n);
  if(this.kitAt!=null){const d=this.strips[this.kitAt];this.kit.run(d.L,d.R,n,this.kitLevel)}
  const boxes=this.boxes,beat=this.beat,step=this.step;this.beat+=n*step;
  for(let i=0;i<this.strips.length;i++)if(boxes[i]&&!boxes[i].idle)boxes[i].run(this.strips[i].L,this.strips[i].R,n,beat,step);
  // How present the lead is, 0 to 1.
  const lead=this.strips[this.leadAt];let env=this.env;
  for(let i=0;i<n;i++){const x=Math.min(1,7*(Math.abs(lead.L[i])+Math.abs(lead.R[i])));env+=(x-env)*(x>env?this.follow:this.fall);voice[i]=env}
  this.env=tiny(env);
  for(const s of this.strips){
   const A=s.L,B=s.R;
   if(w.carve){for(const f of s.eq)f.run(A,B,n,w.carve);s.dip?.run(A,B,n,w.carve,voice)}
   if(w.punch){s.comp?.run(A,B,n,w.punch);s.heat?.run(A,B,n,w.punch)}
   if(w.wide)s.width?.run(A,B,n,w.wide);
   const d=s.duck*w.pump,g=s.gain,e=s.send*w.wide;
   for(let i=0;i<n;i++){const q=g*(1-d*key[i]),x=A[i]*q,y=B[i]*q;L[i]+=x;R[i]+=y;sl[i]+=e*x;sr[i]+=e*y}
   A.fill(0);B.fill(0)
  }
  const A=this.backL,B=this.backR;if(w.carve)this.backCut.run(A,B,n,w.carve);for(let i=0;i<n;i++){const q=1-.5*w.pump*key[i];L[i]+=q*A[i];R[i]+=q*B[i]}A.fill(0);B.fill(0);
  if(w.wide){for(const f of this.sendCut)f.run(sl,sr,n);const r=this.room;for(let i=0;i<n;i++){r.process(sl[i],sr[i]);const q=1-.55*w.pump*key[i];L[i]+=q*(r.left-sl[i]);R[i]+=q*(r.right-sr[i])}
   // Everything under 130 Hz is centred. The sides rise above 420 Hz.
   let {s1,s2,s3}=this;const c=this.lowCut,h=this.sideCut,q=this.side;
   for(let i=0;i<n;i++){const m=.5*(L[i]+R[i]),d=.5*(L[i]-R[i]);s1+=c*(d-s1);s2+=c*(d-s1-s2);s3+=h*(d-s3);const e=d+w.wide*(q*(d-s3)-s1-s2);L[i]=m+e;R[i]=m-e}
   this.s1=tiny(s1);this.s2=tiny(s2);this.s3=tiny(s3)
  }
  const all=boxes[this.strips.length];if(all&&!all.idle)all.run(L,R,n,beat,step);
  const M=w.master;
  if(M){this.glue.run(L,R,n,M);for(const f of this.tone)f.run(L,R,n,M);const p=1+M*(this.push-1);for(let i=0;i<n;i++){L[i]*=p;R[i]*=p}this.heat.run(L,R,n,M)}
  this.limit(L,R,outL,outR,n)
 }
 // Look-ahead limiter. It also estimates the peak between two samples.
 limit(L,R,outL,outR,n){
  const {dl,dr,look,ceiling,att,release}=this;let {at,hold,timer,g,a1,a2,a3,b1,b2,b3}=this;
  for(let i=0;i<n;i++){
   let l=L[i],r=R[i];if(!Number.isFinite(l+r)){l=r=0;this.faults++}
   const u=.5625*(a1+a2)-.0625*(l+a3),v=.5625*(b1+b2)-.0625*(r+b3);a3=a2;a2=a1;a1=l;b3=b2;b2=b1;b1=r;
   const peak=Math.max(Math.abs(l),Math.abs(r),Math.abs(u),Math.abs(v)),need=peak>ceiling?ceiling/peak:1;
   if(need<=hold){hold=need;timer=look+4}else if(timer>0)timer--;else hold+=(Math.min(need,1)-hold)*release;
   g+=(hold-g)*att;
   const x=dl[at]*g,y=dr[at]*g;dl[at]=l;dr[at]=r;if(++at===look)at=0;
   outL[i]=x>ceiling?ceiling:x<-ceiling?-ceiling:x;outR[i]=y>ceiling?ceiling:y<-ceiling?-ceiling:y
  }
  Object.assign(this,{at,hold,timer,g,a1,a2,a3,b1,b2,b3});
  if(this.faults){this.faults=0;const on=this.on,now=this.now;this.reset();this.on=on;this.now=now}
 }
}
