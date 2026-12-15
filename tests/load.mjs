// Real-time load of the shipping processor with every Silk bank in Banks/.
// Each bank runs in a fresh worker, so its first two seconds show a cold JIT,
// like a page that has just started. Then one V4 loop is timed per 128 frames.
//   node tests/load.mjs                 table and budget assertions
//   node tests/load.mjs --json          one JSON object, for the capture harness
//   node tests/load.mjs --bank "Moon Pool" --alloc   also sample allocation
//   node tests/load.mjs --save          keep one V4 loop per bank in renders/load/
//   node tests/load.mjs --null          compare against the kept renders
// --save and --null also cover each instrument's 8 s comparison phrase, and
// --html renders/base.html picks another build to render from.
import {make,render,send,save} from './engine.mjs';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {PerformanceObserver} from 'node:perf_hooks';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const root=fileURLToPath(new URL('..',import.meta.url));
const rate=48000,budget=128/rate*1000,loopFrames=Math.round(rate*60*32/105);
const banks=fs.readdirSync(root+'Banks').filter(f=>f.endsWith('.json')).map(f=>f.slice(0,-5)).sort();
const readBank=name=>JSON.parse(fs.readFileSync(root+'Banks/'+name+'.json','utf8'));
// The shape the panel sends when a bank is recalled.
const bankOptions=b=>({silk:{routes:b.routes,settings:b.settings,layers:b.layers,effect:b.effect},tone:b.lead});
const pct=(s,q)=>s[Math.min(s.length-1,Math.floor(q*s.length))];
const ms=x=>+x.toFixed(3);
function stats(times){
 const s=Float64Array.from(times).sort();
 return {p50:ms(pct(s,.5)),p99:ms(pct(s,.99)),max:ms(s.at(-1)),over:times.filter(t=>t>budget).length}
}

async function profile({bank,alloc}){
 const {instantiate}=make(rate);
 const proc=instantiate(bankOptions(readBank(bank)));
 const out=[[new Float32Array(128),new Float32Array(128)]];
 const gc=[];new PerformanceObserver(l=>gc.push(...l.getEntries())).observe({entryTypes:['gc']});
 const time=n=>{
  const t=new Float64Array(n);
  for(let b=0;b<n;b++){
   const a=process.hrtime.bigint();proc.process([],out);t[b]=Number(process.hrtime.bigint()-a)/1e6;
   voices=Math.max(voices,proc.silk.count)
  }
  return t
 };
 let voices=0;
 const cold=time(Math.round(2*rate/128));
 await new Promise(r=>setTimeout(r,20));
 const gc0=gc.length,heap=process.memoryUsage().heapUsed;
 let sampled=null,session=null;
 if(alloc){
  const {Session}=await import('node:inspector/promises');
  session=new Session();session.connect();
  await session.post('HeapProfiler.enable');
  await session.post('HeapProfiler.startSampling',{samplingInterval:1024,includeObjectsCollectedByMinorGC:true,includeObjectsCollectedByMajorGC:true})
 }
 const warm=time(Math.ceil(loopFrames/128));
 if(alloc){
  const {profile}=await session.post('HeapProfiler.stopSampling');
  sampled=profile.samples.reduce((a,s)=>a+s.size,0)
 }
 await new Promise(r=>setTimeout(r,20));
 const loopGc=gc.slice(gc0);
 return {bank,cold:stats(cold),warm:stats(warm),voices,steals:proc.silk.steals,
  gc:loopGc.length,gcMs:ms(loopGc.reduce((a,e)=>a+e.duration,0)),
  allocMB:sampled==null?null:+(sampled/1e6).toFixed(1),heapDeltaMB:+((process.memoryUsage().heapUsed-heap)/1e6).toFixed(1)}
}
if(!isMainThread){parentPort.postMessage(await profile(workerData));process.exit(0)}

const arg=k=>{const i=process.argv.indexOf(k);return i<0?null:process.argv[i+1]};
const flag=k=>process.argv.includes(k);
const json=flag('--json'),only=arg('--bank');
const list=only?[only]:banks;

// One V4 loop per bank at 48 kHz, as float32 stereo. --save keeps a reference,
// --null reports the difference from it: maximum and RMS residual in dBFS.
if(flag('--save')||flag('--null')){
 const {instantiate,ui}=make(rate,arg('--html')??'MIDImancy.html'),db=x=>x>0?+(20*Math.log10(x)).toFixed(1):-Infinity;
 const [bank,phrase]=new Function(ui.slice(0,ui.indexOf('function send'))+';return [silkBank,silkPhrase]')();
 const jobs=list.map(name=>[name,()=>render(instantiate(bankOptions(readBank(name))),loopFrames)]);
 if(!only)for(const {id} of bank)jobs.push([id,()=>render(instantiate(phrase(id,'compare',{})),8*rate)]);
 const rows=[];
 for(const [name,run] of jobs){
  const {data,peak}=run();
  const file='load/'+name.replace(/\s+/g,'-');
  if(flag('--save')){fs.mkdirSync(root+'renders/load',{recursive:true});save(file,data);rows.push({bank:name,peak:+peak.toFixed(4)});continue}
  const ref=new Float32Array(fs.readFileSync(root+'renders/'+file+'.f32').buffer.slice(0));
  let max=0,energy=0;
  for(let i=0;i<data.length;i++){const d=data[i]-ref[i];energy+=d*d;max=Math.max(max,Math.abs(d))}
  rows.push({bank:name,maxAbs:+max.toExponential(2),maxDbfs:db(max),rmsDbfs:db(Math.sqrt(energy/data.length))})
 }
 if(json)console.log(JSON.stringify(rows));else console.table(rows);
 process.exit(0)
}

const results=[];
for(const bank of list)results.push(await new Promise((ok,fail)=>{
 const w=new Worker(new URL(import.meta.url),{workerData:{bank,alloc:flag('--alloc')}});
 w.once('message',ok);w.once('error',fail)
}));

// Forced steals. Hold a layered eight-note chord on top of a 32-voice bank for
// the whole loop, then hit a full pad stack with another layered chord. A stolen
// voice must keep sounding through its short fade in the retiring pool. Any
// voice restarted while still audible is a cut: its last output is the jump.
function steals(){
 const {instantiate,ui}=make(rate);
 const options=new Function(ui.slice(0,ui.indexOf('function send'))+';return silkOptions')();
 const watch=proc=>{
  const Voice=proc.silk.voices[0].constructor,begin=Voice.prototype.begin,log={cuts:0,jump:0};
  Voice.prototype.begin=function(...a){
   if(!this.dead){
    const lane=this.part,p=proc.p,mix=proc.mix,f=proc.silk.solo?1:mix[lane]*(lane===0?p[1]/75:lane===2?p[2]/70:lane===3?p[3]/80:1);
    log.cuts++;log.jump=Math.max(log.jump,Math.abs(this.left*f*(1-this.pan)),Math.abs(this.right*f*(1+this.pan)))
   }
   return begin.apply(this,a)
  };
  log.restore=()=>Voice.prototype.begin=begin;
  return log
 };
 const moon=instantiate(bankOptions(readBank('Moon Pool')));
 const a=watch(moon);
 render(moon,rate);
 [52,55,59,62,64,67,71,74].forEach((pitch,key)=>send(moon,{on:{pitch,id:'nacre',velocity:84,key}}));
 render(moon,loopFrames);a.restore();
 // Pads only, so any step in the output comes from the steal itself.
 const pads=instantiate(options([],100,32,{layers:{halo:true}},false));
 const b=watch(pads);
 for(let j=0;j<16;j++){send(pads,{on:{pitch:40+j,id:'halo',velocity:90,key:j}});render(pads,128)}
 const before=render(pads,rate).data;
 [70,72,74,75,77,79,81,82].forEach((pitch,j)=>send(pads,{on:{pitch,id:'halo',velocity:90,key:100+j}}));
 const after=render(pads,4096).data;b.restore();
 let step=Math.max(Math.abs(after[0]-before.at(-2)),Math.abs(after[1]-before.at(-1)));
 for(let i=2;i<after.length;i++)step=Math.max(step,Math.abs(after[i]-after[i-2]));
 return {bank:{steals:moon.silk.steals,cuts:a.cuts,worstCut:ms(a.jump)},
  pads:{steals:pads.silk.steals,cuts:b.cuts,worstCut:ms(b.jump),maxStep:+step.toFixed(4)}}
}
const steal=steals();

// Budget: 2.67 ms per block in real time. Phone-class CPUs run about four
// times slower than this machine, so every bank must hold a warmed p99 below
// a quarter of the budget here. Cold start may spend up to the full budget.
const limit={warmP99:.6,coldMax:budget};
const report={rate,budgetMs:ms(budget),limit,banks:Object.fromEntries(results.map(r=>[r.bank,{...r,bank:undefined}])),steal};
if(json)console.log(JSON.stringify(report));
else{
 console.table(results.map(r=>({bank:r.bank,p50:r.warm.p50,p99:r.warm.p99,max:r.warm.max,over:r.warm.over,
  coldMax:r.cold.max,coldOver:r.cold.over,voices:r.voices,steals:r.steals,gc:r.gc,gcMs:r.gcMs,...(r.allocMB!=null?{allocMB:r.allocMB}:{})})));
 console.log('steals',JSON.stringify(steal))
}
if(!flag('--report')){
 for(const r of results){
  assert(r.warm.p99<limit.warmP99,r.bank+' warmed p99 '+r.warm.p99+' ms');
  assert(r.voices<=32)
 }
 assert(steal.bank.steals>0&&steal.pads.steals===16);
 assert.equal(steal.bank.cuts+steal.pads.cuts,0,'A stolen voice was cut instead of faded');
 assert(steal.pads.maxStep<.05,'Steal step '+steal.pads.maxStep)
}
