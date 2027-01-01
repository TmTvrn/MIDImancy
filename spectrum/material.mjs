// Sound whose notes we know, for scoring listeners: parts played by our engine and a singer made
// from harmonics and formants. compare.mjs, second.mjs and the tests use it.
import {make,render} from '../tests/lib/engine.mjs';
const {instantiate,opts}=make();
export const R=48000,unit=60/105/480;
let seed=7;export const noise=()=>(seed=seed*16807%2147483647)/1073741823.5-1;
export const mono=({data})=>Float32Array.from({length:data.length/2},(_,i)=>(data[2*i]+data[2*i+1])/2);
// Notes are [start, end, key]. f0 gives the true pitch in Hz at a time, or 0.
const V4={polish:{power:true,carve:true,pump:true,punch:true,wide:true,master:true}};
export const mix=seconds=>mono(render(instantiate({...opts,...V4}),R*seconds));
export const solo=(k,seconds,o={})=>({x:mono(render(instantiate({...opts,...V4,mix:Array.from({length:7},(_,i)=>+(i===k)),...o}),R*seconds)),notes:(o.notes??opts.notes).filter(n=>n[4]===k).map(n=>[n[0]*unit,(n[0]+n[1])*unit,n[2]]).filter(n=>n[0]<seconds-.4)});
export const tune=[[0,69],[1,71],[2,72],[3,76],[4,74],[5,72],[6,71],[7,67],[8,69],[9.5,69],[10,72],[11,71],[12,69],[13,64],[14,69]];
// Another tune for every number, in a minor key, its steps and lengths drawn from a seed.
export function anyTune(n,low){
 let s=n,b=0,step=0;const out=[],draw=()=>(s=s*16807%2147483647)/2147483647,scale=[0,2,3,5,7,8,10];
 while(b<15){out.push([b,low+12*Math.floor(step/7)+scale[(step%7+7)%7]]);b+=[.5,1,1,1,1.5,2][Math.floor(draw()*6)];step+=Math.round((draw()*2-1)*3.4);if(step>7)step-=4;if(step<-5)step+=4}
 return out
}
export const plain=(k,gap,line=tune)=>solo(k,11,{notes:line.map(([b,p],i)=>[b*360,Math.round(360*gap*(line===tune?1:Math.min(1,(line[i+1]?.[0]??b+1)-b))),p,90,k])});
// A voice from first principles: harmonics of a gliding pitch through the three formants of a vowel.
const vowels={a:[730,1090,2440],i:[270,2290,3010],o:[570,840,2410],e:[530,1840,2480],u:[300,870,2240]};
export function voice(seconds,f0,loud,vowel){
 const x=new Float32Array(R*seconds);let phase=0;
 for(let i=0;i<x.length;i++){
  const t=i/R,f=f0(t),a=f?loud(t):0;if(!a)continue;phase+=f/R;let v=0;
  for(let h=1;h*f<5000;h++){let g=0;for(const [k,c] of vowels[vowel(t)].entries())g+=[1,.5,.25][k]/(1+((h*f-c)/(60+40*k))**2);v+=(g+.02)*Math.sin(2*Math.PI*h*phase)/h**.5}
  x[i]=.25*a*v
 }
 return x
}
export const inside=(list,t)=>list.find(n=>t>=n[0]&&t<n[1]),hz=key=>440*2**((key-69)/12),shape=(n,t,rise=.03,fall=.05)=>Math.min(1,(t-n[0])/rise,(n[1]-t)/fall);
export function sung({cents=0,scoop=0,slide=0,line=tune,down=12}={}){
 const notes=line.map(([b,p],i)=>[.3+b*.45,.3+(line[i+1]?.[0]??15.5)*.45-(i%4===3?.12:.015),p-down]);
 const f0=t=>{const n=inside(notes,t);if(!n)return 0;const u=t-n[0],k=notes.indexOf(n),from=notes[k-1],begin=from&&slide&&u<slide?(from[2]-n[2])*100*(1-u/slide):0;return hz(n[2]+(cents*Math.sin(2*Math.PI*5.6*u)*Math.min(1,u/.12)-scoop*Math.max(0,1-u/.07)+begin)/100)};
 return {x:voice(7.8,f0,t=>shape(inside(notes,t),t),t=>'aioeu'[notes.indexOf(inside(notes,t))%5]),notes,f0}
}
export const withNoise=(s,db)=>{const e=Math.sqrt(s.x.reduce((a,v)=>a+v*v,0)/s.x.length),gain=e*10**(-db/20)*Math.sqrt(3);return {...s,x:s.x.map(v=>v+gain*noise())}};
