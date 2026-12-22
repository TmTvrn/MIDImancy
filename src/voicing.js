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
// Fewer unison voices on slow devices. The layouts keep the same loudness.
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
// band-limited at nine harmonic limits and matched in power.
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
   for(let i=0;i<=WAVE;i++)out[m*(WAVE+1)+i]=x[i%WAVE]*norm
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
 const last=waves.count-1,m0=v.q[c+3]*last,dm=(v.k[c+3]*last-m0)*spanStep,z0=v.q[c+4],dz=(v.k[c+4]-z0)*spanStep;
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
   let e=m|0;if(e>=last)e=last-1;if(e<0)e=0;
   const h=m-e,o=e*(WAVE+1)+x,o2=o+WAVE+1;
   const y0=T[o]+f*(T[o+1]-T[o]),y1=T[o2]+f*(T[o2+1]-T[o2]);
   g+=dg;const y=g*(y0+h*(y1-y0));L[i]+=a*y;R[i]+=b*y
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
function cutoff(hz){const x=Math.tan(Math.PI*Math.min(.42,Math.max(.0004,hz/sampleRate)));return x/(1+x)}
// Four-pole ladder with a saturating input stage, in stereo. The loop is solved
// before each update, so it stays in tune at high cutoffs, and the saturation
// bounds self-oscillation. k[c] Hz, k[c+1] resonance 0-4, k[c+2] input drive.
// Uses eight states from s.
function moog(v,L,R,s,c){
 const z=v.st,k=v.k,q=v.q;
 const g0=cutoff(q[c]),dg=(cutoff(k[c])-g0)*spanStep,r0=q[c+1],dr=(k[c+1]-r0)*spanStep,d0=q[c+2],dd=(k[c+2]-d0)*spanStep;
 for(let ch=0;ch<2;ch++){
  const X=ch?R:L,o=s+4*ch;
  let z1=z[o],z2=z[o+1],z3=z[o+2],z4=z[o+3],g=g0,r=r0,dv=d0;
  for(let i=0;i<SPAN;i++){
   g+=dg;r+=dr;dv+=dd;
   const b=1-g,g2=g*g;
   let u=(dv*X[i]-r*b*(z4+g*(z3+g*(z2+g*z1))))/(1+r*g2*g2);
   u=u/Math.sqrt(1+u*u);
   let e=g*(u-z1);u=z1+e;z1=u+e;
   e=g*(u-z2);u=z2+e;z2=u+e;
   e=g*(u-z3);u=z3+e;z3=u+e;
   e=g*(u-z4);u=z4+e;z4=u+e;
   X[i]=u*(1+.5*r)
  }
  z[o]=z1;z[o+1]=z2;z[o+2]=z3;z[o+3]=z4
 }
}
// Two-pole state-variable filter in stereo. k[c] Hz, k[c+1] Q.
// mode 0 low-pass, 1 band-pass with unity peak, 2 high-pass. Uses four states.
function svf(v,L,R,s,c,mode){
 const z=v.st,tan=hz=>Math.tan(Math.PI*Math.min(.42,Math.max(.0004,hz/sampleRate)));
 const g0=tan(v.q[c]),dg=(tan(v.k[c])-g0)*spanStep,k0=1/v.q[c+1],dk=(1/v.k[c+1]-k0)*spanStep;
 for(let ch=0;ch<2;ch++){
  const X=ch?R:L,o=s+2*ch;let a=z[o],b=z[o+1],g=g0,k=k0;
  for(let i=0;i<SPAN;i++){
   g+=dg;k+=dk;
   const x=X[i],n=1/(1+g*(g+k)),hp=(x-(g+k)*a-b)*n,bp=g*hp+a,lp=g*bp+b;
   a=g*hp+bp;b=g*bp+lp;
   X[i]=mode===0?lp:mode===1?k*bp:hp
  }
  z[o]=a;z[o+1]=b
 }
}
// Mix one pair into another with a gliding level k[c].
function pour(v,A,B,L,R,c){
 let g=v.q[c];const dg=(v.k[c]-g)*spanStep;
 for(let i=0;i<SPAN;i++){g+=dg;L[i]+=g*A[i];R[i]+=g*B[i]}
}
// A tilted, biased saturation in place. The bias adds even harmonics; its
// constant part is removed. k[c] drive in, output compensated by its slope.
function warmth(v,L,R,c,bias){
 let d=v.q[c];const dd=(v.k[c]-d)*spanStep,off=soft(bias),slope=(1+bias*bias)**1.5;
 for(let i=0;i<SPAN;i++){
  d+=dd;const n=slope/(.35+.65*d);
  const a=d*L[i]+bias,b=d*R[i]+bias;
  L[i]=n*(a/Math.sqrt(1+a*a)-off);R[i]=n*(b/Math.sqrt(1+b*b)-off)
 }
}
