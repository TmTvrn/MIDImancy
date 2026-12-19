// Per-lane balance calibrated with the V4 performance. Solo trims are
// measured on a shared phrase. Concert events can carry a separate trim.
const silkPan={spring:.18,sirocco:0,pewter:-.16,nacre:0,moire:.04,cedar:.27,orbit:-.2,mistral:-.045,lumen:.22,caldera:0,velour:-.22,ember:-.035,atlas:0,halo:0,opal:-.275,copper:.16,vesper:-.08,jet:0,mycelium:-.14,tachyon:.06,helix:.24,sitara:.26,terrarium:-.24};
const silkTrim={spring:.98,sirocco:.944,pewter:1,nacre:.708,moire:.977,cedar:1.303,orbit:.813,mistral:.758,lumen:.871,caldera:.501,velour:.891,ember:.952,atlas:.878,halo:1.07,opal:1.173,copper:.919,vesper:1.005,jet:1.0,mycelium:1.354,tachyon:.88,helix:1.113,sitara:1.51,terrarium:1.17};
const laneTrim={spring:.65,sirocco:.52,pewter:.51,nacre:0.457,moire:0.55,cedar:0.684,orbit:0.457,mistral:.803,lumen:0.589,caldera:0.437,velour:0.398,ember:1,atlas:.81,halo:.63,opal:.49,copper:.97,vesper:.64,jet:.93,mycelium:0.54,tachyon:.96,helix:0.58,sitara:0.64,terrarium:0.46};
// Keys and plucks need different gains when installed in the lead socket.
const leadTrim={opal:1.03,cedar:1.17};
// The seven workstation lanes and the keyboard use one shared voice pool.
// Retiring notes get a separate fade slot so that a hard steal does not click.
class SilkRack{
 constructor(options,bpm){
  this.duration=options.duration;this.bpm=bpm||105;this.stage=options.mirage?new Mirage(this.bpm):null;
  this.solo=!!options.silkSolo;this.concert=!!options.concert;this.enabled=!this.concert;
  this.fx=new SilkSpace(this.bpm);this.cabinet=new SilkCabinet();
  this.voices=Array.from({length:32},()=>new SilkVoice());
  this.retiring=Array.from({length:8},()=>new SilkVoice());
  this.routes=Array(6).fill(-1);
  this.slots=silkBank.map(v=>v.settings.map(x=>x*.01));
  this.index=Object.fromEntries(silkBank.map((v,i)=>[v.id,i]));
  this.models={};this.stringTouch={};this.pewterBody=null;
  this.layers={};this.effect=true;this.tone=-1;
  this.configure(options.silk??{});this.reset()
 }
 reset(){
  this.count=this.left=this.right=this.tick=this.serial=this.steals=this.lastLive=0;
  this.stopAt=0;this.hpL=this.hpR=this.sideLow=this.sideLow2=0;this.lowCut=1-Math.exp(-TAU*155/sampleRate);this.dcCut=1-Math.exp(-TAU*14/sampleRate);this.wet=this.effect?1:0;
  this.stage?.reset();this.fx.reset();this.cabinet.reset();
  for(const v of this.voices)v.dead=true;
  for(const v of this.retiring)v.dead=true
 }
 configure(c){
  if(typeof c.enabled==='boolean')this.enabled=c.enabled;
  if(c.models)this.models=c.models;
  if(c.stringTouch)this.stringTouch=c.stringTouch;
  if(c.pewterBody!==undefined)this.pewterBody=Object.hasOwn(pewterBodies,c.pewterBody)?pewterBodies[c.pewterBody]:null;
  if(c.layers)this.layers=c.layers;
  if(typeof c.effect==='boolean')this.effect=c.effect;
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
   const retiring=this.retiring;
   let i=0;for(let j=1;j<retiring.length;j++)
    if(retiring[j].dead||retiring[j].energy<retiring[i].energy)i=j;
   const temp=retiring[i];retiring[i]=this.voices[chosen];this.voices[chosen]=temp;
   retiring[i].off(.006);this.steals++
  }
  const v=this.voices[chosen];
  v.bpm=this.bpm;
  v.model=this.models[patch.id];
  v.begin(n,patch,this.slots[id],hold,++this.serial,from,key,offset,secondary,patch.id==='pewter'?this.pewterBody:null,this.stringTouch[patch.id]);
  // A new piano strike excites matching undamped strings. Transfer
  // velocity only, leaving displacement continuous. No extra voices.
  if(patch.id==='velour'&&v.model)for(const held of this.voices){
   if(held===v||held.dead||held.end||held.patch!==patch||!held.model||held.part!==part)continue;
   const gap=Math.abs(held.note-v.note);
   const coupling=gap===12?.15:gap===7||gap===19?.075:0;
   held.modes[0]=clip(held.modes[0]+coupling*v.velocity,-.32,.32)
  }
  v.cabinet=this.cabinet;v.parent=parent;
  v.blend=parent?parent[7]*2:1;
  v.gain*=gain;v.pan=this.solo&&!Number.isFinite(n[7])?0:silkPan[patch.id];
  if(this.stage&&Number.isFinite(n[5]?.pan))v.pan=n[5].pan;
  if(free)this.count++;
  this.stopAt=this.tick+sampleRate*5;
  return true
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
 render(p,mix){
  const now=this.tick++;
  if(!this.stage&&now>this.stopAt&&this.count===0){this.left=this.right=0;return}
  let l=0,r=0,sl=0,sr=0,el=0,er=0,dl=0,dr=0,focusL=0,focusR=0;
  const solo=this.solo,voices=this.voices;
  for(let k=0;k<40;k++){
   const v=k<32?voices[k]:this.retiring[k-32];
   if(v.dead)continue;
   if(v.patch.id==='orbit')this.cabinet.step(now,v.slot[1]);
   v.next(p,now,solo);
   if(v.dead&&k<32)this.count--;
   const lane=v.part;
   const f=solo?1:mix[lane]*(lane===0?p[1]/75:lane===2?p[2]/70:lane===3?p[3]/80:1);
   const a=v.left*f*(1-v.pan),b=v.right*f*(1+v.pan);
   l+=a;r+=b;sl+=a*v.fx;sr+=b*v.fx;el+=a*v.echo;er+=b*v.echo;
   if(this.stage&&(v.patch.home===0||v.patch.home===5||v.patch.family==='Acid')){
    focusL+=a;focusR+=b
   }
   if(v.dub){dl+=a*v.dub;dr+=b*v.dub}
  }
  if(this.count)this.stopAt=now+sampleRate*5;
  const send=solo?1:p[5]/55;
  const stage=this.stage;
  if(stage){
   stage.next();stage.record(l,r,focusL,focusR,this.wet);
   l*=stage.duck;r*=stage.duck;
   sl+=stage.roomL;sr+=stage.roomR
  }
  this.fx.next(sl,sr,el*send,er*send,dl*send,dr*send);
  this.wet+=.002*((this.effect?1:0)-this.wet);
  l+=this.fx.left*this.wet;r+=this.fx.right*this.wet;
  if(stage){
   const fade=clip((this.duration-now/stage.beat)/2);
   stage.perspective(l+stage.left,r+stage.right,this.wet);
   l=stage.veilL*stage.gain*fade;r=stage.veilR*stage.gain*fade
  }
  // Keep rumble and wandering pan out of the first two bass octaves.
  this.hpL+=this.dcCut*(l-this.hpL);this.hpR+=this.dcCut*(r-this.hpR);
  l-=this.hpL;r-=this.hpR;
  this.sideLow+=this.lowCut*(.5*(l-r)-this.sideLow);
  this.sideLow2+=this.lowCut*(.5*(l-r)-this.sideLow-this.sideLow2);
  this.left=l-this.sideLow-this.sideLow2;this.right=r+this.sideLow+this.sideLow2
 }
}
