class SilkVoice{
 constructor(){
  this.string=new SilkString();this.partials=new Float64Array(6);
  this.chimePhase=new Float64Array(6);this.modes=new Float64Array(6);this.decays=new Float64Array(6);
  this.b1=new Band();this.b2=new Band();this.b3=new Band();
  this.dead=true;this.energy=this.age=this.left=this.right=0;
  this.f=this.z1=this.z2=this.z3=this.z4=this.g=this.res=this.norm=0;
  this.a=this.b=this.c=this.d=this.e=this.fund=this.detune=0;
  this.amount=this.control=this.end=this.amp=this.rel=this.release=this.vibrato=0;
  this.brightness=this.motion=this.gain=this.space=this.glide=this.startOffset=0;
  this.air=this.state=this.expr=this.width=this.trim=this.lift=0
 }
 begin(n,patch,slot,hold,serial,from,liveKey,offset=0,secondary=false){
  this.patch=patch;this.slot=slot;this.part=n[4];this.note=clip(n[2]+offset,22,103);this.key=liveKey;this.secondary=secondary;
  this.hz=440*Math.pow(2,(this.note-69)/12);
  this.fund=this.hz/sampleRate;
  this.velocity=clip(n[3]/100,.01,1.27);
  // Pivot dynamics at a normal playing velocity, preserving the default gain.
  this.gain=this.velocity**1.66*patch.level*(this.velocity/.84)**(2*(slot[5]-.5));
  this.driveMix=slot[6];
  this.warmL=this.warmR=0;this.pole=1-Math.exp(-TAU*6800/sampleRate);
  this.hold=hold;this.age=0;this.dead=false;this.end=false;
  this.amp=this.energy=this.air=this.state=this.lift=this.left=this.right=0;
  this.z1=this.z2=this.z3=this.z4=0;
  this.b1.x=this.b1.y=this.b2.x=this.b2.y=this.b3.x=this.b3.y=0;
  const exp=n[5]&&typeof n[5]==='object'?n[5]:null;
  this.vibrato=exp?.vib??1;
  this.bend=(exp?.bend??0)/1200;
  this.glide=exp?.glide??(from?((patch.id==='ember')?.055:.038):0);
  this.startOffset=from&&this.glide>0?clip(Math.log2(from/this.hz),-.75,.75):0;
  this.throw=secondary?0:exp?.throw??0;
  this.seed=(serial*16807+this.note*7919+1)>>>0;
  const p=this.spin=wrap(serial*.381966+this.note*.1527);
  this.a=patch.family==='Bass'?0:p;
  this.b=wrap(.23+.67*p);this.c=wrap(.61+p);this.d=wrap(.39+p);this.e=wrap(.12+p);
  if(patch.id==='opal'||patch.id==='brook'){this.a=0;this.b=.062+.065*p}
  this.brightness=slot[0];this.motion=slot[1];this.space=slot[3];
  this.attack=1/Math.max(1,sampleRate*patch.attack*2**(8*(slot[4]-.5)));
  this.rel=1;this.release=0;this.df=this.f=0;
  this.width=this.widthTarget=this.control=this.controlTarget=0;
  this.trim=1;this.inc2=this.inc3=this.inc4=this.inc5=1;
  if(patch.phrase){
   this.drift=0;this.centre=0;this.cutA=0;this.cutB=0;
   this.smooth=0;this.edge=0;this.texture=0;this.tickNoise=0;
   this.harmonic=clip(Math.floor(Math.log2(.43/this.fund)),0,4);
   this.chimePhase.fill(0);this.partials.fill(0);this.modes.fill(0);
   switch(patch.id){
    case 'cedar':
     this.string.pluck(this);
     this.b1.tune(208,3.7);this.b2.tune(460,4.3);this.b3.tune(1080,5);break;
    case 'lumen':
     this.a=this.b=this.c=0;
     for(let j=0;j<6;j++){
      const inc=this.fund*chimeRatio[j];
      this.partials[j]=inc;
      this.modes[j]=clip((.456-inc)*20)*chimeGain[j];
      this.decays[j]=Math.exp(-1/(sampleRate*chimeLife[j]))
     }
     break;
    case 'mistral':
     this.a=0;this.b1.tune(1120+this.hz*.42,2.1);this.b2.tune(2830,2.3);break;
    case 'moire':
     this.b1.tune(455,2.6);this.b2.tune(2450,1.65);break;
    case 'velour':
     this.a=0;this.b=.004;this.c=.996;
     this.b1.tune(700+this.hz*.44,1.7);break;
    case 'orbit':
     this.a=wrap(this.hz*serial*.013);
     this.b1.tune(1340,2.2);break;
    case 'caldera':
     this.b=0;this.c=.25;break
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
  const slide=Math.max(0,1-t/Math.max(.00001,this.glide));
  const vel=this.velocity,s=this.slot;
  const morph=this.part===0&&!solo?(p[0]-50)*.0045:0;
  const sweep=solo?0:(p[4]-65)*.002;
  const slew=this.age?1-Math.exp(-16/(.018*sampleRate)):1;
  this.brightness+=(clip(s[0]+morph+sweep)-this.brightness)*slew;
  this.motion+=(s[1]-this.motion)*slew;
  this.driveMix+=(s[6]-this.driveMix)*slew;
  if(this.parent)this.blend+=(2*this.parent[7]-this.blend)*slew;
  this.space+=(s[3]-this.space)*slew;
  const b=this.brightness,m=this.motion;
  const lfo=sine(.158*t+this.spin),slow=sine(.087*t+.16+this.spin*.77);
  const pitch=this.startOffset*slide*slide+this.bend*Math.exp(-12*t);
  const vib=this.vibrato*clip((t-.125)*3.3);
  const brass=kind==='copper',isLead=kind==='ember'||kind==='mistral';
  const cents=m*((isLead?8.2:brass?4.6:1.8)*vib*sine((5.14+.16*this.spin)*t)+2.35*lfo);
  const newF=Math.min(.205,this.fund*2**(pitch+cents/1200));
  if(this.age===0)this.f=newF;
  this.df=(newF-this.f)/16;
  this.inc2=1+(.0012+.008*m)*(1+.15*lfo);
  this.inc3=1-(.0016+.009*m)*(1+.11*slow);
  this.inc4=1+(.003+.012*m)*(1-.13*slow);
  this.inc5=1-(.003+.012*m)*(1-.1*lfo);
  this.widthTarget=.49+(.07+.15*m)*sine(.42*t+this.spin);
  const hz=this.hz;
  if(kind==='ember'){
   const env=Math.exp(-5.3*t);
   setLadder(this,Math.max(325,hz*(1.47+4.9*b+6.8*vel*env*(.4+b)+.58*m*lfo)),1.18+.68*m);
   this.controlTarget=.79+.21*env;
  }else if(kind==='atlas'){
   const env=Math.exp(-t*(8-4*m));
   setLadder(this,Math.max(75,hz*(1.85+6*b*b+(.3+b)*vel*env*(8+16*m))),1.04+1.63*m);
   this.controlTarget=.84+.16*env;
  }else if(kind==='halo'){
   const bloom=1-Math.exp(-1.6*t);
   this.controlTarget=.23+(.16+.50*b)*bloom*(.84+.16*slow);
   this.lift=.032+.15*b+.12*m*(.5+.5*lfo);
  }else if(kind==='opal'){
   this.controlTarget=(.08+.19*b+vel*vel*(.3+2.5*b)*Math.exp(-6.7*t))*Math.min(1,.045/this.fund);
   this.lift=(.64*Math.exp(-1.67*t)+.36*Math.exp(-.41*t))*(1+.14*m*sine(4.1*t));
   this.trim=.26*vel*b*Math.exp(-20*t)*clip((.48-7.013*this.fund)*10);
   this.inc2=1.001+.006*m;
  }else if(brass){
   const rise=clip(t*11),env=rise*(.38+.62*Math.exp(-3.35*Math.max(0,t-.09)));
   setLadder(this,hz*(1.5+1.8*b+env*(3.6+7.1*b)*vel),.89+1.28*m);
   this.controlTarget=.63+.37*env;
  }else if(kind==='brook'){
   this.controlTarget=(.08+b*.85)*vel*Math.exp(-9*t);
   this.lift=.74*Math.exp(-4.6*t)+.26*Math.exp(-1.4*t);
   this.trim=(.045+b*.16)*Math.exp(-42*t)*clip((.48-5.031*this.fund)*10);
  }else if(kind==='vesper'){
   const open=clip(.06+.7*b+.245*m*(1+slow)+.135*m*lfo);
   this.b1.tune(330+460*open,4.2);this.b2.tune(865+415*open,5.3);
   this.b3.tune(2430+290*open,7.8);
   this.controlTarget=.5+.44*open;
  }else if(kind==='jet'){
   const open=clip(.14+b*.28+.58*vel*Math.exp(-t*(4+6*m))+.24*m*sine(3*t));
   this.b1.tune(235+585*open,3.8);this.b2.tune(650+1260*open,5.9);
   this.controlTarget=.5+open*.5;
  }
  if(this.patch.phrase){
   // Band limits and resonances change at the control rate. Audio-rate
   // modulation uses interpolated parameters, continuous phases and smooth gain.
   const fadeHi=clip((.444-5*newF)*16);
   this.edge=fadeHi;this.hi=clip((.445-3*newF)*18);
   switch(kind){
    case 'nacre':{
     const path=.113*t+.09*this.spin;
     this.vectorX=.5+(.11+.38*m)*sine(path+.18*sine(path*.33));
     this.vectorY=clip(.78*b+.19*m*sine(.064*t+this.spin)+.15*(1-Math.exp(-t)));
     this.controlTarget=(.095+.14*b)*(.66+.34*slow)*this.hi;
     this.inc2=1+.0036*m+.0007*lfo;this.inc3=1-.0048*m-.0007*slow;
     break
    }
    case 'moire':{
     const bite=Math.exp(-9*t),open=1-Math.exp(-2.5*t);
     this.controlTarget=.36+.28*open+.16*vel*bite;
     this.tonePole=1-Math.exp(-TAU*Math.min(.42,(680+3500*b+hz*1.9+680*m*slow)/sampleRate));
     this.friction=(.012+.068*bite)*Math.sqrt(vel);
     this.lift=.11+.18*b*open;
     break
    }
    case 'mistral':{
     const wind=1-Math.exp(-27*t);
     this.controlTarget=(.16+.45*b)*wind*(.58+.39*vel);
     this.friction=.029+.017*m+.33*Math.exp(-t*34);
     this.lift=.88+.12*wind+.032*m*sine(5.34*t);
     break
    }
    case 'cedar':
     this.string.smoothing=.235-.178*b;
     this.controlTarget=.7+.2*b;break;
    case 'velour':{
     const hit=Math.exp(-38*t);
     this.controlTarget=(.13+.65*b)*(.32+.75*vel*vel)*Math.exp(-3.1*t);
     this.lift=(.59*Math.exp(-1.86*t)+.41*Math.exp(-.47*t));
     this.friction=(.06+.29*b)*hit*vel;
     this.inc2=1+.00043+.0026*m;this.inc3=1-.00057-.0032*m;
     break
    }
    case 'lumen':
     this.controlTarget=.22+.78*b*(.3+.75*vel);
     this.inc2=1+.0005+.0038*m;
     break;
    case 'orbit':{
     this.controlTarget=(.15+.85*b);
     this.lift=.33*Math.exp(-6.3*t)*vel;
     this.friction=.07*vel*Math.exp(-150*t);
     break
    }
    case 'caldera':{
     const env=Math.exp(-t*(13-6*m));
     const drop=1+(.09+.85*m)*Math.exp(-t*56);
     const target=Math.min(.19,newF*drop);
     if(!this.age)this.f=target;
     this.df=(target-this.f)/16;
     this.controlTarget=.82+.18*env;
     setLadder(this,hz*(2.35+1.75*b+env*(7+11*b)*vel),1.15+.92*m);
     break
    }
   }
  }
  if(!this.age){this.control=this.controlTarget;this.width=this.widthTarget}
  this.dc=(this.controlTarget-this.control)/16;this.dw=(this.widthTarget-this.width)/16;
  this.fx=this.space;
  this.echo=this.fx*(kind==='brook'?.69:isLead?.48:.21)+this.throw*clip(1-(this.hold-this.age)/(.18*sampleRate));
 }
 next(p,frame,solo){
  if(!this.end&&this.age>=this.hold)this.off();
  if((this.age&15)===0)this.modulate(p,frame,solo);
  const kind=this.patch.id,w=this.f+=this.df,m=this.motion,b=this.brightness;
  const mod=this.control+=this.dc,pw=this.width+=this.dw;
  const a=this.a,h=this.b,c=this.c;
  let x=0,y=0;
  switch(kind){
   case 'nacre':{
    const u=silkVector(this,h),v=silkVector(this,c),core=silkVector(this,a);
    const glint=mod*(sine(2*this.d)+sine(3*this.e));
    x=.58*core+.29*(u+v)+glint;
    y=(.19+.29*m)*(u-v)+.72*mod*(sine(2*this.d)-sine(3*this.e));
    this.d=wrap(this.d+w*(1+.0014*m));this.e=wrap(this.e+w*(1-.002*m));
    break
   }
   case 'moire':{
    this.seed=(1664525*this.seed+1013904223)>>>0;
    const white=this.seed/2147483648-1;
    const l=ramp(h,w)+.61*pulse(this.d,w,pw);
    const r=ramp(c,w)+.61*pulse(this.e,w,1-pw);
    const bow=.65*ramp(a,w)+.33*(l+r)+this.friction*white;
    this.cutA+=this.tonePole*(bow-this.cutA);
    this.cutB+=this.tonePole*(this.cutA-this.cutB);
    x=mod*(1.23*this.cutB+.34*this.b1.sample(bow)+.31*this.b2.sample(this.cutA))
      +this.lift*(sine(2*h)+sine(2*c))-.215*sine(a);
    this.smooth+=this.tonePole*(l-r-this.smooth);
    y=(.11+.18*m)*this.smooth;
    this.d=wrap(this.d+w*this.inc4);this.e=wrap(this.e+w*this.inc5);break
   }
   case 'mistral':{
    this.seed=(1664525*this.seed+1013904223)>>>0;
    const white=this.seed/2147483648-1;
    this.air+=.18*(white-this.air);
    const breath=this.friction*(this.b2.sample(white)+this.air);
    const reed=sine(a+.013*mod*sine(2*a)+.01*breath)+mod*(.72*sine(2*a)+.61*this.hi*sine(3*a)+.21*this.edge*sine(5*a));
    x=this.lift*(.82*reed+.22*this.b1.sample(reed)+breath);y=.036*m*sine(h);break
   }
   case 'cedar':{
    const body=this.string.sample(this);
    const air=this.b3.sample(body);
    x=mod*body+.25*this.b1.sample(body)+.19*this.b2.sample(body)+.16*air;
    y=.09*m*(body-this.string.x2);break
   }
   case 'velour':{
    this.seed=(1664525*this.seed+1013904223)>>>0;
    const strike=this.b1.sample(this.seed/2147483648-1)*this.friction;
    const i=sine(a),j=sine(h),k=sine(c);
    const top=.51*sine(2*a)+.37*this.hi*sine(3*h)+.21*this.edge*sine(4*c);
    x=this.lift*(.58*i+.28*(j+k)+mod*top)+strike;
    y=this.lift*(.28*m*(j-k)+.12*mod*(sine(2*h)-sine(2*c)));break
   }
   case 'lumen':{
    const phases=this.chimePhase;
    let body=0,metal=0;
    for(let j=0;j<6;j++){
     const z=this.modes[j]*sine(phases[j]);
     phases[j]=wrap(phases[j]+this.partials[j]);
     this.modes[j]*=this.decays[j];
     if(j===0)body=z;else metal+=z
    }
    const beat=this.modes[0]*sine(h);
    x=.78*body+.3*beat+mod*metal;
    y=.28*m*(body-beat)+.12*mod*metal;break
   }
   case 'orbit':{
    this.seed=(1664525*this.seed+1013904223)>>>0;
    const {high,low}=this.cabinet;
    const flute=.72*sine(a)+.16*sine(2*a);
    const horn=(.44*sine(2*a+.014*m*high)+this.hi*(.29+this.lift)*sine(3*a)+.21*this.edge*sine(4*a-.021*m*high));
    const key=this.b1.sample(this.seed/2147483648-1)*this.friction;
    x=flute*(1+.061*low)+mod*horn*(1+.135*high)+key;
    y=m*(.19*low*flute+.44*high*mod*horn);
    break
   }
   case 'caldera':{
    const core=sine(a),color=drive((1+3*b)*(core+.24*sine(2*a)));
    const teeth=ladder(this,.65*color-.43*ramp(a,w)+.22*sine(2*a));
    x=mod*(.67*core+.37*color+.89*teeth);break
   }
   case 'ember':{
    const i=ramp(a,w),j=pulse(h,w,pw),k=ramp(c,w);
    const warm=i*.71+j*.47+k*.38;
    x=mod*(1.44*ladder(this,drive(warm*1.39))+.32*sine(a));
    y=(j-k)*(.028+.065*m);
    break
   }
   case 'atlas':{
    const i=ramp(a,w),j=pulse(h,w,pw);
    const source=drive((.86*i+.44*j+.21*ramp(wrap(2*a),w*2))*(1.55+.55*b));
    // The fundamental is phase locked to the main saw, never stereo detuned.
    const core=ladder(this,source);
    x=mod*drive(core*1.68-.55*sine(a)+.14*sine(2*a));
    break
   }
   case 'halo':{
    const u=ramp(h,w),v=ramp(c,w),j=ramp(this.d,w),k=ramp(this.e,w);
    const haze=(u+v)*.39+(j+k)*.24;
    const line=(sine(h)+sine(c))*.27;
    x=.58*sine(a)+line+.18*sine(2*a)+mod*(haze+.11*(ramp(wrap(h*2),2*w)+ramp(wrap(c*2),2*w)))+
     this.lift*(sine(2*h)+sine(2*c)+.43*sine(3*a));
    y=(.25+.42*m)*(.31*(sine(h)-sine(c))+.205*(sine(this.d)-sine(this.e))+
       mod*(.5*(u-v)+.38*(j-k))+.12*(sine(2*h)-sine(2*c)));
    this.d=wrap(this.d+w*this.inc4);this.e=wrap(this.e+w*this.inc5);
    break
   }
   case 'opal':{
    const f=mod*sine(2*a+.045*sine(3*a))/TAU;
    x=this.lift*(.89*sine(a+f)+.34*sine(h+f*.7)+.105*sine(2*a))+
      this.trim*sine(this.c);
    y=this.lift*m*.32*(sine(a+f)-sine(h+f*.7));
    break
   }
   case 'copper':{
    const u=ramp(a,w),v=ramp(h,w),j=ramp(c,w);
    x=1.65*mod*ladder(this,drive(1.1*u+.68*v+.57*j+.24*pulse(a,w,pw)));
    y=(v-j)*(.036+.07*m)*mod;
    break
   }
   case 'brook':{
    this.seed=(1664525*this.seed+1013904223)>>>0;
    const rand=this.seed/2147483648-1;
    this.air+=.38*(rand-this.air);
    const i=sine(a+.058*mod*sine(2*h)),j=sine(h);
    x=this.lift*(.89*i+.36*j+mod*(.66*sine(2*a)+.36*sine(3*h)+.22*sine(4*a)))+
      this.trim*(.43*sine(this.c)+.62*this.air);
    y=(i-j)*.29*this.lift*m;
    break
   }
   case 'vesper':{
    const i=ramp(h,w),j=ramp(c,w);
    this.seed=(1664525*this.seed+1013904223)>>>0;
    this.air+=.5*(this.seed/2147483648-1-this.air);
    const mix=.66*ramp(a,w)+.36*(i+j)+.09*this.air;
    const low=this.b1.sample(mix),mid=this.b2.sample(mix),top=this.b3.sample(mix);
    x=.27*sine(a)+.12*(sine(h)+sine(c))+1.52*low+1.29*mid+.87*top*mod;
    y=(.22*(sine(h)-sine(c))+.13*(i-j))*(.48+.65*m);
    break
   }
   case 'jet':{
    const mix=.64*pulse(h,w,pw)+.73*ramp(a,w);
    x=drive(.54*sine(a)+1.36*this.b1.sample(mix)+mod*1.32*this.b2.sample(mix));
    break
   }
  }
  this.a=wrap(a+w);this.b=wrap(h+w*this.inc2);
  this.c=wrap(c+w*(kind==='opal'?7.013:kind==='brook'?5.031:this.inc3));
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
  this.energy=value*(kind==='opal'||kind==='brook'?this.lift:1);
  this.left=(x+y)*value;this.right=(x-y)*value;
  this.age++
 }
}
