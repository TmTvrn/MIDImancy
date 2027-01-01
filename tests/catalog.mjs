// The catalog module: every blood-sound instrument, drum kit and room as an offline part.
//   node tests/catalog.mjs --list    writes src/page/blood/catalog.json from the module
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {source} from '../tools/source.mjs';
import {make,render} from './lib/engine.mjs';
import {openPage} from './lib/page.mjs';
const root=fileURLToPath(new URL('..',import.meta.url)),file=root+'src/page/blood/catalog.json';
const {createCatalog}=new Function(source('blood','catalog').replace(/\/\* @data .*? \*\//,'null')+';return {createCatalog}')();
const module=new WebAssembly.Module(zlib.gunzipSync(fs.readFileSync(root+'blood/modules/catalog.wasm.gz')));
const catalog=createCatalog(module),{list}=catalog,text='{\n'+Object.entries(list).map(([k,v])=>JSON.stringify(k)+':[\n'+v.map(x=>JSON.stringify(x)).join(',\n')+'\n]').join(',\n')+'\n}\n';
if(process.argv.includes('--list'))fs.writeFileSync(file,text);
// The page shows its stored list before the module has loaded, so the two must agree.
assert.equal(fs.readFileSync(file,'utf8'),text,'Run node tests/catalog.mjs --list');
assert.deepEqual([list.instruments.length,list.kits.length,list.rooms.length],[74,9,7]);
const peak=o=>{let p=0;for(const d of [o.left,o.right])for(const x of d)p=Math.max(p,Math.abs(x));return p};
const first=(o,level)=>{for(let i=0;i<o.frames;i++)if(Math.abs(o.left[i])>level||Math.abs(o.right[i])>level)return i;return o.frames};
const sounds=(name,o,at,late)=>{
 const p=peak(o),on=first(o,1e-5)-at;assert(p>.01&&p<1,name+' peaks at '+p.toFixed(3));
 assert(on>=-12&&on<=late,name+' starts '+on+' frames from its note')
};
// Every instrument and kit: heard, under full scale, and on time at both rates. The bowed
// section and the brass answer up to 6.2 ms after the note, the others within one block.
for(const [i,e] of list.instruments.entries()){
 const rate=i&1?44100:48000,slow={chamber_strings:300,brass_section:200,brushed_piano:160}[e.id]??128;
 const o=catalog.render({instrument:e.id,rate,dry:true,tail:.1,notes:[{at:.01,length:.2,key:e.home,velocity:.9}]});
 sounds(e.id,o,Math.round(.01*rate),slow);assert.deepEqual(o.unsupported,[])
}
for(const [i,k] of list.kits.entries()){
 const rate=i&1?44100:48000,o=catalog.render({kit:k.id,rate,tail:.2,notes:[36,38,42,49].map(key=>({at:.01,key,velocity:1}))});
 sounds(k.id,o,Math.round(.01*rate),128)
}
// The same job gives the same samples, in a fresh module too, and stopping it sooner only cuts it.
const line={instrument:'solo_violin',rate:44100,seed:7,notes:[67,69,71].map((key,i)=>({at:i*.2,length:.2,key,velocity:.7})),lanes:{dynamics:[{at:0,value:.4},{at:.1,value:1,over:.3}]},tail:.2};
const whole=catalog.render(line),again=createCatalog(module).render(line),begun=catalog.render({...line,duration:.7});
assert.deepEqual(whole,again);assert.deepEqual(begun.left,whole.left.subarray(0,begun.frames));
assert.equal(catalog.render(line,x=>x<.3),null,'A render can be stopped');
// Samples and seconds say the same thing, and time can start before the first note.
const late=catalog.render({instrument:'rhodes_mk1',rate:48000,unit:'samples',before:4800,tail:4800,notes:[{at:0,length:9600,key:60}]});
assert.equal(late.frames,19200);assert(Math.abs(first(late,1e-5)-4800)<64);
// Pitch, by how well the sound repeats at the period it should have, and a bend of two semitones.
const cents=(o,hz,from=.35,to=.75)=>{
 const a=Math.round(from*o.rate),n=Math.round((to-from)*o.rate),x=o.left.subarray(a,a+n);let best=-1,at=0;
 const match=lag=>{const k=Math.floor(lag),f=lag-k;let s=0,p=0,q=0;for(let i=0;i<n-k-1;i++){const y=x[i+k]*(1-f)+x[i+k+1]*f;s+=x[i]*y;p+=x[i]*x[i];q+=y*y}return s/Math.sqrt(p*q)};
 for(let c=-60;c<=60;c+=2){const m=match(4*o.rate/hz*2**(-c/1200));if(m>best){best=m;at=c}}return at
};
for(const [instrument,key] of [['concert_flute',72],['bowed_cello',50],['trumpet',65],['jazz_grand',60],['pipe_organ',60],['glass',60],['nylon_guitar',52]])for(const rate of [44100,48000]){
 const o=catalog.render({instrument,rate,dry:true,tail:0,notes:[{at:0,length:.8,key,velocity:.6}]}),off=cents(o,440*2**((key-69)/12));
 assert(Math.abs(off)<=14,instrument+' is '+off+' cents out at '+rate)
}
const bent=catalog.render({instrument:'nylon_guitar',dry:true,tail:0,notes:[{at:0,length:.8,key:52}],lanes:{bend:[{at:0,value:2}]}});
assert(Math.abs(cents(bent,440*2**((54-69)/12)))<=14);
// A note's own fall must not reach the next note on its key, and a note that rings on follows the bend.
const fell=catalog.render({instrument:'nylon_guitar',dry:true,tail:.2,notes:[{at:0,length:.5,key:60,articulation:'fall'},{at:.5,length:.6,key:60}],lanes:{bend:[{at:0,value:0},{at:.1,value:.01,over:3}]}});
assert(Math.abs(cents(fell,440*2**((60-69)/12),.6,.9))<=14);
const ringing=catalog.render({instrument:'vibraphone',dry:true,duration:2,notes:[{at:0,length:.2,key:60}],lanes:{sustain:[{at:0,value:1}],bend:[{at:1.2,value:2}]}});
assert(Math.abs(cents(ringing,440*2**((62-69)/12),1.5,1.9))<=14);
// Overlapping staccato notes are shortened once: the first lasts .45 of its written second.
const short=catalog.render({instrument:'trumpet',dry:true,tail:0,notes:[60,64].map((key,i)=>({at:i*.46,length:1,key,articulation:'staccato'}))});
assert(peak({left:short.left.subarray(.36*48000,.42*48000),right:[]})>.01,'Staccato was applied twice');
// A pedal move far longer than the part costs nothing, and an unreadable point is reported.
const points=catalog.render({instrument:'jazz_grand',dry:true,tail:0,notes:[{at:0,length:.1,key:60}],lanes:{sustain:[{at:-1e7,value:.5,over:1e7},{at:0,value:1,over:1e9},{value:1}]}});
assert(catalog.bytes<1e8);assert.deepEqual(points.unsupported,[{lane:'sustain',point:2,type:'point'}]);
// What an instrument cannot do comes back with its note or lane.
const odd=catalog.render({instrument:'jazz_grand',dry:true,tail:0,notes:[{at:0,length:.1,key:60,articulation:'fall'},{at:.1,length:.1,key:61.5},{at:.1,length:-1,key:60},{at:0,length:.1,key:12,articulation:'yodel'}],lanes:{bend:[{at:0,value:1}],growl:[{at:0,value:1}]}});
assert.deepEqual(odd.unsupported.map(u=>[u.lane??u.note,u.type]),[['bend','lane'],['growl','lane'],[0,'articulation'],[1,'fraction'],[2,'note'],[3,'articulation'],[3,'range']]);
assert.deepEqual(catalog.render({kit:'jazz_brush',tail:.1,notes:[{at:0,key:71},{at:0,key:67},{at:0,piece:'gong'}]}).unsupported.map(u=>[u.note,u.type]),[[0,'key'],[1,'stand-in']]);
// A chord on a wind instrument plays as written, in place of a solo line.
assert.deepEqual(catalog.render({instrument:'trumpet',dry:true,tail:0,notes:[60,64,67].map(key=>({at:0,length:.2,key,articulation:'trill'}))}).unsupported.map(u=>u.type),['articulation','articulation','articulation']);
// Rooms return the wet sound alone: never the dry click, then a tail on both sides.
const click=Float32Array.from({length:64},(_,i)=>i?0:1);
for(const [i,r] of list.rooms.entries()){
 const rate=i&1?44100:48000,o=catalog.render({room:r.id,rate,left:click,right:click,tail:.4});let early=0,all=0;
 for(let j=0;j<o.frames;j++){const e=o.left[j]**2;all+=e;if(j<8)early+=e}
 assert(all>.1&&all<4&&early<.02*all&&peak({left:o.right,right:o.right})>.02,r.id+' '+all+' '+early)
}
// With trim a part ends when it has died away, and one that still rings is faded.
const gone=catalog.render({instrument:'analog_sub',dry:true,trim:true,duration:9,notes:[{at:0,length:.3,key:43}]}),cut=catalog.render({instrument:'concert_harp',trim:true,duration:1.5,notes:[{at:0,length:.3,key:48}]});
assert(gone.frames<4*48000&&gone.left.length===gone.frames&&Math.abs(gone.left.at(-1))<1e-5);assert(cut.frames===72000&&cut.left.at(-1)===0&&peak({left:cut.left.subarray(40000,48000),right:[]})>1e-3);
// A part of the arrangement: the page's own job, rendered and played by the engine. The synth
// under it is silent, its first note comes in with the synth's, and its tail rings on after the loop.
const {run}=openPage(),near=(a,b,e)=>Math.abs(a-b)<=e;
for(const rate of [44100,48000])for(const [part,id] of [[0,'nylon_guitar'],[6,'electronic']]){
 run(`modeled.fill(null);modeled[${part}]=freshRow("${id}")`);const {ids,...job}=JSON.parse(JSON.stringify(run(`renderedJob(${part})`)));
 const stem=catalog.render({...job,rate,dry:true}),{instantiate,opts}=make(rate),notes=opts.notes.filter(n=>n[4]===part),flat=[50,75,70,80,100,0],options={raw:true,notes,auto:false,held:flat,curves:flat.map(x=>[[0,x],[32,x]])};
 const heard=(data,from,level)=>{for(let i=from;i<data.length/2;i++)if(Math.abs(data[2*i])>level||Math.abs(data[2*i+1])>level)return i;return -1};
 const synth=heard(render(instantiate(options),rate).data,0,1e-4),loop=32*60/105*rate,two=render(instantiate({...options,stems:{[part]:{...stem,gain:0}}}),Math.round(loop+2*rate)).data;
 assert(near(heard(two,0,1e-4),synth,.001*rate),id+' starts '+(heard(two,0,1e-4)-synth)+' frames from the synth');
 const quiet=render(instantiate({...options,stems:{[part]:{left:new Float32Array(stem.frames),right:new Float32Array(stem.frames),rate,gain:0}}}),rate);assert.equal(quiet.peak,0,'The synth stays silent under a stem');
 // Around the seam the sound is the stem's tail plus its start, to within the rounding of the loop point.
 let worst=0;for(let i=-2000;i<rate;i++){const at=Math.round(loop)+i,want=(stem.left[at]??0)+(i>=0?stem.left[i]:0);worst=Math.max(worst,Math.abs(two[2*at]-want))}
 let step=0,own=0;for(let i=1;i<two.length/2;i++){const d=Math.abs(two[2*i]-two[2*i-2]);if(near(i,loop,3))step=Math.max(step,d);else own=Math.max(own,d)}
 assert(worst<.35*own&&step<own,id+' seam '+worst+' '+step+' '+own)
}
assert.throws(()=>catalog.render({instrument:'kazoo',notes:[]}),/kazoo/);assert.throws(()=>catalog.render({instrument:'glass',duration:0}),/empty/);
console.log('74 instruments, 9 kits and 7 rooms,',(catalog.bytes/1e6).toFixed(0),'MB of module memory at the end');
