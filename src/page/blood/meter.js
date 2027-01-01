// Measures a finished render, or a mix while it plays. The module (blood/meter/) takes blocks
// of any length and holds the running state, so a long render needs no second copy in memory.
// Levels are null where there is only silence. Times are in seconds from the first sample.
class BloodMeter{
 constructor(module,rate,frames,quiet=-60){
  this.rate=rate;this.host=new BloodHost(module);
  this.h=this.host.api.meter_create(rate,frames,quiet);if(!this.h)throw Error('This sample rate or length cannot be measured.');
  this.at=this.host.reserve(32768);this.out=this.host.reserve(12288)
 }
 add(L,R=L){
  if(L.length!==R.length)throw Error('The two channels differ in length.');
  for(let i=0;i<L.length;i+=4096){
   const n=Math.min(4096,L.length-i);this.host.view(Float32Array,this.at,n).set(L.subarray(i,i+n));this.host.view(Float32Array,this.at+16384,n).set(R.subarray(i,i+n));
   const code=this.host.api.meter_add(this.h,this.at,n,this.at+16384,n);if(code)throw Error(code===-3?'The render is longer than the meter was made for.':'The meter refused this block.')
  }
 }
 // Loudness every 100 ms, each value over the seconds before it.
 curve(seconds){
  const n=this.read().hops,at=this.host.reserve(4*n+4);this.host.api.meter_curve(this.h,Math.round(seconds*10),at,n);
  const out=this.host.view(Float32Array,at,n).slice();this.host.release(at);return out
 }
 read(){
  this.host.api.meter_read(this.h,this.out,24);
  const [frames,lufs,momentary,shortTerm,maxMomentary,maxShortTerm,range,truePeak,samplePeak,rms,dcLeft,dcRight,correlation,clipped,broken,steps,maxStep,seamKnown,seamStep,seamSharp,seamBroken,first,after,hops]=this.host.view(Float64Array,this.out,24),level=x=>x<=-119.9?null:x;
  return {
   seconds:frames/this.rate,lufs:level(lufs),momentary:level(momentary),shortTerm:level(shortTerm),maxMomentary:level(maxMomentary),maxShortTerm:level(maxShortTerm),range,
   truePeak:level(truePeak),samplePeak:level(samplePeak),rms:level(rms),dc:[dcLeft,dcRight],correlation,clipped,broken,steps,maxStep,hops,
   // For a loop: the step from the last sample back to the first, and how many times sharper that corner is than the sound around it.
   seam:seamKnown?{step:seamStep,sharp:seamSharp,ok:!seamBroken&&seamSharp<=3}:null,
   silence:{before:first/this.rate,after:after/this.rate}
  }
 }
 // A step is a jump no instrument makes. A corner is a smaller break with smooth sound on both sides.
 clicks(){
  const n=Math.min(512,this.host.api.meter_clicks(this.h,this.out,1536)),v=this.host.view(Float64Array,this.out,n*3);
  return Array.from({length:n},(_,i)=>({at:v[3*i]/this.rate,size:v[3*i+1],kind:v[3*i+2]?'step':'corner'}))
 }
 // The waveform sheet as the bytes of a PNG file.
 sheet(title=''){
  const text=new TextEncoder().encode(title.slice(0,80)),at=this.host.reserve(text.length+1);this.host.view(Uint8Array,at,text.length).set(text);
  const n=this.host.api.meter_sheet(this.h,at,text.length);this.host.release(at);
  const to=this.host.reserve(n);this.host.api.meter_sheet_copy(this.h,to,n);const png=this.host.view(Uint8Array,to,n).slice();this.host.release(to);return png
 }
 free(){this.host.api.meter_destroy(this.h);this.h=0n}
}
function meterJob({module,L,R,rate,quiet,title},progress){
 const meter=new BloodMeter(module,rate,L.length,quiet);
 for(let i=0;i<L.length;i+=2*rate){meter.add(L.subarray(i,i+2*rate),R.subarray(i,i+2*rate));progress(Math.min(1,(i+2*rate)/L.length))}
 const sheet=title==null?null:meter.sheet(title);
 return {result:{...meter.read(),clicks:meter.clicks(),sheet},give:sheet?[sheet.buffer]:[]}
}
// Measures planar stereo off the page's thread. With a title it draws the sheet too.
async function measureRender({L,R=L,rate,quiet=-60,title},how){
 const {module}=await bloodModule('meter');return bloodJob([BloodHost,BloodMeter,meterJob],{module,L,R,rate,quiet,title},how)
}
