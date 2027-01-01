// Every blood-sound instrument, drum kit and room as one offline part. The module sits
// beside the page and loads on first use. createCatalog runs in the worker that
// renderCatalog starts, and as it is in Node. Nothing here plays live.
//
// A job names an instrument, a kit or a room:
//  {instrument:'solo_violin',rate:48000,notes:[{at:0,length:.5,key:69,velocity:.7,articulation:'legato'}],
//   lanes:{dynamics:[{at:0,value:.4},{at:1,value:1,over:2}]}}
//  {kit:'jazz_brush',rate:48000,notes:[{at:0,key:38,velocity:.6}]}   or piece:'snare' in place of key
//  {room:'guildhall',rate:48000,left,right}                          gives the wet return alone
// at, length, over, before, tail and duration are in seconds, or all in samples with unit:'samples'.
// trim:true ends the part once its last note has died away, and fades one that still rings at duration.
// Gives {left,right,rate,frames,unsupported}. Each entry there names its note or lane, what
// was asked for, and whether the note still played.
const catalogList=/* @data src/page/blood/catalog.json */;
const catalogLanes=['dynamics','sustain','sostenuto','soft','bend','rotary'];
function createCatalog(module,lanes=catalogLanes){
 const host=new BloodHost(module),{api}=host,size=api.catalog_info(0,0),at=host.reserve(size);
 api.catalog_info(at,size);const list=JSON.parse(new TextDecoder().decode(host.view(Uint8Array,at,size)));host.release(at);
 const find=(kind,id)=>{const i=list[kind].findIndex(x=>x.id===id);if(i<0)throw Error('The catalog has no '+kind.slice(0,-1)+' named '+id+'.');return [i,list[kind][i]]};
 // Renders a job. tell(done) hears how much is finished, from 0 to 1, and stops the render by returning false.
 function render(job,tell=()=>{}){
  const {rate=48000,seed=1,dry=false,bpm=120,lanes:curves={}}=job,unit=job.unit==='samples'?1/rate:1,held=[],unsupported=[];let handle=0n;
  const room=job.room!==undefined,kit=job.kit!==undefined,notes=room?[]:job.notes??[],sec=(x,other)=>x===undefined?other:x*unit,before=sec(job.before,0);
  if(!Number.isInteger(rate)||rate<8000||rate>192000)throw Error('The sample rate must be a whole number from 8000 to 192000.');
  const block=(rows,bytes,write)=>{const p=host.reserve(Math.max(8,rows.length*bytes));held.push(p);const v=new DataView(host.memory,p,rows.length*bytes);rows.forEach((r,i)=>write(v,i*bytes,r));return p};
  const end=notes.reduce((a,n)=>Math.max(a,before+sec(n.at)+(kit?0:sec(n.length,.25))||0),0),sent=room?job.left.length/rate:end;
  const frames=Math.round(sec(job.duration,sent+sec(job.tail,room?1.3*find('rooms',job.room)[1].seconds:3))*rate);
  if(!(frames>0&&frames<2**28))throw Error('The part is empty or too long.');
  try{
   if(room){
    if(job.left.length!==job.right.length)throw Error('The two sides of the stem differ in length.');
    handle=api.catalog_room(find('rooms',job.room)[0],rate,frames)
   }else if(kit){
    const [style,{keys}]=find('kits',job.kit),map=new Map(keys.map(k=>[k[0],k])),hits=[],from=[];
    notes.forEach((n,i)=>{
     let piece,tune=0,decay=1;
     if(n.piece!==undefined)piece=find('pieces',n.piece)[0];
     else{const k=map.get(n.key);if(!k)return unsupported.push({note:i,type:'key',value:n.key,played:false});[,piece,tune,decay]=k;if(k[4])unsupported.push({note:i,type:'stand-in',value:list.pieces[piece].id,played:true})}
     if(n.articulation&&n.articulation!=='normal')unsupported.push({note:i,type:'articulation',value:n.articulation,played:true});
     hits.push([before+sec(n.at),[n.velocity??.8,tune+(n.tune??0),decay*(n.decay??1),n.pan??2,n.openness??-1,n.zone??-1,(n.flam??0)*unit*1000],piece]);from.push(i)
    });
    const p=block(hits,40,(v,o,[t,f,piece])=>{v.setFloat64(o,t,true);f.forEach((x,k)=>v.setFloat32(o+8+4*k,x,true));v.setUint32(o+36,piece,true)}),report=host.reserve(4*hits.length+8);held.push(report);
    handle=api.catalog_kit(style,rate,frames,seed,job.tune??0,dry?0:-1,job.glue??-1,job.drive??-1,p,hits.length,report,hits.length);
    if(handle)host.view(Uint32Array,report,hits.length).forEach((x,k)=>{if(x)unsupported.push({note:from[k],type:'note',value:null,played:false})});
    for(const lane in curves)if(curves[lane]?.length)unsupported.push({lane,type:'lane'})
   }else{
    const [which,about]=find('instruments',job.instrument),points=[];
    for(const lane in curves){
     if(!curves[lane]?.length)continue;
     const k=lanes.indexOf(lane),known=lane==='sustain'?about.sustain!=='rings':k>=0&&about[lane];if(!known){unsupported.push({lane,type:'lane'});continue}
     const good=curves[lane].filter((c,point)=>[c.at*unit,sec(c.over,0),c.value].every(Number.isFinite)||(unsupported.push({lane,point,type:'point'}),false));
     for(const c of good.sort((a,b)=>a.at-b.at))points.push([before+sec(c.at),sec(c.over,0),c.value,k])
    }
    const p=block(notes,32,(v,o,n)=>{
     v.setFloat64(o,before+sec(n.at),true);v.setFloat64(o+8,sec(n.length,.25),true);v.setFloat32(o+16,n.key,true);v.setFloat32(o+20,n.velocity??.8,true);
     // An unknown name becomes a code past the end, which the module reports.
     const a=list.articulations.indexOf(n.articulation??'normal');v.setUint32(o+24,a<0?99:a,true)
    }),c=block(points,24,(v,o,x)=>{v.setFloat64(o,x[0],true);v.setFloat64(o+8,x[1],true);v.setFloat32(o+16,x[2],true);v.setUint32(o+20,x[3],true)});
    const report=host.reserve(4*notes.length+8);held.push(report);
    handle=api.catalog_part(which,rate,frames,seed,dry?1:0,bpm,p,notes.length,c,points.length,report,notes.length);
    if(handle)host.view(Uint32Array,report,notes.length).forEach((x,i)=>{
     if(x&1)unsupported.push({note:i,type:'articulation',value:notes[i].articulation,played:true});
     if(x&2)unsupported.push({note:i,type:'range',value:notes[i].key,played:true});
     if(x&4)unsupported.push({note:i,type:'fraction',value:notes[i].key,played:true});
     if(x&8)unsupported.push({note:i,type:'note',value:null,played:false})
    })
   }
   if(!handle)throw Error('The sound module could not prepare this part.');
   let left=new Float32Array(frames),right=new Float32Array(frames),still=0;const n=api.catalog_block(handle),l=host.reserve(n*16),r=l+n*4,inL=r+n*4,inR=inL+n*4;held.push(l);
   // Half a second below -100 dB after the last note has ended is the end.
   for(let i=0;i<frames&&still<.5*rate;i+=n){
    const k=Math.min(n,frames-i);
    if(room)for(const [p,x] of [[inL,job.left],[inR,job.right]]){const v=host.view(Float32Array,p,k);v.fill(0);if(i<x.length)v.set(x.subarray(i,i+k))}
    const status=api.catalog_step(handle,inL,room?k:0,inR,room?k:0,l,k,r,k);
    if(status)throw Error(status===-5?'This part went out of control and was stopped.':'The sound module refused to go on ('+status+').');
    left.set(host.view(Float32Array,l,k),i);right.set(host.view(Float32Array,r,k),i);
    if(job.trim&&i>=sent*rate){still+=k;for(let j=i;j<i+k;j++)if(Math.abs(left[j])>1e-5||Math.abs(right[j])>1e-5){still=0;break}if(still>=.5*rate){left=left.slice(0,i+k);right=right.slice(0,i+k)}}
    if(tell((i+k)/frames)===false)return null
   }
   if(job.trim&&left.length===frames){const over=Math.min(frames,Math.round(.5*rate));for(let j=1;j<=over;j++){const g=(j-1)/over;left[frames-j]*=g;right[frames-j]*=g}}
   return {left,right,rate,frames:left.length,unsupported}
  }catch(e){
   if(e instanceof WebAssembly.RuntimeError)throw Error('The sound module stopped on this part'+(host.trap?' (code '+host.trap+')':'')+'.');
   throw e
  }finally{
   // After a trap the module is not safe to call again. Start a new one.
   if(!host.trap){if(handle)api.catalog_end(handle);held.forEach(p=>host.release(p))}
  }
 }
 return {list,render,get bytes(){return host.memory.byteLength}}
}
// Renders a job in its own worker, which ends with it. Abort the signal to cancel.
let catalogCode=null;
async function renderCatalog(job,{progress=()=>{},signal}={}){
 if(typeof Worker==='undefined')throw Error('This browser cannot render instruments away from the page.');
 signal?.throwIfAborted();
 const {module,bytes}=await bloodModule('catalog');signal?.throwIfAborted();
 catalogCode??=URL.createObjectURL(new Blob([BloodHost+'\n'+createCatalog+`;
onmessageerror=()=>postMessage({again:true});
onmessage=async({data:{module,job,lanes}})=>{try{
 if(!(module instanceof WebAssembly.Module))module=await WebAssembly.compile(module);
 let last=0;const out=createCatalog(module,lanes).render(job,x=>{if(x-last>.01||x===1){last=x;postMessage({x})}});
 postMessage({out},[out.left.buffer,out.right.buffer])
}catch(e){postMessage({error:e.message})}}`],{type:'text/javascript'}));
 const worker=new Worker(catalogCode);let stop;
 try{return await new Promise((done,fail)=>{
  // Some browsers will not pass a compiled module on, so the code goes instead.
  const send=m=>worker.postMessage({module:m,job,lanes:catalogLanes});
  signal?.addEventListener('abort',stop=()=>fail(signal.reason));
  worker.onmessage=({data})=>{if(data.again)send(bytes);else if(data.x!==undefined)progress(data.x);else if(data.error)fail(Error(data.error));else done(data.out)};
  worker.onerror=()=>fail(Error('The instrument renderer stopped unexpectedly.'));
  try{send(module)}catch{send(bytes)}
 })}finally{worker.terminate();signal?.removeEventListener('abort',stop)}
}
