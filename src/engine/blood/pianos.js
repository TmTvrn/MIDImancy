// Modeled pianos on the arrangement's parts. One Blood module holds them all, with one
// instrument per part. During a block the score's notes and pedals collect here with
// their sample offsets. run() then renders the block. Keys still down are tracked here,
// so a loop, a retrigger or a full list can never leave one hanging.
//
// An event is three words: offset, then kind, two data bytes and flags, then a float.
const pianoEvents=256,pianoReserve=64,pianoBytes=12;
const pianoPedals=[64,66,67];
// Decibels that bring each piano level with the synths it replaces.
const pianoTrim=[1,-3,-3,-3,-6,-8];
class PianoPart{
 constructor(host,row){
  this.host=host;this.row=row;this.events=host.reserve(pianoEvents*pianoBytes);this.out=[host.reserve(512),host.reserve(512)];this.peak=host.reserve(4);
  const model=pianoBank.findIndex(p=>p.id===row.id);
  this.handle=host.api.bs_piano_create(model,Math.round(sampleRate),128,row.preset,row.room,row.mix??-1,1n);
  if(!this.handle||host.trap){this.dispose();throw Error('The piano could not start.')}
  this.trim=pianoTrim[model];this.ends=new Float64Array(128).fill(-1);this.keys=new Uint8Array(128);this.born=new Float64Array(128);this.clock=0;this.down=0;this.count=0;this.quiet=0;this.fresh=true;
  this.want=new Float32Array(3);this.sent=new Float32Array(3);
  this.look();this.turn(row,true)
 }
 // Views over the module's memory. It may grow when another piano is made.
 look(){
  const h=this.host;this.memory=h.memory;this.words=h.view(Uint32Array,this.events,pianoEvents*3);this.floats=h.view(Float32Array,this.events,pianoEvents*3);
  this.L=h.view(Float32Array,this.out[0],128);this.R=h.view(Float32Array,this.out[1],128);this.top=h.view(Float32Array,this.peak,1)
 }
 dispose(){
  if(this.handle)this.host.api.bs_piano_destroy(this.handle);this.handle=0n;
  for(const at of [this.events,...this.out,this.peak])this.host.release(at)
 }
 // Settings that move without making the instrument again.
 turn(row,all=false){
  const old=this.row;this.row=row;
  if(all||row.gain!==old.gain)this.add(0,4,0,0,0,row.gain+this.trim);
  if(all||row.touch!==old.touch)this.add(0,5,0,0,0,row.touch);
  if(!all&&row.mix!==old.mix&&row.mix!==null)this.add(0,8,0,0,0,row.mix);
  for(const k in row.knobs)if(all||row.knobs[k]!==old.knobs[k])this.add(0,3,+k,0,0,row.knobs[k])
 }
 // Keeps the list in order of time. At one moment releases go first, then pedals, then notes.
 // New notes leave room at the end of the list for what must not be lost.
 add(at,kind,a,b,flags,value){
  if(this.count>=(kind===1?pianoEvents-pianoReserve:pianoEvents))return false;
  const {words,floats}=this,rank=k=>k===0||k===7?0:k===1?2:1,own=rank(kind);let i=3*this.count++;
  for(;i>0;i-=3){
   const t=words[i-3];if(t<at||t===at&&rank(words[i-2]&255)<=own)break;
   words[i]=t;words[i+1]=words[i-2];floats[i+2]=floats[i-1]
  }
  words[i]=at;words[i+1]=kind|a<<8|b<<16|flags<<24;floats[i+2]=value;return true
 }
 on(key,velocity,at,end){
  if(key<21||key>108)return;
  end=Math.max(at+1,end);
  // The same key twice at one moment is one note, as long as the longer. A release there
  // would be sent before both.
  if(this.ends[key]>=0){if(this.born[key]===this.clock+at){this.ends[key]=Math.max(end,this.ends[key]);return}this.off(key,Math.min(at,this.ends[key]))}
  if(!this.add(at,1,key,0,1,clip(velocity/127,.01,1)))return;
  if(this.ends[key]<0)this.keys[this.down++]=key;
  this.ends[key]=end;this.born[key]=this.clock+at;this.fresh=true
 }
 off(key,at){
  if(!this.add(Math.min(127,Math.max(0,Math.floor(at))),0,key,64,0,0))return false;
  this.ends[key]=-1;const i=this.keys.indexOf(key);this.keys[i]=this.keys[--this.down];return true
 }
 silence(){
  // Notes and pedals still in the list go. Settings stay.
  const {words,floats}=this;let n=0;
  for(let i=0;i<this.count;i++){const a=3*i,b=3*n;if((words[a+1]&255)>2){words[b]=0;words[b+1]=words[a+1];floats[b+2]=floats[a+2];n++}}
  this.count=n;this.add(0,7,0,0,0,0);this.ends.fill(-1);this.down=0;this.want.fill(0);this.sent.fill(0);this.fresh=true
 }
 // Renders n frames. False when the part is silent and nothing is due.
 run(n){
  if(this.memory!==this.host.memory)this.look();
  this.clock+=n;
  for(let i=this.down-1;i>=0;i--){const key=this.keys[i],end=this.ends[key];if(end<n)this.off(key,end);else this.ends[key]=end-n}
  // A pedal the full list had no room for is sent with the next block.
  for(let k=0;k<3;k++)if(this.sent[k]!==this.want[k]&&this.add(n-1,2,pianoPedals[k],0,1,this.want[k])){this.sent[k]=this.want[k];this.fresh=true}
  if(!this.fresh&&!this.count){if(this.quiet>.5*sampleRate)return false}
  else this.quiet=0;
  const code=this.host.api.bs_piano_process(this.handle,this.events,this.count,this.out[0],n,this.out[1],n,this.peak);
  this.count=0;this.fresh=this.down>0;
  if(code)throw Error('The piano stopped (code '+code+(this.host.trap?', trap '+this.host.trap:'')+').');
  this.quiet=this.top[0]>1e-5?0:this.quiet+n;return true
 }
}
class Pianos{
 constructor(port){this.port=port;this.parts=Array(7).fill(null);this.curves=Array(7).fill(null);this.place=Array(7).fill(null);this.host=null;this.on=false;this.next=Infinity;this.bye=[new Float32Array(128),new Float32Array(128)];this.left=false;this.eased=false}
 // {module, bytes, routes:[piano|null × 7], pedals:[{64:[[tick,0..127]],66:…,67:…}|null × 7]}
 configure(o){
  try{
   if(!this.host&&(o.module||o.bytes))this.host=new BloodHost(o.module??new WebAssembly.Module(o.bytes));
   if(o.routes&&this.host)o.routes.forEach((row,k)=>{
    const p=this.parts[k];
    if(p&&row&&p.row.id===row.id&&p.row.preset===row.preset&&p.row.room===row.room&&(p.row.mix===null)===(row.mix===null)&&Object.keys(p.row.knobs).every(x=>x in row.knobs)){p.turn(row);return}
    if(p)this.part(p);this.parts[k]=null;if(row)this.parts[k]=new PianoPart(this.host,row);this.place[k]=null
   })
  }catch(e){this.fail(e)}
  if(o.pedals){this.curves=o.pedals;this.place.fill(null)}
  this.on=this.parts.some(Boolean);this.next=-Infinity
 }
 // A piano that goes plays one more block, falling to silence.
 part(p){
  if(p.run(128)){const [l,r]=this.bye;for(let j=0;j<128;j++){const g=1-(j+1)/128;l[j]+=p.L[j]*g;r[j]+=p.R[j]*g}this.left=true}
  p.dispose()
 }
 // The parts go back to their synths, and the page says why.
 fail(e){
  this.parts.fill(null);this.host=null;this.on=false;this.port.postMessage({blood:'piano',error:e.message})
 }
 reset(){for(const p of this.parts)p?.silence();this.place.fill(null);this.next=-Infinity}
 // Puts every pedal where its curve has it at this tick, and finds the tick of the next change.
 pedal(tick,at){
  let next=Infinity;
  for(let k=0;k<7;k++){
   const p=this.parts[k],c=this.curves[k];if(!p)continue;
   const place=this.place[k]??=[0,0,0];
   for(let j=0;j<3;j++){
    const list=c?.[pianoPedals[j]];let i=place[j];
    if(list){while(i<list.length&&list[i][0]<=tick)i++;place[j]=i;if(i<list.length)next=Math.min(next,list[i][0])}
    const v=this.soften(j,i?list[i-1][1]/127:0);
    if(v!==p.want[j]){p.want[j]=v;if(p.add(at,2,pianoPedals[j],0,1,v)){p.sent[j]=v;p.fresh=true}}
   }
  }
  this.next=next
 }
 // A computer that cannot keep up gets a shallower sustain pedal, which lets old strings
 // stop sooner. The page hears about it and can freeze the part.
 soften(j,v){return this.eased&&!j?Math.min(v,.45):v}
 ease(load){
  if(this.eased?load<.45:load>.8){this.eased=!this.eased;this.jump()}
 }
 foot(part,pedal,value){const p=this.parts[part],j=pianoPedals.indexOf(pedal);if(p&&j>=0)p.want[j]=clip(value)}
 // The score went back to its start or to another place.
 jump(){this.place.fill(null);this.next=-Infinity}
 // True when a piano has the part. Keys it does not have stay silent, as on the real one.
 note(n,frames,at){
  const p=this.parts[n[4]];if(!p)return false;
  p.on(n[2],n[3],at,at+frames);return true
 }
 run(k,n){
  const p=this.parts[k];if(!p)return null;
  try{return p.run(n)?p:null}catch(e){this.fail(e);return null}
 }
}
