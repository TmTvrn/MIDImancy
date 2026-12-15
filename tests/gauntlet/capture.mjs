// Gauntlet capture. Writes screenshots, audio renders, spectrograms, a
// listening packet and telemetry.json to renders/gauntlet/round-N/.
// Development tool, not a CI check: it needs Playwright, Chromium and FFmpeg.
//   node tests/gauntlet/capture.mjs 0            # round 0, runs the gate first
//   node tests/gauntlet/capture.mjs 1 --skip-gate
// Set AXE_CORE to the path of axe.min.js to include an accessibility scan.
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {readSmf,diffSmf} from './smf.mjs';
import {fixtures} from '../fixtures/midi/make.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=fileURLToPath(new URL('../..',import.meta.url));
const round=process.argv[2]??'0';
const out=path.join(root,'renders/gauntlet/round-'+round);
const skipGate=process.argv.includes('--skip-gate');
const port=8174+Math.floor(Math.random()*500);
fs.rmSync(out,{recursive:true,force:true});
for(const d of ['','audio','listening','fixtures'])fs.mkdirSync(path.join(out,d),{recursive:true});
const T={round:+round,started:new Date().toISOString(),commit:git('rev-parse','--short','HEAD'),dirty:git('status','--porcelain').length>0,scenarios:{},audio:{},interchange:{},implemented:{}};
function git(...a){return spawnSync('git',a,{cwd:root,encoding:'utf8'}).stdout.trim()}
function sh(cmd,args,opts={}){const r=spawnSync(cmd,args,{encoding:'utf8',maxBuffer:1<<26,...opts});if(r.status!==0&&!opts.allowFail)throw Error(cmd+' '+args.join(' ')+'\n'+r.stderr);return r}
const log=(...a)=>console.log('·',...a);

// 1. Gate
if(!skipGate){
 log('gate');
 const r=sh('bash',['tests/gate.sh','--all'],{cwd:root,allowFail:true});
 fs.writeFileSync(path.join(out,'gate.log'),r.stdout+r.stderr);
 T.gate={passed:r.status===0,checks:r.stdout.split('\n').filter(l=>/^(PASS|FAIL)/.test(l)).map(l=>{const m=l.match(/^(\w+)\s+([\d.]+)s\s+(.*)$/);return {status:m[1],seconds:+m[2],check:m[3]}})};
}else T.gate={skipped:true};

// 2. Static size checks
const html=fs.readFileSync(path.join(root,'MIDImancy.html'),'utf8');
const base64Blobs=[...html.matchAll(/[A-Za-z0-9+/=]{4096,}/g)].map(m=>m[0].length);
T.html={bytes:Buffer.byteLength(html),dataAudioURIs:(html.match(/data:audio\//g)||[]).length,
 base64RiffWaves:(html.match(/UklGR[A-Za-z0-9+/]{100,}/g)||[]).length,largeBase64Blobs:base64Blobs.length,largeBase64Bytes:base64Blobs.reduce((a,b)=>a+b,0)};
T.html.embeddedSampleBytes=T.html.dataAudioURIs||T.html.base64RiffWaves?T.html.largeBase64Bytes:0;

// 3. Server and browser
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wav':'audio/wav','.png':'image/png'};
const server=http.createServer((q,r)=>{
 const file=path.join(root,decodeURIComponent(q.url.split(/[?#]/)[0]));
 if(!file.startsWith(root)){r.writeHead(403);return r.end()}
 fs.readFile(file,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream','cache-control':'no-store'});r.end(d)})
});
await new Promise(r=>server.listen(port,'127.0.0.1',r));
const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
const viewports={desktop:{viewport:{width:1440,height:900}},phone:{viewport:{width:375,height:812},isMobile:true,hasTouch:true}};
const pages=[];
const axePath=process.env.AXE_CORE&&fs.existsSync(process.env.AXE_CORE)?process.env.AXE_CORE:null;
async function open(kind='desktop',extra={}){
 const context=await browser.newContext({...viewports[kind],deviceScaleFactor:1,acceptDownloads:true,...extra});
 const page=await context.newPage(),consoleErrors=[],pageErrors=[];
 page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text())});
 page.on('pageerror',e=>pageErrors.push(String(e.message||e)));
 pages.push({url:'',consoleErrors,pageErrors,page});
 await page.goto(`http://127.0.0.1:${port}/MIDImancy.html?qa=1`);
 await page.waitForFunction(()=>window.midimancy?.qa?.version===1,null,{timeout:15000});
 return {page,context,consoleErrors,pageErrors}
}
async function axe(page){
 if(!axePath)return 'unavailable';
 await page.addScriptTag({path:axePath});
 return page.evaluate(async()=>{
  const open=[...document.querySelectorAll('dialog[open]')].at(-1);
  const r=await window.axe.run(open||document,{resultTypes:['violations']});
  const by={critical:0,serious:0,moderate:0,minor:0};
  for(const v of r.violations)by[v.impact]=(by[v.impact]||0)+v.nodes.length;
  return {byImpact:by,rules:r.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.length,example:v.nodes[0]?.target?.join(' ')}))}
 })
}
async function shoot(file,kind,scene,arg,{before}={}){
 const s=await open(kind);
 try{
  if(before)await before(s.page);
  const state=await s.page.evaluate(([n,a])=>window.midimancy.qa.scenario(n,a),[scene,arg]);
  await s.page.waitForTimeout(250);
  await s.page.screenshot({path:path.join(out,file)});
  const layout=await s.page.evaluate(()=>window.midimancy.qa.layout());
  const a11y=await axe(s.page);
  T.scenarios[file]={scene,viewport:kind,state,layout,axe:a11y,consoleErrors:s.consoleErrors,pageErrors:s.pageErrors};
  log(file,'errors',s.consoleErrors.length+s.pageErrors.length,'small',layout.smallTargets,'clipped',layout.clippedText,'overflow',layout.overflowX);
  return s
 }finally{await s.context.close()}
}

// 4. Screenshots
const fx=fixtures();
for(const [n,b] of Object.entries(fx))fs.writeFileSync(path.join(out,'fixtures',n),b);
const b64=b=>Buffer.from(b).toString('base64');
const bankFile=n=>JSON.parse(fs.readFileSync(path.join(root,'Banks',n+'.json'),'utf8'));
for(const kind of ['desktop','phone']){
 await shoot(`00_workstation.${kind}.png`,kind,'workstation',{beat:14});
 await shoot(`01_import.${kind}.png`,kind,'import',{name:'expressive.mid',base64:b64(fx['expressive.mid'])});
 await shoot(`02_review.${kind}.png`,kind,'review',{});
 await shoot(`04_synths.${kind}.png`,kind,'synths',{bank:bankFile('Moon Pool')});
 await shoot(`05_sampler.${kind}.png`,kind,'sampler',{pitch:62,velocity:110});
 await shoot(`06_cartridges.${kind}.png`,kind,'cartridges');
}

// 5. Interchange: import each fixture through the file input, replace the session, export through the button.
for(const [name,bytes] of Object.entries(fx)){
 const s=await open('desktop');
 try{
  // Read the dialog's status and keep/drop summary before Replace clears them.
  await s.page.evaluate(([n,b])=>window.midimancy.qa.scenario('import',{name:n,base64:b}),[name,b64(bytes)]);
  const status=await s.page.evaluate(()=>document.getElementById('fileStatus').textContent);
  const keepDrop=await s.page.evaluate(()=>document.getElementById('unsupported')?.textContent.trim()||'');
  await s.page.evaluate(()=>{const b=document.getElementById('loadClip');if(!b.disabled)b.click()});
  const state=await s.page.evaluate(()=>window.midimancy.qa.telemetry());
  const imported=state.clip.imported;
  let diff=null,exported=null;
  if(imported){
   await s.page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
   const [download]=await Promise.all([s.page.waitForEvent('download',{timeout:10000}),s.page.click('#midi')]);
   exported=path.join(out,'fixtures',name.replace('.mid','.exported.mid'));await download.saveAs(exported);
   diff=diffSmf(readSmf(bytes),readSmf(fs.readFileSync(exported)));
   // Reload the session and confirm the revision survives.
   const rev=await s.page.evaluate(()=>{const before=window.midimancy.revision();window.midimancy.restoreSession(JSON.parse(JSON.stringify(window.midimancy.session())));return [before,window.midimancy.revision()]});
   diff.revisionStable=rev[0]===rev[1]
  }
  T.interchange[name]={imported,status,keepDrop,clip:state.clip,bpm:state.bpm,diff,errors:[...s.consoleErrors,...s.pageErrors]};
  log('interchange',name,imported?`notes ${diff.notes.exact}/${diff.notes.in}`:'rejected: '+status)
 }finally{await s.context.close()}
}

// 6. Transcription handoff: trace a generated tone with one flagged note, then import Lead.mid.
{
 const dir=path.join(out,'transcription');fs.mkdirSync(dir,{recursive:true});
 sh('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','sine=f=329.63:d=0.55','-f','lavfi','-i','sine=f=392:d=0.55','-f','lavfi','-i','sine=f=493.88:d=0.9','-filter_complex','[0][1][2]concat=n=3:v=0:a=1,volume=0.5','-ar','44100',path.join(dir,'tone.wav')]);
 fs.writeFileSync(path.join(dir,'lead.txt'),'0.02 64 0.52\n0.57 67 1.07 *\n1.12 71 1.95\n');
 const r=sh('python3',[path.join(root,'spectrum/trace.py'),path.join(dir,'tone.wav'),'--start','0','--length','2','--bpm','105','--notes',path.join(dir,'lead.txt'),'--out',dir],{allowFail:true});
 const lead=path.join(dir,'Lead.mid');
 T.transcription={traceExit:r.status,traceOutput:(r.stdout+r.stderr).slice(-400),leadMid:fs.existsSync(lead)};
 if(fs.existsSync(lead)){
  T.transcription.notesCsv=fs.existsSync(path.join(dir,'notes.csv'))?fs.readFileSync(path.join(dir,'notes.csv'),'utf8').trim().split('\n'):null;
  for(const kind of ['desktop','phone']){
   await shoot(`03_transcription.${kind}.png`,kind,'import',{name:'Lead.mid',base64:b64(fs.readFileSync(lead)),replace:true});
  }
  const s=await open('desktop');
  try{
   await s.page.evaluate(([b])=>window.midimancy.qa.scenario('import',{name:'Lead.mid',base64:b,replace:true}),[b64(fs.readFileSync(lead))]);
   const lead2=await s.page.evaluate(()=>window.midimancy.read().lead);
   T.transcription.editorNotes=lead2.length;
   T.transcription.flagFields=Object.keys(lead2[0]||{});
   const expected=(T.transcription.notesCsv||[]).filter(l=>/,(check|no peak),/.test(l)).length;
   T.transcription.flaggedInEditor=lead2.filter(n=>n.flag).length;T.transcription.flaggedInSource=expected;
   T.implemented.reviewFlagsInEditor=expected>0&&T.transcription.flaggedInEditor===expected;
   T.implemented.sourceOffsetsInEditor=lead2.length>0&&lead2.every(n=>Number.isFinite(n.sourceSeconds));
  }finally{await s.context.close()}
 }
}

// 7. Audio. Every render runs offline inside the page.
const pcmOf=r=>{const b=Buffer.from(r.pcm,'base64');return new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)};
function wav(file,f32,rate){
 const n=f32.length,buf=Buffer.alloc(44+n*4);
 buf.write('RIFF',0);buf.writeUInt32LE(36+n*4,4);buf.write('WAVEfmt ',8);buf.writeUInt32LE(16,16);buf.writeUInt16LE(3,20);buf.writeUInt16LE(2,22);
 buf.writeUInt32LE(rate,24);buf.writeUInt32LE(rate*8,28);buf.writeUInt16LE(8,32);buf.writeUInt16LE(32,34);buf.write('data',36);buf.writeUInt32LE(n*4,40);
 Buffer.from(f32.buffer,f32.byteOffset,f32.byteLength).copy(buf,44);fs.writeFileSync(file,buf);return file
}
function loudness(file,mono=false){
 const r=sh('ffmpeg',['-hide_banner','-nostats','-i',file,'-af',(mono?'pan=stereo|c0=0.5*c0+0.5*c1|c1=0.5*c0+0.5*c1,':'')+'ebur128=peak=true','-f','null','-']);
 const s=r.stderr.split('Summary:').at(-1);
 return {lufs:+s.match(/I:\s+([-0-9.]+) LUFS/)[1],truePeakDbtp:+(s.match(/Peak:\s+([-0-9.inf]+) dBFS/)?.[1]??NaN)}
}
function analyse(f32,rate,loop){
 let peak=0,dc=0,delta=0,nan=0,join=0;
 for(let i=0;i<f32.length;i++){const x=f32[i];if(!Number.isFinite(x)){nan++;continue}peak=Math.max(peak,Math.abs(x));dc+=x;if(i>1)delta=Math.max(delta,Math.abs(x-f32[i-2]))}
 if(loop){const j=2*Math.round(loop*rate);for(const c of [0,1])join=Math.max(join,Math.abs(f32[j+c]-f32[j+c-2]))}
 return {peak:+peak.toFixed(4),dc:+(dc/f32.length).toExponential(2),maxDelta:+delta.toFixed(4),loopJoinDelta:loop?+join.toFixed(5):null,nonFinite:nan}
}
function spectrogram(file,png,title){sh('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',file,'-lavfi',`showspectrumpic=s=1200x480:legend=1:scale=log:fscale=log:start=20:stop=20000,drawtext=text='${title}':x=12:y=8:fontcolor=white:fontsize=20`,png],{allowFail:true})}
{
 const s=await open('desktop');
 try{
  const q=(fn,arg)=>s.page.evaluate(([f,a])=>window.midimancy.qa[f](a),[fn,arg]);
  const loop=await s.page.evaluate(()=>32*60/window.midimancy.qa.telemetry().bpm);
  T.audio.loopSeconds=+loop.toFixed(4);
  T.audio.nullTest=await q('compare',{seconds:loop});
  await q('loadBank',bankFile('Moon Pool'));
  T.audio.nullTestMoonPool=await q('compare',{seconds:loop});
  await s.page.reload();await s.page.waitForFunction(()=>window.midimancy?.qa?.version===1);
  log('null test',JSON.stringify(T.audio.nullTest));
  const renders={};
  async function capture(label,bank){
   if(bank)await q('loadBank',bankFile(bank));
   const r=await q('render',{seconds:2*loop});
   const f32=pcmOf(r),file=wav(path.join(out,'audio',label+'.wav'),f32,r.rate);
   const one=wav(path.join(out,'audio',label+'.loop.wav'),f32.subarray(0,2*Math.round(loop*r.rate)),r.rate);
   renders[label]={file:'audio/'+label+'.wav',...analyse(f32,r.rate,loop),...loudness(one),mono:loudness(one,true),voices:r.voices,steals:r.steals,blocks:r.blocks};
   renders[label].monoLossLU=+(renders[label].lufs-renders[label].mono.lufs).toFixed(2);
   spectrogram(one,path.join(out,'audio',label+'.png'),label);
   fs.rmSync(file);renders[label].file='audio/'+label+'.loop.wav'
   log('render',label,renders[label].lufs,'LUFS mono loss',renders[label].monoLossLU,'voices',r.voices,'p99',r.blocks.p99)
  }
  await capture('V4-factory');
  const banks=fs.readdirSync(path.join(root,'Banks')).filter(f=>f.endsWith('.json')).map(f=>f.slice(0,-5)).sort();
  for(const b of banks)await capture('bank-'+b.replace(/\s+/g,'-'),b);
  T.audio.renders=renders;
  // Real-time budget at the 32-voice ceiling, unthrottled and with 4× CPU throttling.
  const cdp=await s.context.newCDPSession(s.page);
  T.audio.profile={};
  for(const b of ['Moon Pool','Below the Archive']){
   await q('loadBank',bankFile(b));
   // Timing is sensitive to other load on the machine. Run three times and
   // report the median run by p99, with every run's p99 and the load average.
   const median=runs=>runs.slice().sort((x,y)=>x.p99-y.p99)[1];
   const plainRuns=[],slowRuns=[];
   for(let i=0;i<3;i++)plainRuns.push(await q('profile',{seconds:loop}));
   await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
   for(let i=0;i<3;i++)slowRuns.push(await q('profile',{seconds:loop}));
   await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
   const plain=median(plainRuns),slow=median(slowRuns);
   T.audio.profile[b]={unthrottled:{...plain,runsP99:plainRuns.map(r=>r.p99),runsOver:plainRuns.map(r=>r.overBudget)},throttled4x:{...slow,runsP99:slowRuns.map(r=>r.p99),runsOver:slowRuns.map(r=>r.overBudget)},loadAverage:os.loadavg().map(x=>+x.toFixed(2)),cpus:os.cpus().length};
   log('profile',b,'p99',plain.p99,'4x p99',slow.p99,'over',slow.overBudget)
  }
  T.audio.errors=[...s.consoleErrors,...s.pageErrors]
 }finally{await s.context.close()}
}

// 7a. Null test on an imported clip with a tempo map, and the review probe.
{
 const s=await open('desktop');
 try{
  await s.page.evaluate(b=>window.midimancy.qa.scenario('import',{name:'tempo-map.mid',base64:b,replace:true}),b64(fx['tempo-map.mid']));
  T.audio.nullTestTempoMap=await s.page.evaluate(()=>window.midimancy.qa.compare({}));
  log('null test tempo-map',JSON.stringify(T.audio.nullTestTempoMap))
 }finally{await s.context.close()}
 const r=await open('desktop');
 try{T.reviewProbe=await r.page.evaluate(()=>window.midimancy.qa.probe());log('probe',JSON.stringify(T.reviewProbe))}finally{await r.context.close()}
}
// 7b. Per-instrument audition renders through the Silk panel's WAV export:
// the 'compare' phrase is the −20 LUFS matched comparison, 'touch' is a rising
// velocity sweep and 'solo' ends on a release tail.
function readWav24(buf){
 const b=Buffer.from(buf),n=(b.length-44)/3,ch=b.readUInt16LE(22),rate=b.readUInt32LE(24),x=new Float32Array(n);
 for(let i=0;i<n;i++)x[i]=b.readIntLE(44+3*i,3)/8388607;
 return {x,ch,rate}
}
{
 const s=await open('desktop');
 try{
  const ids=await s.page.evaluate(()=>window.midimancy.silk.bank().map(v=>v.id));
  const dir=path.join(out,'audio','instruments');fs.mkdirSync(dir,{recursive:true});
  const rows={};
  for(const id of ids){
   const r={};
   for(const scene of ['compare','touch','solo']){
    const b64w=await s.page.evaluate(async([i,sc])=>{const w=await window.midimancy.silk.render(i,sc);const u=new Uint8Array(w);let t='';for(let k=0;k<u.length;k+=32768)t+=String.fromCharCode.apply(null,u.subarray(k,k+32768));return btoa(t)},[id,scene]);
    const file=path.join(dir,id+'.'+scene+'.wav'),bytes=Buffer.from(b64w,'base64');fs.writeFileSync(file,bytes);
    const {x,rate}=readWav24(bytes),frames=x.length/2;
    if(scene==='compare'){Object.assign(r,{compareLufs:loudness(file).lufs,comparePeak:+x.reduce((m,v)=>Math.max(m,Math.abs(v)),0).toFixed(3)})}
    if(scene==='touch'){
     // Six notes of rising velocity, each 1.8 s apart (as in tests/dsp.mjs).
     const levels=[];
     for(let i=0;i<6;i++){let e=0,n=0;for(let f=Math.round(i*1.8*rate);f<Math.min(frames,Math.round((i*1.8+1.25)*rate));f++){e+=x[2*f]**2+x[2*f+1]**2;n+=2}levels.push(+(10*Math.log10(e/n+1e-24)).toFixed(1))}
     r.velocityLevelsDb=levels;r.velocityMonotonic=levels.every((v,i)=>!i||v>levels[i-1]);r.velocitySpanDb=+(levels.at(-1)-levels[0]).toFixed(1)
    }
    if(scene==='solo'){
     // The exporter fades the last 25 ms. Measure the 50 ms just before that fade:
     // a tail that was still sounding there was cut by the end of the render.
     const from=frames-Math.round(.075*rate),to=frames-Math.round(.025*rate);let e=0;
     for(let f=from;f<to;f++)e+=x[2*f]**2+x[2*f+1]**2;
     r.tailEndDbfs=+(10*Math.log10(e/(2*(to-from))+1e-24)).toFixed(1);r.tailDecays=r.tailEndDbfs<-60;
     spectrogram(file,path.join(dir,id+'.solo.png'),id+' solo')
    }
    if(scene!=='solo')fs.rmSync(file)
   }
   rows[id]=r
  }
  T.audio.instruments=rows;
  const vals=Object.values(rows);
  T.audio.instrumentSummary={count:vals.length,compareWithin0p3LU:vals.filter(r=>Math.abs(r.compareLufs+20)<=.3).length,velocityMonotonic:vals.filter(r=>r.velocityMonotonic).length,tailsDecayBelow60:vals.filter(r=>r.tailDecays).length};
  log('instruments',JSON.stringify(T.audio.instrumentSummary))
 }finally{await s.context.close()}
}
// 7c. Builder checks that report JSON, when they exist.
for(const [key,args] of [['load',['tests/load.mjs','--json']],['interchange',['tests/interchange.mjs','--json']],['sampler',['tests/sampler.mjs','--json','--write']],['rights',['tests/rights.mjs','--json']]]){
 if(!fs.existsSync(path.join(root,args[0]))){T[key+'Check']={exists:false};continue}
 const r=sh('node',args,{cwd:root,allowFail:true});
 let json=null;try{json=JSON.parse(r.stdout.trim().split('\n').filter(l=>l.startsWith('{')).at(-1))}catch{}
 T[key+'Check']={exists:true,exit:r.status,json,tail:json?undefined:(r.stdout+r.stderr).slice(-600)};
 log('check',key,'exit',r.status)
}

// 7d. The sampler test's acceptance renders, with spectrograms.
{
 const src=path.join(root,'renders/sampler'),dst=path.join(out,'listening','sampler');
 if(fs.existsSync(src)){
  fs.mkdirSync(dst,{recursive:true});T.samplerRenders=[];
  for(const f of fs.readdirSync(src).filter(f=>f.endsWith('.wav'))){
   fs.copyFileSync(path.join(src,f),path.join(dst,f));
   spectrogram(path.join(dst,f),path.join(out,'audio','sampler-'+f.replace('.wav','.png')),'sampler '+f.replace('.wav',''));
   T.samplerRenders.push({file:'listening/sampler/'+f,...loudness(path.join(dst,f))})
  }
 }
}
// 8. Listening packet at −20 LUFS. Gain only, no dynamics processing.
{
 const L=path.join(out,'listening'),A=T.audio.renders,pairs=[];
 const norm=(label,suffix,mono=false)=>{
  const src=path.join(out,'audio',label+'.loop.wav'),gain=-20-(mono?A[label].mono.lufs:A[label].lufs);
  const dst=path.join(L,label+suffix+'.wav');
  sh('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',src,'-af',(mono?'pan=stereo|c0=0.5*c0+0.5*c1|c1=0.5*c0+0.5*c1,':'')+`volume=${gain.toFixed(2)}dB`,'-c:a','pcm_s24le',dst]);
  return path.basename(dst)
 };
 pairs.push(['V4 factory mix against the Moon Pool bank',norm('V4-factory',''),norm('bank-Moon-Pool',''),'0:00','Same notes, different instruments. Listen for whether the lead still sits on top and whether the pad masks the reply line around 0:05.']);
 pairs.push(['Moon Pool in stereo against a mono fold-down',norm('bank-Moon-Pool','.stereo'),norm('bank-Moon-Pool','.mono',true),'0:00',`Both at −20 LUFS. Measured mono loss before matching: ${A['bank-Moon-Pool'].monoLossLU} LU. Listen for parts that thin out or vanish in mono, especially chorus and rotary voices.`]);
 const worst=Object.entries(A).filter(([k])=>k.startsWith('bank-')).sort((a,b)=>b[1].monoLossLU-a[1].monoLossLU)[0];
 if(worst&&worst[0]!=='bank-Moon-Pool')pairs.push([`${worst[0].slice(5)} in stereo against mono (largest measured mono loss)`,norm(worst[0],'.stereo'),norm(worst[0],'.mono',true),'0:00',`Measured mono loss ${worst[1].monoLossLU} LU.`]);
 const md=['# Listening packet · round '+round,'',`Commit ${T.commit}. Every file is normalized to −20 LUFS with a plain gain change. Use headphones, then speakers. About ten minutes.`,'',
  '| # | Compare | A | B | Start | Listen for |','| --- | --- | --- | --- | --- | --- |',...pairs.map((p,i)=>`| ${i+1} | ${p[0]} | ${p[1]} | ${p[2]} | ${p[3]} | ${p[4]} |`),'',
  'Record a verdict per pair in Studio/Gauntlet-log.md: keep, fix (what you heard, when) or unsure.'];
 fs.writeFileSync(path.join(L,'LISTEN.md'),md.join('\n')+'\n');
 T.listening={pairs:pairs.map(p=>p[0])}
}

// 9. Feature detection for roadmap items that do not exist yet.
{
 const s=await open('desktop');
 try{
  Object.assign(T.implemented,await s.page.evaluate(()=>({
   sampler:!!window.midimancy.sampler,
   revisionHistory:typeof window.midimancy.history==='function',
  })));
  T.implemented.unsupportedEventReport=Object.values(T.interchange).some(x=>/Keeps|Drops/.test(x.keepDrop||''))
 }finally{await s.context.close()}
}
if(!T.implemented.sampler)T.scenarios['05_sampler.missing']={implemented:false,note:'No sampler or library view in this build; nothing to capture.'};
// Every page the capture opened counts, including interchange, audio and probes.
T.errors={console:pages.reduce((n,x)=>n+x.consoleErrors.length,0),page:pages.reduce((n,x)=>n+x.pageErrors.length,0),pages:pages.length,
 examples:pages.flatMap(x=>[...x.consoleErrors,...x.pageErrors]).slice(0,10)};
T.finished=new Date().toISOString();
fs.writeFileSync(path.join(out,'telemetry.json'),JSON.stringify(T,null,1));
await browser.close();server.close();
log('wrote',path.relative(root,out),'errors',JSON.stringify(T.errors));
