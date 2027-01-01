// The stored Blood modules are the ones the manifest names, ask the host for nothing and
// carry their notices. Rebuilding them needs the compiler: node blood/build.mjs --check.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {createHash} from 'node:crypto';
import {read} from './lib/engine.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),pins=JSON.parse(read('blood/toolchain.json')),list=JSON.parse(read('blood/modules/manifest.json')),registry=JSON.parse(read('blood/modules.json'));
assert.equal(list.compiler,pins.blood.compiler);assert.equal(list.sound,pins.sound.revision);
assert.deepEqual(Object.keys(list.modules).sort(),Object.keys(registry).sort());
assert.deepEqual(fs.readdirSync('blood/modules').sort(),['manifest.json',...Object.keys(registry).map(n=>n+'.wasm.gz')].sort());
const page=read('MIDImancy.html');
for(const [name,m] of Object.entries(list.modules)){
 const packed=fs.readFileSync('blood/modules/'+name+'.wasm.gz'),code=zlib.gunzipSync(packed);
 assert.equal(packed.length,m.packed);assert.equal(sha(packed),m.packedSha256);assert.equal(code.length,m.bytes);assert.equal(sha(code),m.sha256);
 const module=new WebAssembly.Module(code),names=WebAssembly.Module.exports(module).map(e=>e.name);
 assert.deepEqual(WebAssembly.Module.imports(module),[],name+' asks the host for something');
 for(const n of ['memory','blood_alloc','blood_free'])assert(names.includes(n),name+' has no '+n);
 console.log(name,m.bytes,'bytes,',names.length,'exports')
}
// The piano, the meter and the engine's loops travel inside the page, byte for byte.
for(const name of ['piano','meter','dsp']){
 const inside=new RegExp('<script type="text/plain" id="blood-'+name+'">\\n([A-Za-z0-9+/=]+)\\n</script>').exec(page);
 assert(inside,'The page holds '+name);assert.equal(sha(Buffer.from(inside[1],'base64')),list.modules[name].packedSha256)
}
assert.match(read('LICENSES/blood-sound.txt'),/MIT License[\s\S]*Anomaly/);assert.match(read('LICENSES/blood-sound-THIRD-PARTY-NOTICES.md'),/Salamander/);
// Both texts travel in the page with the engine, because people pass the one file around.
for(const f of ['blood-sound.txt','blood-sound-THIRD-PARTY-NOTICES.md'])assert(page.includes(read('LICENSES/'+f).trim()),'The page holds '+f);
