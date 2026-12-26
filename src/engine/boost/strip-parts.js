// What a channel strip is built from: filters, compressor, saturation and width.
const polishBlock=128;
const db=x=>10**(x/20);
// One state-variable filter section over a stereo block. The bell and shelves
// add a scaled band to the input, so a zero gain is exactly transparent.
class PolishFilter{
 constructor(kind,hz,gain=0,q=.707){
  this.kind=kind;const g=Math.tan(Math.PI*Math.min(.45,hz/sampleRate));
  this.k=1/q;this.a=1/(1+g*(g+this.k));this.b=g*this.a;this.c=g*this.b;this.m=db(gain)-1;this.reset()
 }
 reset(){this.x=this.y=this.u=this.v=0}
 // amount scales the effect. key, when given, scales it per sample.
 run(L,R,n,amount=1,key=null){
  const {a,b,c,k,kind}=this;let {x,y,u,v}=this;const m=this.m*amount;
  for(let i=0;i<n;i++){
   const l=L[i],r=R[i],h=l-y,H=r-v;
   const p=x*a+h*b,q=y+x*b+h*c,P=u*a+H*b,Q=v+u*b+H*c;
   x=2*p-x;y=2*q-y;u=2*P-u;v=2*Q-v;
   if(kind==='bell'){const g=key?m*key[i]:m;L[i]=l+g*k*p;R[i]=r+g*k*P}
   else if(kind==='low'){L[i]=l+m*q;R[i]=r+m*Q}
   else if(kind==='high'){L[i]=l+m*(l-k*p-q);R[i]=r+m*(r-k*P-Q)}
   else if(kind==='lp'){L[i]=l+amount*(q-l);R[i]=r+amount*(Q-r)}
   else{L[i]=l-amount*(k*p+q);R[i]=r-amount*(k*P+Q)}
  }
  this.x=tiny(x);this.y=tiny(y);this.u=tiny(u);this.v=tiny(v)
 }
}
// Feed-forward compressor, linked in stereo. Gain is worked out every eight
// samples and interpolated. mix below one keeps some of the dry signal.
class PolishComp{
 constructor({at=-18,ratio=3,attack=12,release=120,make=0,mix=1,key=0}){
  this.at=at;this.s=1/ratio-1;this.up=1-Math.exp(-1/(attack*.001*sampleRate));this.down=1-Math.exp(-1/(release*.001*sampleRate));
  this.make=db(make);this.mix=mix;this.hp=key?1-Math.exp(-TAU*key/sampleRate):0;this.reset()
 }
 reset(){this.env=0;this.g=1;this.lo=0;this.cut=0}
 run(L,R,n,amount){
  let {env,g,lo}=this;const {hp,up,down}=this;
  for(let i=0;i<n;i+=8){
   const end=Math.min(n,i+8);
   for(let j=i;j<end;j++){
    let s=.5*(L[j]+R[j]);const d=.5*(L[j]-R[j]);if(hp){lo+=hp*(s-lo);s-=lo}
    const e=s*s+d*d;env+=(e-env)*(e>env?up:down)
   }
   const over=10*Math.log10(env+1e-12)-this.at,w=6;
   const cut=over<=-w/2?0:over>=w/2?over:(over+w/2)**2/(2*w);
   const to=1+amount*this.mix*(db(this.s*cut)*this.make-1)+amount*(1-this.mix)*(this.make-1)*.0;
   const step=(to-g)/(end-i);this.cut=this.s*cut;
   for(let j=i;j<end;j++){g+=step;L[j]*=g;R[j]*=g}
  }
  this.env=tiny(env);this.g=g;this.lo=tiny(lo)
 }
}
// Antialiased soft saturation (the slope between neighbouring samples of the
// curve's integral). bias adds even harmonics, the warm half of the effect.
class PolishHeat{
 constructor(drive,bias=.12,mix=1){this.d=db(drive);this.bias=bias;this.mix=mix;this.off=soft(bias);this.norm=(1+bias*bias)**1.5/this.d**.62;this.reset()}
 reset(){this.x=this.bias;this.y=this.bias;this.r=this.q=Math.sqrt(1+this.bias**2)}
 run(L,R,n,amount){
  const {d,bias,off,norm}=this,m=amount*this.mix;let {x,y,r,q}=this;if(!m)return;
  for(let i=0;i<n;i++){
   const a=d*L[i]+bias,b=d*R[i]+bias,s=Math.sqrt(1+a*a),t=Math.sqrt(1+b*b);
   L[i]+=m*(norm*((a+x)/(s+r)-off)-L[i]);R[i]+=m*(norm*((b+y)/(t+q)-off)-R[i]);x=a;y=b;r=s;q=t
  }
  this.x=x;this.y=y;this.r=r;this.q=q
 }
}
// Two slowly moving taps added to the sides only. The mono sum is untouched.
class PolishWidth{
 constructor(amount){this.g=amount;this.n=Math.ceil(.03*sampleRate);this.b=new Float32Array(this.n);this.reset()}
 reset(){this.b.fill(0);this.at=0;this.t=0;this.lo=0;this.cut=1-Math.exp(-TAU*260/sampleRate)}
 run(L,R,n,amount){
  const {b,cut}=this,N=this.n,g=this.g*amount;let {at,lo}=this,t=this.t;
  const ms=sampleRate*.001,w=(9.2+2.1*sine(t*.31))*ms,z=(17.4-2.6*sine(t*.23+.3))*ms;t+=n/sampleRate;
  const dw=((9.2+2.1*sine(t*.31))*ms-w)/n,dz=((17.4-2.6*sine(t*.23+.3))*ms-z)/n;
  for(let i=0;i<n;i++){
   const m=.5*(L[i]+R[i]);lo+=cut*(m-lo);b[at]=m-lo;
   let p=at-w-dw*i,q=at-z-dz*i;if(p<0)p+=N;if(q<0)q+=N;
   let j=p|0,k=j+1===N?0:j+1;const u=b[j]+(p-j)*(b[k]-b[j]);j=q|0;k=j+1===N?0:j+1;
   const s=g*(u-b[j]-(q-j)*(b[k]-b[j]));L[i]+=s;R[i]-=s;if(++at===N)at=0
  }
  this.at=at;this.t=t;this.lo=tiny(lo)
 }
}
