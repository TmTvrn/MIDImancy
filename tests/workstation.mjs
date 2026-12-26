import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source=fs.readFileSync('MIDImancy.html','utf8');
const [,audio,ui]=source.split(/<script[^>]*>/).map(x=>x.split('</script>')[0]);
new vm.Script(ui);
for(let sampleRate of [44100,48000]){
 let Engine,peak=0,sum=0,last;
 const context=vm.createContext({sampleRate,registerProcessor:(n,c)=>Engine=c,AudioWorkletProcessor:class{port={postMessage(m){last=structuredClone(m)}}}});
 vm.runInContext(audio,context);
 const options=vm.runInContext(ui.slice(0,ui.indexOf('function send'))+';({notes,curves,held,auto})',context);
 const s=new Engine({processorOptions:options}),out=[[new Float32Array(128),new Float32Array(128)]];
 assert.equal(options.notes.length,518);
 assert.equal(new Set(options.notes.map(n=>n[4])).size,7);
 assert.equal(options.notes.filter(n=>n[4]===6).length,176);
 const frames=Math.round(32*60/105*sampleRate);
 const pcm=new Float32Array(2*frames);
 for(let i=0;i<frames+2048;i+=128){
  s.process([],out);for(let j=0;j<128;j++){pcm[2*(i+j)]=out[0][0][j];pcm[2*(i+j)+1]=out[0][1][j]}for(let c of out[0])for(let v of c){sum+=v*v;peak=Math.max(peak,Math.abs(v))}
 }
 assert(pcm.every(Number.isFinite));
 if(process.argv[2]&&sampleRate===48000)fs.writeFileSync(process.argv[2],pcm);
 assert(peak<1&&sum>0&&last[0]<2);
 s.port.onmessage({data:{held:[0,70,70,70,70,70]}});for(let i=0;i<64;i++)s.process([],out);
 assert(last[1][0]<.05);
 const silent=new Engine({processorOptions:{...options,mix:Array(7).fill(0)}});
 silent.process([],out);
 assert(out[0].every(channel=>channel.every(v=>v===0)));
 silent.port.onmessage({data:{mix:[1,0,0,0,0,0,0]}});
 silent.process([],out);
 assert(out[0][0].some(v=>v!==0));
 console.log({sampleRate,peak,rms:Math.sqrt(sum/(2*(frames+2048))),events:options.notes.length})
}
// Test note approval, reversible suggestions, MIDI and playback selection.
const review=vm.createContext({structuredClone,document:{getElementById(){return {addEventListener(){}}}}});
vm.runInContext(ui.slice(0,ui.indexOf('const knobs='))+ui.slice(ui.indexOf('// Identity'),ui.indexOf('window.midimancy='))+'\nrenderReview=()=>{};function paint(){}const library=[{id:"prism"}],installed=0',review);
const run=s=>vm.runInContext(s,review);
assert.equal(run('lead.length'),46);
assert.equal(run('propose(proposal()).length'),9);
assert(run('notes.every((n,i)=>!i||n[0]>=notes[i-1][0])'));
assert(run('locks.add(chosen);!revise(chosen,0,1)'));
assert.equal(run('propose([{id:chosen,ticks:200,pitch:66}]).length'),0);
assert(run('locks.clear();revise(chosen,30,1)'));
// Format 1: a conductor track, then one track per part with consistent chunk lengths.
const midi=run('midiBytes()'),smf=Buffer.from(midi);
assert.equal(smf.toString('latin1',0,4),'MThd');assert.equal(smf.readUInt16BE(8),1);assert.equal(smf.readUInt16BE(10),8);
let chunkEnd=14;for(let t=0;t<8;t++){assert.equal(smf.toString('latin1',chunkEnd,chunkEnd+4),'MTrk');chunkEnd+=8+smf.readUInt32BE(chunkEnd+4)}
assert.equal(chunkEnd,midi.length);
assert(run('source[17][2]===74 && draft[17][2]===75'));
assert(run('original=true;update();JSON.stringify(notes)===JSON.stringify(source)'));
console.log('Review tests passed');
if(process.argv[3])fs.writeFileSync(process.argv[3],run('draft=source.map(n=>n.slice());propose(proposal());midiBytes()'));
