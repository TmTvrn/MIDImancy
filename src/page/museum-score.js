// The Thirteenth Room. One bar is 2.5 seconds. Chord spellings run bass first.
// Melody tokens are pitch:duration in sixteenths, with '-' for a rest.
function museumScore(){
 const scenes=[[0,'Sunrise in the atrium'],[4,'The brass key'],[12,'The glass ocean'],[18,'Flight of the gears'],[26,'The missing stair'],[30,'A window in the dark'],[34,'Over the rooftops'],[40,'All doors open'],[44,'Back to the birds']];
 const book={
 Bm:['Bm11','B2 D3 F#3 A3 E4'],Em:['Em11','E2 G3 B3 D4 A4'],Gmin:['Gm7','G2 F3 Bb3 D4 G4'],
 Dmin:['Dm7','D2 F3 A3 C4 F4'],An:['A6/9','A2 E3 B3 C#4 F#4'],La:['Aadd9/E','E2 A3 B3 C#4 E4'],
 Um:['G♯m7','G#2 F#3 B3 D#4 G#4'],Vm:['C♯m11','C#2 E3 G#3 B3 F#4'],
 ED:['E/D','D2 E3 G#3 B3 E4'],GD:['G/D','D2 G3 B3 D4 G4'],D6:['D6/9','D2 F#3 A3 B3 E4'],
 GF:['G/F','F2 G3 B3 D4 G4'],BF:['B♭/F','F2 F3 Bb3 D4 F4'],F6:['F6/9','F2 A3 C4 D4 G4'],
 D:['Dmaj9','D2 F#3 A3 C#4 E4'],G:['Gmaj9','G2 F#3 B3 D4 A4'],
 Fs:['F♯m9','F#2 E3 A3 C#4 G#4'],B:['Bm9','B2 D3 F#3 A3 C#4'],
 E:['Em9','E2 G3 B3 D4 F#4'],A:['A13sus','A2 G3 B3 D4 F#4'],
 Aa:['A7(♭9)','A2 G3 A#3 C#4 E4'],Bb:['B♭maj9','Bb2 F3 A3 C4 D4'],
 F:['Fmaj9','F2 A3 C4 E4 G4'],C:['Cmaj9','C2 E3 G3 B3 D4'],
 C7:['C13sus','C2 Bb3 D4 F4 A4'],Dm:['Dm9','D2 F3 A3 C4 E4'],
 Am:['Am9','A2 G3 B3 C4 E4'],Gm:['Gm9','G2 F3 A3 Bb3 D4'],
 Eb:['E♭maj9(♯11)','Eb2 G3 Bb3 D4 F4 A4'],Ab:['A♭maj9','Ab2 G3 Bb3 C4 Eb4'],
 B7:['B7alt','B2 A3 C4 D4 D#4 G4'],F7:['F♯7(♭9)','F#2 E3 G3 A#3 C#4'],
 D7:['D13','D2 F#3 C4 E4 B4'],Gs:['G6/9','G2 E3 A3 B3 D4'],
 H:['C♯°7','C#2 E3 G3 Bb3 C#4'],X:['D minor/maj9','D2 F3 A3 C#4 E4'],
 Y:['E♭/D','D2 Eb3 Bb3 D4 G4'],Z:['A♭maj7/D','D2 Ab3 C4 Eb4 G4'],
 P:['Em11/A','A2 G3 B3 D4 E4'],Q:['D6/9/F♯','F#2 D3 A3 B3 E4'],
 O:['C♯7alt','C#2 B3 D4 E4 F4'],M:['Emaj9','E2 G#3 B3 D#4 F#4'],N:['Amaj9','A2 G#3 C#4 E4 B4'],
 U:['G♯m9','G#2 F#3 B3 D#4 A#4'],V:['C♯m9','C#2 E3 G#3 B3 D#4'],
 W:['F♯m11','F#2 E3 A3 B3 C#4'],T:['B13sus','B2 A3 C#4 E4 G#4'],
 R:['E6/9','E2 G#3 B3 C#4 F#4'],J:['Gmaj9/B','B2 G3 A3 D4 F#4'],
 K:['Cmaj9/E','E2 G3 B3 D4 E4'],L:['Amaj9/E','E2 G#3 B3 C#4 E4']
 };
 const chart=[
 'D ED GD D6',
 'D6 Gs Fs Bm Em A Q/Gs Gmin/C7',
 'F GF BF F6 Gmin A',
 'Bm Gs D6 A Bm Em Gs/A D6',
 'H Dmin Bb A',
 'Gs C W T',
 'R An Um Vm W T',
 'R An W/T R',
 'La M R R'
 ].join(' ').split(' ');
 const key=s=>12*(+s.at(-1)+1)+'C D EF G A B'.indexOf(s[0])+(s[1]==='#'?1:s[1]==='b'?-1:0);
 const events=[],labels=[];
 let seed=771;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function put(k,b,t,d,p,v,expression=0){
  events.push([Math.max(0,Math.round(1920*b+120*t+rand()*12-6)),Math.round(120*d),p,Math.round(v+rand()*6-3),k,expression])
 }
 function line(k,b,str,v=80,shift=0){
  for(const measure of str.split('|')){
   let t=0;
   for(let token of measure.trim().split(/ +/)){
    if(!token)continue;
    let [note,dur]=token.split(':'),d=+dur||2;
    if(note!=='-')put(k,b,t,d*(d<=2?.84:.94),key(note)+shift,v+(t%4===0?4:-3)+(d>=6?3:0),d>=4?1:.22);
    t+=d
   }
   if(t>16)throw Error('Overflow '+b+' '+measure);
   b++
  }
 }
 // Guide, horn and mallet phrases leave space for one another.
 line(3,0,'-:5 A4:3 E5:4 A5:4| -:8 B4:3 E5:1 G#5:4',68);
 line(0,2,'B4:3 D5:1 G5:6 - D5 B4|A4:7 F#4:1 E4:4 -:4',76);
 line(0,4,'- A4 D5:3 E5:1 F#5:5 E5:1 D5|B4:5 A4:1 G4:4 -:6| -:4 C#5:3 A4:1 E5:4 G#5 F#5|D5:6 B4:4 -:6',82);
 line(5,5,'-:10 D5 G5 A5',83);
 line(8,7,'-:10 F#4 A4 B4|G4:3 B4:1 E5:6 D5 B4 G4|A4:6 -:2 D5:3 B4:1 A4:4',79);
 line(0,10,'F#5:3 E5:1 D5 A4 B4:4 D5 G5|F5:3 D5:1 Bb4 G4 G4:4 A4:4',80);
 // Marine interlude, a broad legato arc over a fixed bass.
 line(0,12,'C5:10 A4:3 G4:1 F4|G4:5 B4:1 D5:4 G5:6|F5:8 D5:6 -| -:4 A4 C5 G5:6 A5|Bb5:4 G5:4 F5:3 D5:1 Bb4 G4|B4:8 -:8',74);
 line(3,14,'-:8 Bb4:3 D5:1 F5:4|C5:4',63);
 line(5,17,'-:8 A4:1 B4:1 D5 E5:1 F#5:1 E5',83);
 // The chase. Mallets in groups of 3+3+2, then an answer from the horn.
 line(5,18,'B4:3 D5:3 F#5 B5:3 F#5:3 D5|G4:3 B4:3 D5 A5:3 G5:1 D5 B4|A4:1 D5:1 F#5 E5:1 D5:1 A4 -:8| -:10 B4 D5 E5',92);
 line(8,20,'-:8 F#4 A4 D5:4|E5:3 D5:1 B4 A4 E4:4|B4:5 F#4:1 D4:4 -:6',86);
 line(0,22,'-:10 B4 D5 F#5|G5:3 F#5:1 E5:4 - B4 G4 E4|D4 G4 B4 D5 E5 F#5 A5:4|F#5:7 E5:1 D5:5',84);
 line(5,23,'-:8 G5:1 F#5:1 E5 B4 G4',76);
 // A short diminished accent, then the same bass home in minor.
 line(3,26,'Bb4:1 G4:1 E4:1 C#4:1| -:5 F4:3 A4:6| -:8 F5:4 D5:4',72);
 line(0,28,'D5:6 C5:4 A4:4|B4:4 D5:3 E5:1 F#5:6',71);
 line(8,30,'G4:4 D5:6 B4:3 A4:1 G4|E4:6 G4 B4:4 D5:4|C#5:4 A4 E4 F#4:6|B4:6 -:4 F#4 E4 B4',79);
 line(3,32,'-:8 A4 B4 C#5 E5|E5:6 F#5:4',65);
 // New rising fanfare before the key figure returns once, up a tone.
 line(8,34,'E4:3 G#4:1 B4:4 E5:6 -|C#5:4 A4:3 B4:1 E5:4 -:4| -:8 B4 D#5 F#5:4|E5:5 C#5:1 G#4:4 -:6',84);
 line(0,35,'-:12 C#5 E5|G#5:3 F#5:1 D#5 B4 -:8| -:10 C#5 E5 G#5|A5:6 E5:3 C#5:1 B4 A4 F#4|B4:3 C#5:1 E5 B4 F#5:4 -:4',83);
 line(0,40,'- B4 E5:3 F#5:1 G#5:5 F#5:1 E5|C#5:4 A4 C#5 E5:3 F#5:1 A5:4|B5:4 A5:3 E5:1 F#5:4 C#5 B4|E5:12',86);
 line(8,41,'-:8 A4:4 C#5:4|F#4:4 A4:4 B4:6|G#4:4 B4:4 C#5:4 B4:4',68);
 line(3,44,'-:4 A4 C#5 E5:5 B4:1 A4|G#4:6 B4:4 F#5:4|E5:8',67);
 line(0,45,'-:8 B4:4 G#4:4|E4:9',62);
 const tones=s=>book[s][1].split(' ').map(key);
 chart.forEach((bar,b)=>{
  const names=bar.split('/'),chase=b>=18&&b<26,flight=b>=34&&b<44;
  labels.push(names.map(s=>book[s][0]));
  if(b===47)return;
  const drum=(t,p,v)=>put(6,b,t,.7,p,v);
  if(b===26){
   [0,1,2,3].forEach((a,j)=>drum(a,50-j*3,72-j*6));
   put(2,b,0,3,37,74);return
  }
  names.forEach((name,i)=>{
   const [r,...q]=tones(name),d=16/names.length,t=i*d;
   const strike=(a,n,v)=>q.forEach((p,j)=>put(1,b,t+a+.095*j,n,p,v-j*1.4));
   const bass=(a,n,p,v,glide=0)=>put(2,b,t+a,n,p,v,glide);
   if(d===8){strike(0,6.2,68);bass(0,6.8,r,78);return}
   if(!chase&&b!==27&&b!==39){
    q.forEach((p,j)=>{if(j===0||j===1||j===2)put(4,b,.1*j,b===46?9:13.8,p+(j===0?0:12),flight?54:45)})
   }
   if(b<4||b>=12&&b<18||b>=27&&b<32||b>=44){
    strike(b===27?4:0,b===46?8:11,b===27?49:61);
    bass(b===27?4:0,b===46?9:12,r,b===27?50:65);
    if(b>=12&&b<17||b===30||b===31)bass(12,2.6,r+12,57,1);
    if(b!==27&&b!==46&&b!==29&&b!==17){
     const cascade=b%2?[2,1,0,1]:[0,1,2,3];
     cascade.forEach((j,k)=>put(5,b,[2,5,8,11][k],3,q[j]+12,b<4?47:51))
    }
   }else{
    let hits=chase?[[0,2.4],[6,2],[11,3.5]]:flight?[[0,5],[7,2.5],[12,3]]:[[0,6.5],[10,4]];
    if(b===25||b===43)hits=[[0,10]];
    if(b===39)hits=[[0,3],[4,3],[8,3]];
    for(const [a,len] of hits)strike(a,len,a?58:68);
    bass(0,chase?4:6,r,80);
    if(b!==25&&b!==43){
     bass(chase?6:7,2.6,r+7,65);
     bass(10,2.4,r+12,69,1);
     if(b!==39)bass(14,1.5,b%2?r+7:r,60)
    }
    if([4,7,8].includes(b))[3,6,12].forEach((a,j)=>put(5,b,a,2,q[j]+12,54));
   }
  });
  if([4,12,18,30,34,40,44].includes(b))drum(0,49,52);
  if(b<3||b>=27&&b<29||b>=44)return;
  if(b===3||b===29||b===17||b===33||b===39){
   [8,10,11,13,14,15].forEach((a,j)=>drum(a,[50,48,48,45,43,41][j],48+5*j));
   if(b===39||b===33){drum(0,36,80);drum(4,38,64)}
   return
  }
  if(b>=12&&b<17||b===30||b===31){
   [0,6,10].forEach((a,j)=>drum(a,45+j*2,47+j*4));
   [2,5,8,13].forEach(a=>drum(a,42,36));return
  }
  if(b===25||b===43){drum(0,36,82);drum(0,49,54);return}
  for(let a=0;a<16;a+=2)drum(a+(a%4?.13:0),a===14&&b%2?46:42,a%4?39:50);
  for(let a of chase?[0,3,6,10,13]:flight?[0,7,10]:b%2?[0,7,10]:[0,6,10])drum(a,36,a?68:83);
  for(let a of [4,12])drum(a+.12,38,chase||flight?70:58);
  if(chase){drum(6.2,38,31);drum(15,38,36)}
  if([7,11,21,24,37,42].includes(b))[11,13,14,15].forEach((a,j)=>drum(a,50-3*j,49+j*6));
 });
 for(const [b,t,type,d,v] of [[0,0,0,6,70],[0,9,1,5,54],[1,4,0,5,57],[3,6,1,5,48],[11,13,2,9,60],[13,2,3,7,52],[16,10,2,7,49],[18,9,0,5,55],[26,7,4,12,62],[29,10,1,5,50],[30,1,0,5,56],[43,11,1,5,47],[44,0,0,6,62],[45,5,1,5,52],[46,8,0,6,52]])put(7,b,t,d,60+type,v);
 return {scenes,labels,notes:events.sort((a,b)=>a[0]-b[0]),bpm:96,bars:chart.length}
}

function museumOptions(song,rich=false){
 const curves=[0,75,70,80,84,22].map(x=>[[0,x],[192,x]]);
 return {concert:true,silk:{enabled:rich,routes:[null,"opal","atlas","cedar","halo",null]},notes:song.notes,curves,held:Array(6).fill(null),auto:true}
}
