// Renders the Blood demo: a stem for each part of the song, the mix, a phrase on each
// instrument and a groove on each kit, and the page that plays them. Needs FFmpeg.
//   node demos/blood/render.mjs [--score duath] [--out DIR] [--song] [--page]
// The result goes to renders/blood-demo/ or renders/blood-duath/, which Git ignores. index.html there is the page.
import fs from 'node:fs';
import zlib from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {Worker,isMainThread,parentPort} from 'node:worker_threads';
import {source} from '../../tools/source.mjs';
// Another score than Six Rooms: --score duath
const named=process.argv[process.argv.indexOf('--score')+1],score=process.argv.includes('--score')&&/^[a-z]+$/.test(named)?named:'song',song=isMainThread?await import('./'+score+'.mjs'):null;
const root=fileURLToPath(new URL('../..',import.meta.url)),rate=48000,strip=s=>s.replace(/\/\* @data .*? \*\//,'null');
const wasm=name=>zlib.gunzipSync(fs.readFileSync(root+'blood/modules/'+name+'.wasm.gz')),code=strip(source('blood','catalog'));
if(!isMainThread){
 const {createCatalog}=new Function(code+';return {createCatalog}')(),catalog=createCatalog(new WebAssembly.Module(wasm('catalog')));
 parentPort.on('message',({i,job})=>{try{const out=catalog.render(job);parentPort.postMessage({i,out},[out.left.buffer,out.right.buffer])}catch(e){parentPort.postMessage({i,error:e.message})}})
}else{
 const flag=n=>process.argv.includes(n),out=(process.argv[process.argv.indexOf('--out')+1]&&flag('--out')?process.argv[process.argv.indexOf('--out')+1]:root+'renders/blood-'+(score==='song'?'demo':score)).replace(/\/?$/,'/');
 for(const d of ['','stems/','shelf/','rooms/'])fs.mkdirSync(out+d,{recursive:true});
 const list=JSON.parse(fs.readFileSync(root+'src/page/blood/catalog.json','utf8'));
 const {BloodMeter}=new Function(source('blood','meter')+';return {BloodMeter}')(),meterModule=new WebAssembly.Module(wasm('meter'));
 const measure=(L,R)=>{const m=new BloodMeter(meterModule,rate,L.length);try{m.add(L,R);return m.read()}finally{m.free()}};
 async function renderAll(jobs,each){
  const queue=jobs.map((job,i)=>({i,job}));
  await Promise.all(Array.from({length:3},()=>new Promise((done,fail)=>{
   const w=new Worker(new URL(import.meta.url)),next=()=>{const q=queue.shift();if(q)w.postMessage(q);else{w.terminate();done()}};
   w.on('message',m=>{if(m.error)return fail(Error(JSON.stringify(jobs[m.i]).slice(0,120)+' '+m.error));each(m.i,m.out);next()});w.on('error',fail);next()
  })))
 }
 const mp3=(file,L,R,gain=1,kbps=128,filter=[])=>{const b=Buffer.alloc(L.length*8);for(let i=0;i<L.length;i++){b.writeFloatLE(L[i]*gain,i*8);b.writeFloatLE(R[i]*gain,i*8+4)}
  execFileSync('ffmpeg',['-v','error','-y','-f','f32le','-ar',rate,'-ac','2','-i','-',...filter,'-b:a',kbps+'k',file],{input:b,maxBuffer:1e9})};
 const sec=x=>+song.seconds(x).toFixed(4);
 // Each part as a job the page can send again with another instrument in it.
 const jobOf=t=>{
  const start=Math.max(0,sec(t.notes[0].at)-.05),notes=t.notes.map(n=>({at:+(sec(n.at)-start).toFixed(4),...n.length&&{length:+(song.seconds(n.at+n.length)-song.seconds(n.at)).toFixed(4)},key:n.key,velocity:+n.velocity.toFixed(3),...n.articulation&&{articulation:n.articulation}}));
  const lanes=t.lanes&&Object.fromEntries(Object.entries(t.lanes).map(([k,v])=>[k,v.map(p=>({at:+(song.seconds(p.at)-start).toFixed(4),value:p.value,over:p.over?+(song.seconds(p.at+p.over)-song.seconds(p.at)).toFixed(4):0}))]));
  return {start,job:{...t.kit?{kit:t.kit}:{instrument:t.instrument},rate,dry:true,tail:2.5,notes,...lanes&&{lanes}}}
 };
 if(flag('--song')||!flag('--page')){
  const jobs=song.tracks.map(jobOf),length=Math.round((song.seconds(song.bars*4)+4)*rate),dryL=new Float32Array(length),dryR=new Float32Array(length),sendL=new Float32Array(length),sendR=new Float32Array(length),rows=[];
  await renderAll(jobs.map(j=>j.job),(i,o)=>{
   const t=song.tracks[i],m=measure(o.left,o.right),gain=10**((t.level-m.lufs)/20),at=Math.round(jobs[i].start*rate),a=Math.cos((t.pan+1)*Math.PI/4)*Math.SQRT2,b=Math.sin((t.pan+1)*Math.PI/4)*Math.SQRT2;
   for(let j=0;j<o.frames&&at+j<length;j++){const l=o.left[j]*gain*Math.min(1,a),r=o.right[j]*gain*Math.min(1,b);dryL[at+j]+=l;dryR[at+j]+=r;sendL[at+j]+=l*t.send;sendR[at+j]+=r*t.send}
   // A stem is stored near -20 LUFS for the encoder, and the page multiplies the rest back.
   const store=10**((Math.min(-20,m.lufs-m.samplePeak-1)-m.lufs)/20);
   mp3(out+'stems/'+t.id+'.mp3',o.left,o.right,store);
   rows[i]={id:t.id,label:t.label,scene:t.scene,pan:t.pan,send:t.send,gain:+(gain/store).toFixed(4),level:t.level,start:jobs[i].start,frames:o.frames,job:jobs[i].job};
   console.log(t.id.padEnd(10),'own',m.lufs.toFixed(1),'peak',m.samplePeak.toFixed(1),'notes lost',o.unsupported.filter(u=>u.played===false).length,'changed',[...new Set(o.unsupported.map(u=>u.type+':'+(u.value??u.lane)))].join(' ').slice(0,90))
  });
  let wet;await renderAll([{room:'studio_30th',rate,left:sendL,right:sendR,duration:length/rate}],(i,o)=>{wet=o});
  const level=measure(sendL,sendR).lufs-measure(wet.left,wet.right).lufs,roomGain=10**(level/20);
  for(let j=0;j<length;j++){dryL[j]+=wet.left[j]*roomGain;dryR[j]+=wet.right[j]*roomGain}
  const m=measure(dryL,dryR),master=10**((-15-m.lufs)/20);
  console.log('mix',m.lufs.toFixed(1),'LUFS, true peak',m.truePeak.toFixed(1),'range',m.range.toFixed(1),'seconds',(length/rate).toFixed(1));
  mp3(out+song.title.replace(/ /g,'-')+'.mp3',dryL,dryR,master,256,['-af','alimiter=limit=0.74:level=false:attack=4:release=80']);
  fs.writeFileSync(out+'song.json',JSON.stringify({title:song.title,seconds:length/rate,master,roomGain,scenes:song.scenes.map(s=>({...s,at:sec(s.bar*4)})),beats:Array.from({length:song.bars+1},(_,i)=>sec(i*4)),tracks:rows}))
 }
 if(!flag('--song')&&!flag('--page')||flag('--shelf')){
  const jobs=[...list.instruments.map(i=>({id:i.id,instrument:i.id,notes:song.phrase(i)})),...list.kits.map(k=>({id:k.id,kit:k.id,notes:song.groove}))].map(j=>({...j,rate,tail:2}));
  await renderAll(jobs,(i,o)=>{const m=measure(o.left,o.right),gain=10**(Math.min(-18-m.lufs,-1.5-m.truePeak)/20);mp3(out+'shelf/'+jobs[i].id+'.mp3',o.left,o.right,gain,112,['-af','afade=t=out:st='+(o.frames/rate-.3)+':d=0.3'])});
  console.log(jobs.length,'phrases')
 }
 if(fs.existsSync(root+'demos/blood/index.html')){
  fs.writeFileSync(out+'catalog.wasm',wasm('catalog'));fs.copyFileSync(root+'src/page/blood/catalog.json',out+'catalog.json');
  fs.writeFileSync(out+'blood-sound.txt',fs.readFileSync(root+'LICENSES/blood-sound.txt','utf8')+'\n\n'+fs.readFileSync(root+'LICENSES/blood-sound-THIRD-PARTY-NOTICES.md','utf8'));
  // The page fetches few files: the stems of a scene together, and the phrases of a family.
  const packs={},pack=(name,dir,ids)=>{let at=0;const all=ids.map(id=>{const b=fs.readFileSync(out+dir+id+'.mp3');packs[dir+id]=[name,at,at+=b.length];return b});fs.writeFileSync(out+name,Buffer.concat(all))};
  song.scenes.forEach((_,i)=>pack('stems-'+i+'.mp3','stems/',song.tracks.filter(t=>t.scene===i).map(t=>t.id)));
  [...new Set(list.instruments.map(i=>i.family))].forEach((f,k)=>pack('shelf-'+k+'.mp3','shelf/',list.instruments.filter(i=>i.family===f).map(i=>i.id)));
  pack('shelf-kits.mp3','shelf/',list.kits.map(k=>k.id));fs.writeFileSync(out+'packs.json',JSON.stringify(packs));
  // Each room as the sound of one click, for the browser's own convolver.
  const click=new Float32Array(1).fill(1);
  await renderAll(list.rooms.map(r=>({room:r.id,rate,left:click,right:click})),(i,o)=>{
   const b=Buffer.alloc(o.frames*8);for(let j=0;j<o.frames;j++){b.writeFloatLE(o.left[j],j*8);b.writeFloatLE(o.right[j],j*8+4)}
   execFileSync('ffmpeg',['-v','error','-y','-f','f32le','-ar',rate,'-ac','2','-i','-','-c:a','pcm_f32le',out+'rooms/'+list.rooms[i].id+'.wav'],{input:b})
  });
  // The page runs the workstation's own host and catalog code.
  fs.writeFileSync(out+'engine.js',code.slice(0,code.indexOf('// Renders a job in its own worker')));
  // The page is written for Six Rooms. Another score brings its own name and words.
  let page=fs.readFileSync(root+'demos/blood/index.html','utf8');
  if(song.about)page=page.replaceAll('Six Rooms',song.title).replace(/One tune, six scenes, 31 parts\./,song.about+' '+song.tracks.length+' parts.').replace('The song was written for this demo.','The arrangement was made for this demo.').replace('31 separate parts',song.tracks.length+' separate parts');
  fs.writeFileSync(out+'index.html',page)
 }
}
