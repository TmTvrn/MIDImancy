// Exercise the shipping audio processor. Optional listening file uses the same dry notes.
import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {make,render,save,send,pageValue} from './lib/engine.mjs';

const names=['spring','sirocco','pewter','mistral','cedar','lumen'];
// Versions do what their names say, on one held C4 without a roll or effects.
{
 const {instantiate,ui}=make(48000),{bank,options}=pageValue(ui,'{bank:silkBank,options:silkOptions}');
 const hold=(id,name)=>{
  const p=bank.find(p=>p.id===id),row=p.settings.slice(),form=p.forms.findIndex(f=>f[0]===name);row[1]=0;assert(form>=0,name);
  return render(instantiate(options([[0,3840,60,90,0,null,id]],120,8,{forms:{[id]:form},settings:{[id]:row},effect:false})),48000).data
 };
 // Strength of a harmonic against the played note, in decibels.
 const partial=(x,ratio)=>{
  const at=k=>{const w=2*Math.PI*261.6256*k/48000;let a=0,b=0;for(let i=0;i<9600;i++){const q=(1-Math.cos(2*Math.PI*i/9600))*(x[4800+2*i]+x[4801+2*i]);a+=q*Math.cos(w*i);b+=q*Math.sin(w*i)}return Math.hypot(a,b)};
  return 20*Math.log10(at(ratio)/at(1))
 };
 const level=(x,t)=>{let s=0;for(let i=Math.round(96000*t);i<96000*t+9600;i++)s+=x[i]**2;return 10*Math.log10(s/9600+1e-12)};
 for(const id of ['mistral','sirocco']){const x=hold(id,'Hollow');assert(partial(x,2)<-40&&partial(x,3)>-20,id+' Hollow has odd harmonics only')}
 assert(partial(hold('cedar','Middle'),2)<partial(hold('cedar','Natural'),2)-12,'A pluck in the middle drops the octave');
 for(const id of ['cedar','sitara']){const x=hold(id,'Mute');assert(level(x,.05)-level(x,.4)>25,id+' is damped by the palm')}
 for(const [name,ratio] of [['Wood',4],['Bronze',6.56/3.56],['Glass',5.3225/2.3225]])assert(partial(hold('pewter',name),ratio)>-30,name+' overtone');
 const ring=['Wood','Bronze','Glass'].map(name=>level(hold('pewter',name),.8));assert(ring[0]<ring[1]&&ring[1]<ring[2],'Wood is shortest and glass longest');
 assert(level(hold('lumen','Ceramic'),.8)<level(hold('lumen','Metal'),.8)-5,'Ceramic is short')
 // A change reaches new notes. One already sounding keeps its body.
 const e=instantiate(options([],100,32,{effect:false,forms:{pewter:1}},false)),strike=key=>{send(e,{on:{id:'pewter',pitch:69,velocity:89,key}});return e.silk.voices.find(v=>v.key===key)};
 const first=strike(1);send(e,{silk:{forms:{pewter:3}}});assert.deepEqual([strike(2).form,first.form],[3,1])
}
for(const rate of [44100,48000,96000]){
 const {instantiate,ui}=make(rate);
 const options=pageValue(ui,'silkOptions');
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
