// A stored Blood module, compiled, for tests and tools that run outside the page.
import fs from 'node:fs';
import zlib from 'node:zlib';
export const bloodModule=name=>new WebAssembly.Module(zlib.gunzipSync(fs.readFileSync(new URL('../../blood/modules/'+name+'.wasm.gz',import.meta.url))));
