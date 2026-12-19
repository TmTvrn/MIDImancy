// Exercise the shipping audio processor. Optional listening file uses the same dry notes.
import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {make,render,save,send} from './engine.mjs';

const names=['spring','sirocco','pewter','mistral','cedar','lumen'];
for(const rate of [44100,48000,96000]){
 const {instantiate,ui}=make(rate);
 const options=new Function(ui.slice(0,ui.indexOf('function send'))+';return silkOptions')();
 const models={spring:['mist','pool'],sirocco:['open','stopped'],mistral:['open','stopped'],
  lumen:['crystal','ceramic','metal'],velour:['soft','hard']};
 for(const [id,choices] of Object.entries(models)){
  const recordings=[];
  for(const model of [undefined,...choices]){
   const e=instantiate(options([],100,32,{effect:false,models:{[id]:model}},false));
   send(e,{on:{id,pitch:57,velocity:90,key:1}});
   const voice=e.silk.voices.find(v=>v.key===1);
   send(e,{silk:{models:{}}});
   assert.equal(voice.model,model);
   const hit=render(e,Math.floor(rate*.4));
   assert(hit.data.every(Number.isFinite)&&hit.peak>.01&&hit.peak<.95,id);
   for(const prior of recordings){
    let delta=0;
    for(let i=0;i<prior.length;i++)delta+=(prior[i]-hit.data[i])**2;
    assert(delta/prior.length>1e-7,id+' '+model+' should be distinct')
   }
   recordings.push(hit.data);
   if(id==='spring'&&model)assert(voice.dropIndex>0);
   if(id==='lumen')assert.equal(voice.partials[0],220/rate);
  }
 }
 // A fifth or octave drives a held string. A semitone and a released
 // string must receive no energy from the new key.
 for(const gap of [1,7,12,19]){
  const e=instantiate(options([],100,32,{models:{velour:'hard'}},false));
  const key=(key,pitch)=>send(e,{on:{id:'velour',pitch,velocity:90,key}});
  key(1,48);render(e,1024);
  const held=e.silk.voices.find(v=>v.key===1);
  key(2,48+gap);
  assert.equal(held.modes[0]>0,gap!==1);
  send(e,{off:1});
  const before=held.modes[0];key(3,60);
  assert.equal(held.modes[0],before)
 }
 // Body changes affect new strikes only, including during a roll.
 const ratios={shell:1.47,wood:4,bronze:6.56/3.56,glass:5.3225/2.3225};
 for(const [pewterBody,second] of Object.entries(ratios)){
  const engine=instantiate(options([],100,32,{effect:false,pewterBody},false));
  const strike=key=>send(engine,{on:{id:'pewter',pitch:69,velocity:89,key}});
  strike(1);
  const first=engine.silk.voices.find(v=>v.key===1);
  assert.equal(first.partials[0],440/rate);
  assert(Math.abs(first.partials[1]*rate-440*second)<1e-8);
  const next=pewterBody==='wood'?'glass':'wood';
  send(engine,{silk:{pewterBody:next}});
  strike(2);
  const other=engine.silk.voices.find(v=>v.key===2);
  assert(Math.abs(other.partials[1]*rate-440*ratios[next])<1e-8);
  assert(Math.abs(first.partials[1]*rate-440*second)<1e-8);
  const hit=render(engine,rate/2);
  assert(hit.data.every(Number.isFinite)&&hit.peak>.02&&hit.peak<1,pewterBody)
 }
 for(const id of ['cedar','sitara']){
  function pluck(touch){
   const e=instantiate(options([],100,32,{effect:false,stringTouch:{[id]:touch}},false));
   send(e,{on:{id,pitch:50,velocity:88,key:1}});
   const string=e.silk.voices.find(v=>v.key===1).string;
   const pick=string.pick;
   send(e,{silk:{stringTouch:{[id]:'mute'}}});
   render(e,Math.floor(.28*rate));
   assert.equal(string.pick,pick);
   const tail=render(e,Math.floor(.1*rate));
   assert(tail.data.every(Number.isFinite));
   return {pick,rms:tail.rms}
  }
  const bridge=pluck('bridge'),center=pluck('center'),mute=pluck('mute');
  assert.equal(center.pick,.5);
  assert(bridge.pick<.05);
  assert(center.rms>.001&&mute.rms<center.rms*.2,id+' palm damping')
 }
 const clips=[];
 for(const id of names){
  function play(motion){
   const engine=instantiate(options([],100,32,{effect:false,settings:{[id]:[64,motion,46,0]}},false));
   send(engine,{on:{id,pitch:62,velocity:89,key:1}});
   const hit=render(engine,rate*2);
   assert(hit.data.every(Number.isFinite)&&hit.peak>.02&&hit.peak<.86,id);
   send(engine,{off:1});
   const tail=render(engine,rate*3);
   assert.equal(engine.silk.count,0,id);
   assert(tail.data.subarray(-512).every(v=>v===0),id);
   return hit.data
  }
  const full=play(93);
  if(rate===48000){
   assert.deepEqual(full,play(93),id+' deterministic');
   const still=play(0);
   if(['spring','sirocco','pewter'].includes(id)){
    let delta=0;
    for(let i=rate;i<full.length;i++)delta+=(full[i]-still[i])**2;
    assert(delta/rate>1e-5,id+' motion');
   }
   if(process.argv.includes('--audio')){
    for(let i=0;i<rate*.1;i++)full[full.length-1-i]*=i/(rate*.1);
    clips.push(full)
   }
  }
 }
 if(clips.length){
  const pcm=new Float32Array(clips.length*4*rate);
  clips.forEach((data,i)=>pcm.set(data,i*4*rate));
  mkdirSync(new URL('../renders/Acoustics/',import.meta.url),{recursive:true});
  save('Acoustics/Touch',pcm)
 }
 console.log(rate,'acoustic attacks and releases passed')
}
