// Pictures of instrument renders kept by tests/timbre.mjs --save.
//   node tests/picture.mjs out.png before,mine halo atlas
// One row per instrument, one column per set. Up is pitch on a musical scale
// from 30 Hz to 18 kHz, brightness is level over 75 dB, and colour is width:
// blue is centred, white is half and half, orange is mostly side signal.
// PLAIN=1 leaves out the labels.
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../renders/timbre/',import.meta.url)),rate=48000;
const [file,sets,...ids]=process.argv.slice(2),W=620,H=230,seconds=10.5,cols=sets.split(',');
function fft(re,im){
 const n=re.length;
 for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
 for(let s=2;s<=n;s*=2){const a=-2*Math.PI/s,wr=Math.cos(a),wi=Math.sin(a);
  for(let i=0;i<n;i+=s){let cr=1,ci=0;for(let k=0;k<s/2;k++){const p=i+k,q=p+s/2,xr=re[q]*cr-im[q]*ci,xi=re[q]*ci+im[q]*cr;re[q]=re[p]-xr;im[q]=im[p]-xi;re[p]+=xr;im[p]+=xi;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t}}}
}
const width=W*cols.length+8*(cols.length-1),height=(H+6)*ids.length,px=Buffer.alloc(width*height*3);
// Long windows resolve the bass, short ones the top.
const sizes=[8192,2048];
ids.forEach((id,row)=>cols.forEach((set,col)=>{
 const f=`${root}${set}/${id}.f32`;if(!fs.existsSync(f))return;
 const b=fs.readFileSync(f),x=new Float32Array(b.buffer,b.byteOffset,b.length/4),M=[],S=[];let top=1e-12;
 for(let c=0;c<W;c++){
  const at=Math.round(c/W*seconds*rate),spec=sizes.map(N=>{
   const L=new Float64Array(N),R=new Float64Array(N);
   for(let i=0;i<N;i++){const w=(.5-.5*Math.cos(2*Math.PI*i/N))*4/N,j=2*(at+i-N/2);const l=x[j]||0,r=x[j+1]||0;L[i]=w*(l+r)*.5;R[i]=w*(l-r)*.5}
   fft(L,R);return [L,R,N]});
  for(let y=0;y<H;y++){
   const hz=30*600**(y/H),hi=30*600**((y+1)/H),[re,im,N]=spec[hz<900?0:1];let m=0,s=0;
   const a=Math.max(1,Math.floor(hz*N/rate)),z=Math.max(a,Math.ceil(hi*N/rate)-1);
   // The mid signal is the real input and the side the imaginary one, so one transform gives both.
   for(let k=a;k<=z;k++){const p=re[k]+re[N-k],q=im[k]-im[N-k],u=im[k]+im[N-k],v=re[N-k]-re[k];m=Math.max(m,(p*p+q*q)/4);s=Math.max(s,(u*u+v*v)/4)}
   M.push(m);S.push(s);top=Math.max(top,m+s)
  }
 }
 for(let c=0;c<W;c++)for(let y=0;y<H;y++){
  const m=M[c*H+y],s=S[c*H+y],v=Math.max(0,Math.min(1,1+10*Math.log10((m+s)/top+1e-14)/75)),w=Math.min(1,2*s/(m+s+1e-14));
  const o=3*(((row*(H+6)+H-1-y)*width)+col*(W+8)+c),e=v**1.3*255;
  px[o]=e*Math.min(1,.25+1.1*w);px[o+1]=e*(.62+.2*Math.min(w,1-.5*w));px[o+2]=e*(1-.75*w)
 }
}));
const labels=ids.flatMap((id,r)=>cols.map((s,c)=>`drawtext=text='${id} ${s}':x=${c*(W+8)+6}:y=${r*(H+6)+4}:fontcolor=white:fontsize=17:box=1:boxcolor=black@0.5`)).join(',');
const r=spawnSync('ffmpeg',['-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',`${width}x${height}`,'-i','pipe:0',...(process.env.PLAIN?[]:['-vf',labels]),'-frames:v','1',file],{input:px,maxBuffer:1<<28});
if(r.status)throw Error(r.stderr.toString());
