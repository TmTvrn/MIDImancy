// Exercise the shipping production transport in memory. No media files written.
import assert from 'node:assert/strict';
import {make,read,render,send,split} from './lib/engine.mjs';
const [dsp]=split('MIDImancy.html');
const {syllables}=new Function('AudioWorkletProcessor','sampleRate','registerProcessor',dsp+';return Loom')(class{},48000,()=>{});
const {productionScore,readProduction,packSlice,unpackSlice,laneRender}=new Function(read('src/shared/bank.js')+read('src/page/produce/sequence.js')+';return {productionScore,readProduction,packSlice,unpackSlice,laneRender}')();
const bank=new Function(read('src/shared/bank.js')+';return silkBank')();
const settings=Object.fromEntries(bank.map(({id,settings})=>[id,settings]));
assert.deepEqual(syllables('Hello world'),syllables('/h ax / l oh / w er l d'));
assert.equal(syllables('Under the river').length,5);
assert.deepEqual(syllables('/constructor /__proto__ /xx'),[]);
const p=productionScore(settings),json=JSON.stringify(p);
assert.deepEqual(readProduction(JSON.parse(json),bank),p);
for(const bad of [{bars:9},{bpm:0},{instruments:['bad','halo']},{words:[]},{slice:{...p.slice,start:1}},{rows:[]}])
 assert.throws(()=>readProduction({...p,...bad},bank));
// Versions travel with a project. Older projects have none, and unknown ones are refused.
assert.deepEqual(readProduction(JSON.parse(JSON.stringify(productionScore(settings,false,{cedar:3}))),bank).forms,{cedar:3});
for(const forms of [{cedar:4},{opal:1},{nobody:0},[],null])assert.throws(()=>readProduction({...p,forms},bank));
const legacy=JSON.parse(json);
delete legacy.forms;assert.deepEqual(readProduction(legacy,bank).forms,{});
delete legacy.region;
assert.deepEqual(readProduction(legacy,bank).region,Array(128).fill(0));
const retired=JSON.parse(json);
retired.instruments=['brook','aether'];
retired.settings.brook=[41,42,43,44,45,46,47,48];delete retired.settings.cedar;
retired.settings.aether=[51,52,53,54,55,56,57,58];delete retired.settings.nacre;
const migrated=readProduction(retired,bank);
assert.deepEqual(migrated.instruments,['cedar','nacre']);
assert.deepEqual(migrated.settings.cedar,[41,42,43,44,45,46,47,48]);
assert.deepEqual(migrated.settings.nacre,[51,52,53,54,55,56,57,58]);
for(const badSettings of [null,[],42])assert.throws(()=>readProduction({...p,settings:badSettings},bank));
for(const v of [-1,1.5,9])assert.throws(()=>readProduction({...p,region:Array(128).fill(v)},bank));
const clip={rate:48000,left:new Float32Array([.01,0,-.75,1]),right:new Float32Array([-.12,.13,.12,.15])};
const restored=unpackSlice(packSlice(clip));
assert(Math.abs(restored.left[2]+.75)<.00002&&Math.abs(restored.right[0]+.12)<.00002);
assert.throws(()=>unpackSlice({rate:1,data:'a'}));
for(const rate of [44100,48000,96000]){
 const {instantiate}=make(rate);
 const start=(production,sample)=>instantiate({production,sample});
 const blank=productionScore(settings,true);
 // The melody of the seed on a muted string is not the one on an open string.
 if(rate===48000){const play=forms=>render(start(productionScore(settings,false,forms)),rate*3).data;assert.notDeepEqual(play({cedar:3}),play({}))}
 // Region 3 of the middle half spans [6/16,7/16) of the sample.
 const pads=productionScore(settings,true);
 pads.slice.start=.25;pads.slice.end=.75;pads.slice.reverse=true;
 pads.rows[6][0]=100;pads.region[0]=3;
 const samples=new Float32Array(16000).fill(.3);
 samples.fill(0,6000,7000);
 const sliced=start(pads,{left:samples,rate});
 assert.equal(render(sliced,4096).peak,0);
 pads.region[0]=4;
 assert(render(start(pads,{left:samples,rate}),4096).peak>.005);
 // One-shot WAV tail must not wrap bar-1 throw automation back onto decaying audio.
 const tailBase=productionScore(settings,true);
 tailBase.bars=1;tailBase.rows[3][12]=100;tailBase.length[3][12]=4;
 const tailWithBar1Throw=structuredClone(tailBase);
 tailWithBar1Throw.automation.throw[2]=.95;
 const tailFrames=Math.round(rate*(240/tailBase.bpm+2));
 const tailProc=instantiate({production:tailWithBar1Throw,once:true});
 const withThrow=render(tailProc,tailFrames).data;
 const withoutThrow=render(instantiate({production:tailBase,once:true}),tailFrames).data;
 let tailDiff=0;
 for(let i=0;i<withThrow.length;i++)tailDiff=Math.max(tailDiff,Math.abs(withThrow[i]-withoutThrow[i]));
 assert.equal(tailDiff,0);
 assert.equal(tailProc.production.throw,0);
 const solo={...p,mute:p.mute.map((_,i)=>i!==5)};
 const silent=render(start(blank),rate/2);
 assert.equal(silent.peak,0);
 const voice=render(start(solo),rate*2);
 assert(voice.rms>.005&&voice.peak<.9&&voice.data.every(Number.isFinite));
 const noWords=render(start({...solo,words:''}),rate/4);
 assert(noWords.data.every(Number.isFinite)&&noWords.peak===0);
 const changed=render(start({...solo,words:'/sh aa / f oo'}),rate/2);
 assert.notDeepEqual(voice.data.subarray(0,rate),changed.data);
 const deck=start(blank,restored);
 blank.rows[6][0]=90;
 send(deck,{production:{...blank,bpm:120}});
 assert.equal(deck.production.silk.bpm,120);
 assert.equal(deck.production.low.beat,rate/2);
 assert(render(deck,Math.ceil(rate*.02)).peak>0);
 const mix=start(p),steps=[];
 mix.port.postMessage=x=>steps.push(x);
 const bars=render(mix,Math.round(rate*(p.bars*240/p.bpm+.05)));
 assert(bars.data.every(Number.isFinite)&&bars.rms>.02&&bars.peak<=.95);
 assert.deepEqual(steps,Array.from({length:65},(_,i)=>i%64));
 const take=instantiate({production:p,once:true});
 const pass=render(take,Math.round(rate*(p.bars*240/p.bpm+3)));
 assert.deepEqual(pass.data.subarray(0,rate*2),bars.data.subarray(0,rate*2));
 assert(Math.max(...pass.data.subarray(-4000).map(Math.abs))<.05);
 // A slider move must not recompile the score, and hits must reuse their buffers.
 const live=start(structuredClone(p),restored),P=live.production,events=P.clock.events,ends=P.voice.ends;
 assert.equal(P.builds,1);
 const moved=structuredClone(p);moved.voice.formant=31;moved.fx={...moved.fx};moved.mute[2]=true;
 send(live,{production:moved});
 assert.equal(P.builds,1);assert.equal(P.clock.events,events);assert.equal(P.config.voice.formant,31);
 const args=new Set;
 for(const [o,k] of [[P.kit,'hit'],[P.silk,'note'],[P.deck,'trigger']]){
  const f=o[k];o[k]=function(x,...rest){args.add(x);return f.call(this,x,...rest)}
 }
 moved.mute[2]=false;moved.rows[6][0]=90;
 send(live,{production:moved});assert.equal(P.builds,2);
 render(live,rate*2);
 assert.deepEqual([...args].sort(),[P.drum,P.key,P.cut].sort());assert.equal(P.voice.ends,ends);
 send(live,{production:{...structuredClone(moved),words:'/sh aa'}});assert.equal(P.builds,3);
 send(mix,{dispose:true});assert.equal(mix.process([],[[new Float32Array(128),new Float32Array(128)]]),false);
 console.log(rate,'voice RMS',voice.rms.toFixed(3),'mix peak',bars.peak.toFixed(3),'loop, slice, tail and stop passed')
}
// A sampled instrument takes over its lane and only its lane, live or from the start.
{
 const {instantiate}=make(),R=48000,tone=Int16Array.from({length:R*2},(_,i)=>9000*Math.sin(2*Math.PI*261.63*i/R)),zones=[{root:60,sampleRate:R,data:[tone],ampRelease:.05}];
 const row=[null,{id:'pack-t',name:'Tone'},null],q={...structuredClone(p),samples:row},load={load:{'pack-t':zones}};
 assert.deepEqual(readProduction(JSON.parse(JSON.stringify(q)),bank).samples,row);assert(!('samples' in readProduction({...q,samples:[null,null,null]},bank)));
 for(const samples of [[],[1,null,null],[{id:'a b',name:'x'},null,null],[{id:'a',name:''},null,null]])assert.throws(()=>readProduction({...q,samples},bank));
 const only=k=>p.mute.map((_,i)=>i!==k),run=o=>render(instantiate(o),R*7).data,synth=mute=>run({production:{...p,mute}});
 assert.deepEqual(run({production:{...q,mute:only(3)}}),synth(only(3)),'the synth plays until the audio is here');
 const x=run({production:{...q,mute:only(3)},samples:load});assert.notDeepEqual(x,synth(only(3)));assert(x.every(Number.isFinite)&&x.some(v=>Math.abs(v)>.01));
 assert.deepEqual(run({production:{...q,mute:only(4)},samples:load}),synth(only(4)),'other lanes keep the synth');
 const e=instantiate({production:{...q,mute:only(3)}});send(e,{production:{...q,mute:only(3)},samples:load});assert.deepEqual(render(e,R*7).data,x);
 send(e,{production:{...p,mute:only(3)}});render(e,R*4);assert.equal(e.production.players.sampler.count,0);
 console.log('Sampled lanes passed.')
}
// Rendered lanes: the job keeps the synth's timing, and the stem takes over its lane alone.
{
 const {instantiate}=make(),R=48000,Timeline=Object.getPrototypeOf(instantiate()).constructor.StepTimeline,q={...structuredClone(p),rendered:['electronic',null,'vibraphone']};
 assert.deepEqual(readProduction(JSON.parse(JSON.stringify(q)),bank).rendered,q.rendered);assert(!('rendered' in readProduction(p,bank)));
 for(const rendered of [[],[1,null,null],['a b',null,null]])assert.throws(()=>readProduction({...q,rendered},bank));
 assert.throws(()=>readProduction({...q,samples:[{id:'a',name:'x'},null,null]},bank));
 const clock=new Timeline(q,R),kit=laneRender(q,0,Timeline,R),chords=laneRender(q,2,Timeline,R);
 assert.deepEqual(kit.notes.map(n=>n.at),clock.events.filter(e=>e.row===2).map(e=>e.frame));assert(kit.kit==='electronic'&&chords.instrument==='vibraphone');
 assert.deepEqual(chords.notes.slice(0,3).map(n=>n.key-chords.notes[0].key),[0,7,15]);
 const only=k=>p.mute.map((_,i)=>i!==k),one=(production,stems)=>instantiate({production,once:true,...stems&&{stems}}),loop=clock.frames;
 const ramp=new Float32Array(loop+R).fill(.1),stems={3:{left:ramp,right:ramp,rate:R,gain:0}},nothing={3:{left:new Float32Array(9),right:new Float32Array(9),rate:R,gain:0}};
 assert.equal(render(one({...p,mute:only(3)},nothing),R*4).peak,0,'the synth rests under a stem');
 const plain=render(one({...p,mute:only(4)}),R*4).data;assert(render(one({...p,mute:only(4)},stems),R*4).data.every((x,i)=>x===plain[i]),'a muted stem is silent');
 // Two passes overlap after the loop, for as long as the tail rings.
 const e=instantiate({production:{...p,bars:1,mute:only(3)}}),P=e.production,sum=[];send(e,{stems});
 const short=P.clock.frames,hear=()=>{P.lay(128);sum.push(...P.stemL);P.frame+=128;if(P.frame>=short)P.frame-=short};while(sum.length<short+4000)hear();
 assert(Math.abs(sum[short-100]-.1)<1e-6&&Math.abs(sum[short+100]-.2)<1e-6,'the tail rings over the next pass');
 send(e,{stems:{3:null}});assert(!P.stems.rows[3]);assert(render(e,R*3).peak>.01,'the synth has the lane again');
 console.log('Rendered lanes passed.')
}
