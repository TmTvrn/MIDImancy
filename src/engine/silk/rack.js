// Per-lane balance calibrated with the V4 performance. Solo trims are
// measured on a shared phrase, so changing one means running tests/levels.mjs. Concert events can carry a separate trim.
const silkPan={monolith:0,comet:-.03,aurora:-.12,talon:.2,reverie:0,spring:.18,sirocco:0,pewter:-.16,nacre:0,moire:.04,cedar:.27,orbit:-.2,mistral:-.045,lumen:.22,caldera:0,velour:-.22,ember:-.035,atlas:0,halo:0,opal:-.275,copper:.16,vesper:-.08,jet:0,mycelium:-.14,tachyon:.06,helix:.24,sitara:.26,terrarium:-.24};
const silkTrim={monolith:.9,comet:.95,aurora:1,talon:1,reverie:1,spring:.98,sirocco:.944,pewter:1,nacre:.708,moire:.977,cedar:1.303,orbit:.813,mistral:.758,lumen:.871,caldera:.501,velour:.891,ember:.952,atlas:.878,halo:1.07,opal:1.173,copper:.919,vesper:1.005,jet:1.0,mycelium:1.354,tachyon:.88,helix:1.113,sitara:1.51,terrarium:1.17};
const laneTrim={monolith:.87,comet:1.03,aurora:.5,talon:.65,reverie:.55,spring:0.607,sirocco:0.577,pewter:0.72,nacre:0.426,moire:0.624,cedar:0.75,orbit:0.407,mistral:0.716,lumen:0.708,caldera:0.442,velour:0.38,ember:1.03,atlas:0.868,halo:0.595,opal:0.513,copper:0.993,vesper:0.551,jet:0.898,mycelium:0.534,tachyon:0.927,helix:0.651,sitara:0.564,terrarium:0.481};
// Keys and plucks need different gains when installed in the lead socket.
const leadTrim={opal:1.1,cedar:1.33};
// The seven workstation lanes and the keyboard use one shared voice pool.
// A stolen note moves to a fade slot of its own so that the steal does not
// click. There are as many fade slots as voices: a full chord can be stolen.
// The rack renders the stretch between two note starts in one go. A block is at most
// 128 samples, and Flight has the most lanes.
const silkBlock=128,silkLanes=9;
let silkWarm=false;
class SilkRack{
 constructor(options,bpm,kernels=null){
  this.duration=options.duration;this.bpm=bpm||105;this.stage=options.mirage?new Mirage(this.bpm):null;
  this.solo=!!options.silkSolo;this.concert=!!options.concert;this.enabled=!this.concert;
  this.lite=!!options.lite;this.fx=kernels?new KernelSpace(kernels,this.bpm,this.lite):new SilkSpace(this.bpm,this.lite);this.cabinet=new SilkCabinet();
  this.voices=Array.from({length:32},()=>new SilkVoice());
  this.retiring=Array.from({length:32},()=>new SilkVoice());
  // The voices that sound, in slot order: own of them from voices, the rest fading.
  this.live=[...this.voices,...this.retiring];this.lively=this.own=0;
  this.routes=Array(6).fill(-1);
  this.slots=silkBank.map(v=>v.settings.map(x=>x*.01));
  this.index=Object.fromEntries(silkBank.map((v,i)=>[v.id,i]));
  this.layers={};this.forms={};this.effect=true;this.tone=-1;
  // The channel strips of Polish, when it is on.
  this.desk=null;
  const line=()=>new Float64Array(silkBlock),pair=()=>[line(),line()];
  // Lane gains and controls through the block, as cue sets them. knobs is what a voice reads.
  this.gains=Array.from({length:silkLanes},line);this.morph=line();this.air=line();this.open=line();this.knobs=new Float64Array(6);
  // What sampled parts send to the hall, while fed is set.
  this.sentL=line();this.sentR=line();this.fed=false;
  this.dry=pair();this.focus=pair();this.outL=line();this.outR=line();
  this.configure(options.silk??{});this.reset();
  if(!silkWarm){this.warm();this.reset()}
 }
 // Play every patch for a moment before the first block, once per engine.
 // The first real notes then find optimized code and call sites that have
 // already seen every patch, instead of compiling inside the audio budget.
 // Controls and mixes arrive as integers and become fractional as they
 // glide, so both kinds are played. Some notes are keyed, layered and shaped.
 warm(){
  silkWarm=true;
  const ps=[[50,75,70,80,65,55],[50.5,75.5,70.5,80.5,65.5,55.5]];
  const mixes=[Array(9).fill(1),[1,1,1,1,1,1,1,1,1],Array(9).fill(.95),[.95,.95,.95,.95,.95,.95,.95,.95,.95]];
  const shape={vib:.6,pressure:.4,bend:-30.5,glide:.04,throw:.3},solo=this.solo;
  // A number field that turns fractional changes the layout of every voice
  // and discards the code compiled for it. Rare paths, such as a legato glide,
  // would do that mid-performance, so make every fractional field a double.
  const first=this.voices[0],ints=['age','part','serial','form'];
  for(const k of Object.keys(first))if(typeof first[k]==='number'&&!ints.includes(k)){const x=first[k];first[k]=.5;first[k]=x}
  const wet=this.wet;this.wet=.5;this.wet=wet;
  this.solo=false;
  for(let i=0;i<silkBlock;i++)this.cue(i,ps[i&1],mixes[i&3]);
  const play=n=>{for(let i=0;i<n;i+=silkBlock)this.run(0,silkBlock)};
  for(let pass=0;pass<2;pass++){
   for(let id=0;id<silkBank.length;id++)
    this.spawn([0,0,48+id+7*pass,70+20*pass,id%6,pass?shape:null],2400.5,pass?id:null,id,.5,0,pass>0,pass?this.slots[id]:null);
   play(3600)
  }
  // Let every voice finish, as at the end of a phrase.
  this.message({panic:true});
  play(1600);
  this.solo=solo
 }
 reset(){
  this.count=this.left=this.right=this.tick=this.serial=this.steals=this.lastLive=this.fading=this.faults=0;
  if(this.solo){this.gains[0].fill(1);this.open.fill(1)}
  this.stopAt=0;this.hpL=this.hpR=this.sideLow=this.sideLow2=0;this.lowCut=onePole(155);this.dcCut=onePole(14);this.wet=this.effect?1:0;
  this.stage?.reset();this.fx.reset();this.cabinet.reset();
  for(const v of this.voices)v.dead=true;
  for(const v of this.retiring)v.dead=true
 }
 configure(c){
  if(typeof c.enabled==='boolean')this.enabled=c.enabled;
  if(c.layers)this.layers=c.layers;
  // Versions are listed only when one is not the first. Whole states carry every setting.
  if(c.forms)this.forms=c.forms;else if(c.routes&&c.settings)this.forms={};
  if(typeof c.effect==='boolean'){
   // The space stops while its return is silent, so it restarts empty.
   if(c.effect&&!this.effect&&!this.wet)this.fx.reset();
   this.effect=c.effect
  }
  if(Array.isArray(c.routes))for(let i=0;i<6;i++){
   const id=c.routes[i];this.routes[i]=Object.hasOwn(this.index,id)?this.index[id]:-1
  }
  if(c.settings)for(let j=0;j<silkBank.length;j++){
   const row=c.settings[silkBank[j].id];
   if(Array.isArray(row))for(let i=0;i<8;i++)
    if(Number.isFinite(row[i]))this.slots[j][i]=clip(row[i]/100)
  }
 }
 changeTone(tone){this.tone=Object.hasOwn(this.index,tone)?this.index[tone]:-1}
 note(n,hold,key=null,direct=-1){
  const part=n[4];
  const twilight=this.concert&&this.enabled&&part===4&&n[0]>=26*1920-8&&n[0]<30*1920-8;
  const id=twilight?this.index.vesper:this.concert&&this.enabled&&part===8?this.index.copper:
   direct>=0?direct:part===0&&this.tone>=0?this.tone:
   this.enabled&&part<6?this.routes[part]:-1;
  if(id<0||!silkBank[id])return false;
  const patch=silkBank[id];
  let gain=1;
  if(Number.isFinite(n[7]))gain=clip(n[7],0,2);
  else if(this.concert){
   gain=1.23*(part===1?.61:part===2?1.15:part===3?.84:part===4?.60:.72)
  }
  else if(this.solo)gain=silkTrim[patch.id]*clip(n[5]?.balance??1,.5,1.5);
  else gain=part===3&&patch.id==='copper'?.48:part===0?(leadTrim[patch.id]??laneTrim[patch.id]):laneTrim[patch.id];
  const pair=this.layers[patch.id]?silkPairs[patch.id]:null;
  if(pair)gain*=pair[3];
  this.spawn(n,hold,key,id,gain,0,false);
  if(pair){
   const shifted=n[2]+pair[1];
   const offset=shifted<28||shifted>108?0:pair[1];
   this.spawn(n,hold,key,this.index[pair[0]],gain*pair[2],offset,true,this.slots[id])
  }
  return true
 }
 spawn(n,hold,key,id,gain,offset,secondary,parent=null){
  const part=n[4],patch=silkBank[id],mono=patch.family==='Bass'||patch.id==='ember'||patch.mono===true;
  let from=0,youngest=Infinity,cheapest=Infinity,chosen=0,free=false;
  for(let i=0;i<this.voices.length;i++){
   const v=this.voices[i];
   // A release that ended inside the current span leaves only silence.
   if(!v.dead&&v.rel<=0){v.dead=true;this.count--}
   if(v.dead){if(!free){chosen=i;free=true}continue}
   if(v.part===part&&v.patch===patch&&v.secondary===secondary&&mono){
    // Do not slide into a detached note. A brief key gap is acceptable.
    if((!v.end||v.rel>.87)&&v.age>0&&v.age<youngest){
     // A second legato connection starts at the pitch actually reached.
     from=v.f*sampleRate;youngest=v.age
    }
    if(!v.end||v.rel>.45)v.off(.014)
   }
   if(!free){
    const cost=(v.end?0:2)+(v.secondary?0:.35)+v.energy+(v.age<.012*sampleRate?1:0);
    if(cost<cheapest){chosen=i;cheapest=cost}
   }
  }
  if(!free){
   // Take a fade slot that is already silent, or else the quietest one.
   const retiring=this.retiring;
   let i=0,quiet=Infinity;
   for(let j=0;j<retiring.length;j++){
    const r=retiring[j];
    if(r.dead){i=j;break}
    if(r.energy<quiet){quiet=r.energy;i=j}
   }
   if(retiring[i].dead)this.fading++;
   const temp=retiring[i];retiring[i]=this.voices[chosen];this.voices[chosen]=temp;
   retiring[i].off(.006);this.steals++
  }
  const v=this.voices[chosen];
  v.bpm=this.bpm;v.lite=this.lite||secondary;v.cabinet=this.cabinet;
  const form=patch.forms?this.forms[patch.id]|0:0;v.form=form>0&&form<patch.forms.length?form:0;
  v.begin(n,patch,this.slots[id],hold,++this.serial,from,key,offset,secondary);
  v.parent=parent;
  v.blend=parent?parent[7]*2:1;
  v.gain*=gain*(patch.forms?patch.forms[v.form][1]:1);v.pan=this.solo&&!Number.isFinite(n[7])?0:silkPan[patch.id];
  if(this.stage&&Number.isFinite(n[5]?.pan))v.pan=n[5].pan;
  if(free)this.count++;
  this.muster();
  this.stopAt=this.tick+sampleRate*7;
  return true
 }
 muster(){
  let n=0;const live=this.live;
  for(const v of this.voices)if(!v.dead)live[n++]=v;this.own=n;
  for(const v of this.retiring)if(!v.dead)live[n++]=v;this.lively=n
 }
 message(m){
  if(m.silk)this.configure(m.silk);
  if(m.tone)this.changeTone(m.tone);
  if(m.on){
   const {pitch,velocity,id,key}=m.on;
   if(Number.isInteger(pitch)&&pitch>=12&&pitch<=108&&Number.isFinite(velocity)&&Object.hasOwn(this.index,id))
    this.note([0,0,pitch,clip(velocity,1,127),0],Infinity,key,this.index[id])
  }
  if(m.off!=null||m.panic){
   for(const v of this.voices)if(!v.dead&&(m.panic||v.key===m.off))v.off(m.panic?.02:null)
  }
 }
 // Every 128 samples: flush subnormal filter state, which is slow on most
 // CPUs, and recover from a non-finite value before it latches in feedback.
 guard(){
  let bad=!Number.isFinite(this.left)||!Number.isFinite(this.right);
  for(let k=0;k<64;k++){
   const v=k<32?this.voices[k]:this.retiring[k-32];
   if(!v.dead&&!(Number.isFinite(v.left)&&Number.isFinite(v.right))){
    v.dead=true;bad=true;if(k<32)this.count--;else this.fading--
   }
  }
  if(bad){
   this.faults++;this.fx.reset();this.left=this.right=0;
   this.hpL=this.hpR=this.sideLow=this.sideLow2=0
  }
  this.muster();this.fx.flush();this.wet=tiny(this.wet);
  this.hpL=tiny(this.hpL);this.hpR=tiny(this.hpR);this.sideLow=tiny(this.sideLow);this.sideLow2=tiny(this.sideLow2)
 }
 // Where the controls stand at sample j of the block. A solo rack ignores them.
 cue(j,p,mix){
  for(let k=0,n=Math.min(mix.length,silkLanes);k<n;k++)this.gains[k][j]=mix[k]*(k===0?p[1]/75:k===2?p[2]/70:k===3?p[3]/80:1);
  this.morph[j]=p[0];this.air[j]=p[4];this.open[j]=p[5]/55
 }
 // One sample into left and right, for scores that drive the rack themselves.
 render(p,mix){if(!this.solo)this.cue(0,p,mix);this.run(0,1)}
 // Samples from to to of the block into outL and outR. Notes start between two runs.
 run(from,to){
  while(from<to){
   const now=this.tick;
   if(!this.stage&&this.count===0&&now>this.stopAt){
    // Asleep until something is sent to the hall.
    let j=this.fed?from:to;while(j<to&&!this.sentL[j]&&!this.sentR[j])j++;
    this.outL.fill(0,from,j);this.outR.fill(0,from,j);this.left=this.right=0;this.tick+=j-from;
    if(j===to)return;
    from=j;this.stopAt=this.tick;continue
   }
   if((now&127)===0)this.guard();
   let end=Math.min(to,from+128-(now&127));
   if(!this.stage&&this.count===0)end=Math.min(end,from+this.stopAt-now+1);
   // Organ keys turn one cabinet, so their spans have to begin in order of time.
   for(let k=0;k<this.lively;k++){const v=this.live[k];if(v.organ&&!v.dead)end=Math.min(end,from+SPAN-(v.age&(SPAN-1)))}
   this.stretch(from,end);this.tick+=end-from;from=end
  }
 }
 stretch(from,to){
  const {solo,live,own,desk,stage,fx,dry:[L,R],focus:[FL,FR],outL,outR,knobs}=this,[SL,SR,UL,UR,CL,CR,EL,ER,DL,DR]=fx.input,start=this.tick-from;
  L.fill(0,from,to);R.fill(0,from,to);for(const x of fx.input)x.fill(0,from,to);
  // The last sample at which anything still feeds the space.
  let last=-1;
  if(this.fed)for(let i=from;i<to;i++){SL[i]=this.sentL[i];SR[i]=this.sentR[i];if(SL[i]||SR[i])last=i}
  if(stage){FL.fill(0,from,to);FR.fill(0,from,to)}
  for(let k=0,n=this.lively;k<n;k++){
   const v=live[k];
   if(v.dead)continue;
   const G=this.gains[solo?0:v.part],s=desk&&desk[solo?v.patch.home:Math.min(5,v.part)],X=s?s.L:L,Y=s?s.R:R,A=v.L,B=v.R;
   const lead=stage&&(v.patch.home===0||v.patch.home===5||v.patch.family==='Acid');
   let j=from;
   while(j<to){
    const o=v.age&(SPAN-1),d=j-o,end=Math.min(to,d+SPAN);
    if(o===0){
     if(v.organ)this.cabinet.step(start+j,v.slot[1]);
     knobs[0]=this.morph[j];knobs[4]=this.air[j];
     v.fill(knobs,start+j,solo);
     if(v.dead){if(k<own)this.count--;else this.fading--;break}
    }
    const {fx:hall,echo,aura,wash,dub}=v;
    for(let i=j;i<end;i++){
     const g=G[i],a=A[i-d]*g,b=B[i-d]*g;
     X[i]+=a;Y[i]+=b;SL[i]+=a*hall;SR[i]+=b*hall;EL[i]+=a*echo;ER[i]+=b*echo
    }
    if(aura||wash)for(let i=j;i<end;i++){
     const g=G[i],a=A[i-d]*g,b=B[i-d]*g;UL[i]+=a*aura;UR[i]+=b*aura;CL[i]+=a*wash;CR[i]+=b*wash
    }
    if(dub)for(let i=j;i<end;i++){DL[i]+=A[i-d]*G[i]*dub;DR[i]+=B[i-d]*G[i]*dub}
    if(lead)for(let i=j;i<end;i++){FL[i]+=A[i-d]*G[i];FR[i]+=B[i-d]*G[i]}
    v.age+=end-j;j=end
   }
   if(k<own)last=Math.max(last,j-1)
  }
  if(last>=0)this.stopAt=Math.max(this.stopAt,start+last+sampleRate*7);
  // With the effect off and its return faded out, the space is skipped.
  const wide=this.effect||this.wet>0,aim=this.effect?1:0;let wet=this.wet;
  if(stage)for(let i=from,w=wet;i<to;i++){
   stage.next();stage.record(L[i],R[i],FL[i],FR[i],w);
   L[i]*=stage.duck;R[i]*=stage.duck;SL[i]+=stage.roomL;SR[i]+=stage.roomR;FL[i]=stage.left;FR[i]=stage.right;
   if(wide)w+=.002*(aim-w)
  }
  if(wide){
   const open=this.open;for(let i=from;i<to;i++){const g=open[i];EL[i]*=g;ER[i]*=g;DL[i]*=g;DR[i]*=g}
   fx.run(from,to)
  }
  const wl=fx.outL,wr=fx.outR,dc=this.dcCut,c=this.lowCut;let {hpL,hpR,sideLow,sideLow2,left,right}=this;
  for(let i=from;i<to;i++){
   let l=L[i],r=R[i];
   if(wide){wet+=.002*(aim-wet);l+=wl[i]*wet;r+=wr[i]*wet}
   if(stage){
    const fade=clip((this.duration-(start+i)/stage.beat)/2);
    stage.perspective(l+FL[i],r+FR[i],wet,stage.time-to+i+1);
    l=stage.veilL*stage.gain*fade;r=stage.veilR*stage.gain*fade
   }
   // Keep rumble and wandering pan out of the first two bass octaves.
   hpL+=dc*(l-hpL);hpR+=dc*(r-hpR);l-=hpL;r-=hpR;
   sideLow+=c*(.5*(l-r)-sideLow);sideLow2+=c*(.5*(l-r)-sideLow-sideLow2);
   outL[i]=left=l-sideLow-sideLow2;outR[i]=right=r+sideLow+sideLow2
  }
  this.wet=wet;this.hpL=hpL;this.hpR=hpR;this.sideLow=sideLow;this.sideLow2=sideLow2;this.left=left;this.right=right
 }
}
