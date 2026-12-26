// Loudness and spectrum measurements shared by the sound tests. Needs FFmpeg.
import {spawnSync} from 'node:child_process';
// Integrated loudness in LUFS and sample peak in dBFS of interleaved stereo.
export function loudness(pcm,rate=48000){
 const r=spawnSync('ffmpeg',['-hide_banner','-nostats','-f','f32le','-ar',''+rate,'-ac','2','-i','pipe:0','-af','ebur128=peak=sample','-f','null','-'],
  {input:Buffer.from(pcm.buffer,pcm.byteOffset,pcm.byteLength),maxBuffer:1<<26});
 if(r.status!==0)throw r.error??Error('FFmpeg failed: '+r.stderr);
 const s=r.stderr.toString().split('Summary:').at(-1);
 return {lufs:+s.match(/I:\s+([-0-9.]+) LUFS/)[1],peak:+(s.match(/Peak:\s+([-0-9.]+) dBFS/)?.[1]??NaN)}
}
// In-place radix-2 transform. The length must be a power of two.
export function fft(re,im){
 const n=re.length;
 for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}
 for(let s=2;s<=n;s*=2){
  const a=-2*Math.PI/s,wr=Math.cos(a),wi=Math.sin(a);
  for(let i=0;i<n;i+=s){let cr=1,ci=0;
   for(let k=0;k<s/2;k++){
    const p=i+k,q=p+s/2,xr=re[q]*cr-im[q]*ci,xi=re[q]*ci+im[q]*cr;
    re[q]=re[p]-xr;im[q]=im[p]-xi;re[p]+=xr;im[p]+=xi;
    const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t}}}
}
