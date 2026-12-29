import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../..',import.meta.url));
export const read=p=>fs.readFileSync(root+p,'utf8');
export const split=path=>read(path).split(/<script[^>]*>/).slice(1,3).map(s=>s.split('</script>')[0]);
// Evaluates an expression among the page's constants: the song, the bank and the audition phrases.
export const pageValue=(ui,expression)=>new Function(ui.slice(0,ui.indexOf('function send'))+';return '+expression)();
export function make(rate=48000,path='MIDImancy.html'){
 const [dsp,ui]=split(path);
 let Loom;
 new Function('sampleRate','AudioWorkletProcessor','registerProcessor',dsp)(
  rate,class{port={postMessage:()=>{}}},(name,c)=>{if(name==='loom')Loom=c});
 const opts=pageValue(ui,'{notes,curves,held,auto}');
 const instantiate=(options={})=>new Loom({processorOptions:{...opts,...options}});
 return {instantiate,opts,rate,ui}
}
export function render(proc,frames,callback){
 const out=[[new Float32Array(128),new Float32Array(128)]],data=new Float32Array(2*frames);
 const start=performance.now();
 let high=0;
 for(let i=0;i<frames;i+=128){
  if(callback)callback(i,proc);
  const alive=proc.process([],out);
  for(let j=0;j<128&&i+j<frames;j++){
   data[2*(i+j)]=out[0][0][j];data[2*(i+j)+1]=out[0][1][j]
  }
  if(!alive)break;
  if(proc.silk)high=Math.max(high,proc.silk.count)
 }
 const time=performance.now()-start;
 let energy=0,peak=0,mid=0,side=0,dc=0,delta=0;
 for(let i=0;i<data.length;i+=2){
  const a=data[i],b=data[i+1];energy+=a*a+b*b;mid+=(a+b)**2;side+=(a-b)**2;
  dc+=a+b;peak=Math.max(peak,Math.abs(a),Math.abs(b));
  if(i)delta=Math.max(delta,Math.abs(a-data[i-2]),Math.abs(b-data[i-1]))
 }
 return {data,ms:Math.round(time),peak,rms:Math.sqrt(energy/data.length),dc:dc/data.length,width:Math.sqrt(side/mid),delta,high}
}
// Whether a processor plays anything other than data. It stops rendering at the first second that differs.
export function strays(proc,data){
 for(let at=0;at<data.length;at+=96000)
  if(render(proc,Math.min(96000,data.length-at)/2).data.some((x,j)=>x!==data[at+j]))return true;
 return false
}
export const send=(proc,message)=>proc.port.onmessage({data:message});
export function save(file,pcm){
 fs.mkdirSync(root+'renders',{recursive:true});
 fs.writeFileSync(root+'renders/'+file+'.f32',Buffer.from(pcm.buffer,pcm.byteOffset,pcm.byteLength))
}
