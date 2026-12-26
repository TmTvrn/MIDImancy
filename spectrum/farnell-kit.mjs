// Assemble local Pd takes as eight equal pads. No reference audio is bundled.
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {make,read,render} from '../tests/lib/engine.mjs';
import assert from 'node:assert/strict';

const dir=fileURLToPath(new URL('../renders/Farnell/',import.meta.url));
const bank=new Function(read('src/shared/bank.js')+';return silkBank')();
const {productionScore,packSlice,unpackSlice,readProduction}=new Function(read('src/shared/bank.js')+read('src/page/produce/sequence.js')+
 ';return {productionScore,packSlice,unpackSlice,readProduction}')();
const settings=Object.fromEntries(bank.map(p=>[p.id,p.settings]));
const p=productionScore(settings,true);
const rate=48000,size=rate*.8;
const left=new Float32Array(size*8),right=new Float32Array(size*8);
const pads=['Cricket','Cicada','Chorus','Bird','Fledgling','Alloy','Embers','Steam'];
const durations=[.25,.16,.52,.73,.36,.24,.28,.73];
pads.forEach((name,k)=>{
 const raw=execFileSync('ffmpeg',['-v','error','-i',dir+name+'.wav','-ar','48000','-af','pan=mono|c0=0.5*c0+0.5*c1','-f','f32le','-']);
 const data=new Float32Array(raw.buffer,raw.byteOffset,raw.length/4);
 const count=Math.round(rate*durations[k]);
 const peak=data.subarray(0,count).reduce((m,x)=>Math.max(m,Math.abs(x)),0);
 assert(peak>.001&&peak<.65,name);
 for(let i=0;i<count;i++){
  const decay=k===5||k===6?Math.exp(-5*i/count):1;
  const value=.76*data[i]/peak*decay*Math.min(1,i/150,(count-i)/1800);
  left[k*size+i]=right[k*size+i]=value
 }
});
p.bpm=102;p.instruments=['spring','sirocco'];p.swing=.24;p.human=.15;
p.fx.phaser=.13;p.fx.crunch=.04;p.space.beats=.75;p.space.delay=.32;
p.space.feedback=.38;p.space.hall=.31;p.space.room=.23;
function hit(row,i,v,n,length=1){
 p.rows[row][i]=v;p.pitch[row][i]=n;p.length[row][i]=length
}
// Two calls, the second descending. Keep the upper percussion out of their way.
for(const [i,r,n,v] of [[0,4,48,76],[6,1,50,89],[9,2,54,74],[11,1,57,65],[14,5,50,68],
 [17,6,47,65],[19,7,54,57],[21,3,48,97],[25,1,54,95],[27,1,59,58],[30,8,52,106],
 [32,4,45,71],[38,5,42,74],[41,1,52,87],[43,2,45,79],[46,3,54,81],
 [49,6,42,71],[51,7,49,55],[54,1,53,76],[57,5,46,75],[60,8,50,119]]){
 hit(6,i,v,n);p.region[i]=r;
 if(r===4||r===5)p.automation.throw[i]=.72
}
for(let i=0;i<64;i+=16){
 hit(0,i,69,38);hit(0,i+10,51,38);
 hit(1,i+2,68,38,3);hit(1,i+9,55,i===48?36:33,2);
 hit(4,i,44,[50,48,46,48][i/16],14);p.color[i]=[15,16,16,14][i/16]
}
for(const [i,n] of [[5,69],[8,72],[13,76],[22,74],[26,69],[29,65],[37,67],[40,69],[45,72],[53,65],[58,64],[62,62]])
 hit(3,i,61,n,2);
const json=JSON.stringify({...p,sample:packSlice({left,right,rate})});
const raw=JSON.parse(json),project=readProduction(raw,bank),sample=unpackSlice(raw.sample);
assert.deepEqual(project,p);
const {instantiate}=make(rate);
const out=render(instantiate({production:project,sample,once:true}),Math.round(rate*(240*p.bars/p.bpm+2)));
assert(out.data.every(Number.isFinite)&&out.peak<.94&&out.rms>.01);
writeFileSync(dir+'Night-Garden.json',json);
execFileSync('ffmpeg',['-v','error','-y','-f','f32le','-ar','48000','-ac','2','-i','pipe:0',
 '-af','afade=t=out:st=10.4:d=1','-c:a','pcm_s24le',dir+'Night-Garden.wav'],{input:Buffer.from(out.data.buffer)});
console.log('Night Garden',out.peak,out.rms)
