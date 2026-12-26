// Perceived loudness of stereo blocks: K-weighting from ITU-R BS.1770 at 48 kHz, averaged
// without a gate. Two takes of the same bars differ by the same amount either way.
function loudnessMeter(){
 const stages=[[1.53512485958697,-2.69169618940638,1.19839281085285,-1.69065929318241,.73248077421585],[1,-2,1,-1.99004745483398,.99007225036621]];
 const memory=[0,1].map(()=>stages.map(()=>[0,0]));let sum=0,count=0;
 return {
  add(L,R){
   for(const [ch,x] of [L,R].entries())for(let i=0;i<x.length;i++){
    let v=x[i];
    for(let s=0;s<2;s++){const [b0,b1,b2,a1,a2]=stages[s],z=memory[ch][s],y=b0*v+z[0];z[0]=b1*v-a1*y+z[1];z[1]=b2*v-a2*y;v=y}
    sum+=v*v
   }
   count+=L.length
  },
  read:()=>sum/count>1e-9?-.691+10*Math.log10(sum/count):null
 }
}
// How much louder Boost makes the current song, in dB, over up to 20 seconds. Both mixes
// run beside each other, a slice at a time, so the page keeps answering. Null if stopped or silent.
async function boostGain(live){
 const {samples,...options}=mainOptions(),frames=Math.round(Math.min(20,clipSeconds())*48000),lite=slowDevice();
 const takes=[true,false].map(power=>({engine:new (offlineEngine(48000))({processorOptions:{...structuredClone({...options,lite,polish:{...options.polish,power}}),...samples&&{samples}}}),meter:loudnessMeter(),out:[[new Float32Array(128),new Float32Array(128)]]}));
 let rest=performance.now();
 for(let at=0;at<frames;at+=128){
  for(const t of takes){t.engine.process([],t.out);t.meter.add(...t.out[0])}
  if(performance.now()-rest>12){await new Promise(r=>setTimeout(r,0));if(!live())return null;rest=performance.now()}
 }
 const [on,off]=takes.map(t=>t.meter.read());
 return on===null||off===null?null:on-off
}
