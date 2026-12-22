// What each Silk instrument sounds like, in numbers. Nothing here replaces
// listening: it catches a patch that is thin, mono, static, dull or harsh.
//   node tests/timbre.mjs                    table for every instrument
//   node tests/timbre.mjs --id halo,atlas    only these
//   node tests/timbre.mjs --save before      also keep solo renders in renders/timbre/before/
//   node tests/timbre.mjs --html FILE        measure another build
//   node tests/timbre.mjs --json             one JSON object
import {make,render,send} from './engine.mjs';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import os from 'node:os';
import fs from 'node:fs';
const root=fileURLToPath(new URL('..',import.meta.url)),rate=48000;
const arg=k=>{const i=process.argv.indexOf(k);return i<0?null:process.argv[i+1]};
function fft(re,im){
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
const edges=[20,90,250,700,2500,6000,16000],N=4096;
// Power per band for the left+right mix (mid) and the difference (side).
function bands(data,from){
 const mid=new Float64Array(N),side=new Float64Array(N),z=new Float64Array(N),q=new Float64Array(N);
 for(let i=0;i<N;i++){const w=.5-.5*Math.cos(2*Math.PI*i/N),a=data[2*(from+i)]||0,b=data[2*(from+i)+1]||0;mid[i]=w*(a+b)*.5;side[i]=w*(a-b)*.5}
 fft(mid,z);fft(side,q);
 const m=Array(6).fill(1e-14),s=Array(6).fill(1e-14);let num=0,den=1e-14;
 for(let k=1;k<N/2;k++){
  const hz=k*rate/N,j=edges.findIndex((e,i)=>hz>=e&&hz<edges[i+1]);if(j<0)continue;
  const pm=mid[k]**2+z[k]**2,ps=side[k]**2+q[k]**2;m[j]+=pm;s[j]+=ps;num+=hz*(pm+ps);den+=pm+ps
 }
 return {m,s,total:den,centroid:num/den}
}
const db=x=>10*Math.log10(x);
function loudness(data){
 const r=spawnSync('ffmpeg',['-hide_banner','-nostats','-f','f32le','-ar',''+rate,'-ac','2','-i','pipe:0','-af','ebur128=peak=true','-f','null','-'],{input:Buffer.from(data.buffer),maxBuffer:1<<26});
 const s=r.stderr.toString().split('Summary:').at(-1);return [+s.match(/I:\s+([-0-9.]+) LUFS/)[1],+(s.match(/Peak:\s+([-0-9.]+) dBFS/)?.[1]??NaN)]
}
function measure({id,html,save}){
 const {instantiate,ui}=make(rate,html);
 const [bank,phrase,options]=new Function(ui.slice(0,ui.indexOf('function send'))+';return [silkBank,silkPhrase,silkOptions]')();
 const p=bank.find(b=>b.id===id),out={id,family:p.family};
 const o=phrase(id,'solo',{layers:{[id]:false}}),solo=render(instantiate(o),Math.round(rate*o.duration*60/o.bpm));
 [out.lufs,out.peak]=loudness(solo.data);
 if(save){const dir=root+'renders/timbre/'+save;fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(dir+'/'+id+'.f32',Buffer.from(solo.data.buffer))}
 // Average spectrum and width of the phrase.
 const m=Array(6).fill(0),s=Array(6).fill(0);
 for(let i=0;i+N<solo.data.length/2;i+=N){const b=bands(solo.data,i);for(let k=0;k<6;k++){m[k]+=b.m[k];s[k]+=b.s[k]}}
 const all=m.reduce((a,b)=>a+b)+s.reduce((a,b)=>a+b);
 out.bands=m.map((x,k)=>+db((x+s[k])/all).toFixed(1));
 out.width=+Math.sqrt(s.slice(2).reduce((a,b)=>a+b)/m.slice(2).reduce((a,b)=>a+b)).toFixed(2);
 out.airWidth=+Math.sqrt((s[4]+s[5])/(m[4]+m[5])).toFixed(2);
 // One dry held note: how much its spectrum moves while nothing is played,
 // and how different the first 85 ms are from the body.
 const note=p.family==='Bass'?38:p.home===4||p.home===1?57:64;
 const hold=instantiate(options([],100,32,{effect:false,settings:{}},false));
 send(hold,{on:{id,pitch:note,velocity:92,key:1}});
 const h=render(hold,rate*5).data,frames=[];
 for(let i=0;i+N<h.length/2;i+=N/2)frames.push(bands(h,i));
 const body=frames.slice(Math.round(.7*rate/(N/2)),Math.round(4.2*rate/(N/2)));
 let flux=0;
 for(let i=1;i<body.length;i++)for(let k=1;k<6;k++){
  const w=Math.sqrt((body[i].m[k]+body[i].s[k])/body[i].total);
  flux+=w*Math.abs(db(body[i].m[k]/body[i].total)-db(body[i-1].m[k]/body[i-1].total))
 }
 out.movement=+(flux/Math.max(1,body.length-1)).toFixed(2);
 out.dryWidth=+Math.sqrt(body.reduce((a,b)=>a+b.s.slice(1).reduce((x,y)=>x+y),0)/body.reduce((a,b)=>a+b.m.slice(1).reduce((x,y)=>x+y),0)).toFixed(2);
 out.attackShift=+Math.log2(frames[0].centroid/body[0].centroid).toFixed(2);
 out.centroid=Math.round(frames.slice(0,20).reduce((a,b)=>a+b.centroid,0)/20);
 // Cost of eight held notes, in milliseconds per 128 frames.
 const eight=instantiate(options([],100,32,{},false));
 for(let k=0;k<8;k++)send(eight,{on:{id,pitch:note-5+3*k,velocity:80,key:k}});
 render(eight,rate);const t=performance.now();render(eight,rate);out.ms8=+((performance.now()-t)/375).toFixed(3);
 return out
}
if(!isMainThread){parentPort.on('message',job=>{if(job===null)process.exit(0);parentPort.postMessage(measure(job))})}
else{
 const html=arg('--html')??'MIDImancy.html',{ui}=make(rate,html);
 const bank=new Function(ui.slice(0,ui.indexOf('function send'))+';return silkBank')();
 const want=arg('--id')?.split(','),jobs=bank.map(b=>b.id).filter(id=>!want||want.includes(id)).map(id=>({id,html,save:arg('--save')}));
 const rows=[],order=jobs.map(j=>j.id);
 await Promise.all(Array.from({length:Math.min(jobs.length,os.availableParallelism())},()=>new Promise((ok,fail)=>{
  const w=new Worker(new URL(import.meta.url));w.on('error',fail);
  const next=()=>{const j=jobs.shift();if(j)w.postMessage(j);else{w.postMessage(null);ok()}};
  w.on('message',r=>{rows.push(r);next()});next()
 })));
 rows.sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));
 if(process.argv.includes('--json'))console.log(JSON.stringify(rows));
 else{
  console.log('id          LUFS  peak | sub   low   lmid  mid   pres  air   | width airW dryW | move  attack centroid | ms/8');
  for(const r of rows)console.log(r.id.padEnd(10),r.lufs.toFixed(1).padStart(6),r.peak.toFixed(1).padStart(5),'|',r.bands.map(x=>x.toFixed(0).padStart(4)).join('  '),' |',r.width.toFixed(2),r.airWidth.toFixed(2),r.dryWidth.toFixed(2),'|',r.movement.toFixed(2).padStart(5),r.attackShift.toFixed(2).padStart(6),String(r.centroid).padStart(6),'  |',r.ms8.toFixed(3))
 }
}
