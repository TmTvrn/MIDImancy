// Low end and leads: basses, acid, sync, brass and wind.
// Antialiased saturation. The average slope of the curve between neighbouring
// samples has the closed form below, which folds far less energy back down than
// the curve itself. k[c] drive, compensated as in warmth. bias adds even
// harmonics. Four states from s.
function scorch(v,L,R,s,c,bias){
 const z=v.st,d0=v.q[c],dd=(v.k[c]-d0)*spanStep,off=soft(bias),norm=(1+bias*bias)**1.5;
 for(let ch=0;ch<2;ch++){
  const X=ch?R:L,o=s+2*ch;let x1=z[o],r1=z[o+1],d=d0;
  for(let i=0;i<SPAN;i++){
   d+=dd;const x=d*X[i]+bias,r=Math.sqrt(1+x*x);
   X[i]=norm/(.35+.65*d)*((x+x1)/(r+r1)-off);x1=x;r1=r
  }
  z[o]=x1;z[o+1]=r1
 }
}
// Keep a bass centred: a four-pole high-pass on the difference of the two
// sides, so everything under about 170 Hz is identical left and right.
const lowG=Math.tan(Math.PI*205/sampleRate),lowA=1/(1+lowG*(lowG+1.848)),lowB=1/(1+lowG*(lowG+.765));
function centreLow(v,L,R,s){
 const z=v.st;let a=z[s],b=z[s+1],c=z[s+2],e=z[s+3];
 for(let i=0;i<SPAN;i++){
  const m=.5*(L[i]+R[i]),x=.5*(L[i]-R[i]);
  let hp=(x-(lowG+1.848)*a-b)*lowA,bp=lowG*hp+a,lp=lowG*bp+b;a=lowG*hp+bp;b=lowG*bp+lp;
  const y=hp;hp=(y-(lowG+.765)*c-e)*lowB;bp=lowG*hp+c;lp=lowG*bp+e;c=lowG*hp+bp;e=lowG*bp+lp;
  L[i]=m+hp;R[i]=m-hp
 }
 z[s]=a;z[s+1]=b;z[s+2]=c;z[s+3]=e
}
// Multiply the pitch of this span, for drops, scoops and breath vibrato.
function lean(v,ratio){
 const to=Math.min(.23,v.f*ratio);
 if(!v.age)v.w0=to;
 v.dw=(to-v.w0)*spanStep;v.f=to
}
function copyPair(A,B,C,D){for(let i=0;i<SPAN;i++){C[i]=A[i];D[i]=B[i]}}
// A ladder whose two sides sit at different cutoffs, k[c+3] octaves apart, with
// the filter's own saturation inside the loop. Otherwise as moog.
function splitLadder(v,L,R,s,c){
 const z=v.st,k=v.k,q=v.q;
 let g=cutoff(q[c]*2**(-.5*q[c+3])),h=cutoff(q[c]*2**(.5*q[c+3])),r=q[c+1],d=q[c+2];
 const dg=(cutoff(k[c]*2**(-.5*k[c+3]))-g)*spanStep,dh=(cutoff(k[c]*2**(.5*k[c+3]))-h)*spanStep,dr=(k[c+1]-r)*spanStep,dd=(k[c+2]-d)*spanStep;
 let a1=z[s],a2=z[s+1],a3=z[s+2],a4=z[s+3],b1=z[s+4],b2=z[s+5],b3=z[s+6],b4=z[s+7];
 for(let i=0;i<SPAN;i++){
  g+=dg;h+=dh;r+=dr;d+=dd;
  const g2=g*g,h2=h*h,m=1+.5*r;
  let u=(d*L[i]-r*(1-g)*(a4+g*(a3+g*(a2+g*a1))))/(1+r*g2*g2),w=(d*R[i]-r*(1-h)*(b4+h*(b3+h*(b2+h*b1))))/(1+r*h2*h2);
  u/=Math.sqrt(1+u*u);w/=Math.sqrt(1+w*w);
  let e=g*(u-a1),f=h*(w-b1);u=a1+e;w=b1+f;a1=u+e;b1=w+f;
  e=g*(u-a2);f=h*(w-b2);u=a2+e;w=b2+f;a2=u+e;b2=w+f;
  e=g*(u-a3);f=h*(w-b3);u=a3+e;w=b3+f;a3=u+e;b3=w+f;
  e=g*(u-a4);f=h*(w-b4);u=a4+e;w=b4+f;a4=u+e;b4=w+f;
  L[i]=u*m;R[i]=w*m
 }
 z[s]=a1;z[s+1]=a2;z[s+2]=a3;z[s+3]=a4;z[s+4]=b1;z[s+5]=b2;z[s+6]=b3;z[s+7]=b4
}
// Hard-synced saw into one side. Phases p0 (master) and p0+1 (slave), slave
// ratio k[c], level k[c+1], master transposed by scale. Every step, whether a
// reset or a wrap of the slave, lands between samples and is replaced by a
// four-point band-limited step. Four states from s; two samples of delay.
function syncSaw(v,X,p0,s,c,scale){
 const z=v.st,ph=v.ph;
 let p=ph[p0],y=ph[p0+1],w=v.w0*scale;const d=v.dw*scale;
 let r=v.q[c],g=v.q[c+1];const dr=(v.k[c]-r)*spanStep,dg=(v.k[c+1]-g)*spanStep;
 let a=z[s],b=z[s+1],e=z[s+2],next=z[s+3];
 for(let i=0;i<SPAN;i++){
  w+=d;r+=dr;g+=dg;const ws=Math.min(.42,w*r);
  a=b;b=e;e=next;next=0;
  p+=w;
  let step=0,u=0;
  if(p>=1){
   p-=1;u=p/w;
   let at=y+ws*(1-u);
   if(at>=1){
    at-=1;const h=-2,x=u+at/ws>1?1:u+at/ws,x2=x*x,x3=x2*x,x4=x2*x2;
    a+=h*x4/24;b+=h*(1/24+x/6+x2/4+x3/6-x4/8);e+=h*(2*x/3-.5-x3/3+x4/8);next-=h*(1-x)**4/24
   }
   step=-2*at;y=ws*u
  }else{y+=ws;if(y>=1){y-=1;step=-2;u=y/ws}}
  if(step){
   const x=u,x2=x*x,x3=x2*x,x4=x2*x2;
   a+=step*x4/24;b+=step*(1/24+x/6+x2/4+x3/6-x4/8);e+=step*(2*x/3-.5-x3/3+x4/8);next-=step*(1-x)**4/24
  }
  // Remove the average, which moves with the ratio.
  const f=r-Math.floor(r);
  e+=2*y-1+(f-f*f)/r;
  X[i]+=g*a
 }
 ph[p0]=p;ph[p0+1]=y;z[s]=a;z[s+1]=b;z[s+2]=e;z[s+3]=next
}
// A repeatable pseudo-random value 0-1 for one step of the tempo grid.
function stepValue(step,lane){
 let h=Math.imul(step+11*lane+3,2654435761);h^=h>>>15;h=Math.imul(h,2246822519);h^=h>>>13;
 return (h>>>0)/4294967296
}

// Atlas. One saw, one square and a sine sub, phase locked in the centre, drive a
// ladder with a two-stage envelope. A detuned stereo stack with its own filter
// sits above 200 Hz. Motion stretches the envelope and lets the octave below
// modulate the filter, which turns the pluck into a growl.
silkPatch.atlas={
 fx:[.07,0,.10,.03,0],drift:.8,
 begin(v){const p=v.ph;p[0]=p[1]=.5;p[2]=p[3]=0},
 shape(v){
  const t=v.time,b=v.brightness,m=bow(v.motion,.51,.46),k=v.k,vel=v.velocity;
  const snap=Math.exp(-48*t),env=Math.exp(-(13-11.6*m)*t),late=1-Math.exp(-3*t);
  const growl=m*late*(.62*sine(v.ph[3])+.35*sine(v.beat*.5+.1)+.2*v.lfo);
  const hit=vel*Math.sqrt(vel);
  k[0]=0;k[1]=0;k[2]=.62;
  k[3]=0;k[4]=0;k[5]=.40;k[6]=.5-(.10+.24*m)*(.5+.5*sine(.37*t+.1));
  k[7]=.40;k[8]=0;
  k[9]=.20*clip((v.hz-58)/40)*(.4+.6*late);k[10]=0;
  // Main ladder.
  k[11]=Math.min(14000,(v.hz*(2+5*b+12*b*b)+hit*env*(420+5200*b*b+1700*b)+hit*snap*(700+3800*b))*2**growl);
  k[12]=.85+1.15*b*(1-b)+1.35*m;k[13]=1.15+.9*b;
  // Upper stack: opens later and stays open longer.
  k[14]=9+13*m;k[15]=1;k[16]=.62+.55*b;
  k[17]=Math.min(15000,420+v.hz*4+(900+11500*b*b)*(.34+.66*env)*(.35+.65*hit)*2**(.8*growl)+3000*snap*hit);
  k[18]=.5+.9*m;k[19]=.9;
  k[20]=235;k[21]=.72;
  k[22]=hit*(.5+1.3*b)*Math.exp(-420*t);k[23]=2300+2600*b;k[24]=1.1;
  k[25]=1.7+1.2*m+b;k[26]=1.25+.4*b
 },
 render(v,L,R){
  busA.fill(0);busB.fill(0);
  swarm(v,busA,busB,crowd(v,5),6,14,1);swarm(v,busA,busB,2,12,14,2.003);
  moog(v,busA,busB,8,17);svf(v,busA,busB,16,20,2);
  swarm(v,L,R,1,0,0,1);swarmPulse(v,L,R,1,1,3,1);
  moog(v,L,R,0,11);
  tone(v,L,R,2,7,1);tone(v,L,R,3,9,.5);
  busC.fill(0);busD.fill(0);hissInto(v,busC,22);hissInto(v,busD,22);svf(v,busC,busD,20,23,1);
  pour(v,busA,busB,L,R,26);
  scorch(v,L,R,24,25,.16);
  for(let i=0;i<SPAN;i++){L[i]+=busC[i];R[i]+=busD[i]}
  centreLow(v,L,R,28)
 }
};

// Jet. A clean sine holds the bottom. Above it, detuned saws and a square an
// octave down run through three formants that travel oo, ah, ee, and each band
// saturates on its own. Motion hands the travel to a triplet pulse.
silkPatch.jet={
 fx:[.06,0,.10,.04,0],drift:.8,
 begin(v){const p=v.ph;p[0]=p[1]=0;v.st[60]=.2},
 shape(v){
  const t=v.time,b=v.brightness,m=v.motion,k=v.k,vel=v.velocity;
  const env=Math.exp(-(7-3*m)*t),hit=vel*Math.sqrt(vel);
  // A rounded pulse that lingers at each end, so it says two vowels.
  const s=sine(v.beat*1.5),talk=s*(1.5-.5*s*s);
  const x=v.st[60]+=(clip(.10+.42*b+(.50-.18*m)*hit*env+.46*m*talk+.06*(1-m)*v.lfo)-v.st[60])*(v.age?.12:1);
  const ah=1-Math.abs(2*x-1),ah2=ah*(2-ah);
  k[0]=.52;k[1]=0;k[2]=.10+.10*b;k[3]=0;
  k[4]=13+17*m;k[5]=1;k[6]=.62;
  k[7]=6;k[8]=.7;k[9]=.34;k[10]=.5-.3*x;
  // Formants: throat, mouth, teeth.
  k[11]=(270+500*ah2+40*x)*(1+.03*v.slow);k[12]=4.2+1.8*m;
  k[13]=720+520*ah2+1550*x*x;k[14]=5.5+3*m;
  k[15]=2350+900*x;k[16]=5.5;
  k[17]=2.2;k[18]=2.3+1.5*x;k[19]=(1+3.2*b)*(.45+.55*x);
  // Open body, low-passed, keeps the reese audible between the vowels.
  k[20]=Math.min(15000,300+v.hz*3+(1100+10500*b*b)*(.35+.65*x)+2800*hit*Math.exp(-60*t));k[21]=.6;k[22]=.9;
  k[23]=.6+.3*b;
  k[24]=1.3+1.5*b+.8*m;
  k[25]=145;k[26]=.7;
  k[27]=hit*(.35+.8*b)*Math.exp(-300*t);k[28]=.72
 },
 render(v,L,R){
  busA.fill(0);busB.fill(0);
  swarm(v,busA,busB,crowd(v,5),4,4,1);swarmPulse(v,busA,busB,2,10,7,.5);
  hissInto(v,busA,27);hissInto(v,busB,27);
  copyPair(busA,busB,busC,busD);svf(v,busC,busD,0,11,1);pour(v,busC,busD,L,R,17);
  copyPair(busA,busB,busC,busD);svf(v,busC,busD,4,13,1);pour(v,busC,busD,L,R,18);
  copyPair(busA,busB,busC,busD);svf(v,busC,busD,8,15,1);pour(v,busC,busD,L,R,19);
  moog(v,busA,busB,12,20);pour(v,busA,busB,L,R,23);
  scorch(v,L,R,20,24,.22);
  svf(v,L,R,24,25,2);
  for(let i=0;i<SPAN;i++){L[i]*=.85;R[i]*=.85}
  centreLow(v,L,R,28);
  tone(v,L,R,0,0,1);tone(v,L,R,1,2,2)
 }
};

// Caldera. A sine that falls into its pitch, an uneven saturation of the same
// sine so small speakers can follow the line, and a torn stereo layer on top.
// Phases and noise restart identically on every note.
silkPatch.caldera={
 fx:[.05,0,.06,0,0],drift:0,
 begin(v){v.ph.fill(0);for(let j=0;j<6;j++)v.ph[4+j]=wrap(.5+j*.381966);v.rng[0]=v.note*7919+13},
 shape(v){
  const t=v.time,b=v.brightness,m=bow(v.motion,.45,.50),k=v.k,vel=v.velocity,hit=vel*Math.sqrt(vel);
  lean(v,2**((.12+2.5*m)*(.6+.4*vel)*Math.exp(-(26+52*m)*t)+.5*m*Math.exp(-190*t)));
  const env=Math.exp(-(8+6*m)*t),slow=Math.exp(-1.6*t),breathe=2**(m*(.85*v.lfo+.55*sine(.31*t+.1))+.2*v.slow);
  k[0]=.72;k[1]=0;
  // The speaking layer: drive follows the hit, settles, then breathes.
  k[2]=1.0+(1.1+4.4*b)*(.35+.65*hit)*(.5+.5*slow)*breathe;
  k[3]=Math.min(9000,(330+v.hz*3+4600*b*b+(700+4200*b)*hit*env)*breathe);k[4]=.8;
  k[5]=.52+.6*b;
  // The torn layer.
  k[6]=11+16*m;k[7]=1;k[8]=.7;
  k[9]=.05+.12*b+.5*hit*Math.exp(-90*t);
  k[10]=Math.min(14500,380+v.hz*3+(600+11500*b*b)*(.30+.35*slow+.43*env)*hit*breathe);k[11]=1+1.1*b;k[12]=1.2+1.6*b;
  k[13]=280;k[14]=.7;
  k[15]=(.35+1.35*b)*(1+.5*m*(1-slow));
  k[16]=2.2+3*b;
  k[17]=hit*(.4+.7*b)*Math.exp(-520*t);k[18]=1900+2200*b;k[19]=.9
 },
 render(v,L,R){
  busA.fill(0);busB.fill(0);
  swarm(v,busA,busB,crowd(v,4),4,6,1);
  hissInto(v,busA,9);hissInto(v,busB,9);
  // Amplitude follows the sub, so the grit moves with the note.
  let p=v.ph[0];const w=v.w0;
  for(let i=0;i<SPAN;i++){p+=w;const s=sine(p),y=.55+.45*s;busA[i]*=y;busB[i]*=y;busC[i]=busD[i]=s}
  moog(v,busA,busB,0,10);scorch(v,busA,busB,8,16,.3);svf(v,busA,busB,12,13,2);
  scorch(v,busC,busD,16,2,.62);svf(v,busC,busD,20,3,0);
  pour(v,busC,busD,L,R,5);pour(v,busA,busB,L,R,15);
  busA.fill(0);busB.fill(0);hissInto(v,busA,17);hissInto(v,busB,17);svf(v,busA,busB,24,18,1);
  for(let i=0;i<SPAN;i++){L[i]+=busA[i];R[i]+=busB[i]}
  centreLow(v,L,R,28);
  tone(v,L,R,0,0,1)
 }
};

// Mycelium. Saw and square into a ladder on the edge of self-oscillation, its
// two sides tuned slightly apart, then a distortion that turns the peak into a
// scream and holds the level. An accent opens the cutoff, sharpens the
// resonance and shortens the envelope together.
silkPatch.mycelium={
 fx:[.10,0,.10,.10,.50],drift:1,
 begin(v){v.ph[0]=v.ph[1]=.5;v.ph[2]=0},
 shape(v){
  const t=v.time,b=v.brightness,m=v.motion,k=v.k,vel=v.velocity;
  const accent=clip((vel-.78)*2.9),rate=(10.5-8.2*m)*(1+.75*accent);
  const env=Math.exp(-rate*t),snap=Math.exp(-70*t),late=1-Math.exp(-2.5*t);
  const roll=m*(.55*late*sine(v.beat*.75+.6)+.28*sine(v.beat*2)+.2*v.lfo);
  k[0]=0;k[1]=0;k[2]=.78*(1-.45*b);
  k[3]=0;k[4]=0;k[5]=.18+.42*b;k[6]=.5-.32*m*(.5+.5*v.slow);
  const top=v.hz*(1.35+4.2*b*b+1.6*b)+(650+2300*b+2300*m)*vel*env*(1+1.35*accent)+500*snap*vel;
  const cut=k[7]=Math.min(6200,top*2**roll);
  k[8]=Math.min(4.4,2.6+1.2*m+.45*b+.55*accent*(.3+.7*env))-1.5*clip((cut-2200)/4000);
  k[9]=.36+.22*b+.16*accent;
  k[10]=.14+.24*m+.05*v.slow;
  // Drive after the filter. Its output is bounded.
  k[11]=1.3+3.1*b+1.2*m+1.1*accent;
  k[12]=.15*(1-.45*b);k[13]=0;
  // A second, softer peak travels against the first.
  k[14]=Math.min(9500,700+v.hz*2+(1500+3200*b)*(1-.6*env)*2**(-.8*roll));k[15]=2.6+2.2*m;
  k[16]=.25+.7*b*(.5+.5*m)
 },
 render(v,L,R){
  swarm(v,L,R,1,0,0,1);swarmPulse(v,L,R,1,1,3,1);
  splitLadder(v,L,R,0,7);
  scorch(v,L,R,8,11,.12+.2*v.brightness);
  copyPair(L,R,busA,busB);svf(v,busA,busB,12,14,1);
  pour(v,busA,busB,L,R,16);
  tone(v,L,R,2,12,1)
 }
};

// Ember. A single saw and a slow pulse stay in the centre while seven detuned
// saws open around them, over an octave below. All of it sings through one
// ladder; an unfiltered edge of the stack returns above 5 kHz.
silkPatch.ember={
 fx:[.39,.08,.25,.48,0],drift:1.8,vibrato:15,
 begin(v){v.ph[0]=.5;v.ph[1]=.5;v.ph[2]=0;v.ph[3]=.5},
 shape(v){
  const t=v.time,b=bow(v.brightness,.56,.62),m=v.motion,k=v.k,vel=v.velocity,hit=vel*Math.sqrt(vel);
  if(t<.25&&!v.startOffset)lean(v,2**(-.055*vel*Math.exp(-34*t)));
  const env=Math.exp(-4.2*t),spit=Math.exp(-42*t),sing=1-Math.exp(-1.5*t);
  const sung=clip((t-.25)*2)*sine((5.02+.34*v.spin)*t);
  k[0]=0;k[1]=0;k[2]=.68;
  k[3]=0;k[4]=0;k[5]=.36;k[6]=.5-(.08+.3*m)*(.5+.5*sine(.31*t+v.spin));
  k[7]=9+17*m;k[8]=1;k[9]=.95+.6*sing;
  k[10]=.26;k[11]=0;
  k[12]=5;k[13]=.5;k[14]=.20;k[15]=.5;
  const move=.6*m*v.lfo+.4*m*v.slow+(.06+.16*m)*sung;
  k[16]=Math.min(15500,(420+v.hz*(1.5+3.4*b)+9800*b*b*(.35+.65*hit)*(.55+.45*sing)+hit*(700+5600*b)*env+hit*(1200+3000*b)*spit)*2**move);
  k[17]=.75+.75*m+.35*sing;k[18]=1.0+.45*b;
  // Air and the upper octave.
  k[19]=4600;k[20]=.7;k[21]=(.05+.85*b*b)*(.3+.7*hit)*(.4+.6*sing+.8*spit);
  k[22]=12+8*m;k[23]=.95;k[24]=(.08+.46*b)*sing;
  k[25]=1.05+.5*b;
  k[26]=.35*hit*Math.exp(-110*t);
  // The stack gives up its fundamental, so its beating never hollows the note.
  k[27]=v.hz*1.55;k[28]=.8
 },
 render(v,L,R){
  swarm(v,L,R,crowd(v,7),4,7,1);svf(v,L,R,16,27,2);swarm(v,L,R,crowd(v,3),12,22,2);
  hissInto(v,L,26);hissInto(v,R,26);
  copyPair(L,R,busA,busB);
  swarm(v,L,R,1,0,0,1);swarmPulse(v,L,R,1,1,3,1);swarmPulse(v,L,R,1,3,12,.5);
  moog(v,L,R,0,16);
  tone(v,L,R,2,10,1);
  scorch(v,L,R,8,25,.14);
  svf(v,busA,busB,12,19,2);pour(v,busA,busB,L,R,21)
 }
};

// Tachyon. A different hard-synced saw on each side, sweeping apart, around a
// feedback FM core. Two formants bite into the sum. Motion clocks the sync
// ratio, the FM depth, the vowel and a gate to sixteenths.
silkPatch.tachyon={
 fx:[.14,.04,.14,.24,.40],drift:1.4,vibrato:7,
 begin(v){const p=v.ph;p[0]=p[1]=p[2]=p[3]=0;p[4]=.25;v.st[40]=v.st[41]=v.st[42]=.5;v.st[43]=1},
 shape(v){
  const t=v.time,b=bow(v.brightness,.56,.60),m=v.motion,k=v.k,z=v.st,vel=v.velocity,hit=vel*Math.sqrt(vel);
  const step=Math.floor(v.beat*4),slew=v.age?.09:1;
  z[40]+=(stepValue(step,0)-z[40])*slew;z[41]+=(stepValue(step,1)-z[41])*slew;z[42]+=(stepValue(step,2)-z[42])*slew;
  z[43]+=((stepValue(step,3)<.62*clip(2*m-.7)?.34:1)-z[43])*slew;
  const env=Math.exp(-(5.5-3.4*m)*t),spit=Math.exp(-38*t),late=1-Math.exp(-1.2*t);
  const bright=.35+.65*b,limit=Math.max(1.02,.30/v.fund);
  const drift=1.1*late*(.4+.6*m);
  k[0]=Math.min(limit,1.3+(1.0+5.2*b)*hit*env+2.0*b+m*3.6*bright*z[40]+drift*(1+v.lfo)+1.2*spit*hit);
  k[2]=Math.min(limit,1.62+(1.5+3.6*b)*hit*env*env+2.4*b+m*3.6*bright*z[41]+drift*(1+v.slow));
  k[1]=k[3]=.80*z[43];
  const cap=Math.min(1,.028/v.fund);
  k[4]=cap*(.10+.30*b+.35*hit*env+.75*m*z[42]);k[5]=.50;k[6]=cap*(.08+.16*b+.22*m*z[40]);
  k[7]=1.25+2.3*b+.8*m;
  // Formants, clocked and drifting.
  const mouth=clip(.12+.45*env*hit+.25*b+m*(.55*z[41]-.15)+.12*v.lfo);
  k[8]=480+620*mouth;k[9]=3.2+1.5*m;k[10]=1250+1900*mouth;k[11]=4+2*m;k[12]=1.25+.4*m;
  k[13]=Math.min(15000,900+v.hz*2.2+(1200+11500*b*b)*(.35+.65*hit)*(.5+.5*env)+2600*spit*hit+2600*m*z[40]);k[14]=.7+.9*m;k[15]=.95;
  k[16]=.18;k[17]=0;
  k[18]=.5*hit*Math.exp(-140*t);k[19]=.62
 },
 render(v,L,R){
  const ph=v.ph,z=v.st;
  syncSaw(v,L,0,0,0,1);syncSaw(v,R,2,4,2,1);
  hissInto(v,L,18);hissInto(v,R,18);
  // The FM pair shares the carrier; the sides use modulators a fifth of a turn apart.
  let p=ph[4],w=v.w0,x=v.q[4],f=v.q[6],y=z[44],y2=z[45];const dx=(v.k[4]-x)*spanStep,df=(v.k[6]-f)*spanStep,g=v.k[5];
  for(let i=0;i<SPAN;i++){
   w+=v.dw;p+=w;if(p>=1)p-=1;x+=dx;f+=df;
   y=.5*(y+sine(2*p+f*y));
   y2=.5*(y2+sine(2*p+.19+f*y));L[i]+=g*sine(p+x*y);R[i]+=g*sine(p+x*y2)
  }
  ph[4]=p;z[44]=y;z[45]=y2;
  scorch(v,L,R,8,7,.18);
  for(let i=0;i<SPAN;i++){const l=L[i],r=R[i];L[i]=.8*l+.27*r;R[i]=.8*r+.27*l}
  copyPair(L,R,busA,busB);copyPair(L,R,busC,busD);
  svf(v,busA,busB,12,8,1);svf(v,busC,busD,16,10,1);
  moog(v,L,R,20,13);
  pour(v,busA,busB,L,R,12);pour(v,busC,busD,L,R,12);
  for(let i=0;i<SPAN;i++){L[i]*=.7;R[i]*=.7}
  tone(v,L,R,5,16,1)
 }
};

// Copper. Two brass sections. The first speaks at once with a bright lip; the
// second enters behind it and swells for seconds. Each has its own ladder, and
// both scoop up into the note. Hard notes tear at the top.
silkPatch.copper={
 fx:[1.05,.09,.71,.17,0],drift:3,vibrato:4,
 shape(v){
  const t=v.time,b=bow(v.brightness,.58,.62),m=bow(v.motion,.46,.52),k=v.k,vel=v.velocity,hit=vel*Math.sqrt(vel);
  if(t<.6)lean(v,2**(-(.05+.07*vel)*Math.exp(-15*t)));
  const lip=1-Math.exp(-(16+22*vel)*t),fall=Math.exp(-2.6*t),swell=1-Math.exp(-(.45+.9*vel)*t);
  const surge=.5+.5*sine(.19*t+v.spin-.25);
  const rate=2**(m*(.34*v.slow+.26*v.lfo));
  k[0]=8+11*m;k[1]=.92;k[2]=.60;
  k[3]=Math.min(15000,(170+v.hz*1.25+lip*hit*(700+v.hz*1.4+(1100+10500*b*b+2200*b)*(.34+.66*fall)))*rate);
  k[4]=.62+.45*fall;k[5]=1;
  k[6]=13+19*m;k[7]=1;k[8]=(.20+.46*swell)*(1+.35*m*(surge-.5));
  k[9]=Math.min(15000,(200+v.hz*1.4+(.25+.75*vel)*swell*(700+v.hz*1.5+(600+11000*b*b+1900*b)*(.62+.6*m*surge)))/rate);
  k[10]=.5+.5*m;k[11]=1.05;
  k[12]=.28;k[13]=0;
  // The octave below gives the chord its height; it leaves low notes alone.
  k[14]=.20*clip((v.hz-90)/160)*(.35+.65*swell);k[15]=0;
  // The tear.
  k[16]=3600+1800*b;k[17]=.75;
  k[18]=(.03+1.1*b)*hit*(lip*Math.exp(-5.5*t)*.9+.32*swell*(.6+.4*surge*m));
  k[19]=.22*hit*Math.exp(-38*t)+.012;
  k[20]=1.1+.6*b*vel;
  // The flare of the bell carries more than the fundamental does.
  k[21]=1250+500*b+260*m*v.slow;k[22]=.85;k[23]=.45+.75*hit*(.4+.6*b)
 },
 render(v,L,R){
  swarm(v,L,R,crowd(v,4),0,0,1);
  busA.fill(0);busB.fill(0);swarm(v,busA,busB,crowd(v,5),6,6,1);
  hissInto(v,L,19);hissInto(v,R,19);
  for(let i=0;i<SPAN;i++){busC[i]=L[i]+.6*busA[i];busD[i]=R[i]+.6*busB[i]}
  moog(v,L,R,0,3);moog(v,busA,busB,8,9);
  for(let i=0;i<SPAN;i++){L[i]+=busA[i];R[i]+=busB[i]}
  tone(v,L,R,14,12,1);tone(v,L,R,15,14,.5);
  scorch(v,L,R,16,20,.2);
  svf(v,busC,busD,20,16,2);pour(v,busC,busD,L,R,18);
  copyPair(L,R,busA,busB);svf(v,busA,busB,24,21,1);pour(v,busA,busB,L,R,23)
 }
};

// Mistral. Four spectra run from an open wooden flute to a double reed. Breath
// pressure picks the spectrum, bends the jet's transfer curve and sets the
// turbulence, so vibrato moves pitch, level and tone as one gesture. The two
// sides hear the pipe from slowly changing positions.
const pipeSpectra=[
 h=>[1,.24,.10,.035,.012][h-1]??0,
 h=>[1,.34,.42,.13,.17,.05,.06,.02,.02][h-1]??0,
 h=>h>22?0:(.55*Math.exp(-((h-1)**2)/3)+.62*Math.exp(-((h-3.2)**2)/3.4)+.20*Math.exp(-((h-7)**2)/9))*(h%2?1:.72),
 h=>h>40?0:(.5/h+.55*Math.exp(-((h-3.6)**2)/4)+.40*Math.exp(-((h-8)**2)/11)+.16*Math.exp(-((h-15)**2)/30))
];
const pipePair=spectra=>[makeWaves(spectra),makeWaves(spectra.map(f=>h=>[f(h),h===1?.03:h===2?.09:h===3?.02:.11*Math.sin(2.4*h+1)]))];
// The second version closes the far end of the pipe, which leaves the odd harmonics
// and a softer, slower start. over is the note it jumps to when overblown. warp and
// lean are the unevenness of wave and jet, where even harmonics come from.
const mistralForms=[
 {waves:pipePair(pipeSpectra),speak:1,breath:1,over:2,warp:1,lean:.28,nose:1},
 {waves:pipePair([2.3,1.8,1.45,1.2].map(steep=>h=>h>13?0:(h%2?1:.012)/h**steep)),speak:.5,breath:.5,over:3,warp:0,lean:0,nose:.3}
];
silkPatch.mistral={
 fx:[.58,.14,.09,.29,0],drift:2.2,
 begin(v){v.ph[0]=0;v.st[50]=v.st[51]=0},
 shape(v){
  const t=v.time,b=v.brightness,m=v.motion,k=v.k,vel=v.velocity,lift=v.airLift,pipe=mistralForms[v.form];
  // One breath: onset, a slow swell, gusts, and vibrato that arrives late.
  const blow=1-Math.exp(-(17+16*vel)*pipe.speak*t),swell=1-Math.exp(-1.1*t);
  const gust=.5*sine(.37*t+v.spin)+.32*sine(.91*t+2.3*v.spin)+.18*sine(2.17*t+5*v.spin);
  const deep=clip((t-.28)*1.35)*(.22+.95*m)*v.vibrato*(1+.25*gust);
  const rate=4.3*t+.55*(t-1+Math.exp(-t)),vib=deep*sine(rate+v.spin);
  lean(v,2**((13*vib+5*m*gust)/1200-.05*(v.startOffset?0:1)*Math.exp(-30*t)*vel));
  const push=clip(.42+.48*vel*blow+.12*swell+.16*vib+.34*m*gust+.42*lift-.2*(1-blow),0,1.5);
  // Reed share: Brightness sets it, breath moves it.
  const tone=clip(.02+.86*b+.72*(push-.8)+.06*v.slow,0,.98);
  const air=1-.55*tone;
  k[0]=k[1]=0;k[2]=.92*(.52+.5*push);k[3]=clip(tone-.05*m*sine(.23*t+.3));k[4]=(.08+.22*tone*push)*pipe.warp;
  k[5]=k[6]=0;k[7]=k[2];k[8]=clip(tone+.05+.05*m*sine(.19*t+v.spin));k[9]=(.08+.26*tone*push)*pipe.warp;
  // The jet.
  k[10]=.75+1.1*push+1.3*tone*push;
  // Breath: a tuned whistle, an open hiss, and the chiff.
  const chiff=vel*Math.exp(-26*t);
  k[11]=(air*(.16+.22*push+.16*lift)+2.1*chiff*(.6+.4*air))*(.75+.6*m*(1+1.1*gust))*pipe.breath;
  k[12]=v.hz*(pipe.over+.02*gust);k[13]=7;
  k[14]=Math.min(11000,2300+v.hz*1.4+2600*b+1200*push);k[15]=.8;
  k[16]=1.2;k[17]=.30+.18*b;
  // Wood and nose.
  k[18]=430+v.hz*.35+260*b;k[19]=2.4;k[20]=.26;
  k[21]=(1050+900*b+260*push)*(1+.05*v.lfo);k[22]=4.2;k[23]=(.12+.62*tone)*pipe.nose;
  // Overblown octave at high pressure.
  k[24]=.20*clip(push-.92)*(1-.6*tone)+.10*chiff;k[25]=0
 },
 render(v,L,R){
  const ph=v.ph,{waves:[near,far],over,lean:uneven}=mistralForms[v.form];
  // The far side hears each partial up to an eighth of a turn away, never opposed.
  ph[1]=wrap(ph[0]+.014*sine(.13*v.time+v.spin));
  busC.fill(0);busD.fill(0);
  swarmWave(v,L,busC,1,0,0,near,1);
  swarmWave(v,busD,R,1,1,5,far,1);
  busA.fill(0);busB.fill(0);hissInto(v,busA,11);hissInto(v,busB,11);
  // Turbulence peaks where the jet crosses the edge, once per cycle.
  let p=ph[0]-v.w0*SPAN;
  for(let i=0;i<SPAN;i++){p+=v.w0;const j=.42+.58*sine(p+.2);busA[i]*=j;busB[i]*=j;L[i]+=.35*busA[i];R[i]+=.35*busB[i]}
  scorch(v,L,R,0,10,uneven);
  copyPair(busA,busB,busC,busD);
  svf(v,busC,busD,4,12,1);svf(v,busA,busB,8,14,1);
  pour(v,busC,busD,L,R,16);pour(v,busA,busB,L,R,17);
  copyPair(L,R,busA,busB);copyPair(L,R,busC,busD);
  svf(v,busA,busB,12,18,1);svf(v,busC,busD,16,21,1);
  pour(v,busA,busB,L,R,20);pour(v,busC,busD,L,R,23);
  tone(v,L,R,2,24,over)
 }
};
