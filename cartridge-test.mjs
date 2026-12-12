import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const [,engine,ui]=fs.readFileSync('MIDImancy.html','utf8').split(/<script[^>]*>/).map(s=>s.split('</script>')[0]);
const rate=48000;
let Loom;
const env=vm.createContext({sampleRate:rate,AudioWorkletProcessor:class{port={postMessage(){}}},registerProcessor:(_,ctor)=>Loom=ctor});
vm.runInContext(engine,env);
const options=vm.runInContext(ui.slice(0,ui.indexOf('function send'))+';({notes:notes.filter(n=>n[4]===0&&n[0]<1920),curves,held:curves.map(c=>c[0][1]),auto:false})',env);
const chunks=[];
for(const tone of ['prism','glass','bell','pulse']){
 const proc=new Loom({processorOptions:{...options,tone}});
 const data=new Float32Array(2*rate*3),block=[[new Float32Array(128),new Float32Array(128)]];
 let sum=0,peak=0;
 for(let f=0;f<rate*2.65;f+=128){
  proc.process([],block);
  for(let j=0;j<128;j++)for(let c=0;c<2;c++){
   const gain=.88*Math.min(1,Math.max(0,(2.65-(f+j)/rate)/.33));
   const v=data[(f+j)*2+c]=gain*block[0][c][j];
   sum+=v*v;peak=Math.max(peak,Math.abs(v));
  }
 }
 const rms=Math.sqrt(sum/data.length);
 assert(rms>.01&&peak<.9);
 assert(chunks.every(other=>!other.equals(Buffer.from(data.buffer))));
 chunks.push(Buffer.from(data.buffer));
 console.log(tone,{peak,rms});
 proc.port.onmessage({data:{dispose:true}});
 assert.equal(proc.process([],block),false)
}
if(process.argv[2])fs.writeFileSync(process.argv[2],Buffer.concat(chunks));
