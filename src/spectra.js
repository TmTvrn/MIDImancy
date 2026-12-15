// Saturated harmonic colors are precomputed once per engine. Each key selects
// a safe harmonic limit, then interpolates adjacent samples within the table.
const silkTables=(()=>{
 const partials=[
  [1,.30,.08,.034,.014,.006],
  [1,.02,.42,.01,.21,.005,.095,0,.041,0,.016],
  [1,.42,.26,.17,.14,.09,.072,.065,.044,.037,.030,.02,.016,.011,.01,.009],
  [1,.12,.07,.42,.04,.02,.21,.01,.07,.01,.028,.008,.012]
 ];
 return partials.map(weights=>[1,2,4,8,16].map(limit=>{
  const data=new Float32Array(1025);
  let power=0;
  for(let j=0;j<Math.min(weights.length,limit);j++){
   const gain=weights[j];power+=gain*gain;
   for(let i=0;i<1024;i++)data[i]+=gain*sine((j+1)*i/1024+.037*j*j)
  }
  const norm=1/Math.sqrt(power);
  for(let i=0;i<1024;i++)data[i]*=norm;
  data[1024]=data[0];return data
 }))
})();
// The four colors for each harmonic limit, interleaved with their slopes:
// point k of color j at 8k+2j, its slope to point k+1 at 8k+2j+1.
const silkColors=[0,1,2,3,4].map(i=>{
 const t=new Float64Array(8*1024);
 for(let j=0;j<4;j++){const x=silkTables[j][i];for(let k=0;k<1024;k++){t[8*k+2*j]=x[k];t[8*k+2*j+1]=x[k+1]-x[k]}}
 return t
});
// The voice holds its colors for the note. One read position serves all four.
function silkVector(v,p){
 const u=v.vectorX,y=v.vectorY,i=p*1024,k=i|0,f=i-k,T=v.colors,j=8*k;
 const a=T[j]+f*T[j+1],b=T[j+2]+f*T[j+3];
 const c=T[j+4]+f*T[j+5],d=T[j+6]+f*T[j+7];
 return (1-y)*(a+u*(b-a))+y*(c+u*(d-c))
}
// A fractional-delay string. During the first circuit, a velocity-dependent
// triangular displacement excites the line. Thereafter the string recirculates
// through a lossy bridge filter. One-sample filter delay is subtracted explicitly.
class SilkString{
 constructor(){
  this.line=new Float32Array(Math.ceil(sampleRate/16)+8);
  this.length=this.n=this.frac=this.position=this.x1=this.x2=this.last=this.out=0;
  this.pick=this.pickHeight=this.pickSlope=this.decay=this.smoothing=0
 }
 pluck(v,nearBridge=false){
  this.length=sampleRate/v.hz;
  this.n=Math.floor(this.length-1);
  this.frac=this.length-1-this.n;
  this.position=0;this.x1=this.x2=0;this.last=0;
  this.pick=nearBridge?Math.max(1/this.n,.085-.04*v.velocity):.12+.24*(.5+.5*sine(v.spin))*v.motion;
  this.pickHeight=1/this.pick;this.pickSlope=1/(1-this.pick);
  this.decay=Math.exp(-6.90776/(v.hz*(2.4+2.8*v.brightness)));
  this.smoothing=.235-.178*v.brightness;
  this.line.fill(0,0,this.n+1)
 }
 // The result is left in this.out: a returned number would be boxed.
 sample(v){
  const j=this.position,buf=this.line;
  let x;
  if(v.age<this.n){
   const p=v.age/this.n;
   const triangle=p<this.pick?p*this.pickHeight:(1-p)*this.pickSlope;
   v.seed=(1664525*v.seed+1013904223)>>>0;
   x=2*triangle-1+(v.seed/2147483648-1)*(.03+.20*v.brightness)*v.velocity;
  }else{
   // Seed the bridge history from the end of the displacement. On later
   // wraps the guard sample already holds the outgoing last point.
   if(v.age===this.n){
    this.last=buf[this.n]=buf[this.n-1];
    this.x1=this.last+this.frac*(buf[this.n-2]-this.last);
    this.x2=buf[this.n-2]+this.frac*(buf[this.n-3]-buf[this.n-2])
   }
   const prevY=j===0?buf[this.n]:this.last;
   const y=buf[j]+this.frac*(prevY-buf[j]);
   x=this.decay*(this.x1+this.smoothing*(y+this.x2-2*this.x1));
   this.x2=this.x1;this.x1=y
  }
  this.last=buf[j];
  if(j===this.n-1)buf[this.n]=this.last;
  buf[j]=x;this.position=j+1===this.n?0:j+1;
  this.out=x
 }
}
const chimeRatio=[1,2.006,2.756,4.017,5.419,8.96];
const chimeGain=[.91,.36,.34,.42,.19,.15];
const chimeLife=[1.75,1.08,.59,.315,.18,.077];

// One rotating cabinet for all organ keys. Integrate the exponential approach
// to the speed target analytically, including time between successive chords.
class SilkCabinet{
 constructor(){this.reset()}
 reset(){
  this.time=-1;this.hornPhase=0;this.drumPhase=.32;
  this.hornRate=.68;this.drumRate=.51;this.high=this.low=0
 }
 step(frame,motion){
  if(frame===this.time)return;
  const dt=this.time<0?0:(frame-this.time)/sampleRate;
  this.time=frame;
  const fast=clip((motion-.46)/.28);
  const horn=.68+5.28*fast,drum=.51+4.15*fast;
  const ht=horn>this.hornRate?.64:1.3,lt=drum>this.drumRate?1.8:2.85;
  const dh=(horn-this.hornRate)*(1-Math.exp(-dt/ht));
  const dl=(drum-this.drumRate)*(1-Math.exp(-dt/lt));
  this.hornPhase=wrap(this.hornPhase+horn*dt-ht*dh);
  this.drumPhase=wrap(this.drumPhase+drum*dt-lt*dl);
  this.hornRate+=dh;this.drumRate+=dl;
  this.high=sine(this.hornPhase);this.low=sine(this.drumPhase)
 }
}
