// In-memory loudness checks. No media files are written.
import {make,render} from './engine.mjs';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const {instantiate,opts,ui,rate}=make();
const [bank,phrase]=new Function(ui.slice(0,ui.indexOf('function send'))+';return [silkBank,silkPhrase]')();
const measure=(pcm)=>{
 const r=spawnSync('ffmpeg',['-hide_banner','-nostats','-f','f32le','-ar','48000','-ac','2','-i','pipe:0','-af','ebur128=peak=true:framelog=verbose','-f','null','-'],{input:Buffer.from(pcm.buffer)});
 assert.equal(r.status,0);
 const stats=r.stderr.toString().split('Summary:').at(-1);
 return +stats.match(/I:\s+([-0-9.]+) LUFS/)[1]
};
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
