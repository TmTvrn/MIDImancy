// The engine on the audio thread, or in the page for faster-than-real-time work.
async function loadEngine(context){
 const code=$('engine').textContent,url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
 // Chrome refuses a blob here when the page was opened from disk. It takes the same code as a data address.
 try{await context.audioWorklet.addModule(url).catch(()=>context.audioWorklet.addModule('data:text/javascript;charset=utf-8,'+encodeURIComponent(code)))}finally{URL.revokeObjectURL(url)}
}
// The hall of Silk and the filters and heat of Boost run in Blood once its small module is
// ready. Until then, and wherever it cannot run, the engine's own loops give the same samples.
let dspModule=null;
// The modules stand after the scripts, so wait for the whole page.
(document.readyState==='loading'?new Promise(r=>document.addEventListener('DOMContentLoaded',r)):Promise.resolve()).then(()=>bloodModule('dsp')).then(m=>{dspModule=m.module},()=>{});
const withDsp=options=>dspModule?{...options,blood:{dsp:dspModule}}:options;
function engineNode(context,options){
 const make=processorOptions=>new AudioWorkletNode(context,'loom',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2],processorOptions});
 // Some browsers will not pass a compiled module to the audio thread.
 try{return make(withDsp(options))}catch(e){if(!dspModule)throw e;dspModule=null;return make(options)}
}
function offlineEngine(rate,listen=()=>{}){return createLoom(rate,class{port={postMessage:listen}},()=>{})}
// Seconds from the start to a beat. An imported tempo map ([tick at 480 PPQ, µs per
// quarter]) is followed as the engine follows it, its last tempo held past the clip.
function silkSeconds(options,beat){
 const map=options.tempos?.length>1?options.tempos:null;
 if(!map)return beat*60/options.bpm;
 return map.reduce((s,[t,us],i)=>s+Math.max(0,Math.min(beat*480,map[i+1]?.[0]??Infinity)-t)/480*us/1e6,0)
}
// Standalone PCM export. The same processor runs on the worklet audio thread,
// in this chunked renderer and in the offline test harness.
async function silkWave(options,progress,rate=48000){
 let lost='';const Offline=offlineEngine(rate,m=>{if(m?.blood)lost=m.error});
 const engine=new Offline({processorOptions:withDsp(options)});
 const frames=Math.round(silkSeconds(options,options.duration)*rate);
 const bytes=frames*6,buffer=new ArrayBuffer(44+bytes);
 const view=new DataView(buffer),ascii=(p,s)=>{for(let i=0;i<s.length;i++)view.setUint8(p+i,s.charCodeAt(i))};
 const u16=(i,x)=>view.setUint16(i,x,true),u32=(i,x)=>view.setUint32(i,x,true);
 ascii(0,'RIFF');u32(4,36+bytes);ascii(8,'WAVEfmt ');u32(16,16);
 u16(20,1);u16(22,2);u32(24,rate);u32(28,6*rate);u16(32,6);u16(34,24);
 ascii(36,'data');u32(40,bytes);
 const out=[[new Float32Array(128),new Float32Array(128)]];
 let pos=44;
 for(let base=0;base<frames;base+=128){
  engine.process([],out);
  // The synths would take over from here. An export does not change its instruments.
  if(lost)throw Error(lost+' Nothing was exported.');
  for(let j=0;j<128&&base+j<frames;j++){
   const tail=Math.min(1,(frames-base-j-1)/(.025*rate));
   for(let ch=0;ch<2;ch++){
    const x=Math.round(8388607*Math.max(-1,Math.min(1,out[0][ch][j]))*tail);
    view.setUint8(pos++,x);view.setUint8(pos++,x>>8);view.setUint8(pos++,x>>16)
   }
  }
  if(base%16384===0&&progress){
   if(progress(base/frames)===false)return null;
   await new Promise(resolve=>setTimeout(resolve,0))
  }
 }
 return buffer
}
