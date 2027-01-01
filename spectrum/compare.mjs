// Scores three listeners on material whose notes we know: the Blood voice module, the page's own
// note model and trace.py. README.md holds the findings.
//   node spectrum/compare.mjs            every case, about three minutes
//   node spectrum/compare.mjs glide      the cases whose name contains a word
//   node spectrum/compare.mjs --file references/hum.wav    what each hears in your own recording
// Audio goes through renders/compare/, which Git ignores. Needs Python and FFmpeg, as trace.py does.
import fs from 'node:fs';
import {spawnSync,execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {make,render} from '../tests/lib/engine.mjs';
import {bloodModule} from '../tests/lib/blood.mjs';
import {source} from '../tools/source.mjs';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const {BloodVoice,createEar,earWeights,hearDrums,decodeDrums,findBeat,compareNotes}=new Function(source('blood','blood-voice','ear-model','ear','ear-drums','listen','compare-notes')+';return {BloodVoice,createEar,earWeights,hearDrums,decodeDrums,findBeat,compareNotes}')();
const R=48000,module=bloodModule('voice'),ear=createEar(Uint8Array.from(Buffer.from(earWeights,'base64'))),{instantiate,opts}=make(),out='renders/compare/',args=process.argv.slice(2),unit=60/105/480;
fs.mkdirSync(out,{recursive:true});
const median=a=>a.length?[...a].sort((x,y)=>x-y)[a.length>>1]:NaN,pct=x=>Number.isFinite(x)?Math.round(100*x)+'%':'–',f1=(p,r)=>p+r?2*p*r/(p+r):0;
let seed=7;const noise=()=>(seed=seed*16807%2147483647)/1073741823.5-1;
const mono=({data})=>Float32Array.from({length:data.length/2},(_,i)=>(data[2*i]+data[2*i+1])/2);
// Down to the 22,050 Hz the note model hears, through FFmpeg, and the WAV file for trace.py beside it.
function files(name,x){
 const path=out+name.replace(/\W+/g,'-')+'.wav';execFileSync('ffmpeg',['-v','error','-y','-f','f32le','-ar',R,'-ac','1','-i','-','-c:a','pcm_f32le',path],{input:Buffer.from(x.buffer,x.byteOffset,x.byteLength)});
 const b=execFileSync('ffmpeg',['-v','error','-i',path,'-ar','22050','-f','f32le','-'],{maxBuffer:1<<28});return {path,low:new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))}
}

// ---- Material. Notes are [start, end, key]. f0 gives the true pitch in Hz at a time, or 0.
const V4={polish:{power:true,carve:true,pump:true,punch:true,wide:true,master:true}};
const solo=(k,seconds,o={})=>({x:mono(render(instantiate({...opts,...V4,mix:Array.from({length:7},(_,i)=>+(i===k)),...o}),R*seconds)),notes:(o.notes??opts.notes).filter(n=>n[4]===k).map(n=>[n[0]*unit,(n[0]+n[1])*unit,n[2]]).filter(n=>n[0]<seconds-.4)});
const tune=[[0,69],[1,71],[2,72],[3,76],[4,74],[5,72],[6,71],[7,67],[8,69],[9.5,69],[10,72],[11,71],[12,69],[13,64],[14,69]];
const plain=(k,gap)=>solo(k,11,{notes:tune.map(([b,p])=>[b*360,360*gap,p,90,k])});
// A voice from first principles: harmonics of a gliding pitch through the three formants of a vowel.
const vowels={a:[730,1090,2440],i:[270,2290,3010],o:[570,840,2410],e:[530,1840,2480],u:[300,870,2240]};
function voice(seconds,f0,loud,vowel){
 const x=new Float32Array(R*seconds);let phase=0;
 for(let i=0;i<x.length;i++){
  const t=i/R,f=f0(t),a=f?loud(t):0;if(!a)continue;phase+=f/R;let v=0;
  for(let h=1;h*f<5000;h++){let g=0;for(const [k,c] of vowels[vowel(t)].entries())g+=[1,.5,.25][k]/(1+((h*f-c)/(60+40*k))**2);v+=(g+.02)*Math.sin(2*Math.PI*h*phase)/h**.5}
  x[i]=.25*a*v
 }
 return x
}
const inside=(list,t)=>list.find(n=>t>=n[0]&&t<n[1]),hz=key=>440*2**((key-69)/12),shape=(n,t,rise=.03,fall=.05)=>Math.min(1,(t-n[0])/rise,(n[1]-t)/fall);
function sung({cents=0,scoop=0,slide=0}={}){
 const notes=tune.map(([b,p],i)=>[.3+b*.45,.3+(tune[i+1]?.[0]??15.5)*.45-(i%4===3?.12:.015),p-12]);
 const f0=t=>{const n=inside(notes,t);if(!n)return 0;const u=t-n[0],k=notes.indexOf(n),from=notes[k-1],begin=from&&slide&&u<slide?(from[2]-n[2])*100*(1-u/slide):0;return hz(n[2]+(cents*Math.sin(2*Math.PI*5.6*u)*Math.min(1,u/.12)-scoop*Math.max(0,1-u/.07)+begin)/100)};
 return {x:voice(7.8,f0,t=>shape(inside(notes,t),t),t=>'aioeu'[notes.indexOf(inside(notes,t))%5]),notes,f0}
}
const withNoise=(s,db)=>{const e=Math.sqrt(s.x.reduce((a,v)=>a+v*v,0)/s.x.length),gain=e*10**(-db/20)*Math.sqrt(3);return {...s,x:s.x.map(v=>v+gain*noise())}};
// One long slide each way: no key is right, so only the line counts.
function glide(){const f0=t=>t>.3&&t<4.3?hz(57+12*(t-.3)/4):t>4.7&&t<8.7?hz(69-12*(t-4.7)/4):0;return {x:voice(9,f0,t=>Math.min(1,(t%4.4-.3)/.05,1),()=>'a'),notes:[],f0}}
const cases={
 'plain tune, lead':()=>plain(0,.9),'plain tune, staccato':()=>plain(0,.4),'V4 lead':()=>solo(0,13),'V4 reply':()=>solo(3,13),
 'sung, steady':()=>sung(),'sung, vibrato and scoops':()=>sung({cents:60,scoop:150}),'sung, sliding between notes':()=>sung({slide:.12}),'glide, an octave each way':glide,
 'sung, noise 20 dB below':()=>withNoise(sung({cents:40}),20),'sung, noise 6 dB below':()=>withNoise(sung({cents:40}),6),
 'V4 pad chords':()=>({...solo(1,13),chords:true}),'V4 mix, lead wanted':()=>({...solo(0,13),x:mono(render(instantiate({...opts,...V4}),R*13)),chords:true})
};

// ---- Listeners.
const blood=x=>{const v=new BloodVoice(module,{L:x,rate:R}),t=performance.now(),m=v.melody();m.ms=performance.now()-t;m.line=v.line;v.close();return m};
const model=async x=>{const t=performance.now(),notes=ear.decode(await ear.hear(x),{echo:6});return {notes:notes.map(n=>({...n,doubt:n.doubt||null})),ms:performance.now()-t}};
// trace.py draws peaks and checks notes. It proposes none. Given notes, it says which have a peak within half a key.
function trace(path,seconds,notes){
 const clean=[];for(const n of [...notes].sort((a,b)=>a[0]-b[0])){if(clean.length)clean.at(-1)[1]=Math.min(clean.at(-1)[1],n[0]);clean.push([n[0],Math.min(n[1],seconds),n[2]])}
 const list=clean.filter(n=>n[1]-n[0]>.025),t=performance.now(),dir=out+'trace';fs.writeFileSync(out+'notes.txt',list.map(n=>n[0].toFixed(4)+' '+n[2]+' '+n[1].toFixed(4)).join('\n'));
 const r=spawnSync('python3',['spectrum/trace.py',path,'--length',''+seconds,...list.length?['--notes',out+'notes.txt']:[],'--out',dir],{encoding:'utf8'});if(r.status)throw Error(r.stderr);
 const rows=list.length?fs.readFileSync(dir+'/notes.csv','utf8').trim().split('\n').slice(1).map(l=>l.split(',')):[];
 return {list,rows:rows.map(r=>({status:r[5],cents:+r[6]})),frames:JSON.parse(fs.readFileSync(dir+'/peaks.json')),ms:performance.now()-t}
}

// ---- Scores. A note is right when its key matches and its start is within 50 ms.
function score(notes,real){
 const used=new Set(),starts=[];
 for(const [a,,p] of real){let best=-1,d=.05;notes.forEach((n,i)=>{const e=Math.abs(n.start-a);if(!used.has(i)&&n.pitch===p&&e<=d){best=i;d=e}});if(best>=0){used.add(best);starts.push(notes[best].start-a)}}
 return {precision:used.size/notes.length||0,recall:used.size/real.length||0,late:1000*median(starts),used}
}
const show=(name,s,n,extra='')=>console.log('  '+name.padEnd(22)+('precision '+pct(s.precision)).padEnd(16)+('recall '+pct(s.recall)).padEnd(13)+('F1 '+f1(s.precision,s.recall).toFixed(2)).padEnd(9)+(n+' notes').padEnd(11)+(Number.isFinite(s.late)?'start '+(s.late>=0?'+':'')+s.late.toFixed(0)+' ms':'').padEnd(14)+extra);
// How far a line of pitches sits from the truth, where a pitch sounds.
function follow(at,f0,seconds){
 const off=[];let real=0,heard=0,octave=0,extra=0,rest=0;
 for(let t=.05;t<seconds-.05;t+=.01){const f=f0(t),g=at(t);if(!f){if(!f0(t-.03)&&!f0(t+.03)){rest++;extra+=g>0}continue}real++;if(!g)continue;heard++;const c=1200*Math.log2(g/f);if(Math.abs(c)>600)octave++;else off.push(Math.abs(c))}
 return 'sounding '+pct(heard/real)+', off by '+(median(off)??NaN).toFixed(0)+' cents (worst tenth '+(off.sort((a,b)=>a-b)[Math.floor(off.length*.9)]??NaN).toFixed(0)+'), octave slips '+pct(octave/heard)+', in rests '+pct(extra/rest)
}
const word=args.find(a=>!a.startsWith('-'))??'',own=args.includes('--file')?args[args.indexOf('--file')+1]:null;
if(own){
 // Nothing is known about this recording, so the listeners are set against each other.
 const b=execFileSync('ffmpeg',['-v','error','-i',own,'-t','60','-ac','1','-ar',R,'-f','f32le','-'],{maxBuffer:1<<28}),x=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)),seconds=Math.floor(x.length/R*10)/10,{path,low}=files('own',x),a=blood(x),m=await model(low),sure=a.notes.filter(n=>!n.doubt),t=trace(path,seconds,sure.map(n=>[n.start,n.end,n.pitch]));
 const c=compareNotes([{name:'voice',notes:a.notes},{name:'model',notes:m.notes.filter(n=>!n.doubt)}]);
 console.log(own+': voice '+a.notes.length+' notes ('+(a.notes.length-sure.length)+' doubtful), model '+m.notes.length+' ('+m.notes.filter(n=>n.doubt).length+' doubtful)\n  both '+c.agreements.length+', differ '+c.disagreements.length+', only one '+c.gaps.length+'\n  trace finds a peak for '+t.rows.filter(r=>r.status!=='no peak').length+' of '+t.rows.length+' sure voice notes\n  key '+a.key.name+', tempo '+(a.beat.bpm??a.beat.doubt))
}
else{
 for(const [name,build] of Object.entries(cases).filter(([n])=>n.includes(word))){
  const {x,notes,f0,chords}=build(),seconds=Math.floor(x.length/R*10)/10,{path,low}=files(name,x),a=blood(x),m=await model(low);
  console.log(name+(chords?' (more than one note at a time)':''));
  if(notes.length){
   const sure=a.notes.filter(n=>!n.doubt),all=score(a.notes,notes),kept=score(sure,notes),mine=m.notes.filter(n=>!n.doubt);
   show('voice, all',all,a.notes.length,'doubt marks '+a.notes.filter((n,i)=>n.doubt&&!all.used.has(i)).length+' of '+(a.notes.length-all.used.size)+' wrong notes and '+a.notes.filter((n,i)=>n.doubt&&all.used.has(i)).length+' right ones');
   show('voice, sure only',kept,sure.length);show('page model, sure only',score(mine,notes),mine.length);
   // trace.py as a judge: does it confirm the true notes, and does it catch the voice module's wrong ones?
   const truth=trace(path,seconds,notes),check=trace(path,seconds,a.notes.map(n=>[n.start,n.end,n.pitch])),right=score(check.list.map(([start,,pitch])=>({start,pitch})),notes).used,wrong=check.rows.filter((_,i)=>!right.has(i));
   console.log('  trace.py              finds a peak for '+pct(truth.rows.filter(r=>r.status!=='no peak').length/truth.rows.length)+' of the true notes, off by '+median(truth.rows.filter(r=>r.status!=='no peak').map(r=>Math.abs(r.cents)))+' cents, and for '+wrong.filter(r=>r.status!=='no peak').length+' of '+wrong.length+' wrong voice notes');
   const both=compareNotes([{name:'voice',notes:sure},{name:'model',notes:mine}]),real=notes.map(([start,end,pitch])=>({start,pitch})),agreed=both.agreements.filter(g=>notes.some(([s,,p])=>p===g.pitch&&Math.abs(s-g.start)<.07)).length;
   console.log('  both listeners agree  on '+both.agreements.length+' notes, '+agreed+' of them true. '+both.disagreements.length+' differ, '+both.gaps.length+' heard by one')
  }
  if(f0){
   const line=a.line,lowest=(()=>{const {frames}=trace(path,seconds,[]);return t=>{const f=frames[Math.round(t*50)]??[],top=Math.max(...f.map(p=>p[1]));const k=f.filter(p=>p[1]>top-20&&p[0]>45).sort((p,q)=>p[0]-q[0])[0];return k&&top>-45?hz(k[0]):0}})();
   console.log('  voice line            '+follow(t=>line.hz[Math.round(t/line.hop)],f0,seconds)+'\n  trace lowest peak     '+follow(lowest,f0,seconds))
  }
  console.log('  time                  voice '+a.ms.toFixed(0)+' ms, model '+m.ms.toFixed(0)+' ms for '+seconds+' s')
 }
 // ---- Beat: drum parts of the engine at four tempos, and the chorus drums.
 if('beat'.includes(word)){
  console.log('beat');
  const grooves={'rock, eighths':[[0,36],[1,42],[2,38],[2,42],[3,42],[4,36],[5,42],[5,36],[6,38],[6,42],[7,42],[0,42],[4,42]],'kick and snare alone':[[0,36],[2,38],[4,36],[6,38]],'sixteenths with gaps':[[0,36],[1.5,36],[2,38],[3,42],[3.5,36],[5,36],[6,38],[7,42],[7.5,42]]};
  for(const [name,g] of Object.entries(grooves))for(const bpm of [72,105,128,170]){
   // The engine keeps its own 105 BPM, so other tempos stretch the ticks.
   const k=105/bpm,notes=[];for(let bar=0;bar<8;bar++)for(const [e,p] of g)notes.push([Math.round((bar*1920+e*240)*k),Math.round(60*k),p,95,6]);
   const seconds=Math.min(16,Math.floor(8*240/bpm)),{x}=solo(6,seconds,{notes}),v=new BloodVoice(module,{L:x,rate:R}),b=v.beats();v.close();const {low}=files('beat',x),d=decodeDrums(hearDrums(low)),f=findBeat(d),via=findBeat(b.hits.map(h=>({start:h.start,strength:h.velocity}))),real=[...new Set(notes.map(n=>n[0]*unit))].filter(t=>t<seconds-.1),hit=(list,t)=>list.some(h=>Math.abs(h.start-t)<.03);
   const grade=q=>q?q.toFixed(1)+(Math.abs(q-bpm)<1?' right':[.5,2].some(z=>Math.abs(q-z*bpm)<1)?' half or double':' wrong'):'none';
   console.log('  '+(name+', '+bpm).padEnd(28)+('voice '+grade(b.beat.bpm)+(b.beat.bpm&&b.beat.doubt?', doubted':'')).padEnd(32)+('page '+grade(f.bpm)).padEnd(28)+('page on voice hits '+grade(via.bpm)).padEnd(40)+'hits: voice '+pct(real.filter(t=>hit(b.hits,t)).length/real.length)+', page '+pct(real.filter(t=>hit(d,t)).length/real.length)+', voice first beat '+(b.beat.downbeat??NaN).toFixed(2)+' s')
  }
 }
 // ---- Speech: made-up sentences whose syllables, pauses and tune are known.
 if('speech'.includes(word)){
  console.log('speech');
  const say=(rows,noisy)=>{let at=.35;const syl=[],words=[];for(const [text,...parts] of rows){if(text===null){at+=parts[0];continue}const from=at;for(const [d,k0,k1,v] of parts){syl.push([at,at+d,k0,k1,v]);at+=d+.05}words.push([text,from,at-.05])}
   const f0=t=>{const s=inside(syl,t);return s?hz(s[2]+(s[3]-s[2])*(t-s[0])/(s[1]-s[0])):0},seconds=Math.ceil(10*(at+.35))/10,x=voice(seconds,f0,t=>shape(inside(syl,t),t,.02,.05),t=>inside(syl,t)[4]);
   // A short burst of breath opens every syllable, like a consonant.
   for(const s of syl)for(let i=0;i<.03*R;i++)x[Math.round((s[0]-.03)*R)+i]+=.05*noise()*Math.sin(Math.PI*i/(.03*R));
   return {syl,words,f0,seconds,...withNoise({x},noisy??60)}};
  const plain=[['salt',[.24,50,48,'a']],['lands',[.26,52,49,'e']],['softly',[.2,50,50,'o'],[.17,47,45,'i']],[null,.45],['over',[.2,48,50,'o'],[.15,48,47,'e']],['open',[.22,50,49,'o'],[.15,47,46,'e']],['water.',[.24,48,45,'a'],[.22,44,40,'e']]];
  const ask=[['are',[.18,48,49,'a']],['you',[.16,49,50,'u']],['coming',[.2,50,50,'o'],[.16,49,49,'i']],['over?',[.2,50,53,'o'],[.3,53,59,'e']]];
  for(const [name,rows,text,noisy] of [['statement',plain,'salt lands softly, over open water.'],['question',ask,'are you coming over?'],['statement, noise 12 dB below',plain,'salt lands softly, over open water.',12],['statement, wrong text',plain,'an entirely different and considerably longer sentence was written down here']]){
   const s=say(rows,noisy),v=new BloodVoice(module,{L:s.x,rate:R}),p=v.prosody({text}),line=v.line;v.close();const {path}=files('speech-'+name,s.x),{frames}=trace(path,Math.floor(s.seconds*10)/10,[]);
   const found=s.syl.map(r=>Math.min(...p.syllables.map(q=>Math.abs(q.start-r[0]))));const words=text.startsWith('an ')?[]:s.words.map(([,a],i)=>1000*Math.abs((p.words[i]?.start??9)-a));
   console.log('  '+name.padEnd(30)+'syllables '+p.syllables.length+' for '+s.syl.length+', '+found.filter(d=>d<.05).length+' started within 50 ms; phrases '+p.phrases.length+' ('+p.phrases.map(q=>q.contour).join(', ')+'); word starts '+(words.length?'off by '+median(words).toFixed(0)+' ms, worst '+Math.max(...words).toFixed(0):'not scored')+(p.doubt?'; doubt: '+p.doubt:''));
   console.log('    voice line  '+follow(t=>line.hz[Math.round(t/line.hop)],s.f0,s.seconds)+'\n    trace peak  '+follow(t=>{const f=frames[Math.round(t*50)]??[],top=Math.max(...f.map(q=>q[1])),k=f.filter(q=>q[1]>top-20&&q[0]>32).sort((a,b)=>a[0]-b[0])[0];return k&&top>-45?hz(k[0]):0},s.f0,s.seconds))
  }
 }
}
