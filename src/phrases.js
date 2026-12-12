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
   duration=24;break
 }
 if(mode==='solo'){
  const trim={nacre:0.944,moire:0.822,cedar:0.902,orbit:0.7,mistral:1.059,lumen:0.871,caldera:1.084,velour:0.989,ember:1.088,atlas:1.034,halo:.89,opal:.91,copper:.777,brook:1,vesper:.955,jet:1.034};
  for(const n of events)n[5]={...n[5],balance:trim[id]}
 }
 return silkOptions(events,100,duration,settings)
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
