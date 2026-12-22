// Match every Silk instrument to -20 LUFS on the shared comparison phrase by
// setting its level in src/bank.js. All other trims were calibrated against
// that reference, so they keep their meaning after a patch is rewritten.
//   node tests/levels.mjs                    report the correction for each
//   node tests/levels.mjs --write            apply it, then run python3 build.py
//   node tests/levels.mjs --write --id halo  only these, comma separated
import {make,render} from './engine.mjs';
import {Worker,isMainThread,parentPort} from 'node:worker_threads';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import os from 'node:os';
import fs from 'node:fs';
const rate=48000,bankFile=fileURLToPath(new URL('../src/bank.js',import.meta.url));
if(!isMainThread)parentPort.on('message',id=>{
 if(!id)process.exit(0);
 const {instantiate,ui}=make(rate),phrase=new Function(ui.slice(0,ui.indexOf('function send'))+';return silkPhrase')();
 const {data,peak}=render(instantiate(phrase(id,'compare',{})),10*rate);
 const r=spawnSync('ffmpeg',['-hide_banner','-nostats','-f','f32le','-ar',''+rate,'-ac','2','-i','pipe:0','-af','ebur128','-f','null','-'],{input:Buffer.from(data.buffer)});
 parentPort.postMessage({id,peak,lufs:+r.stderr.toString().split('Summary:').at(-1).match(/I:\s+([-0-9.]+) LUFS/)[1]})
});
else{
 const i=process.argv.indexOf('--id'),only=i<0?null:process.argv[i+1].split(','),write=process.argv.includes('--write');
 const {ui}=make(rate),bank=new Function(ui.slice(0,ui.indexOf('function send'))+';return silkBank')();
 const jobs=bank.map(p=>p.id).filter(id=>!only||only.includes(id)),out=[];
 await Promise.all(Array.from({length:Math.min(jobs.length,os.availableParallelism())},()=>new Promise((ok,fail)=>{
  const w=new Worker(new URL(import.meta.url));w.on('error',fail);
  const next=()=>{const id=jobs.shift();w.postMessage(id??null);if(!id)ok()};
  w.on('message',r=>{out.push(r);next()});next()
 })));
 let text=fs.readFileSync(bankFile,'utf8');
 for(const {id,lufs,peak} of out.sort((a,b)=>a.id<b.id?-1:1)){
  const was=bank.find(p=>p.id===id).level,level=+(was*10**((-20-lufs)/20)).toPrecision(3);
  console.log(id.padEnd(10),(lufs.toFixed(1)+' LUFS').padStart(11),'peak',peak.toFixed(2),'level',was,'→',level);
  if(write)text=text.replace(new RegExp(`(\\{id:'${id}',.*?level:)[\\d.]+`),(_,a)=>a+level)
 }
 if(write)fs.writeFileSync(bankFile,text)
}
