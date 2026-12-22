// Match every Silk instrument to -20 LUFS on the shared comparison phrase by
// setting its level in src/bank.js. All other trims were calibrated against
// that reference, so they keep their meaning after a patch is rewritten.
//   node tests/levels.mjs                    report the correction for each
//   node tests/levels.mjs --write            apply it, then run python3 build.py
//   node tests/levels.mjs --write --id halo  only these, comma separated
//   node tests/levels.mjs --mix OLD.html     compare each instrument in its lane of
//                                            the V4 mix, in the lead socket and with
//                                            its layer against an earlier build, and
//                                            with --write correct the rack's trims
import {make,render} from './engine.mjs';
import {Worker,isMainThread,parentPort} from 'node:worker_threads';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import os from 'node:os';
import fs from 'node:fs';
const rate=48000,bankFile=fileURLToPath(new URL('../src/bank.js',import.meta.url));
const loud=data=>{
 const r=spawnSync('ffmpeg',['-hide_banner','-nostats','-f','f32le','-ar',''+rate,'-ac','2','-i','pipe:0','-af','ebur128','-f','null','-'],{input:Buffer.from(data.buffer),maxBuffer:1<<26});
 return +r.stderr.toString().split('Summary:').at(-1).match(/I:\s+([-0-9.]+) LUFS/)[1]
};
const builds={};
function build(html){
 if(builds[html])return builds[html];
 const {instantiate,ui}=make(rate,html),[bank,phrase]=new Function(ui.slice(0,ui.indexOf('function send'))+';return [silkBank,silkPhrase]')();
 return builds[html]={instantiate,bank,phrase}
}
// Half a V4 loop with only one lane open, and the solo phrase with its layer.
function inMix(id,html){
 const {instantiate,bank,phrase}=build(html),home=bank.find(b=>b.id===id).home,n=Math.round(rate*16*60/105),mix=k=>Array.from({length:7},(_,i)=>+(i===k));
 const routes=Array(6).fill(null);routes[home]=id;
 const lane=loud(render(instantiate({mix:mix(home),silk:{routes,layers:{},settings:{}},...(home?{}:{tone:id})}),n).data);
 const lead=loud(render(instantiate({mix:mix(0),silk:{routes:Array(6).fill(null),layers:{},settings:{}},tone:id}),n).data);
 const part=on=>{const o=phrase(id,'compare',{layers:{[id]:on}});return loud(render(instantiate(o),8*rate).data)};
 return {lane,lead,layer:part(true)-part(false)}
}
if(!isMainThread)parentPort.on('message',job=>{
 if(!job)process.exit(0);
 if(job.old){parentPort.postMessage({id:job.id,was:inMix(job.id,job.old),now:inMix(job.id,'MIDImancy.html')});return}
 const {instantiate,phrase}=build('MIDImancy.html'),{data,peak}=render(instantiate(phrase(job.id,'compare',{})),10*rate);
 parentPort.postMessage({id:job.id,peak,lufs:loud(data)})
});
else{
 const at=process.argv.indexOf('--mix'),old=at<0?null:process.argv[at+1];
 const i=process.argv.indexOf('--id'),only=i<0?null:process.argv[i+1].split(','),write=process.argv.includes('--write');
 const {ui}=make(rate),bank=new Function(ui.slice(0,ui.indexOf('function send'))+';return silkBank')();
 const jobs=bank.map(p=>p.id).filter(id=>!only||only.includes(id)),out=[];
 await Promise.all(Array.from({length:Math.min(jobs.length,os.availableParallelism())},()=>new Promise((ok,fail)=>{
  const w=new Worker(new URL(import.meta.url));w.on('error',fail);
  const next=()=>{const id=jobs.shift();w.postMessage(id?{id,old}:null);if(!id)ok()};
  w.on('message',r=>{out.push(r);next()});next()
 })));
 let text=fs.readFileSync(bankFile,'utf8');
 if(old){
  const file=bankFile.replace('bank.js','rack.js');let rack=fs.readFileSync(file,'utf8');
  const scale=(src,table,id,db)=>src.replace(new RegExp(`(const ${table}=\\{[^}]*\\b${id}:)([\\d.]+)`),(_,a,x)=>a+ +(x*10**(db/20)).toPrecision(3));
  for(const {id,was,now} of out.sort((a,b)=>a.id<b.id?-1:1)){
   const home=bank.find(b=>b.id===id).home,own=/leadTrim=\{[^}]*\}/.exec(rack)[0].includes(id+':'),lane=was.lane-now.lane,lead=was.lead-now.lead,layer=was.layer-now.layer;
   console.log(id.padEnd(10),'lane',was.lane.toFixed(1),'→',now.lane.toFixed(1),' lead',was.lead.toFixed(1),'→',now.lead.toFixed(1),' layer adds',was.layer.toFixed(1),'→',now.layer.toFixed(1));
   if(!write)continue;
   // Instruments without a lead trim of their own share one number for both jobs.
   rack=scale(rack,'laneTrim',id,home===0?lead:lane);if(own)rack=scale(rack,'leadTrim',id,lead);
   text=text.replace(new RegExp(`(\\b${id}:\\['\\w+',-?\\d+,[\\d.]+,)([\\d.]+)`),(_,a,x)=>a+ +(x*10**(layer/20)).toPrecision(3))
  }
  if(write){fs.writeFileSync(file,rack);fs.writeFileSync(bankFile,text)}
  process.exit(0)
 }
 for(const {id,lufs,peak} of out.sort((a,b)=>a.id<b.id?-1:1)){
  const was=bank.find(p=>p.id===id).level,level=+(was*10**((-20-lufs)/20)).toPrecision(3);
  console.log(id.padEnd(10),(lufs.toFixed(1)+' LUFS').padStart(11),'peak',peak.toFixed(2),'level',was,'→',level);
  if(write)text=text.replace(new RegExp(`(\\{id:'${id}',.*?level:)[\\d.]+`),(_,a)=>a+level)
 }
 if(write)fs.writeFileSync(bankFile,text)
}
