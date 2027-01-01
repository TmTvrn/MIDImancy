// Which parts play a sampled instrument: {id, name, gain in dB} or null for each of the
// seven. The session keeps this list, never the audio. Decoded audio is kept only for
// the instruments in use.
const sampled=Array(7).fill(null),sampledZones=new Map(),sampledWatch=[];
const validSampled=a=>Array.isArray(a)&&a.length===7&&Array.from(a).every(r=>r===null||!!r&&typeof r==='object'&&
 typeof r.id==='string'&&/^[\w-]{1,64}$/.test(r.id)&&typeof r.name==='string'&&!!r.name.trim()&&r.name.length<=160&&Number.isFinite(r.gain)&&r.gain>=-24&&r.gain<=12);
const sampledSaved=()=>sampled.some(Boolean)?structuredClone(sampled):null;
// The engine's option. Shared by reference: only the audio thread needs a copy.
function sampledOption(ids=[...sampledZones.keys()]){
 // While cartridges are being tried, the lead plays the cartridge.
 const routes=sampled.map((r,k)=>r&&sampledZones.has(r.id)&&(k||trial===null)?{id:r.id,gain:r.gain}:null);
 return {routes,load:Object.fromEntries(ids.map(id=>[id,sampledZones.get(id)]))}
}
const sampledPlay=()=>sampledZones.size?{samples:sampledOption()}:{};
// The name on each arrangement row: the sampled instrument, the synth, or the part.
function nameRows(){
 partLabels.forEach((label,k)=>{
  if(modeled[k]){label.textContent=modeledName(k);return}
  const synth=k?silkBank.find(v=>v.id===silkRoutes[k])?.name:clip.parts?.[0]?.title||currentCart().name;
  label.textContent=sampled[k]?.name??synth??parts[k]
 });
 nameParts()
}
// Decode what the parts need, let go of the rest and tell the running engine.
let sampledTurn=0,sampledJob=Promise.resolve();
const syncSampled=()=>sampledJob=loadSampled();
// Waits for the instruments in use. Returns the names of those that cannot play.
async function sampledSettled(){
 let job;do{job=sampledJob;await job}while(job!==sampledJob);
 return [...new Set(sampled.filter(r=>r&&!sampledZones.has(r.id)).map(r=>r.name))]
}
async function loadSampled(){
 const turn=++sampledTurn,want=[...new Set(sampled.filter(Boolean).map(r=>r.id))],fresh=[],missing=[];
 for(const id of want)if(!sampledZones.has(id)){
  try{const zones=await sampleLibrary.zones(id);if(turn!==sampledTurn)return;sampledZones.set(id,zones);fresh.push(id)}
  catch{if(turn!==sampledTurn)return;missing.push(sampled.find(r=>r?.id===id).name)}
 }
 const unload=[...sampledZones.keys()].filter(id=>!want.includes(id));for(const id of unload)sampledZones.delete(id);
 send({samples:{...sampledOption(playedBefore(fresh)),unload}});
 nameRows();if(fresh.length)for(const f of sampledWatch)f();
 if(missing.length)$('status').textContent=missing.join(', ')+(missing.length>1?' are':' is')+' not installed on this device. Install '+(missing.length>1?'them':'it')+' from Samples. The synth plays until then.'
}
// An engine started later gets everything from mainOptions. A running one needs only what is new to it.
const engineHas=new WeakMap();
function playedBefore(ids){
 if(!node)return [];
 const has=engineHas.get(node)??new Set();engineHas.set(node,has);for(const id of [...has])if(!sampledZones.has(id))has.delete(id);
 const list=[...sampledZones.keys()].filter(id=>ids.includes(id)||!has.has(id));for(const id of list)has.add(id);return list
}
function setSampled(part,row){
 if(!Number.isInteger(part)||part<0||part>6||!validSampled(sampled.map((r,k)=>k===part?row:r)))throw Error('Invalid sampled part.');
 sampled[part]=row&&{id:row.id,name:row.name,gain:row.gain};if(row)clearModeled([part]);nameRows();return syncSampled()
}
function restoreSampled(rows){rows.forEach((r,k)=>{sampled[k]=r&&{...r}});nameRows();return syncSampled()}
function clearSampled(ks=[0,1,2,3,4,5,6]){
 clearModeled(ks);let any=false;for(const k of ks)if(sampled[k]){sampled[k]=null;any=true}
 if(any){nameRows();syncSampled()}
}
