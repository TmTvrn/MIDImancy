class SilkVoice{
 constructor(){
  this.rotCos=new Float64Array(6);this.rotSin=new Float64Array(6);
  this.dropPan=new Float64Array(5);this.chirp=new Float64Array(5);
  this.chirpDecay=Math.exp(-1/(.014*sampleRate));
  this.gust=this.eddy=this.spinRate=this.nextImpact=this.dropIndex=0;
  this.string=new SilkString();this.partials=new Float64Array(6);
  this.chimePhase=new Float64Array(6);this.modes=new Float64Array(6);this.decays=new Float64Array(6);
  this.ringA=new Band();this.ringB=new Band();
  this.b1=new Band();this.b2=new Band();this.b3=new Band();
  this.falloff=Math.exp(-1/(.022*sampleRate));
  this.dead=true;this.energy=this.age=this.left=this.right=0;
  this.f=this.z1=this.z2=this.z3=this.z4=this.g=this.res=this.norm=0;
  this.a=this.b=this.c=this.d=this.e=this.fund=this.detune=0;
  this.amount=this.control=this.end=this.amp=this.rel=this.release=this.vibrato=0;
  this.brightness=this.motion=this.gain=this.space=this.glide=this.startOffset=0;
  this.air=this.state=this.expr=this.width=this.trim=this.lift=0;
  this.bpm=105;this.dub=this.syncP=this.fmFb=this.shVal=this.syncRatio=this.fmIndex=this.panPing=0;
  this.shStep=-1;this.gate=1;
  // All pooled voices share the same layout, regardless of first assignment.
  this.patch=this.slot=this.key=this.parent=this.cabinet=null;this.secondary=false;
  this.part=this.note=this.hz=this.velocity=this.driveMix=this.warmL=this.warmR=this.pole=0;
  this.hold=this.bend=this.throw=this.seed=this.spin=this.attack=this.df=this.widthTarget=0;
  this.controlTarget=this.inc2=this.inc3=this.inc4=this.inc5=0;
  this.cutA=this.cutB=this.smooth=this.edge=this.harmonic=0;
  this.contact=this.impactScale=0;
  this.blend=this.hi=this.vectorX=this.vectorY=this.tonePole=this.friction=0;
  this.dc=this.dw=this.fx=this.echo=this.pan=this.pressure=this.x=this.y=0;
  this.tone=silkTones.halo;this.shape=silkShapes.halo;this.opal=this.organ=false;
  this.time=this.lfo=this.slow=this.airLift=this.pitchF=this.beat=this.ring=this.speed=0;
  this.colors=silkColors[0];
  // Phases and shapes for the patches that read many per sample.
  this.ph=new Float64Array(9);this.osc=new Float64Array(9)
 }
 begin(n,patch,slot,hold,serial,from,liveKey,offset=0,secondary=false){
  this.patch=patch;this.tone=silkTones[patch.id];this.shape=silkShapes[patch.id];this.opal=patch.id==='opal';this.organ=patch.id==='orbit';this.slot=slot;this.part=n[4];this.note=clip(n[2]+offset,12,108);this.key=liveKey;this.secondary=secondary;
  this.hz=440*Math.pow(2,(this.note-69)/12);
  this.fund=this.hz/sampleRate;
  this.velocity=clip(n[3]/100,.01,1.27);
  // Pivot dynamics at a normal playing velocity, preserving the default gain.
  this.gain=this.velocity**1.66*patch.level*(this.velocity/.84)**(2*(slot[5]-.5));
  this.driveMix=slot[6];
  this.warmL=this.warmR=0;this.pole=1-Math.exp(-TAU*6800/sampleRate);
  this.hold=hold;this.age=0;this.dead=false;this.end=false;
  this.amp=this.energy=this.air=this.state=this.lift=this.left=this.right=0;
  this.dub=this.syncP=this.fmFb=this.shVal=this.syncRatio=this.fmIndex=this.panPing=0;
  this.shStep=-1;this.gate=1;
  this.z1=this.z2=this.z3=this.z4=0;
  this.b1.x=this.b1.y=this.b2.x=this.b2.y=this.b3.x=this.b3.y=0;
  const exp=n[5]&&typeof n[5]==='object'?n[5]:null;
  this.vibrato=exp?.vib??1;
  this.pressure=exp?.pressure??0;
  this.bend=(exp?.bend??0)/1200;
  this.glide=exp?.glide??(from?((patch.id==='ember'||patch.id==='mistral')?0.055:patch.id==='mycelium'?.045:.038):0);
  this.startOffset=from&&this.glide>0?clip(Math.log2(from/this.hz),-.75,.75):0;
  this.throw=secondary?0:exp?.throw??0;
  this.gust=this.eddy=0;
  this.seed=(serial*16807+this.note*7919+1)>>>0;
  const p=this.spin=wrap(serial*.381966+this.note*.1527);
  this.a=patch.family==='Bass'?0:p;
  this.b=wrap(.23+.67*p);this.c=wrap(.61+p);this.d=wrap(.39+p);this.e=wrap(.12+p);
  if(patch.id==='atlas')this.b=0;
  if(patch.id==='opal'){this.a=0;this.b=.062+.065*p}
  this.brightness=slot[0];this.motion=slot[1];this.space=slot[3];
  this.attack=1/Math.max(1,sampleRate*patch.attack*2**(8*(slot[4]-.5)));
  this.rel=1;this.release=0;this.df=this.f=0;
  this.width=this.widthTarget=this.control=this.controlTarget=0;
  this.trim=1;this.inc2=this.inc3=this.inc4=this.inc5=1;
  if(patch.phrase){
   this.cutA=0;this.cutB=0;
   this.smooth=0;this.edge=0;
   this.colors=silkColors[this.harmonic=clip(Math.floor(Math.log2(.43/this.fund)),0,4)];
   this.chimePhase.fill(0);this.partials.fill(0);this.modes.fill(0);
   switch(patch.id){
    case 'spring':
     this.dropIndex=0;this.nextImpact=.067*sampleRate;
     fillDrop(this,0,1,1);
     this.decays[0]=Math.exp(-1/(sampleRate*.39));
     this.b1.tune(this.hz*2.5,3);break;
    case 'sirocco':
     this.b3.tune(530,1.2);break;
    case 'pewter':
     this.spinRate=.72+.32*this.velocity;
     this.nextImpact=sampleRate*(.065+.16*(1-this.motion));
     for(let i=0;i<6;i++){
      const f=this.partials[i]=this.fund*shellRatio[i];
      const decay=Math.exp(-(1.8+1.24*i)/sampleRate);
      this.rotCos[i]=decay*Math.cos(TAU*f);
      this.rotSin[i]=decay*Math.sin(TAU*f)
     }
     strikeShell(this,1,this.brightness);break;
    case 'cedar':
     this.string.pluck(this);
     this.b1.tune(208,3.7);this.b2.tune(460,4.3);this.b3.tune(1080,5);break;
    case 'lumen':
     this.b1.tune(1150+2850*this.brightness,2.4);
     this.a=this.b=this.c=0;
     // Each bar mode is a decaying phasor: the cosine part starts at the
     // mode's level in modes, the sine part, which sounds, in chimePhase.
     for(let j=0;j<6;j++){
      const inc=this.fund*chimeRatio[j];
      this.partials[j]=inc;
      // Softer mallets contact the bar longer and suppress short wavelengths.
      const hardness=.32+.48*this.velocity+.36*this.brightness;
      this.modes[j]=clip((.456-inc)*20)*chimeGain[j]*(j?Math.min(1.24,hardness**(j*.53)):1);
      const decay=this.decays[j]=Math.exp(-1/(sampleRate*chimeLife[j]));
      this.rotCos[j]=decay*Math.cos(TAU*inc);this.rotSin[j]=decay*Math.sin(TAU*inc)
     }
     this.ring=this.modes[0];
     break;
    case 'mistral':
     this.a=0;this.b2.tune(2830,2.3);break;
    case 'moire':
     this.b1.tune(455,2.6);this.b2.tune(2450,1.65);break;
    case 'velour':
     this.a=this.d=this.e=0;this.b=.004;this.c=.996;this.speed=2**((this.note-60)/46);
     this.b1.tune(700+this.hz*.44,1.7);break;
    case 'orbit':
     this.a=wrap(this.hz*serial*.013);
     this.b1.tune(1340,2.2);break;
    case 'caldera':
     this.b=0;this.c=.25;break;
    case 'mycelium':
     this.a=0;this.b=0;break;
    case 'tachyon':
     this.a=0;this.syncP=0;this.fmFb=0;this.b1.tune(1800,2.2);break;
    case 'helix':
     this.a=0;this.b=0;this.b1.tune(2200,2.4);break;
    case 'sitara':
     this.string.pluck(this,true);
     this.contact=0;
     this.impactScale=.065/this.fund;
     this.b3.tune(3100,4.8);
     // A pair of narrow resonators driven by actual bridge contact.
     this.ringA.x=this.ringA.y=this.ringB.x=this.ringB.y=0;
     this.ringA.tune(this.hz*2.002,Math.min(1100,this.hz*1.26));
     this.ringB.tune(this.hz*2.997,Math.min(1400,this.hz*1.58));
     break;
    case 'terrarium':
     this.b1.tune(950,2.4);this.b2.tune(2100,2.2);break;
   }
  }

 }
 off(seconds){
  if(this.dead||this.end&&seconds==null)return;
  this.end=true;this.key=null;
  const time=seconds??this.patch.release*(.25+1.6*this.slot[2]);
  this.release=this.rel/Math.max(1,time*sampleRate)
 }
 modulate(p,frame,solo){
  const t=this.age/sampleRate,kind=this.patch.id;
  const s=this.slot;
  const morph=this.part===0&&!solo?(p[0]-50)*.0045:0;
  const sweep=solo?0:(p[4]-65)*.002;
  const slew=this.age?silkSlew:1;
  this.brightness+=(clip(s[0]+morph+sweep)-this.brightness)*slew;
  this.motion+=(s[1]-this.motion)*slew;
  this.driveMix+=(s[6]-this.driveMix)*slew;
  if(this.parent)this.blend+=(2*this.parent[7]-this.blend)*slew;
  this.space+=(s[3]-this.space)*slew;
  const m=this.motion;
  const lfo=this.lfo=sine(.158*t+this.spin),slow=this.slow=sine(.087*t+.16+this.spin*.77);
  const airLift=this.airLift=this.pressure?this.pressure*clip(t*10)*clip((this.hold-this.age)/(.12*sampleRate)):0;
  // Most notes neither glide nor bend: skip the exponentials, which give 0.
  let pitch=0;
  if(this.startOffset){const slide=Math.max(0,1-t/Math.max(.00001,this.glide));pitch=this.startOffset*slide*slide}
  if(this.bend)pitch+=this.bend*Math.exp(-12*t);
  if(this.pressure){
   const fall=clip((this.age-this.hold)/(.1*sampleRate));
   pitch+=(airLift*(9*sine(2.1*t)+4*sine(7.37*t+this.spin))-32*this.pressure*fall)/1200
  }
  const vib=this.vibrato*clip((t-.125)*3.3);
  const brass=kind==='copper',isLead=kind==='ember'||kind==='mistral';
  const sung=isLead||brass||kind==='vesper'||kind==='moire';
  const cents=sung?m*((isLead?8.2:brass?4.6:2.8)*vib*sine((5.14+.16*this.spin)*t)+2.35*lfo):0;
  const shift=pitch+cents/1200;
  const newF=this.pitchF=Math.min(.205,shift?this.fund*2**shift:this.fund);
  if(this.age===0)this.f=newF;
  this.df=(newF-this.f)/16;
  this.inc2=1+(.0012+.008*m)*(1+.15*lfo);
  this.inc3=1-(.0016+.009*m)*(1+.11*slow);
  this.inc4=1+(.003+.012*m)*(1-.13*slow);
  this.inc5=1-(.003+.012*m)*(1-.1*lfo);
  this.widthTarget=.49+(.07+.15*m)*sine(.42*t+this.spin);
  this.time=t;this.beat=(frame/sampleRate)*(this.bpm/60);
  if(this.patch.phrase){
   // Band limits and resonances change at the control rate. Audio-rate
   // modulation uses interpolated parameters, continuous phases and smooth gain.
   this.edge=clip((.444-5*newF)*16);this.hi=clip((.445-3*newF)*18)
  }
  // The patch's own control-rate shaping reads time, lfo, slow, airLift,
  // pitchF and beat from the voice.
  this.shape(this);
  if(!this.age){this.control=this.controlTarget;this.width=this.widthTarget}
  this.dc=(this.controlTarget-this.control)/16;this.dw=(this.widthTarget-this.width)/16;
  this.fx=this.space;
  if(this.patch.astral)this.dub+=this.throw*clip(1-(this.hold-this.age)/(.14*sampleRate));
  this.echo=this.patch.astral?this.fx*.14+this.throw*.35:this.fx*(kind==='cedar'?.56:isLead?.48:.21)+this.throw*clip(1-(this.hold-this.age)/(.18*sampleRate));
 }
 next(p,frame,solo){
  if(!this.end&&this.age>=this.hold)this.off();
  if((this.age&15)===0)this.modulate(p,frame,solo);
  const w=this.f+=this.df;
  this.control+=this.dc;this.width+=this.dw;
  // Each patch writes this.x and this.y and advances its own extra phases.
  this.tone(this);
  let x=this.x,y=this.y;
  this.a=wrap(this.a+w);this.b=wrap(this.b+w*this.inc2);
  this.c=wrap(this.c+w*(this.opal?7.013:this.inc3));
  if(!this.end)this.amp=Math.min(1,this.amp+this.attack);
  else{
   this.rel=Math.max(0,this.rel-this.release);
   if(this.rel<=0)this.dead=true
  }
  // Shape the two channels independently before reverb. The low-pass
  // after the nonlinear path takes the edge off the extra harmonics.
  if(this.driveMix>1e-6){
   const l=x+y,r=x-y,d=this.driveMix;
   this.warmL+=this.pole*(.78*drive(l*2.4)-this.warmL);
   this.warmR+=this.pole*(.78*drive(r*2.4)-this.warmR);
   x+=d*(.5*(this.warmL+this.warmR)-x);
   y+=d*(.5*(this.warmL-this.warmR)-y)
  }
  const value=this.blend*this.amp*(2-this.amp)*this.rel*this.rel*this.gain;
  // Rank releases by their recent audio level, including quiet pad onsets
  // and percussive sounds whose oscillators have already decayed.
  this.energy=Math.max(this.energy*this.falloff,value*(Math.abs(x)+Math.abs(y)));
  this.left=(x+y)*value;this.right=(x-y)*value;
  this.age++
 }
}
const silkSlew=1-Math.exp(-16/(.018*sampleRate));
// Control-rate shaping per patch, chosen with the render function in begin().
const silkShapes={
 ember(v){
  const t=v.time,b=v.brightness,m=v.motion,env=Math.exp(-5.3*t);
  setLadder(v,Math.max(325,v.hz*(1.47+4.9*b+6.8*v.velocity*env*(.4+b)+.58*m*v.lfo)),1.18+.68*m);
  v.controlTarget=.79+.21*env;
  v.inc2=1+.004*m;v.inc3=1-.0035*m;
  v.widthTarget=.5+m*.22*sine(1.3*t+v.spin)
 },
 atlas(v){
  const t=v.time,b=v.brightness,m=v.motion,env=Math.exp(-t*(12-9*m));
  setLadder(v,Math.max(75,v.hz*(1.85+6*b*b+(.3+b)*v.velocity*env*(8+16*m))),1.04+1.63*m);
  v.controlTarget=.84+.16*env;
  v.widthTarget=.28+.40*env;v.inc2=1
 },
 halo(v){
  const b=v.brightness,bloom=1-Math.exp(-1.6*v.time);
  v.controlTarget=.23+(.16+.50*b)*bloom*(.84+.16*v.slow);
  v.lift=.032+.15*b+.12*v.motion*(.5+.5*v.lfo)
 },
 opal(v){
  const t=v.time,b=v.brightness,vel=v.velocity;
  v.controlTarget=(.08+.19*b+vel*vel*(.3+2.5*b)*Math.exp(-6.7*t))*Math.min(1,.045/v.fund);
  v.lift=(.64*Math.exp(-1.67*t)+.36*Math.exp(-.41*t))*(1+.14*v.motion*sine(4.1*t));
  v.trim=.26*vel*b*Math.exp(-20*t)*clip((.48-7.013*v.fund)*10);
  v.inc2=1+.007*v.motion
 },
 copper(v){
  const t=v.time,b=v.brightness,vel=v.velocity;
  const bloom=.145-.082*clip(vel),rise=clip(t/bloom);
  const env=rise*(.38+.62*Math.exp(-3.35*Math.max(0,t-bloom)));
  setLadder(v,v.hz*(1.5+1.8*b+env*(3.6+7.1*b)*vel),.89+1.28*v.motion);
  v.controlTarget=.63+.37*env
 },
 vesper(v){
  // Rounded oo through ah to ee. F1 turns down as F2 rises.
  const open=clip(.07+.86*v.brightness+v.motion*(.21*v.slow+.17*v.lfo));
  const ah=1-Math.abs(2*open-1);
  v.b1.tune(310+420*ah,4.2);v.b2.tune(830+1390*open*open,5.3);
  v.b3.tune(2430+290*open,7.8);
  v.controlTarget=.5+.44*open
 },
 jet(v){
  const m=v.motion;
  const open=clip(.14+v.brightness*.28+.58*v.velocity*Math.exp(-v.time*(4+6*m))+.24*m*sine(v.beat*1.5));
  v.b1.tune(235+585*open,3.8);v.b2.tune(650+1260*open,5.9);
  v.controlTarget=.5+open*.5
 },
 nacre(v){
  const t=v.time,b=v.brightness,m=v.motion,path=.113*t+.09*v.spin;
  v.vectorX=.5+(.11+.38*m)*sine(path+.18*sine(path*.33));
  v.vectorY=clip(.78*b+.19*m*sine(.064*t+v.spin)+.15*(1-Math.exp(-t)));
  v.controlTarget=(.095+.14*b)*(.66+.34*v.slow)*v.hi;
  v.inc2=1+m*(.0036+.0007*v.lfo);v.inc3=1-m*(.0048+.0007*v.slow);
  // Keep the original glass at lower Motion. Crossfade the outer voices
  // into two moving notches, leaving the centre undisturbed.
  v.lift=clip((m-.75)*4);
  if(v.lift>0){
   v.b1.tune(740*2**(b+1.24*sine(.19*t+v.spin)),2.3);
   v.b2.tune(970*2**(b-1.16*sine(.13*t+v.spin+.37)),2.3);
   v.gate=1-.23*v.lift*(.5-.5*sine(v.beat*2))
  }else v.gate=1
 },
 moire(v){
  const t=v.time,b=v.brightness,vel=v.velocity;
  const bite=Math.exp(-t*(6+6*vel)),open=1-Math.exp(-2.5*t);
  v.controlTarget=.36+.28*open+.16*vel*bite;
  v.tonePole=1-Math.exp(-TAU*Math.min(.42,(680+3500*b+v.hz*1.9+680*v.motion*v.slow)/sampleRate));
  v.friction=(.014+.15*bite)*Math.sqrt(vel);
  v.lift=.11+.18*b*open
 },
 sirocco(v){
  const b=v.brightness,flow=windPressure(v)*v.motion;
  v.b1.tune(v.pitchF*sampleRate*(1+.019*flow),12+19*b);
  v.b2.tune(v.pitchF*sampleRate*(2.01+.11*flow),6+13*b);
  v.controlTarget=.79+flow;
  v.lift=.16+.34*b
 },
 spring(v){v.friction=.75*v.brightness*Math.exp(-65*v.time)},
 pewter(){},
 mistral(v){
  const t=v.time,b=v.brightness,m=v.motion,vel=v.velocity;
  const flow=windPressure(v)*m;
  const wind=1-Math.exp(-26*t),reed=clip((b-.24)*1.85);
  v.b1.tune(740+510*b+v.hz*.34+240*m*sine(.24*t+v.spin),2.8);
  v.friction=(.071-.045*reed+(.45-.14*reed)*Math.exp(-32*t))*Math.sqrt(vel);
  v.controlTarget=(.15+.50*b)*wind*(.58+.39*vel);
  v.lift=.86+.14*wind+.04*m*sine(5.1*t)+.13*flow;
  v.friction*=1+.8*flow;
  v.controlTarget*=1+.27*flow;
  if(v.pressure){
   const airLift=v.airLift;
   v.friction*=1.45+.38*sine(9.3*t+v.spin);
   v.controlTarget*=.72+airLift*(.84+.38*sine(t*3));
   v.lift*=.81+.19*airLift;
   v.b3.tune(2.01*v.hz,7)
  }
  v.dub=v.space*.38*(1-reed)
 },
 cedar(v){
  const t=v.time,b=v.brightness,vel=v.velocity;
  v.string.smoothing=.235-.178*b;
  v.lift=.072*vel*b*Math.exp(-48*t)*v.edge;
  v.friction=(.25+1.3*b)*vel*Math.exp(-t*(73+60*vel));
  v.controlTarget=.7+.2*b
 },
 velour(v){
  // Bass strings ring longer. Stretch the upper modes with register.
  const t=v.time,b=v.brightness,m=v.motion,vel=v.velocity;
  const speed=v.speed,hit=Math.exp(-38*t*speed);
  v.inc4=1+.0009*speed;v.inc5=1+.0024*speed;
  v.controlTarget=(.13+.65*b)*(.32+.75*vel*vel)*Math.exp(-3.1*t*speed);
  v.lift=(.59*Math.exp(-1.86*t*speed)+.41*Math.exp(-.47*t*speed));
  v.friction=(.06+.29*b)*hit*vel;
  v.inc2=1+.00043+.0026*m;v.inc3=1-.00057-.0032*m
 },
 lumen(v){
  const t=v.time,b=v.brightness,vel=v.velocity;
  v.friction=(.035+.28*b)*vel*Math.exp(-t*(110+85*vel));
  v.controlTarget=.22+.78*b*(.3+.75*vel);
  v.inc2=1+.0043*v.motion
 },
 orbit(v){
  const t=v.time,vel=v.velocity;
  v.controlTarget=(.15+.85*v.brightness);
  v.lift=.33*Math.exp(-6.3*t)*vel;
  v.friction=.07*vel*Math.exp(-150*t)
 },
 caldera(v){
  const t=v.time,b=v.brightness,m=v.motion;
  const env=Math.exp(-t*(9+11*m));
  const drop=1+(.96*m)*Math.exp(-t*(38+72*m));
  const target=Math.min(.19,v.pitchF*drop);
  if(!v.age)v.f=target;
  v.df=(target-v.f)/16;
  v.controlTarget=.82+.18*env;
  setLadder(v,v.hz*(2.35+1.75*b+env*(7+11*b)*v.velocity),1.15+.92*m)
 },
 mycelium(v){
  const t=v.time,b=v.brightness,m=v.motion,vel=v.velocity;
  const accent=1+2.2*Math.max(0,vel-.85);
  const env=Math.exp(-t*(9.5-4.8*m));
  const wob=m*.2*sine(v.beat*2);
  const cut=Math.max(95,v.hz*(1.25+3.4*b+env*accent*(5.5+17*b+11*m)*vel)*(1+wob));
  setLadder(v,cut,1.55+1.75*m);
  v.controlTarget=.78+.22*env*accent;
  v.dub=v.space*.52
 },
 tachyon(v){
  const t=v.time,b=v.brightness,m=v.motion,beat=v.beat,hz=v.hz;
  const step=Math.floor(beat*4);
  if(step!==v.shStep){
   v.shStep=step;
   v.shVal=(((v.seed^Math.imul(step+1,2654435761))>>>0)%1000)/1000
  }
  const env=Math.exp(-t*(7.5-3*m));
  v.syncRatio=Math.min(.42/v.pitchF,1+(1.1+3.8*b)*env+m*(1.2+2.8*v.shVal));
  v.fmIndex=(.10+.42*b+.48*m*env+.55*m*v.shVal)*Math.min(1,.04/v.fund);
  v.b1.tune(Math.min(.34*sampleRate,hz*(2.2+5.2*b+3.8*env+3.6*m*v.shVal)),1.6+2.1*m);
  // Two moving formants articulate the sync oscillator.
  const mouth=clip(.17+.54*env+.45*m*sine(beat+.12));
  v.b2.tune(325+460*mouth,4.8);
  v.b3.tune(1830-740*mouth,6.2);
  v.controlTarget=.58+.42*env;
  v.dub=v.space*.56
 },
 helix(v){
  const t=v.time,b=v.brightness,m=v.motion;
  const drop=1+(.04+.58*m)*Math.exp(-t*48);
  const target=Math.min(.21,v.pitchF*drop);
  if(!v.age)v.f=target;
  v.df=(target-v.f)/16;
  const env=Math.exp(-t*(8.5-3*m));
  v.fmIndex=(.22+.85*b)*v.velocity*Math.exp(-t*18)*Math.min(1,.045/v.fund);
  v.b1.tune(Math.min(.34*sampleRate,v.hz*(1.8+5.6*b*env+2.8*m)),1.8+1.7*m);
  v.lift=.26*Math.exp(-t*2.8)+.74*Math.exp(-t*7);v.panPing=m*.48*sine(v.beat*2+v.spin);
  v.controlTarget=.65+.35*env;
  v.dub=v.space*.66
 },
 sitara(v){
  const b=v.brightness,m=v.motion;
  v.string.smoothing=.21-.16*b;
  v.b1.tune(360+180*b,3.6);
  v.b2.tune(1320+720*b+240*m*v.lfo,4.1);
  v.controlTarget=.62+.38*b;
  v.lift=.42+1.1*m;
  v.dub=v.space*.52
 },
 terrarium(v){
  const t=v.time,b=v.brightness,m=v.motion,beat=v.beat;
  const env=Math.exp(-t*(5.2-1.8*m));
  const cut=Math.min(.34*sampleRate,Math.max(240,v.hz*(1.6+4.8*b+env*(5.2+7.5*b)*v.velocity+1.3*m*sine(beat))));
  v.b1.tune(cut,1.5+2.5*m);
  v.lift=(.68*Math.exp(-2.4*t)+.32*Math.exp(-.55*t));
  v.controlTarget=.44+.56*env;
  v.widthTarget=.38+.21*m*sine(.5*beat+v.spin);
  v.dub=v.space*.65
 }
};
// One small render function per patch, chosen when a note begins. A single
// switch over every patch is too large for V8 to inline the oscillator
// helpers, which then box every intermediate number on the audio thread.
// V8 inlines only so much code into one function, so patches that read many
// shapes per sample batch them through v.ph and v.osc from one call site.
// Each reads its voice's phases a, b and c before they advance this sample.
const silkTones={
 nacre(v){
  const w=v.f,m=v.motion,mod=v.control,ph=v.ph,o=v.osc;
  ph[0]=v.b;ph[1]=v.c;ph[2]=v.a;
  for(let k=0;k<3;k++)o[k]=silkVector(v,ph[k]);
  let u=o[0],q=o[1];
  const core=o[2];
  if(v.lift>0){
   u-=v.lift*v.b1.sample(u);q-=v.lift*v.b2.sample(q)
  }
  const d2=sine(2*v.d),e3=sine(3*v.e);
  const glint=mod*(d2+e3);
  v.x=(.58*core+.29*(u+q)+glint)*v.gate;
  v.y=((.19+.29*m)*(u-q)+.72*mod*(d2-e3))*v.gate;
  v.d=wrap(v.d+w*(1+.0014*m));v.e=wrap(v.e+w*(1-.002*m))
 },
 moire(v){
  const w=v.f,m=v.motion,pw=v.width,a=v.a,h=v.b,c=v.c,ph=v.ph,o=v.osc;
  v.seed=(1664525*v.seed+1013904223)>>>0;
  const white=v.seed/2147483648-1;
  // Three saws and two pulses, each pulse a difference of saws (see pulse).
  ph[0]=h;ph[1]=c;ph[2]=a;ph[3]=v.d;ph[4]=wrap(v.d+pw);ph[5]=v.e;ph[6]=wrap(v.e+(1-pw));
  for(let k=0;k<7;k++)o[k]=ramp(ph[k],w);
  const l=o[0]+.61*(o[3]-o[4]+2*pw-1);
  const r=o[1]+.61*(o[5]-o[6]+2*(1-pw)-1);
  const bow=.65*o[2]+.33*(l+r)+v.friction*white;
  v.cutA+=v.tonePole*(bow-v.cutA);
  v.cutB+=v.tonePole*(v.cutA-v.cutB);
  v.x=v.control*(1.23*v.cutB+.34*v.b1.sample(bow)+.31*v.b2.sample(v.cutA))
    +v.lift*(sine(2*h)+sine(2*c))-.215*sine(a);
  v.smooth+=v.tonePole*(l-r-v.smooth);
  v.y=(.11+.18*m)*v.smooth;
  v.d=wrap(v.d+w*v.inc4);v.e=wrap(v.e+w*v.inc5)
 },
 spring(v){
  water(v);
  v.x+=v.friction*v.b1.sample(airNoise(v));
  v.y=v.panPing
 },
 pewter(v){roll(v);v.y=v.panPing},
 sirocco(v){
  const mod=v.control,a=v.a;
  const gust=airNoise(v);
  const pipe=v.b1.sample(gust),overtone=v.b2.sample(gust);
  const air=v.b3.sample(gust);
  v.x=mod*(.67*sine(a)+v.lift*v.hi*sine(2*a)+2.8*pipe+v.lift*4*overtone+.51*air);
  v.y=v.motion*mod*(pipe-overtone+.19*air+.14*(sine(v.b)-sine(v.c)))
 },
 mistral(v){
  const mod=v.control,a=v.a;
  v.seed=(1664525*v.seed+1013904223)>>>0;
  const white=v.seed/2147483648-1;
  v.air+=.18*(white-v.air);
  const breath=v.friction*(v.b2.sample(white)+v.air);
  const reed=clip((v.brightness-.24)*1.85);
  const air=v.pressure?v.pressure*v.b3.sample(breath):0;
  const a2=sine(2*a);
  const fundamental=sine(a+.014*mod*a2+.018*breath);
  const upper=(.46+.24*reed)*a2+(.17+.67*reed)*v.hi*sine(3*a)+.35*reed*v.edge*sine(5*a);
  const tone=fundamental+mod*upper+1.7*air;
  v.x=v.lift*(.8*tone+.34*v.b1.sample(tone+breath)+breath);
  v.y=v.motion*(.075*breath+.026*sine(v.b))
 },
 cedar(v){
  v.string.sample(v);
  const body=v.string.out;
  // A short pick scrape drives the same soundboard as the string.
  const air=v.b3.sample(body+v.friction*airNoise(v));
  v.x=v.control*body+.25*v.b1.sample(body)+.19*v.b2.sample(body)+.16*air+v.lift*sine(5*v.b);
  v.y=.09*v.motion*(body-v.string.x2)
 },
 velour(v){
  const w=v.f,mod=v.control,a=v.a,h=v.b,c=v.c;
  v.seed=(1664525*v.seed+1013904223)>>>0;
  const strike=v.b1.sample(v.seed/2147483648-1)*v.friction;
  const o=v.osc;sincos(a,o,0);sincos(h,o,2);sincos(c,o,4);
  const i=o[0],j=o[2],k=o[4];
  const top=.51*(2*i*o[1])+.37*v.hi*sine(3*v.d)+.21*v.edge*sine(4*v.e);
  v.d=wrap(v.d+w*v.inc4);v.e=wrap(v.e+w*v.inc5);
  v.x=v.lift*(.58*i+.28*(j+k)+mod*top)+strike;
  v.y=v.lift*(.28*v.motion*(j-k)+.12*mod*(2*j*o[3]-2*k*o[5]))
 },
 lumen(v){
  const s=v.chimePhase,c=v.modes,rc=v.rotCos,rs=v.rotSin,mod=v.control;
  let body=0,metal=0;
  for(let j=0;j<6;j++){
   const x=c[j],z=s[j];
   c[j]=x*rc[j]-z*rs[j];s[j]=x*rs[j]+z*rc[j];
   if(j===0)body=z;else metal+=z
  }
  // The paired bar beats against the fundamental's decaying level.
  const beat=(v.ring*=v.decays[0])*sine(v.b);
  v.x=.78*body+.3*beat+mod*metal+v.friction*v.b1.sample(airNoise(v));
  v.y=.28*v.motion*(body-beat)+.12*mod*metal
 },
 orbit(v){
  const m=v.motion,mod=v.control,a=v.a,high=v.cabinet.high,low=v.cabinet.low;
  v.seed=(1664525*v.seed+1013904223)>>>0;
  const flute=.72*sine(a)+.16*sine(2*a);
  const horn=(.44*sine(2*a+.014*m*high)+v.hi*(.29+v.lift)*sine(3*a)+.21*v.edge*sine(4*a-.021*m*high));
  const key=v.b1.sample(v.seed/2147483648-1)*v.friction;
  v.x=flute*(1+.061*low)+mod*horn*(1+.135*high)+key;
  v.y=m*(.19*low*flute+.44*high*mod*horn)
 },
 caldera(v){
  const a=v.a,a2=sine(2*a);
  const core=sine(a),color=drive((1+3*v.brightness)*(core+.24*a2));
  const teeth=ladder(v,.65*color-.43*ramp(a,v.f)+.22*a2);
  v.x=v.control*(.67*core+.37*color+.89*teeth);v.y=0
 },
 mycelium(v){
  const w=v.f,b=v.brightness,m=v.motion,a=v.a;
  const osc=(1-.35*b)*ramp(a,w)+(.35*b)*pulse(a,w,.5);
  const sq=ladder(v,drive(osc*(1.45+.95*b+.65*m)));
  const s=sine(a);
  v.x=v.control*drive(1.62*sq+.16*s);
  v.y=.06*m*(sq-s)
 },
 tachyon(v){
  const w=v.f,a=v.a,ratio=v.syncRatio;
  const nextA=a+w;
  if(nextA>=1)v.syncP=wrap((nextA-1)*ratio);
  else v.syncP=wrap(v.syncP+w*ratio);
  const syncWave=ramp(v.syncP,Math.min(.45,w*ratio))*clip(Math.min(a,1-a)*14);
  const modOsc=sine(2*a+.135*v.edge*v.fmFb);v.fmFb=modOsc;
  const fm=sine(a+v.fmIndex*modOsc);
  const raw=drive((.52*syncWave+.58*fm)*(1.2+.6*v.brightness));
  const f1=v.b1;f1.sample(raw);
  const vowel=1.33*v.b2.sample(raw)+1.14*v.b3.sample(raw);
  v.x=v.control*(.51*f1.lp+.28*f1.bp+.76*vowel)+.24*sine(a);
  v.y=(.14+.22*v.motion)*(f1.bp-.35*fm)
 },
 helix(v){
  const a=v.a;
  const fm=sine(a+v.fmIndex*sine(3*a));
  const folded=fold(fm*(1.05+1.45*v.brightness*v.edge));
  const raw=.55*fm+.52*folded+.22*ramp(a,v.f);
  const f1=v.b1;f1.sample(raw);
  let x=v.control*(.72*f1.lp+.62*f1.bp)+.18*sine(a);
  x*=v.lift;v.x=x;v.y=x*v.panPing
 },
 sitara(v){
  const b=v.brightness,m=v.motion;
  v.string.sample(v);
  const body=v.string.out;
  // Only the crest touches the bridge. Contact falls away with the note.
  const contact=Math.max(0,body*(.58+.58*v.velocity)-(.76-.68*b));
  // Bridge velocity excites a short rasp. Scale by the string period,
  // soften the impact and roll it off in the highest register.
  const speed=(contact-v.contact)*v.impactScale;
  v.contact=contact;
  const rasp=v.edge*speed/(1+Math.abs(speed));
  const mix=body-1.24*b*contact+1.2*b*rasp;
  const f1=v.b1.sample(mix),f2=v.b2.sample(mix),f3=v.b3.sample(mix);
  const bridge=contact+rasp+.34*mix;
  const octave=v.ringA.sample(bridge),twelfth=v.hi*v.ringB.sample(bridge);
  const symp=v.lift*(octave+.83*twelfth);
  v.x=v.control*(.72*mix+.36*f1+.34*f2+.22*f3)+symp;
  v.y=.16*m*(f2-f1)+.22*m*(octave-twelfth)
 },
 terrarium(v){
  const w=v.f,a=v.a,h=v.b,sa=sine(a);
  const raw=.62*sa+.32*pulse(h,w,v.width)+.28*sine(2*v.c)+.18*v.hi*sine(3*a);
  const f1=v.b1;f1.sample(raw);
  v.x=v.lift*(.74*f1.lp+.64*v.control*f1.bp+.22*sa);
  v.y=v.lift*(.12+.22*v.motion)*(f1.bp-.25*sine(h))
 },
 ember(v){
  const w=v.f,a=v.a;
  const i=ramp(a,w),j=pulse(v.b,w,v.width),k=ramp(v.c,w);
  const warm=i*.71+j*.47+k*.38;
  v.x=v.control*(1.44*ladder(v,drive(warm*1.39))+.32*sine(a));
  v.y=(j-k)*(.028+.065*v.motion)
 },
 atlas(v){
  const w=v.f,a=v.a;
  const i=ramp(a,w),j=pulse(v.b,w,v.width);
  const source=drive((.86*i+.44*j+.21*ramp(wrap(2*a),w*2))*(1.55+.55*v.brightness));
  // The fundamental is phase locked to the main saw, never stereo detuned.
  const core=ladder(v,source);
  v.x=v.control*drive(core*1.68-.55*sine(a)+.14*sine(2*a));v.y=0
 },
 halo(v){
  const w=v.f,mod=v.control,a=v.a,h=v.b,c=v.c,ph=v.ph,o=v.osc;
  ph[0]=h;ph[1]=c;ph[2]=v.d;ph[3]=v.e;
  for(let n=0;n<4;n++)o[n]=ramp(ph[n],w);
  const u=o[0],q=o[1],j=o[2],k=o[3];
  const sd=sine(v.d),se=sine(v.e);
  ph[0]=h;ph[1]=c;ph[2]=a;
  for(let n=0;n<3;n++)sincos(ph[n],o,2*n);
  const sh=o[0],sc=o[2],sa=o[4],h2=2*sh*o[1],c2=2*sc*o[3];
  const haze=(u+q)*.39+(j+k)*.24;
  const line=(sh+sc)*.27;
  v.x=.58*sa+line+.18*(2*sa*o[5])+mod*(haze+.11*(ramp(wrap(h*2),2*w)+ramp(wrap(c*2),2*w)))+
   v.lift*(h2+c2+.43*(sa*(3-4*sa*sa)));
  v.y=(.25+.42*v.motion)*(.31*(sh-sc)+.205*(sd-se)+
     mod*(.5*(u-q)+.38*(j-k))+.12*(h2-c2));
  v.d=wrap(v.d+w*v.inc4);v.e=wrap(v.e+w*v.inc5)
 },
 opal(v){
  const a=v.a,h=v.b;
  const o=v.osc;sincos(a,o,0);
  const sa=o[0],f=v.control*sine(2*a+.045*(sa*(3-4*sa*sa)))/TAU;
  const s=sine(a+f),t=sine(h+f*.7);
  v.x=v.lift*(.89*s+.34*t+.105*(2*sa*o[1]))+v.trim*sine(v.c);
  v.y=v.lift*v.motion*.32*(s-t)
 },
 copper(v){
  const w=v.f,mod=v.control,a=v.a;
  const u=ramp(a,w),q=ramp(v.b,w),j=ramp(v.c,w);
  v.x=1.65*mod*ladder(v,drive(1.1*u+.68*q+.57*j+.24*pulse(a,w,v.width)));
  v.y=(q-j)*(.036+.07*v.motion)*mod
 },
 vesper(v){
  const w=v.f,a=v.a,h=v.b,c=v.c;
  const i=ramp(h,w),j=ramp(c,w);
  v.seed=(1664525*v.seed+1013904223)>>>0;
  v.air+=.5*(v.seed/2147483648-1-v.air);
  const mix=.66*ramp(a,w)+.36*(i+j)+.09*v.air;
  const low=v.b1.sample(mix),mid=v.b2.sample(mix),top=v.b3.sample(mix);
  const sh=sine(h),sc=sine(c);
  v.x=.27*sine(a)+.12*(sh+sc)+1.52*low+1.29*mid+.87*top*v.control;
  v.y=(.22*(sh-sc)+.13*(i-j))*(.48+.65*v.motion)
 },
 jet(v){
  const w=v.f,a=v.a;
  const mix=.64*pulse(v.b,w,v.width)+.73*ramp(a,w);
  v.x=drive(.54*sine(a)+1.36*v.b1.sample(mix)+v.control*1.32*v.b2.sample(mix));v.y=0
 }
};
