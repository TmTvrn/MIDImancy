// A guitar pedal for one part. Everything the part plays goes in together, which is
// what makes a fifth growl. Three circuits: Overdrive is one soft stage with the lows
// held back, Distortion adds a second and harder stage, Fuzz squares the wave and
// gates its tail. The clipping runs at twice the sample rate on antialiased curves.
// The last switch is a closed 4×12 cabinet, which guitars need and synths may not.
// Two chains of first-order allpass sections make a half-band filter.
const halfA=[.07986642623635751,.5453536510711322,.9002437255867498],halfB=[.28382934487410993,.7407930229230198,.9672218655150022];
class Halfband{
 constructor(){this.a=new Float64Array(7);this.b=new Float64Array(7);this.reset()}
 reset(){this.a.fill(0);this.b.fill(0)}
 // Without this the filters ring on numbers so small that they slow the processor.
 flush(){for(let k=0;k<4;k++){this.a[k]=tiny(this.a[k]);this.b[k]=tiny(this.b[k])}}
 // s[k] holds the input and s[k+1] the output of section k, one step ago.
 path(s,c,x){for(let k=0;k<3;k++){const y=s[k]+c[k]*(x-s[k+1]);s[k]=x;x=y}s[3]=x;return x}
 up(x,out){out[0]=this.path(this.a,halfA,x);out[1]=this.path(this.b,halfB,x)}
 down(x,y){const p=this.path(this.a,halfA,y),q=this.path(this.b,halfB,x);return .5*(p+q)}
}
// y=x/√(1+x²) as the slope of its integral, so hard drive folds back very little.
class PedalClip{
 constructor(bias=0){this.bias=bias;this.rest=bias/Math.sqrt(1+bias*bias);this.reset()}
 reset(){this.x=this.bias;this.r=Math.sqrt(1+this.bias**2)}
 step(x){x+=this.bias;const r=Math.sqrt(1+x*x),y=(x+this.x)/(r+this.r)-this.rest;this.x=x;this.r=r;return y}
}
class PedalSide{
 constructor(){this.up=new Halfband();this.down=new Halfband();this.first=new PedalClip(.22);this.second=new PedalClip(-.12);this.pair=new Float64Array(2);this.reset()}
 reset(){this.up.reset();this.down.reset();this.first.reset();this.second.reset();this.low=this.mid=this.dc=this.env=0;this.gate=1}
}
class Pedal{
 constructor(kernels=null){
  this.row=[0,50,50,50,1];this.sides=[new PedalSide(),new PedalSide()];this.wet=0;this.to=0;this.form=1;this.next=0;
  this.drive=this.pre=1;this.level=1;this.now=new Float64Array(3).fill(-1);
  this.box=new PolishCascade([new PolishFilter('hp',85,0,.9),new PolishFilter('bell',125,3,1.1),new PolishFilter('bell',420,-4,.8),new PolishFilter('bell',2700,4.5,1),new PolishFilter('lp',4700,0,.9),new PolishFilter('lp',5200,0,.62)],kernels);
  const line=()=>kernels?kernels.f64(polishBlock):new Float64Array(polishBlock);this.L=line();this.R=line();this.lp=[0,0];this.cab=1
 }
 // [circuit, drive, tone, level, cabinet]
 // Another circuit waits until the present one has faded out.
 set(row){
  this.row=row;this.next=0;this.to=row[0]?1:0;
  if(row[0]&&row[0]!==this.form){this.next=row[0];this.to=0;if(!this.wet)this.swap()}
 }
 swap(){this.form=this.next;this.next=0;this.clear();this.to=1}
 // A transport reset starts with the pedal fully in.
 reset(){if(this.next)this.swap();this.clear();this.wet=this.to}
 clear(){for(const s of this.sides)s.reset();this.box.reset();this.lp.fill(0);this.now.fill(-1)}
 get idle(){return !this.to&&!this.wet&&!this.next}
 run(L,R,n){
  const [,drive,tone,level,cab]=this.row,now=this.now,form=this.form;
  for(let i=0;i<3;i++){const t=this.row[i+1];now[i]=now[i]<0?t:Math.abs(t-now[i])<.05?t:now[i]+.18*(t-now[i])}
  const d=now[0]*.01,rate=2*sampleRate;
  // Input gain in dB for each circuit, then the level that keeps the output steady as Drive turns.
  const gain=db(form===1?14+30*d:form===2?26+34*d:34+30*d),stage=form===1?1:form===2?db(6+8*d):db(16);
  const make=db((form===1?-9-8*d:form===2?-19-1.5*d:-20.5))*db((now[2]-50)*.36);
  const tight=1-Math.exp(-TAU*(form===1?320:form===2?150:45)/sampleRate),keep=form===1?.35:form===2?.12:0;
  const soft=1-Math.exp(-TAU*(form===2?7200:9000)/rate),block=1-Math.exp(-TAU*18/sampleRate);
  const bright=1-Math.exp(-TAU*(900*2**(now[1]*.036))/sampleRate);
  const open=1-Math.exp(-1/(.002*sampleRate)),shut=1-Math.exp(-1/(.09*sampleRate)),floor=form===3?.0022:form===2?.0009:.0004;
  const from=this.wet,to=Math.abs(this.to-from)<.02?this.to:from+.16*(this.to-from);this.wet=to;
  for(let c=0;c<2;c++){
   const x=c?R:L,y=c?this.R:this.L,s=this.sides[c],{up,down,first,second,pair}=s;let {low,mid,dc,env,gate}=s,lp=this.lp[c];
   for(let i=0;i<n;i++){
    const v=x[i],m=Math.abs(v);env+=(m-env)*(m>env?open:shut);
    // Below its floor the gate closes, so the noise of a quiet recording is not turned into a hiss.
    const want=env>floor?1:(env/floor)**2;gate+=(want-gate)*(want>gate?open:shut);
    low+=tight*(v-low);
    up.up(gate*(v-(1-keep)*low)*gain,pair);
    for(let k=0;k<2;k++){let z=first.step(pair[k]);if(form>1){mid+=soft*(z-mid);z=second.step(mid*stage)}pair[k]=z}
    let z=down.down(pair[0],pair[1]);
    dc+=block*(z-dc);z-=dc;lp+=bright*(z-lp);y[i]=lp*make
   }
   s.low=tiny(low);s.mid=tiny(mid);s.dc=tiny(dc);s.env=tiny(env);s.gate=tiny(gate);this.lp[c]=tiny(lp);up.flush();down.flush()
  }
  const was=this.cab;this.cab=Math.abs(cab-was)<.02?cab:was+.16*(cab-was);
  if(this.cab)this.box.run(this.L,this.R,n,this.cab);
  for(let i=0;i<n;i++){const w=from+(to-from)*(i+1)/n;L[i]+=w*(this.L[i]-L[i]);R[i]+=w*(this.R[i]-R[i])}
  if(this.next&&!this.wet)this.swap()
 }
}
