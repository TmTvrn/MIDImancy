// Silk audition scores. Time values in the score helpers are sixteenths.
// An optional sixth field carries per-note expression. The seventh and eighth
// fields let the showcase change instruments without changing the V4 draft.
const silkScenes=[
 [0,'The atrium','Halo  ·  Opal'],
 [4,'The first carriage','Atlas  ·  Brook'],
 [8,'Beyond the river','Ember'],
 [12,'Glass tunnels','Vesper  ·  Opal'],
 [16,'The engine room','Jet'],
 [20,'The brass bridge','Copper  ·  Brook'],
 [24,'Above the clouds','Ember  ·  Copper'],
 [28,'Last light','Vesper  ·  Halo']
];
const astralScenes=[
 [0,'The banyan clearing','Aether  ·  Sitara  ·  Zephyr'],
 [4,'Dub temple','Terrarium  ·  Kinetik'],
 [8,'Acid garden','Mycelium  ·  Terrarium'],
 [12,'Spore cascade','Helix  ·  Kinetik'],
 [16,'Alien canopy','Tachyon  ·  Mycelium'],
 [20,'Hallucinogen drift','Zephyr  ·  Sitara  ·  Aether'],
 [24,'Banyan eclipse','Full Astral Ensemble'],
 [28,'Starlight dissolve','Aether  ·  Sitara  ·  Zephyr']
];
const silkDefaults=[50,75,70,80,65,55];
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
  duration=13+1/3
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
  case 'brook':
   [[50,57,64,66,69,78,76,69],[47,54,62,66,69,74,69,66],
    [43,54,59,62,69,71,74,66],[45,52,59,62,64,69,71,74]].forEach((row,i)=>{
     row.forEach((n,j)=>add(16*i+j*2+(j%2?.11:0),5.7,n,[79,65,72,77,87,80,71,68][j],j===7?{throw:.15}:null))
   });break;
  case 'vesper':
   chord(0,18,[47,54,62,66],77,.26);chord(19,14,[43,55,59,62,69],72,.17);
   chord(33,14,[45,52,59,64],78,.31);chord(48,16,[38,54,57,64,69],74,.21);
   duration=24;break;
  case 'kinetik':{
   const roots=[38,38,39,36];
   for(let b=0;b<4;b++)for(let beat=0;beat<4;beat++){
    const r=roots[b],o=b===3&&beat===3?r+12:b===1&&beat===3?r+7:r;
    add(b*16+beat*4+1,.82,r,76);add(b*16+beat*4+2,.82,r,86);add(b*16+beat*4+3,.82,o,98)
   }
   duration=18;break
  }
  case 'mycelium':{
   const bars=[
    [[0,1,50,82],[1,1,50,72],[2,2,62,102,{glide:.05}],[4,1,51,78],[5,1,54,96],[6,2,57,104,{glide:.055}],[8,1,50,76],[9,1,62,98],[10,1,58,86],[11,1,57,90],[12,2,54,102,{glide:.045}],[14,2,51,88]],
    [[0,1,51,82],[1,1,51,74],[2,2,63,102,{glide:.05}],[4,1,55,80],[5,1,58,96],[6,2,62,104,{glide:.055}],[8,1,51,76],[9,1,63,98],[10,1,62,88],[11,1,58,92],[12,2,55,100,{glide:.045}],[14,2,51,86]],
    [[0,1,55,84],[1,1,55,74],[2,2,67,102,{glide:.05}],[4,1,58,80],[5,1,62,98],[6,2,66,104,{glide:.055}],[8,1,55,78],[9,1,67,98],[10,1,66,88],[11,1,62,92],[12,2,58,100,{glide:.045}],[14,2,55,88]],
    [[0,1,57,84],[1,1,58,76],[2,2,61,102,{glide:.05}],[4,1,64,82],[5,1,67,98],[6,2,70,104,{glide:.055}],[8,1,69,80],[9,1,67,96],[10,1,64,86],[11,1,61,92],[12,2,58,100,{glide:.05}],[14,2,62,96,{throw:.38}]]
   ];
   bars.forEach((row,r)=>{for(const [t,d,n,v,s] of row)add(r*16+t,d*.88,n,v,s)});
   duration=18;break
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
   duration=19;break
  }
  case 'helix':{
   // Polymetric 3-note cell across a voice-led D -> EbMaj7 -> Gm -> A7b9 cycle.
   const pools=[[62,66,69,74,78],[63,67,70,74,79],[62,67,70,74,78],[61,64,67,70,76]];
   for(let i=0;i<32;i++){
    const pool=pools[i>>3],step=(i%3)+(Math.floor(i/3)%2?2:0);
    const n=pool[step%pool.length]+(i===31?-12:0);
    add(i*2,.92,n,74+(i%3)*9,i%8===7?{throw:.38}:null)
   }
   duration=18;break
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
  case 'aether':
   // Tight common-tone voice leading: D -> EbMaj7 -> Gm(add9) -> A7b9 -> D.
   chord(0,18,[50,57,62,66,69],74,.26);
   chord(18,16,[51,58,62,67,70],72,.22);
   chord(34,14,[55,58,62,67,69],75,.20);
   chord(48,16,[57,58,61,64,67],76,.22);
   duration=24;break;
  case 'terrarium':
   // Offbeat dub skanks with common-tone voice leading and syncopated echo throws.
   chord(2,1.6,[57,62,66,69],84,.035);chord(10,1.5,[57,62,66,69],80,.035);
   chord(18,1.7,[58,62,67,70],86,.035);chord(26,1.5,[58,62,63,67],82,.035);
   chord(34,1.6,[58,62,67,69],88,.035);chord(41,1.1,[58,62,67,69],74,.03);chord(44,1.5,[58,61,64,67],86,.035);
   chord(50,1.8,[57,62,66,69],90,.035);add(58,2,74,88,{throw:.65});
   duration=19;break;
  case 'zephyr':
   // Antecedent resting on 5th (A), consequent peaking on high F#5 and resolving to D4.
   add(0,5,69,80,{bend:-28});add(5,3,70,84,{glide:.07});add(8,6,74,90,{glide:.06,vib:1.35});
   add(14,2,70,76);add(16,4,69,86,{glide:.05,vib:1.25});add(22,2,66,78);add(24,6,69,84,{vib:1.3,throw:.35});
   add(32,4,70,84,{bend:-22});add(36,4,74,90,{glide:.06});add(40,6,78,94,{glide:.065,vib:1.4,throw:.4});
   add(46,2,74,80);add(48,3,70,84,{glide:.05});add(51,3,66,80);add(54,2,63,76,{glide:.05});add(56,8,62,88,{vib:1.45,throw:.55});
   duration=19;break
 }
 if(mode==='solo'){
  const trim={nacre:0.944,moire:0.822,cedar:0.902,orbit:0.7,mistral:1.059,lumen:0.871,caldera:1.084,velour:0.989,ember:1.088,atlas:1.034,halo:.89,opal:.91,copper:.777,brook:1,vesper:.955,jet:1.034,
   kinetik:.96,mycelium:.92,tachyon:.94,helix:.98,sitara:1.02,aether:.90,terrarium:.94,zephyr:.96};
  for(const n of events)n[5]={...n[5],balance:trim[id]}
 }
 return silkOptions(events,p.astral&&mode==='solo'?112:100,duration,settings)
}
// Glasshouse Express • 32 bars, 100 BPM and 3.2 seconds of room decay.
function silkShow(settings){
 const notes=[];
 const voices={ember:0,opal:1,atlas:2,copper:3,halo:4,brook:5,kit:6,vesper:4,jet:2};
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
 melody('brook',4,[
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
 melody('brook',13,[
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
 melody('brook',20,[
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
 melody('brook',28,[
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
  if(id==='brook'&&bar>=28)doubles.push([n[0]+11,n[1],n[2],n[3],1,null,'opal',.42])
 }
 notes.push(...doubles);
 return silkOptions(notes,100,400/3,settings)
}
// Banyan Dub • 32 bars at 112 BPM in D Phrygian Dominant (Shpongle / Ott showcase).
function astralShow(settings){
 const notes=[];
 const voices={zephyr:0,tachyon:0,terrarium:1,kinetik:2,mycelium:3,helix:3,aether:4,sitara:5,kit:6};
 // Tight common-tone voicings (G3–Bb4), plus chord-locked acid and polymetric arp pools.
 const keys={
  D:   {r:38,ch:[57,62,66,69],acid:[50,51,54,57,58,62],arp:[62,66,69,74,78]},
  Eb:  {r:39,ch:[58,62,67,70],acid:[51,55,58,62,63,67],arp:[63,67,70,74,79]},
  Cm:  {r:36,ch:[55,60,62,63],acid:[48,51,55,58,60,62],arp:[60,63,67,70,74]},
  Gm:  {r:43,ch:[58,62,67,69],acid:[55,58,62,66,67,69],arp:[62,67,70,74,78]},
  Bb:  {r:46,ch:[58,62,65,69],acid:[58,62,65,69,70,74],arp:[62,65,69,70,74]},
  A7:  {r:33,ch:[58,61,64,67],acid:[57,58,61,64,67,70],arp:[61,64,67,70,76]},
  Dsus:{r:38,ch:[57,62,67,69],acid:[50,55,57,62,67,69],arp:[62,67,69,74,79]}
 };
 const chart=(
  'D D Eb D ' +      // 0-3:  The banyan clearing (D pedal drone, bII breath on bar 2)
  'D Eb Cm A7 ' +    // 4-7:  Dub temple (opens into V7b9 cadence + beat-4 dub silence)
  'D Eb Gm A7 ' +    // 8-11: Acid garden (chord-locked 303 + rising tension into drop)
  'D D Eb Cm ' +     // 12-15: Spore cascade (rolling psy bass; Cm pivots to iv)
  'Gm Eb Cm A7 ' +   // 16-19: Alien canopy (iv-region modulation + 2-beat breakdown breath)
  'Bb Gm Eb A7 ' +   // 20-23: Hallucinogen drift (deceptive A7b9 -> BbMaj7 lift!)
  'D Eb Gm A7 ' +    // 24-27: Banyan eclipse (dominant return -> full ensemble climax)
  'Eb Cm Dsus D'     // 28-31: Starlight dissolve (plagal-Phrygian cadence into D)
 ).split(' ');
 let seed=42089;
 const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 function hit(id,bar,t,d,n,v,g=1,shape=null){
  const tight=id==='kinetik'||id==='kit'||id==='mycelium';
  const jitter=tight?0:rand()*6-3;
  const tick=Math.max(0,Math.round((bar*16+t)*120+jitter));
  notes.push([tick,Math.max(1,Math.round(d*120)),n,Math.round(v+(tight?0:rand()*4-2)),voices[id],shape,id,g])
 }
 function melody(id,bar,lines,g=1){
  lines.forEach((row,i)=>{
   let t=0;
   for(const [note,d,v=84,shape=null,gate=.92] of row){
    if(note!=null)hit(id,bar+i,t,d*gate,note,v,g,shape);
    t+=d
   }
   if(t>16.001)throw Error('Astral phrase exceeds measure '+(bar+i))
  })
 }
 for(let b=0;b<32;b++){
  const sym=chart[b],k=keys[sym],root=k.r,ch=k.ch;
  const intro=b<4,dub=b>=4&&b<12,rolling=(b>=12&&b<20)||(b>=24&&b<28),breakdown=b>=20&&b<24,outro=b>=28;
  const dropBreath=b===19; // Beats 3-4 drop into dub-echo breath before deceptive BbMaj7!
  const stabs=(id,t,d,vel,g,roll=.05,ns=ch,sh=null)=>ns.forEach((n,i)=>hit(id,b,t+i*roll,d-i*roll,n,vel-i*1.5,g,i===0?sh:null));
  // 1. Aether dual-notch phaser pad: re-voices cleanly on every harmonic change (zero clashes).
  const sameAsPrev=b>0&&chart[b]===chart[b-1]&&b!==4&&b!==12;
  if(!sameAsPrev){
   const hold2=(b+1<32&&chart[b+1]===sym&&b!==3&&b!==11);
   const dur=b===31?20:hold2?29:14.8;
   const padGain=intro?.72:breakdown?.76:outro?.74:.50;
   stabs('aether',0,dur,intro||breakdown?74:63,padGain,.15,ch);
   // Tanpura-like low D pedal in intro bars 0 and 2.
   if(intro&&(b===0||b===2))hit('aether',b,0,28,38,62,.58)
  }
  // 2. Terrarium Ott-style offbeat resonant dub chord skanks with purposeful echo throws.
  if(dub||rolling||breakdown){
   const g=dub?.78:breakdown?.68:.62;
   stabs('terrarium',2,1.55,82,g,.035,ch,b%2?{throw:.52}:null);
   if(dropBreath){
    stabs('terrarium',8,1.4,86,.78,.03,ch,{throw:1.0})
   }else{
    stabs('terrarium',10,1.45,78,g,.035,ch,{throw:b%4===3?.9:.32});
    if(dub&&b%2===1&&b!==7)stabs('terrarium',14,1.0,72,g*.84,.03,ch,{throw:.45})
   }
  }else if(b===28||b===29){
   stabs('terrarium',2,1.7,74,.64,.04,ch,{throw:.85})
  }
  // 3. Kinetik bass: deep dub pulse in bars 4-11 & 20-23; rolling 16th psytrance in bars 12-19 & 24-27.
  if(rolling){
   const beats=dropBreath?2:4;
   for(let beat=0;beat<beats;beat++){
    const hi=beat===3&&b%2===1?root+12:b===15&&beat===3?root+7:root;
    hit('kinetik',b,beat*4+1,.82,root,78,.95);
    hit('kinetik',b,beat*4+2,.82,root,88,.98);
    hit('kinetik',b,beat*4+3,.82,hi,96,1.02)
   }
  }else if(dub||breakdown){
   hit('kinetik',b,0,3.2,root,92,.92);
   hit('kinetik',b,6,1.6,root+7,78,.84);
   if(b!==7)hit('kinetik',b,10,2.4,root,88,.90);
   if((dub&&b%2===1&&b!==7)||(b===23))hit('kinetik',b,14,1.2,root+12,84,.86,{glide:.04})
  }
  // 4. Mycelium Goa 303 acid: 100% chord-locked scale pools (zero modal clashes!).
  if((b>=8&&b<12)||(b>=16&&b<20)||(b>=24&&b<28)){
   const a=k.acid;
   const pat=[[0,1,0,80],[1,1,0,72],[2,2,5,102,{glide:.05}],[4,1,1,78],[5,1,2,96],
    [6,2,3,104,{glide:.055}],[8,1,0,76],[9,1,5,98],[10,1,4,86],[11,1,3,90],
    [12,2,2,102,{glide:.045}],[14,2,1,88,{throw:b%2?.38:0}]];
   const g=b>=24?.70:.82;
   for(const [t,d,idx,v,sh] of pat){
    if(dropBreath&&t>=8)continue;
    hit('mycelium',b,t,d*.88,a[idx],v,g,sh||null)
   }
  }
  // 5. Helix pitched stereo psy zaps: polymetric 3-note cell over active chord pool.
  if((b>=12&&b<16)||(b>=24&&b<28)){
   const pool=k.arp,g=b>=24?.64:.82;
   for(let s=0;s<8;s++){
    const idx=(b*8+s),step=(idx%3)+(Math.floor(idx/3)%2?2:0);
    hit('helix',b,s*2,.85,pool[step%pool.length],74+(idx%3)*8,g,s===7?{throw:.42}:null)
   }
  }
  // 6. Drums: dub steppers with beat-4 dub silence on bar 7; 4-on-the-floor psytrance with breakdown breath on bar 19.
  const drum=(t,n,v)=>hit('kit',b,t,.6,n,v);
  if([4,8,12,16,20,24,28].includes(b))drum(0,49,b===20||b===28?40:48);
  if(rolling){
   const beats=dropBreath?2:4;
   for(let beat=0;beat<beats;beat++){
    drum(beat*4,36,beat===0?92:86);
    drum(beat*4+2,42,52);
    drum(beat*4+3,42,34)
   }
   drum(4,38,68);
   if(!dropBreath)drum(12,38,72);
   if(!dropBreath&&b%2===1)drum(14,46,44);
   if(b===15||b===27)for(let i=0;i<4;i++)drum([12,13,14,15][i],[50,47,45,41][i],56+6*i);
   if(dropBreath)drum(8,38,74) // Final dub-cracked snare on beat 3 before silence!
  }else if(dub||breakdown){
   const kicks=b===7?[0,6]:breakdown?[0,10]:[0,6,10];
   for(const t of kicks)drum(t,36,t===0?86:72);
   drum(8,38,breakdown?56:66);
   if(dub&&b!==7)drum(15,38,38);
   const hatEnd=b===7?12:16;
   for(let t=0;t<hatEnd;t+=2)drum(t+(t%4?.08:0),t===14&&b%2?46:42,t%4?32:44);
   if(b===7)for(let i=0;i<3;i++)drum([13,14,15][i],[48,45,41][i],56+6*i);
   if(b===11)for(let i=0;i<6;i++)drum([10,11,12,13,14,15][i],[38,38,50,47,45,41][i],48+6*i);
   if(b===23)for(let i=0;i<4;i++)drum([11,13,14,15][i],[50,48,45,41][i],52+6*i)
  }
 }
 // 7. Sitara: introduces the main Hijaz motif (bars 0-3), counterpoints breakdown (20-23), resolves outro (28-31).
 melody('sitara',0,[
  [[62,2,84],[66,2,78],[69,2,88],[70,1,74],[69,3,84],[66,2,78],[63,2,74],[62,2,82]],
  [[62,2,86],[66,2,80],[69,2,90],[74,4,92,{throw:.3}],[70,2,82],[69,2,78],[66,2,76]],
  [[63,2,84],[67,2,80],[70,2,88],[74,2,90],[70,2,82],[67,2,78],[63,2,74],[62,2,80]],
  [[62,3,86],[66,3,82],[69,4,90,{throw:.4}],[66,2,78],[63,2,76],[62,2,82]]
 ],.96);
 melody('sitara',20,[
  // BbMaj7 -> Gm9 -> EbMaj7 -> A7b9 (100% chord-tone anchored counterpoint)
  [[70,2,86],[69,2,78],[65,2,82],[62,2,80],[69,2,86],[70,2,84],[74,4,90,{throw:.32}]],
  [[67,2,84],[70,2,80],[74,2,88],[78,2,86],[74,2,82],[70,2,78],[69,4,86]],
  [[63,2,84],[67,2,82],[70,2,90],[74,4,94,{throw:.4}],[70,2,82],[67,2,78],[63,2,76]],
  [[61,2,86],[64,2,82],[67,2,88],[70,2,92],[76,4,90,{throw:.48}],[null,4]]
 ],.90);
 melody('sitara',28,[
  // EbMaj7 -> Cm9 -> Dsus4 -> D (4-3 suspension resolves cleanly on bar 31 downbeat)
  [[74,3,84],[70,3,80],[67,2,78],[63,4,82],[67,4,78]],
  [[63,3,80],[67,3,78],[70,4,84,{throw:.45}],[67,3,76],[63,3,74]],
  [[62,3,84],[67,3,80],[69,4,86,{throw:.4}],[74,3,82],[67,3,78]],
  [[66,4,86],[69,4,82],[62,8,88,{throw:.55}]]
 ],.90);
 // 8. Zephyr bansuri flute: chord-anchored lyrical lines with expressive glides & vibrato.
 melody('zephyr',2,[
  // Bar 2 (EbMaj7: G-Bb-D) -> Bar 3 (D: A-F#-Eb-D)
  [[null,2],[67,4,80,{bend:-26}],[70,2,84,{glide:.06}],[74,6,90,{glide:.06,vib:1.35}],[70,2,76]],
  [[69,4,86,{glide:.05,vib:1.25}],[66,4,82],[63,3,78,{glide:.05}],[62,5,86,{throw:.45}]]
 ],.92);
 melody('zephyr',6,[
  // Bar 6 (Cm9: C-Eb-G-Bb) -> Bar 7 (A7b9: Bb-A-G-E -> D pickup)
  [[null,4],[72,4,82,{bend:-22}],[75,4,88,{glide:.06,vib:1.3}],[70,4,82]],
  [[70,3,86,{glide:.05}],[69,3,84],[67,4,86,{vib:1.25}],[64,4,82,{throw:.5}],[null,2]]
 ],.90);
 melody('zephyr',20,[
  // Bar 20 (BbMaj7) -> Bar 21 (Gm9) -> Bar 22 (EbMaj7) -> Bar 23 (A7b9 -> D)
  [[null,2],[74,4,86,{bend:-28}],[77,2,84,{glide:.06}],[81,6,92,{glide:.065,vib:1.4}],[77,2,78]],
  [[74,4,86,{glide:.05}],[70,4,84],[69,4,86,{vib:1.25}],[67,4,80,{throw:.38}]],
  [[67,4,84,{bend:-22}],[70,4,88,{glide:.06}],[74,6,94,{vib:1.4,throw:.48}],[70,2,78]],
  [[69,3,86],[70,3,88,{glide:.05}],[73,4,92,{vib:1.35}],[76,4,94,{throw:.55}],[null,2]]
 ],.94);
 melody('zephyr',26,[
  // Climax answer to Tachyon: Bar 26 (Gm9) -> Bar 27 (A7b9)
  [[74,3,90],[75,1,80],[78,4,96,{glide:.06,vib:1.4}],[79,2,88],[74,2,84],[70,4,90]],
  [[73,4,88,{glide:.05}],[76,4,92],[79,4,96,{vib:1.35}],[74,4,90,{throw:.5}]]
 ],.90);
 melody('zephyr',29,[
  // Outro Bar 29 (Cm9) -> Bar 30 (Dsus4: G-A-G) -> Bar 31 (D: F#-Eb-D)
  [[null,4],[72,4,78,{bend:-24}],[70,4,80,{glide:.06}],[67,4,76]],
  [[67,4,78,{glide:.06}],[69,6,82,{vib:1.35}],[67,6,78,{glide:.05}]],
  [[66,3,80,{glide:.06}],[63,3,74,{glide:.05}],[62,10,84,{vib:1.45,throw:.65}]]
 ],.88);
 // 9. Tachyon hard-sync & stepped-FM lead: iv-region Alien Canopy (16-19) & Climax call (24-25).
 melody('tachyon',16,[
  // Bar 16 (Gm9) -> Bar 17 (EbMaj7) -> Bar 18 (Cm9) -> Bar 19 (A7b9 half-bar into breath!)
  [[67,2,88],[70,1,78],[74,3,96,{glide:.04}],[78,2,92],[74,4,98,{glide:.05}],[70,2,84],[69,2,88]],
  [[67,2,86],[70,2,92],[74,3,98],[79,3,94,{glide:.045}],[74,2,84],[70,2,88],[67,2,82]],
  [[63,2,88],[67,2,92],[70,2,96],[74,2,92],[72,2,86],[70,2,88],[67,2,84],[63,2,80]],
  [[64,2,92],[67,2,96],[70,4,100,{glide:.05,throw:.65}],[null,8]]
 ],.84);
 melody('tachyon',24,[
  // Climax call (bars 24-25: D -> EbMaj7), handing off to Zephyr on bar 26!
  [[74,2,92],[70,1,78],[69,3,96],[66,2,90],[74,4,100,{glide:.045}],[70,2,86],[69,2,88]],
  [[70,2,92],[74,2,88],[79,3,96,{glide:.04}],[74,3,90],[70,2,86],[67,4,88,{throw:.45}]]
 ],.80);
 // 134 beats = 32 bars + 6 beats of resonant dub tail decay.
 return silkOptions(notes,112,134,settings)
}
