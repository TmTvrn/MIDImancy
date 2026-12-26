// Reproduce the 40-second showcase and optionally write its stereo WAV.
import {make,render,split,pageValue} from './lib/engine.mjs';
import {openPage} from './lib/page.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const {ui,instantiate,rate}=make();
const options=pageValue(ui,'astralShow({})');
const frames=rate*40;
assert.equal(options.duration*60/options.bpm,40);
const proc=instantiate(options);
const {data,peak,ms,high,width,rms}=render(proc,frames);
console.log({peak,ms,high,width,rms,steals:proc.silk.steals});
assert.equal(proc.silk.steals,0);
assert(data.every(Number.isFinite)&&peak<.92&&rms>.05&&width>.08);
assert(data.subarray(-960).every(x=>Math.abs(x)<.003));
if(process.argv[2]){
 const createLoom=new Function(split('MIDImancy.html')[0]+';return createLoom')();
 const bytes=Buffer.from(await openPage({createLoom,setTimeout}).ctx.silkWave(options));
 assert.equal(bytes.length,44+frames*6);
 for(let i=0;i<data.length;i++){
  const fade=Math.min(1,(frames-1-(i>>1))/(.025*rate));
  assert.equal(bytes.readIntLE(44+3*i,3),Math.round(data[i]*8388607*fade)||0);
 }
 fs.writeFileSync(process.argv[2],bytes);
}
