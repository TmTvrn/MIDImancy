// Skylight. A full arrangement of Duath Maethor from its own two transcriptions:
// V3 gives the intro, verse and closing chord, V4 gives the chorus. The notes of
// the song are read from those scores. New writing is limited to the harmony
// line and arpeggio of the second chorus, the snare builds and the drum layers.
// Run from the project folder: node Scores/Duath-Skylight.mjs [output path]
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {fileURLToPath} from 'node:url';
import {make} from '../tests/engine.mjs';
const R=48000,BPM=105,S=R*15/BPM,BARS=40,N=Math.round((BARS*16+36)*S);
const root=fileURLToPath(new URL('..',import.meta.url)),{sin,exp,PI,tanh,abs,max,min,sqrt}=Math,tau=2*PI;
const clamp=(x,a=0,b=1)=>min(b,max(a,x)),smooth=(x,a,b)=>{const k=clamp((x-a)/(b-a));return k*k*(3-2*k)};
const names=['osc','bank','voicing','voice','tones-keys','tones-air','tones-low','space','rack','orbit-space'];
const {SilkRack,silkBank,OrbitSpace,Band}=new Function('sampleRate',names.map(n=>fs.readFileSync(root+'src/'+n+'.js','utf8')).join('\n')+';return {SilkRack,silkBank,OrbitSpace,Band}')(R);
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
function score(){
 const dir=fs.mkdtempSync(root+'renders/.duath-');
 execFileSync('python3',[root+'spectrum/duath/v3/score.py'],{cwd:dir});
 const v3=midi(dir+'/Duath-v3.mid');fs.rmSync(dir,{recursive:true});
 const v4=Array.from({length:7},()=>[]);
 for(const [t,d,p,v,part] of make().opts.notes)v4[part].push([t/120,d/120,p,v]);
 const buses={lead:[],keys:[],pad:[],bass:[],bell:[]},hits=[];
 const put=(bus,id,notes,at,{from=0,to=1e9,up=0,gain=1,vel=1,gate=1,shape=null}={})=>{
  for(const [t,d,p,v] of notes)if(t>=from-.3&&t<to-.3)buses[bus].push([t+at,d*gate,p+up,clamp(v*vel,1,127),0,typeof shape==='function'?shape(t,d,p):shape,id,gain])
 };
 const kit=(notes,at,{from=0,to=1e9,only,gain=1}={})=>{for(const [t,,p,v] of notes)if(t>=from-.3&&t<to-.3&&(!only||only.includes(p)))hits.push([t+at,p,v/127*gain])};
 const long=(t,d)=>d>2.4?{vib:.55,glide:.05,throw:d>2.9?.35:0}:{glide:.045};
 // Intro, bars 1 to 4. Two soft chords' worth of space, then the pickup run.
 put('keys','opal',v3[1],0,{to:64,gain:1});put('pad','halo',v3[1],0,{to:64,gain:.6,gate:1.25,vel:.85});
 put('bass','atlas',v3[2],0,{to:64,gain:.7,vel:.8});put('bell','lumen',v3[3],0,{to:64,up:12,gain:.7,shape:{throw:.4}});
 put('lead','cedar',v3[0],0,{to:64,gain:1.15,gate:2.2,shape:{throw:.2}});put('bell','lumen',v3[0],0,{to:64,up:12,gain:.4,shape:{throw:.45}});
 // Verse, bars 5 to 12.
 put('lead','mistral',v3[0],0,{from:64,to:192,gain:1,shape:long});put('lead','cedar',v3[0],0,{from:64,to:192,gain:.72,gate:1.6});
 put('keys','opal',v3[1],0,{from:64,to:192,gain:.92});put('pad','nacre',v3[1],0,{from:64,to:192,gain:.72});put('pad','moire',v3[1],0,{from:128,to:192,gain:.6});
 put('bass','atlas',v3[2],0,{from:64,to:192,gain:1});put('bell','lumen',v3[3],0,{from:64,to:192,gain:.7,shape:{throw:.3}});
 // The clavinet pattern of the chorus hints at itself in the second half.
 put('bell','helix',v4[5],128,{to:64,gain:.5,up:0});
 // Choruses. The first is the song as written, the second adds an octave, a
 // harmony in brass, sixteenth-note glass and a wider bass.
 const chords=Array.from({length:8},(_,b)=>[...new Set(v4[1].filter(n=>Math.floor(n[0]/16+.02)===b).map(n=>n[2]%12))]);
 const chorus=(at,big)=>{
  put('lead','ember',v4[0],at,{gain:1,shape:long});put('lead','tachyon',v4[0],at,{gain:big?.62:.42,shape:(t,d)=>({glide:.04,throw:d>2.4?.4:0})});
  if(big)put('lead','ember',v4[0],at,{up:-12,gain:.4,shape:{glide:.045,pan:0}});
  put('keys','opal',v4[1],at,{gain:.8});put('keys','copper',v4[1],at,{gain:big?.52:.36,gate:.8});
  put('pad','halo',v4[4],at,{gain:1});put('pad','vesper',v4[4],at,{gain:big?.72:.45,up:12});
  put('bass','atlas',v4[2],at,{gain:1});put('bass','jet',v4[2],at,{gain:big?.62:.38});
  put('bell','lumen',v4[3],at,{gain:.95,shape:{throw:.25}});put('bell','cedar',v4[5],at,{gain:.8,up:big?12:0});
  if(!big)return;
  // Harmony: the nearest chord tone at least a minor third below the tune.
  put('keys','copper',v4[0].filter(n=>n[1]>1.4).map(([t,d,p,v])=>{const c=chords[min(7,Math.floor(t/16+.02))];let q=p-3;while(!c.includes(q%12))q--;return [t,d,q,v*.86]}),at,{gain:.62});
  for(let b=0;b<8;b++){const c=chords[b].map(n=>n+72).sort((x,y)=>x-y),run=[0,2,1,3,2,0,3,1];
   for(let i=0;i<16;i++)if(b<7||i<11)buses.bell.push([at+b*16+i,.8,c[run[(i+b)%8]%c.length]+(i%8===6?12:0),62+(i%4===0?20:i%2?0:9),0,null,'helix',.34])}
 };
 chorus(192,false);chorus(448,true);
 // Breakdown, bars 21 to 28. Choir and one voice, then everything climbs.
 put('pad','vesper',v4[4],320,{gain:1.1});put('pad','halo',v4[4],320,{from:64,gain:.8});put('pad','sirocco',v4[4],320,{to:64,gain:.6});
 put('keys','opal',v4[1].filter(n=>n[0]%16<1),320,{to:64,gain:.8,gate:4,vel:.75});put('keys','opal',v4[1],320,{from:64,to:124,gain:.8,vel:.9});
 put('lead','sitara',v4[0],320,{to:64,up:-12,gain:1.05,gate:1.3,shape:(t,d)=>({throw:d>2?.35:.1})});
 put('lead','mistral',v4[0],320,{from:64,to:123,gain:.95,shape:long});put('bell','lumen',v4[3],320,{to:120,gain:.8,shape:{throw:.45}});
 put('bass','atlas',v4[2],320,{from:64,to:120,gain:.85});
 // The last three pickup notes stand alone before the drop.
 put('lead','ember',v4[0],320,{from:123,gain:1.05,shape:{throw:.25,glide:.03}});put('lead','tachyon',v4[0],320,{from:123,gain:.6,shape:{throw:.25}});
 for(let b=4;b<8;b++)for(let i=0;i<16;i++)if(b<7||i<12){const c=chords[b].map(n=>n+(b>5?72:60)).sort((x,y)=>x-y);buses.bell.push([320+b*16+i,.8,c[[0,1,2,3,2,1,3,2][i%8]%c.length],52+(b-4)*9+(i%4?0:12),0,null,'helix',.5])}
 // Ending, bars 37 to 40.
 for(const [id,g,bus] of [['opal',1,'keys'],['halo',.95,'pad'],['vesper',.75,'pad']])put(bus,id,v3[1],384,{from:192,gain:g});
 put('bass','atlas',v3[2],384,{from:192,gain:.85});put('bell','lumen',v3[3],384,{from:192,gain:.9,shape:{throw:.5}});
 put('lead','mistral',v3[0],384,{from:192,to:198,gain:1,shape:{vib:.6}});put('lead','cedar',v3[0],384,{from:192,gain:1,shape:{throw:.5}});put('lead','mistral',v3[0],384,{from:198,gain:.85,shape:{vib:.7,throw:.3}});
 // Drums. The kit parts are the transcribed grooves.
 kit(v3[4],0,{from:64,to:128,gain:.85});kit(v3[4],0,{from:128,to:190,gain:.95});
 for(const at of [192,448])kit(v4[6],at);
 kit(v4[6],320,{from:64,to:112,only:[42],gain:.7});kit(v4[6],320,{from:80,to:112,only:[36],gain:.8});
 for(let i=0;i<8;i++)hits.push([184+i,38,.28+i*.055]);
 for(let i=0;i<24;i++)hits.push([i<8?416+i*2:432+(i-8)*.75,38,.2+i*.024]);
 // Clap under each backbeat, and a shaker that keeps the second chorus moving.
 for(const [t,,p,v] of v4[6])if(p===38&&v>70)for(const at of [192,448])hits.push([t+at,39,at===448?.8:.5]);
 for(let i=0;i<124;i++)hits.push([448+i+(i%2?.09:0),70,[.42,.18,.32,.2][i%4]]);
 for(const [t,v] of [[64,.5],[128,.5],[192,1],[448,1.15],[512,.7],[576,1]])hits.push([t,'impact',v]);
 for(const [t,d,v] of [[52,12,.35],[176,16,.7],[384,60,1]])hits.push([t,'riser',v,d]);
 for(const [t,v] of [[64,.6],[192,.9],[320,.6],[448,1],[576,.9]])hits.push([t-8,'reverse',v]);
 for(const [t,v] of [[320,.7],[384,.35],[576,.9]])hits.push([t,49,v]);
 return {buses,hits}
}
// Filter sweeps, in section time. Values are control positions from 0 to 100.
const moves={
 lead:t=>({mistral:[56+10*smooth(t,384,440),58,55,62],ember:[t<448?58:66,50,48,44],tachyon:[60,58,40,48]}),
 keys:t=>({opal:[t<64?40:t<192?48:58,t<64?70:45,60,t<64||t>=320&&t<384?66:44],copper:[t<448?52:62,50,46,40]}),
 pad:t=>({halo:[t<64?22+26*smooth(t,0,60):t<320?58:t<448?18+62*smooth(t,384,440):66-34*smooth(t,576,640),66,62,72],nacre:[36+26*smooth(t,64,190),62,55,64],vesper:[t<448?46+16*smooth(t,384,440):60,56,64,78],sirocco:[44,62,60,76]}),
 bass:t=>({atlas:[t<192?38:t<320?52:t<448?28+34*smooth(t,384,440):56,44,40,0],jet:[t<448?46:60,58,40,8]}),
 bell:t=>({lumen:[56,50,64,66],helix:[t<192?34+14*smooth(t,128,190):t<448?26+58*smooth(t,384,442):62,54,42,54],cedar:[58,52,48,44]})
};
function renderBus(name,notes){
 const rack=new SilkRack({silkSolo:true,duration:N/R*BPM/60},BPM),L=new Float32Array(N),Q=new Float32Array(N),p=[50,75,70,80,65,55],mix=Array(9).fill(1);
 notes.sort((a,b)=>a[0]-b[0]);let k=0;
 for(let i=0;i<N;i++){
  if(!(i&255))rack.message({silk:{settings:moves[name](i/S)}});
  while(k<notes.length&&notes[k][0]*S<=i){const n=notes[k++];rack.note(n,n[1]*S,null,rack.index[n[6]])}
  rack.render(p,mix);L[i]=rack.left;Q[i]=rack.right
 }
 return {L,Q,steals:rack.steals,faults:rack.faults}
}
function drums(hits){
 const b={};for(const k of ['kick','snare','tops','fx'])b[k]=[new Float32Array(N),new Float32Array(N)];
 const add=(bus,i,x,pan=0)=>{if(i>=0&&i<N){b[bus][0][i]+=x*(1-max(0,pan));b[bus][1][i]+=x*(1+min(0,pan))}};
 const metal=[317,421,533,619,787,903];
 for(const [t,p,v,d] of hits.sort((a,c)=>a[0]-c[0])){
  const at=Math.round(t*S);
  if(p===36){let ph=0;for(let i=0;i<R*.42;i++){const s=i/R,f=47+118*exp(-s*38)+260*exp(-s*210);ph+=f/R;add('kick',at+i,v*(tanh(1.9*sin(tau*ph)*exp(-s*8.2))*min(1,i/20)+.28*noise()*exp(-s*420))*min(1,(R*.42-i)/900))}}
  else if(p===38){const a=new Band(),c=new Band();a.tune(1900,.7);c.tune(5200,.6);let ph=0,ph2=0;for(let i=0;i<R*.34;i++){const s=i/R,w=noise();a.sample(w);c.sample(w);ph+=(188+70*exp(-s*60))/R;ph2+=(331+40*exp(-s*70))/R;
    add('snare',at+i,v*(.62*sin(tau*ph)*exp(-s*24)+.32*sin(tau*ph2)*exp(-s*34)+(1.15*a.bp+.95*c.bp)*(.75*exp(-s*17)+.5*exp(-s*70)))*min(1,(R*.34-i)/800))}}
  else if(p===39){for(const side of [-.55,.55]){const a=new Band();a.tune(1450+side*160,1.3);for(let i=0;i<R*.3;i++){const s=i/R,u=[0,.0105,.0215].reduce((m,q)=>s>=q&&s<q+.011?exp(-(s-q)*260):m,0)+(s>.03?exp(-(s-.03)*19):0);a.sample(noise());add('snare',at+i+(side>0?90:0),v*.9*a.bp*u,side)}}}
  else if(p===42||p===46||p===70){const q=new Band(),dec=p===46?11:p===70?46:62,len=R*(p===46?.36:.12),ph=metal.map(()=>rnd()),pan=p===70?.45:p===46?-.22:.18;q.tune(p===70?6400:8200,.75);
   for(let i=0;i<len;i++){const s=i/R;let x=0;if(p!==70)for(let k=0;k<6;k++){ph[k]=(ph[k]+metal[k]*(1+.01*v)*2/R)%1;x+=ph[k]<.5?.16:-.16}q.sample(x+noise()*(p===70?1:.42));add('tops',at+i,v*(x*.1+q.bp)*(p===70?min(1,s/.009):1)*exp(-s*dec)*min(1,(len-i)/300),pan)}}
  else if(p===49){for(const side of [-.8,.8]){const q=new Band(),ph=metal.map(()=>rnd());q.tune(side<0?6100:7300,.42);for(let i=0;i<R*2.6;i++){const s=i/R;let x=0;for(let k=0;k<6;k++){ph[k]=(ph[k]+metal[k]*(side<0?1.71:1.83)/R)%1;x+=ph[k]<.5?.09:-.09}q.sample(x+noise()*.8);add('tops',at+i,v*.62*q.bp*(exp(-s*1.9)*.8+exp(-s*15)*.6)*min(1,(R*2.6-i)/4000),side)}}}
  else if(typeof p==='number'){const f0=65.4*2**((p-41)/11);let ph=0;for(let i=0;i<R*.5;i++){const s=i/R;ph+=f0*(1+.9*exp(-s*24))/R;add('snare',at+i,v*1.05*(tanh(1.6*sin(tau*ph))*exp(-s*8.5)+.16*noise()*exp(-s*90))*min(1,i/30)*min(1,(R*.5-i)/900),(p-46)*-.09)}}
  else if(p==='impact'){let ph=0,lp=0;for(let i=0;i<R*2.4;i++){const s=i/R;ph+=(36+44*exp(-s*3.2))/R;lp+=.07*exp(-s*1.2)*(noise()-lp);add('fx',at+i,v*(.8*sin(tau*ph)*exp(-s*2.3)+1.5*lp*exp(-s*2))*min(1,i/60)*min(1,(R*2.4-i)/3000))}}
  else if(p==='riser'){const len=Math.round(d*S);for(const side of [-.85,.85]){const q=new Band();for(let i=0;i<len;i++){const u=i/len;if(!(i&31))q.tune(320*2**(u*4.7),1.5);q.sample(noise());add('fx',at+i,v*.34*q.bp*u*u*(1+.35*sin(tau*u*u*d*1.5))*min(1,(len-i)/260),side)}}}
  else if(p==='reverse'){const len=Math.round(8*S);for(const side of [-.8,.8]){const q=new Band();q.tune(5200,.4);for(let i=0;i<len;i++){const u=i/len;q.sample(noise());add('fx',at+i,v*.42*q.bp*exp((u-1)*5.2)*min(1,(len-i)/200),side)}}}
 }
 return b
}
// Level of the louder half of a bus, so a sparse part is not turned up.
function level(L,Q){const e=[],n=R*.4|0;for(let i=0;i+n<N;i+=n){let s=0;for(let j=0;j<n;j+=3)s+=L[i+j]**2+Q[i+j]**2;e.push(s/n*1.5)}e.sort((a,b)=>b-a);const m=e.slice(0,e.filter(x=>x>e[4]*.02).length>>1||1);return sqrt(m.reduce((a,b)=>a+b,0)/m.length)}
if(!isMainThread){const {L,Q,steals,faults}=renderBus(workerData.name,workerData.notes);parentPort.postMessage({L,Q,steals,faults},[L.buffer,Q.buffer])}
else{
 fs.mkdirSync(root+'renders',{recursive:true});
 const out=process.argv[2]??root+'renders/Duath-Skylight',{buses,hits}=score(),stems={};
 await Promise.all(Object.entries(buses).map(([name,notes])=>new Promise((ok,no)=>{const w=new Worker(new URL(import.meta.url),{workerData:{name,notes}});w.on('error',no);w.on('message',m=>{stems[name]=m;console.log(name.padEnd(5),notes.length,'notes, steals',m.steals,'faults',m.faults);ok()})})));
 const kit=drums(hits);for(const k in kit)stems[k]={L:kit[k][0],Q:kit[k][1]};
 // Target level per bus in dB, low cut in Hz, and how far the kick pushes it down.
 const desk={lead:[-18.7,150,.12],keys:[-25,130,.35],pad:[-25.5,170,.55],bass:[-23.5,30,.5],bell:[-28,260,.2],kick:[-20.5,26,0],snare:[-21.5,110,0],tops:[-32,3200,.1],fx:[-26,26,.25]};
 const duck=new Float32Array(N).fill(0);
 for(const [t,p,v] of hits)if(p===36){const at=Math.round(t*S);for(let i=0;i<R*.3&&at+i<N;i++){const s=i/R;duck[at+i]=max(duck[at+i],min(1,v*1.2)*min(1,s/.004)*(s<.03?1:exp(-(s-.03)*15)))}}
 const room=new OrbitSpace(R,BPM,{room:.52,hall:.3,delay:0,feedback:0,motion:0,tone:.62}),mL=new Float32Array(N),mR=new Float32Array(N),dL=new Float32Array(N),dR=new Float32Array(N);
 for(const [name,{L,Q}] of Object.entries(stems)){
  const [db,cut,push]=desk[name],a=new Band(),b=new Band();a.tune(cut,.707);b.tune(cut,.707);
  for(let i=0;i<N;i++){let x=L[i];a.sample(x);L[i]=x-a.bp*1-a.lp;x=Q[i];b.sample(x);Q[i]=x-b.bp-b.lp}
  const g=10**(db/20)/level(L,Q),drum=name==='kick'||name==='snare'||name==='tops';
  console.log(name.padEnd(5),'gain',g.toFixed(2));
  // Loose playing of the mix desk: verse sits back, breakdown breathes, second chorus opens up.
  for(let i=0;i<N;i++){const t=i/S,ride=(t<64?.92:t<192?.86:t<320?1:t<448?.9:1.07)*(name==='lead'&&t>=192&&t<320||name==='lead'&&t>=448?1.06:1),k=g*ride*(1-push*duck[i]);(drum?dL:mL)[i]+=L[i]*k;(drum?dR:mR)[i]+=Q[i]*k;if(name==='snare'||name==='tops'){L[i]*=k;Q[i]*=k}}
 }
 // Drum room, then a little parallel saturation on the whole kit.
 for(let i=0;i<N;i++){const x=stems.snare.L[i]*.42+stems.tops.L[i]*.16,y=stems.snare.Q[i]*.42+stems.tops.Q[i]*.16;room.process(x,y);const wl=room.left-x,wr=room.right-y,l=dL[i],r=dR[i];mL[i]+=.82*l+.2*tanh(3.2*l)+.9*wl;mR[i]+=.82*r+.2*tanh(3.2*r)+.9*wr}
 // Master: glue, tilt, saturation, then a look-ahead limiter at -1 dB.
 let env=0;const air=[new Band(),new Band()],mud=[new Band(),new Band()];air.forEach(b=>b.tune(7600,.6));mud.forEach(b=>b.tune(330,.8));
 for(let i=0;i<N;i++){
  let l=mL[i],r=mR[i];const pw=max(abs(l),abs(r));env+=(pw-env)*(pw>env?.0011:.00012);
  const g=env>.12?(env/.12)**-.3:1;l*=g;r*=g;
  l+=.34*(l-air[0].sample(l)-air[0].lp)-.17*mud[0].sample(l);r+=.34*(r-air[1].sample(r)-air[1].lp)-.17*mud[1].sample(r);
  mL[i]=tanh(1.6*l);mR[i]=tanh(1.6*r)
 }
 const look=240,peaks=new Float32Array(N+look),ceil=.76;for(let i=0;i<N;i++)peaks[i]=max(abs(mL[i]),abs(mR[i]))*1.18;
 const need=new Float32Array(N);{const q=[];let h=0;for(let i=0;i<N+look;i++){while(q.length>h&&peaks[q[q.length-1]]<=peaks[i])q.pop();q.push(i);if(q[h]<i-look)h++;if(i>=look)need[i-look]=min(1,ceil/max(1e-9,peaks[q[h]]))}}
 let g=1;const pcm=new Float32Array(2*N),end=(BARS*16+30)*S;
 for(let i=0;i<N;i++){g+=(need[i]-g)*(need[i]<g?.03:.00022);const f=1-smooth(i,end-22*S,end);pcm[2*i]=max(-ceil,min(ceil,mL[i]*1.18*g))*f;pcm[2*i+1]=max(-ceil,min(ceil,mR[i]*1.18*g))*f}
 if(!pcm.every(Number.isFinite))throw Error('Invalid master');
 fs.writeFileSync(out+'.f32',Buffer.from(pcm.buffer));
 const ff=(...a)=>execFileSync('ffmpeg',['-y','-v','error','-f','f32le','-ar',R,'-ac',2,'-i',out+'.f32',...a]);
 ff('-c:a','pcm_s24le',out+'.wav');ff('-c:a','libmp3lame','-b:a','256k','-metadata','title=Duath Maethor (Skylight)',out+'.mp3');fs.rmSync(out+'.f32');
 console.log('Wrote',out+'.wav',(N/R).toFixed(1)+' s')
}
