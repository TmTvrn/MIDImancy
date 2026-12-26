// Duath V3 on real instruments. The tune, chords, bass, second voice and groove are the
// V3 transcription. The broken chords, power chords, doubling and hand percussion are
// new writing on its harmony. Every instrument is a pack in Samples/Packs, played by the
// workstation's own sampler, pedal and Boost mix. Only the bass is a synth.
//   node Scores/Duath-Sampled.mjs [output path without extension]
// ONLY=lead,keys renders just those lanes.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const R=48000,BPM=105,S=R*15/BPM,root=fileURLToPath(new URL('..',import.meta.url)),{min,max,abs,round,sin,PI,sqrt}=Math;
const clamp=(x,a,b)=>min(b,max(a,x)),smooth=(x,a,b)=>{const k=clamp((x-a)/(b-a),0,1);return k*k*(3-2*k)};
const names=['osc','../bank','../boost','voicing','voice','tones-keys','tones-air','tones-low','tones-foundry','space','sampler','players','rack','orbit-space','strip-parts','pedal','kit','character','polish'];
const {SilkRack,Polish,Sampler}=new Function('sampleRate',names.map(n=>fs.readFileSync(root+'src/engine/'+n+'.js','utf8')).join('\n')+';return {SilkRack,Polish,Sampler}')(R);
const {parseSfz,decodeFlac,sampleZones}=new Function(['flac','sfz'].map(n=>fs.readFileSync(root+'src/page/'+n+'.js','utf8')).join('')+';return {parseSfz,decodeFlac,sampleZones}')();
const index=JSON.parse(fs.readFileSync(root+'Samples/Packs/index.json')).packs;
function pack(id){
 const p=index.find(x=>x.id===id),dir=root+'Samples/Packs/'+p.folder+'/',{regions}=parseSfz(fs.readFileSync(dir+id+'.sfz','utf8')),heard=new Map();
 for(const r of regions){r.file=r.sample;if(!heard.has(r.file))heard.set(r.file,decodeFlac(fs.readFileSync(dir+r.file)))}
 return sampleZones(regions,heard).zones
}
let seed=1995;const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),loose=(x=1)=>(rnd()+rnd()-1)*x;

function transcription(){
 fs.mkdirSync(root+'renders',{recursive:true});const dir=fs.mkdtempSync(root+'renders/.duath-');
 execFileSync('python3',[root+'spectrum/duath/v3/score.py'],{cwd:dir});const b=fs.readFileSync(dir+'/Duath-v3.mid'),out=[];fs.rmSync(dir,{recursive:true});
 for(let i=14;i<b.length;){
  const end=i+8+b.readUInt32BE(i+4),open={},notes=[];let t=0;i+=8;
  const vlq=()=>{let v=0,c;do{c=b[i++];v=v<<7|c&127}while(c&128);return v};
  while(i<end){t+=vlq();const s=b[i++];if(s===255){i++;i+=vlq()}else if(s>>4===12)i++;else{const p=b[i++],v=b[i++];if(s>>4===9&&v)open[p]=[t,v];else if(open[p]){notes.push([open[p][0]/120,(t-open[p][0])/120,p,open[p][1]]);delete open[p]}}}
  out.push(notes);i=end
 }
 return out.slice(1)
}
// Sections in sixteenths. The verse of V3 comes twice, the second time with the band.
const VERSE=64,HALF=128,BAND=192,LIFT=256,LAST=320,END=352,N=round((END+26)*S);
function score(){
 const [tune,harmony,bass,second,drums]=transcription(),lanes={},beats=[];
 const add=(lane,id,t,d,p,v)=>(lanes[lane]??={id,notes:[]}).notes.push([t,d,p,clamp(round(v),1,127)]);
 const from=(list,a,b,at=0)=>list.filter(n=>n[0]>=a-.3&&n[0]<b-.3).map(([t,d,p,v])=>[t+at,d,p,v]);
 // What sounds in the harmony at a moment, low to high.
 const chord=(t,at=0)=>[...new Set([...harmony,...bass,...second].filter(n=>n[0]<=t-at+.6&&n[0]+n[1]>t-at+.4).map(n=>n[2]%12))].sort((a,b)=>a-b);
 const near=(pc,p)=>{let q=p-((p-pc)%12+12)%12;return p-q>6?q+12:q};

 // Opening, bars 1 to 4: piano alone, with the hang on the off beats and hands instead of a kit.
 for(const [t,d,p,v] of from(harmony,0,64))add('keys','upright',t+loose(.03),d*1.05,p,v+6+loose(4));
 for(const [t,d,p,v] of from(bass,0,64)){add('keys','upright',t,d,p+12,v-14);add('bass','monolith',t,d*.95,p<33?p+12:p,v-8)}
 for(const [t,d,p,v] of from(second,0,64))add('hang','hang',t,3,p+12,v+18);
 for(let t=0;t<54;t+=2){const c=chord(t);if(c.length&&t%8!==0)add('hang','hang',t+loose(.05),3,near(c[(t/2*2)%c.length],64),58+(t%4?0:12)+loose(8))}
 for(const [t,d,p,v] of from(tune,55,64))add('lead','whistle',t,d*1.05,p+24,v+4);

 // First verse, bars 5 to 12: recorder tune over nylon guitar. The kit enters halfway.
 const sing=(lane,id,list,up,vel=0,gate=1)=>{for(const [t,d,p,v] of list)add(lane,id,t+loose(.03),d*gate,p+up,v+vel+(d>3?6:0))};
 sing('lead','whistle',from(tune,64,192),12);
 const pick=(at,a,b,lane,id,home,vel)=>{const run=[0,2,1,3,2,4,3,1];for(let t=a;t<b;t++){const c=chord(t,at);if(c.length<2||id==='nylon'&&t%8===7)continue;const k=run[t%8],p=near(c[k%c.length],home)+12*Math.floor(k/c.length);add(lane,id,t+loose(.05),id==='nylon'?3.2:4,p,vel+(t%4?0:14)+(t%2?-8:0)+loose(6))}};
 pick(0,64,192,'nylon','nylon',55,66);
 for(const [t,d,p,v] of from(harmony,HALF,192))add('keys','upright',t+loose(.03),d*.8,p,v+8);
 sing('second','ocarina',from(second,64,192),12,8);
 for(const at of [0,128])for(const [t,d,p,v] of from(bass,64,192,at))add('bass','monolith',t,d*.88,p,v);

 // Second time, bars 13 to 20: the band. Power chords, the tune on a driven guitar with
 // the recorder above it, harp in place of the nylon, choir behind.
 sing('guitar','electric',from(tune,64,192,128),0,14,1.04);
 sing('lead','whistle',from(tune,128,192,128),12,-6);
 let was=null;for(const [t,d,p,v] of from(bass,64,192,128)){
  const low=p<40?p+12:p,held=min(d*1.02,8);
  if(was&&t<was+.4)continue;was=t;for(const q of [0,7,12])add('power','electric',t+q*.006,held,low+q,t%16===0?112:96)
 }
 pick(128,LIFT,LAST,'harp','harp',72,64);
 for(const [t,d,p,v] of from(harmony,64,192,128))add('keys','upright',t+loose(.03),d*.7,p+(p<57?12:0),v+16);
 sing('second','ocarina',from(second,64,192,128),12,6);
 // Kalimba glitters on the held notes of the tune.
 for(const at of [0,128])for(const [t,d] of from(tune,64,192,at))if(d>3)for(let k=2;k<d&&k<9;k+=1.5){const c=chord(t+k,at);if(c.length)add('kalimba','kalimba',t+k+loose(.04),3,near(c[round(k)%c.length],81),70-k*3+loose(6))}
 // Choir: the harmony as long tones.
 const pad=(a,b,at)=>{for(let t=a;t<b;t+=8)for(const pc of chord(t,at).slice(0,4))add('choir','choir',t,8.4,near(pc,62),74)};
 pad(32,54,0);pad(HALF,192,0);pad(BAND,LAST,128);

 // The last chord rings.
 for(const [t,d,p,v] of from(harmony,192,215,128)){add('keys','upright',t,20,p,v+16);add('choir','choir',t,20,p,76)}
 for(const [t,d,p,v] of from(tune,192,215,128))add('lead','whistle',t,d*.9,p,v);
 for(const [t,d,p,v] of from(second,192,215,128))add('hang','hang',t,16,p,v+16);
 add('bass','monolith',LAST,18,36,92);for(const q of [0,7,12])add('power','electric',LAST+q*.01,20,36+12+q,112);
 for(let k=0;k<12;k++)add('harp','harp',LAST+2+k*.42,18,[60,64,67,71,72,76,79,83,84,88,91,95][k],58+k*3);

 // Drums: the transcribed groove, with fills at the joins.
 const kit=(t,p,v)=>beats.push([t,p,clamp(round(v),1,127)]);
 for(const at of [0,128])for(const [t,,p,v] of from(drums,64,192,at)){
  if(!at&&t<HALF-.5&&p!==36&&p!==42)continue;
  kit(t+(p===36?0:loose(.035)),p===49?49:p,(at?v+22:v+4)+loose(7)-(p===42&&t%4?12:0))
 }
 for(let t=HALF;t<192;t+=2)if(rnd()<.35)kit(t+1,38,26+loose(8));
 for(let t=BAND;t<LAST;t+=4)if(t>=LIFT)kit(t,51,72+(t%8?0:14));
 for(const [at,g] of [[HALF,.7],[BAND,1],[LIFT,.8],[LAST,1]])[[-4,48],[-3.5,48],[-3,47],[-2,45],[-1.5,45],[-1,43],[-.5,43]].forEach(([t,p],i)=>kit(at+t,p,(70+i*7)*g));
 kit(BAND,49,118);kit(LIFT,57,110);kit(LAST,49,122);kit(LAST,36,118);kit(LAST,57,104);kit(HALF,49,92);
 return {lanes,beats,drums:from(drums,0,64)}
}
const {lanes,beats,drums}=score();
// Hand percussion plays the groove of the opening, then keeps the off beats.
const hands=[],keyed=index.find(p=>p.id==='hands').keys;
const hand=(t,name,v)=>{const k=Object.keys(keyed).find(k=>name.test(keyed[k]));if(k)hands.push([t,+k,clamp(round(v),1,127)])};
for(const [t,,p,v] of drums)hand(t+loose(.05),p===36?/frame.*(low|open|centre|center|dum)|frame/i:p===38?/darbuka.*(tek|rim|edge)|darbuka/i:p===42?/shaker/i:/finger cymbal/i,p===42?v+10:p===46?44:v-4);
for(let t=VERSE;t<LAST;t+=2)hand(t+loose(.05),/shaker/i,[62,34,50,34][t/2%4]);
for(let t=VERSE+6;t<LAST;t+=16){hand(t,/darbuka/i,60);hand(t+1.5,/darbuka/i,44);hand(t+4,/frame/i,58)}
hand(0,/ocean|wave/i,84);hand(56,/chime|mark tree/i,92);hand(BAND-8,/chime|mark tree/i,96);hand(LAST+4,/chime|mark tree/i,88);hand(LAST+6,/ocean|wave/i,90);hand(LAST+10,/hand bell|nepal/i,64);
lanes.kick={id:'kit',notes:beats.filter(b=>b[1]===36).map(([t,p,v])=>[t,1,p,v])};lanes.kit={id:'kit',notes:beats.filter(b=>b[1]!==36).map(([t,p,v])=>[t,1,p,v])};lanes.hands={id:'hands',notes:hands.map(([t,p,v])=>[t,1,p,v])};

function play({id,notes}){
 const L=new Float32Array(N),Q=new Float32Array(N);notes.sort((a,b)=>a[0]-b[0]);let k=0;
 if(id==='monolith'){
  const rack=new SilkRack({silkSolo:true,duration:N/R*BPM/60},BPM),p=[50,75,70,80,65,55],mix=Array(9).fill(1);
  rack.message({silk:{settings:{monolith:[40,38,24,0]},forms:{monolith:0}}});
  for(let i=0;i<N;i++){while(k<notes.length&&notes[k][0]*S<=i){const [,d,q,v]=notes[k++];rack.note([0,0,q,v,0,{glide:.03}],d*S,null,rack.index.monolith)}rack.render(p,mix);L[i]=rack.left;Q[i]=rack.right}
  return {L,Q}
 }
 const s=new Sampler(64,R);s.load(id,pack(id));let at=0,lost=0;
 for(const [t,d,p,v] of notes){const to=clamp(round(t*S),at,N);s.render(L,Q,at,to-at);at=to;if(!s.note(id,p,v,d*S/R))lost++}
 s.render(L,Q,at,N-at);console.log(id.padEnd(10),notes.length,'notes'+(s.steals?', steals '+s.steals:'')+(lost?', NOT PLAYED '+lost:''));
 return {L,Q}
}
// Level of the louder half of a lane, so a sparse part is not turned up.
function level({L,Q}){const e=[],n=R*.4|0;for(let i=0;i+n<N;i+=n){let s=0;for(let j=0;j<n;j+=3)s+=L[i+j]**2+Q[i+j]**2;e.push(s/n*1.5)}e.sort((a,b)=>b-a);const m=e.slice(0,e.filter(x=>x>e[4]*.02).length>>1||1);return sqrt(m.reduce((a,b)=>a+b,0)/m.length)}

const desk={
 lead:{gain:-6.5,eq:[['hp',420],['bell',2400,2,.8],['high',5000,5]],comp:{at:-20,ratio:2,attack:18,release:160,make:1},wide:0,send:.3,duck:.08},
 guitar:{gain:-6.5,eq:[['hp',170],['bell',420,-2,.9],['bell',1500,-1,.8],['bell',3200,2.5,.8],['high',5500,3]],wide:.15,send:.2,duck:.1},
 power:{gain:-8,eq:[['hp',115],['bell',300,-2,.8],['bell',1100,-2,.8],['high',5000,3]],wide:.8,send:.08,duck:.35,yield:4},
 keys:{gain:-5,eq:[['hp',150],['bell',330,-4,.8],['bell',3000,4,.8],['high',5500,6]],comp:{at:-20,ratio:2,attack:20,release:150,make:1},wide:.2,send:.16,duck:.2,yield:3},
 nylon:{gain:-6.5,eq:[['hp',170],['bell',260,-4,.9],['bell',3500,3,.8],['high',6500,6]],comp:{at:-22,ratio:2.4,attack:12,release:120,make:1.5},wide:.35,send:.2,duck:.12},
 harp:{gain:-9.5,eq:[['hp',260],['bell',2800,3,.8],['high',6000,5]],wide:.5,send:.32,duck:.15},
 kalimba:{gain:-17,eq:[['hp',600],['high',6500,-2]],wide:.7,send:.4,duck:.1},
 hang:{gain:-9,eq:[['hp',160],['bell',420,-2,.9]],wide:.45,send:.34,duck:.1},
 second:{gain:-11.5,eq:[['hp',380],['bell',1800,-1.5,.8],['high',6000,-2]],wide:.3,send:.36,duck:.12},
 choir:{gain:-15,eq:[['hp',320],['bell',500,-2,.8],['high',7000,-2]],wide:.7,send:.3,duck:.4,yield:4},
 bass:{gain:-6.5,eq:[['hp',36],['bell',300,-3.5,.8],['bell',850,2.5,.9],['lp',3000]],comp:{at:-20,ratio:3.5,attack:20,release:90,make:2},heat:[6,.2,.6],wide:0,send:0,duck:.7},
 hands:{gain:-6,eq:[['hp',90],['low',220,-5],['bell',420,-2,.9],['high',5000,5]],wide:.3,send:.22,duck:0},
 kick:{gain:-5.5,eq:[['bell',360,-4,.9],['bell',3800,3,.7]],comp:{at:-15,ratio:3,attack:24,release:90,make:1,mix:.6},heat:[3,.08,.4],wide:0,send:.02,duck:0},
 kit:{gain:-2.2,eq:[['hp',110],['bell',420,-3,.9],['bell',5000,2,.7],['high',8000,3.2]],comp:{at:-16,ratio:2.5,attack:18,release:110,make:2,mix:.6},heat:[2,.06,.3],wide:.2,send:.1,duck:0}
};
const master={glue:{at:-15,ratio:1.7,attack:35,release:140,make:1,key:110},eq:[['hp',30],['bell',320,-1,.7],['bell',190,-1.5,.8],['bell',700,-1,.7],['bell',5500,4,.6],['high',10000,1]],side:.8,push:5,heat:[1.2,.05,.2],ceiling:-2.1};
const pan={nylon:-.32,harp:.3,kalimba:.4,hang:-.25,second:-.28,keys:.12,hands:.22};
const order=Object.keys(desk),heard=process.env.ONLY?.split(','),stems={};
for(const k of order)if(lanes[k]&&(!heard||heard.includes(k)))stems[k]=play(lanes[k]);
const mix=new Polish(BPM,{strips:order.map(k=>desk[k]),lead:0,kit:null,master});
// The strips are not the workstation's seven parts, so the pedals are placed by hand.
const gear={guitar:[2,46,56,50,1],power:[2,40,46,50,1]};
for(const [k,row] of Object.entries(gear)){mix.plug({lead:row});mix.pedals[order.indexOf(k)]=mix.pedals[0];mix.pedals[0]=null}
const trim=order.map(k=>stems[k]?gear[k]?.12/level(stems[k]):.1/level(stems[k]):0),kicks=lanes.kick.notes.map(n=>[n[0]*S,n[3]]);
const ride=t=>t<VERSE?.72:t<BAND?.72+.1*smooth(t,HALF-4,HALF):t<LAST?1:.95;
const out=process.argv[2]??root+'renders/Duath-V3-Sampled',pcm=new Float32Array(2*N),a=new Float64Array(128),b=new Float64Array(128);let h=0;
for(let i=0;i+128<=N;i+=128){
 const r=ride(i/S);
 order.forEach((k,j)=>{if(!stems[k])return;const s=mix.strips[j],{L,Q}=stems[k],g=trim[j]*(gear[k]?1:r),x=pan[k]??0,l=min(1,1-x),q=min(1,1+x);for(let n=0;n<128;n++){s.L[n]=g*l*L[i+n];s.R[n]=g*q*Q[i+n]}});
 while(h<kicks.length&&kicks[h][0]<i+128){const [t,v]=kicks[h++];mix.kick(36,(v/110)**1.4,max(0,round(t)-i))}
 mix.run(a,b,128);for(let n=0;n<128;n++){pcm[2*(i+n)]=a[n];pcm[2*(i+n)+1]=b[n]}
}
const fade=(END+24)*S;for(let i=0;i<N;i++){const g=1-smooth(i,fade-22*S,fade);pcm[2*i]*=g;pcm[2*i+1]*=g}
if(!pcm.every(Number.isFinite))throw Error('Invalid master');
fs.writeFileSync(out+'.f32',Buffer.from(pcm.buffer));
const ff=(...x)=>execFileSync('ffmpeg',['-y','-v','error','-f','f32le','-ar',R,'-ac',2,'-i',out+'.f32',...x]);
ff('-c:a','pcm_s24le',out+'.wav');if(!heard)ff('-c:a','libmp3lame','-b:a','320k','-metadata','title=Duath Maethor (V3, sampled)',out+'.mp3');fs.rmSync(out+'.f32');
console.log('Wrote',out+'.wav',(N/R).toFixed(1)+' s');
