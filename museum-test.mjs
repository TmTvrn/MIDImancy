import fs from 'node:fs';
import assert from 'node:assert/strict';
const [,engine,ui]=fs.readFileSync('MIDImancy.html','utf8').split(/<script[^>]*>/).map(x=>x.split('</script>')[0]);
const rate=48000;
const Loom=new Function('sampleRate','AudioWorkletProcessor','registerProcessor',engine+';return Loom')(rate,class{port={postMessage(){}}},()=>{});
const [song,opts,midi]=new Function('const order=(a,b)=>a[0]-b[0];'+ui.slice(ui.indexOf('function midiBytes'),ui.indexOf("$('midi').onclick"))+ui.slice(ui.indexOf('function museumScore'),ui.indexOf('// Gallery player')<0?undefined:ui.indexOf('// Gallery player'))+';let s=museumScore();return [s,museumOptions(s),midiBytes(s)]')();
assert.equal(song.bars,48);
assert.equal(song.labels.length,48);
assert(song.notes.every(n=>n.every(Number.isFinite)&&n[0]+n[1]<92160&&n[3]<128));
assert.equal(Buffer.from(midi).readUInt32BE(18),midi.length-22);
const proc=new Loom({processorOptions:opts}),block=[[new Float32Array(128),new Float32Array(128)]];
const out=process.argv[2],buf=new Float32Array(256);
if(out)fs.writeFileSync('Flight.mid',midi);
const fd=out&&fs.openSync(out,'w');
let peak=0,sum=0;
for(let frame=0;frame<(out?120:5)*rate;frame+=128){
 proc.process([],block);
 for(let j=0;j<128;j++)for(let c=0;c<2;c++){
  const v=buf[2*j+c]=block[0][c][j];sum+=v*v;peak=Math.max(peak,Math.abs(v))
 }
 if(fd)fs.writeSync(fd,buf)
}
console.log(song.notes.length,peak,Math.sqrt(sum/(rate*(out?240:10))));
assert(peak<.92&&sum>10);
if(fd)fs.closeSync(fd);
proc.port.onmessage({data:{seek:120}});
assert.equal(proc.beat,120);

// Check transport messages against the same DOM stubs used by the editor tests.
const stubs=fs.readFileSync('handoff-test.mjs','utf8');
const setup=stubs.slice(stubs.indexOf('const el='),stubs.indexOf('vm.runInNewContext'));
const {ids,sandbox}=new Function('source',setup+';return {ids,sandbox}')(fs.readFileSync('MIDImancy.html','utf8'));
const tabs=[],messages=[];
ids.chapters.append=el=>tabs.push(el);
ids.gallery.showModal=()=>{ids.gallery.open=true};
ids.wildlife.checked=true;
Object.assign(sandbox,{Blob,URL,AudioContext:class{
 audioWorklet={addModule:async()=>{}};
 async resume(){this.state='running'}
 async suspend(){this.state='suspended'}
 close(){this.state='closed'}
},AudioWorkletNode:class{
 port={postMessage:m=>messages.push(m)};
 connect(){}
 disconnect(){}
}});
const vm=await import('node:vm');
vm.runInNewContext(ui,sandbox);
await ids.museum.onclick();
assert(ids.gallery.open);
assert.equal(tabs.length,9);
await ids.songPlay.onclick();
assert.match(ids.songPlay.textContent,/Pause/);
tabs[5].onclick();
assert.equal(messages.at(-1).seek,120);
assert.equal(ids.songChord.textContent,'G6/9');
ids.wildlife.checked=false;
ids.wildlife.onchange();
assert.equal(messages.at(-1).mix[7],0);
await ids.songPlay.onclick();
assert.match(ids.songPlay.textContent,/Play/);
ids.songReset.onclick();
assert.equal(messages.at(-1).seek,0);
ids.gallery.onclose();
assert(messages.at(-1).dispose);
console.log('Title theme controls passed');
