// Silk audition scores. Time values in the score helpers are sixteenths.
// An optional sixth field carries per-note expression. The seventh and eighth
// fields let the showcase change instruments without changing the V4 draft.
const silkScenes=[
 [0,'The atrium','Halo  ·  Opal'],
 [4,'The first carriage','Atlas  ·  Cedar'],
 [8,'Beyond the river','Ember'],
 [12,'Glass tunnels','Vesper  ·  Opal'],
 [16,'The engine room','Jet'],
 [20,'The brass bridge','Copper  ·  Cedar'],
 [24,'Above the clouds','Ember  ·  Copper'],
 [28,'Last light','Vesper  ·  Halo']
];
const astralScenes=[
 [0,'The Listening Tree','Mistral · Sitara'],
 [4,'Roots','Caldera · Terrarium'],
 [8,'The reply','Tachyon · Mycelium'],
 [12,'Inside the seed','Vesper · Reverse tape'],
 [14,'Canopy','Mistral · Caldera'],
 [18,'Second wind','Sitara · Helix'],
 [20,'Afterimage','Nacre · Mistral']
];
const silkDefaults=[50,75,70,80,65,55];
// Devices that cannot render a full chord in time play fewer unison voices and
// skip the shimmer. A few milliseconds of typical voice arithmetic decide it
// the first time audio starts. WAV exports always use the full engine.
let silkSlow=null;
function voiceSpeed(){
 let best=Infinity,sum=0;
 for(let r=0;r<5;r++){
  const t=performance.now();let a=.1,b=0,c=0,p=0;
  for(let i=0;i<120000;i++){p+=.0071;if(p>=1)p-=1;let u=(2*p-1-1.2*c)*.8;u/=Math.sqrt(1+u*u);a+=.2*(u-a);b+=.2*(a-b);c+=.2*(b-c)}
  sum+=c;best=Math.min(best,performance.now()-t)
 }
 return sum===Infinity?0:best
}
function slowDevice(fresh=false){
 if(silkSlow===null||fresh)silkSlow=typeof performance!=='undefined'&&voiceSpeed()>7.5;
 return silkSlow
}
function silkOptions(notes,bpm,duration,silk,oneShot=true){
 return {silkSolo:true,bpm,duration,once:oneShot,silk,
  notes:notes.sort((a,b)=>a[0]-b[0]),auto:false,held:silkDefaults.slice(),
  curves:silkDefaults.map(x=>[[0,x],[duration,x]])}
}
function silkPhrase(id,mode,settings){
 const p=silkBank.find(q=>q.id===id);
 if(!p)throw Error('Unknown Silk instrument');
 if(mode==='song')return silkShow(settings);
 if(mode==='astral')return astralShow(settings);
 const events=[];
 function add(t,d,pitch,velocity,shape){
  events.push([Math.round(120*t),Math.round(120*d),pitch,velocity,0,shape||null,id])
 }
 function chord(t,d,pitches,v,roll=.07){
  pitches.forEach((n,i)=>add(t+roll*i,d-i*roll,n,v-i*2))
 }
 let duration=22;
 if(mode==='compare'){
  const root=p.family==='Bass'?38:p.home===4||p.home===1?60:69;
  for(const [t,d,n,v] of [[0,3,0,89],[3,1,2,68],[4,4,4,91],[9,1,7,69],[10,3,9,94],[13,1,7,77],[14,2,4,76],[16,4,2,85],[21,2,-3,74],[23,3,-1,78],[26,6,0,86]])add(t,d,root+n,v);
  // The last note ends near 4.8 s. The rest is room for the hall to fall silent.
  duration=16+2/3
 }else if(mode==='touch'){
  for(let i=0;i<6;i++)add(i*12,7,p.family==='Bass'?38:p.oct===3?60:69,20+i*20);
  duration=21
 }else switch(p.phrase||id){
  case 'ember':
   add(0,4,64,78,{bend:-22});add(4,3,69,91,{glide:.079});
   add(7,1,71,79);add(8,10,73,94,{glide:.048,vib:1.45});add(20,2,76,82);
   add(22,3,78,94);add(25,2,76,82);add(27,5,73,89,{glide:.055});
   add(32,6,71,87,{glide:.095});add(38,1.65,69,73);add(40,6,66,86);
   add(48,2,64,71);add(50,3,68,78);add(53,9,69,90,{vib:1.38,throw:.39});
   break;
  case 'atlas':case 'jet':{
   const move=id==='jet'?2:0;
   const bass=[[0,4.8,38,91],[6,1,50,78],[7,1.5,38,80],[10,2.8,45,89],
    [13,1,48,71],[14,2,49,85],[16,5.7,50,96],[22,1,45,68],[24,3.6,38,79],
    [28,1,36,74],[30,2,35,83],[32,6,31,91],[38,2,38,78],[40,1.5,43,92],
    [43,2,45,85],[46,1,43,72],[48,3,33,94],[51,3,40,87],[54,2,45,90],
    [56,6.5,38,97]];
   for(const [t,d,n,v] of bass)add(t,d,n+move,v,{glide:t===16?.11:t===56?.068:.035,bend:t===0?-35:0});
   duration=18;break
  }
  case 'halo':
   chord(0,21,[45,52,59,64,73],72,.35);chord(22,14,[42,52,57,61,68],70,.22);
   chord(37,12,[38,54,57,64,69],76,.16);chord(50,16,[40,52,59,64,68],74,.22);
   add(56,9,71,67);duration=24;break;
  case 'opal':
   chord(0,10,[43,54,57,59,62],75,.11);add(7,4,69,68);add(10,2,71,78);
   chord(13,9,[42,52,57,61,64],84,.06);add(20,2,69,79);add(22,4,73,88);
   chord(26,5,[47,54,57,62],73);add(31,2,66,64);
   chord(33,9,[40,55,59,62,66],80,.18);add(42,1.5,71,76);add(44,3,69,65);
   chord(46,6,[45,55,59,62],72);chord(52,11,[38,54,57,64,71],86,.4);
   break;
  case 'copper':
   chord(0,3.6,[50,57,66],88);chord(6,1.5,[52,59,67],83);
   chord(9,5.5,[54,61,69],90);chord(16,8,[55,62,71],85);
   add(24,2,74,95);add(26,2,71,87);add(28,2.8,69,83);
   chord(32,3,[57,64,73],80);chord(36,3,[54,61,69],75);
   chord(40,6,[52,59,67],87);chord(48,2,[49,57,64],84);
   chord(51,10,[50,57,66,74],88,.04);break;
  case 'pluck':
   [[50,57,64,66,69,78,76,69],[47,54,62,66,69,74,69,66],
    [43,54,59,62,69,71,74,66],[45,52,59,62,64,69,71,74]].forEach((row,i)=>{
     row.forEach((n,j)=>add(16*i+j*2+(j%2?.11:0),5.7,n,[79,65,72,77,87,80,71,68][j],j===7?{throw:.15}:null))
   });break;
  case 'vesper':
   chord(0,18,[47,54,62,66],77,.26);chord(19,14,[43,55,59,62,69],72,.17);
   chord(33,14,[45,52,59,64],78,.31);chord(48,16,[38,54,57,64,69],74,.21);
   duration=24;break;
  // Echo tails here need two clear beats to fall below -60 dBFS before the export fade.
  case 'mycelium':{
   const bars=[
    [[0,1,50,82],[1,1,50,72],[2,2,62,102,{glide:.05}],[4,1,51,78],[5,1,54,96],[6,2,57,104,{glide:.055}],[8,1,50,76],[9,1,62,98],[10,1,58,86],[11,1,57,90],[12,2,54,102,{glide:.045}],[14,2,51,88]],
    [[0,1,51,82],[1,1,51,74],[2,2,63,102,{glide:.05}],[4,1,55,80],[5,1,58,96],[6,2,62,104,{glide:.055}],[8,1,51,76],[9,1,63,98],[10,1,62,88],[11,1,58,92],[12,2,55,100,{glide:.045}],[14,2,51,86]],
    [[0,1,55,84],[1,1,55,74],[2,2,67,102,{glide:.05}],[4,1,58,80],[5,1,62,98],[6,2,66,104,{glide:.055}],[8,1,55,78],[9,1,67,98],[10,1,66,88],[11,1,62,92],[12,2,58,100,{glide:.045}],[14,2,55,88]],
    [[0,1,57,84],[1,1,58,76],[2,2,61,102,{glide:.05}],[4,1,64,82],[5,1,67,98],[6,2,70,104,{glide:.055}],[8,1,69,80],[9,1,67,96],[10,1,64,86],[11,1,61,92],[12,2,58,100,{glide:.05}],[14,2,62,96,{throw:.38}]]
   ];
   bars.forEach((row,r)=>{for(const [t,d,n,v,s] of row)add(r*16+t,d*.88,n,v,s)});
   duration=20;break
  }
  case 'tachyon':{
   const seq=[
    [0,2,62,86],[2,1,63,76],[3,3,66,96,{glide:.04}],[6,2,69,90],[8,4,70,100,{glide:.055}],
    [12,2,69,84],[14,2,66,88],[16,3,67,92],[19,1,70,80],[20,4,74,98,{glide:.05,throw:.35}],
    [24,2,70,86],[26,2,69,84],[28,4,66,90,{throw:.35}],
    [32,2,74,92],[34,1,75,80],[35,3,78,100,{glide:.045}],[38,2,74,88],[40,4,70,96,{glide:.05}],
    [44,2,69,86],[46,2,67,84],[48,3,73,96],[51,1,76,84],[52,4,79,102,{glide:.05,throw:.4}],
    [56,2,74,88],[58,2,70,84],[60,4,62,94,{throw:.48}]
   ];
   for(const [t,d,n,v,s] of seq)add(t,d,n,v,s);
   duration=20;break
  }
  case 'helix':{
   // Polymetric 3-note cell across a voice-led D -> EbMaj7 -> Gm -> A7b9 cycle.
   const pools=[[62,66,69,74,78],[63,67,70,74,79],[62,67,70,74,78],[61,64,67,70,76]];
   for(let i=0;i<32;i++){
    const pool=pools[i>>3],step=(i%3)+(Math.floor(i/3)%2?2:0);
    const n=pool[step%pool.length]+(i===31?-12:0);
    add(i*2,.92,n,74+(i%3)*9,i%8===7?{throw:.38}:null)
   }
   duration=20;break
  }
  case 'sitara':{
   // Sthayi (lower Hijaz motif) into Antara (upper register climax & cadence).
   const raga=[
    [0,2,62,86],[2,2,66,80],[4,2,69,90],[6,1,70,74],[7,3,69,86],[10,2,66,80],[12,2,63,76],[14,2,62,84],
    [16,2,63,84],[18,2,67,80],[20,2,70,90],[22,2,74,92,{throw:.28}],[24,2,70,84],[26,2,67,78],[28,4,69,88],
    [32,2,69,88],[34,2,70,82],[36,2,74,94],[38,1,75,78],[39,3,78,96,{throw:.32}],[42,2,74,86],[44,2,70,82],[46,2,69,80],
    [48,2,73,88],[50,2,70,84],[52,2,69,86],[54,2,66,82],[56,2,63,78],[58,6,62,92,{throw:.45}]
   ];
   for(const [t,d,n,v,s] of raga)add(t,d*1.25,n,v,s);
   duration=19;break
  }
  case 'spring':
   for(const [t,d,n,v] of [[0,11,62,89],[7,4,69,72],[11,2,72,68],[13,8,76,86],[22,5,74,77],[28,10,67,91],[36,4,69,69],[41,14,62,87]])add(t,d,n,v);
   duration=17;break;
  case 'pewter':
   add(0,8,57,91);add(11,2,64,67);add(14,2,69,74);add(16,12,72,83);
   add(30,3,67,69);add(34,5,64,82);add(41,14,57,95);
   duration=17;break;
  case 'sirocco':
   chord(0,24,[50,57,64],78,1.7);chord(23,20,[48,55,62,69],69,1.1);
   chord(42,24,[50,57,65,76],74,1.9);duration=21;break;
  case 'terrarium':
   // Offbeat dub skanks with common-tone voice leading and syncopated echo throws.
   chord(2,1.6,[57,62,66,69],84,.035);chord(10,1.5,[57,62,66,69],80,.035);
   chord(18,1.7,[58,62,67,70],86,.035);chord(26,1.5,[58,62,63,67],82,.035);
   chord(34,1.6,[58,62,67,69],88,.035);chord(41,1.1,[58,62,67,69],74,.03);chord(44,1.5,[58,61,64,67],86,.035);
   chord(50,1.8,[57,62,66,69],90,.035);add(58,2,74,88,{throw:.65});
   duration=19;break;
 }
 if(mode==='solo'){
  const trim={nacre:0.944,moire:0.822,cedar:0.902,orbit:0.7,mistral:1.059,lumen:0.871,caldera:1.084,velour:0.989,ember:1.088,atlas:1.034,halo:.89,opal:.91,copper:.777,vesper:.955,jet:1.034,
   mycelium:.92,tachyon:.94,helix:.98,sitara:1.02,terrarium:.94,spring:1.5,sirocco:.91,pewter:1.47};
  for(const n of events)n[5]={...n[5],balance:trim[id]}
 }
 return silkOptions(events,p.astral&&mode==='solo'?112:100,duration,settings)
}
// Glasshouse Express • 32 bars, 100 BPM and 3.2 seconds of room decay.
function silkShow(settings){
 const notes=[];
 const voices={ember:0,opal:1,atlas:2,copper:3,halo:4,cedar:5,kit:6,vesper:4,jet:2};
 const keys={
  D:[38,54,57,59,64],A:[33,55,59,62,64],B:[35,54,57,62,64],
  G:[31,50,57,59,62],E:[40,55,59,62,64],F:[42,52,57,61,64],
  C:[36,52,55,59,62],Cs:[37,52,56,59,64],W:[33,52,59,61,66],
  L:[40,56,59,61,66],T:[35,54,57,61,64],K:[32,54,59,63,66],
  S:[38,54,57,61,64],H:[34,53,57,60,62],P:[41,53,57,60,67]
 };
 const chart=('D F G A B G E A D G F B H P C A B B G A D C G A L W Cs T W T L L').split(' ');
 let seed=73219;
 const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 function hit(id,bar,t,d,n,v,g=1,shape=null){
  const tick=Math.max(0,Math.round((bar*16+t)*120+rand()*8-4));
  notes.push([tick,Math.max(1,Math.round(d*120)),n,Math.round(v+rand()*4-2),voices[id],shape,id,g])
 }
 function melody(id,bar,lines,g=1){
  lines.forEach((row,i)=>{
   let t=0;
   for(const [note,d,v=82,shape=null,gate=.92] of row){
    if(note!=null)hit(id,bar+i,t,d*gate,note,v,g,shape);
    t+=d
   }
   if(t>16.001)throw Error('Silk phrase exceeds measure '+(bar+i))
  })
 }
 for(let b=0;b<32;b++){
  const [root,...ch]=keys[chart[b]],intro=b<4,breakdown=b>=12&&b<16,outro=b>=28;
  const stabs=(id,t,d,vel,g,roll=.06,ns=ch)=>ns.forEach((n,i)=>hit(id,b,t+i*roll,d-i*roll,n,vel-i*1.3,g));
  if(intro||breakdown||outro){
   if(b===31)continue;
   const choir=breakdown||b===28;
   const held=b===30?18:13.4;
   stabs(choir?'vesper':'halo',0,held,choir?71:76,choir?.65:.82,.12,[root+12,...ch.slice(1)]);
   hit('opal',b,0,13,root,79,.86);
   if(b===0){
    hit('halo',b,0,15,root,73,.9);
    stabs('opal',1,9,74,.71,.54)
   }else if(b===30){
    stabs('opal',.2,15,81,.91,.34);
    hit('halo',b,0,19,root,73,.79)
   }else if(b!==12){
    stabs('opal',breakdown?5:2.5,7,65,.66,.23)
   }
   if(b===3||b===15){
    for(let i=0;i<5;i++)hit('kit',b,[8,10,11,13,14.5][i],1,[50,48,47,45,41][i],47+5*i)
   }
   continue
  }
  const jet=b>=16&&b<20,brass=b>=20&&b<24,high=b>=24;
  const bass=jet?'jet':'atlas';
  function low(t,d,n,v,shape=null){hit(bass,b,t,d,n,v,jet?1.07:.96,shape)}
  if(jet){
   low(0,3.9,root,95);low(4,1,root+12,71);
   low(6,2.5,root+7,87);low(9,1,root,69);
   low(10.2,2.6,root+12,93);low(13.15,1.05,root+7,73);
   low(14.6,1.2,b%2?root+7:root,80)
  }else if(b===27){
   low(0,6,root,90);low(6,2,root+7,85);low(8,3,root+12,92)
  }else{
   low(0,b%2?5.6:4.4,root,92,{bend:-14});
   low(6,1.5,root+7,75);
   if(b%2===0)low(8,2,root,85);
   low(10,2.8,root+12,87,{glide:.048});
   if(b%2)low(14,1.4,root+7,71)
  }
  if(!jet&&b!==27){
   stabs('halo',0,12.8,58,high?.75:.57,.075,[ch[0],ch[2],ch[3]])
  }
  if(jet){
   stabs('opal',3,1.6,68,.66);stabs('opal',11,1.95,76,.72)
  }else{
   stabs('opal',b%2?2:0,5.4,71,.65);stabs('opal',b%2?9:7,3.5,67,.59)
  }
  const drum=(t,n,v)=>hit('kit',b,t,.6,n,v);
  if([4,8,16,20,24].includes(b))drum(0,49,45);
  const end=b===27?11:16;
  for(let t=0;t<end;t+=2){
   drum(t+(t%4?.105:0),t===14&&b%2?46:42,t%4?35:46);
   if(jet&&t%4===2)drum(t+1.1,42,28)
  }
  for(const t of (jet?[0,3,6,10,13]:brass?[0,6,9,11]:b%2?[0,7,10]:[0,6,10]))if(t<end)drum(t,36,t===0?86:72);
  for(const t of [4,12])if(t<end)drum(t+.095,38,brass?69:63);
  if([7,11,19,23].includes(b))for(let i=0;i<4;i++)drum([11,13,14,15][i],[50,47,45,43][i],53+5*i);
  if(brass||jet){drum(5.2,38,29);drum(15,38,32)}
 }
 melody('opal',0,[
  [[null,6],[69,3,82],[76,5,83],[78,2,72]],
  [[73,5,84],[69,3,70],[64,4,73],[68,2,69],[69,2,79]],
  [[71,6,83],[74,4,76],[78,3,80],[76,1,66],[74,2,73]],
  [[71,5,76],[69,3,78],[64,6,70]]
 ],1.04);
 melody('cedar',4,[
  [[59,3],[66,3,72],[71,2,90],[74,3],[69,3,78],[66,2,72]],
  [[67,3],[71,3,77],[74,2],[78,2,92],[74,2,73],[71,4,76]],
  [[64,3],[71,3,74],[76,2],[79,2,86],[78,2,68],[74,2],[71,2,73]],
  [[69,3],[71,3],[74,2],[76,3,91,{throw:.32}],[null,5]]
 ],1.10);
 melody('ember',8,[
  [[null,2],[69,2,77,{bend:-25}],[74,5,90,{glide:.078},1],[76,1,72,null,1],[78,6,91,{vib:1.24}]],
  [[79,3,86],[78,1,72],[74,4,88],[71,5,84],[69,3,73]],
  [[68,4,80],[69,2,77],[73,4,84],[76,4,91,{glide:.06}],[73,2,76]],
  [[71,8,89,{vib:1.22,throw:.35}],[null,8]]
 ],.94);
 melody('opal',12,[
  [[null,6],[65,3,74],[69,3,79],[72,4,76]],
  [[79,6,83],[77,4,72],[76,6,67]],
  [[74,5,78],[71,3,67],[67,7,74]],
  [[64,4,69],[69,3,71],[71,6,83]]
 ],1.04);
 melody('cedar',13,[
  [[null,10],[60,2,66],[65,2,64],[69,2,75]],
  [[76,6,84],[null,6],[79,4,79]],
  [[74,3],[71,3],[69,4],[64,3,71]]
 ],.78);
 melody('copper',17,[
  [[null,6],[62,1.6,86],[null,1.4],[66,2,82],[null,2],[69,2.5,90]],
  [[67,4,87],[null,3],[62,2,80],[null,2],[59,3,84]],
  [[57,3,84],[64,3,76],[67,3,86],[71,2,78],[null,5]],
  [[62,3,95],[null,1],[66,2,84],[69,5,94],[null,2],[71,3,85]],
  [[67,6,91],[64,3,85],[62,2,79],[59,3,81]],
  [[55,3,87],[59,3,81],[62,4,92],[66,2,79],[69,4,86]],
  [[71,5,90],[69,3,82],[64,3,79],[null,5]]
 ],.9);
 melody('cedar',20,[
  [[null,10],[78,2,85],[76,2,80],[74,2,88]],
  [[null,8],[79,2,83],[76,2,75],[74,4,85]],
  [[null,10],[78,2,81],[79,2,78],[81,2,85]],
  [[76,3],[74,3],[71,3],[69,3],[null,4]]
 ],.91);
 melody('ember',24,[
  [[null,2],[71,2,83],[76,5,92,{glide:.063},1],[78,1,79,null,1],[80,6,94]],
  [[81,4,88],[76,2,80],[73,4,85],[71,3,76],[69,3,82]],
  [[68,3,84],[71,3,81],[76,4,89],[80,3,94],[78,1,79],[76,2,74]],
  [[73,4,84],[71,3,79],[66,4,85,{throw:.5}],[null,5]]
 ],.92);
 melody('copper',24,[
  [[64,3,79],[null,3],[68,3,75],[null,3],[71,3,80]],
  [[69,5,78],[null,3],[64,4,76]],
  [[61,3,77],[64,3,72],[68,4,81],[71,4,74]],
  [[66,4,79],[64,3,72],[59,4,73]]
 ],.62);
 melody('cedar',28,[
  [[73,5,87],[71,3,74],[69,4,82],[64,4,75]],
  [[66,4,79],[71,5,86],[73,5,73]],
  [[76,8,87,{throw:.22}],[null,8]]
 ],1.04);
 melody('opal',29,[
  [[null,8],[66,2,67],[69,3,74],[71,3,69]],
  [[68,5,80],[71,4,71],[76,7,71]]
 ],.85);
 // Additional orchestrated doubles in exposed moments. These end before the
 // next full-band entrance. Preserve headroom for manually activated layers.
 const doubles=[];
 for(const n of notes){
  const bar=Math.round(n[0]/120)/16;
  const id=n[6];
  if(id==='vesper'&&bar>=12&&bar<16)doubles.push([...n.slice(0,5),null,'halo',.39]);
  if(id==='ember'&&bar>=8&&bar<11&&n[2]!==68)doubles.push([n[0]+9,n[1],n[2]-12,n[3],3,null,'copper',.35]);
  if(id==='cedar'&&bar>=28)doubles.push([n[0]+11,n[1],n[2],n[3],1,null,'opal',.42])
 }
 notes.push(...doubles);
 return silkOptions(notes,100,400/3,settings)
}

function astralShow(settings){
 // The Listening Tree. 22 bars at 132. Positions and lengths are sixteenths.
 const notes=[];
 function note(id,b,t,d,n,v,g,shape=null){
  // Keep kick and sub locked. Offbeat percussion drags in the dub section,
  // then straightens out as the rolling bass takes over. No random jitter.
  const dub=b<8||b===11||b>=19;
  const weak=Math.round(t)%2===1;
  if(id==='drum'&&n>36){
   if(n===38)t+=dub?.11:.046;
   else if(n!==49)t+=(weak?(dub?.17:.068):-.033)+.038*Math.sin(1.74*b+.93*t);
  }
  if(id==='caldera')g*=.54; // Direct events bypass the per-voice trims.
  if(id==='terrarium')t+=b%2?-.12:.09;
  if(id==='nacre'&&b>0)t-=b===12?3.3:b===14?1.2:.62;
  if(id==='mistral'||id==='sitara'){
   t+=.09*Math.sin(t*.72+b)+.04*Math.cos(t*1.7);
   if(id==='mistral'&&shape)shape.pressure=.52+.53*Math.min(1,Math.max(0,(v-65)/30));
  }
  notes.push([Math.max(0,Math.round(120*(16*b+t))),Math.round(120*d),n,v,0,shape,id,g])
 }
 const drum=(b,t,n,v,pan=0)=>note('drum',b,t,1,n,v,pan);
 const rewind=(b,t,d,rate,g)=>note('drum',b,t,d,0,1,g,{rate});
 function line(id,b,g,rows){
  for(const [t,n,d,v=84,bend=0,send=0] of rows)
   note(id,b,t,d,n,v,g,{bend,throw:send,vib:1.22,glide:.036,pan:id==='tachyon'?.38*Math.sin(t):id==='sitara'?.25:b<4?-.13:0})
 }
 function chord(id,b,t,d,ns,v,g,roll=.065){
  ns.forEach((n,j)=>note(id,b,t+j*roll,d-j*roll,n,v-j,g))
 }
 // Inner voices pivot on F# as the bass moves E–A–C–B.
 const e=[52,59,62,66,67],a=[49,55,59,64,66],c=[48,55,59,64,66],h=[51,57,60,66];
 const chart=[e,e,c,h,e,a,c,h,e,a,c,h,c,h,e,a,c,h,e,c,e,e];
 const roots=[28,28,36,35,28,33,36,35,28,33,36,35,36,35,28,33,36,35,28,36,28,28];
 // A breath, a rising fourth, the little crushed F#–G and a long ninth.
 const call=[[.36,71,1.4,84,-46],[2,76,2.65,96,-17],[4.63,78,.47,70],[5,79,3.78,93,-35],
  [9.5,76,1.22,79],[11,74,1.7,86,12],[13,71,2.55,82,0,.36]];
 const answer=[[.1,69,1.3,80,-27],[1.9,71,2.7,90],[4.53,73,.54,73],[5,74,1.3,87,-18],
  [6.34,73,2.4,83],[9,69,.9,76],[10.5,66,3.7,89,-31,.62]];
 const turn=[[0,79,2.4,87,-45],[2.3,78,.92,78],[3.5,76,3,91],[7,71,1.2,72],[9,74,4.8,84,-35,.48]];
 const pull=[[.4,72,.62,70],[1,71,1.6,84],[3,69,1.1,78],[4.5,66,2.2,85],[7,63,3.6,88,-32,.64]];
 line('mistral',0,.96,call);
 line('sitara',1,.93,[[0,64,2,82],[2.12,71,3,79],[5,79,2.7,88],[8.1,78,1.4,69],[10,74,4.2,81,0,.62]]);
 line('mistral',2,.99,turn);line('mistral',3,.95,pull);
 line('mistral',4,.91,[[-.96,71,1.82,78,-68],[1.87,76,2.56,94,-29],[4.45,78,.44,74],[4.86,79,4.9,97,-21],[10.37,76,.68,76],[11.08,74,1.5,83],[12.5,71,3.41,81,0,.41]]);line('mistral',5,1,answer);
 line('sitara',6,1.12,turn);line('sitara',7,1.14,pull);
 // A low, elastic answer leaves room for the pitched hand drums.
 line('tachyon',8,.87,[[-1.49,47,1.53,73,-95],[0,52,2.7,83,-80],[3,59,.7,70],[4.5,62,2.6,86],[7,64,4,92,-46,.46]]);
 line('mycelium',9,1.08,[[.9,45,.8,87],[2,57,2.3,99],[4.25,61,.65,74],[6,64,3,104],[11,59,1,87],[12,57,2.7,100,0,.62]]);
 line('tachyon',10,.84,[[1,55,1.5,84],[3,59,2.3,95],[5,62,4.6,88,-60],[11,66,2.2,86],[13,64,2,75]]);
 line('mycelium',11,1.13,[[1,47,.85,84],[2,59,1.6,101],[4,60,.7,76],[5,59,1,94],[6,54,2,89],[8,51,2.2,98,0,.6]]);
 chord('vesper',12,-3.1,20,[55,59,64,71],74,.43,.43);
 line('mistral',12,.84,[[1,83,4.5,83,-92],[6,79,1.3,73],[8,78,4,84],[13,76,4.6,86,-31,.76]]);
 line('sitara',13,.92,[[3,63,3,80],[6,71,2,85],[8,72,1.7,83],[10,71,.9,75]]);
 line('mistral',14,.97,[[-2.26,66,.74,66,-29],[-1.52,71,2.9,85,-71],[1.68,76,2.75,95],[4.4,78,.46,74],[4.82,79,4.42,96,-54],[9.73,76,1.02,82],[10.86,74,1.72,78],[12.55,71,5.05,85,-28,.53]]);
 line('mistral',15,.91,[[1.91,73,2.26,87,-31],[4.26,74,.51,72],[4.74,76,3.08,91],[8.44,73,1.72,78],[10.28,69,1.12,74],[11.57,66,2.8,82,-34,.49]]);
 line('mistral',16,.91,[[-.77,67,2.24,75,-42],[1.9,71,2.14,81],[4.14,76,1.71,85],[6,78,.71,74],[6.7,79,5.64,92,-78,.42]]);
 line('mistral',17,.91,pull);
 line('sitara',14,.72,call.map(([t,n,d,v])=>[t,n-12,d,v-4]));
 line('sitara',18,1.14,call);
 line('mistral',19,1.05,[[0,83,2.75,93,-41],[3,81,1.4,85],[5,79,2.85,91],[8,78,1.8,78],[10,74,1.6,83],[12,71,2.9,84,0,.45]]);
 line('mistral',20,.98,[[.36,71,1.4,84,-46],[2,76,2.65,94],[4.64,78,.48,71],[5,79,2.6,88,-28],[8,78,1.5,78],[10,76,6.2,88,-25,.72]]);
 chord('sitara',20,0,8,[40,52,59,66,71],72,.78,.39);
 for(const b of [1,3,6,9,13,15,17,18]){
  const ns=b===18?[71,76,79]:b===6?[67,71,76]:[66,71,69];
  ns.forEach((n,j)=>note('helix',b,10.1+1.51*j,.61,n,65-j*5,.48,{throw:j===2?.64:0}))
 }
 for(const b of [0,2,4,7,9,11,12,13,14,15,16,17,18,19,20]){
  const open=b<4||b===12||b===20;
  chord('nacre',b,0,b===0?28:b===13?8:13.2,chart[b],open?72:63,open?.51:.36,.19)
 }
 for(const b of [1,2,4,5,6,7,8,9,10,11,14,15,16,17,18,19]){
  const intense=b>=14;
  for(const t of (b===11||b===19?[2]:b%2?[2,10.1]:[6.07,12.95])){
   chord('terrarium',b,t,intense?1.04:1.6,chart[b].slice(1),t<8?78:70,intense?.54:.61)
  }
  if(b<4)continue;
  const root=roots[b],roll=b>=8&&b!==11&&b!==19;
  if(roll){
   for(let j=0;j<4;j++){
    if(j===3&&b===17)break;
    drum(b,j*4,36,j===0?103:j===3?96:99);
    for(let k=1;k<=3;k++){
     if(k===1&&(j===1||b===8))continue;
     if((b===15||b===10)&&j===2&&k===3)continue;
     const oct=k===3&&j===3&&b%2===1;
     note('caldera',b,j*4+k,[0,.66,.85,.72][k],root+(oct?12:0),[0,84,99,90][k],1.34,{glide:0})
    }
   }
  }else{
   const short=b===11||b===19;
   for(const t of (short?[0,6]:[0,6,10]))drum(b,t,36,99);
   for(const [t,d,offset,v] of [[1,3,0,99],[5,.8,12,84],[7,2,0,96],[10.96,2.65,7,89],[14,1.4,0,92]])
    if((!short||t<8)&&(b!==7||t<10))note('caldera',b,t,d,root+offset,v,1.45)
  }
  if(roll){
   drum(b,4.06,38,75,-.04);if(b!==17)drum(b,12.05,38,80,.06)
  }else drum(b,8.08,38,84);
  const stop=b===11||b===19?9:b===17?12:16;
  for(let j=0;j<stop;j+=2){
   drum(b,j+(j%4?.05:0),roll&&j%4?46:42,j%4?52:37,.21);
   if((j+2)%6===0)drum(b,j+1.13,70,47,-.42)
  }
 }
 // Two hands trade low bends and dry rim answers. Spaces are intentional.
 for(const b of [1,2,3,5,6,7,8,9,10,11,13,14,15,16,17,18,19]){
  const pattern=b===13?[[11,52,88],[12,59,72],[12.7,64,67]]:
   b%2?[[.04,52,79],[3.15,64,58],[5.92,59,75],[7.13,64,52],[10,52,82],[13,59,68],[13.76,64,60],[15,67,77]]:
   [[2.94,59,68],[5.1,64,63],[8,52,77],[11.08,59,68],[14.18,64,54]];
  for(const [t,n,v] of pattern)if(!([3,11,19].includes(b)&&t>10))drum(b,t,n,v,n===52?-.22:.32)
 }
 // Let the kick preview the next pulse, and let the bass answer across barlines.
 drum(3,8,36,74);drum(3,13.93,36,82);
 drum(7,12,36,90);drum(13,6,36,73);drum(13,10,36,88);
 drum(13,11.86,38,52,-.23);drum(13,12.65,38,61,.12);
 drum(13,13.35,38,70,.26);
 note('caldera',3,9.1,2.1,35,83,1.19);
 note('caldera',7,13,.75,35,85,1.11);
 note('caldera',13,7,2.06,35,86,1.16);
 note('caldera',13,11.13,.7,35,82,1.25);
 note('caldera',20,.04,5.7,28,89,1.24);
 for(const b of [4,14])drum(b,.08,49,53,-.2);
 rewind(3,10,5,1,.41);rewind(11,10,7.5,.68,.72);
 rewind(12,8,8,1.5,.88);rewind(13,2,9,.75,.64);rewind(17,11,5,2,.87);rewind(19,10,6,1,.73);
 // Cut the descending flute into a 3+3+2 pickup. The same cut returns
 // pitched down, first on the strings and finally on the acid answer.
 const cut=(b,t,back,slices)=>note('drum',b,t,1,2,1,0,{back,slices});
 cut(1,12,15,[[1,1,-.53,.23,.48],[.5,1,.4,.42,.38],[.5,1.5,.61,.6,.41],[2,-.5,-.33,.3,.5]]);
 cut(3,7,2.27,[[3,1,-.29,.18,.66],[3,.75,.34,.43,.61],[1,1,-.51,.64,.65],[.5,1,.46,.78,.61],[.5,2,.11,.82,.63]]);
 cut(7,9,1.84,[[1.5,1,-.2,.38,.87],[1.5,1,.35,.54,.73],[1,.5,-.32,.78,.8],[.5,1,.46,.86,.58],[.5,1,.07,.93,.7],[.5,2,-.32,.81,.5]]);
 cut(8,11,3.66,[[1,1,-.29,.89,.74],[.5,1,.22,.94,.76],[.5,-1,.61,.84,.6],[2,.5,-.08,.68,.76]]);
 cut(11,9.4,3.2,[[1.6,1,.2,.47,.87],[1,1,-.38,.82,.83],[.5,1.5,.48,.95,.68],[.5,1.5,-.4,.95,.6],[4.3,.61,.07,.61,.7]]);
 cut(13,4,13.86,[[3,-1,-.53,.28,.42],[3,.5,.43,.47,.53],[1,1,-.49,.58,.59],[1,1,.4,.64,.52],[.5,1,-.21,.68,.55],[.5,2,.3,.77,.48]]);
 cut(17,11,3.74,[[1,1,-.36,.51,.52],[1,1,.27,.67,.58],[.5,1,-.42,.86,.64],[.5,1,.52,.91,.52],[2,-.75,.1,.36,.63]]);
 // Shards of the motif cross the stereo field in the rests.
 for(const [b,t,len,g] of [[1,0,5,.52],[11,9,7,.51],[13,0,6,.34],[19,12,4,.53],[21,0,6,.36]])
  note('drum',b,t,len,1,1,g);
 return {...silkOptions(notes,132,88,settings),mirage:true}
}
