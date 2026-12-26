// Checks the sample packs and writes Samples/Packs/index.json, the list the app reads.
//   node tools/packs.mjs          write the list
//   node tools/packs.mjs --check  fail if a pack is wrong or the list is out of date
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../Samples/Packs/',import.meta.url)),src=p=>fs.readFileSync(new URL('../src/page/'+p,import.meta.url),'utf8');
const {parseSfz,decodeFlac}=new Function(src('flac.js')+src('sfz.js')+';return {parseSfz,decodeFlac}')();
const sha=b=>createHash('sha256').update(b).digest('hex'),packs=[],faults=[];
for(const folder of fs.readdirSync(root).sort()){
 if(!fs.existsSync(root+folder+'/pack.json'))continue;
 const dir=root+folder+'/',meta=JSON.parse(fs.readFileSync(dir+'pack.json','utf8')),listed=new Map(meta.files.map(f=>[f.name,f])),heard=new Set();
 const fault=x=>faults.push(folder+': '+x);
 for(const k of ['id','name','family','kind','about','author','license','source','revision','changes'])if(typeof meta[k]!=='string'||!meta[k].trim())fault('pack.json has no '+k);
 if(meta.id!==folder)fault('the id and the folder differ');
 if(!/^CC0|^Public domain|^CC BY \d/i.test(meta.license))fault('the license '+meta.license+' has not been cleared for redistribution');
 for(const f of fs.readdirSync(dir))if(f.endsWith('.flac')&&!listed.has(f))fault(f+' is not in pack.json');
 for(const [name,f] of listed){
  if(!fs.existsSync(dir+name)){fault(name+' is missing');continue}
  const bytes=fs.readFileSync(dir+name);if(sha(bytes)!==f.sha256)fault(name+' does not match its checksum');
  const w=decodeFlac(bytes);if(w.bits!==16)fault(name+' is '+w.bits+'-bit');f.frames=w.frames;f.size=bytes.length;f.ram=w.data.reduce((n,d)=>n+d.byteLength,0)
 }
 // One entry per mapping. A second mapping shares the recordings.
 for(const file of fs.readdirSync(dir).filter(f=>f.endsWith('.sfz')).sort((a,b)=>a.length-b.length)){
  const id=file.slice(0,-4),bytes=fs.readFileSync(dir+file),{regions,unsupported,warnings}=parseSfz(bytes.toString()),used=new Set();
  if(Object.keys(unsupported).length)fault(file+' uses '+Object.keys(unsupported).join(', '));
  for(const w of warnings)fault(file+' '+w);
  for(const r of regions){
   const f=listed.get(r.sample);if(!f){fault(file+' line '+r.line+': '+r.sample+' is not in pack.json');continue}
   used.add(r.sample);heard.add(r.sample);
   if(r.loopEnd!=null&&r.loopEnd>=f.frames||r.end>=f.frames)fault(file+' line '+r.line+': points past the end of '+r.sample)
  }
  const extra=meta.mappings?.[id]??{},files=[{name:file,size:bytes.length,sha256:sha(bytes)},...[...used].sort().map(n=>({name:n,size:listed.get(n).size,sha256:listed.get(n).sha256}))];
  packs.push({id,folder,name:extra.name??meta.name,family:meta.family,kind:meta.kind,about:extra.about??meta.about,author:meta.author,license:meta.license,source:meta.source,revision:meta.revision,
   zones:regions.length,bytes:files.reduce((n,f)=>n+f.size,0),ram:[...used].reduce((n,f)=>n+listed.get(f).ram,0),...(extra.keys??meta.keys)&&{keys:extra.keys??meta.keys},files})
 }
 for(const name of listed.keys())if(!heard.has(name))fault(name+' is never played')
}
const text=JSON.stringify({format:'midimancy-packs',version:1,packs},null,1)+'\n',index=root+'index.json';
if(process.argv.includes('--check')){if(!fs.existsSync(index)||fs.readFileSync(index,'utf8')!==text)faults.push('index.json is out of date. Run node tools/packs.mjs')}
else if(!faults.length)fs.writeFileSync(index,text);
for(const f of faults)console.log(f);
for(const p of packs)console.log(p.id.padEnd(16),String(p.zones).padStart(4),'zones',(p.bytes/1e6).toFixed(1).padStart(6),'MB',(p.ram/1e6).toFixed(1).padStart(6),'MB in memory ',p.license);
if(faults.length)process.exit(1);
