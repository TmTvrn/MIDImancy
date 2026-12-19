// Procedural acoustics. Each model owns only the state of its current note.
// The random stream is local so changing polyphony cannot perturb a held note.
function airNoise(v){
 v.seed=(Math.imul(1664525,v.seed)+1013904223)>>>0;
 return v.seed/2147483648-1
}

// Two time scales of pressure variation. Update on the 16-sample control clock.
// Scale the input for unit stationary variance at every sample rate.
const gustPole=Math.exp(-16/(.37*sampleRate)),eddyPole=Math.exp(-16/(.041*sampleRate));
const gustGain=Math.sqrt(3*(1-gustPole*gustPole)),eddyGain=Math.sqrt(3*(1-eddyPole*eddyPole));
function windPressure(v){
 v.gust=v.gust*gustPole+gustGain*airNoise(v);
 v.eddy=v.eddy*eddyPole+eddyGain*airNoise(v);
 return clip(.21*v.gust+.065*v.eddy,-.65,.65)
}

// Relative contact hardness, ringing time and mode ratios. Musical
// approximations with the same tuned fundamental for each surface.
const surfaces={
 crystal:[1.12,1.45,1,2.01,3.98,5.08,7.12,9.3],
 ceramic:[.73,.44,1,1.72,2.65,3.82,5.16,6.74],
 metal:[1.3,1.18,1,1.48,2.31,3.94,5.38,8.21]
};
// Small cavities ring higher and lose energy faster. A short upward chirp
// follows each impact. The four satellite cavities refill independently.
function fillDrop(v,j,ratio,strength){
 const f=v.fund*ratio;
 v.chirp[j]=1;v.partials[j]=f;
 v.chimePhase[j]=0;
 v.modes[j]=strength*clip((.415-f)*25);
 if(j)v.decays[j]=v.model?Math.exp(-ratio/(sampleRate*(v.model==='mist'?.14:.29))):
  Math.exp(-1/(sampleRate*(.042+.105/ratio)))
}
function water(v,w,b,m){
 // Retire the previous droplet at a zero crossing to avoid a cut in the tail.
 const next=1+v.dropIndex%4;
 if(!v.end&&v.age>=v.nextImpact&&(v.modes[next]<.0001||v.chimePhase[next]<v.partials[next])){
  const size=airNoise(v),side=airNoise(v);
  const j=next;v.dropIndex++;
  // Smaller bubbles ring higher. Vary the radius continuously while
  // leaving the played pitch anchored by the main cavity.
  const ratio=v.model?(v.model==='mist'?3.2:1.18)/(1+.24*size):size<-.45?1.5:size<.35?2:3;
  fillDrop(v,j,ratio,m*(.18+.32*b)*(.8+.2*side));
  v.dropPan[j]=side*.73;
  v.nextImpact=v.age+sampleRate*(.059+.31*(1-m)+.033*airNoise(v))*(v.model==='mist'?.64:v.model==='pool'?1.52:1)
 }
 let body=0,side=0;
 for(let j=0;j<5;j++){
  const level=v.modes[j];
  if(level<.00001)continue;
  const f=j?v.partials[j]:w;
  const wave=level*sine(v.chimePhase[j]);
  v.chimePhase[j]=wrap(v.chimePhase[j]+f*(1-v.chirp[j]*(j ? .16+.045*j : .065)));
  v.chirp[j]*=v.chirpDecay;
  v.modes[j]*=v.decays[j];
  body+=wave;side+=wave*v.dropPan[j]
 }
 v.panPing=side;
 return body
}

// A thin shell rings at unequal modal intervals. Add velocity to each mode
// at contact, leaving its displacement continuous even during a fast roll.
const shellRatio=[1,1.47,2.32,3.91,5.13,7.68];
const shellGain=[1,.41,.34,.28,.19,.13];
// Simply supported bending modes. A bar rings at n² times its root.
// For a rectangular plate, sum the squared wave numbers on both axes.
// Normalize to the MIDI pitch and keep only the six lowest modes.
function bendingBody(aspect,loss){
 const modes=[];
 for(let x=1;x<=6;x++)for(let y=1;y<=(aspect?6:1);y++){
  const ratio=(x*x+(y*aspect)**2)/(1+aspect**2);
  modes.push({x,y:aspect?y:0,ratio,decay:Math.exp(-loss*(1+.46*(ratio-1))/sampleRate)})
 }
 return modes.sort((a,b)=>a.ratio-b.ratio).slice(0,6)
}
// Aspect and damping are musical approximations, computed once per processor.
const pewterBodies={wood:bendingBody(0,4.6),bronze:bendingBody(1.6,1.65),glass:bendingBody(1.15,.96)};
function strikeShell(v,force,b){
 const spot=.19+.15*airNoise(v);
 for(let i=0;i<6;i++){
  const mode=v.body?.[i];
  // A strike near a node barely excites that mode. Keep the root steady.
  const shape=mode?sine(.5*mode.x*spot)*(mode.y?sine(.5*mode.y*.37):1):sine(.5*(i+1)*spot);
  const coupling=i?shape*(.19+1.14*b):1;
  v.modes[i]+=force*shellGain[i]*coupling*clip((.45-v.partials[i])*20)
 }
}
function roll(v,b,m){
 if(!v.end&&v.age>=v.nextImpact){
  const speed=v.spinRate;
  strikeShell(v,m*speed*(.44+.25*airNoise(v)),b);
  v.spinRate*=.88+.05*m;
  v.nextImpact=v.age+sampleRate*(.047+.016*airNoise(v))/(.07+speed*m)
 }
 let body=0,side=0;
 for(let i=0;i<6;i++){
  const x=v.chimePhase[i],y=v.modes[i];
  v.chimePhase[i]=x*v.rotCos[i]+y*v.rotSin[i];
  v.modes[i]=y*v.rotCos[i]-x*v.rotSin[i];
  body+=x;
  if(i)side+=(i%2?1:-1)*x
 }
 v.panPing=.39*side;
 return body
}
