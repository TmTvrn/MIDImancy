// Building blocks for the Silk patches. A voice renders SPAN samples at a time
// into stereo buffers, so oscillators and filters run as tight local loops.
//
// Conventions. v.ph holds oscillator phases in turns, v.st filter and delay
// state, and v.k the control values a patch sets once per span; v.q holds the
// same values from the previous span. Helpers take an index c into v.k and
// glide from q to k across the span, so nothing zippers. They add to or filter
// L and R in place and never allocate.
const SPAN=16,spanStep=1/SPAN;
const centRatio=Math.log(2)/1200;
// Scratch pairs for patches that mix several sources before a filter.
const busA=new Float64Array(SPAN),busB=new Float64Array(SPAN),busC=new Float64Array(SPAN),busD=new Float64Array(SPAN);
// Bounded, smooth, unity slope at the origin. Even harmonics come from a bias.
function soft(x){return x/Math.sqrt(1+x*x)}
// Unison layouts for one to nine oscillators: detune position, pan and level.
// The spacing is uneven, so the beating never lines up into a pulse, and
// neighbours sit on opposite sides, so the stack stays centred in pitch and pan.
const swarmShape=Array.from({length:10},(_,n)=>{
 const s=new Float64Array(3*n),mid=(n-1)/2;let power=0;
 for(let j=0;j<n;j++){
  const x=n===1?0:(j-mid)/mid;
  s[3*j]=Math.sign(x)*(.62*Math.abs(x)+.38*Math.abs(x)**2.2)*(1+.037*Math.sin(5.1*j+1));
  // Mirrored: the pair at +d and -d cents always sits on opposite sides.
  s[3*j+1]=x===0?0:Math.sign(x)*(Math.ceil(Math.abs(j-mid))%2?1:-1)*(.84+.16*Math.abs(x));
  s[3*j+2]=j===mid?.95:1-.15*Math.abs(x);
  power+=s[3*j+2]**2
 }
 for(let j=0;j<n;j++)s[3*j+2]/=Math.sqrt(power);
 return s
});
// Bend a control so that the setting from acts as to. Zero and one stay put.
function bow(x,from,to){return x+(to-from)*x*(1-x)/(from*(1-from))}
// Fewer unison voices on slow devices and in layer partners, which play behind
// another instrument. The layouts keep the same loudness.
function crowd(v,n){return v.lite?(n>5?4:n>2?3:n):n}
// Unison saws. k[c] detune in cents at the outer pair, k[c+1] width 0-1, k[c+2] level.
// p0 is the first of n phases. ratio transposes the stack.
function swarm(v,L,R,n,p0,c,ratio){
 const S=swarmShape[n],ph=v.ph,cents=v.k[c]*centRatio,width=v.k[c+1];
 const g0=v.q[c+2],dg=(v.k[c+2]-g0)*spanStep;
 for(let j=0;j<n;j++){
  const r=ratio*(1+cents*S[3*j]),pan=width*S[3*j+1];
  const a=S[3*j+2]*Math.sqrt(1-pan),b=S[3*j+2]*Math.sqrt(1+pan),d=v.dw*r;
  let p=ph[p0+j],w=v.w0*r,g=g0;
  if(w>.45)continue;
  for(let i=0;i<SPAN;i++){
   w+=d;p+=w;if(p>=1)p-=1;
   let y=2*p-1;
   if(p<w){const t=p/w-1;y+=t*t}else if(p>1-w){const t=(p-1)/w+1;y-=t*t}
   g+=dg;y*=g;L[i]+=a*y;R[i]+=b*y
  }
  ph[p0+j]=p
 }
}
// Unison pulses. As swarm, with k[c+3] the duty cycle of each pulse.
function swarmPulse(v,L,R,n,p0,c,ratio){
 const S=swarmShape[n],ph=v.ph,cents=v.k[c]*centRatio,width=v.k[c+1];
 const g0=v.q[c+2],dg=(v.k[c+2]-g0)*spanStep,q0=v.q[c+3],dq=(v.k[c+3]-q0)*spanStep;
 for(let j=0;j<n;j++){
  const r=ratio*(1+cents*S[3*j]),pan=width*S[3*j+1];
  const a=S[3*j+2]*Math.sqrt(1-pan),b=S[3*j+2]*Math.sqrt(1+pan),d=v.dw*r;
  let p=ph[p0+j],w=v.w0*r,g=g0,pw=q0;
  if(w>.45)continue;
  for(let i=0;i<SPAN;i++){
   w+=d;pw+=dq;p+=w;if(p>=1)p-=1;
   let u=p+pw;if(u>=1)u-=1;
   let y=2*(p-u)+2*pw-1;
   if(p<w){const t=p/w-1;y+=t*t}else if(p>1-w){const t=(p-1)/w+1;y-=t*t}
   if(u<w){const t=u/w-1;y-=t*t}else if(u>1-w){const t=(u-1)/w+1;y+=t*t}
   g+=dg;y*=g;L[i]+=a*y;R[i]+=b*y
  }
  ph[p0+j]=p
 }
}
// Morphing wavetables. Each frame is a function of the harmonic number that
// returns an amplitude, or [amplitude, phase in turns]. Every frame is stored
// band-limited at nine harmonic limits and matched in power. The frames are
// interleaved, so the four values one read needs sit close together in memory.
const WAVE=1024;
function makeWaves(frames){
 const count=frames.length,limits=[1,2,4,8,16,32,64,128,256];
 const data=limits.map(limit=>{
  const out=new Float32Array(count*(WAVE+1));
  frames.forEach((f,m)=>{
   const x=new Float64Array(WAVE);let full=0;
   for(let h=1;h<=256;h++){
    const e=f(h),a=e.length?e[0]:e,p=e.length?e[1]:0;full+=a*a;
    if(h>limit||!a)continue;
    let s=Math.sin(TAU*p),c=Math.cos(TAU*p);const ds=Math.sin(TAU*h/WAVE),dc=Math.cos(TAU*h/WAVE);
    for(let i=0;i<WAVE;i++){x[i]+=a*s;const t=s*dc+c*ds;c=c*dc-s*ds;s=t}
   }
   const norm=1/Math.sqrt(full*.5);
   for(let i=0;i<=WAVE;i++)out[i*count+m]=x[i%WAVE]*norm
  });
  return out
 });
 return {count,data}
}
// Unison wavetable reader. As swarm, with k[c+3] the position 0-1 through the
// frames. Phase warp k[c+4] (0 = none, up to .9) bends each cycle toward its start.
function swarmWave(v,L,R,n,p0,c,waves,ratio){
 const S=swarmShape[n],ph=v.ph,cents=v.k[c]*centRatio,width=v.k[c+1];
 const g0=v.q[c+2],dg=(v.k[c+2]-g0)*spanStep;
 const count=waves.count,last=count-1,m0=v.q[c+3]*last,dm=(v.k[c+3]*last-m0)*spanStep,z0=v.q[c+4],dz=(v.k[c+4]-z0)*spanStep;
 for(let j=0;j<n;j++){
  const r=ratio*(1+cents*S[3*j]),pan=width*S[3*j+1];
  const a=S[3*j+2]*Math.sqrt(1-pan),b=S[3*j+2]*Math.sqrt(1+pan),d=v.dw*r;
  let p=ph[p0+j],w=v.w0*r,g=g0,m=m0,z=z0;
  if(w>.45)continue;
  // Warping speeds up part of the cycle, so it needs a lower harmonic limit.
  const level=Math.max(0,Math.min(8,Math.floor(Math.log2(.46/(w*(1+1.6*z0))))));
  const T=waves.data[level];
  for(let i=0;i<SPAN;i++){
   w+=d;p+=w;if(p>=1)p-=1;m+=dm;z+=dz;
   const u=(p+z*p*(1-p))*WAVE,x=u|0,f=u-x;
   let e=m|0;if(e>=last)e=last-1;
   const h=m-e,o=x*count+e,o2=o+count,t=T[o],t2=T[o2];
   const y0=t+h*(T[o+1]-t),y1=t2+h*(T[o2+1]-t2);
   g+=dg;const y=g*(y0+f*(y1-y0));L[i]+=a*y;R[i]+=b*y
  }
  ph[p0+j]=p
 }
}
// One sine partial. k[c] level, k[c+1] pan -1 to 1.
function tone(v,L,R,p0,c,ratio){
 let p=v.ph[p0],w=v.w0*ratio;const d=v.dw*ratio;
 if(w>.47){v.ph[p0]=wrap(p+w*SPAN);return}
 const g0=v.q[c],dg=(v.k[c]-g0)*spanStep,a=1-v.k[c+1],b=1+v.k[c+1];let g=g0;
 for(let i=0;i<SPAN;i++){
  w+=d;p+=w;if(p>=1)p-=1;g+=dg;
  const t=p*4096,j=t|0,y=g*(sineTable[2*j]+(t-j)*sineTable[2*j+1]);
  L[i]+=a*y;R[i]+=b*y
 }
 v.ph[p0]=p
}
// White noise, a new independent stream for every call. Adds level k[c] into X.
function hissInto(v,X,c){
 let s=v.rng[0]|0,g=v.q[c];const dg=(v.k[c]-g)*spanStep;
 for(let i=0;i<SPAN;i++){s=Math.imul(1664525,s)+1013904223|0;g+=dg;X[i]+=g*s*4.656612873e-10}
 v.rng[0]=s
}
// Filter coefficient for a frequency: tan(pi f), by a ratio within 0.03 percent.
function slope(hz){const x=Math.PI*Math.min(.42,Math.max(.0004,hz/sampleRate)),y=x*x;return x*(105-10*y)/(105-y*(45-y))}
function cutoff(hz){const x=slope(hz);return x/(1+x)}
// Four-pole ladder with a saturating input stage, in stereo. The loop is solved
// before each update, so it stays in tune at high cutoffs, and the saturation
// bounds self-oscillation. k[c] Hz, k[c+1] resonance 0-4, k[c+2] input drive.
// Uses eight states from s. All filters here run both sides in one pass, which
// shares the coefficients and lets the processor overlap the two recursions.
function moog(v,L,R,s,c){
 const z=v.st,k=v.k,q=v.q;
 let g=cutoff(q[c]),r=q[c+1],d=q[c+2];
 const dg=(cutoff(k[c])-g)*spanStep,dr=(k[c+1]-r)*spanStep,dd=(k[c+2]-d)*spanStep;
 let a1=z[s],a2=z[s+1],a3=z[s+2],a4=z[s+3],b1=z[s+4],b2=z[s+5],b3=z[s+6],b4=z[s+7];
 for(let i=0;i<SPAN;i++){
  g+=dg;r+=dr;d+=dd;
  const rb=r*(1-g),g2=g*g,n=1/(1+r*g2*g2),m=1+.5*r;
  let u=(d*L[i]-rb*(a4+g*(a3+g*(a2+g*a1))))*n,w=(d*R[i]-rb*(b4+g*(b3+g*(b2+g*b1))))*n;
  u/=Math.sqrt(1+u*u);w/=Math.sqrt(1+w*w);
  let e=g*(u-a1),f=g*(w-b1);u=a1+e;w=b1+f;a1=u+e;b1=w+f;
  e=g*(u-a2);f=g*(w-b2);u=a2+e;w=b2+f;a2=u+e;b2=w+f;
  e=g*(u-a3);f=g*(w-b3);u=a3+e;w=b3+f;a3=u+e;b3=w+f;
  e=g*(u-a4);f=g*(w-b4);u=a4+e;w=b4+f;a4=u+e;b4=w+f;
  L[i]=u*m;R[i]=w*m
 }
 z[s]=a1;z[s+1]=a2;z[s+2]=a3;z[s+3]=a4;z[s+4]=b1;z[s+5]=b2;z[s+6]=b3;z[s+7]=b4
}
// Two-pole state-variable filter in stereo. k[c] Hz, k[c+1] Q.
// mode 0 low-pass, 1 band-pass with unity peak, 2 high-pass. Uses four states.
function svf(v,L,R,s,c,mode){
 const z=v.st;let g=slope(v.q[c]),k=1/v.q[c+1];
 const dg=(slope(v.k[c])-g)*spanStep,dk=(1/v.k[c+1]-k)*spanStep;
 let a=z[s],b=z[s+1],e=z[s+2],f=z[s+3];
 for(let i=0;i<SPAN;i++){
  g+=dg;k+=dk;
  const t=g+k,n=1/(1+g*t),h=(L[i]-t*a-b)*n,H=(R[i]-t*e-f)*n;
  const p=g*h+a,P=g*H+e,l=g*p+b,M=g*P+f;
  a=g*h+p;e=g*H+P;b=g*p+l;f=g*P+M;
  if(mode===1){L[i]=k*p;R[i]=k*P}else if(mode===0){L[i]=l;R[i]=M}else{L[i]=h;R[i]=H}
 }
 z[s]=a;z[s+1]=b;z[s+2]=e;z[s+3]=f
}
// Mix one pair into another with a gliding level k[c].
function pour(v,A,B,L,R,c){
 let g=v.q[c];const dg=(v.k[c]-g)*spanStep;
 for(let i=0;i<SPAN;i++){g+=dg;L[i]+=g*A[i];R[i]+=g*B[i]}
}
// A tilted, biased saturation in place. The bias adds even harmonics; its
// constant part is removed. k[c] drive in, output compensated by its slope.
function warmth(v,L,R,c,bias){
 let d=v.q[c];const dd=(v.k[c]-d)*spanStep,off=soft(bias),norm=(1+bias*bias)**1.5;
 for(let i=0;i<SPAN;i++){
  d+=dd;const n=norm/(.35+.65*d);
  const a=d*L[i]+bias,b=d*R[i]+bias;
  L[i]=n*(a/Math.sqrt(1+a*a)-off);R[i]=n*(b/Math.sqrt(1+b*b)-off)
 }
}
