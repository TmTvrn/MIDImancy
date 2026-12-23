// Silk 05 · Foundry. Five deeper instruments with four versions each: two built
// on a saturating ladder, an analog poly, a wavetable voice and a grain cloud.
// v.form is the version, 0 to 3. Every version is a row of numbers, so all four
// share one code path and one set of controls.

// One analog-style oscillator. kind 0 saw, 1 pulse, 2 a triangle leaning toward a
// saw. k[c] level, k[c+1] duty cycle, pan -1 to 1.
function vco(v,L,R,p0,c,ratio,kind,pan){
 let p=v.ph[p0],w=v.w0*ratio,g=v.q[c],pw=v.q[c+1];if(w>.45)return;
 const d=v.dw*ratio,dg=(v.k[c]-g)*spanStep,dp=(v.k[c+1]-pw)*spanStep,a=1-pan,b=1+pan;
 for(let i=0;i<SPAN;i++){
  w+=d;p+=w;if(p>=1)p-=1;pw+=dp;g+=dg;
  let y=2*p-1;
  if(p<w){const t=p/w-1;y+=t*t}else if(p>1-w){const t=(p-1)/w+1;y-=t*t}
  if(kind===1){
   let u=p+pw;if(u>=1)u-=1;let q=2*u-1;
   if(u<w){const t=u/w-1;q+=t*t}else if(u>1-w){const t=(u-1)/w+1;q-=t*t}
   y+=2*pw-1-q
  }else if(kind===2)y=.3*y+.95*(1-4*Math.abs(p-.5));
  y*=g;L[i]+=a*y;R[i]+=b*y
 }
 v.ph[p0]=p
}
// Transistor ladder on one channel, after Huovilainen's model: every stage
// saturates, at twice the sample rate. k[c] Hz, k[c+1] resonance (1 sings by
// itself), k[c+2] drive. The low end lost to resonance is partly given back.
// Seven states from s.
function ladderTune(hz){const f=Math.min(.42,Math.max(.0004,hz/sampleRate));return 1-Math.exp(-Math.PI*f*(f*(f*(1.873*f+.4955)-.649)+.9988))}
function fatLadder(v,X,s,c){
 const z=v.st,k=v.k,q=v.q,f=Math.min(.42,k[c]/sampleRate),trim=4*(f*(1.8409-3.9364*f)+.9968);
 let g=ladderTune(q[c]),r=q[c+1]*trim,d=q[c+2];
 const dg=(ladderTune(k[c])-g)*spanStep,dr=(k[c+1]*trim-r)*spanStep,dd=(k[c+2]-d)*spanStep;
 let a=z[s],b=z[s+1],e=z[s+2],h=z[s+3],x0=z[s+4],back=z[s+5];
 for(let i=0;i<SPAN;i++){
  g+=dg;r+=dr;d+=dd;const x1=X[i],lift=d*(1+.3*r);let out=0;
  for(let j=0;j<2;j++){
   const x=lift*(j?x1:.5*(x0+x1))-r*back,was=h;
   const u=x/Math.sqrt(1+x*x),A=a/Math.sqrt(1+a*a);a+=g*(u-A);
   const A1=a/Math.sqrt(1+a*a),B=b/Math.sqrt(1+b*b);b+=g*(A1-B);
   const B1=b/Math.sqrt(1+b*b),E=e/Math.sqrt(1+e*e);e+=g*(B1-E);
   const E1=e/Math.sqrt(1+e*e);h+=g*(E1-h/Math.sqrt(1+h*h));
   back=.5*(h+was);out+=h
  }
  x0=x1;X[i]=.5*out
 }
 z[s]=a;z[s+1]=b;z[s+2]=e;z[s+3]=h;z[s+4]=x0;z[s+5]=back
}
// Three oscillators are never quite in tune with each other, and the error moves.
function wanderCents(v,j,depth){return depth*(.6*sine(.113*v.time+v.spin+.37*j)+.4*sine(.291*v.time+.71*j+1.7*v.spin))}
const cents=x=>2**(x/1200);

// Monolith. A three-oscillator bass. kinds, semi and tune set the oscillators and
// mix their levels. open and amt set the filter's resting place and contour, dec
// and sus its shape, fm how far the lowest oscillator shakes it.
const monolithForms=[
 {kinds:[0,0,1],semi:[0,0,-12],tune:[-2.5,2.5,0],mix:[.46,.42,.4],pw:.5,open:2.2,amt:.9,dec:7.5,sus:.22,q:.34,drive:1.5,fm:0,sub:.2,body:.78,fall:1.6,snap:.5,post:1.15},
 {kinds:[0,1,0],semi:[0,0,-12],tune:[-6,6,1],mix:[.5,.42,.44],pw:.36,open:2.6,amt:1.25,dec:3.2,sus:.42,q:.52,drive:3.4,fm:.85,sub:.26,body:.9,fall:1,snap:.5,post:2.1},
 {kinds:[1,0,1],semi:[0,12,-12],tune:[0,3,-2],mix:[.52,.2,.36],pw:.3,open:1.5,amt:1.9,dec:19,sus:.05,q:.66,drive:1.7,fm:0,sub:.32,body:.42,fall:5.5,snap:1.2,post:1.3},
 {kinds:[2,2,0],semi:[0,-12,0],tune:[-1,2,4],mix:[.6,.5,.2],pw:.5,open:2,amt:.5,dec:5,sus:.35,q:.16,drive:2.4,fm:.12,sub:.45,body:.88,fall:1,snap:.25,post:1.7}
];
silkPatch.monolith={
 fx:[.03,0,.05,.02,0],drift:1.2,
 // Nearly aligned oscillators, so every bass note starts with its full weight.
 begin(v){const p=v.ph;p[0]=.13;p[1]=.19;p[2]=.07;p[3]=0},
 shape(v){
  const f=monolithForms[v.form],t=v.time,b=v.brightness,m=v.motion,k=v.k,hit=v.velocity*Math.sqrt(v.velocity);
  const env=f.sus+(1-f.sus)*Math.exp(-t*f.dec*(1.7-1.4*m)),body=f.body+(1-f.body)*Math.exp(-t*f.fall);
  const shake=f.fm*(.35+m)*(.7*sine(v.ph[2])+.3*sine(v.beat*.5))*(1-Math.exp(-9*t));
  // An oscillator below 45 Hz only eats headroom, so it hands over to the others.
  const low=clip((v.hz*.5-34)/16),keep=1+.35*(1-low);
  for(let j=0;j<3;j++){k[2*j]=f.mix[j]*body*(f.semi[j]<0?low:keep);k[2*j+1]=clip(f.pw+(.05+.12*m)*sine((.21+.13*j)*t+.3*j+v.spin),.08,.92);k[16+j]=cents(100*f.semi[j]+f.tune[j]*(.5+m)+wanderCents(v,j,.8))}
  k[6]=Math.min(16000,(v.hz*(f.open+9*b*b)+hit*env*f.amt*(260+900*b+5200*b*b)+hit*f.snap*Math.exp(-85*t)*(500+3500*b))*2**shake);
  k[7]=f.q*(.8+.4*b);k[8]=f.drive*(.75+.5*hit);
  k[9]=f.sub*body;k[10]=0;k[12]=f.post;k[13]=0;
  // A thin detuned copy above the low end, so the note has edges in stereo.
  k[20]=7+9*m;k[21]=1;k[22]=.16+.2*b;k[23]=Math.min(15000,900+k[6]*1.3);k[24]=.7;k[25]=420;k[26]=.7
 },
 render(v,L,R){
  const f=monolithForms[v.form],k=v.k,X=busA;X.fill(0);busB.fill(0);
  for(let j=0;j<3;j++)vco(v,X,busB,j,2*j,k[16+j],f.kinds[j],0);
  fatLadder(v,X,0,6);
  busC.fill(0);busD.fill(0);swarm(v,busC,busD,2,8,20,1);svf(v,busC,busD,16,23,0);svf(v,busC,busD,20,25,2);
  for(let i=0;i<SPAN;i++){L[i]+=1.25*X[i]+busC[i];R[i]+=1.25*X[i]+busD[i]}
  tone(v,L,R,3,9,1);
  scorch(v,L,R,8,12,.18);centreLow(v,L,R,28)
 }
};

// Comet. The same three oscillators as a lead, with a ladder on each side.
const cometForms=[
 {kinds:[0,0,0],semi:[0,0,-12],tune:[-5,6,1],mix:[.44,.44,.26],pw:.5,open:3.2,amt:1,dec:2.6,sus:.55,q:.3,drive:1.5,post:1.3,spread:.55},
 {kinds:[1,1,2],semi:[0,0,0],tune:[-4,4,0],mix:[.4,.4,.42],pw:.38,open:2.4,amt:.5,dec:1.6,sus:.6,q:.14,drive:1.1,post:1,spread:.75},
 {kinds:[0,0,1],semi:[0,7.02,-12],tune:[-3,3,0],mix:[.5,.34,.28],pw:.44,open:3,amt:1.2,dec:3.5,sus:.45,q:.4,drive:1.9,post:1.5,spread:.5},
 {kinds:[0,1,0],semi:[0,0,12],tune:[-9,9,4],mix:[.46,.4,.26],pw:.28,open:5,amt:1.8,dec:4,sus:.6,q:.36,drive:3,post:2.3,spread:.65}
];
silkPatch.comet={
 fx:[.12,0,.10,.14,0],vibrato:17,drift:1.8,
 shape(v){
  const f=cometForms[v.form],t=v.time,b=v.brightness,m=v.motion,k=v.k,hit=v.velocity*Math.sqrt(v.velocity);
  const env=f.sus+(1-f.sus)*Math.exp(-t*f.dec),rise=1-Math.exp(-t*140);
  for(let j=0;j<3;j++){k[2*j]=f.mix[j];k[2*j+1]=clip(f.pw+(.05+.13*m)*sine((.33+.17*j)*t+.4*j+v.spin),.08,.92);k[16+j]=cents(100*f.semi[j]+f.tune[j]*(.6+.8*m)+wanderCents(v,j,2.2))}
  k[6]=Math.min(17000,v.hz*(f.open+7*b*b)+hit*env*rise*f.amt*(500+1500*b+5200*b*b));k[7]=f.q*(.75+.5*b);k[8]=f.drive*(.8+.4*hit);
  k[9]=.05*hit*Math.exp(-110*t);k[12]=f.post;k[13]=190;k[14]=.7
 },
 render(v,L,R){
  const f=cometForms[v.form],k=v.k;
  vco(v,L,R,0,0,k[16],f.kinds[0],-f.spread);vco(v,L,R,1,2,k[17],f.kinds[1],f.spread);vco(v,L,R,2,4,k[18],f.kinds[2],0);
  hissInto(v,L,9);hissInto(v,R,9);
  fatLadder(v,L,0,6);fatLadder(v,R,8,6);
  scorch(v,L,R,16,12,.14);svf(v,L,R,20,13,2)
 }
};

// Aurora. A polyphonic analog: two saws, a pulse on each side whose width moves
// in opposite directions, a square an octave down and one shared contour.
const auroraForms=[
 {saw:.42,pulse:.3,sub:.2,at:120,dec:1.5,sus:.5,open:2.2,amt:.8,q:.55,hold:.7,fade:.9,rise:.004,det:7},
 {saw:.6,pulse:.16,sub:.16,at:11,dec:2.2,sus:.62,open:1.3,amt:1.5,q:.4,hold:.9,fade:.6,rise:.02,det:9},
 {saw:.1,pulse:.62,sub:.12,at:400,dec:7.5,sus:.14,open:1.8,amt:1.5,q:1.1,hold:.24,fade:3.4,rise:.002,det:5},
 {saw:.4,pulse:.4,sub:.24,at:1.7,dec:.5,sus:.8,open:1.5,amt:.55,q:.3,hold:1,fade:1,rise:.2,det:12}
];
silkPatch.aurora={
 fx:[.12,.04,.34,.05,0],drift:2.4,
 begin(v){v.attack*=.004/auroraForms[v.form].rise;v.ph[9]=wrap(v.ph[8]+.04);v.ph[0]=v.ph[8];v.ph[3]=wrap(v.ph[8]+.06)},
 shape(v){
  const f=auroraForms[v.form],t=v.time,b=v.brightness,m=v.motion,k=v.k,hit=v.velocity*Math.sqrt(v.velocity);
  const env=(1-Math.exp(-t*f.at))*(f.sus+(1-f.sus)*Math.exp(-t*f.dec)),amp=f.hold+(1-f.hold)*Math.exp(-t*f.fade);
  k[0]=f.det*(.5+m);k[1]=.85;k[2]=f.saw*amp;
  const lfo=sine((.42+.7*m)*t+v.spin);
  k[3]=k[5]=f.pulse*amp;k[4]=.5-(.06+.24*m)*(.5+.5*lfo);k[6]=.5-(.06+.24*m)*(.5-.5*lfo);
  k[7]=f.sub*amp*clip((v.hz-70)/90);k[8]=.5;
  k[9]=Math.min(15000,v.hz*(f.open+5*b*b)+hit*env*f.amt*(600+2100*b+6200*b*b));k[10]=f.q*(.7+.6*b);k[11]=1.1+.5*b;
  k[12]=130;k[13]=.7
 },
 render(v,L,R){
  swarm(v,L,R,crowd(v,4),0,0,1);
  vco(v,L,R,8,3,1.0015,1,-.6);vco(v,L,R,9,5,.9985,1,.6);vco(v,L,R,10,7,.5,1,0);
  moog(v,L,R,0,9);svf(v,L,R,8,12,2)
 }
};

// Talon. Eight drawn spectra, each a function of the harmonic number, swept by a
// contour or by the beat, with a phase bend and a pair of moving formants.
const talonWaves=makeWaves([
 h=>h===1?1:h===2?.22:0,
 h=>h%2?1/h**1.35:0,
 h=>[1/h*(1+1.6*Math.exp(-(((h-5)/1.6)**2))),(h-1)%3*.11],
 h=>h>40?0:[(h%4===1||h%7===0?1:.14)/h**.7,(h-1)**2*.013],
 h=>[Math.exp(-(((h-3)/1.4)**2))+.8*Math.exp(-(((h-11)/2.4)**2))+.25/h,(h-1)*.07],
 h=>[1/h**.55*(.5+.5*Math.cos(h*.82)),(h-1)**2*.004],
 h=>[1/h**.8*(h%2?1:.55),(h-1)%5*.13],
 h=>[1/h**.42*Math.exp(-h/70)*(.55+.45*Math.cos(h*1.9)),(h-1)**2*.021]
]);
const talonForms=[
 {n:5,wide:.9,det:9,from:.12,sweep:.75,dec:9,clock:0,warp:.25,vowel:.2,hold:.16,fade:4.2,sub:.2,open:2.5},
 {n:3,wide:.6,det:12,from:.42,sweep:.2,dec:4,clock:1.5,warp:.7,vowel:1,hold:.9,fade:1,sub:.5,open:5},
 {n:7,wide:1,det:19,from:.8,sweep:.15,dec:3,clock:2,warp:.05,vowel:.1,hold:.92,fade:1,sub:.26,open:6},
 {n:5,wide:1,det:8,from:0,sweep:-.85,dec:1.1,clock:.25,warp:.45,vowel:.5,hold:.6,fade:1.2,sub:.3,open:3.5}
];
silkPatch.talon={
 fx:[.12,.05,.12,.16,0],drift:1,
 // The stack starts loosely gathered: wide, without a hollow first instant.
 begin(v){for(let j=1;j<7;j++)v.ph[j]=wrap(v.ph[0]+.3*(wrap(j*.618)-.5));v.ph[12]=v.ph[0]},
 shape(v){
  const f=talonForms[v.form],t=v.time,b=v.brightness,m=v.motion,k=v.k,hit=v.velocity*Math.sqrt(v.velocity);
  const env=Math.exp(-t*f.dec*(1.5-m)),pulse=f.clock?.5-.5*Math.cos(TAU*v.beat*f.clock):0,amp=f.hold+(1-f.hold)*Math.exp(-t*f.fade);
  const down=f.sweep<0?1-env:env,x=clip(f.from+Math.abs(f.sweep)*down*(.5+.6*b)+(f.clock?m*(f.clock===2?.18:.5)*(pulse-.3):.08*v.lfo));
  // The third version breathes in eighth notes, as a sidechained chord does.
  const gate=f.clock===2?1-(.25+.6*m)*(.5+.5*Math.cos(TAU*wrap(v.beat*2)))**2:1;
  k[0]=f.det*(.6+.7*m);k[1]=f.wide;k[2]=.72*amp*gate;k[3]=x;k[4]=clip(f.warp*(.4+m)*(.4+.6*(f.clock?pulse:env)),0,.88);
  k[5]=f.sub*amp*gate;k[6]=0;
  k[7]=Math.min(17000,v.hz*f.open+(600+3000*b+11000*b*b)*(.3+.7*env+.5*pulse)*(.4+.6*hit));k[8]=.75;
  const say=f.clock===1.5?pulse:.3+.5*x;
  k[9]=(330+560*say)*(1+.04*v.slow);k[10]=4+3*m;k[11]=850+1500*say;k[12]=5+3*m;k[13]=f.vowel*1.1;k[14]=f.vowel*.9;
  k[15]=1-.45*f.vowel;k[16]=1.2+f.vowel*(1.2+b);k[17]=120;k[18]=.7
 },
 render(v,L,R){
  const f=talonForms[v.form];busA.fill(0);busB.fill(0);
  swarmWave(v,busA,busB,crowd(v,f.n),0,0,talonWaves,1);svf(v,busA,busB,0,7,0);
  pour(v,busA,busB,L,R,15);
  copyPair(busA,busB,busC,busD);svf(v,busC,busD,4,9,1);pour(v,busC,busD,L,R,13);
  svf(v,busA,busB,8,11,1);pour(v,busA,busB,L,R,14);
  tone(v,L,R,12,5,1);scorch(v,L,R,12,16,.12);svf(v,L,R,20,17,2)
 }
};

// Reverie. Four source sounds are drawn from partials that fit a loop exactly.
// Every note scatters short windowed grains of one source, each from its own
// place, some an octave up and some backward, so a held chord never repeats.
const REEL=65536;let reelStore=null;
function reels(){
 if(reelStore)return reelStore;
 let seed=4711;const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),base=356; // cycles of the fundamental in one reel
 const draw=parts=>{
  const x=new Float32Array(REEL+1);
  for(const [cycle,amp] of parts){const a=TAU*rnd(),w=TAU*Math.round(cycle)/REEL,c=2*Math.cos(w);let s0=Math.sin(a-w),s1=Math.sin(a);for(let i=0;i<REEL;i++){x[i]+=amp*s1;const s=c*s1-s0;s0=s1;s1=s}}
  return x};
 const cluster=(h,amp,n,spread)=>Array.from({length:n},()=>[base*h+(h>1?spread:0)*(rnd()+rnd()+rnd()-1.5)*h**.6,amp/Math.sqrt(n)]);
 const glass=draw([[1,1],[2,.55],[3,.3],[4,.34],[6,.16],[8,.14],[12,.07]].flatMap(([h,a])=>cluster(h,a,4,3)));
 const breath=draw([1,2,3,4,5,6,8,10].flatMap(h=>cluster(h,1/h**.9,9,9)));
 const voice=draw(Array.from({length:18},(_,i)=>i+1).flatMap(h=>{const f=h*261;return cluster(h,(.12+Math.exp(-(((f-560)/210)**2))+.6*Math.exp(-(((f-1050)/240)**2))+.3*Math.exp(-(((f-2700)/500)**2)))/h**.35,3,5)}));
 // Small bells struck at random moments, wrapped around the loop.
 const spark=new Float32Array(REEL+1);
 for(let n=0;n<34;n++){
  const h=[1,2,2,3,4,4,6,8][rnd()*8|0],w=TAU*base*h/REEL,at=rnd()*REEL|0,g=(.5+rnd())/h**.5,len=Math.min(REEL-1,16000/h**.3|0),c=2*Math.cos(w);let s0=-Math.sin(w),s1=0;
  for(let i=0;i<len;i++){spark[at+i&REEL-1]+=g*s1*Math.exp(-5.5*i/len)*Math.min(1,i/60)*(1-i/len);const s=c*s1-s0;s0=s1;s1=s}
 }
 const set=x=>{let e=0;for(let i=0;i<REEL;i++)e+=x[i]*x[i];const g=1/Math.sqrt(e/REEL);for(let i=0;i<REEL;i++)x[i]*=g;x[REEL]=x[0];return x};
 return reelStore={base,all:[glass,breath,voice,spark].map(set)}
}
const reverieForms=[
 {size:.22,rate:34,high:.22,back:.2,scan:.05,bed:.16,cut:4200},
 {size:.3,rate:30,high:.1,back:.35,scan:.03,bed:.3,cut:3000},
 {size:.19,rate:38,high:.16,back:.1,scan:.02,bed:.14,cut:3800},
 {size:.34,rate:22,high:.34,back:.12,scan:.12,bed:.3,cut:6500}
];
const GRAINS=14;
silkPatch.reverie={
 fx:[.34,.2,.10,.08,0],drift:3,
 begin(v){reels();v.st[250]=0;v.st[251]=v.spin*REEL},
 shape(v){
  const f=reverieForms[v.form],b=v.brightness,m=v.motion,k=v.k,hit=v.velocity;
  k[0]=.34;k[1]=Math.min(15000,v.hz*1.5+f.cut*(.25+1.9*b*b)*(.6+.5*hit)*(1+.25*v.slow));k[2]=.6;
  k[3]=f.bed*(v.hz<200?2.6:1.2);k[4]=0;k[5]=Math.min(190,.7*v.hz);k[6]=.7
 },
 render(v,L,R){
  const f=reverieForms[v.form],z=v.st,store=reels(),T=store.all[v.form],m=v.motion;
  const next=()=>(v.rng[0]=Math.imul(1664525,v.rng[0])+1013904223|0)*2.3283064e-10+.5;
  z[250]-=SPAN;z[251]=(z[251]+SPAN*f.scan*(1+3*m))%REEL;
  // The first grains arrive together, so a new note is there at once.
  const many=v.lite?.6:1;
  if(z[250]<=0){
   let s=-1;for(let j=0;j<GRAINS;j++)if(z[120+7*j]===0){s=120+7*j;break}
   z[250]=v.time<.03?SPAN:sampleRate/(f.rate*many)*(.5+next());
   if(s>0){
    const up=next()<f.high*(.5+m)?2:1,back=next()<f.back?-1:1,size=f.size*(.6+.8*next())*(1.25-.5*m)/Math.sqrt(up),side=next()<.5?-1:1,pan=side*(.35+.65*next())*(.55+.43*m);
    z[s+1]=(z[251]+next()*REEL*(.08+.9*m)+REEL)%REEL;z[s+2]=back*up*v.f*REEL/store.base*(1+(next()-.5)*.0015);
    z[s+3]=1/(size*sampleRate);z[s+4]=(up===2?.6:1)*Math.sqrt(1-pan);z[s+5]=(up===2?.6:1)*Math.sqrt(1+pan);z[s]=1e-9
   }
  }
  const g=v.k[0];
  for(let j=0;j<GRAINS;j++){
   const s=120+7*j;let u=z[s];if(u===0)continue;
   let p=z[s+1];const w=z[s+2],d=z[s+3],a=g*z[s+4],b=g*z[s+5];
   for(let i=0;i<SPAN;i++){
    u+=d;if(u>=1){u=0;break}
    p+=w;if(p>=REEL)p-=REEL;else if(p<0)p+=REEL;
    const n=p|0,e=4*u*(1-u),y=e*e*(T[n]+(p-n)*(T[n+1]-T[n]));L[i]+=a*y;R[i]+=b*y
   }
   z[s]=u;z[s+1]=p
  }
  svf(v,L,R,0,1,0);tone(v,L,R,0,3,1);svf(v,L,R,4,5,2)
 }
};
