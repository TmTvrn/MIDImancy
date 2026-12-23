// The V4 instruments: four lead tones, five backing tones and the plain drum kit.
// Drums belong to every song, so ClassicKit also plays under the concert voices.
const classicPrism=[0,-.003,.00335,-.0074,.00795,-.0121,.0132];
const classicPan=[.06,-.34,0,.42,-.12,-.45,0],classicRelease=[.085,.13,.04,.28,.21,.035,.04];
class ClassicKit{
 constructor(noise){this.noise=noise}
 frames(v){return sampleRate*(v.pitch===49?1.25:v.pitch===42?.14:.44)}
 play(v){
  const t=v.age/sampleRate,n=v.pitch,noise=this.noise(),high=noise-v.noise;
  v.noise=noise;
  let drum;
  if(n===36)drum=.415*Math.sin(6.283185*(52*t+2.45*(1-Math.exp(-65*t))))*Math.exp(-11*t);
  else if(n===38)drum=(.22*Math.sin(6.283185*183*t)+.34*noise)*Math.exp(-19*t);
  else if(n===42||n===46||n===49)drum=.149*high*Math.exp(-(n===42?46:n===46?13:5)*t);
  else drum=.29*Math.sin(6.283185*(115*2**((n-45)/12)*t+.48*(1-Math.exp(-48*t))))*Math.exp(-13*t);
  return drum
 }
}
class ClassicVoices{
 constructor(){
  // A soft and a hollow wave at four harmonic limits, crossfaded by Morph.
  this.tables=[8,16,32,64].map(max=>{
   const pair=[new Float32Array(2049),new Float32Array(2049)];
   for(let i=0;i<=2048;i++){
    const a=i*Math.PI/1024;
    pair[0][i]=.76*Math.sin(a)+.15*Math.sin(2*a)+.09*Math.sin(5*a);
    for(let h=1;h<=max;h+=2)pair[1][i]+=1.02*Math.sin(h*a)/h*(1-h/(max+1))
   }
   return pair
  })
 }
 pan(v){return classicPan[v.part]}
 release(v){return classicRelease[v.part]}
 begin(v,n,tone){
  v.tone=tone;v.hp=0;for(let i=0;i<7;i++)v.saws[i]=(i*.382+n[0]*.00317)%1;
  v.band=v.inc*64<.46?3:v.inc*32<.46?2:v.inc*16<.46?1:0
 }
 // One sample of a voice into out, left and right. p holds the six controls.
 play(v,out,p,mix){
  if(v.part===0&&v.tone==='prism'){this.prism(v,out,p,mix);return}
  const phase=v.phase*2048,i=phase|0,f=phase-i,T=this.tables[v.band],A=T[0],B=T[1];
  let x=A[i]+(A[i+1]-A[i])*f,y=B[i]+(B[i+1]-B[i])*f;
  let t=v.age/sampleRate,m=p[0]*.01,g=.15;
  switch(v.part){
   case 0:{
    g=.255*p[1]*.012;
    if(v.tone==='bell'){
     // A short bright attack decays into a softer, slightly inharmonic partial.
     const a=t*v.inc*sampleRate*6.283185307;
     const depth=(.75+m*2.1)*(.6+.48*v.gain)*Math.exp(-8*t)*Math.min(1,.037/v.inc);
     x=Math.sin(a+depth*Math.sin(a*2.01))+.21*Math.sin(a*3.005)*Math.exp(-4*t);
     m=0;g*=.96*Math.exp(-1.9*t)
    }else if(v.tone==='pulse'){
     // Difference of two band-limited saws with a moving duty cycle.
     const width=.17+.31*m+.014*Math.sin(32*t),inc=v.inc,u=v.phase,w=(u+width)%1;
     x=2*(u-w);
     if(u<inc)x+=(1-u/inc)**2;else if(u>1-inc)x-=(1+(u-1)/inc)**2;
     if(w<inc)x-=(1-w/inc)**2;else if(w>1-inc)x+=(1+(w-1)/inc)**2;
     x+=.21*Math.sin(t*inc*sampleRate*Math.PI);g*=.57;m=0
    }else if(v.tone==='glass'){
     // A velocity-sensitive glint sweeps back to the dial's steady shape.
     m+=(1-m)*Math.min(.64,.42*v.gain)*Math.exp(-10*t);
     g*=.82
    }
    break
   }
   case 1:g=.126*Math.exp(-2*t);m*=.32;break;
   case 2:g=.265*p[2]*.012;m*=.19;break;
   case 3:g=.23*p[3]*.013*Math.exp(-3.9*t);m*=.29;break;
   case 4:g=.085;m*=.47;break;
   case 5:g=.23*Math.exp(-12*t);m=.88;break;
  }
  const z=mix[v.part]*(x+(y-x)*m)*g*v.gain*Math.min(1,t*(v.part===4?6:140),v.left/v.release);
  out[0]=z*(1-v.pan);out[1]=z*(1+v.pan);
  v.phase+=v.inc;if(v.phase>=1)v.phase--
 }
 // Seven detuned saws, high-passed at the note.
 prism(v,out,p,mix){
  let mono=0,side=0;const detune=.14+.97*(p[0]/100)**2;
  for(let j=0;j<7;j++){
   let f=v.saws[j],inc=v.inc*(1+classicPrism[j]*detune),x=2*f-1;
   if(f<inc)x+=(1-f/inc)**2;else if(f>1-inc)x-=(1+(f-1)/inc)**2;
   const z=x*(j?.56:1);mono+=z;side+=z*(j%2?-.11:.11)*j;
   f+=inc;v.saws[j]=f>=1?f-1:f
  }
  v.hp+=Math.min(.85,5*v.inc)*(mono-v.hp);
  const gain=mix[0]*.00186*p[1]*v.gain*Math.min(1,v.age/sampleRate*155,v.left/v.release);
  out[0]=gain*(mono-v.hp+side);out[1]=gain*(mono-v.hp-side)
 }
}
