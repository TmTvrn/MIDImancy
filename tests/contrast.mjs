import {make,render} from './engine.mjs';
import assert from 'node:assert/strict';
const {instantiate,ui,rate}=make();
const [bank,options]=new Function(ui.slice(0,ui.indexOf('function send'))+';return [silkBank,silkOptions]')();
// Compare harmonic envelopes at the same pitch and velocity, with no layers
// or effects. This flags near-duplicates for review. It misses inharmonic
// energy, stereo movement and many performance differences.
const profiles={},pitches=[45,57,69];
for (const p of bank){
 let profile=[];
 for (const pitch of [12,...pitches,108]){
  const edge=pitch===12||pitch===108;
  const proc=instantiate(options([[0,1920,pitch,85,0,null,p.id]],100,16,{effect:false}));
  const {data,peak}=render(proc,Math.round(rate*(edge?.32:.85)));
  assert(peak>0&&data.every(Number.isFinite),p.id+' '+pitch);
  if(edge)continue;
  const w=2*Math.PI*440*2**((pitch-69)/12)/rate;
  // Sample the attack and sustain through 80 ms Hann windows.
  const a=[];
  for (const t of [.05,.17,.36,.76]){
   const n=Math.round(.04*rate);
   for(let k=1;k<=14;k++){
    let x=0,y=0;
    for(let j=-n;j<=n;j++){
     const i=2*(j+Math.round(rate*t));
     const z=(data[i]+data[i+1])*(.5+.5*Math.cos(Math.PI*j/n));
     x+=z*Math.cos(k*w*j);y+=z*Math.sin(k*w*j);
    }
    a.push(Math.sqrt(Math.hypot(x,y)));
   }
  }
  const mag=Math.hypot(...a);
  assert(mag>0,p.id+' missing harmonics at '+pitch);
  profile.push(...a.map(x=>x/mag));
 }
 profiles[p.id]=profile;
}
const pairs=[];
for(const [a,u] of Object.entries(profiles))for(const [b,v] of Object.entries(profiles))if(a<b)
 pairs.push([Math.hypot(...u.map((x,i)=>x-v[i]))/Math.sqrt(pitches.length),a,b]);
pairs.sort(([a],[b])=>a-b);
assert(pairs[0][0]>1e-6,'Duplicate harmonic envelopes '+pairs[0].slice(1).join(' and '));
console.log(pairs.length,'dry pairs. Closest harmonic envelopes');
for(const [distance,a,b] of pairs.slice(0,6))console.log(distance.toFixed(3),a,b);
