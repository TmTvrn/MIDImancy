// In-memory loudness checks. No media files are written.
import {make,render} from './engine.mjs';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const {instantiate,opts,ui,rate}=make();
const [bank,phrase]=new Function(ui.slice(0,ui.indexOf('function send'))+';return [silkBank,silkPhrase]')();
const measure=(pcm)=>{
 const r=spawnSync('ffmpeg',['-hide_banner','-nostats','-f','f32le','-ar','48000','-ac','2','-i','pipe:0','-af','ebur128=peak=true:framelog=verbose','-f','null','-'],{input:Buffer.from(pcm.buffer)});
 assert.equal(r.status,0);
 const stats=r.stderr.toString().split('Summary:').at(-1);
 return +stats.match(/I:\s+([-0-9.]+) LUFS/)[1]
};
// --mono: each factory bank and each of its lanes soloed must lose less than
// 3 LU when folded to dual mono (round 1: 0.2-0.3 LU per bank, 1.7 LU at most).
if(process.argv.includes('--mono')){
 const fold=d=>{const m=new Float32Array(d.length);for(let i=0;i<d.length;i+=2)m[i]=m[i+1]=.5*(d[i]+d[i+1]);return m};
 const n=Math.round(rate*60*32/105);
 for(const f of fs.readdirSync('Banks').filter(f=>f.endsWith('.json')).sort()){
  const b=JSON.parse(fs.readFileSync('Banks/'+f,'utf8'));
  const base={silk:{routes:b.routes,settings:b.settings,layers:b.layers,effect:b.effect},tone:b.lead},row={bank:f.slice(0,-5)};
  for(let lane=-1;lane<6;lane++){
   const id=lane<0?'mix':lane?b.routes[lane]:b.lead;if(!id)continue;
   const {data}=render(instantiate(lane<0?base:{...base,mix:Array.from({length:7},(_,i)=>+(i===lane))}),n);
   const loss=+(measure(data)-measure(fold(data))).toFixed(2);
   assert(loss<3,f+' '+id+' loses '+loss+' LU in mono');row[id]=loss
  }
  console.log(JSON.stringify(row))
 }
 process.exit(0)
}
const modes=process.argv.includes('--compare')?['compare']:['compare','solo','lane','layer'];
for(const p of bank){
 const routes=Array(6).fill(null);routes[p.home]=p.id;
 const checks=[];
 for(const mode of modes){
  const o=mode==='lane'?{mix:Array.from({length:7},(_,i)=>+(i===p.home)),silk:{routes}}:phrase(p.id,mode==='layer'?'solo':mode,{layers:{[p.id]:mode==='layer'}});
  const proc=instantiate(o),n=Math.round(rate*(mode==='lane'?32*60/105:o.duration*60/o.bpm));
  const {data,peak,dc,width,rms,ms}=render(proc,n);
  assert(data.every(Number.isFinite)&&rms>.0001);
  const loudness=measure(data);
  if(mode==='compare')assert(Math.abs(loudness+20)<=.3,p.id+' measured '+loudness+' LUFS');
  checks.push([loudness,+peak.toFixed(3),+width.toFixed(2),ms]);
 }
 console.log(JSON.stringify({id:p.id,checks}))
}
