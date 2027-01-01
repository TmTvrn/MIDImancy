// What a channel strip is built from: filters, compressor, saturation and width.
const polishBlock=128;
// One two-pole filter section over a stereo block, in direct form II: the state runs
// through the poles alone, so amount can move freely, and what the filter adds to its
// input is a mix of the last three states. A zero gain is exactly transparent.
class PolishFilter{
 constructor(kind,hz,gain=0,q=.707){
  const g=Math.tan(Math.PI*Math.min(.45,hz/sampleRate)),k=1/q,a=1/(1+g*(g+k)),m=db(gain)-1;
  this.a=2*a*(1-g*g);this.b=a*(g*k-1-g*g);
  // The wanted change as a mix of the input, the band-pass and the low-pass.
  const [dry,band,low]={bell:[0,m*k,0],low:[0,0,m],high:[m,-m*k,-m],lp:[-1,0,1],hp:[0,-k,-1]}[kind],p=band*g*a,l=low*g*g*a;
  this.c=dry+p+l;this.d=2*l-dry*this.a;this.e=l-p-dry*this.b;this.reset()
 }
 reset(){this.x=this.y=this.u=this.v=0}
 // amount scales the effect.
 run(L,R,n,amount=1){
  const {a,b}=this,c=this.c*amount,d=this.d*amount,e=this.e*amount;let {x,y,u,v}=this;
  for(let i=0;i<n;i++){
   const l=L[i],r=R[i],p=l+b*y+a*x,q=r+b*v+a*u;
   L[i]=l+(c*p+d*x+e*y);R[i]=r+(c*q+d*u+e*v);y=x;x=p;v=u;u=q
  }
  this.settle(x,y,u,v)
 }
 // A bell that key scales on every sample. A bell has d=0 and e=-c.
 follow(L,R,n,amount,key){
  const {a,b}=this,c=this.c*amount;let {x,y,u,v}=this;
  for(let i=0;i<n;i++){
   const l=L[i],r=R[i],p=l+b*y+a*x,q=r+b*v+a*u,g=c*key[i];
   L[i]=l+g*(p-y);R[i]=r+g*(q-v);y=x;x=p;v=u;u=q
  }
  this.settle(x,y,u,v)
 }
 settle(x,y,u,v){this.x=tiny(x);this.y=tiny(y);this.u=tiny(u);this.v=tiny(v)}
}
// Filters in a row over lines of a block. With kernels the lines lie in their memory, and
// so do the numbers of each filter: its five coefficients and four states.
class PolishCascade{
 constructor(filters,kernels=null){
  this.filters=filters;this.kernels=kernels;if(!kernels)return;
  this.rows=filters.map(f=>{const x=kernels.f64(9);x.set([f.a,f.b,f.c,f.d,f.e]);return x});this.at=filters.length?kernels.spot(this.rows[0]):0
 }
 reset(){if(this.kernels)for(const x of this.rows)x.fill(0,5);else for(const f of this.filters)f.reset()}
 run(L,R,n,amount=1){
  const k=this.kernels;if(k)k.filters(k.a,k.nums,k.spot(L),k.spot(R),n,this.at,this.filters.length,amount);
  else for(const f of this.filters)f.run(L,R,n,amount)
 }
}
// Feed-forward compressor, linked in stereo. Gain is worked out every eight
// samples and interpolated. mix below one keeps some of the dry signal.
class PolishComp{
 constructor({at=-18,ratio=3,attack=12,release=120,make=0,mix=1,key=0}){
  this.at=at;this.s=1/ratio-1;this.up=settle(attack*.001);this.down=settle(release*.001);
  this.make=db(make);this.mix=mix;this.hp=key?onePole(key):0;this.reset()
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
   const to=1+amount*this.mix*(db(this.s*cut)*this.make-1);
   const step=(to-g)/(end-i);this.cut=this.s*cut;
   for(let j=i;j<end;j++){g+=step;L[j]*=g;R[j]*=g}
  }
  this.env=tiny(env);this.g=g;this.lo=tiny(lo)
 }
}
// Antialiased soft saturation (the slope between neighbouring samples of the
// curve's integral). bias adds even harmonics, the warm half of the effect.
class PolishHeat{
 constructor(drive,bias=.12,mix=1,kernels=null){this.kernels=kernels;this.s=kernels?.f64(4);this.d=db(drive);this.bias=bias;this.mix=mix;this.off=soft(bias);this.norm=(1+bias*bias)**1.5/this.d**.62;this.reset()}
 reset(){this.x=this.bias;this.y=this.bias;this.r=this.q=Math.sqrt(1+this.bias**2)}
 run(L,R,n,amount){
  const {d,bias,off,norm}=this,m=amount*this.mix;let {x,y,r,q}=this;if(!m)return;
  const k=this.kernels;if(k){const s=this.s;s[0]=x;s[1]=y;s[2]=r;s[3]=q;k.heat(k.a,k.nums,k.spot(L),k.spot(R),n,k.spot(s),d,bias,off,norm,m);this.x=s[0];this.y=s[1];this.r=s[2];this.q=s[3];return}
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
 reset(){this.b.fill(0);this.at=0;this.t=0;this.lo=0;this.cut=onePole(260)}
 // A silent block only moves the taps.
 skip(n){this.t+=n/sampleRate}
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
