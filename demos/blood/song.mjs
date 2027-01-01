// "Six Rooms": one tune that walks through six scenes, each with other players. Every
// sound is a Blood catalog instrument or kit. Times are in beats here. render.mjs turns
// them into seconds, so that the page can render a part again on another instrument.
export const title='Six Rooms',scenes=[
 {name:'Kindling',bar:0,bars:12},{name:'Tavern',bar:12,bars:16},{name:'Back room',bar:28,bars:8},
 {name:'Engine',bar:36,bars:8},{name:'Hall',bar:44,bars:16},{name:'Embers',bar:60,bars:8}];
export const bars=68,tempos=[[0,104],[28*4,100],[36*4,104],[60*4,92],[64*4,82],[66*4,66]];
// Seconds from the start to a beat.
export const seconds=beat=>tempos.reduce((s,[from,bpm],i)=>s+Math.max(0,Math.min(beat,tempos[i+1]?.[0]??Infinity)-from)*60/bpm,0);
let state=7;const rand=()=>(state=Math.imul(state,1664525)+1013904223>>>0)/2**32,near=(x,w)=>x+(rand()-.5)*2*w;
const chords={Dm:[50,57,62,65,69],Bb:[46,53,58,62,65],F:[41,53,57,60,65],C:[48,55,60,64,67],Gm:[43,50,58,62,67],A:[45,52,57,61,64],B7:[47,54,57,63,66],
 Em:[52,59,64,67,71],CC:[48,55,60,64,67],G:[43,55,59,62,67],D:[50,57,62,66,69],Am:[45,52,57,60,64],B:[47,54,59,63,66],E:[40,52,56,59,64]};
const first=['Dm','Bb','F','C','Gm','Bb','A','Dm'],hall=['Em','CC','G','D','Am','CC','B','Em'];
// The tune: [key, beats] with 0 for a rest. Eight bars.
const tune=[[69,.5],[74,1],[76,.5],[77,1.5],[76,.5], [74,1.5],[77,.5],[74,1],[70,1], [72,1],[77,.5],[79,.5],[81,1.5],[79,.5], [79,1],[76,1],[72,1.5],[0,.5],
 [70,.5],[74,1],[79,.5],[82,1],[81,.5],[79,.5], [77,1.5],[79,.5],[77,1],[74,1], [76,1],[81,1],[79,.5],[77,.5],[73,1], [74,3],[0,1]];
// The same tune, bent over jazz changes.
const late=[[69,.5],[74,1],[76,.5],[77,1.5],[76,.5], [74,1.5],[77,.5],[74,1],[71,1], [79,1.5],[76,.5],[74,1],[71,1], [72,1],[76,1],[69,1.5],[0,.5],
 [74,.5],[77,1],[81,.5],[81,1],[79,.5],[77,.5], [79,1.5],[77,.5],[76,1],[70,1], [73,1],[77,1],[76,.5],[73,.5],[69,1], [76,3],[0,1]];
function sing(list,bar,{up=0,vel=.72,legato=.97,loose=.012}={}){
 const out=[];let at=bar*4;
 for(const [i,[key,beats]] of list.entries()){
  // A phrase leans on its top notes and on the first beat of a bar.
  if(key)out.push({at:Math.max(0,near(at,loose)),length:beats*legato,key:key+up,velocity:Math.min(1,near(vel+(at%4===0?.06:0)+(key-75)*.008,.03)),...i&&list[i-1][0]&&beats<1&&{articulation:'legato'}});
  at+=beats
 }
 return out
}
const swing=at=>{const f=at%1;return Math.abs(f-.5)<.01?at+.14:at};
const across=(from,names,f)=>names.flatMap((name,i)=>f(chords[name],(from+i)*4,i,name));
const hit=(at,key,velocity,more)=>({at:Math.max(0,near(at,.006)),key,velocity:Math.min(1,Math.max(.05,near(velocity,.04))),...more});
const tracks=[];
// level is the loudness the part is set to, in LUFS over its own notes. send goes to the room.
const part=(scene,id,label,sound,notes,o={})=>tracks.push({id,label,scene,...sound,notes:notes.sort((a,b)=>a.at-b.at),level:-24,pan:0,send:.25,...o});
const play=id=>({instrument:id}),kit=id=>({kit:id});
const breathe=(from,to,low=.55,high=1)=>{const out=[];for(let b=from;b<to;b+=4)out.push({at:b*4,value:low,over:0},{at:b*4+.01,value:high,over:8},{at:b*4+9,value:low,over:6});return out};

// Kindling: a harp, glass and a flute.
const intro=['Dm','Bb','Dm','C',...first];
part(0,'harp','Folk harp',play('folk_harp'),across(0,intro,(c,at,i)=>[0,2,3,4,3,2,3,2].map((k,j)=>({at:near(at+j*.5,.015),length:1.4,key:c[k]+(k?0:0),velocity:near(.5+.1*(j===0)+(i>3?.06:0),.05)}))),{level:-22,pan:-.3,send:.4});
part(0,'glass','Bowed glass',play('bowed_glass'),across(0,intro,(c,at)=>[c[2]+12,c[3]+12].map(key=>({at,length:4.1,key,velocity:.5}))),{level:-30,pan:.25,send:.6,lanes:{dynamics:[{at:0,value:.3},{at:0,value:1,over:10}]}});
part(0,'kalimba','Kalimba',play('kalimba'),across(2,intro.slice(2),(c,at,i)=>[[.5,4,0],[2,3,0],[2.5,4,12],...i%2?[[3.5,2,12]]:[]].map(([b,k,up])=>({at:near(at+b,.02),length:1,key:Math.min(84,c[k]+12-(c[k]+12+up>84?12:0)+up),velocity:near(.5,.08)}))),{level:-28,pan:.45,send:.35});
part(0,'flute','Concert flute',play('concert_flute'),sing(tune,4,{vel:.66}),{level:-20,pan:.05,send:.45,lanes:{dynamics:breathe(4,12,.7)}});
// Tavern: a dance, twice round.
const twice=[...first,...first];
const bassLine=across(12,twice,(c,at,i)=>{const r=c[0]>=45?c[0]-12:c[0],next=(chords[twice[i+1]]??chords.Dm)[0],n=next>=45?next-12:next;return [[0,r,.9],[1.5,r,.4],[2,r+7,.9],[3.5,n+(n>r?-1:1),.4]].map(([b,key,length])=>({at:near(at+b,.01),length,key:Math.max(28,key),velocity:near(b%2?.6:.78,.05)}))});
const walk=[[38,41,45,42],[43,47,50,49],[48,47,45,43],[41,45,48,47],[46,45,41,40],[40,43,46,44],[45,49,52,40],[38,45,50,38]].flatMap((b,i)=>b.map((key,j)=>({at:near((28+i)*4+j,.012),length:.92,key,velocity:near(.74,.06)})));
part(1,'bass','Upright bass',play('upright_bass'),[...bassLine,...walk],{level:-20,send:.1});
part(1,'folkkit','Folk percussion',kit('chamber_folk'),twice.flatMap((_,i)=>{const at=(12+i)*4,more=i>7;return [hit(at,36,.85),hit(at+1.5,36,.5),hit(at+2,36,.72),hit(at+1,54,.5),hit(at+3,54,.6),...[0,.5,1,1.5,2,2.5,3,3.5].map(b=>hit(at+b,70,b%1?.5:.3)),...more?[hit(at+.75,60,.4),hit(at+1.75,61,.5),hit(at+2.5,60,.55),hit(at+3.25,61,.4),hit(at+3.5,60,.6)]:[],...i%8===7?[hit(at+3,62,.7),hit(at+3.25,63,.6),hit(at+3.5,64,.75),hit(at+3.75,64,.8)]:[]]}),{level:-22,pan:.1,send:.25});
part(1,'mandolin','Mandolin',play('mandolin'),across(12,twice,(c,at,i)=>(i<8?[1,1.5,3,3.5]:[.5,1,1.5,2.5,3,3.25,3.5,3.75]).flatMap(b=>[c[2],c[3],c[4]].map((k,s)=>({at:at+b+s*.012,length:.22,key:k<58?k+12:k,velocity:near(b%1?.48:.68,.05)})))),{level:-25,pan:-.45,send:.2});
part(1,'violin','Solo violin',play('solo_violin'),[...sing(tune,12,{vel:.78}),...sing(tune,20,{vel:.85}),...sing(tune,52,{up:14,vel:.8})],{level:-18,pan:.15,send:.35,lanes:{dynamics:[...breathe(12,28,.75),{at:52*4,value:.85}]}});
part(1,'accordion','Accordion',play('accordion'),across(12,twice,(c,at,i)=>i<8?[c[1],c[2],c[3]].map(key=>({at,length:3.9,key,velocity:.5})):[0,2].flatMap(b=>[c[1],c[2],c[3],c[4]].map(key=>({at:at+b,length:b?1.4:1.8,key,velocity:.6})))),{level:-26,pan:.4,send:.25,lanes:{dynamics:breathe(12,28,.6)}});
part(1,'clarinet','Clarinet',play('clarinet'),[[62,2],[65,2],[65,2],[62,2],[69,2],[65,2],[67,2],[64,1.5],[0,.5],[62,1],[67,1],[70,2],[70,2],[65,2],[69,1],[67,1],[64,1],[61,1],[62,3],[0,1]].reduce((o,[key,len])=>{if(key)o.list.push({at:near(o.at,.015),length:len*.98,key,velocity:.62,articulation:'legato'});o.at+=len;return o},{at:80,list:[]}).list,{level:-23,pan:-.2,send:.35});
// Back room: swung, with mutes and a tine piano.
const changes=[[53,57,60,64],[53,57,59,64],[52,55,59,62],[52,57,60,67],[53,57,62,64],[55,58,62,64],[55,59,61,65],[53,59,64,69]];
part(2,'rhodes','Tine piano',play('rhodes_mk1'),changes.flatMap((c,i)=>[[0,1.3],[i%2?1.5:2.5,.5],...i===7?[]:[[3.5,.35]]].flatMap(([b,length])=>c.map((key,s)=>({at:near(swing(112+i*4+b),.01)+s*.004,length,key,velocity:near(b?.5:.62,.05)})))),{level:-22,pan:-.25,send:.2});
part(2,'jazzkit','Jazz kit',kit('jazz_stick'),changes.flatMap((_,i)=>{const at=112+i*4;return [...[0,1,1.5,2,3,3.5].map(b=>hit(swing(at+b),51,b%1?.42:b%2?.66:.55)),hit(at+1,44,.5),hit(at+3,44,.5),hit(at,36,.3),hit(at+2,36,.25),hit(swing(at+(i%2?2.5:1.5)),38,.28),...i%4===3?[hit(swing(at+2.5),38,.5),hit(at+3,48,.5),hit(swing(at+3.5),45,.6)]:[]]}),{level:-23,pan:.1,send:.2});
part(2,'mute','Muted trumpet',play('muted_trumpet'),sing(late,28,{vel:.64,loose:.02}).map(n=>({...n,at:swing(n.at)})),{level:-20,pan:.1,send:.3,lanes:{dynamics:breathe(28,36,.7)}});
part(2,'vibes','Vibraphone',play('vibraphone'),[[3,[72,76,79]],[7,[71,77]],[10.5,[74]],[11,[79]],[11.5,[83]],[15,[72,76,81]],[19.5,[81]],[20,[79]],[20.5,[76]],[21,[74]],[23,[70,76,79]],[26.5,[73]],[27,[77]],[27.5,[81]],[29,[76,83]],[30,[74,81]],[31,[69,77]]].flatMap(([b,keys])=>keys.map(key=>({at:near(swing(112+b),.015),length:1.5,key,velocity:near(.55,.07)}))),{level:-25,pan:.5,send:.3});
// Engine: the synths, a sub, and a cello on top.
const gears=['Dm','Dm','Bb','Bb','Gm','Gm','A','B7'];
part(3,'reese','Reese',play('reese'),across(36,gears,(c,at)=>[[0,1.4],[1.5,.9],[2.75,.65],[3.5,.4]].map(([b,length])=>({at:at+b,length,key:c[0]-12<24?c[0]:c[0]-12,velocity:b?.7:.9}))),{level:-21,send:0});
part(3,'electro','Electronic kit',kit('electronic'),gears.flatMap((_,i)=>{const at=144+i*4,end=i===7;return [hit(at,35,.95),hit(at+1.5,36,.7),hit(at+2.75,36,.8),hit(at+1,38,.85),hit(at+3,38,.9),...i>1?[hit(at+1,39,.5),hit(at+3,39,.55)]:[],...Array.from({length:16},(_,j)=>hit(at+j/4,42,j%4===0?.5:j%2?.22:.36)),...i%2?[hit(at+3.5,46,.5)]:[],...end?Array.from({length:8},(_,j)=>hit(at+2+j/4,38,.4+j*.07)):[]]}),{level:-19,send:.05});
part(3,'pluck','FM pluck',play('fm_pluck'),across(36,gears,(c,at)=>Array.from({length:16},(_,j)=>({at:at+j/4,length:.2,key:c[[1,2,3,4,3,2,4,3][j%8]]+(j%8===6?12:0)+(j>11?12:0),velocity:near(j%4?.45:.65,.04)}))),{level:-25,pan:-.35,send:.25});
part(3,'metal','Modal metal',play('modal_metal'),across(36,gears,(c,at,i)=>[[i%2?2.5:.5,c[4]+12],[3.25,c[3]+12]].map(([b,key])=>({at:at+b,length:.6,key,velocity:.5}))),{level:-29,pan:.5,send:.4});
part(3,'cello','Cello',play('bowed_cello'),[...[[57,1],[62,2],[64,1],[65,3],[64,1],[62,3],[65,1],[62,2],[58,2],[58,1],[62,2],[67,1],[70,3],[69,1],[69,2],[67,1],[64,1],[63,4]].reduce((o,[key,len])=>{o.list.push({at:near(o.at,.015),length:len*.99,key,velocity:.8,articulation:'legato'});o.at+=len;return o},{at:144,list:[]}).list],{level:-18,pan:.05,send:.35,lanes:{dynamics:[{at:144,value:.7},{at:144,value:1,over:28}]}});
part(3,'brass','Brass section',play('brass_section'),[...across(40,gears.slice(4),(c,at,i)=>(i===3?[[0,2],[2,1.9]]:[[0,.3],[1.5,.3],[2.75,.5]]).flatMap(([b,length])=>[c[1],c[2],c[3],c[4]].map(key=>({at:at+b,length,key,velocity:i===3?.85:.75})))),...across(52,hall,(c,at,i)=>i%2?[[2.5,.3],[3,.8]].flatMap(([b,length])=>[c[2],c[3],c[4]].map(key=>({at:at+b,length,key,velocity:.8}))):[])],{level:-22,pan:-.15,send:.3});
// Hall: a step higher, everyone.
const great=[...hall,...hall];
part(4,'strings','Chamber strings',play('chamber_strings'),across(44,great,(c,at)=>[c[0],c[2],c[3],c[4]].map(key=>({at,length:3.98,key,velocity:.72}))),{level:-21,pan:0,send:.45,lanes:{dynamics:[{at:176,value:.6},{at:176,value:1,over:28}]}});
part(4,'horn','French horn',play('french_horn'),[...sing(tune,44,{up:-10,vel:.82}),...across(52,hall,(c,at)=>[{at,length:1.95,key:c[3]>67?c[3]-12:c[3],velocity:.72},{at:at+2,length:1.95,key:c[2],velocity:.7,articulation:'legato'}])],{level:-20,pan:-.25,send:.5});
part(4,'trumpet','Trumpet',play('trumpet'),sing(tune,52,{up:2,vel:.84}),{level:-20,pan:.25,send:.4});
part(4,'tuba','Tuba',play('tuba'),across(44,great,(c,at)=>{const r=c[0]>=45?c[0]-12:c[0];return [[0,2.9],[3,.9]].map(([b,length])=>({at:at+b,length,key:r,velocity:.72}))}),{level:-23,send:.25});
part(4,'grand','Jazz grand',play('jazz_grand'),[...across(44,great,(c,at,i)=>[0,1,2,3,4,3,2,1].map((k,j)=>({at:near(at+j/2,.01),length:.7,key:c[k]+(i>7&&j>2&&j<6?12:0),velocity:near(.62+(j===0)*.1,.05)}))),...across(60,hall.slice(0,7),(c,at)=>[0,2,4,3].map((k,j)=>({at:near(at+j,.02),length:1.4,key:c[k],velocity:near(.38,.04)}))),...chords.E.map((key,s)=>({at:268+s*.12,length:6,key,velocity:.4}))],{level:-22,pan:-.1,send:.35,lanes:{sustain:Array.from({length:24},(_,i)=>[{at:176+i*4,value:0},{at:176.15+i*4,value:1}]).flat()}});
part(4,'organ','Pipe organ',play('pipe_organ'),across(52,hall,(c,at)=>[c[0]-12<36?c[0]:c[0]-12,c[1],c[2],c[3]].map(key=>({at,length:3.95,key,velocity:.7}))),{level:-25,send:.5});
part(4,'bells','Tubular bells',play('tubular_bells'),[[176,64],[192,67],[208,71],[208,64],[224,69],[236,71]].map(([at,key])=>({at,length:4,key,velocity:.75})),{level:-25,pan:.35,send:.55});
part(4,'timpani','Timpani',play('timpani'),[...great.flatMap((name,i)=>{const r=chords[name][0],k=r<38?r+12:r>=50?r-12:r,at=176+i*4;return i%8===7?Array.from({length:16},(_,j)=>({at:at+j/4,length:.3,key:40,velocity:.3+j*.035})):[{at,length:1,key:k,velocity:.8},...i%2?[{at:at+3,length:.5,key:k,velocity:.5},{at:at+3.5,length:.5,key:k,velocity:.6}]:[]]}),{at:240,length:2,key:40,velocity:.85}],{level:-24,pan:.15,send:.5});
part(4,'orchestra','Orchestral kit',kit('orchestral'),[...great.flatMap((_,i)=>{const at=176+i*4,more=i>7;return [hit(at,36,more?.85:.7),...i%8===0?[hit(at,49,.8)]:[],...more?[hit(at+1,38,.5),hit(at+2,36,.6),hit(at+3,38,.55),hit(at+3.5,38,.35),hit(at+3.75,38,.4)]:[hit(at+3,38,.3)],...i%8===7?Array.from({length:8},(_,j)=>hit(at+2+j/4,38,.3+j*.07)):[]]}),hit(240,49,.75)],{level:-23,send:.45});
// Embers: a music box has the tune to itself.
part(5,'box','Music box',play('music_box'),[...sing(tune.slice(0,-2),60,{up:14,vel:.55,loose:.02}),{at:268,length:3,key:88,velocity:.5},{at:269.5,length:3,key:83,velocity:.4},{at:270.5,length:3,key:92,velocity:.35}],{level:-22,pan:.1,send:.5});
part(5,'vibebow','Bowed vibraphone',play('bowed_vibes'),across(60,['Em','CC','G','D','Am','CC','B','E'],(c,at)=>[c[3],c[4]].map(key=>({at,length:3.9,key:key<53?key+12:key,velocity:.5}))),{level:-29,pan:-.35,send:.6});
export {tracks};

// A few seconds for each instrument on the shelf: what it is good at, near its own middle.
export function phrase(i){
 const fit=k=>{while(k>i.high)k-=12;while(k<i.low)k+=12;return k},at=(list,step=1)=>list.map(([b,key,length,velocity=.75,articulation])=>({at:b*step,length:length*step,key:fit(key),velocity,...articulation&&{articulation}}));
 const h=i.home;
 if(['cinema_boom','braam'].includes(i.id))return at([[0,h,1.6,.9],[2.2,h-5,2.4,.95]]);
 if(['analog_sub','reese','electric_bass','upright_bass','fuzz_bass'].includes(i.id))return at([[0,h,.4,.9],[.5,h,.2],[.75,h+12,.2],[1,h+7,.4],[1.5,h+10,.4],[2,h+5,.4,.85],[2.5,h+3,.4],[3,h-2,.4],[3.5,h,1.2,.9]],.62);
 if(i.id==='timpani')return at([[0,45,.5,.9],[.75,45,.2],[1,50,.5],[1.5,45,.5],...Array.from({length:10},(_,j)=>[2+j*.12,45,.12,.35+j*.05]),[3.3,38,1.5,1]],.8);
 if(i.player||['harmonica','ocarina'].includes(i.id)){const d=h-69;return at([[0,69+d,.5],[.5,74+d,1,.8],[1.5,76+d,.5,.75,'legato'],[2,77+d,1.5,.85,'legato'],[3.5,76+d,.5,.7,'legato'],[4,74+d,1,.7,'legato'],[5,72+d,.5],[5.5,69+d,2,.7]],.56)}
 if(i.sustain==='held'||['bowed_vibes','bowed_piano','bowed_glass','brushed_piano','chamber_strings','pipe_organ','swell','glass','accordion'].includes(i.id))return at([[0,h,2.4,.7],[0,h+7,2.4,.7],[0,h+15,2.4,.7],[2.5,h-4,2.6,.75],[2.5,h+8,2.6,.75],[2.5,h+12,2.6,.75]]);
 return at([[0,h,1],[.5,h+7,1],[1,h+12,1],[1.5,h+15,1,.8],[2,h+14,1],[2.5,h+12,1],[3,h+7,1],[3.5,h+10,1],[4,h-4,2.5,.7],[4,h+8,2.5,.75],[4,h+12,2.5,.8],[4,h+15,2.5,.85]],.5)
}
export const groove=[0,4].flatMap(at=>[[0,36,.9],[1.5,36,.6],[2.5,36,.75],[1,38,.8],[3,38,.85],[2.25,38,.3],...Array.from({length:8},(_,j)=>[j/2,j===7?46:42,j%2?.35:.55]),...at?[[3.25,48,.7],[3.5,45,.75],[3.75,41,.8]]:[[0,49,.6]]].map(([b,key,velocity])=>({at:(at+b)*.58,key,velocity}))).concat({at:8*.58,key:36,velocity:.9},{at:8*.58,key:49,velocity:.8});
