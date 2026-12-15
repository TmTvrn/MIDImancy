// Two fractional taps per side, moving at incommensurate rates. Fed only from
// the space send, leaving the dry mid component in place for mono playback.
class SilkEnsemble{
 constructor(){
  this.n=Math.ceil(.049*sampleRate);
  this.delay=new Float32Array(this.n);this.reset()
 }
 reset(){
  this.index=this.l=this.r=this.low=this.input=0;this.delay.fill(0)
 }
 read(t){
  let pos=this.index-t*sampleRate;
  if(pos<0)pos+=this.n;
  const k=pos|0;
  return this.delay[k]+(pos-k)*(this.delay[k+1===this.n?0:k+1]-this.delay[k])
 }
 // Input arrives in a field and time as a sample count, keeping numbers unboxed.
 next(i){
  const t=i/sampleRate;
  this.low+=.47*(this.input-this.low);this.delay[this.index]=this.low;
  const a=sine(t*.247),b=sine(t*.337+.23);
  this.l=this.read(.0137+.00198*a)+.61*this.read(.0244-.0023*b);
  this.r=this.read(.0169-.00193*a)+.61*this.read(.0225+.00238*b);
  if(++this.index===this.n)this.index=0
 }
}
