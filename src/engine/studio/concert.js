// The voices of Flight, the title theme, and the hall they play in.
const concertPan=[-.065,-.29,0,.36,.08,.31,0,0,.17],concertRelease=[.114,.24,.064,.45,.75,.12,.04,.24,.145];
class ConcertVoices{
 constructor(noise){this.noise=noise}
 // Part 7 is wildlife. Odd and even calls sit on opposite sides.
 pan(v){return v.part===7?(v.pitch%2?.52:-.49):concertPan[v.part]}
 release(v){return concertRelease[v.part]}
 begin(v,n){v.expr=n[5]}
 play(v,out,p,mix){
  const t=v.age/sampleRate,a=v.phase*6.2831853,s=Math.sin,exp=Math.exp;
  const fade=Math.min(1,v.left/v.release),vel=v.gain;
  let x=0,side=0,attack=.004,bend=0;
  switch(v.part){
   case 8:{ // Soft solo horn, opening into a buzz on the accented notes
    const lift=1-exp(-23*t),brass=.24+vel*.77*lift*(.73+.27*exp(-5*t));
    bend=-.024*exp(-36*t)+.0032*v.expr*s(29*t)*Math.min(t*2,1);
    x=.158*(s(a)+brass*(.68*s(2*a)+.46*s(3*a)+.28*s(4*a)+.15*s(5*a)+.07*s(6*a)))*(1+.045*s(26*t));
    attack=.046;break
   }
   case 0:{ // Breath, onset scoop and delayed vibrato
    v.noise+=.32*(this.noise()-v.noise);
    const air=v.noise*(.05+.42*exp(-22*t));
    bend=-.037*exp(-44*t)+.0046*v.expr*s(32*t)*Math.min(1,t*3);
    x=.189*(s(a+air)+(.23+.15*vel)*s(2*a)+.135*s(3*a)+.055*s(4*a)+air)*(1+.045*s(32*t));
    attack=.033;break
   }
   case 1:{ // FM tine and slowly beating pickup
    const mod=(.16+vel*2.7*exp(-6*t))*s(2*a);
    x=.127*(s(a+mod)+.32*s(a*1.003+mod)+.12*exp(-9*t)*s(7.006*a))*exp(-1.23*t);
    side=x*.12*s(4*t+v.pitch);break
   }
   case 2:{
    bend=-.114*v.expr*exp(-32*t)+.002*s(29*t);
    x=.307*(s(a+.63*exp(-9*t)*s(a))+.31*s(2*a)+.2*s(3*a)*exp(-3*t)+.13*s(5*a)*exp(-12*t))*exp(-.65*t);
    attack=.009;break
   }
   case 3:x=.179*(s(a+1.22*exp(-7*t)*s(2.01*a))+.18*s(3.006*a)*exp(-3*t))*exp(-2.05*t);break;
   case 4:{
    attack=.34;
    const u=s(.996*a+.34*s(t*2.3)),w=s(1.004*a+.26*s(3*t));
    x=.052*(s(a)+.58*(u+w)+.33*s(2*a)+.18*s(3.002*a));
    side=.032*(u-w);break
   }
   case 5:x=.184*(s(a)*exp(-6*t)+.46*s(4.013*a)*exp(-23*t)+.25*s(9.03*a)*exp(-51*t));break;
   case 7:{
    const h=v.pitch-60;
    if(h<2){
     const f=(t*3.4)%1;
     bend=(h?2970:2010)+780*s(f*4.8-.5)+340*s(38*t)-370*t;
     x=.068*s(a)*Math.pow(s(Math.PI*f),4)*(1-.55*t)
    }else if(h<4){
     bend=(h===2?1090:1600)+490*s(t*5.6-.7)+130*s(t*14)+47*s(t*54);
     x=.067*(s(a)+.17*s(2*a))*(.72+.28*s(13*t));
     attack=.09
    }else{
     v.noise+=.09*(this.noise()-v.noise);
     bend=49+36*exp(-((t-.57)**2)/.14)+6*s(32*t)+17*v.noise;
     x=.228*(.4*s(a)+.32*s(2*a)+.19*s(4*a)+.16*s(7*a)+.12*s(9*a)+1.8*v.noise)*(.68+.23*s(142*t)+.13*s(87*t))*exp(-.54*t);
     attack=.24
    }
    break
   }
  }
  const gain=mix[v.part]*vel*Math.min(1,t/attack)*fade*fade;
  out[0]=gain*(x*(1-v.pan)+side);out[1]=gain*(x*(1+v.pan)-side);
  v.phase+=v.part===7?bend/sampleRate:v.inc*(1+bend)
 }
}
// Four damped delay lines, orthogonal feedback for diffuse stereo tails.
class ConcertHall{
 constructor(){
  this.lines=[.0371,.0437,.0533,.0617].map(t=>new Float32Array(Math.round(sampleRate*t)));
  this.damp=new Float64Array(4);this.head=0
 }
 reset(){for(const d of this.lines)d.fill(0);this.damp.fill(0);this.head=0}
 // Adds the hall to the pair io. A little of the drums reaches it too.
 run(io,kit){
  const D=this.lines,H=this.head++,f=this.damp;
  const a=D[0][H%D[0].length],b=D[1][H%D[1].length],c=D[2][H%D[2].length],e=D[3][H%D[3].length];
  const m=.5*(a+b+c+e),left=io[0]+.16*kit,right=io[1]+.16*kit;
  f[0]+=.43*(left+.82*(m-a)-f[0]);f[1]+=.43*(right+.82*(m-b)-f[1]);
  f[2]+=.43*(-left+.82*(m-c)-f[2]);f[3]+=.43*(right+.82*(m-e)-f[3]);
  for(let z=0;z<4;z++)D[z][H%D[z].length]=f[z];
  io[0]+=.136*(a-c);io[1]+=.136*(b+e)
 }
}
