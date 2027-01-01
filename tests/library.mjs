// Sample library failure cases, against a stub DOM and a stub IndexedDB.
// Every failure must leave a plain message and the stored library intact.
//   node tests/library.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url)),read=p=>fs.readFileSync(root+p,'utf8');
// Minimal IndexedDB: two stores, array keys, atomic transactions and switches
// that make the next open block or the next write run out of quota.
function fakeIdb(){
 const data={instruments:new Map(),files:new Map()},flags={quota:false,blocked:false,openError:false,closed:false,opens:0};
 const later=f=>setTimeout(f,0),K=k=>JSON.stringify(k),err=(name,message=name)=>Object.assign(Error(message),{name});
 const inRange=(k,r)=>!r||K(k).startsWith(K(r.lo).slice(0,-1));
 const db={
  createObjectStore(){},close(){flags.closed=true},
  transaction(names,mode){
   if(flags.closed)throw err('InvalidStateError','The database connection is closing.');
   const draft={instruments:new Map(data.instruments),files:new Map(data.files)},t={error:null};let failed=null;
   t.abort=()=>{failed=err('AbortError')};
   t.objectStore=n=>({
    put(v,k){if(flags.quota)failed=err('QuotaExceededError');draft[n].set(K(k??v.id),structuredClone(v))},
    delete(k){for(const key of [...draft[n].keys()])if(k?.lo?inRange(JSON.parse(key),k):key===K(k))draft[n].delete(key)},
    getAll(r){const q={};later(()=>{q.result=[...draft[n]].filter(([k])=>inRange(JSON.parse(k),r)).map(([,v])=>structuredClone(v));q.onsuccess?.()});return q}
   });
   later(()=>later(()=>{if(failed){t.error=failed;t.onabort?.()}else{if(mode==='readwrite')Object.assign(data,draft);t.oncomplete?.()}}));
   return t
  }
 };
 return {data,flags,db,IDBKeyRange:{bound:(lo,hi)=>({lo,hi})},
  indexedDB:{open(){const r={};flags.opens++;later(()=>{
   if(flags.blocked){flags.blocked=false;return r.onblocked?.()}
   if(flags.openError){r.error=err('UnknownError','Internal error opening backing store.');return r.onerror?.()}
   flags.closed=false;r.result=db;r.onsuccess?.()});return r}}}
}
function fakeDom(){
 const made=new Map();
 const el=id=>{const e={id,textContent:'',value:id==='libVelocity'?'100':'',hidden:false,disabled:false,open:false,className:'',dataset:{},children:[],attrs:{},
  replaceChildren(...c){e.children=c},append(...c){e.children.push(...c)},setAttribute(k,v){e.attrs[k]=v},focus(){},click(){},addEventListener(){},
  showModal(){e.open=true},close(){e.open=false}};return e};
 return {activeElement:null,getElementById:id=>made.get(id)||made.set(id,el(id)).get(id),createElement:el,createElementNS:(n,k)=>el(k)}
}
// Each world is a fresh library with its own storage and audio stubs.
function world({serve=null,idb=fakeIdb(),estimate=()=>({quota:1e9,usage:0}),audio=true}={}){
 const document=fakeDom(),nodes=[];
 class AC{sampleRate=48000;destination={};resume(){}
  createBuffer(c,n){return {copyToChannel(){},length:n}}
  createBufferSource(){const n={stopped:false,connect(){},start(){},stop(){n.stopped=true}};nodes.push(n);return n}}
 const g={AudioContext:audio?AC:undefined},navigator={storage:{estimate:async()=>estimate()}};
 const lib=new Function('document','indexedDB','IDBKeyRange','navigator','globalThis','window','sampleRate','fetch',
  read('src/engine/samples/sampler.js')+read('src/page/samples/flac.js')+read('src/page/samples/sfz.js')+read('src/page/samples/sf2.js')+"const partNames=Array(7).fill('Part'),parts=partNames,partLabels=[],send=()=>{},nameParts=()=>{},modeled=Array(7).fill(null),clearModeled=()=>{};let node=null;"+read('src/page/samples/sampled.js')+read('src/page/samples/library.js')+'\nsampleLibrary.sampled=sampled;return sampleLibrary')(document,idb.indexedDB,idb.IDBKeyRange,navigator,g,undefined,48000,async url=>{const b=serve?.(url);return {ok:!!b,status:b?200:404,json:async()=>JSON.parse(new TextDecoder().decode(b)),arrayBuffer:async()=>b.slice().buffer}});
 const text=id=>document.getElementById(id).textContent;
 return {lib,idb,document,nodes,alert:()=>text('libAlert'),status:()=>text('libStatus'),stored:()=>[idb.data.instruments.size,idb.data.files.size]}
}
function wav(frames=480,{bits=16,code=1,rate=48000}={}){
 const n=frames*bits/8,b=Buffer.alloc(44+n);
 b.write('RIFF',0);b.writeUInt32LE(36+n,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(code,20);b.writeUInt16LE(1,22);
 b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*bits/8,28);b.writeUInt16LE(bits/8,32);b.writeUInt16LE(bits,34);b.write('data',36);b.writeUInt32LE(n,40);
 if(bits===16)for(let i=0;i<frames;i++)b.writeInt16LE(Math.round(9000*Math.sin(i/12)),44+2*i);
 return new Uint8Array(b)
}
const file=(name,bytes,more={})=>({name,path:name,bytes:typeof bytes==='string'?new TextEncoder().encode(bytes):bytes,...more});
const good=(name='Harp')=>[file(name+' C4.wav',wav()),file(name+' G4.wav',wav())];
const plain=s=>{assert(s.length>0&&s.length<400,'message length: '+s);assert(!/undefined|\[object|TypeError|\bNaN\b/.test(s),'message is not plain: '+s)};
let cases=0;
const check=async(name,f)=>{try{await f();cases++}catch(e){console.error('FAILED: '+name);throw e}};

await check('good import, then a duplicate name gets a suffix and says so',async()=>{
 const w=world();await w.lib.open();
 const a=await w.lib.import(good());
 assert.equal(a.instruments.length,1);assert.deepEqual(w.stored(),[1,2]);assert.equal(w.alert(),'');
 assert.match(w.document.getElementById('libSpace').textContent,/free in this browser/);
 const b=await w.lib.import(good());
 assert.equal(b.instruments[0].name,a.instruments[0].name+' 2');
 assert.match(w.status(),/already installed/);plain(w.status());
 assert.deepEqual(w.lib.list().map(m=>m.name).sort(),[a.instruments[0].name,a.instruments[0].name+' 2']);
 assert.deepEqual(w.stored(),[2,4])
});
await check('malformed, truncated and unsupported WAV files',async()=>{
 const w=world();await w.lib.open();await w.lib.import(good());
 for(const [bad,want] of [
  [[file('junk C3.wav','this is not audio')],/Not a WAV file/],
  [[file('short C3.wav',wav().subarray(0,20))],/no format chunk|Not a WAV/],
  [[file('empty C3.wav',new Uint8Array(0))],/Not a WAV file/],
  [[file('adpcm C3.wav',wav(480,{code:2,bits:4}))],/not supported/],
  [[file('rf64 C3.wav',Uint8Array.from(wav(),(x,i)=>i<4?'RF64'.charCodeAt(i):x))],/RF64/],
  [[file('font.sf2','RIFF0000sfbk')],/font\.sf2: The SF2 file has no smpl chunk/]]){
  const r=await w.lib.import(bad);
  assert.equal(r.instruments.length,0);assert.match(w.alert(),want);assert.match(w.alert(),/Nothing was imported/);plain(w.alert());
  assert.equal(w.status(),'');assert.deepEqual(w.stored(),[1,2])
 }
 // A data chunk cut short still plays what is there and is reported.
 const cut=await w.lib.import([file('Cut C3.wav',wav(4800).subarray(0,2000))]);
 assert.equal(cut.instruments.length,1);assert(cut.instruments[0].warnings.some(x=>/truncated/.test(x)))
});
await check('malformed SFZ and an SFZ whose WAVs are missing',async()=>{
 const w=world();await w.lib.open();await w.lib.import(good());
 let r=await w.lib.import([file('lost.sfz','<region> sample=gone.wav key=60')]);
 assert.equal(r.instruments.length,0);assert.match(w.alert(),/gone\.wav was not in the selection/);plain(w.alert());
 r=await w.lib.import([file('noise.sfz',new Uint8Array(300).map((_,i)=>i*37&255))]);
 assert.equal(r.instruments.length,0);plain(w.alert());
 r=await w.lib.import([file('bad.sfz','<region> sample=bad.wav key=60'),file('bad.wav','RIFFxxxxWAVE')]);
 assert.equal(r.instruments.length,0);assert.match(w.alert(),/no zone could be decoded/);plain(w.alert());
 // One present and one missing sample: the instrument imports and the report names the gap.
 r=await w.lib.import([file('half.sfz','<region> sample=a.wav key=60\n<region> sample=b.wav key=62'),file('a.wav',wav())]);
 assert.equal(r.instruments.length,1);assert(r.instruments[0].warnings.some(x=>/b\.wav was not in the selection/.test(x)));
 assert.deepEqual(w.stored(),[2,4])
});
await check('size caps: per file before reading, and per instrument',async()=>{
 const w=world();await w.lib.open();await w.lib.import(good());
 const {fileBytes,instrumentBytes}=w.lib.read().limits;
 assert.equal(fileBytes,64e6);assert.equal(instrumentBytes,256e6);
 let readIt=false;
 let r=await w.lib.import([{name:'huge C2.wav',size:fileBytes+1,arrayBuffer:async()=>{readIt=true;return new ArrayBuffer(0)}}]);
 assert.equal(readIt,false);assert.equal(r.instruments.length,0);assert.match(w.alert(),/huge C2\.wav is 64\.0 MB\. The limit is 64\.0 MB per file/);plain(w.alert());
 // Five files just under the file cap add up past the instrument cap. Sizes are declared, the bytes are small.
 r=await w.lib.import(['C1','C2','C3','C4','C5'].map(n=>file(`Big ${n}.wav`,wav(),{size:6e7})));
 assert.equal(r.instruments.length,0);assert.match(w.alert(),/limit is 256 MB per instrument/);plain(w.alert());
 await w.lib.import([{name:'gone C2.wav',size:10,arrayBuffer:async()=>{throw Error('The file could not be read.')}}]);
 assert.match(w.alert(),/gone C2\.wav could not be read/);
 assert.deepEqual(w.stored(),[1,2])
});
await check('storage estimate refuses an import that does not fit',async()=>{
 let free=1e9;const w=world({estimate:()=>({quota:1e9,usage:1e9-free})});
 await w.lib.open();await w.lib.import(good());
 free=100;
 const r=await w.lib.import(good('Flute'));
 assert.equal(r.instruments.length,0);assert.match(w.alert(),/needs .* but this browser has 100 B free/);plain(w.alert());
 assert.deepEqual(w.stored(),[1,2]);assert.equal(w.lib.list().length,1);
 // A browser without an estimate still imports.
 const n=world({estimate:()=>{throw Error('no estimate')}});await n.lib.open();
 assert.equal((await n.lib.import(good())).instruments.length,1);assert.equal(n.lib.read().freeBytes,null)
});
await check('quota error while writing rolls the instrument back',async()=>{
 const w=world();await w.lib.open();await w.lib.import(good());
 w.idb.flags.quota=true;
 const r=await w.lib.import(good('Flute'));
 assert.equal(r.instruments.length,0);assert.match(w.alert(),/was not stored\. This browser has no room left/);plain(w.alert());
 assert.deepEqual(w.stored(),[1,2]);assert.equal(w.lib.list().length,1);assert.equal(w.lib.read().busy,false);
 // Saving the source and license under quota reports instead of throwing away the row.
 await assert.rejects(w.lib.setRights(w.lib.list()[0].id,{source:'me',license:'CC0'}));
 w.idb.flags.quota=false;
 assert.equal((await w.lib.import(good('Flute'))).instruments.length,1);assert.deepEqual(w.stored(),[2,4])
});
await check('blocked or failing open falls back to memory with a message',async()=>{
 for(const flag of ['blocked','openError']){
  const idb=fakeIdb();idb.flags[flag]=true;
  const w=world({idb});await w.lib.open();
  assert.equal(w.lib.read().storage,'memory');assert.match(w.alert(),/Storage is unavailable here/);plain(w.alert());
  assert.equal((await w.lib.import(good())).instruments.length,1);assert.deepEqual(w.stored(),[0,0])
 }
});
await check('versionchange closes the connection and the next call reopens',async()=>{
 const w=world();await w.lib.open();await w.lib.import(good());
 const opens=w.idb.flags.opens;
 w.idb.db.onversionchange();
 assert.equal(w.idb.flags.closed,true);
 assert.equal((await w.lib.import(good('Flute'))).instruments.length,1);
 assert.equal(w.idb.flags.opens,opens+1);assert.deepEqual(w.stored(),[2,4]);
 // A connection the browser closed without telling us is retried once.
 w.idb.flags.closed=true;
 assert.equal((await w.lib.import(good('Oboe'))).instruments.length,1);assert.deepEqual(w.stored(),[3,6])
});
await check('a second import while one runs is refused and the first finishes',async()=>{
 const w=world();await w.lib.open();
 const first=w.lib.import(good()),second=await w.lib.import(good('Flute'));
 assert.deepEqual(second.errors,['An import is already running.']);assert.match(w.alert(),/already running/);
 assert.match(w.status(),/Reading 2 files/);
 await assert.rejects(w.lib.uninstall('nope'),/No such instrument/);
 assert.equal((await first).instruments.length,1);assert.deepEqual(w.stored(),[1,2]);assert.equal(w.lib.list().length,1)
});
await check('uninstall while auditioning stops the note and frees the instrument',async()=>{
 const w=world();await w.lib.open();
 const [a]=(await w.lib.import(good(),{source:'test',license:'generated'})).instruments;
 const [b]=(await w.lib.import(good('Flute'),{source:'test',license:'generated'})).instruments;
 const note=await w.lib.audition(a.id,60,100);
 assert.equal(note.played,true);assert(note.peak>0);assert.equal(w.lib.read().playing,1);
 await w.lib.uninstall(a.id);
 assert.equal(w.nodes[0].stopped,true);assert.equal(w.lib.read().playing,0);assert.equal(w.lib.read().lastZone,null);
 assert.deepEqual(w.lib.list().map(m=>m.id),[b.id]);assert.deepEqual(w.stored(),[1,2]);
 await assert.rejects(w.lib.audition(a.id,60,100),/No such instrument/);
 // Uninstall racing a decode: the note is either refused or stopped, never left playing.
 const [c]=(await w.lib.import(good('Oboe'),{source:'test',license:'generated'})).instruments;
 const late=w.lib.audition(b.id,60,100).then(()=>'played',e=>e.message);await w.lib.uninstall(b.id);
 const how=await late;
 assert(how==='played'||/was uninstalled/.test(how),how);
 assert.equal(w.lib.read().playing,0);assert(w.nodes.every(n=>n.stopped));
 await assert.rejects(w.lib.audition(b.id,60,100),/No such instrument/);
 // A failed uninstall keeps the instrument.
 w.idb.db.transaction=()=>{throw Object.assign(Error('x'),{name:'UnknownError'})};
 await assert.rejects(w.lib.uninstall(c.id),/was not uninstalled/);assert.equal(w.lib.list().length,1)
});
await check('only SFZ, WAV, FLAC and SF2 files are read; the rest are skipped by name',async()=>{
 const w=world();await w.lib.open();const reads=[];
 const lazy=(name,size,bytes=new Uint8Array(8))=>({name,size,arrayBuffer:async()=>{reads.push(name);return bytes.slice().buffer}});
 let r=await w.lib.import([lazy('movie.mkv',4e9),lazy('notes.pdf',5e7),lazy('LICENSE.txt',900),lazy('Harp C4.wav',wav().length,wav()),lazy('Harp G4.WAVE',wav().length,wav())]);
 assert.deepEqual(reads,['Harp C4.wav','Harp G4.WAVE'],'files that cannot be imported are never read');
 assert.equal(r.instruments.length,1);assert.deepEqual(r.errors,[],'a large unusable file is skipped, not refused');
 assert(r.notes.some(n=>/Skipped 2 files that are not SFZ, WAV, FLAC or SF2/.test(n)),r.notes.join(' '));
 assert(r.notes.some(n=>/Found LICENSE\.txt/.test(n)));
 // An SFZ that names an Ogg sample: the Ogg is not read and its region is skipped by name.
 reads.length=0;
 r=await w.lib.import([lazy('kit.sfz',60,new TextEncoder().encode('<region> sample=kick.ogg key=36\n<region> sample=snare.wav key=38')),lazy('kick.ogg',3e8),lazy('snare.wav',wav().length,wav())]);
 assert.deepEqual(reads,['kit.sfz','snare.wav']);assert.equal(r.instruments.length,1);
 assert(r.instruments[0].warnings.some(x=>/Line 1: kick\.ogg is not a WAV or FLAC file, so this region was skipped/.test(x)),r.instruments[0].warnings.join(' '));
 assert.deepEqual(r.instruments[0].files.map(f=>f.name).sort(),['kit.sfz','snare.wav']);
 r=await w.lib.import([lazy('kit.sfz',40,new TextEncoder().encode('<region> sample=kick.ogg key=36')),lazy('kick.ogg',3e8)]);
 assert.equal(r.instruments.length,0);assert.match(r.errors[0],/kick\.ogg is not a WAV or FLAC file/);plain(w.alert())
});
await check('a sample pack installs, plays on a part, and refuses damaged files',async()=>{
 const sfz=new TextEncoder().encode('<region> sample=a.wav key=60'),a=wav(),sha=async b=>Buffer.from(await crypto.subtle.digest('SHA-256',b)).toString('hex');
 const pack={id:'tiny',folder:'tiny',name:'Tiny',kind:'melodic',about:'',author:'Somebody',license:'CC0 1.0',source:'https://example.org',revision:'1',bytes:sfz.length+a.length,
  files:[{name:'tiny.sfz',size:sfz.length,sha256:await sha(sfz)},{name:'a.wav',size:a.length,sha256:await sha(a)}]};
 let broken=true;
 const w=world({serve:url=>url.endsWith('index.json')?new TextEncoder().encode(JSON.stringify({packs:[pack]})):url.endsWith('tiny.sfz')?sfz:url.endsWith('tiny/a.wav')?broken?wav(481).slice(0,a.length):a:null});
 await w.lib.open();await w.lib.packs();
 await assert.rejects(w.lib.installPack('tiny'),/a\.wav arrived damaged/);assert.deepEqual(w.stored(),[0,0]);
 broken=false;const m=await w.lib.installPack('tiny');assert.equal(m.id,'pack-tiny');assert.equal(m.name,'Tiny');assert(w.lib.list()[0].ready,'rights come with the pack');
 await w.lib.select('pack-tiny');await w.lib.use(3);assert.equal(w.lib.sampled[3].id,'pack-tiny');
 await w.lib.use(3);assert.equal(w.lib.sampled[3],null);await w.lib.use(1);
 await w.lib.uninstall('pack-tiny');assert.equal(w.lib.sampled[1],null,'an uninstalled pack leaves its parts');
 await w.lib.installPack('tiny');assert.equal(w.lib.list().length,1,'it can be installed again')
});
await check('an uninstall racing a load or a list never leaves its PCM loaded',async()=>{
 // The list refresh, the uninstall and the load interleave at every tick offset. A refresh
 // that read the list before the uninstall used to put a fresh copy back, and a load then kept its PCM.
 const ticks=async k=>{for(let j=0;j<k;j++)await new Promise(r=>setTimeout(r,0))};
 let runs=0;
 for(const last of ['select','audition','message'])for(let k1=0;k1<4;k1++)for(let k2=0;k2<4;k2++){
  const w=world();await w.lib.open();
  const [a]=(await w.lib.import(good(),{source:'test',license:'generated'})).instruments;
  const [b]=(await w.lib.import(good('Flute'),{source:'test',license:'generated'})).instruments;
  await w.lib.select(a.id);
  const ps=[w.lib.open()];await ticks(k1);ps.push(w.lib.uninstall(b.id));await ticks(k2);
  ps.push(w.lib[last](b.id).then(()=>'kept',e=>e.message));
  const [,,how]=await Promise.all(ps);await ticks(4);runs++;
  assert.deepEqual(w.lib.list().map(m=>m.id),[a.id],`${last} ${k1} ${k2}`);
  assert.notEqual(w.lib.read().loaded,b.id,`${last} ${k1} ${k2}: the uninstalled instrument stays in memory`);
  assert(how==='kept'||/was uninstalled|No such instrument/.test(how),how)
 }
 // A refresh while a load is in flight is not an uninstall: the load still lands.
 // An identity check used to report “Flute was uninstalled.” here.
 for(let k=0;k<5;k++){
  const w=world();await w.lib.open();
  const [a]=(await w.lib.import(good(),{source:'test',license:'generated'})).instruments;
  const [b]=(await w.lib.import(good('Flute'),{source:'test',license:'generated'})).instruments;
  await w.lib.select(a.id);
  const listing=w.lib.open();await ticks(k);await Promise.all([listing,w.lib.select(b.id)]);
  assert.equal(w.alert(),'',`refresh then load after ${k} ticks`);assert.equal(w.lib.read().loaded,b.id)
 }
 assert.equal(runs,48)
});
console.log(`library: ${cases} failure scenarios passed`);
