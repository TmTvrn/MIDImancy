// Atmospheres: pads, strings, choir, organ and bells.
// Halo. Seven drifting saws open through a saturating ladder over a pure low
// octave. A second, thinner stack an octave up fades in behind the bloom, so a
// held chord keeps unfolding for several seconds.
silkPatch.halo={
 fx:[.62,.34,.55,.12,0],drift:2.4,
 shape(v){
  const t=v.time,b=v.brightness,m=v.motion,k=v.k;
  const bloom=1-Math.exp(-1.15*t),late=1-Math.exp(-.45*t);
  k[0]=7+17*m;k[1]=.94;k[2]=.5;
  k[3]=10+20*m;k[4]=1;k[5]=(.05+.24*b)*late;
  // Keep low notes open and stop high notes from turning brittle.
  k[6]=Math.min(15500,(320+v.hz*1.8+(1500+11500*b*b)*bloom*(.5+.5*v.velocity))*2**(.5*m*v.slow+.3*m*v.lfo));
  k[7]=.35+.55*m;k[8]=.8;
  k[9]=.3;k[10]=0;
  k[11]=.012+.05*b*late
 },
 render(v,L,R){
  swarm(v,L,R,crowd(v,7),0,0,1);
  swarm(v,L,R,crowd(v,5),8,3,2);
  busA.fill(0);hissInto(v,busA,11);
  for(let i=0;i<SPAN;i++){L[i]+=busA[i];R[i]-=busA[i]}
  moog(v,L,R,0,6);
  tone(v,L,R,14,9,1)
 }
};
