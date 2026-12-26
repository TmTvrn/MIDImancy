// Phase is measured in turns. Smooth fractional reads keep the tables compact.
// Each single-precision table value sits beside its slope, so a read touches
// one cache line: point i at 2i, slope to the next point at 2i+1.
const TAU=2*Math.PI;
const sineTable=(()=>{
 const x=Float32Array.from({length:4097},(_,i)=>Math.sin(TAU*i/4096)),t=new Float64Array(8194);
 for(let i=0;i<4096;i++){t[2*i]=x[i];t[2*i+1]=x[i+1]-x[i]}
 t[8192]=x[4096];return t
})();
function sine(x){
 const t=(x-Math.floor(x))*4096,i=t|0;
 return sineTable[2*i]+(t-i)*sineTable[2*i+1]
}
// Sine and cosine of one phase from one table position, into o[k] and o[k+1].
// The sine equals sine(x). Harmonics follow without further reads:
// sin 2x = 2sc and sin 3x = s(3-4s²), within the table's own error.
function sincos(x,o,k){
 const t=(x-Math.floor(x))*4096,i=t|0,f=t-i,j=2*((i+1024)&4095);
 o[k]=sineTable[2*i]+f*sineTable[2*i+1];o[k+1]=sineTable[j]+f*sineTable[j+1]
}
function wrap(x){return x-Math.floor(x)}
// Filter state below -300 dB is cleared once per block (see SilkRack.guard).
function tiny(x){return x<1e-15&&x>-1e-15?0:x}
function clip(x,lo=0,hi=1){return Math.min(hi,Math.max(lo,x))}
function drive(x){
 // Smooth bounded saturation with a linear region around the origin.
 const a=x*x;
 return x*(27+a)/(27+9*a)
}
function ramp(p,w){
 let v=2*p-1;
 if(p<w){const d=p/w-1;v+=d*d}
 else if(p>1-w){const d=(p-1)/w+1;v-=d*d}
 return v
}
// State-variable resonators with constant peak gain and LP and BP outputs.
class Band {
 constructor(){this.x=this.y=this.a=this.b=this.c=this.k=this.lp=this.bp=0}
 tune(freq,q){
  const g=Math.tan(Math.PI*Math.min(.38,Math.max(.0005,freq/sampleRate)));
  this.k=1/q;this.a=1/(1+g*(g+this.k));this.b=g*this.a;this.c=g*this.b
 }
 sample(s){
  const h=s-this.y,m=this.x*this.a+h*this.b,l=this.y+this.x*this.b+h*this.c;
  this.x=2*m-this.x;this.y=2*l-this.y;
  this.lp=l;this.bp=m*this.k;
  return this.bp
 }
}
