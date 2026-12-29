// Sample library. Imported instruments stay in this browser's IndexedDB
// (database midimancy-samples). Nothing is uploaded and the page itself holds no
// samples: packs are fetched from Samples/Packs/ when they are installed. Each instrument needs a source and license before it plays, and
// only the selected instrument is decoded into memory.
function openLibrary(){sampleLibrary.open()}
const sampleLibrary=(()=>{
 const byId=id=>document.getElementById(id),dialog=byId('library');
 const bytesText=n=>n==null?'—':n<1000?n+' B':n<1e6?(n/1e3).toFixed(1)+' kB':n<1e9?(n/1e6).toFixed(n<1e8?1:0)+' MB':(n/1e9).toFixed(2)+' GB';
 const noteName=n=>['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][(n%12+12)%12]+(Math.floor(n/12)-1);
 const ready=m=>!!(m&&m.source.trim()&&m.license.trim());
 // Failures go to the role=alert line and progress to the role=status line.
 const warn=text=>{const a=byId('libAlert');if(a){a.textContent=text;a.hidden=!text}};
 const say=(text,bad=false)=>{byId('libStatus').textContent=bad?'':text;warn(bad?text:'')};
 // Caps: one file and one instrument. They keep an import inside a tab's
 // memory, since every file is read whole and the selected instrument is decoded.
 const FILE_CAP=64e6,INSTRUMENT_CAP=256e6;
 // Storage errors in words a player can act on.
 const why=e=>e?.name==='QuotaExceededError'?'This browser has no room left for samples. Uninstall an instrument or free disk space.':
  e?.name==='VersionError'?'The sample library was made by a newer MIDImancy. Reload this page.':
  e?.name==='InvalidStateError'||e?.name==='AbortError'?'Storage was interrupted. Try again.':e?.message||'Storage failed.';
 let store=null,items=[],selected=null,loaded=null,octave=60,context=null,cache=null,lastZone=null,lastErrors=[],busy=false,space=null;
 const playing=new Set();
 // Ids uninstalled in this page. Ids are never reused, so a load or a list that
 // was in flight during an uninstall can be told apart from a live instrument.
 const gone=new Set();
 // Bytes this origin may still store, or null when the browser does not say.
 async function room(){
  space=null;
  if(store?.persistent)try{const e=await navigator.storage.estimate();if(e.quota>=0&&e.usage>=0)space=Math.max(0,e.quota-e.usage)}catch{}
  return space
 }
 function memoryStore(){
  const meta=new Map(),files=new Map(),copy=m=>JSON.parse(JSON.stringify(m));
  return {persistent:false,
   list:async()=>[...meta.values()].map(copy),
   put:async(m,fs)=>{meta.set(m.id,copy(m));if(fs)files.set(m.id,fs)},
   files:async id=>files.get(id)||[],
   remove:async id=>{meta.delete(id);files.delete(id)}}
 }
 function idbStore(){
  let opening=null;
  const open=()=>opening??=new Promise((ok,fail)=>{
   const r=indexedDB.open('midimancy-samples',1);
   r.onupgradeneeded=()=>{const db=r.result;db.createObjectStore('instruments',{keyPath:'id'});db.createObjectStore('files')};
   // Another tab upgrading or deleting the database must not hang on this one: let go and reopen on the next call.
   r.onsuccess=()=>{const db=r.result;db.onversionchange=db.onclose=()=>{try{db.close()}catch{}opening=null};ok(db)};
   r.onerror=()=>{opening=null;fail(r.error)};
   r.onblocked=()=>{opening=null;fail(Error('Close other MIDImancy tabs to open the sample library.'))}
  });
  const run=async(names,mode,work,again=true)=>{
   const db=await open();let t;
   // A connection closed under us throws here. Reopen once.
   try{t=db.transaction(names,mode)}catch(e){opening=null;if(again)return run(names,mode,work,false);throw e}
   return new Promise((ok,fail)=>{
    let out;
    t.oncomplete=()=>ok(out);t.onerror=t.onabort=()=>fail(t.error||Error('Storage failed.'));
    try{const req=work(t);if(req)req.onsuccess=()=>{out=req.result}}catch(e){try{t.abort()}catch{}fail(e)}
   })
  };
  // Files are keyed [instrument id, path], so one range covers an instrument.
  const range=id=>IDBKeyRange.bound([id],[id,[]]);
  return {persistent:true,
   list:()=>run(['instruments'],'readonly',t=>t.objectStore('instruments').getAll()),
   put:(m,fs)=>run(['instruments','files'],'readwrite',t=>{
    t.objectStore('instruments').put(m);
    if(fs)for(const f of fs)t.objectStore('files').put(f,[m.id,f.path])
   }),
   files:id=>run(['files'],'readonly',t=>t.objectStore('files').getAll(range(id))),
   remove:id=>run(['instruments','files'],'readwrite',t=>{t.objectStore('instruments').delete(id);t.objectStore('files').delete(range(id))})}
 }
 async function connect(){
  if(store)return store;
  if(typeof indexedDB!=='undefined'){
   try{const s=idbStore();items=await s.list();return store=s}
   catch(e){say('Storage is unavailable here, so instruments last until the page closes. '+why(e),true)}
  }
  return store=memoryStore()
 }
 async function refresh(){
  await connect();
  items=(await store.list()).filter(m=>!gone.has(m.id)).sort((a,b)=>a.name.localeCompare(b.name));
  if(!items.some(m=>m.id===selected))selected=items[0]?.id??null;
  await room();draw()
 }
 const current=()=>items.find(m=>m.id===selected)||null;
 // Bytes in IndexedDB: the original files plus this manifest.
 function measure(meta,files){
  const data=files.reduce((n,f)=>n+f.bytes.byteLength,0),size=()=>new TextEncoder().encode(JSON.stringify(meta)).length;
  for(let i=0;i<3;i++)meta.installedBytes=data+size();
  return meta
 }
 async function digest(bytes){
  try{return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('')}
  catch{return null}
 }
 // Unique buffers only: zones that share a recording share its memory.
 function ramOf(zones){
  const seen=new Set();let n=0;
  for(const z of zones)for(const d of z.data)if(!seen.has(d.buffer)){seen.add(d.buffer);n+=d.buffer.byteLength}
  return n
 }
 async function decodeAll(regions,files){
  // SoundFont regions carry their preset and zone; sf2Decode finds the audio again.
  if(regions[0]?.sf2)return sf2Decode(regions,files);
  const decoded=new Map(),warnings=[];
  const used=new Set(regions.map(r=>r.file)),wanted=files.filter(f=>used.has(f.path)),sounds=await decodeSounds(wanted.map(f=>f.bytes));
  wanted.forEach((f,i)=>{
   const w=sounds[i];if(!w.error)decoded.set(f.path,w);
   for(const x of w.error?[w.error]:w.warnings)warnings.push((f.name||f.path)+': '+x)
  });
  const built=sampleZones(regions,decoded);
  return {zones:built.zones,warnings:[...warnings,...built.warnings],decoded}
 }
 async function importFiles(input,extra={}){
  const list=[...(input||[])],added=[];
  // The running import keeps its progress line. Only the alert changes.
  if(busy){warn('An import is already running. Wait for it to finish, then import again.');return {instruments:[],errors:['An import is already running.'],notes:[]}}
  if(!list.length)return {instruments:[],errors:['No files were chosen.'],notes:[]};
  busy=true;draw();say(`Reading ${list.length} file${list.length>1?'s':''}…`);
  // The presets of one SoundFont share its bytes: hash them once. A pack's files were hashed as they arrived.
  const sums=new Map(),sum=bytes=>sums.get(bytes)||sums.set(bytes,digest(bytes)).get(bytes);
  try{
   await connect();
   const files=[],refused=[];
   for(const f of list){
    const label=String(f?.name??'file').replace(/^.*[\\/]/,''),size=f?.size??f?.bytes?.byteLength??0;
    // Only files the import can use are read. The rest pass by name, so the
    // report counts them and still points out a license or readme.
    if(!/\.(sfz|wave?|flac|sf2)$/i.test(label)){files.push({name:label,path:String(f?.webkitRelativePath||f?.path||f?.name||label).replace(/\\/g,'/'),size,bytes:null});continue}
    // Checked before reading, so an oversized file never enters memory.
    if(size>FILE_CAP){refused.push(`${label} is ${bytesText(size)}. The limit is ${bytesText(FILE_CAP)} per file.`);continue}
    try{
    // Real Files first: newer browsers give Blob a bytes() method of its own.
    const bytes=typeof f.arrayBuffer==='function'?new Uint8Array(await f.arrayBuffer()):
     ArrayBuffer.isView(f.bytes)?new Uint8Array(f.bytes.buffer,f.bytes.byteOffset,f.bytes.byteLength):new Uint8Array(f.bytes||0);
    files.push({name:label,path:String(f.webkitRelativePath||f.path||f.name).replace(/\\/g,'/'),size:f.size??bytes.byteLength,bytes});if(f.sha256)sums.set(bytes,f.sha256)
    }catch(e){refused.push(`${label} could not be read. ${e?.message||''}`.trim())}
   }
   const plan=files.length?planSampleImport(files):{instruments:[],errors:[],notes:[]};
   plan.errors.unshift(...refused);
   for(const p of plan.instruments){
    if(p.downloadBytes>INSTRUMENT_CAP){plan.errors.push(`${p.name} is ${bytesText(p.downloadBytes)}. The limit is ${bytesText(INSTRUMENT_CAP)} per instrument.`);continue}
    let zones,warnings,decoded;
    try{({zones,warnings,decoded}=await decodeAll(p.regions,p.files))}catch(e){plan.errors.push(p.name+': '+(e?.message||'could not be decoded.'));continue}
    if(!zones.length){plan.errors.push(p.name+': no zone could be decoded. '+(warnings[0]||''));continue}
    // Ask before writing: a refused import costs nothing, a half-written one would.
    const free=await room();
    if(free!==null&&p.downloadBytes>free){plan.errors.push(`${p.name} needs ${bytesText(p.downloadBytes)} but this browser has ${bytesText(free)} free. Uninstall an instrument or free disk space.`);continue}
    let name=extra.pack?.name??p.name,k=2;
    while(items.some(m=>m.name===name)||added.some(m=>m.name===name))name=p.name+' '+k++;
    if(name!==(extra.pack?.name??p.name))warnings.unshift(`“${p.name}” is already installed, so this copy is named “${name}”.`);
    const id=extra.pack?'pack-'+extra.pack.id:'s'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
    // A pack keeps its id, so a session finds it again on any device.
    gone.delete(id);
    const meta={id,name,...extra.pack&&{pack:extra.pack},format:p.format,created:new Date().toISOString(),
     source:extra.source||'',license:extra.license||'',demo:!!extra.demo,
     regions:p.regions.filter(r=>decoded.has(r.file)),
     files:await Promise.all(p.files.map(async f=>({path:f.path,name:f.name,size:f.size,sha256:await sum(f.bytes)}))),
     downloadBytes:p.downloadBytes,decodedBytes:[...decoded.values()].reduce((n,w)=>n+w.data.reduce((a,d)=>a+d.byteLength,0),0),
     unsupported:p.unsupported,warnings:[...p.warnings,...warnings.filter(w=>!p.warnings.includes(w))],notes:plan.notes,installedBytes:0};
    const stored=p.files.map(f=>({path:f.path,bytes:f.bytes.byteOffset||f.bytes.byteLength!==f.bytes.buffer.byteLength?f.bytes.slice():f.bytes}));
    // One transaction per instrument: it is stored whole or not at all.
    try{await store.put(measure(meta,stored),stored)}catch(e){plan.errors.push(`${name} was not stored. ${why(e)}`);continue}
    loaded={id:meta.id,zones};added.push(Object.defineProperty(meta,'given',{value:extra.pack?.name??p.name,enumerable:false}))
   }
   lastErrors=plan.errors;
   await refresh();
   if(added.length)selected=added[0].id;
   draw();
   byId('libReport').open=!extra.pack;
   const first=added[0];
   if(added.length){
    say(`Imported ${added.map(m=>m.name).join(', ')}. ${first.regions.length} zone${first.regions.length>1?'s':''}, ${bytesText(first.installedBytes)} on this device.`+(first.name!==first.given?` Named “${first.name}” because “${first.given}” is already installed.`:'')+(ready(first)?'':' Add a source and license before use.'));
    warn(plan.errors.length?'Not imported: '+plan.errors.join(' '):'')
   }else say('Nothing was imported. '+plan.errors.join(' '),true);
   return {instruments:added.map(summary),errors:plan.errors,notes:plan.notes}
  }catch(e){
   // Whatever was stored before the failure stays; show the list as it really is.
   try{await refresh()}catch{}
   say('Import failed. The library is unchanged. '+why(e),true);return {instruments:added.map(summary),errors:[why(e)],notes:[]}
  }
  finally{busy=false;draw()}
 }
 // Decodes the stored files of one instrument and frees the previous one.
 async function ensure(id){
  if(loaded?.id===id)return loaded.zones;
  const meta=items.find(m=>m.id===id);if(!meta)throw Error('No such instrument.');
  loaded=null;draw();
  const files=(await store.files(id)).map(f=>({...f,name:meta.files.find(x=>x.path===f.path)?.name}));
  const {zones}=await decodeAll(meta.regions,files);
  // An uninstall may have finished while the files were being read. By id: a
  // refresh in the meantime replaces every item with a fresh copy.
  if(gone.has(id))throw Error(meta.name+' was uninstalled.');
  if(!zones.length)throw Error(meta.name+' has no decodable zones. Its stored files may be damaged. Uninstall it and import it again.');
  if(selected===id||!loaded)loaded={id,zones};
  draw();return zones
 }
 // The same zones for the arrangement. They do not replace the audition's.
 async function zones(id){
  // Another tab may have installed it since this list was read.
  await connect();if(!items.some(m=>m.id===id))await refresh();
  const meta=items.find(m=>m.id===id);if(!meta)throw Error('Not installed.');
  if(!ready(meta))throw Error('Add a source and license before use.');
  if(loaded?.id===id)return loaded.zones;
  const files=(await store.files(id)).map(f=>({...f,name:meta.files.find(x=>x.path===f.path)?.name}));
  const list=(await decodeAll(meta.regions,files)).zones;if(!list.length)throw Error('Its stored files may be damaged.');
  return list
 }
 // Sample packs. The list sits beside the page. A page opened from disk asks the published site.
 const home='https://tmtvrn.github.io/MIDImancy/Samples/Packs/';
 let packs=null,packBase='',packBusy=null;
 async function findPacks(){
  if(packs)return packs;
  const web=/^https?:$/.test(globalThis.location?.protocol??''),tries=web?[new URL('Samples/Packs/',location.href).href,home]:[home];
  for(const base of tries)try{
   const r=await fetch(base+'index.json',{cache:'no-cache'});if(!r.ok)continue;
   const list=(await r.json()).packs;if(!Array.isArray(list))continue;
   packBase=base;packs=list;draw();return list
  }catch{}
  const note=byId('libPacksNote');note.textContent='Sample packs need a connection. Importing your own files works offline.';note.hidden=false;
  return []
 }
 async function installPack(id){
  const pack=(await findPacks()).find(p=>p.id===id);if(!pack)throw Error('No such pack.');
  if(items.some(m=>m.id==='pack-'+id))return items.find(m=>m.id==='pack-'+id);
  if(packBusy)throw Error('Another pack is still installing.');
  const job=packBusy={id,done:0},stop=new AbortController();draw();
  try{
   const files=[],queue=pack.files.slice();
   const worker=async()=>{
    for(let f;f=queue.shift();){
     const r=await fetch(packBase+pack.folder+'/'+encodeURIComponent(f.name),{signal:stop.signal});if(!r.ok)throw Error(f.name+' could not be downloaded ('+r.status+').');
     const bytes=new Uint8Array(await r.arrayBuffer()),sum=await digest(bytes);
     if(bytes.byteLength!==f.size||sum&&sum!==f.sha256)throw Error(f.name+' arrived damaged. Try again.');
     files.push({name:f.name,path:pack.id+'/'+f.name,size:f.size,bytes,sha256:sum});job.done+=f.size;drawPacks();
     say('Installing '+pack.name+' · '+Math.round(100*job.done/pack.bytes)+'%')
    }
   };
   await Promise.all(Array.from({length:6},worker));
   // Files the user is importing meanwhile go first.
   while(busy)await new Promise(r=>setTimeout(r,100));
   const out=await importFiles(files,{pack:{id:pack.id,name:pack.name,kind:pack.kind,revision:pack.revision},source:pack.author+' · '+pack.source,license:pack.license});
   if(!out.instruments.length)throw Error(out.errors.join(' ')||'The pack could not be stored.');
   if(sampled.some(r=>r?.id==='pack-'+id))syncSampled();
   return items.find(m=>m.id==='pack-'+id)
  }finally{stop.abort();packBusy=null;draw()}
 }
 async function installAll(){
  for(const p of missingPacks())await installPack(p.id);
  say('All sample packs are installed.')
 }
 const missingPacks=()=>(packs??[]).filter(p=>!items.some(m=>m.id==='pack-'+p.id));
 function drawPacks(){
  const left=missingPacks(),box=byId('libPacksBox');box.hidden=!left.length;if(!left.length)return;
  const all=byId('libPacksAll');all.textContent='Install all · '+bytesText(left.reduce((n,p)=>n+p.bytes,0));all.disabled=!!packBusy||busy;
  byId('libPacks').replaceChildren(...left.map(p=>{
   const li=document.createElement('li'),b=document.createElement('button'),name=document.createElement('b'),info=document.createElement('span');
   name.textContent=p.name;info.textContent=packBusy?.id===p.id?'Installing · '+Math.round(100*packBusy.done/p.bytes)+'%':'Install · '+bytesText(p.bytes)+' · '+p.license;
   b.title=p.about;b.disabled=!!packBusy||busy;b.append(name,info);b.onclick=()=>installPack(p.id).catch(e=>say(why(e),true));li.append(b);return li
  }))
 }
 // Which parts play the selected instrument. Pressing a part again gives it back to its synth.
 function drawUse(m){
  const box=byId('libParts');
  if(!box.children.length)partNames.forEach((name,k)=>{const b=document.createElement('button');b.onclick=()=>use(k).catch(e=>say(why(e),true));box.append(b)});
  const kind=m?.pack?.kind,mine=m?sampled.map((r,k)=>r?.id===m.id?k:-1).filter(k=>k>=0):[];
  [...box.children].forEach((b,k)=>{b.textContent=['Lead','Keys','Bass','Reply','Pad','Pluck','Drums'][k];b.setAttribute('aria-pressed',String(mine.includes(k)));b.disabled=!m||!ready(m)||busy||!!kind&&(kind==='drums')!==(k===6)});
  const level=byId('libLevel');level.disabled=!mine.length;const v=mine.length?sampled[mine[0]].gain:0;level.value=v;byId('libLevelValue').textContent=(v>0?'+':'')+v+' dB'
 }
 async function use(k){
  const m=current();if(!m)return;
  const was=sampled[k],on=was?.id===m.id;
  await setSampled(k,on?null:{id:m.id,name:m.name.slice(0,160),gain:0});
  if(!on&&(await sampledSettled(),sampled[k]?.id===m.id&&!sampledZones.has(m.id))){await setSampled(k,was);await refresh();throw Error(m.name+' could not be loaded. Uninstall it and install it again.')}
  byId('libUseNote').textContent=on?partNames[k]+' is back on its synth.':m.name+' plays the '+['lead','keys','bass','reply','pad','pluck','drums'][k]+' part.';draw()
 }
 async function select(id){
  selected=id;byId('libConfirm').hidden=true;lastZone=null;
  // Show an octave the instrument covers. Low drums and high bells miss the middle one.
  const map=items.find(m=>m.id===id)?.regions??[],covered=o=>{let n=0;for(let k=o;k<o+13;k++)if(map.some(r=>k>=r.lokey&&k<=r.hikey))n++;return n};
  if(map.length&&covered(octave)<7){const all=[24,36,48,60,72,84,96];octave=all.reduce((a,b)=>covered(b)>covered(a)?b:a,60)}
  draw();
  if(!id)return;
  try{await ensure(id)}catch(e){say(why(e),true)}
 }
 async function uninstall(id){
  const meta=items.find(m=>m.id===id);if(!meta)throw Error('No such instrument.');
  if(busy)throw Error('Wait for the import to finish, then uninstall.');
  await connect();
  try{await store.remove(id)}catch(e){throw Error(`${meta.name} was not uninstalled. ${why(e)}`)}
  // Gone from the list first, so a decode still in flight cannot start a note
  // or keep its PCM. By id: a refresh may have put a fresh copy in the list.
  gone.add(id);items=items.filter(m=>m.id!==id);
  // Stop its audition notes: their buffers are about to be released.
  for(const p of playing)if(p.id===id){try{p.node.stop()}catch{}playing.delete(p)}
  if(loaded?.id===id)loaded=null;
  lastZone=null;if(selected===id)selected=null;
  await refresh();if(sampled.some(r=>r?.id===id))clearSampled(sampled.map((r,k)=>r?.id===id?k:-1).filter(k=>k>=0));
  say(`${meta.name} was uninstalled. Its files and memory were released.`);
  return true
 }
 async function setRights(id,{source,license}={}){
  const meta=items.find(m=>m.id===id);if(!meta)throw Error('No such instrument.');
  if(typeof source==='string')meta.source=source.trim();
  if(typeof license==='string')meta.license=license.trim();
  const files=meta.files.map(f=>({bytes:{byteLength:f.size}}));
  await store.put(measure(meta,files));draw();return summary(meta)
 }
 // The sampler classes live in the engine. Reuse them through createLoom
 // when the build does not also expose them in this script.
 function engine(rate){
  if(cache?.rate===rate)return cache;
  let S=typeof Sampler==='function'?{Sampler,SampleInstrument}:null;
  if(!S&&typeof createLoom==='function'){const L=offlineEngine(rate);if(L.Sampler)S={Sampler:L.Sampler,SampleInstrument:L.SampleInstrument}}
  if(!S)throw Error('The sampler engine is not in this build.');
  return cache={rate,...S}
 }
 function audio(){
  const AC=globalThis.AudioContext||globalThis.webkitAudioContext;
  if(!AC)return null;
  context??=new AC();context.resume?.();return context
 }
 // Offline chunked render of one note, then playback as an AudioBuffer.
 function renderNote(E,zones,pitch,vel,rate,hold=.9){
  const s=new E.Sampler(16,rate);s.load('a',zones);
  const voices=s.note('a',pitch,vel,hold),max=Math.round(rate*12);
  const L=new Float32Array(max),R=new Float32Array(max);
  let f=0;while(f<max&&s.count>0){const n=Math.min(128,max-f);s.render(L,R,f,n);f+=n}
  let peak=0;for(let i=0;i<f;i++)peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i]));
  return {L:L.subarray(0,f),R:R.subarray(0,f),frames:f,voices,peak}
 }
 const describe=z=>({name:z.name,root:z.root,lokey:z.lokey,hikey:z.hikey,lovel:z.lovel,hivel:z.hivel,loopMode:z.loopMode,loop:z.loopMode==='loop_continuous'||z.loopMode==='loop_sustain'});
 async function audition(id=selected,pitch=60,vel=100){
  const meta=items.find(m=>m.id===id);if(!meta)throw Error('No such instrument.');
  if(!ready(meta))throw Error('Add a source and license before use.');
  if(!Number.isInteger(pitch)||pitch<0||pitch>127||!(vel>=1&&vel<=127))throw Error('Expected a MIDI pitch 0–127 and velocity 1–127.');
  const zones=await ensure(id);
  if(gone.has(id))throw Error(meta.name+' was uninstalled.');
  const ctx=audio(),rate=ctx?.sampleRate||48000,E=engine(rate);
  const instrument=new E.SampleInstrument(zones),hits=instrument.find(pitch,vel).map(describe);
  const out=renderNote(E,instrument,pitch,vel,rate);
  if(ctx&&out.frames){
   const buffer=ctx.createBuffer(2,out.frames,rate);
   buffer.copyToChannel(out.L,0);buffer.copyToChannel(out.R,1);
   const node=ctx.createBufferSource();node.buffer=buffer;node.connect(ctx.destination);
   const p={id,node};playing.add(p);node.onended=()=>playing.delete(p);node.start()
  }
  lastZone={pitch,velocity:vel,zones:hits};draw();
  return {pitch,velocity:vel,zones:hits,frames:out.frames,seconds:+(out.frames/rate).toFixed(3),peak:+out.peak.toFixed(4),played:!!ctx}
 }
 function summary(m){
  return {id:m.id,name:m.name,format:m.format,zones:m.regions.length,installedBytes:m.installedBytes,downloadBytes:m.downloadBytes,
   ramBytes:loaded?.id===m.id?ramOf(loaded.zones):null,decodedBytes:m.decodedBytes,source:m.source,license:m.license,ready:ready(m),
   demo:!!m.demo,unsupported:{...m.unsupported},warnings:m.warnings.slice(),files:m.files.map(f=>({...f}))}
 }
 // Message for the audio thread: copies of the decoded zones and their buffers to transfer.
 async function message(id){
  const meta=items.find(m=>m.id===id);if(!meta)throw Error('No such instrument.');
  if(!ready(meta))throw Error('Add a source and license before use.');
  const decoded=await ensure(id);
  if(gone.has(id))throw Error(meta.name+' was uninstalled.');
  const copies=new Map(),zones=decoded.map(z=>({...z,data:z.data.map(d=>{if(!copies.has(d))copies.set(d,d.slice());return copies.get(d)})}));
  return {message:{sampler:{load:{id,zones}}},transfer:[...new Set([...copies.values()].map(d=>d.buffer))]}
 }
 // A generated test tone, not a sample pack: three roots, two velocity
 // layers and smpl loops, computed here so the library can be shown without user files.
 function demoFiles(){
  const rate=48000,enc=new TextEncoder(),files=[];
  const wav=(x,unity,loop)=>{
   const n=x.length,b=new ArrayBuffer(44+2*n+68),v=new DataView(b),u8=new Uint8Array(b),tag=(p,s)=>{for(let i=0;i<4;i++)u8[p+i]=s.charCodeAt(i)};
   tag(0,'RIFF');v.setUint32(4,b.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);
   v.setUint32(24,rate,true);v.setUint32(28,2*rate,true);v.setUint16(32,2,true);v.setUint16(34,16,true);tag(36,'data');v.setUint32(40,2*n,true);
   for(let i=0;i<n;i++)v.setInt16(44+2*i,Math.round(Math.max(-1,Math.min(1,x[i]))*32767),true);
   const s=44+2*n;tag(s,'smpl');v.setUint32(s+4,60,true);v.setUint32(s+20,unity,true);v.setUint32(s+36,1,true);v.setUint32(s+52,loop[0],true);v.setUint32(s+56,loop[1],true);
   return new Uint8Array(b)
  };
  const regions=[];
  for(const [root,lo,hi] of [[48,36,53],[60,54,65],[72,66,96]])for(const [layer,amp,bright] of [['soft',.32,2],['hard',.7,1]]){
   const f=440*2**((root-69)/12),n=Math.round(1.2*rate),x=new Float32Array(n);
   for(let i=0;i<n;i++){const t=i/rate;let s=0;for(let k=1;k<=6;k++)s+=Math.sin(2*Math.PI*f*k*t)/k**bright*(1+2*Math.exp(-t/.05)*(k>2));x[i]=amp*s/2.2*Math.min(1,t/.003)}
   let best=8,err=1;for(let k=8;k<=64;k++){const e=Math.abs(k*rate/f-Math.round(k*rate/f));if(e<err){err=e;best=k}}
   const start=Math.round(Math.ceil(.45*f)/f*rate),name=`tone ${noteName(root).replace('♯','#').toLowerCase()} ${layer}.wav`;
   files.push({name,path:'Test tone (generated)/'+name,bytes:wav(x,root,[start,start+Math.round(best*rate/f)-1])});
   regions.push(`<region> sample=${name} pitch_keycenter=${root} lokey=${lo} hikey=${hi} lovel=${layer==='soft'?1:81} hivel=${layer==='soft'?80:127}`)
  }
  const sfz=`// Generated test tone, not a sample pack. MIDImancy computes these WAV files in the browser.
<global> ampeg_attack=0.004 ampeg_release=0.5 loop_mode=loop_continuous
<group> volume=-3
${regions.filter((r,i)=>i%2===0).join('\n')}
// The hard layer plays through the per-zone low-pass.
<group> cutoff=3000 fil_type=lpf_2p
${regions.filter((r,i)=>i%2).join('\n')}
`;
  files.push({name:'Test tone (generated).sfz',path:'Test tone (generated)/Test tone (generated).sfz',bytes:enc.encode(sfz)});
  return files
 }
 async function demo(){
  await refresh();
  const have=items.find(m=>m.demo);
  if(have){await select(have.id);return summary(have)}
  const r=await importFiles(demoFiles(),{demo:true,source:'Generated in this browser by MIDImancy',license:'Generated test tone · no third-party audio'});
  return r.instruments[0]
 }
 function drawMap(meta,zones){
  const svg=byId('libMap'),NS='http://www.w3.org/2000/svg';svg.replaceChildren();
  const regions=meta?.regions||[];
  if(!regions.length){svg.setAttribute('aria-label','No zones');byId('libLow').textContent=byId('libHigh').textContent='';return}
  let lo=127,hi=0;for(const r of regions){lo=Math.min(lo,r.lokey);hi=Math.max(hi,r.hikey)}
  const span=hi-lo+1,hit=lastZone?regions.map(r=>lastZone.pitch>=r.lokey&&lastZone.pitch<=r.hikey&&lastZone.velocity>=r.lovel&&lastZone.velocity<=r.hivel):[];
  const shape=(kind,attrs)=>{const e=document.createElementNS(NS,kind);for(const k in attrs)e.setAttribute(k,attrs[k]);svg.append(e);return e};
  for(let c=Math.ceil(lo/12)*12;c<=hi;c+=12)shape('line',{x1:(c-lo)/span*1000,x2:(c-lo)/span*1000,y1:0,y2:120,class:'lib-octave','vector-effect':'non-scaling-stroke'});
  regions.forEach((r,i)=>{
   shape('rect',{x:(r.lokey-lo)/span*1000+1,y:(127-r.hivel)/127*118+1,width:Math.max(2,(r.hikey-r.lokey+1)/span*1000-2),height:Math.max(2,(r.hivel-r.lovel+1)/127*118),class:hit[i]?'lib-zone hit':'lib-zone','vector-effect':'non-scaling-stroke'});
   const root=typeof r.root==='number'?r.root:null;
   if(root!==null&&root>=lo&&root<=hi)shape('line',{x1:(root-lo+.5)/span*1000,x2:(root-lo+.5)/span*1000,y1:(127-r.hivel)/127*118+1,y2:(128-r.lovel)/127*118+1,class:'lib-root','vector-effect':'non-scaling-stroke'})
  });
  // The map stretches to fit, so the played note is a stroke, which keeps its width.
  if(lastZone&&lastZone.pitch>=lo&&lastZone.pitch<=hi){const x=(lastZone.pitch-lo+.5)/span*1000,y=(127-lastZone.velocity)/127*118+1;shape('line',{x1:x,x2:x,y1:Math.max(0,y-9),y2:Math.min(120,y+9),class:'lib-hitpoint','vector-effect':'non-scaling-stroke'})}
  svg.setAttribute('aria-label',`${regions.length} zone${regions.length>1?'s':''} from ${noteName(lo)} to ${noteName(hi)}`);
  byId('libLow').textContent=noteName(lo);byId('libHigh').textContent=noteName(hi)
 }
 function drawReport(meta){
  const body=byId('libReportBody'),add=(tag,text,cls)=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e};
  const parts=[];
  if(lastErrors.length){parts.push(add('h3','Not imported'));const ul=document.createElement('ul');ul.append(...lastErrors.map(e=>add('li',e)));parts.push(ul)}
  if(meta){
   const un=Object.entries(meta.unsupported||{});
   const sf2=meta.format==='sf2',word=sf2?'generator':'opcode';
   parts.push(add('h3',un.length?`Unsupported ${word}s`:sf2?'Generators':'Opcodes'));
   if(un.length){const ul=document.createElement('ul');ul.className='lib-opcodes';ul.append(...un.map(([k,n])=>add('li',`${k} × ${n}`)));parts.push(ul,add('p',`These were not applied. Every other ${word} was played as written.`))}
   else parts.push(add('p',sf2?'Every generator in this preset is applied.':meta.format==='sfz'?'Every opcode in this file is supported.':'Loose WAV files. Roots come from the file names or smpl chunks.'));
   const notes=[...(meta.warnings||[]),...(meta.notes||[])];
   if(notes.length){parts.push(add('h3','Warnings and notes'));const ul=document.createElement('ul');ul.append(...notes.map(w=>add('li',w)));parts.push(ul)}
   parts.push(add('h3','Files'));
   const ul=document.createElement('ul');ul.className='lib-files';
   ul.append(...meta.files.map(f=>add('li',`${f.name} · ${bytesText(f.size)}${f.sha256?' · SHA-256 '+f.sha256.slice(0,12)+'…':''}`)));
   parts.push(ul)
  }
  if(!parts.length)parts.push(add('p','Import files to see which opcodes were applied.'));
  body.replaceChildren(...parts)
 }
 function drawKeys(meta){
  const keys=byId('libKeys'),usable=ready(meta)&&!busy;
  if(keys.children.length!==13||keys.dataset.base!==String(octave)){
   keys.dataset.base=String(octave);
   keys.replaceChildren(...Array.from({length:13},(_,i)=>{
    const b=document.createElement('button'),n=octave+i,
    name=noteName(n),octaveMark=document.createElement('span');
    // Phones print the octave on C alone. The full name stays as the label.
    octaveMark.textContent=name.slice(-1);b.setAttribute('aria-label',name);
    if(i%12)b.append(name.slice(0,-1),octaveMark);else b.textContent=name;
    b.className=[1,3,6,8,10].includes(i%12)?'black':'white';
    b.onclick=()=>audition(selected,n,+byId('libVelocity').value).catch(e=>say(why(e),true));
    return b
   }))
  }
  for(const b of keys.children)b.disabled=!usable;
  byId('libOctave').textContent=noteName(octave)+'–'+noteName(octave+12);
  byId('libDown').disabled=octave<=24;byId('libUp').disabled=octave>=96
 }
 function draw(){
  if(!dialog)return;
  const q=byId('libFilter').value.trim().toLowerCase();
  const shown=items.filter(m=>!q||[m.name,m.source,m.license,m.format].join(' ').toLowerCase().includes(q));
  byId('libList').replaceChildren(...shown.map(m=>{
   const li=document.createElement('li'),b=document.createElement('button'),name=document.createElement('b'),info=document.createElement('span');
   name.textContent=m.name;
   info.textContent=`${m.regions.length} zone${m.regions.length>1?'s':''} · ${bytesText(m.installedBytes)}${ready(m)?'':' · needs source and license'}`;
   b.append(name,info);b.setAttribute('aria-pressed',String(m.id===selected));b.onclick=()=>select(m.id);
   li.append(b);return li
  }));
  byId('libEmpty').textContent=items.length?shown.length?'':`No instruments match “${byId('libFilter').value.trim()}”.`:packs?.length?'Nothing installed yet. Start with a sample pack below.':'No instruments yet. Import files to start.';
  byId('libEmpty').hidden=!!shown.length;
  const total=items.reduce((n,m)=>n+m.installedBytes,0);
  byId('libTotals').textContent=items.length?`${items.length} instrument${items.length>1?'s':''} · ${bytesText(total)} on this device`+(store&&!store.persistent?' until the page closes':''):'';
  const free=byId('libSpace');
  if(free)free.textContent=store&&!store.persistent?'Storage is unavailable, so instruments last until the page closes.':space===null?'':`${bytesText(space)} free in this browser`;
  const shelf=byId('shelfSize');
  if(shelf)shelf.textContent=items.length?`Sample shelf · ${items.length} instrument${items.length>1?'s':''} · ${bytesText(total)}`:'Sample shelf · Empty · 0 MB';
  const m=current();
  byId('libName').textContent=m?m.name:'No instrument selected';
  byId('libFormat').textContent=m?(m.format==='sfz'?'SFZ':m.format==='sf2'?'SF2':'WAV')+(m.demo?' · GENERATED TEST TONE':''):'LIBRARY';
  byId('libZones').textContent=m?String(m.regions.length):'—';
  byId('libInstalled').textContent=m?bytesText(m.installedBytes):'—';
  byId('libDownload').textContent=m?bytesText(m.downloadBytes):'—';
  byId('libRam').textContent=!m?'—':loaded?.id===m.id?bytesText(ramOf(loaded.zones))+' measured':'Not loaded · '+bytesText(m.decodedBytes)+' when loaded';
  for(const [id,key] of [['libSource','source'],['libLicense','license']]){
   const input=byId(id);input.disabled=!m;
   if(document.activeElement!==input)input.value=m?m[key]:''
  }
  const note=byId('libRightsNote');
  note.textContent=!m?'Select an instrument.':ready(m)?'Source and license recorded. They stay with the instrument.':'Add a source and license before use.';
  note.className=m&&!ready(m)?'warn':'';
  byId('libUninstall').disabled=!m||busy;
  byId('libImport').disabled=byId('libImportFolder').disabled=busy;
  if(lastZone&&m){
   const z=lastZone.zones;
   byId('libZone').textContent=`${noteName(lastZone.pitch)} at velocity ${lastZone.velocity}: `+(z.length?z.map(x=>`${x.name||'zone'} · root ${noteName(x.root)} · keys ${noteName(x.lokey)}–${noteName(x.hikey)} · velocity ${x.lovel}–${x.hivel} · loop ${x.loop?'yes':'no'}`).join('; '):'no zone covers this note.')
  }else byId('libZone').textContent=m&&!ready(m)?'Keys play once a source and license are filled in.':'Each key plays a 0.9 s note and its release.';
  drawKeys(m);drawMap(m);drawReport(m);drawPacks();drawUse(m)
 }
 if(dialog){
  const files=byId('libFiles'),folder=byId('libFolder');
  byId('libImport').onclick=()=>files.click();
  if('webkitdirectory' in folder)byId('libImportFolder').onclick=()=>folder.click();else byId('libImportFolder').hidden=true;
  files.onchange=folder.onchange=e=>{const t=e.target;if(t.files?.length)importFiles(t.files).finally(()=>{t.value=''})};
  byId('libClose').onclick=()=>dialog.close();
  byId('libFilter').oninput=draw;
  for(const [id,key] of [['libSource','source'],['libLicense','license']]){
   const input=byId(id);
   input.oninput=()=>{const m=current();if(m){m[key]=input.value;draw()}};
   input.onchange=()=>{const m=current();if(m)setRights(m.id,{[key]:input.value}).then(()=>say(ready(m)?`${m.name} is ready to play.`:'Saved.')).catch(e=>say(why(e),true))}
  }
  byId('libVelocity').oninput=()=>{byId('libVelValue').textContent=byId('libVelocity').value};
  byId('libPacksAll').onclick=()=>installAll().catch(e=>say(why(e),true));
  byId('libLevel').oninput=()=>{const m=current(),gain=+byId('libLevel').value;sampled.forEach(r=>{if(m&&r?.id===m.id)r.gain=gain});drawUse(m);send({samples:{routes:sampledOption([]).routes}})};
  byId('libDown').onclick=()=>{octave=Math.max(24,octave-12);draw()};
  byId('libUp').onclick=()=>{octave=Math.min(96,octave+12);draw()};
  byId('libUninstall').onclick=()=>{
   const m=current();if(!m)return;
   byId('libConfirmText').textContent=`Remove ${m.name} and its ${m.files.length} file${m.files.length>1?'s':''} (${bytesText(m.installedBytes)}) from this device?`;
   byId('libConfirm').hidden=false;byId('libKeep').focus()
  };
  byId('libKeep').onclick=()=>{byId('libConfirm').hidden=true;byId('libUninstall').focus()};
  byId('libDelete').onclick=()=>{byId('libConfirm').hidden=true;if(selected)uninstall(selected).catch(e=>say(why(e),true))};
  dialog.addEventListener('dragover',e=>e.preventDefault());
  dialog.addEventListener('drop',e=>{e.preventDefault();if(e.dataTransfer?.files?.length)importFiles(e.dataTransfer.files);else warn('Drop .sfz, .wav, .flac or .sf2 files here.')});
  const opener=byId('libOpen');if(opener)opener.onclick=openLibrary
 }
 async function open(){
  if(!dialog)return;
  if(!dialog.open)dialog.showModal();
  draw();await refresh();
  if(sampled.some(r=>r&&!sampledZones.has(r.id)&&items.some(m=>m.id===r.id)))syncSampled();
  findPacks().catch(()=>{});
  if(!items.length)byId('libImport').focus()
 }
 const api={open,zones,installed:async()=>{await refresh();return items.map(m=>({id:m.id,name:m.name.slice(0,160),drums:m.pack?.kind==='drums',ready:ready(m)}))},packs:findPacks,installPack,use,list:()=>items.map(summary),import:importFiles,uninstall,audition,select,setRights,message,demo,
  read:()=>({open:!!dialog?.open,selected,loaded:loaded?.id??null,storage:store?store.persistent?'indexeddb':'memory':null,freeBytes:space,limits:{fileBytes:FILE_CAP,instrumentBytes:INSTRUMENT_CAP},busy,playing:playing.size,alert:byId('libAlert')?.textContent||'',status:byId('libStatus')?.textContent||'',lastZone:lastZone&&JSON.parse(JSON.stringify(lastZone)),errors:lastErrors.slice(),items:items.map(summary)})};
 if(typeof window!=='undefined')(window.midimancy??={}).sampler=api;
 return api
})();
