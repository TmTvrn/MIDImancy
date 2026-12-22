import {make,send,render,read} from './engine.mjs';
import assert from 'node:assert/strict';
for(const rate of [44100,48000,96000]){
 const {instantiate,ui}=make(rate);
 const [bank,options]=new Function(ui.slice(0,ui.indexOf('function send'))+';return [silkBank,silkOptions]')();
 const start=(id,settings,layer=false,velocity=66)=>{
  const p=instantiate(options([],100,32,{settings:{[id]:settings},layers:{[id]:layer},effect:false},false));
  send(p,{on:{pitch:57,velocity,key:1,id}});
  return p
 };
 for(const patch of bank){
  const {id,settings:s}=patch;
  const orig=start(id,s),a=orig.silk.voices[0];
  const slow=start(id,[...s.slice(0,4),100,100,0,50]),b=slow.silk.voices[0];
  assert(a.attack>b.attack*15 && b.gain<a.gain);
  const p=start(id,s,true);
  const second=p.silk.voices[1];assert(second.secondary&&second.blend===1);
  const changed=[...s.slice(0,4),50,50,100,0];
  send(p,{silk:{settings:{[id]:changed}}});
  const result=render(p,Math.ceil(.18*rate));
  assert(result.data.every(Number.isFinite)&&result.rms>.00001);
  assert(second.blend<.001&&p.silk.voices[0].driveMix>.999);
  assert(result.peak<.9);
  send(p,{silk:{settings:{[id]:s}}});
  render(p,Math.ceil(.18*rate));
  assert(second.blend>.999&&p.silk.voices[0].driveMix<.001);
 }
 const organ=start('orbit',[50,100,40,0]);
 render(organ,rate);
 const cabinet=organ.silk.cabinet;
 assert(cabinet.hornRate>4&&cabinet.drumRate<2.5);
 send(organ,{on:{id:'orbit',pitch:64,velocity:82,key:3}});
 render(organ,128);
 assert.equal(organ.silk.voices[1].cabinet,cabinet);
 assert(cabinet.hornRate>4);
 send(organ,{silk:{settings:{orbit:[50,0,40,0]}}});
 render(organ,rate);assert(cabinet.hornRate<3);
 console.log(rate,'controls and cabinet passed');
 if(rate===48000){
  const ensembles=[
   ...['Moon Pool','Canopy','Resonance','Below the Archive','Dub Temple','Goa Dawn','Forest Grid','Orbital Drift'].map(file=>[file,JSON.parse(read('Banks/'+file+'.json'))]),
   ['Acoustics',{lead:'mistral',routes:[null,'velour','atlas','pewter','sirocco','spring'],settings:{},layers:{},effect:true}]
  ];
  for(const [name,silk] of ensembles){
   const proc=instantiate({tone:silk.lead,silk});
   const result=render(proc,Math.round(rate*32*60/105));
   assert(result.data.every(Number.isFinite)&&result.peak<.92&&result.rms>.015);
   assert.equal(proc.silk.steals,0,name);
   console.log(name,'peak',result.peak.toFixed(3),'RMS',result.rms.toFixed(3),'peak voices',result.high,'steals',proc.silk.steals)
  }
 }
}
