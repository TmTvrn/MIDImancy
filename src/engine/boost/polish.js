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
class PolishStrip{
 constructor(o,kernels){
  this.gain=db(o.gain??0);this.duck=o.duck??0;this.send=o.send??0;
  this.eq=new PolishCascade((o.eq??[]).map(([k,f,g,q])=>new PolishFilter(k,f,g,q)),kernels);
  this.dip=o.yield?new PolishFilter('bell',o.yieldAt??1900,-o.yield,.75):null;
  this.comp=o.comp?new PolishComp(o.comp):null;this.heat=o.heat?new PolishHeat(o.heat[0],o.heat[1],o.heat[2],kernels):null;this.width=o.wide?new PolishWidth(o.wide):null;
  const line=()=>kernels?kernels.f64(polishBlock):new Float64Array(polishBlock);this.L=line();this.R=line();this.still=0
 }
 reset(){for(const x of [this.eq,this.dip,this.comp,this.heat,this.width])x?.reset();this.L.fill(0);this.R.fill(0);this.still=0}
 // Seconds after a lane goes silent every stage has settled and gives exactly zero.
 rests(n){
  const {L,R}=this;for(let i=0;i<n;i++)if(L[i]||R[i]){this.still=0;return false}
  this.still+=n;return this.still>6*sampleRate
 }
}
const polishMaster={glue:{at:-15,ratio:1.7,attack:35,release:140,make:1,key:110},eq:[['hp',29],['bell',1200,1,.6],['bell',4200,-1.5,.9],['high',9500,2.5]],side:2.5,push:1.6,heat:[2,.05,.3],ceiling:-1.4};
let polishWarm=false;
class Polish{
 constructor(bpm=105,o={}){
  const kernels=this.kernels=o.kernels??null,line=()=>kernels?kernels.f64(polishBlock):new Float64Array(polishBlock);
  this.strips=(o.strips??mixLanes.map(k=>polishStrips[k])).map(s=>new PolishStrip(s,kernels));
  this.on=Object.fromEntries(polishStages.map(k=>[k,1]));this.now={...this.on};
  this.key=new Float64Array(polishBlock);this.voice=new Float64Array(polishBlock);
  this.sendL=line();this.sendR=line();
  this.L=line();this.R=line();
  // Echo and hall returns that belong to no single lane.
  this.backL=line();this.backR=line();this.kitLevel=1;this.power=1;
  // The V4 voices of one sample, by lane and side, and the Air low-pass behind them.
  this.sum=new Float64Array(12);this.low=new Float64Array(12);this.lo=this.ro=0;
  this.leadAt=o.lead??0;this.kit=new PolishKit(o.kitSound);this.beat=0;this.step=bpm/60/sampleRate;
  // One box per lane and one for the mix, made when first needed.
  this.boxes=Array(this.strips.length+1).fill(null);this.pedals=Array(this.strips.length).fill(null);this.kitAt=o.kit===undefined?6:o.kit;
  this.room=new OrbitSpace(sampleRate,bpm,{room:.6,hall:.07,delay:.08,feedback:.15,motion:.2,tone:.5});
  // Only the band from 500 Hz to 7 kHz reaches the room, so it adds depth without
  // mud. Echo and hall returns lose their low mids too.
  this.sendCut=new PolishCascade([new PolishFilter('hp',500),new PolishFilter('lp',7000)],kernels);this.backCut=new PolishCascade([new PolishFilter('hp',380)],kernels);
  const m={...polishMaster,...o.master};
  this.glue=new PolishComp(m.glue);this.tone=new PolishCascade(m.eq.map(([k,f,g,q])=>new PolishFilter(k,f,g,q)),kernels);this.heat=new PolishHeat(m.heat[0],m.heat[1],m.heat[2],kernels);
  this.side=db(m.side)-1;this.push=db(m.push);this.ceiling=db(m.ceiling);
  this.release=settle(.13);
  // Duck curve, by samples since the kick: down in 3 ms, held, then a smooth climb over about a quarter second.
  this.curve=Float64Array.from({length:Math.floor(.34*sampleRate)+1},(_,t)=>{const s=t/sampleRate;return s<.003?s/.003:s<.045?1:(.5+.5*Math.cos(Math.PI*(s-.045)/.295))**1.35});
  this.look=96;this.dl=new Float64Array(96);this.dr=new Float64Array(96);this.att=1-Math.exp(-6/96);
  this.lowCut=onePole(130);this.sideCut=onePole(420);this.follow=settle(.012);this.fall=settle(.16);
  this.reset();if(!polishWarm)this.warm()
 }
 // Mix a moment of noise and kicks before the first block, once per engine, so that
 // playback starts with compiled code.
 warm(){
  polishWarm=true;const outL=new Float32Array(polishBlock),outR=new Float32Array(polishBlock);let seed=1;
  for(let k=0;k<160;k++){
   if(k%40===0)this.drum(36,1);
   for(const s of this.strips)for(let i=0;i<polishBlock;i++){seed=scramble(seed);s.L[i]=seed*1e-10;s.R[i]=s.L[i]*.7}
   this.run(outL,outR,polishBlock)
  }
  this.reset();this.beat=0
 }
 configure(o){if('power' in o)this.power=o.power?1:0;for(const k of polishStages)if(k in o)this.on[k]=o[k]?1:0;if(o.character)this.dress(o.character);if(o.pedal)this.plug(o.pedal)}
 // Rows of a whole state, so a part that is not listed has no pedal.
 plug(rows){
  for(let i=0;i<this.pedals.length;i++){
   const row=rows[mixLanes[i]];if(row?.[0]&&!this.pedals[i])this.pedals[i]=new Pedal(this.kernels);
   this.pedals[i]?.set(row??[0,50,50,50,1])
  }
 }
 dress(c){
  for(let i=0;i<this.boxes.length;i++){
   const row=c[i<this.strips.length?mixLanes[i]:'mix'];if(!row)continue;
   if(!this.boxes[i]&&row.some(x=>x>0))this.boxes[i]=new PolishCharacter();
   this.boxes[i]?.want.set(row.map(x=>clip(x*.01)))
  }
 }
 reset(){
  for(const s of this.strips)s.reset();for(const b of this.boxes)b?.reset();for(const p of this.pedals)p?.reset();for(const f of [this.tone,this.sendCut,this.backCut])f.reset();this.glue.reset();this.heat.reset();this.kit.reset();this.room.reset?.();
  this.backL.fill(0);this.backR.fill(0);this.low.fill(0);this.sum.fill(0);this.dl.fill(0);this.dr.fill(0);this.at=this.timer=this.env=this.s1=this.s2=this.s3=0;this.hold=this.g=1;this.since=1e9;this.next=-1;this.amount=1;this.faults=0;
  this.a1=this.a2=this.a3=this.b1=this.b2=this.b3=0
 }
 // A kick retriggers the sidechain from the exact sample it lands on.
 drum(pitch,gain,offset=0){this.kit.hit(pitch,gain,offset);this.kick(pitch,gain,offset)}
 kick(pitch,gain,offset){
  if(pitch===35||pitch===36){this.next=offset;this.amount=Math.min(1,.35+.75*gain)}
 }
 // Filter sum, put sample j on its strips, and leave the total in lo and ro for the echo.
 gather(j,cut){
  const {sum,low,strips}=this;let a=0,b=0;
  for(let k=0;k<6;k++){
   const x=low[2*k]+=cut*(sum[2*k]-low[2*k]),y=low[2*k+1]+=cut*(sum[2*k+1]-low[2*k+1]);
   strips[k].L[j]+=x;strips[k].R[j]+=y;a+=x;b+=y;sum[2*k]=sum[2*k+1]=0
  }
  this.lo=a;this.ro=b
 }
 // Lanes are in strips[k].L and R. Mixes n samples into outL and outR.
 run(outL,outR,n){
  // The Air filter of a silent lane would otherwise feed subnormals to every stage after it.
  const low=this.low;for(let k=0;k<12;k++)low[k]=tiny(low[k]);
  const w=this.now,L=this.L,R=this.R,key=this.key,voice=this.voice,sl=this.sendL,sr=this.sendR;
  for(const k of polishStages){const d=this.on[k]-w[k];w[k]=Math.abs(d)<.02?this.on[k]:w[k]+.12*d}
  L.fill(0);R.fill(0);sl.fill(0);sr.fill(0);
  const curve=this.curve;let t=this.since;
  for(let i=0;i<n;i++){
   if(i===this.next){t=0;this.next=-1}
   key[i]=t<curve.length?this.amount*curve[t]:0;t++
  }
  this.since=t;if(this.next>=0)this.next=Math.max(0,this.next-n);
  if(this.kitAt!=null){const d=this.strips[this.kitAt];this.kit.run(d.L,d.R,n,this.kitLevel)}
  const boxes=this.boxes,beat=this.beat,step=this.step;this.beat+=n*step;
  for(let i=0;i<this.strips.length;i++)if(this.pedals[i]&&!this.pedals[i].idle)this.pedals[i].run(this.strips[i].L,this.strips[i].R,n);
  for(let i=0;i<this.strips.length;i++)if(boxes[i]&&!boxes[i].idle)boxes[i].run(this.strips[i].L,this.strips[i].R,n,beat,step);
  // How present the lead is, 0 to 1.
  const lead=this.strips[this.leadAt];let env=this.env;
  for(let i=0;i<n;i++){const x=Math.min(1,7*(Math.abs(lead.L[i])+Math.abs(lead.R[i])));env+=(x-env)*(x>env?this.follow:this.fall);voice[i]=env}
  this.env=tiny(env);
  for(const s of this.strips){
   if(s.rests(n)){s.width?.skip(n);continue}
   const A=s.L,B=s.R;
   if(w.carve){s.eq.run(A,B,n,w.carve);s.dip?.follow(A,B,n,w.carve,voice)}
   if(w.punch){s.comp?.run(A,B,n,w.punch);s.heat?.run(A,B,n,w.punch)}
   if(w.wide)s.width?.run(A,B,n,w.wide);
   const d=s.duck*w.pump,g=s.gain,e=s.send*w.wide;
   for(let i=0;i<n;i++){const q=g*(1-d*key[i]),x=A[i]*q,y=B[i]*q;L[i]+=x;R[i]+=y;sl[i]+=e*x;sr[i]+=e*y}
   A.fill(0);B.fill(0)
  }
  const A=this.backL,B=this.backR;if(w.carve)this.backCut.run(A,B,n,w.carve);for(let i=0;i<n;i++){const q=1-.5*w.pump*key[i];L[i]+=q*A[i];R[i]+=q*B[i]}A.fill(0);B.fill(0);
  if(w.wide){this.sendCut.run(sl,sr,n);const r=this.room;for(let i=0;i<n;i++){r.process(sl[i],sr[i]);const q=1-.55*w.pump*key[i];L[i]+=q*(r.left-sl[i]);R[i]+=q*(r.right-sr[i])}
   // Everything under 130 Hz is centred. The sides rise above 420 Hz.
   let {s1,s2,s3}=this;const c=this.lowCut,h=this.sideCut,q=this.side;
   for(let i=0;i<n;i++){const m=.5*(L[i]+R[i]),d=.5*(L[i]-R[i]);s1+=c*(d-s1);s2+=c*(d-s1-s2);s3+=h*(d-s3);const e=d+w.wide*(q*(d-s3)-s1-s2);L[i]=m+e;R[i]=m-e}
   this.s1=tiny(s1);this.s2=tiny(s2);this.s3=tiny(s3)
  }
  const all=boxes[this.strips.length];if(all&&!all.idle)all.run(L,R,n,beat,step);
  const M=w.master;
  if(M){this.glue.run(L,R,n,M);this.tone.run(L,R,n,M);const p=1+M*(this.push-1);for(let i=0;i<n;i++){L[i]*=p;R[i]*=p}this.heat.run(L,R,n,M)}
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
  this.at=at;this.hold=hold;this.timer=timer;this.g=g;this.a1=a1;this.a2=a2;this.a3=a3;this.b1=b1;this.b2=b2;this.b3=b3;
  if(this.faults){this.faults=0;const on=this.on,now=this.now;this.reset();this.on=on;this.now=now}
 }
}
