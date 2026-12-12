// Original five-minute composition at 96 BPM and 480 PPQ.
// Kept as score source. The current player uses the shorter Flight edit.
export function museumScore(){
 const scenes=[[0,'The brass key'],[8,'Hall of maps'],[24,'The glass ocean'],[40,'Clockwork aviary'],[56,'A missing stair'],[64,'The thirteenth room'],[80,'Daylight through the floor'],[96,'All doors open'],[112,'One last question']];
 const book={
 D:['Dmaj9','D2 F#3 A3 C#4 E4'],G:['Gmaj9(♯11)','G2 F#3 A3 B3 C#4 D4'],
 Fs:['F♯m9','F#2 E3 A3 C#4 G#4'],B:['Bm9','B2 D3 F#3 A3 C#4'],
 E:['Em9','E2 G3 B3 D4 F#4'],A:['A13sus','A2 G3 B3 D4 F#4'],
 Aa:['A7(♭9)','A2 G3 A#3 C#4 E4'],Bb:['B♭maj9(♯11)','Bb2 A3 C4 D4 E4 F4'],
 F:['Fmaj9','F2 A3 C4 E4 G4'],C:['Cmaj9','C2 E3 G3 B3 D4'],
 C7:['C13sus','C2 Bb3 D4 F4 A4'],Dm:['Dm9','D2 F3 A3 C4 E4'],
 Am:['Am9','A2 G3 B3 C4 E4'],Gm:['Gm9','G2 F3 A3 Bb3 D4'],
 Eb:['E♭maj9(♯11)','Eb2 G3 Bb3 D4 F4 A4'],Ab:['A♭maj9','Ab2 G3 Bb3 C4 Eb4'],
 B7:['B7alt','B2 A3 C4 D4 D#4 G4'],F7:['F♯7(♭9)','F#2 E3 G3 A#3 C#4'],
 D7:['D13','D2 F#3 C4 E4 B4'],Gs:['G6/9','G2 E3 A3 B3 D4'],
 H:['C♯°7','C#2 E3 G3 Bb3 C#4'],X:['D minor/maj9','D2 F3 A3 C#4 E4'],
 Y:['E♭/D','D2 Eb3 Bb3 D4 G4'],Z:['A♭maj7/D','D2 Ab3 C4 Eb4 G4'],
 P:['Em11/A','A2 G3 B3 D4 E4'],Q:['Dmaj9/F♯','F#2 D3 A3 C#4 E4'],
 O:['C♯7alt','C#2 B3 D4 E4 F4'],M:['Emaj9','E2 G#3 B3 D#4 F#4'],N:['Amaj9(♯11)','A2 G#3 B3 C#4 D#4 E4'],
 U:['G♯m9','G#2 F#3 B3 D#4 A#4'],V:['C♯m9','C#2 E3 G#3 B3 D#4'],
 W:['F♯m11','F#2 E3 A3 B3 C#4'],T:['B13sus','B2 A3 C#4 E4 G#4'],
 R:['E6/9','E2 G#3 B3 C#4 F#4'],J:['Gmaj9/B','B2 G3 A3 D4 F#4'],
 K:['Cmaj9/E','E2 G3 B3 D4 E4'],L:['Amaj9/E','E2 G#3 B3 C#4 E4']
 };
 const chart=[
 'D G Q Bb E G P Aa',
 'D G Fs B E A Q B7 E F7 B D7 G Fs E/A D',
 'F Bb Am Dm Gm C7 F Eb Bb Am Dm Ab Gm C7 F B7',
 'E C B F7 B G E Aa D C G Bb Fs B7 E A',
 'D H B G E Bb P Aa',
 'X Y X Z X Eb H Aa Dm Ab Y Z Gm Eb E A',
 'Gs C B E Am D7 Gs D7 Gs C B B7 E G W T',
 'M N U V W T M O N U V D7 Gs C W/T R',
 'L K N J M L R R'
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
 const theme='- A4 D5:3 E5:1 F#5:5 E5:1 D5|B4:6 A4:2 -:3 B4:1 C#5 D5|E5:3 C#5:1 A4:4 G#4 A4 C#5 E5|F#5:7 D5:1 C#5:3 B4:1 A4:4';
 const answer='G4 B4 D5:3 F#5:1 E5:6 -| - A4 B4 D5 E5:3 D5:1 B4 A4|C#5:4 - E5 F#5:3 A5:1 E5 D5|D#5:5 C5:1 B4:4 - D5 D#5';
 line(3,0,'-:4 A4 D5:3 E5:1 F#5:6| -:6 B4 D5 A5:6| -:8 E5 C#5 A4:4|C5:6 - E5 F5:6',69);
 line(0,4,'-:6 B4 D5:3 E5:1 F#5:4|A5:6 F#5 D5:5 B4:1 A4|B4:10 - D5 E5|C#5:5 Bb4:1 A4:6',68);
 line(0,8,theme+'|'+answer,81);
 line(0,16,'E5:4 B4 - D5 E5 F#5 G5|A#4:3 C#5:1 E5 G5 F#5:6 E5|D5:4 - F#5 A5:4 F#5 D5|C5:4 A4:3 F#4:1 E4:4 -:4| - B4 D5:3 E5:1 F#5 A5:3 F#5:1 E5|C#5:6 A4 - G#4 A4 C#5|B4:3 A4:1 G4 B4 D5:3 E5:1 C#5 A4|D5:10 - A4 C5');
 line(3,19,'-:8 A5 F#5 E5 D5',62);
 line(3,24,theme,77,3);
 line(0,24,'A4:10 -:6|D4:7 F4:1 A4:6|C5:6 - E5:4 C5:4|A4:10',64);
 line(0,28,'Bb4:4 D5:3 F5:1 A5:6 G5|F5:3 D5:1 C5:4 - A4 Bb4 D5|E5:8 G5:3 E5:1 C5 G4|Bb4:6 A4 F4:6| - F4 Bb4 D5 F5:3 A5:1 G5 F5|E5:6 C5:3 B4:1 A4:6| - A4 C5 D5 E5 F5 A5:4|G5:5 Eb5:1 C5:4 Bb4 Ab4 G4|F4:4 A4 Bb4 D5:6 F5| - G5 F5 D5 Bb4:3 A4:1 G4 F4|A4:9 G4:1 F4:4| - F#4 A4 C5 D5:3 D#5:1 F#5 A5',78);
 // A close, syncopated mallet and bass duet.
 line(5,40,'E4 G4 B4:1 D5:1 - B4 G4 F#4 E4| - G4 B4 D5 E5:3 D5:1 B4 G4|F#4:3 A4:1 B4 D5 C#5:4 - F#4|G4 A#4 C#5 E5 G5:1 F#5:1 E5 C#5 A#4|B4:4 - D5 F#5 A5 F#5 D5|B4 A4 G4:3 B4:1 D5:4 E5 F#5|G5:3 F#5:1 E5 B4 G4:3 A4:1 B4 D5|C#5:4 Bb4 G4 E4:4',86);
 line(0,42,'-:8 B4:4 A4 F#4|E4:7 F#4:1 G4:6|F#4:6 - B4:6|D5:5 B4:1 A4:4| -:8 B4 D5 E5 G5|E5:4 C#5:4 - A4 Bb4 C#5',74);
 line(0,48,'D5:3 A4:1 F#4 A4 C#5 D5 E5 F#5|G5:4 E5:3 D5:1 B4:4 G4 A4|B4 D5 F#5 A5:3 G5:1 F#5 D5 B4|C5:4 D5 E5 F5 A5:4 F5|G#5:3 E5:1 C#5:4 - A4 C#5 E5|G5 F#5 D#5 B4 A4:3 C5:1 D5 D#5|E5:4 G5:3 F#5:1 E5 B4 G4 F#4|E4:3 A4:1 B4 D5 E5:4 C#5 A4',84);
 line(0,56,'- A4 D5:3 E5:1 F#5:4 E5 D5|C#5:1 Bb4:1 G4:1 E4:1| -:6 F#4 A4:3 B4:1 D5:4|B4:8 A4:6|G4 B4 D5:3 E5:1 F#5:6|F5:6 E5 D5:5 C5:1 Bb4|A4:12| -:8 Bb4:3 A4:1 E4:4', 70);
 line(3,64,'- A4 D5:3 E5:1 F5:6|Eb5:8 -:6 D5|C#5:8 A4:6|Ab4:10| -:8 E5 F5 A5:4|G5:5 Eb5:1 D5:6|C#5:3 Bb4:1 G4:4 - E4 G4 Bb4|A4:6',59);
 line(0,72,'- A4 D5:3 E5:1 F5:5 E5:1 D5|C5:6 Ab4 Eb4:4 G4:4|Bb4:6 G4:4 - Eb5 D5|C5:3 Ab4:1 G4 Eb4 D4:6| - D4 G4 A4 Bb4:4 A4 G4|F4:5 A4:1 Bb4 D5:6|E5:5 B4:1 G4:4 F#4 G4 B4|D5:6 E5:4 -:6',70);
 line(0,80,theme,78,-7);
 line(3,80,' -:6 D5 G5 A5:4 B5|E5:8 D5:4| -:4 B4 D5 F#5:6|E5:10',64);
 line(0,84,'C5:4 E5:3 G5:1 B5:6 A5|F#5:6 E5 C5:3 A4:1 F#4 A4|B4:10 - D5 G5|A5:3 F#5:1 E5 C5 A4:6| - D5 G5:3 A5:1 B5:5 A5:1 G5|E5:4 - G5 B5:3 G5:1 E5 D5|F#5:5 D5:1 B4:4 - A4 B4|C5 D5 D#5 F#5 G5:4 F#5 D#5|E5:6 B4 G4 B4 E5 F#5|A5:6 G5 F#5:3 E5:1 D5 B4|C#5:4 E5 F#5 A5:4 G#5 E5|F#5:6 E5 D#5:4 -:4',82);
 line(0,96,theme+'|'+answer,84,2);
 line(3,96,theme,64,-10);
 line(0,104,'C#5 E5 G#5:3 B5:1 A5:6 E5|D#5:4 B4:3 G#4:1 F#4:4 B4 D#5|E5:6 G#5 B5:3 G#5:1 E5 B4|C5 A4 F#4 A4 C5 E5 F#5 A5|B5:6 A5 G5:3 F#5:1 D5 B4|E5:4 G5:3 E5:1 D5:4 C5 G4|A4:3 C#5:1 E5 F#5 G#5:3 F#5:1 D#5 B4|E5:13',85);
 line(3,112,'- B4 E5:3 F#5:1 G#5:6|G5:6 E5 D5:6|C#5:6 B4 - E5 A5:4|F#5:8 D5:4',63);
 line(0,114,' -:8 A4 B4 C#5 E5|D5:5 B4:1 A4:6|G#4:6 B4 E5:3 F#5:1 G#5:4|C#5:6 B4:4 - F#5 D#5|E5:12',69);
 line(3,118,' -:6 B4 E5:3 F#5:1 G#5:4',61);
 const shape=s=>book[s][1].split(' ').map(key);
 chart.forEach((bar,b)=>{
  const split=bar.split('/'),fast=b>=40&&b<56||b>=88&&b<112,dark=b>=64&&b<80;
  labels.push(split.map(s=>book[s][0]));
  if(b===119)return;
  split.forEach((s,i)=>{
   let [root,...q]=shape(s),len=16/split.length,t=i*len,next=shape(split[i+1]||chart[b+1].split('/')[0])[0];
   const chord=(at,d,v)=>q.forEach((p,j)=>put(1,b,t+at+j*.095,d,p,v-j*1.4));
   if(b===57){chord(0,3,92);put(2,b,0,3,root,86);return}
   if(!fast||b%4===0||b>=96){
    q.forEach((p,j)=>{if(j!==1)put(4,b,t+.07*j,len-(b===118?2:0),p+(j===0?0:12),dark?54:b>=96?56:46)})
   }
   if(len===8)chord(0,6,67);
   else if(fast){
    for(let [a,d] of [[[0,4],[6,2],[11,4]],[[2,3],[7,2],[10,5]],[[0,6],[9,2],[14,1.6]],[[0,3],[5,3],[10,4]]][b%4])chord(a,d,a===0?73:61)
   }else if(b<8||dark||b>=112||b===58){
    chord(b===58?4:0,11,dark?50:62);
    if(b%2===0&&b<118)put(1,b,10,5,q[1]+12,52)
   }else{
    chord(b%4===1?2:0,7,66);chord(b%2?10:9,4.6,57)
   }
   let bass=(a,d,n,v=75,slide=0)=>put(2,b,t+a,d,n,v,slide);
   if(len===8)bass(0,7,root);
   else if(b<8||dark||b>=112||b===58){
    if(b!==65&&b!==67)bass(b===58?4:0,b===58?10:14,root,64);
    if(b>=72&&b<80)bass(11,3,root+12,52,1)
   }else{
    const fifth=root+7,approach=next+(next>root?-1:1);
    bass(0,fast?4.2:6,root,83);
    if(fast){
     bass(5,1,root+12,53);bass(6,2.5,b%2?fifth:root,73);
     bass(9,1.6,root+12,72,1);bass(12,2,b%3?fifth:root,69);
     bass(15,.85,approach,60)
    }else{
     bass(b%2?7:8,3,b%3?fifth:root,68);
     bass(12,2.7,root+12,61,1);if(b%2)bass(15,.88,approach,56)
    }
   }
   if(len===16&&(b<40||b>=80&&b<96||b>=112&&b<117||b>=68&&b<76)){
    const pattern=b<8||b>=112?[0,3,6,10]:dark?[1,7,9]:b%2?[2,5,8,12,14]:[0,3,6,9,12,15];
    pattern.forEach((a,j)=>put(5,b,a,3.2,q[[0,1,2,3,2,1][j]]+(dark?0:12),dark?40:49+8*(j%2)))
   }
  });
  const drum=(a,p,v)=>put(6,b,a,.7,p,v);
  if([8,24,40,48,56,80,88,96,104,112].includes(b))drum(0,49,58);
  if(b===57){[0,1,2,3].forEach((a,j)=>drum(a,50-3*j,87-j*6));return}
  if(b<6||b>=56&&b<60||b>=64&&b<76||b>=112)return;
  if(b>=60&&b<80||b<8||b>=80&&b<84){
   [0,6,10].forEach((a,j)=>drum(a,45+j*2,45+j*5));return
  }
  for(let a=0;a<16;a+=2)drum(a+(a%4?.16:0),a===14&&b%2?46:42,a%4?40:51);
  for(let a of fast?[0,3,7,10]:b%2?[0,7,10]:[0,6,10])drum(a,36,a?73:87);
  for(let a of [4,12])drum(a+.12,38,fast?71:58);
  if(fast){drum(6.2,38,32);drum(15,38,36)}
  if(b%4===3)[11,13,14,15].forEach((a,j)=>drum(a,50-3*j,54+j*6));
  else if(b%2)[3,9,11].forEach((a,j)=>drum(a,48-j*2,47))
 });
 // Exhibit cues share a separately switchable bus. They are omitted in GM.
 for(let [b,t,type,d,v] of [[0,1,0,6,65],[0,9,1,5,52],[2,3,0,5,56],[6,8,1,5,48],[23,11,2,10,65],[25,4,3,7,53],[31,6,2,9,54],[38,11,3,7,53],[39,11,0,6,63],[41,9,1,5,51],[55,13,0,4,55],[66,7,4,19,78],[70,2,4,11,62],[79,9,1,5,59],[80,1,0,6,56],[94,10,2,8,46],[117,5,0,6,53],[118,3,1,5,47]])put(7,b,t,d,60+type,v);
 return {scenes,labels,notes:events.sort((a,b)=>a[0]-b[0]),bpm:96,bars:chart.length}
}
