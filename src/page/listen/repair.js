// Vocal repair: hear a recording before and after, then save the result as a file of its own.
// Nothing is uploaded and the original file is never written to. The copy kept for listening is
// too small for this, so the file is read again at its own sample rate.
// The sample rate a file was made at, or null. The browser does not say, and converts to any rate asked for.
function fileRate(u8){
 const v=new DataView(u8.buffer,u8.byteOffset,u8.byteLength),n=u8.length,tag=(i,len=4)=>String.fromCharCode(...u8.subarray(i,i+len)),find=(text,to=n)=>{for(let i=0;i+text.length+32<Math.min(n,to);i++)if(u8[i]===text.charCodeAt(0)&&tag(i,text.length)===text)return i;return -1};
 if(n<64)return null;
 if(/^(RIFF|RF64)$/.test(tag(0))&&tag(8)==='WAVE'){const i=find('fmt ',1<<20);return i<0?null:v.getUint32(i+12,true)}
 if(tag(0)==='FORM'){const i=find('COMM',1<<20);if(i<0)return null;return Math.round((v.getUint16(i+18)*65536+v.getUint16(i+20))/2**(31-(v.getUint16(i+16)-16383)))}
 if(tag(0)==='OggS'){if(find('OpusHead',400)>=0)return 48000;const i=find('\u0001vorbis',400);return i<0?null:v.getUint32(i+12,true)}
 // FLAC and MP3 may begin with an ID3 tag.
 let at=tag(0,3)==='ID3'?10+(u8[6]<<21|u8[7]<<14|u8[8]<<7|u8[9]):0;if(at+64>n)return null;
 if(tag(at)==='fLaC')return u8[at+18]<<12|u8[at+19]<<4|u8[at+20]>>4;
 if(tag(4)==='ftyp'){const i=find('mp4a');return i<0?null:v.getUint16(i+28)||null}
 for(const end=Math.min(n-4,at+65536);at<end;at++)if(u8[at]===255&&(u8[at+1]&224)===224){const version=u8[at+1]>>3&3,layer=u8[at+1]>>1&3,rate=u8[at+2]>>2&3;if(version!==1&&layer&&rate<3&&u8[at+2]>>4<15)return [44100,48000,32000][rate]/(version===3?1:version===2?2:4)}
 return null
}
// One channel of 24-bit sound as a WAV file.
function monoWave(x,rate){
 const v=new DataView(new ArrayBuffer(44+3*x.length)),text=(at,s)=>{for(let i=0;i<s.length;i++)v.setUint8(at+i,s.charCodeAt(i))};
 text(0,'RIFF');v.setUint32(4,36+3*x.length,true);text(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,3*rate,true);v.setUint16(32,3,true);v.setUint16(34,24,true);text(36,'data');v.setUint32(40,3*x.length,true);
 for(let i=0,at=44;i<x.length;i++){const s=Math.round(8388607*Math.max(-1,Math.min(1,x[i])));v.setUint8(at++,s);v.setUint8(at++,s>>8);v.setUint8(at++,s>>16)}
 return v.buffer
}
// The level, in dB, that the quietest tenth of a take stays under: its rests and its hiss.
function restLevel(channels,rate){
 const wide=Math.round(rate*.05),out=[];
 for(let i=0;i+wide<=channels[0].length;i+=wide){let sum=0;for(const c of channels)for(let j=i;j<i+wide;j++)sum+=c[j]*c[j];out.push(10*Math.log10(sum/wide/channels.length+1e-12))}
 return out.sort((a,b)=>a-b)[Math.floor(out.length/10)]??-120
}
// A repair takes about 88 bytes of memory a sample. At the limit the whole tab held 2 GB and worked for
// half a minute, so long files go a passage at a time.
const repairFrames=()=>(navigator.deviceMemory??8)<=4?6e6:16e6,decodeBytes=400*1024*1024;
(()=>{
 const box=$('repair');let files=[],take=null,done=null,job=null,turn=0,context=null,play=null,lane='after',offset=0,frame=0;
 const say=t=>put($('repairStatus'),'textContent',t),clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
 const loaded=()=>[...pending?.recording?.tracks??[],...recording?.parts.values()??[]].map(t=>t?.file).filter(f=>f&&!isDrums(f.name));
 function open(){
  if(!$('repairPreset').options.length){$('repairPreset').append(...Object.entries(voicePresets).filter(([id])=>!['raw','percussive'].includes(id)).map(([id])=>new Option({institute:'Clear speech',institute_soft:'Clear speech, soft',narrator:'Narrator',warm_narrator:'Warm narrator',singing_clean:'Singing',room_rescue:'Noisy room'}[id],id)));$('repairPreset').value='singing_clean'}
  files=[...new Set([...loaded(),...files])];$('repairFile').replaceChildren(...files.map((f,i)=>new Option(f.name,i)));
  $('repairPick').hidden=!files.length;say('');box.showModal();if(!take&&files.length)load(files[0]);else draw()
 }
 // How long a file plays, from the browser's own reading of its first bytes. Null when it will not say.
 const seconds=file=>new Promise(done=>{const a=document.createElement('audio'),url=URL.createObjectURL(file),end=x=>{clearTimeout(timer);URL.revokeObjectURL(url);done(x)},timer=setTimeout(()=>end(null),4000);a.preload='metadata';a.onloadedmetadata=()=>end(Number.isFinite(a.duration)?a.duration:null);a.onerror=()=>end(null);a.src=url});
 async function load(file){
  cancel();stop();const mine=++turn;take=done=null;draw();say('Reading '+file.name+'…');
  try{
   if(file.size>200*1024*1024)throw Error(file.name+' is over 200 MB.');
   const long=await seconds(file),bytes=await file.arrayBuffer().catch(()=>{throw Error(file.name+' could not be read again. Choose it once more.')});if(mine!==turn)return;
   const own=fileRate(new Uint8Array(bytes)),known=own>=16000&&own<=192000,rate=known?own:48000;
   if(!long&&file.size>25*1024*1024)throw Error(file.name+' does not say how long it is, so it could fill the memory. Save it as WAV first.');
   if(long&&long*rate*8>decodeBytes)throw Error(file.name+' is too long to open at once. Cut it to under '+Math.floor(decodeBytes/rate/8/60)+' minutes.');
   let audio;try{audio=await new (window.OfflineAudioContext||window.webkitOfflineAudioContext)(1,1,rate).decodeAudioData(bytes)}catch{throw Error(file.name+' could not be decoded by this browser. Try WAV or MP3.')}
   if(mine!==turn)return;
   take={file,rate,converted:known?0:own||-1,audio,from:0,to:Math.min(audio.duration,repairFrames()/rate)};
   $('repairFrom').value=0;$('repairTo').value=+take.to.toFixed(2);offset=0;
   say(describe())
  }catch(e){if(mine===turn)say(e.message)}
  draw()
 }
 const describe=()=>{const {audio,rate,converted}=take,max=repairFrames()/rate;return clock(audio.duration)+' at '+rate/1000+' kHz, '+(audio.numberOfChannels>1?audio.numberOfChannels+' channels':'one channel')+'.'+(converted?converted>0?' The file is at '+converted/1000+' kHz, outside what repair accepts, so it was converted.':' Its own sample rate could not be read, so it was opened at 48 kHz.':'')+(audio.duration>max?' Repair takes up to '+clock(max)+' at a time to keep memory in check. Choose the passage.':'')};
 const slice=()=>{const {audio,rate,from,to}=take;return Array.from({length:Math.min(2,audio.numberOfChannels)},(_,c)=>audio.getChannelData(c).slice(Math.round(from*rate),Math.round(to*rate)))};
 function cancel(){job?.abort();job=null}
 async function run(){
  if(!take||job)return;
  const a=+$('repairFrom').value,b=+$('repairTo').value,max=repairFrames()/take.rate;
  if(!(a>=0&&b-a>=.25&&a<take.audio.duration))return say('Choose a passage of a quarter of a second or more inside the recording.');
  if(b-a>max+.01)return say('Choose a passage of up to '+clock(max)+'.');
  stop();take.from=a;take.to=Math.min(b,take.audio.duration);done=null;offset=0;
  const mine=job=new AbortController(),at=turn,signal=mine.signal,began=performance.now(),preset=$('repairPreset').value,source=take,tick=setInterval(()=>say('Repairing · '+Math.round((performance.now()-began)/1000)+' s. The module works on the whole passage at once, so there is no percentage.'),1000);
  say('Repairing…');draw();
  try{
   const before=slice(),[L,R]=before;
   // A damaged float file can hold samples far beyond full scale, or none that are numbers.
   if(before.some(c=>c.some(v=>!(Math.abs(v)<=16))))throw Error('This passage holds damaged samples. Choose another one.');
   const {repair}=await hearVoice({L,R,rate:source.rate},{repair:{preset}},{signal});clearInterval(tick);say('Measuring…');
   // Both are measured as they are heard, from two speakers, and the louder one is turned down.
   const first=await measureRender({L,R:R??L,rate:source.rate},{signal}),second=await measureRender({L:repair.audio,rate:repair.rate},{signal});
   if(job!==mine)return;
   if(second.lufs===null&&first.lufs!==null)throw Error('The repair left only silence. Try another repair.');
   const gap=first.lufs===null||second.lufs===null?0:first.lufs-second.lufs;
   done={preset,before,repair,first,second,gains:{before:10**(Math.min(0,-gap)/20),after:10**(Math.min(0,gap)/20)},rests:[restLevel(before,source.rate)-Math.max(0,gap),restLevel([repair.audio],repair.rate)-Math.max(0,-gap)],matched:first.lufs!==null&&second.lufs!==null,took:(performance.now()-began)/1000};
   done.gains.removed=done.gains.after;done.gone=mixRemoved(repair.removed,repair.audio.length);lane='after';
   say('Repaired in '+done.took.toFixed(1)+' s. '+(done.matched?'Before and After play at the same loudness.':'One of them is too quiet to measure, so they play as they are.')+' The original file is unchanged.')
  }catch(e){if(job===mine||e.message==='Stopped.'&&!job&&turn===at)say(e.message==='Stopped.'?'Stopped. The original is unchanged.':e.message+' The original is unchanged.')}
  finally{clearInterval(tick);if(job===mine)job=null;draw()}
 }
 function mixRemoved(parts,n){const all=Object.values(parts).filter(x=>x.length===n);if(!all.length)return null;const out=new Float32Array(n);for(const x of all)for(let i=0;i<n;i++)out[i]+=x[i];return out.some(v=>Math.abs(v)>1e-5)?out:null}
 // The three lanes run together and only one is heard, so a switch stays at the same place.
 const place=()=>play?Math.min(play.length,offset+context.currentTime-play.began):offset;
 function stop(){if(!play)return;offset=place();if(offset>=play.length-.02)offset=0;cancelAnimationFrame(frame);for(const l of Object.values(play.lanes)){l.gain.gain.setTargetAtTime(0,context.currentTime,.005);l.source.onended=null;l.source.stop(context.currentTime+.03)}play=null}
 async function start(){
  if(!done)return;if(playing)await toggle();stopRegion();
  context??=new AudioContext();await context.resume();if(!done||play)return;
  const {before,repair,gone,gains}=done,make=(channels,rate)=>{const b=context.createBuffer(channels.length,channels[0].length,rate);channels.forEach((c,i)=>b.copyToChannel(c,i));return b};
  done.buffers??={before:make(before,take.rate),after:make([repair.audio],repair.rate),...gone&&{removed:make([gone],repair.rate)}};
  const when=context.currentTime+.03,lanes={};
  for(const [name,buffer] of Object.entries(done.buffers)){const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;gain.gain.value=name===lane?gains[name]:0;source.connect(gain);gain.connect(context.destination);source.start(when,offset);lanes[name]={source,gain}}
  play={lanes,began:when,length:done.buffers.before.duration};lanes.before.source.onended=()=>{offset=0;play=null;draw()};draw();follow()
 }
 function listen(name){lane=name;if(play)for(const [n,l] of Object.entries(play.lanes))l.gain.gain.setTargetAtTime(n===name?done.gains[n]:0,context.currentTime,.008);draw()}
 function follow(){if(!play)return;head();frame=requestAnimationFrame(follow)}
 function head(){const t=place(),all=take?take.to-take.from:0;put($('repairTime'),'textContent',clock(t)+' / '+clock(all));$('repairHead').style.left=(all?100*t/all:0)+'%';const s=$('repairStage');s.setAttribute('aria-valuemax',all.toFixed(1));s.setAttribute('aria-valuenow',t.toFixed(1));s.setAttribute('aria-valuetext',clock(t))}
 const dB=x=>x===null||!Number.isFinite(x)?'silent':x.toFixed(1);
 function wave(){
  const c=$('repairWave'),g=c.getContext('2d'),w=c.width=1200,h=c.height=240;g.clearRect(0,0,w,h);if(!done)return;
  const lanes=[[done.before,done.gains.before,'#88e3ff',60],[[done.repair.audio],done.gains.after,'#82efbe',180]],peak=Math.max(...lanes.map(([ch,k])=>k*ch.reduce((m,x)=>{for(let i=0;i<x.length;i+=3)m=Math.max(m,Math.abs(x[i]));return m},1e-6)));
  const trace=(ch,k,ink,y,least=-1)=>{g.fillStyle=ink;const n=ch[0].length;for(let x=0;x<w;x++){let m=0;for(const d of ch)for(let i=Math.floor(x*n/w),e=Math.max(i+1,Math.floor((x+1)*n/w));i<e;i+=2)m=Math.max(m,Math.abs(d[i]));const r=56*m*k/peak;if(r>least)g.fillRect(x,y-Math.max(.5,r),1,Math.max(1,2*r))}};
  for(const l of lanes)trace(...l);if(done.gone)trace([done.gone],done.gains.after,'#ffb152',180,.5)
 }
 let drawn=null;
 function draw(){
  const ready=!!done;$('repairRun').disabled=!take||!!job;$('repairStop').hidden=!job;$('repairResult').hidden=!ready;$('repairAbout').textContent=voicePresets[$('repairPreset').value];
  for(const id of ['repairFrom','repairTo','repairPreset'])$(id).disabled=!take||!!job;
  if(!ready){drawn=null;return}
  put($('repairPlay'),'textContent',play?'Ⅱ Pause':'▶ Play');
  for(const [id,name] of [['repairBefore','before'],['repairAfter','after'],['repairGone','removed']])$(id).setAttribute('aria-pressed',String(lane===name));
  $('repairGone').disabled=!done.gone;head();if(drawn===done)return;drawn=done;wave();
  const {first,second,repair,rests}=done;
  const rows=[['Loudness',dB(first.lufs)+' LUFS',dB(second.lufs)+' LUFS'],['True peak',dB(first.truePeak)+' dBTP',dB(second.truePeak)+' dBTP'],['Quietest tenth, matched',dB(rests[0])+' dB',dB(rests[1])+' dB'],['Format',(take.audio.numberOfChannels>1?take.audio.numberOfChannels+' channels':'1 channel')+', '+take.rate/1000+' kHz','1 channel, '+repair.rate/1000+' kHz']];
  $('repairTable').tBodies[0].replaceChildren(...rows.map(r=>{const tr=document.createElement('tr');r.forEach((t,i)=>{const c=document.createElement(i?'td':'th');c.textContent=t;if(!i)c.scope='row';tr.append(c)});return tr}));
  const plural=(n,word)=>n+' '+word+(n===1?'':'s'),{clicks,breaths,sharp}=repair.removed,took=[[repair.clicks&&plural(repair.clicks,'click'),clicks],[repair.breaths&&plural(repair.breaths,'breath')+' turned down',breaths],['sharp s sounds',sharp]].filter(([name,x])=>name&&topLevel(x)!==null).map(([name,x])=>name+' (up to '+topLevel(x).toFixed(0)+' dB)');
  $('repairTook').textContent=(took.length?'Taken out: '+took.join(', ')+'. Removed plays these alone.':'No clicks, breaths or sharp s sounds were taken out.')+' Hiss and hum are not listed one by one: compare the quietest tenth.'
 }
 const topLevel=x=>{let m=0;for(const v of x)m=Math.max(m,Math.abs(v));return m>1e-5?20*Math.log10(m):null};
 $('repairPreset').onchange=draw;
 $('repairOpen').onclick=open;$('repairFile').onchange=()=>load(files[+$('repairFile').value]);
 $('repairInput').onchange=e=>{const f=e.target.files[0];e.target.value='';if(!f)return;files=[f,...files.filter(x=>x!==f)];$('repairFile').replaceChildren(...files.map((x,i)=>new Option(x.name,i)));$('repairPick').hidden=false;load(f)};
 $('repairRun').onclick=run;$('repairStop').onclick=cancel;$('repairPlay').onclick=()=>{if(play){stop();draw()}else start()};
 $('repairBefore').onclick=()=>listen('before');$('repairAfter').onclick=()=>listen('after');$('repairGone').onclick=()=>listen('removed');
 const jump=async t=>{if(!done)return;const was=!!play;stop();offset=Math.max(0,Math.min(take.to-take.from-.05,t));if(was)await start();draw()};
 $('repairStage').onclick=e=>{if(!done)return;const r=$('repairStage').getBoundingClientRect();jump((e.clientX-r.left)/r.width*(take.to-take.from))};
 $('repairStage').onkeydown=e=>{const all=done?take.to-take.from:0,to={ArrowLeft:place()-1,ArrowDown:place()-1,ArrowRight:place()+1,ArrowUp:place()+1,Home:0,End:all}[e.key];if(to!==undefined){e.preventDefault();jump(to)}};
 $('repairSave').onclick=()=>{const whole=take.from===0&&take.to>=take.audio.duration-.01;download(monoWave(done.repair.audio,done.repair.rate),'audio/wav',take.file.name.replace(/\.[^.]+$/,'')+'-repaired'+(whole?'':'-'+take.from.toFixed(1)+'-to-'+take.to.toFixed(1)+'s')+'.wav');say('Saved a separate WAV: one channel, 24 bits, '+done.repair.rate/1000+' kHz. The original file is unchanged.')};
 // Closing lets go of the sound. The files themselves are only names until they are read again.
 box.addEventListener('close',()=>{cancel();stop();turn++;take=done=null;files=[]})
})();
