// Direct numerical pitch, roughness, tail and dynamic-range tests. No file audio.
import {make,render,send} from './engine.mjs';
import assert from 'node:assert/strict';
const rates=process.argv.includes('--full')?[44100,48000,96000]:[48000];
for(const rate of rates){
 const {instantiate,ui}=make(rate);
 const [bank,options]=new Function(ui.slice(0,ui.indexOf('function send'))+';return [silkBank,silkOptions]')();
 for(const p of bank){
  const freq=[],phases=[],peaks=[];
  for(const note of p.home===2?[28,33,40,49]:[45,57,69,81]){
   const hz=440*Math.pow(2,(note-69)/12);
   const proc=instantiate(options([[0,1920,note,87,0,null,p.id]],100,16,{effect:false,settings:{[p.id]:[54,0,50,0]}}));
   const {peak,width,delta,data}=render(proc,Math.round(rate*1.5));
   const period=rate/hz;
   function phase(at){
    const half=Math.round(rate*.13);let re=0,im=0;
    for(let j=-half;j<=half;j++){
     const i=Math.round(at*rate)+j;
     const a=(data[2*i]+data[2*i+1])*.5*(.5+.5*Math.cos(Math.PI*j/half));
     re+=a*Math.cos(2*Math.PI*i/period);im-=a*Math.sin(2*Math.PI*i/period)
    }
    return Math.atan2(im,re)
   }
   let diff=0;
   for(let i=3;i<12;i++){
    const d=phase((i+1)/10)-phase(i/10);diff+=Math.atan2(Math.sin(d),Math.cos(d))
   }
   const cents=1200*Math.log2(1+diff/(.9*2*Math.PI*hz));
   freq.push(+cents.toFixed(2));phases.push(+width.toFixed(2));peaks.push(+peak.toFixed(2));
   // A grain cloud has no single phase to follow, so its limit is wider. tests/foundry.mjs checks its spectral peak.
   assert(Math.abs(cents)<(p.family==='Texture'?25:4)&&peak<.85&&peak>.005,p.id+' '+note+' '+cents+' cents, peak '+peak)
  }
  console.log(rate,p.id,'cents',freq.join(' '),'width',phases.join(' '),'peak',peaks.join(' '))
 }
}
