// Reads source files by name wherever they sit under src/, so scores, tools and tests
// can run parts of the engine without the page:  source('osc','bank','voice')
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
const src=fileURLToPath(new URL('../src/',import.meta.url)),places=new Map();
for(const file of fs.readdirSync(src,{recursive:true}).filter(f=>f.endsWith('.js'))){
 const name=file.split(/[\\/]/).at(-1).slice(0,-3);
 if(places.has(name))throw Error('Two source files are named '+name+'.js');
 places.set(name,file)
}
export const source=(...names)=>names.map(name=>{
 if(!places.has(name))throw Error('No source file is named '+name+'.js');
 return fs.readFileSync(src+places.get(name),'utf8')
}).join('\n');
