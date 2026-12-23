// Original test tones for the sampler tests. Every sample is computed here;
// no recorded or third-party audio. Run directly to write the files to
// renders/fixtures/samples/, which Git ignores.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const TAU=2*Math.PI;

// RIFF/WAVE writer: PCM 8, 16, 24 or 32-bit, or 32-bit float, with optional smpl and inst chunks.
export function wav({rate=44100,bits=16,float=false,data,loops=[],unity=null,fine=0,inst=null}){
 const channels=data.length,frames=data[0].length,width=bits/8,align=channels*width;
 const chunk=(id,body)=>{const pad=body.length&1,b=new Uint8Array(8+body.length+pad),v=new DataView(b.buffer);
  for(let i=0;i<4;i++)b[i]=id.charCodeAt(i);v.setUint32(4,body.length,true);b.set(body,8);return b};
 const fmt=new DataView(new ArrayBuffer(16));
 fmt.setUint16(0,float?3:1,true);fmt.setUint16(2,channels,true);fmt.setUint32(4,rate,true);
 fmt.setUint32(8,rate*align,true);fmt.setUint16(12,align,true);fmt.setUint16(14,bits,true);
 const pcm=new Uint8Array(frames*align),v=new DataView(pcm.buffer);
 for(let i=0;i<frames;i++)for(let c=0;c<channels;c++){
  const x=Math.max(-1,Math.min(1,data[c][i])),p=i*align+c*width;
  // Integer scales match the usual decoders: full scale is 2^(bits−1).
  const q=float?0:Math.min(2**(bits-1)-1,Math.round(x*2**(bits-1)));
  if(float)v.setFloat32(p,x,true);
  else if(bits===8)v.setUint8(p,q+128);
  else if(bits===16)v.setInt16(p,q,true);
  else if(bits===24){pcm[p]=q&255;pcm[p+1]=q>>8&255;pcm[p+2]=q>>16&255}
  else v.setInt32(p,q,true)
 }
 const parts=[chunk('fmt ',new Uint8Array(fmt.buffer)),chunk('data',pcm)];
 if(unity!==null||loops.length){
  const s=new DataView(new ArrayBuffer(36+24*loops.length));
  s.setUint32(8,Math.round(1e9/rate),true);s.setUint32(12,unity??60,true);s.setUint32(16,Math.round(fine/100*2**32)>>>0,true);
  s.setUint32(28,loops.length,true);
  loops.forEach(([start,end],i)=>{s.setUint32(36+24*i,i,true);s.setUint32(44+24*i,start,true);s.setUint32(48+24*i,end,true)});
  parts.push(chunk('smpl',new Uint8Array(s.buffer)))
 }
 if(inst)parts.push(chunk('inst',Uint8Array.from([inst.note,inst.fine&255,inst.gain&255,inst.lokey,inst.hikey,inst.lovel,inst.hivel])));
 const size=parts.reduce((n,p)=>n+p.length,4),out=new Uint8Array(8+size),o=new DataView(out.buffer);
 out.set([82,73,70,70]);o.setUint32(4,size,true);out.set([87,65,86,69],8);
 let at=12;for(const p of parts){out.set(p,at);at+=p.length}
 return out
}
export const midiHz=n=>440*2**((n-69)/12);
// Loop of whole periods that starts on a rising zero crossing and whose
// length is closest to an integer number of samples.
export function periodLoop(rate,freq,start,minPeriods=8,maxPeriods=48){
 let best=minPeriods,err=1;
 for(let k=minPeriods;k<=maxPeriods;k++){const x=k*rate/freq,e=Math.abs(x-Math.round(x));if(e<err){err=e;best=k}}
 const period=rate/freq,s=Math.ceil(start/period)*period,a=Math.round(s);
 return [a,a+Math.round(best*period)-1]
}
export function sine(freq,seconds,rate,amp=.8,fadeOut=0){
 const n=Math.round(seconds*rate),x=new Float32Array(n);
 for(let i=0;i<n;i++)x[i]=amp*Math.sin(TAU*freq*i/rate)*(fadeOut&&i>n-fadeOut?(n-i)/fadeOut:1);
 return x
}
export function saw(freq,seconds,rate,amp=.6){
 // Band-limited: harmonics up to 0.45 of the sample rate.
 const n=Math.round(seconds*rate),x=new Float32Array(n),top=Math.floor(.45*rate/freq);
 for(let i=0;i<n;i++){let s=0;for(let k=1;k<=top;k++)s+=Math.sin(TAU*freq*k*i/rate)/k;x[i]=amp*s*.55}
 return x
}
// Struck bar: inharmonic partials with their own decays. Starts at zero.
export function bell(freq,seconds,rate,amp=.7){
 const n=Math.round(seconds*rate),x=new Float32Array(n),p=[[1,1,1.4],[2.76,.45,.7],[5.4,.22,.35],[8.93,.1,.2]];
 for(let i=0;i<n;i++){const t=i/rate;let s=0;for(const [r,a,d] of p)s+=a*Math.sin(TAU*freq*r*t)*Math.exp(-t/d);x[i]=amp*s/1.6*Math.min(1,t/.002)}
 return x
}
// Plucked string: harmonics fading faster as they rise.
export function pluck(freq,seconds,rate,amp=.7){
 const n=Math.round(seconds*rate),x=new Float32Array(n);
 for(let i=0;i<n;i++){const t=i/rate;let s=0;for(let k=1;k<=8;k++)s+=Math.sin(TAU*freq*k*t)/k*Math.exp(-t*(1.2+.9*k));x[i]=amp*s/1.6*Math.min(1,t/.001)}
 return x
}
// Cymbal-like wash: seeded inharmonic partials with a 3 s decay to about −70 dB.
export function cymbal(seconds,rate,seed=7,amp=.5){
 let r=seed;const rand=()=>(r=(r*1103515245+12345)%2147483648)/2147483648;
 const parts=Array.from({length:48},()=>[2500+9000*rand()**1.5,TAU*rand(),.6+.4*rand()]);
 const n=Math.round(seconds*rate),L=new Float32Array(n),R=new Float32Array(n),tau=seconds/8;
 for(let i=0;i<n;i++){
  const t=i/rate,env=Math.exp(-t/tau)*Math.min(1,t/.0015);let a=0,b=0;
  for(const [f,ph,g] of parts){a+=g*Math.sin(TAU*f*t+ph);b+=g*Math.sin(TAU*f*1.003*t+ph+1)}
  L[i]=amp*env*a/7;R[i]=amp*env*b/7
 }
 return [L,R]
}
export const velocityBellSfz=`// Velocity Bell. Generated test tones in three velocity layers.
#define $ROOT c4
<control> default_path=layers/
<global> ampeg_release=0.6 amp_veltrack=100
<group> pitch_keycenter=$ROOT lokey=c3 hikey=b5 /* shared map */
<region> sample=bell p.wav lovel=1 hivel=50 volume=-2
<region> sample=bell mf.wav lovel=51 hivel=100
<region> sample=bell f.wav lovel=101 hivel=127 volume=1
// Release triggers are not part of the subset, so the import report lists them.
<group> cutoff=2000 fil_type=lpf_2p trigger=release
<region> sample=bell p.wav
`;
// One map of relative path → bytes. Folder names become instrument names.
export function fixtures(){
 const f={};
 const sr=44100,c4=midiHz(60);
 const tone=sine(c4,1,sr,.8);
 f['Test Sine/Sine C4.wav']=wav({rate:sr,bits:16,data:[tone],unity:60,loops:[periodLoop(sr,c4,.25*sr)]});
 const br=48000;
 for(const [layer,amp] of [['p',.18],['mf',.4],['f',.8]]){
  const x=bell(c4,2,br,amp),y=x.map((v,i)=>i>0?.9*v+.1*x[i-1]:v);
  f[`Velocity Bell/layers/bell ${layer}.wav`]=wav({rate:br,bits:24,data:[x,y]})
 }
 f['Velocity Bell/Velocity Bell.sfz']=new TextEncoder().encode(velocityBellSfz);
 f['Velocity Bell/LICENSE.txt']=new TextEncoder().encode('Generated test tones for MIDImancy tests.\n');
 for(const n of [48,55,60])f[`Loose Harp/Harp ${['C3','G3','C4'][[48,55,60].indexOf(n)]}.wav`]=wav({rate:sr,bits:32,float:true,data:[pluck(midiHz(n),1.5,sr)]});
 f['Loose Harp/Harp high.wav']=wav({rate:22050,bits:16,data:[pluck(midiHz(72),1,22050)],unity:72});
 f['Cymbal/Cymbal.wav']=wav({rate:48000,bits:16,data:cymbal(3,48000)});
 return f
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const root=fileURLToPath(new URL('../../../renders/fixtures/samples/',import.meta.url));
 for(const [name,bytes] of Object.entries(fixtures())){
  const file=path.join(root,name);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,bytes)
 }
 console.log('Wrote generated test tones to',path.relative(process.cwd(),root))
}
