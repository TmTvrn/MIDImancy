// The seed is an original four-bar call and response. All events are editable.
const pipeChoices={open:'Open pipe',stopped:'Stopped pipe'};
const modelChoices={
 spring:{mist:'Fine mist',pool:'Deep pool'},sirocco:pipeChoices,mistral:pipeChoices,
 lumen:{crystal:'Crystal',ceramic:'Ceramic',metal:'Metal'},
 velour:{soft:'Soft hammer',hard:'Hard hammer'}
};
function checkedModels(data={}){
 if(!data||typeof data!=='object'||Array.isArray(data)||
  Object.entries(data).some(([id,key])=>!Object.hasOwn(modelChoices,id)||typeof key!=='string'||!Object.hasOwn(modelChoices[id],key)))
  throw Error('Invalid acoustic model.');
 return {...data}
}
function checkedTouch(touch={}){
 if(!touch||typeof touch!=='object'||Array.isArray(touch)||
  Object.entries(touch).some(([id,value])=>!['cedar','sitara'].includes(id)||!['bridge','center','mute'].includes(value)))
  throw Error('Invalid string technique.');
 return {...touch}
}
function productionScore(settings,blank=false,pewterBody='shell',touch={},acoustics={}){
 const fill=n=>Array(128).fill(n);
 const p={format:'MIDImancy Produce 1',bpm:96,bars:4,pewterBody,models:checkedModels(acoustics),stringTouch:checkedTouch(touch),instruments:['cedar','nacre'],settings:structuredClone(settings),
  rows:Array.from({length:7},()=>fill(0)),pitch:[38,38,70,62,50,50,60].map(fill),
  length:[1,.9,1,2,12,2.8,1].map(fill),color:fill(14),region:fill(0),mute:Array(7).fill(false),
  timing:fill(0),swing:.17,human:.34,transition:.28,automation:{send:fill(.42),throw:fill(0)},
  low:{punch:38,tail:44,duck:72,phase:50,bite:34},
  words:'Under the river',voice:{air:24,formant:52,vibrato:36},
  slice:{start:0,end:1,pitch:0,stretch:1,grain:70,reverse:false},
  fx:{crunch:.08,phaser:.07,comb:0,shift:0,order:['crunch','phaser','comb','shift']},
  space:{room:.18,hall:.39,delay:.21,feedback:.49,motion:.24,tone:.52,beats:.75}};
 if(blank)return p;
 const hit=(r,i,v,n,l)=>{
  p.rows[r][i]=v;
  if(n!=null)p.pitch[r][i]=n;
  if(l)p.length[r][i]=l
 };
 for(let b=0;b<4;b++){
  const t=16*b,root=[38,34,41,36][b];
  hit(0,t,101);hit(0,t+9,83);
  if(b!==3)hit(0,t+6,66);
  hit(1,t+2,86,root,3.2);hit(1,t+7,73,root+7,1.6);hit(1,t+11,91,root,3.3);
  hit(2,t+2,56);hit(2,t+4,68,38);hit(2,t+7,42);hit(2,t+10,69);
  hit(2,t+12,61,38);hit(2,t+14,47,62);
  hit(4,t,58,root+12,b===3?8:13);p.color[t]=[15,14,16,14][b]
 }
 for(const [i,n,v,l] of [[0,50,86,3],[3,53,71,2],[6,55,65,1.6],[8,57,92,4],[13,52,64,2.6]])hit(5,i,v,n,l);
 for(const [i,n,v,l] of [[15,64,57,1],[18,69,84,2],[21,65,60,1.7],[24,62,89,4],[29,60,59,1.5],
  [34,65,85,3],[39,69,72,3],[42,72,83,2],[47,67,67,2],[51,64,84,4],[58,62,73,1.6]])hit(3,i,v,n,l);
 for(const i of [13,29,58]){p.automation.throw[i]=.86;p.automation.send[i]=.92}
 return p
}
// Import a bounded project as data. Keep long reference recordings out of it.
function readProduction(raw,bank){
 const p=productionScore({},true);
 const fail=()=>{throw Error('Invalid Produce project.')};
 const num=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b?n:fail();
 const flag=v=>typeof v==='boolean'?v:fail();
 const list=(v,n,f)=>Array.isArray(v)&&v.length===n?Array.from(v,f):fail();
 const retired=new Map([['brook','cedar'],['kinetik','caldera'],['aether','nacre'],['zephyr','mistral']]);
 const resolve=id=>retired.get(id)??id;
 if(raw?.format!==p.format||typeof raw.words!=='string'||raw.words.length>256)fail();
 p.models=checkedModels(raw.models);
 p.stringTouch=checkedTouch(raw.stringTouch);
 if(raw.pewterBody!==undefined){
  if(!['shell','wood','bronze','glass'].includes(raw.pewterBody))fail();
  p.pewterBody=raw.pewterBody
 }
 if(raw.settings!==undefined&&(!raw.settings||typeof raw.settings!=='object'||Array.isArray(raw.settings)))fail();
 p.words=raw.words;p.bars=Math.round(num(raw.bars,1,8));p.bpm=num(raw.bpm,45,200);
 p.instruments=list(raw.instruments,2,id=>{const next=resolve(id);return bank.some(b=>b.id===next)?next:fail()});
 const prior=Object.fromEntries([...retired].map(([old,id])=>[id,old]));
 for(const {id,settings} of bank)p.settings[id]=list(raw.settings?.[id]??raw.settings?.[prior[id]]??settings,8,v=>num(v,0,100));
 p.mute=list(raw.mute,7,flag);
 for(const [k,a,b] of [['rows',0,127],['pitch',12,108],['length',.1,32]])
  p[k]=list(raw[k],7,row=>list(row,128,v=>num(v,a,b)));
 p.timing=list(raw.timing,128,v=>num(v,-60,60));
 // Older projects play the entire selection on every step.
 if(raw.region!==undefined)p.region=list(raw.region,128,v=>Number.isInteger(v)?num(v,0,8):fail());
 p.color=list(raw.color,128,v=>num(v,0,24));
 for(const k of ['swing','human','transition'])p[k]=num(raw[k],0,1);
 for(const k of ['send','throw'])p.automation[k]=list(raw.automation?.[k],128,v=>num(v,0,1));
 for(const k of ['low','voice','fx','space','slice']){
  const ranges={shift:[-400,400],beats:[.125,2],pitch:[-24,24],stretch:[.25,4],grain:[10,200]};
  for(const key of Object.keys(p[k])){
   const v=raw[k]?.[key];
   if(key==='order'){
    if(!Array.isArray(v)||v.length!==4||!p.fx.order.every(name=>v.includes(name)))fail();
    p.fx.order=v.slice()
   }else if(key==='reverse')p.slice.reverse=flag(v);
   else p[k][key]=num(v,...(ranges[key]||[0,['low','voice'].includes(k)?100:1]))
  }
 }
 if(p.slice.start>=p.slice.end)fail();
 return p
}
function packSlice(s){
 if(!s)return null;
 const bytes=new Uint8Array(4*s.left.length),view=new DataView(bytes.buffer);
 for(let i=0;i<s.left.length;i++){
  view.setInt16(4*i,Math.round(Math.max(-1,Math.min(1,s.left[i]))*32767),true);
  view.setInt16(4*i+2,Math.round(Math.max(-1,Math.min(1,s.right[i]))*32767),true)
 }
 let data='';
 for(let i=0;i<bytes.length;i+=24576)data+=btoa(String.fromCharCode(...bytes.subarray(i,i+24576)));
 return {rate:s.rate,data}
}
function unpackSlice(s){
 if(!s)return null;
 const rate=s.rate;
 if(!Number.isInteger(rate)||rate<8000||rate>192000||typeof s.data!=='string'||s.data.length>rate*160+8)throw Error('Invalid sample.');
 const bytes=atob(s.data),n=bytes.length/4;
 if(!Number.isInteger(n)||n<2||n>rate*30)throw Error('Invalid sample size.');
 const left=new Float32Array(n),right=new Float32Array(n);
 const pcm=i=>((bytes.charCodeAt(i)|bytes.charCodeAt(i+1)<<8)<<16>>16)/32767;
 for(let i=0;i<n;i++){left[i]=pcm(i*4);right[i]=pcm(i*4+2)}
 return {left,right,rate}
}
