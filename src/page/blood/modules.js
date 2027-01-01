// Finds the Blood modules. The piano travels inside this file. Larger ones sit beside
// the published page, so a page opened from disk asks the published site for them, as
// sample packs do. Every module is checked against the list written by blood/build.mjs,
// unpacked and compiled on first use.
const bloodList=/* @data blood/modules/manifest.json */;
const bloodSite='https://tmtvrn.github.io/MIDImancy/',bloodReady=new Map();
async function bloodPacked(name){
 const inside=document.querySelector('#blood-'+name);
 if(inside)return Uint8Array.from(atob(inside.textContent.trim()),c=>c.charCodeAt(0));
 const file='blood/modules/'+name+'.wasm.gz',bases=location.protocol==='file:'?[bloodSite]:['',bloodSite];
 for(const base of bases)try{const r=await fetch(base+file);if(r.ok)return new Uint8Array(await r.arrayBuffer())}catch{}
 throw Error('This sound module is not in the page and could not be downloaded. Connect once to use it.')
}
// {module, bytes}: compiled for the page and its workers, and the code for a browser that
// will not hand a compiled module to its audio thread.
function bloodModule(name){
 if(!bloodReady.has(name)){
  const job=(async()=>{
   const want=bloodList.modules[name];if(!want)throw Error('No sound module is named '+name+'.');
   if(typeof DecompressionStream==='undefined')throw Error('This browser cannot unpack sound modules. Update it to use them.');
   const packed=await bloodPacked(name);
   const bytes=new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
   // Pages opened from disk in some browsers have no subtle crypto. The length still catches a cut-off file.
   const sum=globalThis.crypto?.subtle?[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join(''):want.sha256;
   if(bytes.length!==want.bytes||sum!==want.sha256)throw Error('The sound module arrived damaged. Reload to try again.');
   return {module:await WebAssembly.compile(bytes),bytes}
  })();
  bloodReady.set(name,job);job.catch(()=>bloodReady.delete(name))
 }
 return bloodReady.get(name)
}
