// Drums. Every hit is synthesized once, with its layers, saturation and room,
// then played back. Several takes of each hit alternate so no two are alike.
// A family's settings are [version, punch, body, click, tail]. 50 is the middle.
// sweep: start pitches and speeds of the drop, base Hz, hold and decay, drive.
const kickForms=[
 {base:56,mid:74,midAt:31,top:310,topAt:205,hold:.05,decay:17,drive:2.5,knock:.42,click:.62,mud:-4,len:.36},
 {base:48,mid:62,midAt:27,top:260,topAt:180,hold:.06,decay:15,drive:2.2,knock:.26,click:.5,mud:-6,len:.4},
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
function bakeFamily(family,p=kitRow()){
 const R=sampleRate,{sin,exp,tanh,min,max,abs}=Math;let seed=90210+family.length*977;
 const punch=p[1]/50,bodyOf=p[2]/50,clickOf=p[3]/50,long=2**((p[4]-50)/42);
 const rnd=()=>((seed=scramble(seed)>>>0)/4294967296),hiss=()=>2*rnd()-1;
 const make=(sec,f)=>{const n=Math.round(sec*R),x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=f(i/R,i)*min(1,(n-i)/(.012*R));return x};
 // One channel serves as both sides, in the kind of array the strips use, so that the
 // filter loop stays compiled for one kind. Short runs let a silent end settle at zero.
 const filt=(x,kind,hz,g,q)=>{const w=Float64Array.from(x),f=new PolishFilter(kind,hz,g,q);for(let i=0;i<w.length;i+=1024){const v=w.subarray(i,i+1024);f.run(v,v,v.length)}x.set(w);return x};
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
  const ph=metal.map(()=>rnd()),skew=1+(c?.004:-.004),inc=metal.map(m=>m*ratio*skew/R);
  const x=make(sec,t=>{let s=0;for(let j=0;j<6;j++){const p=ph[j]+inc[j];ph[j]=p<1?p:p-1;s+=ph[j]<.5?1:-1}return (tone*s*.2+(1-tone)*hiss())*env(t)});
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
    const x=make(min(.8,.4*max(1,long)),t=>{let e=0;t-=c*f.spread;for(const q of [0,.0098,.0201,.0287])if(t>=q*f.gap)e=max(e,exp(-(t-q*f.gap)*(q>.028?f.tail/long:250/(.4+.6*clickOf))));return hiss()*e});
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
 for(const f of [...kitFamilies,'rest']){
  const p=kit[f]??kitRow(),key=f+sampleRate+p;let hits=kitShelf.get(key);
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
