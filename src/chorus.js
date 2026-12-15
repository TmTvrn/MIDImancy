// Two fractional taps per side, moving at incommensurate rates. Fed only from
// the space send, leaving the dry mid component in place for mono playback.
class SilkEnsemble{
 constructor(){
  this.n=Math.ceil(.049*sampleRate);
  this.delay=new Float32Array(this.n);this.taps=new Float64Array(4);this.reset()
 }
 reset(){
  this.index=this.l=this.r=this.low=this.input=0;this.delay.fill(0)
 }
 // Input arrives in a field and time as a sample count, and the four taps
 // are read in one loop, so no number crosses a call boxed.
 next(i){
  const t=i/sampleRate,d=this.delay,n=this.n,taps=this.taps;
  this.low+=.47*(this.input-this.low);d[this.index]=this.low;
  const a=sine(t*.247),b=sine(t*.337+.23);
  taps[0]=.0137+.00198*a;taps[1]=.0244-.0023*b;taps[2]=.0169-.00193*a;taps[3]=.0225+.00238*b;
  for(let k=0;k<4;k++){
   let pos=this.index-taps[k]*sampleRate;
   if(pos<0)pos+=n;
   const j=pos|0;
   taps[k]=d[j]+(pos-j)*(d[j+1===n?0:j+1]-d[j])
  }
  this.l=taps[0]+.61*taps[1];this.r=taps[2]+.61*taps[3];
  if(++this.index===n)this.index=0
 }
}
