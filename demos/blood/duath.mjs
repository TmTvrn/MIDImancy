// Duath Maethor on Blood instruments. The opening, the verse and the last chord are
// transcription V3; the chorus is V4. Each section has other players, and the notes of both
// transcriptions stay as they are: only octaves move, and broken chords are added.
// Times are in beats. render.mjs --score duath plays it.
import fs from 'node:fs';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
export {phrase,groove} from './song.mjs';
const root=fileURLToPath(new URL('../..',import.meta.url));
export const title='Duath Maethor',about='Transcriptions V3 and V4, played by six bands in turn.',bars=39,bpm=105,seconds=beat=>beat*60/bpm;
export const scenes=[{name:'Opening',bar:0,bars:4},{name:'Tavern verse',bar:4,bars:8},{name:'Hall chorus',bar:12,bars:8},{name:'Jazz club verse',bar:20,bars:8},{name:'Full chorus',bar:28,bars:8},{name:'Last chord',bar:36,bars:3}];
let state=11;const rand=()=>(state=Math.imul(state,1664525)+1013904223>>>0)/2**32,near=(x,w)=>x+(rand()-.5)*2*w;
// Both transcriptions as [beat, length, key, velocity from 0 to 1], one list per part.
function readV3(){
 const dir=fs.mkdtempSync(os.tmpdir()+'/duath-');execFileSync('python3',[root+'spectrum/duath/v3/score.py'],{cwd:dir});const b=fs.readFileSync(dir+'/Duath-v3.mid'),out=[];fs.rmSync(dir,{recursive:true});
 for(let i=14;i<b.length;){
  const end=i+8+b.readUInt32BE(i+4),open={},notes=[];let t=0;i+=8;
  const vlq=()=>{let v=0,c;do{c=b[i++];v=v<<7|c&127}while(c&128);return v};
  while(i<end){t+=vlq();const s=b[i++];if(s===255){i++;i+=vlq()}else if(s>>4===12)i++;else{const p=b[i++],v=b[i++];if(s>>4===9&&v)open[p]=[t,v];else if(open[p]){notes.push([open[p][0]/480,(t-open[p][0])/480,p,open[p][1]/127]);delete open[p]}}}
  out.push(notes);i=end
 }
 return out.slice(1)
}
const [tune,harmony,bass,second,drums]=readV3();
const song4=new Function(fs.readFileSync(root+'src/page/studio/song.js','utf8')+';return notes')();
const v4=Array.from({length:7},(_,k)=>song4.filter(n=>n[4]===k).map(([t,d,p,v])=>[t/480,d/480,p,v/127]));
// The notes of a list from one beat to another, moved to a bar. fold keeps them on the instrument.
const take=(list,bar,{from=0,to=1e9,up=0,vel=1,gate=1,loose=.006,low=0,high=127,legato=false}={})=>list.filter(n=>n[0]>=from-.08&&n[0]<to-.08).map(([t,d,p,v],i,all)=>{
 let key=p+up;while(key<low)key+=12;while(key>high)key-=12;const before=all[i-1];
 return {at:Math.max(0,near(t-from+bar*4,loose)),length:Math.max(.08,d*gate),key,velocity:Math.min(1,Math.max(.08,near(v*vel,.02))),...legato&&before&&t-before[0]-before[1]<.06&&d<1.1&&{articulation:'legato'}}
});
// What sounds at a beat of the verse, and of the chorus, as note names from low to high.
const sounding=(lists,t)=>[...new Set(lists.flat().filter(n=>n[0]<=t+.15&&n[0]+n[1]>t+.05).map(n=>n[2]%12))].sort((a,b)=>a-b);
function broken(lists,bar,from,to,{step=.5,low=55,run=[0,2,1,3,2,4,3,1],vel=.5,length=1.1,high=127}={}){
 const out=[];let c=[];for(let t=from,i=0;t<to-.01;t+=step,i++){const now=sounding(lists,t);if(now.length>1)c=now;if(!c.length)continue;const k=run[i%run.length];let key=low+((c[k%c.length]-low)%12+12)%12+12*Math.floor(k/c.length);while(key>high)key-=12;out.push({at:near(t-from+bar*4,.01),length,key,velocity:near(vel+(t%2===0?.1:0),.04)})}return out
}
// Two notes of one key never overlap on one instrument.
const clean=notes=>{const last={},out=[];for(const n of notes.sort((a,b)=>a.at-b.at)){const was=last[n.key];if(was){if(n.at-was.at<.05)continue;if(was.at+was.length>n.at-.02)was.length=Math.max(.05,n.at-was.at-.02)}last[n.key]=n;out.push(n)}return out};
const breathe=(from,to,low=.6,high=1)=>{const out=[];for(let b=from;b<to;b+=2)out.push({at:b*4,value:low,over:0},{at:b*4+.01,value:high,over:3.5},{at:b*4+4.5,value:low,over:3});return out};
const tracks=[],part=(scene,id,label,sound,notes,o={})=>tracks.push({id,label,scene,...typeof sound==='string'?{instrument:sound}:sound,notes:clean(notes).map(n=>sound.kit?{at:n.at,key:n.key,velocity:n.velocity}:n),level:-24,pan:0,send:.25,...o}),kit=id=>({kit:id});
const V=16,M=32,E=48; // beats in V3: the verse, its second half, the last chord
// Opening: piano alone, then bass, chimes and a flute that leads in.
part(0,'grand','Jazz grand','jazz_grand',[...take(harmony,0,{to:V,vel:.95,gate:1.05}),...take(bass,0,{to:V,up:12,vel:.7})],{level:-20,pan:-.1,send:.35});
part(0,'bass0','Upright bass','upright_bass',take(bass,0,{to:V,low:28,vel:.85}),{level:-23,send:.12});
part(0,'chimes','Hand chimes','hand_chimes',take(second,0,{to:V,up:12,low:48,high:84}),{level:-27,pan:.35,send:.5});
part(0,'glass0','Bowed glass','bowed_glass',take(harmony,0,{to:V,up:12,vel:.7,gate:1.2}).filter((_,i)=>i%2),{level:-31,pan:.3,send:.6});
part(0,'flute','Concert flute','concert_flute',take(tune,0,{to:V,up:12,legato:true}),{level:-21,pan:.1,send:.4});
// Verse: the tavern.
part(1,'violin','Solo violin','solo_violin',take(tune,4,{from:V,to:E,legato:true,low:55}),{level:-17.5,pan:.1,send:.35,lanes:{dynamics:breathe(4,12,.75)}});
part(1,'nylon','Nylon guitar','nylon_guitar',broken([harmony,bass,second],4,V,E,{low:52,vel:.5}),{level:-23,pan:-.35});
part(1,'accordion','Accordion','accordion',take(harmony,4,{from:V,to:E,gate:.95,vel:.9}),{level:-26,pan:.35});
part(1,'recorder','Recorder','recorder',take(second,4,{from:V,to:E,up:12,low:60,high:86}),{level:-25,pan:.45,send:.4});
part(1,'bass1','Upright bass','upright_bass',take(bass,4,{from:V,to:E,gate:.92}),{level:-20,send:.1});
part(1,'folk','Folk percussion',kit('chamber_folk'),take(drums,4,{from:V,to:E}),{level:-22,send:.25});
part(1,'mandolin','Mandolin','mandolin',take(harmony,8,{from:M,to:E,gate:.6,low:55,vel:1.1}).flatMap(n=>[0,1.5].filter(b=>b<n.length*1.5).map(b=>({...n,at:n.at+b,length:.3}))),{level:-27,pan:-.5});
// Chorus: the hall.
part(2,'oboe','Oboe','oboe',take(v4[0],12,{legato:true}),{level:-19,pan:.1,send:.4,lanes:{dynamics:breathe(12,20,.75)}});
part(2,'horn','French horn','french_horn',take(v4[0],16,{from:16,up:-12,vel:.9}),{level:-22,pan:-.25,send:.5,lanes:{dynamics:breathe(16,20,.7)}});
part(2,'harp','Concert harp','concert_harp',take(v4[1],12,{gate:2}),{level:-22.5,pan:-.3,send:.4});
part(2,'strings','Chamber strings','chamber_strings',take(v4[4],12),{level:-22,send:.5,lanes:{dynamics:breathe(12,20,.7)}});
part(2,'pizz','Pizzicato strings','pizzicato_strings',take(v4[5],12),{level:-27,pan:.3,send:.4});
part(2,'flute2','Concert flute','concert_flute',take(v4[3],12,{}),{level:-23,pan:.35,send:.45});
part(2,'tuba','Tuba','tuba',take(v4[2],12),{level:-26,send:.3});
part(2,'cello','Cello','bowed_cello',take(v4[2],12,{up:12,low:36}),{level:-23,pan:.2,send:.35});
part(2,'orchestra','Orchestral kit',kit('orchestral'),take(v4[6],12,{vel:.9}),{level:-21,send:.35});
// Verse again: late at the jazz club.
part(3,'mute','Muted trumpet','muted_trumpet',take(tune,20,{from:V,to:M,low:54,legato:true}),{level:-19,pan:.1,send:.3,lanes:{dynamics:breathe(20,24,.75)}});
part(3,'sax','Tenor sax','tenor_sax',take(tune,24,{from:M,to:E,low:44,high:77,legato:true}),{level:-18,pan:-.05,send:.3,lanes:{dynamics:breathe(24,28,.75)}});
part(3,'rhodes','Tine piano','rhodes_mk1',take(harmony,20,{from:V,to:E,gate:.7,vel:1.15}),{level:-22,pan:-.25});
part(3,'vibes','Vibraphone','vibraphone',[...take(second,20,{from:V,to:E,up:12,low:53,high:89}),...broken([harmony,bass],24,M,E,{step:1.5,low:65,high:89,vel:.42,run:[2,0,3,1]})],{level:-25,pan:.35,send:.35});
part(3,'bass3','Upright bass','upright_bass',take(bass,20,{from:V,to:E}),{level:-19.5,send:.08});
part(3,'guitar','Jazz guitar','jazz_guitar',take(harmony,24,{from:M,to:E,gate:.25,low:50,vel:1}).flatMap(n=>[0,1].map(b=>({...n,at:n.at+1+b,length:.25}))).filter(n=>n.at<112),{level:-27,pan:.5});
part(3,'brushes','Jazz brush kit',kit('jazz_brush'),take(drums,20,{from:V,to:E}),{level:-23.5,send:.2});
// Last chorus: everyone.
part(4,'lead4','Solo violin','solo_violin',take(v4[0],28,{up:12,legato:true}),{level:-19.5,pan:.2,send:.4,lanes:{dynamics:breathe(28,36,.8)}});
part(4,'trumpet','Trumpet','trumpet',take(v4[0],28,{legato:true}),{level:-19,pan:-.1,send:.35,lanes:{dynamics:breathe(28,36,.8)}});
part(4,'brass','Brass section','brass_section',take(v4[4],28,{vel:1.1}),{level:-23,send:.4,lanes:{dynamics:breathe(28,36,.65)}});
part(4,'coil','Electric guitar','coil_guitar',take(v4[1],28),{level:-23,pan:-.45});
part(4,'grand4','Jazz grand','jazz_grand',[...take(v4[1],28,{vel:1.05}),...broken([v4[1],v4[4]],32,16,32,{step:.25,low:72,vel:.42,length:.5})],{level:-22,pan:.35,send:.3});
part(4,'strings4','Chamber strings','chamber_strings',take(v4[4],28,{up:12}),{level:-23,send:.45});
part(4,'bells','Glockenspiel','glockenspiel',take(v4[3],28,{up:12,low:79,high:108}),{level:-27,pan:.45,send:.5});
part(4,'pluck','FM pluck','fm_pluck',take(v4[5],28,{up:12}),{level:-26,pan:-.3,send:.35});
part(4,'bass4','Electric bass','electric_bass',take(v4[2],28),{level:-19,send:.05});
part(4,'sub','Analog sub','analog_sub',take(v4[2],28,{low:24,high:52}),{level:-26,send:0});
part(4,'studio','Studio kit',kit('studio_tight'),take(v4[6],28),{level:-18.5,send:.15});
// The last chord of V3, and the tune's first notes on a music box.
part(5,'grand5','Jazz grand','jazz_grand',take(harmony,36,{from:E,gate:1.3}),{level:-27,send:.4});
part(5,'strings5','Chamber strings','chamber_strings',take(harmony,36,{from:E}),{level:-24,send:.5,lanes:{dynamics:[{at:144,value:.85,over:0},{at:146,value:.25,over:6}]}});
part(5,'bass5','Upright bass','upright_bass',take(bass,36,{from:E}),{level:-22,send:.2});
part(5,'violin5','Solo violin','solo_violin',take(tune,36,{from:E}),{level:-21,pan:.15,send:.5,lanes:{dynamics:[{at:144,value:.8,over:0},{at:147,value:.3,over:4}]}});
part(5,'box','Music box','music_box',[[2,76],[2.5,81],[3.5,82],[4,83],[5,79],[6,88]].map(([b,key])=>({at:144+b,length:3,key,velocity:.5})),{level:-27,pan:.3,send:.55});
export {tracks};
