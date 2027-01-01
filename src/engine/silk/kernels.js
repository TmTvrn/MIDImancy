// The Blood versions of the loops that run a whole block at a time (blood/dsp): the hall
// of Silk, and in Boost the filter cascades and the saturation. An engine that
// is given the compiled module keeps the lines and states of these in the module's memory.
// Without it the JavaScript in space.js and strip-parts.js does the same work.
//
// Once any buffer in a thread is detached, browsers built on V8 check for it at every read
// and write of every array, which costs the whole JavaScript engine a sixth of its speed.
// A module that grows its memory detaches the old view of it, so this one never grows: it
// is linked with a large stack, needs only the top of it, and the rest is used here.
class Kernels{
 // module is compiled, or its bytes where a browser will not pass a compiled one on.
 constructor(module,bpm){
  const host=this.host=new BloodHost(module instanceof WebAssembly.Module?module:new WebAssembly.Module(module));
  // The stack lies under the module's own data and grows down. Each engine has its own module.
  this.a=1024;this.nums=24576;this.b=this.a+8*this.nums;this.singles=(host.trapAt-131072-this.b)>>2;this.used64=this.used32=0;
  // The hall takes 64 samples at a stretch, so its shortest delay must be longer, and its
  // lines must fit. Audio at 16 kHz, as some headsets ask for, stays with the JavaScript.
  if(!(sampleRate*Math.min(.00313,30/bpm)>65&&sampleRate*(180/bpm+1.2)<this.singles))throw Error('This rate or tempo does not suit the sound module.');
  this.f64(16)[0]=sampleRate;this.f64(8194).set(sineTable);
  for(const k of ['space','space_flush','filters','heat'])this[k]=host.api['mm_'+k]
 }
 // Lines of a block lie 136 apart, as LINE in strip.blood says.
 f64(n){const at=this.used64;this.used64+=n===128?136:n;if(this.used64>this.nums)throw Error('The sound module has no room left.');return this.host.view(Float64Array,this.a+8*at,n)}
 f32(n){const at=this.used32;this.used32+=n;if(this.used32>this.singles)throw Error('The sound module has no room left.');return this.host.view(Float32Array,this.b+4*at,n)}
 // Where one of its arrays starts, counted in numbers.
 spot(x){return x instanceof Float32Array?(x.byteOffset-this.b)>>>2:(x.byteOffset-this.a)>>>3}
}
// The kernels for an engine that was given the module, or null when it has to do without.
function findKernels(options,bpm){
 if(!options.blood?.dsp)return null;
 try{return new Kernels(options.blood.dsp,bpm)}catch{return null}
}
// SilkSpace, run by the module.
class KernelSpace{
 constructor(k,bpm,lite){
  this.k=k;this.lite=lite;const js=new SilkSpace(bpm,lite),s=this.s=k.f64(176);this.at=k.spot(s);
  this.input=Array.from({length:10},()=>k.f64(128));this.outL=k.f64(128);this.outR=k.f64(128);this.bus=k.spot(this.input[0]);this.out=k.spot(this.outL);
  const lines=[...js.ap,...js.room,js.echoL,js.echoR,js.dubL,js.dubR,js.preL,js.preR,js.choL,js.choR];
  // The shimmer lines carry four spare samples that only the JavaScript needs.
  lines.splice(22,0,js.up[0].subarray(0,js.span),js.up[1].subarray(0,js.span));
  this.lines=lines.map((d,i)=>{const x=k.f32(d.length);s[96+3*i]=k.spot(x);s[97+3*i]=d.length;return x});
  this.fixed=[lite?1:0,js.tape,js.sheen,js.roll,js.air,js.loopCut];this.decay=js.decay;this.gain=js.apGain
 }
 reset(){
  const s=this.s;s.fill(0,0,96);s.set(this.fixed,23);s.set(this.decay,56);s.set(this.gain,72);
  for(let i=0;i<26;i++)s[98+3*i]=0;
  for(const d of this.lines)d.fill(0);for(const d of this.input)d.fill(0)
 }
 flush(){const k=this.k;k.space_flush(k.a,k.nums,this.at)}
 run(from,to){const k=this.k;k.space(k.a,k.nums,k.b,k.singles,this.at,this.bus,this.out,from,to)}
}
