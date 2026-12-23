// Atmospheres: pads, strings, choir, organ and bells.
//
// Three building blocks used only here. Their settings are written into small
// shared tables by shape() and read by render() straight after, in the same span.
//
// Parallel resonators. Each band has its own frequency and gain on each side.
const bandL=new Float64Array(8),bandR=new Float64Array(8),bandQ=new Float64Array(8),bandGL=new Float64Array(8),bandGR=new Float64Array(8);
function setBand(j,l,r,q,gl,gr){bandL[j]=l;bandR[j]=r;bandQ[j]=q;bandGL[j]=gl;bandGR[j]=gr}
// Adds XL and XR through n bands to L and R. The buffers may be the same pair:
// the bands then run in series and a negative gain carves a notch.
// Six states per band from s.
function resonate(v,XL,XR,L,R,s,n){
 const z=v.st,top=.4*sampleRate;
 for(let j=0;j<n;j++){
  const o=s+6*j,k=1/bandQ[j],hl=bandL[j],hr=bandR[j],tl=hl<top?k*bandGL[j]:0,tr=hr<top?k*bandGR[j]:0;
  let a=z[o],b=z[o+1],g=z[o+2],c=z[o+3],d=z[o+4],h=z[o+5];
  const w=slope(hl),u=slope(hr),n0=1/(1+w*(w+k)),n1=w*n0,m0=1/(1+u*(u+k)),m1=u*m0,dg=(tl-g)*spanStep,dh=(tr-h)*spanStep;
  for(let i=0;i<SPAN;i++){
   const m=n0*a+n1*(XL[i]-b),q=m0*c+m1*(XR[i]-d),l=b+w*m,r=d+u*q;
   a=2*m-a;b=2*l-b;c=2*q-c;d=2*r-d;g+=dg;h+=dh;L[i]+=g*m;R[i]+=h*q
  }
  z[o]=a;z[o+1]=b;z[o+2]=tl;z[o+3]=c;z[o+4]=d;z[o+5]=tr
 }
}
// A group of separate players. Everyone has a seat, a pitch in cents and a
// level of their own, all moving independently. n saws, phases from p0, two
// states each from s. lift scales the whole group.
const seatPan=Float64Array.from([-.86,.8,-.28,.34,.62,-.66,.96,-.98,.08]);
const playCents=new Float64Array(9),playGain=new Float64Array(9);
function players(v,L,R,n,p0,s,ratio,lift){
 const ph=v.ph,z=v.st,start=v.w0*ratio,stop=(v.w0+v.dw*SPAN)*ratio,norm=lift/Math.sqrt(n);
 for(let j=0;j<n;j++){
  const o=s+2*j,c1=1+playCents[j]*centRatio;
  if(!v.age){z[o]=c1;z[o+1]=norm*playGain[j]}
  let w=start*z[o],g=z[o+1],p=ph[p0+j];
  const d=(stop*c1-w)*spanStep,to=norm*playGain[j],dg=(to-g)*spanStep;
  z[o]=c1;z[o+1]=to;
  if(w>.45)continue;
  const a=Math.sqrt(1-seatPan[j]),b=Math.sqrt(1+seatPan[j]);
  for(let i=0;i<SPAN;i++){
   w+=d;p+=w;if(p>=1)p-=1;
   let y=2*p-1;
   if(p<w){const t=p/w-1;y+=t*t}else if(p>1-w){const t=(p-1)/w+1;y-=t*t}
   g+=dg;y*=g;L[i]+=a*y;R[i]+=b*y
  }
  ph[p0+j]=p
 }
}
// A struck body. Every mode is a decaying rotation with a steady centre and a
// companion slightly sharp on the left and flat on the right, so it beats and
// crosses the stereo field but never cancels in mono. split sets their share.
// Per span: mode level, life in seconds, beat in Hz and lean -1 to 1.
// Beat phases are v.ph[j]. Six states per mode from s.
const modeGain=new Float64Array(16),modeLife=new Float64Array(16),modeBeat=new Float64Array(16),modeLean=new Float64Array(16);
const turn=new Float64Array(2);
function ringing(v,L,R,n,s,ratios,split){
 const z=v.st,ph=v.ph,mid=v.w0+.5*SPAN*v.dw;
 for(let j=0;j<n;j++){
  const o=s+6*j,w=mid*ratios[j];
  let x=z[o],y=z[o+1];
  if(w>.45||x*x+y*y<1e-13)continue;
  const p=ph[j]=wrap(ph[j]+modeBeat[j]*SPAN/sampleRate);
  sincos(p,turn,0);
  const near=modeGain[j]*(1+split*turn[1]),far=modeGain[j]*split*turn[0],l=1-modeLean[j],r=1+modeLean[j];
  let a=z[o+2],b=z[o+3],c=z[o+4],d=z[o+5];
  if(!v.age){a=l*near;b=l*far;c=r*near;d=-r*far}
  const da=(l*near-a)*spanStep,db=(l*far-b)*spanStep,dc=(r*near-c)*spanStep,dd=(-r*far-d)*spanStep;
  sincos(w,turn,0);
  const fade=Math.exp(-1/(sampleRate*modeLife[j])),rs=fade*turn[0],rc=fade*turn[1];
  for(let i=0;i<SPAN;i++){
   const t=x*rc+y*rs;y=y*rc-x*rs;x=t;
   a+=da;b+=db;c+=dc;d+=dd;
   L[i]+=a*x+b*y;R[i]+=c*x+d*y
  }
  z[o]=x;z[o+1]=y;z[o+2]=a;z[o+3]=b;z[o+4]=c;z[o+5]=d
 }
}
// One random step for a voice, -1 to 1.
function roam(v){const r=v.rng[0]=Math.imul(1664525,v.rng[0])+1013904223|0;return r*4.656612873e-10}
// The body of a pad swells a little behind its attack, by the same control.
function swell(v,times){return 1-Math.exp(-v.time*v.attack*sampleRate/times)}

// Halo. A bright edge speaks first. Seven saws swell in behind it over a low
// octave and a pure root, then a second stack an octave up and a slow phase
// sweep open over six seconds or more. Left and right sweep separately.
silkPatch.halo={
 fx:[.62,.4,.55,.12,0],drift:2.4,
 shape(v){
  const t=v.time,b=v.brightness,m=v.motion,k=v.k,vel=v.velocity;
  const body=swell(v,4),late=1-Math.exp(-.42*t),open=1-Math.exp(-1.1*t),deep=1-Math.exp(-.2*t),edge=Math.exp(-4.5*t);
  k[0]=6+25*m*m+5*m;k[1]=1;k[2]=.5*(.3+.7*body);
  k[3]=4+6*m;k[4]=.8;k[5]=.27*body*clip((v.note-34)/14);
  k[6]=9+20*m;k[7]=1;k[8]=(.09+.38*b)*late*(1+.5*m*v.slow);
  // Keep low notes open and stop high notes from turning brittle.
  k[9]=Math.min(16500,(240+v.hz*1.6+(900+9800*b*b)*(.2+1.05*vel*vel)*(.42*open+.75*deep+1.3*edge*vel))*2**(.8*m*v.slow+.5*m*v.lfo));
  k[10]=.35+.75*m;k[11]=.85;
  k[12]=.26;k[13]=0;
  // Air rides above the filter and breathes with the bloom.
  k[14]=(.006+.075*b*b)*(.35*late+.65*body)*(1+.45*m*v.lfo)*(.5+.6*vel)+.16*b*vel*vel*edge;
  k[15]=5200+3600*b;k[16]=.7;
  const sweep=.9*sine(.071*t+v.spin)+.5*sine(.043*t+.3),other=.9*sine(.059*t+v.spin+.41)+.5*sine(.037*t+.7),cut=-.25-.6*m;
  setBand(0,900*2**(m*sweep),900*2**(m*other),.9,cut,cut);
  setBand(1,2900*2**(m*other),2900*2**(m*sweep),1.1,cut,cut)
 },
 render(v,L,R){
  swarm(v,L,R,crowd(v,7),0,0,1);
  swarm(v,L,R,v.lite?1:3,7,3,.5);
  swarm(v,L,R,crowd(v,4),10,6,2);
  moog(v,L,R,0,9);
  resonate(v,L,R,L,R,8,2);
  busA.fill(0);busB.fill(0);hissInto(v,busA,14);hissInto(v,busB,14);
  svf(v,busA,busB,20,15,2);
  for(let i=0;i<SPAN;i++){L[i]+=busA[i];R[i]+=busB[i]}
  tone(v,L,R,14,12,1)
 }
};

// Nacre. Eight drawn spectra, from hollow glass through voices and bells to a
// bright comb. Five warped voices travel through them, three more follow an
// octave up, and single high partials light up at random on either side.
const nacreWaves=makeWaves([
 h=>h&1?h**-2.1:.12*h**-2,
 h=>[(Math.exp(-(((h-1.3)/1.1)**2))+.42*Math.exp(-(((h-4.6)/1.3)**2))+.09*Math.exp(-(((h-11)/2.4)**2))),.13*h],
 h=>[h===1?1:h===2?.3:h===5?.42:h===9?.27:h===14?.2:h===20?.13:h===27?.08:0,.31*h],
 h=>(h&(h-1))===0?h**-.62:h%3===0?.16/h:0,
 h=>[(.5+.5*Math.cos(h*1.31))**2*h**-.78*Math.exp(-h/46),.021*h*h],
 h=>[.8*Math.exp(-(((h-1)/1.2)**2))+.62*Math.exp(-(((h-6)/1.6)**2))+.4*Math.exp(-(((h-13)/2.2)**2))+.2*Math.exp(-(((h-24)/4)**2)),.09*h],
 h=>[h**-.72*((h*7)%11<4?1:.13)*Math.exp(-h/70),.0137*h*h],
 h=>[h**-.66*(1+.7*Math.cos(h*.42))*Math.exp(-h/90),.0071*h*h]
]);
const nacreGlint=Float64Array.from([6,8,9,12,15,20]);
silkPatch.nacre={
 fx:[.6,.46,.42,.2,0],drift:1.8,
 shape(v){
  const t=v.time,b=v.brightness,m=v.motion,k=v.k,vel=v.velocity;
  const body=swell(v,8),late=1-Math.exp(-.55*t),ping=Math.exp(-5.2*t),high=2**(-Math.max(0,v.note-64)/22);
  // Where the voices are in the spectra. Three slow waves never line up.
  const roamA=sine(.067*t+v.spin)+.6*sine(.109*t+.21+v.spin*.4)+.35*sine(.231*t),roamB=sine(.053*t+.5+v.spin)+.6*sine(.127*t+v.spin*.7);
  const base=(.02+.74*b+.1*late+.2*(vel-.7))*(.35+.65*high);
  // Above three quarters Motion also drives sweeping notches and a pulse on the beat.
  const wild=clip((m-.75)*4),gate=1-.62*wild*(.5-.5*sine(v.beat*2+.25))**2;
  const lift=.5*gate*(.22+.78*body);
  k[0]=5+15*m;k[1]=1;k[2]=lift;k[3]=clip(base+.2*m*roamA);k[4]=.75*m*(.5+.5*v.lfo)*(.4+.6*late)+.18*ping*vel;
  k[5]=7+16*m;k[6]=1;k[7]=lift*(.12+.3*b)*late;k[8]=clip(base*.8+.26*m*roamB);k[9]=.4*m*(.5+.5*v.slow);
  k[10]=.42*gate;k[11]=0;
  k[12]=Math.min(17000,(500+2.2*v.hz+(1200+13800*b*b+900*b)*high*(.2+.35*late+.6*vel*ping+.45*vel*vel))*2**(.4*m*v.slow));k[13]=.75;
  const speed=.21+1.35*m,glint=(.014+.105*b)*gate*(.25+.9*vel*vel)*high;
  for(let j=0;j<6;j++){
   const s=Math.max(0,sine(speed*(.31+.071*j)*t+j*.381+v.spin)),q=s*s*s;
   k[14+2*j]=glint*(q*q*late*1.5+(2.6-.25*j)*ping*vel)*clip((.4-nacreGlint[j]*v.fund)*20);
   k[15+2*j]=(j&1?1:-1)*(.55+.4*q)
  }
  const cut=-(.2+.35*m+.4*wild),span=.35+1.1*m;
  setBand(0,760*2**(b+span*sine(.19*t+v.spin)),760*2**(b+span*sine(.16*t+v.spin+.43)),1.4+wild,cut,cut);
  setBand(1,2300*2**(b-span*sine(.13*t+v.spin+.37)),2300*2**(b-span*sine(.17*t+v.spin+.9)),1.4+wild,cut,cut)
 },
 render(v,L,R){
  swarmWave(v,L,R,crowd(v,5),0,0,nacreWaves,1);
  swarmWave(v,L,R,crowd(v,3),5,5,nacreWaves,2);
  svf(v,L,R,0,12,0);
  resonate(v,L,R,L,R,4,2);
  tone(v,L,R,8,10,1);
  const n=v.lite?3:6;
  for(let j=0;j<n;j++)tone(v,L,R,9+j,14+2*j,nacreGlint[j])
 }
};

// Vesper. Six singers with their own seat, entry, vibrato and drift, two basses
// below and two trebles above. The voices and their breath pass through the
// same five vowel resonances, tuned apart on the left and right.
// Rows: oo, oh, ah, eh, ee.
const vowelHz=Float64Array.from([
 325,740,2500,3400,4700, 440,850,2600,3450,4800, 740,1190,2800,3650,4950,
 470,1880,2700,3700,5050, 330,2280,3050,3900,5300]);
const vowelGain=Float64Array.from([
 1,.42,.12,.10,.05, 1,.68,.22,.17,.08, 1,.86,.62,.52,.30,
 .95,.86,.80,.62,.38, .9,1.05,1.05,.82,.5]);
const vowelQ=Float64Array.from([4.2,7.5,12,12,11]);
silkPatch.vesper={
 fx:[.86,.2,.22,.08,0],drift:1.2,
 shape(v){
  const t=v.time,b=v.brightness,m=v.motion,k=v.k,vel=v.velocity;
  const late=1-Math.exp(-.6*t);
  // Two halves of the choir wander between vowels on their own paths.
  const walk=.34*m,base=.92*b+.13*(vel-.55);
  const left=4*clip(base+walk*(.75*sine(.083*t+v.spin)+.35*sine(.19*t+.2))),right=4*clip(base+walk*(.75*sine(.071*t+v.spin+.3)+.35*sine(.17*t+.6)));
  const lx=Math.min(3,left|0),rx=Math.min(3,right|0),lf=left-lx,rf=right-rx,effort=.22+.98*vel*vel;
  for(let j=0;j<5;j++){
   const p=5*lx+j,q=5*rx+j;
   let l=vowelHz[p]+lf*(vowelHz[p+5]-vowelHz[p]),r=vowelHz[q]+rf*(vowelHz[q+5]-vowelHz[q]);
   // Singers raise the first resonance to meet a high note.
   if(j===0){l=Math.max(l,v.hz*1.02);r=Math.max(r,v.hz*1.02)}
   if(j===1){l=Math.max(l,v.hz*2);r=Math.max(r,v.hz*2)}
   const top=j>1?effort*(.8+.2*late):1;
   setBand(j,l*(.965+.008*j),r*(1.035-.006*j),vowelQ[j],2.1*top*(vowelGain[p]+lf*(vowelGain[p+5]-vowelGain[p])),2.1*top*(vowelGain[q]+rf*(vowelGain[q+5]-vowelGain[q])))
  }
  const breath=.16+.75*b*b;setBand(5,8600,9300,.8,breath,breath);
  const start=Math.exp(-9*t);
  k[0]=(.055+.04*b)*(1.2-.5*vel)*(1+.3*m*v.lfo)+.16*start*(.2+.8*vel);
  k[1]=.15;k[2]=0
 },
 // Everyone enters, scoops up to the note and finds a vibrato separately.
 group(v,n,from,width){
  const t=v.time,m=v.motion;
  for(let j=0;j<n;j++){
   const a=from+j,u=wrap(a*.618034+v.spin),wake=clip((t-.22-.45*u)*1.7);
   playCents[j]=width*swarmShape[n][3*j]
    +(4+17*m)*v.vibrato*wake*sine((4.75+.95*u)*t+u)
    +(1.5+7*m)*sine((.13+.09*u)*t+a*.37)
    -(t<1.6?26*Math.exp(-(7+5*u)*t):0);
   playGain[j]=(t<1.6?1-Math.exp(-t*(26-17*u)):1)*(1+(.08+.2*m)*sine((.21+.17*u)*t+a*.29))
  }
 },
 render(v,L,R){
  const t=v.time,A=busA,B=busB,p=silkPatch.vesper;A.fill(0);B.fill(0);
  let n=crowd(v,6);p.group(v,n,0,5.5);const even=2**(-(Math.max(48,v.note)-60)/21);players(v,A,B,n,0,0,1,.5*even);
  p.group(v,2,6,2);players(v,A,B,2,6,12,.5,.34*even*clip((v.note-40)/12));
  if(!v.lite)players(v,A,B,2,8,16,2,even*(.03+.17*v.brightness)*(1-Math.exp(-.5*t))*clip((90-v.note)/12));
  hissInto(v,A,0);hissInto(v,B,0);
  resonate(v,A,B,L,R,24,6);
  tone(v,L,R,12,1,1)
 }
};

// Moiré. Eight players at separate desks, celli an octave below and violins an
// octave above. Bow noise follows the hand. The wooden body keeps its own
// resonances whatever note is played.
silkPatch.moire={
 fx:[.6,.1,.2,.1,0],drift:1.2,
 shape(v){
  const t=v.time,b=bow(v.brightness,.49,.58),m=bow(v.motion,.61,.53),k=v.k,vel=v.velocity;
  const bite=Math.exp(-t*(7+7*vel)),open=1-Math.exp(-1.9*t),slow=1-Math.exp(-.45*t);
  k[0]=Math.min(17000,(420+1.5*v.hz+(700+11500*b*b+3000*b)*(.2+.95*vel*vel)*(.4+.6*clip(2*m))*(.55*open+.35*slow+1.1*bite*vel))*2**(.3*m*v.slow));k[1]=.62;
  // Low Motion bows over the fingerboard: darker and stiller.
  k[2]=.44;
  const tremble=clip((m-.55)*2.2),bright=.4+.9*b+.9*tremble*b;
  k[3]=(.02+.05*b)*(.45+.5*vel)*(1+1.6*tremble)+.27*bite*vel*(.35+b);
  k[4]=.11;k[5]=0;
  setBand(0,265,292,3.2,.5,.5);setBand(1,455,512,3.6,.55,.55);
  setBand(2,1120,980,3,.35,.35);setBand(3,2550,2950,1.5,bright,bright);
  const silver=.25+2.2*b*b;setBand(4,6800,7700,.9,silver,silver)
 },
 desk(v,n,from,width){
  const t=v.time,m=bow(v.motion,.61,.53),still=clip(.12+1.6*m),tremble=clip((m-.55)*2.2);
  for(let j=0;j<n;j++){
   const a=from+j,u=wrap(a*.618034+v.spin*.7),wake=clip((t-.12-.3*u)*2.2);
   playCents[j]=width*swarmShape[n][3*j]
    +still*15*v.vibrato*wake*(1+.35*sine(.31*t+u))*sine((5.1+1.1*u)*t+u)
    +(2.4+5*m)*sine((.17+.11*u)*t+a*.37)
    -(t<1.2?14*Math.exp(-(11+8*u)*t):0);
   // Unmeasured tremolo: each hand turns the bow at its own speed.
   const stroke=tremble?1-tremble*(1-Math.sqrt(Math.abs(sine((5.3+1.5*u)*t+a*.23))))*.95:1;
   playGain[j]=(t<1.2?1-Math.exp(-t*(34-22*u)):1)*stroke*(1+(.07+.16*m)*sine((.27+.2*u)*t+a*.31))
  }
 },
 render(v,L,R){
  const A=busA,B=busB,b=bow(v.brightness,.49,.58),p=silkPatch.moire;A.fill(0);B.fill(0);
  const n=crowd(v,7),even=2**(-Math.max(0,v.note-60)/42);p.desk(v,n,0,6);players(v,A,B,n,0,0,1,.5*even);
  p.desk(v,2,7,2);players(v,A,B,2,7,14,.5,.3*clip((v.note-42)/14));
  p.desk(v,2,9,2.5);if(!v.lite)players(v,A,B,2,9,18,2,even*(.04+.28*b)*(1-Math.exp(-1.1*v.time)));
  hissInto(v,A,3);hissInto(v,B,3);
  svf(v,A,B,22,0,0);
  pour(v,A,B,L,R,2);
  resonate(v,A,B,L,R,26,5);
  tone(v,L,R,12,4,1)
 }
};

// Sirocco. Separate turbulence on each side excites narrow openings tuned to
// the note and its overtones. Two of them wander and whistle when a gust
// arrives. A bottle tone underneath keeps chords clear. The second version
// blows a steady pipe with a closed end, which sounds only the odd harmonics.
const windScale=9000*sampleRate/48000;
// Two time scales of pressure, updated once per span and scaled for the same
// average strength at every sample rate.
const gustPole=Math.exp(-SPAN/(.37*sampleRate)),eddyPole=Math.exp(-SPAN/(.041*sampleRate));
const gustGain=Math.sqrt(3*(1-gustPole*gustPole)),eddyGain=Math.sqrt(3*(1-eddyPole*eddyPole));
const windOver=Float64Array.from([3,4,5,6,8,6,5,4]);
function windStep(v,s){
 const z=v.st;
 z[s]=z[s]*gustPole+gustGain*roam(v);z[s+1]=z[s+1]*eddyPole+eddyGain*roam(v);
 return clip(.42*z[s]+.12*z[s+1],-.95,1.3)
}
// White noise through a band of quality q has power f/q. Undo that.
function windBand(j,l,r,q,gl,gr){setBand(j,l,r,q,gl*Math.sqrt(windScale*q/l),gr*Math.sqrt(windScale*q/r))}
// Glide between neighbouring overtones, resting on each.
function windSing(x){
 const i=Math.floor(x),f=x-i,a=windOver[i&7],b=windOver[i+1&7],s=clip((f-.55)/.45);
 return a+(b-a)*s*s*(3-2*s)
}
// Level of the pipe tone, the whistles and the sand, speed of the attack, and
// the two harmonics the pipe adds.
const windForms=[
 {tone:1,song:1,sand:1,speak:0,second:2,third:3},
 {tone:2.6,song:.12,sand:.35,speak:9,second:3,third:5}
];
silkPatch.sirocco={
 fx:[.8,.3,.12,.22,0],drift:2.2,
 begin(v){for(let j=0;j<4;j++)v.st[j]=roam(v)*.5},
 shape(v){
  const t=v.time,b=v.brightness,m=v.motion,k=v.k,vel=v.velocity,hz=v.w0*sampleRate;
  const a=1.35*windStep(v,0)*m,c=1.35*windStep(v,2)*m,l=Math.max(.05,1+a),r=Math.max(.05,1+c),both=.5*(l+r);
  const puff=Math.exp(-11*t),late=1-Math.exp(-.8*t);
  const q=34+70*b,pipe=windForms[v.form],speak=pipe.speak?pipe.tone*(1-Math.exp(-pipe.speak*t)):1;
  windBand(0,hz*(1-.002+.006*a),hz*(1+.002+.006*c),q,.19*l,.19*r);
  windBand(1,pipe.second*hz*(1+.012*c),pipe.second*hz*(1-.012*a),q*1.2,(.05+.07*b)*l*l,(.05+.07*b)*r*r);
  // Whistles rise with the square of the pressure.
  const song=(.3+1.1*m)*(.018+.15*b)*(.25+1.05*vel*vel)*late*pipe.song,pace=.12+.42*m;
  const one=hz*windSing(pace*t+8*v.spin)*(1+.01*a),two=hz*windSing(pace*.83*t+8*v.spin+3.4)*(1-.01*c);
  windBand(2,one,two,90+90*b,song*l*l*l,song*r*r*r);
  windBand(3,two*1.5,one*1.5,90+90*b,.4*song*r*r*r,.4*song*l*l*l);
  // The open land behind: a low moving roar and dry sand.
  windBand(4,380*2**(.6*b+.9*a),410*2**(.6*b+.9*c),1.3,.045*l,.045*r);
  const sand=((.5+.8*m)*(.012+.075*b*b)*(.3+.9*vel*vel)+.16*puff*vel*b)*pipe.sand;
  windBand(5,6400*2**(.5*a),7300*2**(.5*c),.8,sand*l*l,sand*r*r);
  k[0]=1;k[1]=.38*both*(1-.35*puff)*speak;k[2]=0;
  k[3]=.082*l*speak;k[4]=-.9;k[5]=.082*r*speak;k[6]=.9;
  k[7]=(.03+.13*b)*l*(.2+1.1*vel*vel)*speak;k[8]=-.7;k[9]=(.02+.12*b)*r*(.1+1.2*vel*vel)*speak;k[10]=.7
 },
 render(v,L,R){
  const A=busA,B=busB,pipe=windForms[v.form];A.fill(0);B.fill(0);
  hissInto(v,A,0);hissInto(v,B,0);
  resonate(v,A,B,L,R,8,6);
  tone(v,L,R,0,1,1);tone(v,L,R,1,3,1.0021);tone(v,L,R,2,5,.9979);
  tone(v,L,R,3,7,pipe.second*1.001);tone(v,L,R,4,9,pipe.third*.999)
 }
};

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
  const fast=clip((bow(motion,.43,.62)-.46)/.28);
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
// Orbit. Nine tone wheels with contact click and percussion, through a tube
// stage into a crossover. The horn is heard by two microphones: its distance to
// each changes pitch, level and tone. The drum below turns at its own speed.
const wheelRatio=Float64Array.from([.5,1.5,1,2,3,4,5,6,8]);
const wheelMild=Float64Array.from([.5,.24,.8,.3,.12,.04,0,0,0]),wheelFull=Float64Array.from([.62,.42,.72,.56,.46,.4,.22,.26,.34]);
const hornLength=Math.floor(.0008*sampleRate)+2;
silkPatch.orbit={
 fx:[.34,0,.12,.16,0],drift:.2,
 begin(v){v.st.fill(0)},
 shape(v){
  const t=v.time,b=bow(v.brightness,.54,.58),m=bow(v.motion,.43,.62),k=v.k,vel=v.velocity,c=v.cabinet;
  const strike=(.75*vel*Math.exp(-5.5*t)+.1*Math.exp(-1.4*t))*(1-.35*b);
  for(let j=0;j<9;j++)k[j]=wheelMild[j]+(wheelFull[j]-wheelMild[j])*b+(j===4?strike:j===3?.25*strike:0);
  // Harder playing and brighter registration push the tubes.
  k[9]=(.35+1.5*b*vel+2.6*vel*vel*vel)*2**(-Math.max(0,v.note-60)/20);
  k[10]=.85*vel*(.35+b)*Math.exp(-190*t);
  const deep=.6+.4*clip(2*m),h=c.hornPhase,d=c.drumPhase,far=.00037*sampleRate*deep;
  const hl=sine(h),hr=sine(h+.36),dl=sine(d),dr=sine(d+.4);
  k[11]=.0004*sampleRate+far*hl;k[12]=.0004*sampleRate+far*hr;
  k[13]=1-.52*deep*hl;k[14]=1-.52*deep*hr;
  k[15]=1-.34*deep*dl;k[16]=1-.34*deep*dr;
  // Off the axis the horn is darker.
  k[17]=cutoff(5200-3600*deep*hl);k[18]=cutoff(5200-3600*deep*hr);
  k[19]=.0015*(1+2*b)
 },
 render(v,L,R){
  const X=busA,N=busB,ph=v.ph,k=v.k,q=v.q,z=v.st;X.fill(0);N.fill(0);
  for(let j=0;j<9;j++){
   let g=q[j],p=ph[j],w=v.w0*wheelRatio[j];const dg=(k[j]-g)*spanStep;
   // The highest wheels fold back an octave, as on the instrument.
   while(w*sampleRate>6200)w*=.5;
   if(!g&&!dg)continue;
   for(let i=0;i<SPAN;i++){
    p+=w;if(p>=1)p-=1;g+=dg;
    const t=p*4096,x=t|0;X[i]+=g*(sineTable[2*x]+(t-x)*sineTable[2*x+1])
   }
   ph[j]=p
  }
  hissInto(v,N,10);hissInto(v,N,19);
  let dv=q[9],tl=q[11],tr=q[12],al=q[13],ar=q[14],bl=q[15],br=q[16],cl=q[17],cr=q[18];
  const dd=(k[9]-dv)*spanStep,el=(k[11]-tl)*spanStep,er=(k[12]-tr)*spanStep,fl=(k[13]-al)*spanStep,fr=(k[14]-ar)*spanStep,
   gl=(k[15]-bl)*spanStep,gr=(k[16]-br)*spanStep,ul=(k[17]-cl)*spanStep,ur=(k[18]-cr)*spanStep;
  const split=cutoff(720),fixed=cutoff(7600),n=hornLength;
  let at=z[80]|0,low=z[81],low2=z[82],hl=z[83],hr=z[84],dc=z[85],click=z[86],hl2=z[87],hr2=z[88];
  for(let i=0;i<SPAN;i++){
   dv+=dd;tl+=el;tr+=er;al+=fl;ar+=fr;bl+=gl;br+=gr;cl+=ul;cr+=ur;
   click+=.35*(N[i]-click);
   const a=dv*.8*(X[i]+N[i]-click*.4)+.32;
   let y=1.45*(a/Math.sqrt(1+a*a)-.30478)/(.35+.5*dv);
   dc+=.0008*(y-dc);y-=dc;
   low+=split*(y-low);low2+=split*(low-low2);
   z[at]=y-low2;
   let x=at-tl;if(x<0)x+=n;let j=x|0,e=j+1===n?0:j+1;const l=z[j]+(x-j)*(z[e]-z[j]);
   x=at-tr;if(x<0)x+=n;j=x|0;e=j+1===n?0:j+1;const r=z[j]+(x-j)*(z[e]-z[j]);
   at=at+1===n?0:at+1;
   hl+=cl*(l-hl);hr+=cr*(r-hr);hl2+=fixed*(hl-hl2);hr2+=fixed*(hr-hr2);
   L[i]+=bl*low2+al*(hl2+.14*hr2);R[i]+=br*low2+ar*(hr2+.14*hl2)
  }
  z[80]=at;z[81]=low;z[82]=low2;z[83]=hl;z[84]=hr;z[85]=dc;z[86]=click;z[87]=hl2;z[88]=hr2
 }
};

// Lumen. Fourteen crystal modes over a soft hum. Low modes are in tune, high
// ones stretch away, and three of them bloom after the strike. A soft mallet
// wakes only the lowest few. A hard one wakes them all.
const lumenRatio=Float64Array.from([1,2,3.003,.5,4.02,5.43,6.06,8.18,9.72,11.3,13.4,16.1,18.7,22.3]);
const lumenGain=Float64Array.from([1,.42,.27,.13,.36,.2,.24,.22,.15,.17,.13,.12,.09,.07]);
const lumenLife=Float64Array.from([2.6,2.2,1.9,2.4,1.5,.8,1.25,.95,.5,.7,.42,.5,.26,.3]);
const lumenLate=Float64Array.from([0,0,1,1,0,0,1,0,0,1,0,0,0,0]);
// Ceramic is a short, dry tap. Metal rings longer and its upper modes are wider apart.
// hard scales the mallet. Modes marked root ignore Brightness.
const lumenForms=[
 {ratio:lumenRatio,gain:lumenGain,life:lumenLife,late:lumenLate,root:[1,1,0,1],hard:1},
 {ratio:Float64Array.from([1,2.72,4.65,5.82,7.16,9.74]),gain:Float64Array.from([1,.34,.3,.22,.2,.14]),
  life:Float64Array.from([.34,.2,.15,.12,.09,.07]),late:new Float64Array(6),root:[1],hard:.8},
 {ratio:Float64Array.from([1,2.004,3.94,5.38,8.21,10.7,13.9,17.3]),gain:Float64Array.from([1,.24,.5,.34,.3,.24,.18,.12]),
  life:Float64Array.from([3.6,2.4,2.2,1.5,1.2,.8,.6,.4]),late:Float64Array.from([0,1,0,0,0,0,0,0]),root:[1,1],hard:1.2}
];
silkPatch.lumen={
 fx:[.62,.5,.16,.3,0],drift:.6,
 begin(v){
  const z=v.st,{gain,hard:mallet}=lumenForms[v.form],hard=clip(.18+.82*v.velocity,0,1.2)*mallet;
  for(let j=0;j<gain.length;j++){v.ph[j]=0;z[6*j+1]=gain[j]*hard**(.45*j)}
 },
 shape(v){
  const t=v.time,b=v.brightness,m=v.motion,k=v.k,vel=v.velocity;
  const rise=1-Math.exp(-3.2*t),key=2**((69-v.note)/30),high=2**(-Math.max(0,v.note-74)/12);
  const {life,late,root,hard}=lumenForms[v.form];
  for(let j=0;j<life.length;j++){
   const upper=root[j]?1:(.22+1.5*b)*(1+.3*vel)*high;
   modeGain[j]=.5*upper*(late[j]?.3+.9*rise:1);
   modeLife[j]=life[j]*key*(.55+.5*vel)*(j<2?1:.45+1.1*b);
   modeBeat[j]=(.12+1.9*m)*(.32+.17*((j*5)%7));
   modeLean[j]=(.12+.5*m)*(j?1:.3)*rise*sine((.09+.023*((j*3)%8))*t+j*.382+v.spin)
  }
  // The mallet: a dull knock when soft, a glassy tick when hard.
  k[0]=(.09+.75*b*vel)*vel*Math.exp(-t*(90+160*vel));
  k[1]=(900+2600*b+6200*vel*vel*(.4+b))*hard;k[2]=1.3
 },
 render(v,L,R){
  const {ratio}=lumenForms[v.form];ringing(v,L,R,v.lite?Math.min(8,ratio.length):ratio.length,0,ratio,.7);
  if(v.time<.25){
   const A=busA,B=busB;A.fill(0);B.fill(0);
   hissInto(v,A,0);for(let i=0;i<SPAN;i++)B[i]=A[i]*.8;hissInto(v,B,0);
   svf(v,A,B,84,1,1);
   for(let i=0;i<SPAN;i++){L[i]+=A[i];R[i]+=B[i]}
  }
 }
};

// Pewter. A tuned steel pan: root, octave and twelfth ring clearly, the rest of
// the shell answers a moment later. Each blow lands in a new place. Motion
// follows the first blow with a roll that slows down and softens.
const pewterRatio=Float64Array.from([1,2.001,2.997,4.03,5.17,5.94,7.23,8.9,10.7,12.6,15.2,18.1]);
const pewterGain=Float64Array.from([1,.62,.4,.2,.2,.17,.16,.15,.12,.11,.09,.07]);
const pewterLife=Float64Array.from([1.5,1.25,1,.8,.62,.7,.5,.55,.4,.42,.3,.26]);
// Three more bodies from the bending modes of simple shapes. A bar held at its
// ends rings at 1, 4, 9 and so on. A plate adds the squares of its waves along
// both sides, so aspect sets the overtones. loss is how fast the material tires.
function pewterBody(aspect,loss,tilt){
 const modes=[];
 for(let x=1;x<=(aspect?5:4);x++)for(let y=1;y<=(aspect?5:1);y++)
  modes.push({x,y:aspect?y:0,ratio:(x*x+(y*aspect)**2)/(1+aspect*aspect)});
 modes.sort((a,b)=>a.ratio-b.ratio).splice(12);
 return {ratio:Float64Array.from(modes,m=>m.ratio),gain:Float64Array.from(modes,(m,j)=>(j?.62:1)*m.ratio**-tilt),
  life:Float64Array.from(modes,m=>1/(loss*(1+.46*(m.ratio-1)))),
  // A blow on a still line of the plate barely wakes that mode.
  reach:(j,spot)=>Math.abs(sine(.5*modes[j].x*(.12+.34*spot))*(aspect?sine(.5*modes[j].y*.37):1))}
}
const pewterForms=[
 // Where the hand lands on the pan decides which modes it finds.
 {ratio:pewterRatio,gain:pewterGain,life:pewterLife,reach:(j,spot)=>.55+.6*Math.abs(sine(.21*(j+1)*(.35+spot)))},
 pewterBody(0,3.2,.3),pewterBody(1.6,1.25,.45),pewterBody(1.15,.8,.35)
];
function pewterBlow(v,force){
 const z=v.st,spot=.5+.5*roam(v),hard=clip(.25+.75*force*(.55+.6*v.brightness),0,1.25);
 const {gain,reach}=pewterForms[v.form];
 for(let j=0;j<gain.length;j++){
  const where=j<1?1:reach(j,spot);
  z[6*j+1]+=force*gain[j]*where*hard**(.38*j)
 }
 v.ph[20]=v.time;v.ph[21]=force;v.ph[22]=1.4*spot-.7
}
silkPatch.pewter={
 fx:[.5,.22,.14,.26,0],drift:.5,
 begin(v){
  v.time=0;for(let j=0;j<12;j++)v.ph[j]=0;
  pewterBlow(v,.25+.75*v.velocity);
  // Next blow, its spacing and its strength.
  v.ph[24]=.13+.1*(1-v.slot[1]);v.ph[25]=.085;v.ph[26]=.72*(.25+.75*v.velocity)
 },
 shape(v){
  const t=v.time,b=v.brightness,m=v.motion,k=v.k,vel=v.velocity,ph=v.ph;
  if(!v.end&&m>.02&&t>=ph[24]&&ph[26]>.03){
   pewterBlow(v,ph[26]*Math.sqrt(m)*(.82+.18*roam(v)));
   ph[25]*=1.075-.045*m;ph[26]*=.86+.09*m;
   ph[24]=t+ph[25]*(2.1-1.1*m)*(1+.12*roam(v))
  }
  const since=t-ph[20],hit=Math.exp(-since*(150+110*b)),bloom=1-Math.exp(-7*since),key=2**((66-v.note)/28);
  const {life}=pewterForms[v.form];
  for(let j=0;j<life.length;j++){
   const halo=j<3?1:(.1+2.4*b)*2**(-Math.max(0,v.note-76)/14)*(.45+.75*(1-Math.exp(-5*t)))*(.7+.3*bloom);
   modeGain[j]=.5*halo*(j===1||j===2?.7+.6*b:1);
   modeLife[j]=life[j]*key*(.75+.35*vel)*(j<3?1:.4+1.15*b);
   modeBeat[j]=(.5+.9*m)*(.28+.31*((j*5)%7));
   modeLean[j]=(j?.38:.1)*sine((.17+.05*((j*3)%5))*t+j*.382+v.spin)+(j?.3:.12)*ph[22]*(j&1?1:.5)
  }
  k[0]=(.12+.62*b)*ph[21]*hit;k[1]=1;
  k[2]=420+2100*b+3800*ph[21]*b;k[3]=1.1
 },
 render(v,L,R){
  const {ratio}=pewterForms[v.form];ringing(v,L,R,v.lite?Math.min(8,ratio.length):ratio.length,0,ratio,.6);
  const A=busA,B=busB,side=v.ph[22]*.6;A.fill(0);
  hissInto(v,A,0);for(let i=0;i<SPAN;i++){B[i]=A[i]*(1+side);A[i]*=1-side}
  svf(v,A,B,76,2,1);
  for(let i=0;i<SPAN;i++){L[i]+=A[i];R[i]+=B[i]}
 }
};
