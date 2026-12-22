// Skylight II. Duath Maethor arranged from its own two transcriptions: V3 gives
// the verse and closing chord, V4 gives the hook and both choruses. The harmony
// line, arpeggio, drum layers and transitions are new writing. Every sound is a
// Silk instrument or a drum from src/polish.js, mixed by the same Polish engine
// the workstation uses. Run from the project folder:
//   node Scores/Duath-Skylight.mjs [output path]
// STEMS=folder keeps the rendered instruments, so a mix change takes seconds.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {fileURLToPath} from 'node:url';
import {make} from '../tests/engine.mjs';
const R=48000,BPM=105,S=R*15/BPM,END=576,N=Math.round((END+30)*S);
const root=fileURLToPath(new URL('..',import.meta.url)),{sin,exp,PI,abs,max,min,sqrt}=Math,tau=2*PI;
const clamp=(x,a=0,b=1)=>min(b,max(a,x)),smooth=(x,a,b)=>{const k=clamp((x-a)/(b-a));return k*k*(3-2*k)};
const names=['osc','bank','voicing','voice','tones-keys','tones-air','tones-low','space','rack','orbit-space','polish'];
const {SilkRack,Polish,PolishFilter,Band}=new Function('sampleRate',names.map(n=>fs.readFileSync(root+'src/'+n+'.js','utf8')).join('\n')+';return {SilkRack,Polish,PolishFilter,Band}')(R);
let seed=20261;const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),noise=()=>2*rnd()-1;

// V3 comes from the transcription's own exporter, V4 from the workstation.
function midi(file){
 const b=fs.readFileSync(file),out=[];let i=14;
 while(i<b.length){
  const end=i+8+b.readUInt32BE(i+4),open={},notes=[];let t=0;i+=8;
  const vlq=()=>{let v=0,c;do{c=b[i++];v=v<<7|c&127}while(c&128);return v};
  while(i<end){
   t+=vlq();const s=b[i++];
   if(s===255){i++;i+=vlq()}else if(s>>4===12)i++;
   else{const p=b[i++],v=b[i++];if(s>>4===9&&v)open[p]=[t,v];else if(open[p]){notes.push([open[p][0]/120,(t-open[p][0])/120,p,open[p][1]]);delete open[p]}}
  }
  out.push(notes);i=end
 }
 return out.slice(1)
}
// Sections, in sixteenths.
const HOOK=0,VERSE=64,DROP=192,BREAK=320,BIG=384,LAST=512;
function score(){
 fs.mkdirSync(root+'renders',{recursive:true});
 const dir=fs.mkdtempSync(root+'renders/.duath-');
 execFileSync('python3',[root+'spectrum/duath/v3/score.py'],{cwd:dir});
 const v3=midi(dir+'/Duath-v3.mid');fs.rmSync(dir,{recursive:true});
 const v4=Array.from({length:7},()=>[]);
 for(const [t,d,p,v,part] of make().opts.notes)v4[part].push([t/120,d/120,p,v]);
 const lanes={},hits=[];
 const put=(lane,id,notes,at,{from=0,to=1e9,up=0,gain=1,vel=1,gate=1,shape=null}={})=>{
  for(const [t,d,p,v] of notes)if(t>=from-.3&&t<to-.3)(lanes[lane]??=[]).push([t+at,d*gate,p+up,clamp(v*vel,1,127),0,typeof shape==='function'?shape(t,d,p):shape,id,gain])
 };
 const kit=(notes,at,{from=0,to=1e9,only,gain=1}={})=>{for(const [t,,p,v] of notes)if(t>=from-.3&&t<to-.3&&(!only||only.includes(p)))hits.push([t+at,p,(v/110)**1.4*gain])};
 const sing=(t,d)=>d>2.4?{vib:.7,glide:.06,throw:d>2.9?.3:0}:{glide:.05,throw:0};
 const chords=Array.from({length:8},(_,b)=>[...new Set(v4[1].filter(n=>Math.floor(n[0]/16+.02)===b).map(n=>n[2]%12))]);
 const arp=(at,from,to,id,gain,oct=60)=>{const run=[0,2,1,3,2,0,3,1];for(let b=from;b<to;b++){const c=chords[b].map(n=>n+oct).sort((x,y)=>x-y);
  for(let i=0;i<16;i++)(lanes.arp??=[]).push([at+(b-from)*16+i,.7,c[run[(i+b)%8]%c.length]+(i%8===6?12:0),66+(i%4===0?26:i%2?0:12),0,null,id,gain])}};
 // Hook, bars 1 to 4: the tune heard through a closed filter that opens.
 put('lead','ember',v4[0],HOOK,{to:60,shape:sing});put('keys','opal',v4[1],HOOK,{to:60});
 put('pad','halo',v4[4],HOOK,{to:64,gate:.96});arp(HOOK,0,4,'helix',.9);
 // Verse, bars 5 to 12.
 put('lead','mistral',v3[0],0,{from:VERSE,to:188,shape:sing,gain:.75});put('pluck','cedar',v3[0],0,{from:VERSE,to:188,gate:1.5});
 put('keys','opal',v3[1],0,{from:VERSE,to:188});put('bass','atlas',v3[2],0,{from:VERSE,to:188});
 put('reply','lumen',v3[3],0,{from:VERSE,to:188,shape:{throw:.3}});put('pad','halo',v3[1],0,{from:128,to:186,gain:.8});
 arp(128,0,3,'helix',.8);
 // Chorus. The second time adds a harmony, brass, choir and the arpeggio.
 const chorus=(at,big)=>{
  put('lead','ember',v4[0],at,{shape:sing});
  put('keys','opal',v4[1],at,{gain:big?.8:1});if(big)put('keys','copper',v4[1],at,{gain:.75,gate:.85});
  put('pad','halo',v4[4],at,{gate:.98});if(big)put('choir','vesper',v4[4],at,{up:12});
  put('bass','atlas',v4[2],at);put('reply','lumen',v4[3],at,{shape:{throw:.3}});put('pluck','cedar',v4[5],at,{gain:1.2,up:big?12:0});
  arp(at,0,8,'helix',big?1:.6,big?72:60);
  if(big)put('harmony','ember',v4[0].filter(n=>n[1]>1.4&&n[0]<122).map(([t,d,p,v])=>{const c=chords[min(7,Math.floor(t/16+.02))];let q=p-3;while(!c.includes(q%12))q--;return [t,d,q,v*.9]}),at,{shape:sing})
 };
 chorus(DROP,false);chorus(BIG,true);
 // Break, bars 21 to 24: choir and one flute, then the climb.
 const late=k=>k.map(([t,d,p,v])=>[t-64,d,p,v]).filter(n=>n[0]>=-.3);
 put('choir','vesper',late(v4[4]),BREAK,{to:56});put('pad','halo',late(v4[4]),BREAK,{to:56});
 put('lead','mistral',late(v4[0]),BREAK,{to:59.5,shape:sing});put('reply','lumen',late(v4[3]),BREAK,{to:58,shape:{throw:.45}});
 put('keys','opal',late(v4[1]),BREAK,{from:32,to:60});arp(BREAK+32,6,7,'helix',.9);arp(BREAK+48,7,8,'helix',1,72);lanes.arp=lanes.arp.filter(n=>!(n[0]>=BREAK+60&&n[0]<BIG)&&!(n[0]>=60&&n[0]<64));
 // Three notes on their own before each chorus.
 for(const at of [DROP,BIG])put('lead','ember',v4[0],at-128,{from:123.8,shape:{glide:.03,throw:.2}});
 // Ending: the closing chord of V3.
 put('keys','opal',v3[1],LAST-192,{from:192});put('pad','halo',v3[1],LAST-192,{from:192,gate:1.1});put('choir','vesper',v3[1],LAST-192,{from:192,gain:.8});
 put('bass','atlas',v3[2],LAST-192,{from:192});put('reply','lumen',v3[3],LAST-192,{from:192,shape:{throw:.5}});put('lead','mistral',v3[0],LAST-192,{from:192,shape:{vib:.7,throw:.4}});
 // Drums are the transcribed grooves with a clap under the backbeat and a shaker.
 kit(v3[4],0,{from:VERSE,to:187});for(const at of [DROP,BIG])kit(v4[6],at,{to:127.5});
 const back=[];for(const [t,p,g] of hits)if(p===38&&g>.5&&t>=DROP)back.push([t,39,t>=BIG?.95:.7]);hits.push(...back);
 for(let i=0;i<128;i++){hits.push([BIG+i+(i%2?.08:0),70,[.95,.4,.7,.45][i%4]]);if(i>=64)hits.push([128+(i-64)*.9375+(i%2?.08:0),70,[.7,.3,.5,.3][i%4]])}
 for(let i=0;i<4;i++)hits.push([BREAK+32+i*4,36,.6]);
 for(let i=0;i<20;i++)hits.push([BREAK+(i<8?40+i*1.5:52+(i-8)*.66),38,.18+i*.032]);
 for(const [t,p,g] of [[188,50,.7],[189,47,.8],[190,45,.9],[191,41,1],[188,38,.6],[190,38,.7],[191,38,.85],[VERSE,49,.7],[DROP,49,1],[BIG,49,1.1],[BIG,57,.8],[BIG+64,49,.8],[LAST,49,1.1],[LAST,36,1]])hits.push([t,p,g]);
 return {lanes,hits:hits.filter(([t])=>t<=LAST).sort((a,b)=>a[0]-b[0])}
}
// Knob moves while the instruments play. Values run from 0 to 100.
const moves=t=>({
 ember:[t<64?10+50*smooth(t,0,58):t>=BIG?66:62,46,42,34],opal:[t<64?26+22*smooth(t,0,60):t<DROP?46:54,34,48,30],
 halo:[t<64?16+30*smooth(t,0,60):t>=BREAK&&t<BIG?24+50*smooth(t,BREAK,BIG-8):52,58,50,50],mistral:[52,56,46,44],
 atlas:[t<DROP?46:56,40,38,0],lumen:[50,44,56,50],helix:[t<64?14+44*smooth(t,0,60):t<DROP?28+30*smooth(t,128,186):t>=BREAK&&t<BIG?24+60*smooth(t,BREAK+30,BIG-4):56,48,36,34],
 cedar:[56,48,42,34],copper:[60,46,42,24],vesper:[50,56,58,56]});
function renderLane(name,notes){
 const rack=new SilkRack({silkSolo:true,duration:N/R*BPM/60},BPM),L=new Float32Array(N),Q=new Float32Array(N),p=[50,75,70,80,65,55],mix=Array(9).fill(1);
 notes.sort((a,b)=>a[0]-b[0]);let k=0;
 for(let i=0;i<N;i++){
  if(!(i&255))rack.message({silk:{settings:moves(i/S)}});
  while(k<notes.length&&notes[k][0]*S<=i){const n=notes[k++];rack.note(n,n[1]*S,null,rack.index[n[6]])}
  rack.render(p,mix);L[i]=rack.left;Q[i]=rack.right
 }
 return {L,Q,steals:rack.steals,faults:rack.faults}
}
// Risers, downlifters, impacts and reversed cymbals.
function effects(){
 const L=new Float32Array(N),Q=new Float32Array(N),add=(i,x,pan)=>{if(i>=0&&i<N){L[i]+=x*(1-pan);Q[i]+=x*(1+pan)}};
 for(const [t,d,v] of [[VERSE-12,10,.5],[DROP-24,20,.8],[BREAK+16,44,1]])for(const side of [-.7,.7]){
  const q=new Band(),len=d*S;let a=0;
  for(let i=0;i<len;i++){const u=i/len;if(!(i&31))q.tune(260*2**(u*3.6),1.8);a+=(110*2**(u*2))/R;const w=2*((a*(side>0?1.006:1))%1)-1;q.sample(.8*noise()+.5*w);add(Math.round(t*S+i),v*.5*q.bp*u**1.7*(1+.4*sin(tau*u*u*d*1.5))*min(1,(len-i)/300),side)}
 }
 for(const [t,v] of [[VERSE,.4],[DROP,1],[BREAK,.6],[BIG,1.1],[LAST,1]]){
  let a=0;for(let i=0;i<R*2.2;i++){const s=i/R;a+=(41.2+50*exp(-s*5))/R;add(Math.round(t*S)+i,v*.5*sin(tau*a)*exp(-s*2.4)*min(1,i/90)*min(1,(R*2.2-i)/4000),0)}
  for(const side of [-.8,.8]){const q=new Band();for(let i=0;i<R*3;i++){const s=i/R;if(!(i&31))q.tune(3800*exp(-s*1.1)+250,.8);q.sample(noise());add(Math.round(t*S)+i,v*.2*q.bp*exp(-s*1.5)*min(1,i/200),side)}}
 }
 for(const t of [VERSE,DROP,BREAK,BIG,LAST]){const len=Math.round(6*S);for(const side of [-.8,.8]){const q=new Band();q.tune(3600,.5);for(let i=0;i<len;i++){q.sample(noise());add(Math.round(t*S)-len+i,.34*q.bp*exp((i/len-1)*5)*min(1,(len-i)/120),side)}}}
 return {L,Q}
}
// Level of the louder half of a lane, so a sparse part is not turned up.
function level(L,Q){const e=[],n=R*.4|0;for(let i=0;i+n<N;i+=n){let s=0;for(let j=0;j<n;j+=3)s+=L[i+j]**2+Q[i+j]**2;e.push(s/n*1.5)}e.sort((a,b)=>b-a);const m=e.slice(0,e.filter(x=>x>e[4]*.02).length>>1||1);return sqrt(m.reduce((a,b)=>a+b,0)/m.length)}

// The desk: one strip per lane. Lanes arrive at the same level, so gain is the balance.
const desk={
 lead:{gain:-3,eq:[['hp',200],['bell',420,-2,.8],['bell',1400,3.5,.7],['bell',2600,3,.9],['high',6000,-7],['lp',11000]],comp:{at:-23,ratio:3.5,attack:9,release:110,make:3},heat:[7,.2],wide:.2,send:.14,duck:.18},
 harmony:{gain:-10,eq:[['hp',260],['bell',800,2,.8],['high',4000,-6]],comp:{at:-24,ratio:3,attack:10,release:120,make:2},heat:[6,.2],wide:.6,send:.2,duck:.3},
 keys:{gain:-6,eq:[['hp',150],['bell',300,4.5,.8],['bell',900,2.5,.8],['high',4500,-8]],comp:{at:-24,ratio:3,attack:16,release:130,make:2.5},heat:[8,.25],wide:.4,send:.1,duck:.55,yield:4},
 pad:{gain:-10,eq:[['hp',190],['bell',300,3,.8],['bell',2200,-2,.7],['high',5000,-7]],comp:{at:-26,ratio:2,attack:30,release:200,make:2},heat:[5,.2],wide:.6,send:.15,duck:.8,yield:5},
 choir:{gain:-12,eq:[['hp',300],['bell',700,2,.8],['high',6000,-5]],comp:{at:-26,ratio:2,attack:30,release:200,make:2},heat:[4,.15],wide:.5,send:.25,duck:.7,yield:4},
 arp:{gain:-14,eq:[['hp',420],['bell',1700,2,.8],['high',6000,-6]],comp:{at:-24,ratio:2.5,attack:10,release:80,make:2},heat:[5,.15],wide:.5,send:.22,duck:.45,yield:3},
 pluck:{gain:-13,eq:[['hp',330],['bell',1100,3,.8],['high',6000,-5]],comp:{at:-24,ratio:3,attack:14,release:80,make:2},heat:[6,.15],wide:.35,send:.2,duck:.3},
 reply:{gain:-13,eq:[['hp',450],['high',6000,-6]],comp:{at:-24,ratio:2,attack:6,release:120,make:2},heat:[4,.1],wide:.4,send:.3,duck:.3},
 bass:{gain:-2.6,eq:[['hp',36],['low',62,-3],['bell',135,2,.8],['bell',270,3,.8],['bell',700,5,.7],['lp',3800]],comp:{at:-24,ratio:4.5,attack:16,release:90,make:3},heat:[11,.25],wide:0,send:0,duck:.85},
 fx:{gain:-15,eq:[['hp',30],['high',6000,-5]],wide:0,send:.1,duck:.2},
 drums:{gain:-5,eq:[['low',75,-1.5],['bell',330,-1.5,.9],['bell',1800,2,.8],['high',8000,-2]],comp:{at:-15,ratio:3.2,attack:22,release:85,make:3.5,mix:.7},heat:[5,.08,.7],wide:0,send:.05,duck:0}
};
const master={glue:{at:-17,ratio:2,attack:28,release:170,make:1.5,key:110},eq:[['hp',30],['bell',1200,1,.6],['bell',4200,-1.5,.9],['high',9500,3.5]],side:2.5,push:5.2,heat:[2,.05,.3],ceiling:-1.5};
if(!isMainThread){const {L,Q,steals,faults}=renderLane(workerData.name,workerData.notes);parentPort.postMessage({L,Q,steals,faults},[L.buffer,Q.buffer])}
else{
 fs.mkdirSync(root+'renders',{recursive:true});
 const out=process.argv[2]??root+'renders/Duath-Skylight-II',cache=process.env.STEMS,{lanes,hits}=score(),stems={};
 const jobs=Object.entries(lanes).sort((a,b)=>b[1].length-a[1].length);
 const work=async()=>{for(let j;j=jobs.shift();){
  const [name,notes]=j,file=cache&&cache+'/'+name+'.f32';
  if(file&&fs.existsSync(file)){const b=fs.readFileSync(file),f=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));stems[name]={L:f.slice(0,N),Q:f.slice(N)};continue}
  const m=stems[name]=await new Promise((ok,no)=>{const w=new Worker(new URL(import.meta.url),{workerData:{name,notes}});w.on('error',no);w.on('message',ok)});
  console.log(name.padEnd(8),notes.length,'notes, steals',m.steals,'faults',m.faults);
  if(file){fs.mkdirSync(cache,{recursive:true});fs.writeFileSync(file,Buffer.concat([m.L,m.Q].map(x=>Buffer.from(x.buffer))))}
 }};
 await Promise.all([work(),work(),work(),work()]);
 stems.fx=effects();
 // Everything but the lead stops for the last beat before a chorus.
 for(const name in stems)if(name!=='lead'&&name!=='fx'){const {L,Q}=stems[name];for(const at of [BIG-4]){const a=Math.round(at*S),b=Math.round((at+4)*S)-60;for(let i=a;i<b;i++){const g=max(0,1-(i-a)/900);L[i]*=g;Q[i]*=g}}}
 // The choir pulses in the climb and the last chorus. Two short stutters repeat
 // a sixteenth of everything melodic at the turn of a phrase.
 {const {L,Q}=stems.choir,beat=[1,.12,.8,.12,1,.6,.12,.9,.12,1,.12,.8,1,.12,.7,.35];let g=1;for(let i=Math.round((BREAK+32)*S);i<LAST*S;i++){g+=(beat[Math.floor(i/S)%16]-g)*.0025;L[i]*=g;Q[i]*=g}}
 for(const [at,len] of [[DROP+60,1],[BIG+60,1],[BIG+62,.5]])for(const name of ['lead','harmony','keys','arp','pluck','choir']){
  const {L,Q}=stems[name],a=Math.round(at*S),n=Math.round(len*S),end=Math.round((at===BIG+60?BIG+62:DROP+64===at+4?at+4:BIG+64)*S);
  for(let i=a+n;i<end;i++){const j=(i-a)%n,w=min(1,j/90,(n-j)/90);L[i]=L[a+j]*w;Q[i]=Q[a+j]*w}
 }
 const order=Object.keys(desk),mix=new Polish(BPM,{strips:order.map(k=>desk[k]),lead:0,kit:order.indexOf('drums'),master});
 const trim=order.map(k=>stems[k]&&k!=='fx'?.1/level(stems[k].L,stems[k].Q):1);
 // Section rides: the verse sits back so the chorus has somewhere to go.
 const ride=t=>t<VERSE?.4:t<DROP?.56:t<BREAK?.92:t<BIG?.4+.2*smooth(t,BREAK+16,BIG-4):1.04;
 const pcm=new Float32Array(2*N),a=new Float64Array(128),b=new Float64Array(128),heard=process.env.ONLY?.split(',');let h=0;
 for(let i=0;i+128<=N;i+=128){
  const r=ride(i/S);
  order.forEach((k,j)=>{if(!stems[k]||heard&&!heard.includes(k))return;const s=mix.strips[j],{L,Q}=stems[k],g=trim[j]*r;for(let q=0;q<128;q++){s.L[q]=g*L[i+q];s.R[q]=g*Q[i+q]}});
  while(h<hits.length&&hits[h][0]*S<i+128){const [t,p,g]=hits[h++];if(!heard||heard.includes('drums'))mix.drum(p,g,max(0,Math.round(t*S)-i))}
  mix.run(a,b,128);for(let q=0;q<128;q++){pcm[2*(i+q)]=a[q];pcm[2*(i+q)+1]=b[q]}
 }
 const fade=(END+28)*S;for(let i=0;i<N;i++){const g=1-smooth(i,fade-20*S,fade);pcm[2*i]*=g;pcm[2*i+1]*=g}
 if(!pcm.every(Number.isFinite))throw Error('Invalid master');
 fs.writeFileSync(out+'.f32',Buffer.from(pcm.buffer));
 const ff=(...x)=>execFileSync('ffmpeg',['-y','-v','error','-f','f32le','-ar',R,'-ac',2,'-i',out+'.f32',...x]);
 ff('-c:a','pcm_s24le',out+'.wav');if(!heard)ff('-c:a','libmp3lame','-b:a','320k','-metadata','title=Duath Maethor (Skylight II)',out+'.mp3');fs.rmSync(out+'.f32');
 console.log('Wrote',out+'.wav',(N/R).toFixed(1)+' s')
}
