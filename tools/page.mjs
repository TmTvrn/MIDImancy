// The shipping page in Node, for tools that work without a browser. tests/lib/page.mjs runs
// its script over a page that draws nothing. This adds what it needs to make sound: workers,
// blobs, and the files that lie beside the page. Nothing is fetched from the network.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {Worker as Thread} from 'node:worker_threads';
import {openPage} from '../tests/lib/page.mjs';
import {split} from '../tests/lib/engine.mjs';
export const root=fileURLToPath(new URL('..',import.meta.url));
const code=new Map();let count=0;
// A page worker is a script in a blob. A thread runs the same text, with the two names it talks through.
const head=`const {parentPort}=require('node:worker_threads');globalThis.postMessage=(m,give)=>parentPort.postMessage(m,give);globalThis.onmessage=null;parentPort.on('message',data=>globalThis.onmessage({data}));\n`;
class PageBlob extends Blob{constructor(parts=[],o){super(parts,o);this.parts=parts}}
class PageURL extends URL{
 static createObjectURL(blob){const url='blob:'+ ++count;code.set(url,blob);return url}
 static revokeObjectURL(url){code.delete(url)}
}
class PageWorker{
 constructor(url){
  this.thread=new Thread(head+code.get(url).parts.join(''),{eval:true});
  this.thread.on('message',data=>this.onmessage?.({data}));this.thread.on('error',e=>this.onerror?.(e))
 }
 postMessage(m,give){this.thread.postMessage(m,give)}
 terminate(){this.thread.terminate()}
}
const home='http://local.invalid/';
async function fetchBeside(from){
 const url=new URL(from,home);if(url.origin!==new URL(home).origin)throw Error('Tools do not use the network.');
 const file=path.join(root,decodeURIComponent(url.pathname));
 return fs.existsSync(file)?new Response(fs.readFileSync(file)):new Response('',{status:404})
}
export function openStudio(){
 return openPage({Blob:PageBlob,URL:PageURL,Worker:PageWorker,fetch:fetchBeside,Response,DecompressionStream,TextEncoder,AbortController,crypto,performance,setTimeout,clearTimeout,atob,Option:class{constructor(text,value){this.text=text;this.value=value}},
  navigator:{hardwareConcurrency:navigator.hardwareConcurrency},location:{protocol:'http:',href:home,search:'',hash:'',pathname:'/'}},ids=>{
  ids.engine.textContent=split('MIDImancy.html')[0];
  // Without its dialog the sample library works and draws nothing.
  ids.library=null;for(const id in ids)if(ids[id])ids[id].replaceChildren=()=>{}
 })
}
