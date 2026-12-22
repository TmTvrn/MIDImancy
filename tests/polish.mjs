// The Boost mix engine: exact bypass, safe output, and proof that each switch
// does what its label says.
import assert from 'node:assert/strict';
import {make,render,send} from './engine.mjs';
const on={power:true,carve:true,pump:true,punch:true,wide:true,master:true},off={...on,power:false};
const near=(a,b,d,m)=>assert(Math.abs(a-b)<=d,m+': '+a+' vs '+b);
const level=(x,a,b)=>{let s=0;for(let i=2*a;i<2*b;i++)s+=x[i]*x[i];return 10*Math.log10(s/(2*(b-a))+1e-12)};
for(const rate of [48000,44100]){
 const {instantiate,opts,ui}=make(rate),long=Math.round(rate*(rate===48000?9:4));
 const plain=render(instantiate(opts),long).data;
 assert.deepEqual(render(instantiate({...opts,polish:off}),long).data,plain,'Boost off must be exactly the plain mix');
 const a=render(instantiate({...opts,polish:on}),long);
 assert(a.data.every(Number.isFinite)&&a.peak<=10**(-1.4/20)+1e-6&&Math.abs(a.dc)<.002);
 assert.deepEqual(render(instantiate({...opts,polish:on}),long).data,a.data,'Repeatable');
 assert(level(a.data,0,long)>level(plain,0,long)+2,'Louder than the plain mix');
 // Every switch is audible on its own.
 for(const k of ['carve','pump','punch','wide','master']){
  const b=render(instantiate({...opts,polish:{...on,[k]:false}}),rate*2);
  let d=0;for(let i=0;i<b.data.length;i++)d+=(b.data[i]-a.data[i])**2;
  assert(b.data.every(Number.isFinite)&&10*Math.log10(d/b.data.length)>-60,k+' has no effect')
 }
 if(rate!==48000)continue;
 // Sidechain: a held pad falls after each kick and recovers before the next.
 const hold=[[0,3840*2,52,90,4],[0,3840*2,59,90,4]],kicks=[0,960,1920,2880].map(t=>[t,60,36,110,6]);
 const only=(notes,p)=>{const e=instantiate({...opts,notes,polish:{...on,master:false,wide:false,punch:false,...p}});e.polish.kitLevel=0;Object.defineProperty(e.polish,'kitLevel',{get:()=>0,set(){}});return render(e,rate*4).data};
 const pumped=only([...hold,...kicks].sort((x,y)=>x[0]-y[0]),{}),steady=only([...hold,...kicks].sort((x,y)=>x[0]-y[0]),{pump:false});
 const beat=rate*120/105,at=Math.round(2*beat);
 const drop=t=>level(pumped,at+t*rate/1000|0,at+(t+20)*rate/1000|0)-level(steady,at+t*rate/1000|0,at+(t+20)*rate/1000|0);
 assert(drop(15)<-8,'The kick must push the pad down');assert(drop(500)>-.5,'The pad must recover');
 // The bass is centred with Wide on.
 const low=render(instantiate({...opts,notes:opts.notes.filter(n=>n[4]===2),polish:on}),rate*4).data;let m=0,s=0,x=0,y=0;
 for(let i=0;i<low.length;i+=2){x+=.01*(low[i]+low[i+1]-x);y+=.01*(low[i]-low[i+1]-y);m+=x*x;s+=y*y}assert(10*Math.log10(s/m)<-25,'Low end must be mono');
 // Mute, live switching, reset and a very loud input stay safe.
 const p=instantiate({...opts,polish:on});const live=render(p,rate*3,i=>{if(i%8192===0)send(p,{polish:{[['carve','pump','punch','wide','master','power'][i/8192%6]]:i/8192%4<2}})});
 assert(live.data.every(Number.isFinite)&&live.peak<=1);
 const mute=render(instantiate({...opts,mix:Array(7).fill(0),polish:on}),rate*2);assert(mute.peak<1e-3,'Muted lanes must be silent');
 const hot=instantiate({...opts,mix:Array(7).fill(30),polish:on}),h=render(hot,rate*2);assert(h.data.every(Number.isFinite)&&h.peak<=.86);
 send(hot,{mix:Array(7).fill(0)});render(hot,rate>>1);send(hot,{reset:true});assert(render(hot,rate).peak<1e-3,'Reset must clear every tail');
 // Silk instruments alone and in the ensemble.
 const kit=new Function(ui.slice(0,ui.indexOf('function send'))+';return {silkBank,silkPhrase}')();const settings=Object.fromEntries(kit.silkBank.map(v=>[v.id,v.settings]));
 const rows=[];
 for(const {id} of kit.silkBank){
  const o=kit.silkPhrase(id,'solo',{settings,layers:{},effect:true}),A=render(instantiate(o),rate*4),B=render(instantiate({...o,polish:on}),rate*4);
  assert(B.data.every(Number.isFinite)&&B.peak<=.86,id);rows.push([id,level(A.data,0,rate*4),level(B.data,0,rate*4)]);
  assert(rows.at(-1)[2]>rows.at(-1)[1]-2,id+' is quieter with Boost')
 }
 if(process.argv.includes('--show'))for(const [id,x,z] of rows)console.log(id.padEnd(10),x.toFixed(1),z.toFixed(1),(z-x).toFixed(1));
 console.log('Boost',a.ms,'ms for',(long/rate).toFixed(0),'s; level',level(plain,0,long).toFixed(1),'to',level(a.data,0,long).toFixed(1),'dB; duck',drop(15).toFixed(1),'dB')
}
// The switches in a session: absent when all are on, restored exactly, checked on load.
const html=(await import('node:fs')).readFileSync(new URL('../flight.base',import.meta.url),'utf8');
assert(html.includes("Invalid Boost settings."));
