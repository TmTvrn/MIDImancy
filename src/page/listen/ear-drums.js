// Listen, for drums: attacks in five bands, then kick, snare, tom or hat by which bands
// jumped. A hat that lands with a snare is hidden in its noise, so it is left out.
function hearDrums(x,rate=22050){
 const N=1024,hop=128,frames=Math.max(0,Math.ceil(x.length/hop)),edges=[[35,115],[160,420],[1500,4000],[4500,7500],[7500,10500]].map(e=>e.map(f=>Math.round(f*N/rate))),bands=edges.map(()=>new Float32Array(frames));
 const cosT=new Float64Array(N/2),sinT=new Float64Array(N/2),rev=new Uint16Array(N),win=new Float64Array(N);
 for(let i=0;i<N/2;i++){cosT[i]=Math.cos(2*Math.PI*i/N);sinT[i]=Math.sin(2*Math.PI*i/N)}
 for(let i=0;i<N;i++){rev[i]=rev[i>>1]>>1|(i&1?N/2:0);win[i]=.5-.5*Math.cos(2*Math.PI*i/N)}
 const re=new Float64Array(N),im=new Float64Array(N);
 for(let t=0;t<frames;t++){
  for(let i=0;i<N;i++){const j=t*hop+i-N/2;re[rev[i]]=j>=0&&j<x.length?x[j]*win[i]:0}im.fill(0);
  for(let n=2;n<=N;n*=2)for(let a=0;a<N;a+=n)for(let k=0;k<n/2;k++){const w=k*N/n,p=a+k,q=p+n/2,r=re[q]*cosT[w]+im[q]*sinT[w],s=im[q]*cosT[w]-re[q]*sinT[w];re[q]=re[p]-r;im[q]=im[p]-s;re[p]+=r;im[p]+=s}
  edges.forEach(([a,b],k)=>{let e=0;for(let i=a;i<=b;i++)e+=re[i]*re[i]+im[i]*im[i];bands[k][t]=e})
 }
 // Each band against its own loud moments, so a quiet hat counts as much as a loud kick.
 const top=bands.map(b=>[...b].sort((p,q)=>q-p)[Math.floor(frames*.01)]||1e-12);
 const before=(b,t)=>{let m=Infinity;for(let i=Math.max(0,t-7);i<=Math.max(0,t-3);i++)m=Math.min(m,b[i]);return m},after=(b,t)=>{let m=0;for(let i=t;i<Math.min(frames,t+7);i++)m=Math.max(m,b[i]);return m};
 const jump=(k,t)=>10*Math.log10((after(bands[k],t)+top[k]*1e-4)/(before(bands[k],t)+top[k]*1e-4)),size=(k,t)=>10*Math.log10(after(bands[k],t)/top[k]+1e-9);
 return {bands,top,frames,jump,size,hop,rate}
}
function decodeDrums(h){
 const {bands,top,frames,jump,size,hop,rate}=h,rise=new Float32Array(frames),out=[];
 for(let k=0;k<5;k++)for(let t=2;t<frames;t++)rise[t]+=Math.max(0,10*Math.log10((bands[k][t]+top[k]*1e-3)/(bands[k][t-2]+top[k]*1e-3)));
 for(let t=2,last=-99;t<frames;t++){
  let peak=rise[t]>6;for(let i=Math.max(0,t-5);peak&&i<Math.min(frames,t+6);i++)if(rise[i]>rise[t]||rise[i]===rise[t]&&i<t)peak=false;
  if(!peak||t-last<8)continue;
  const J=[0,1,2,3,4].map(k=>jump(k,t)),Z=[0,1,2,3,4].map(k=>size(k,t)),at=t*hop/rate,hits=[];
  const kick=J[0]>12&&Z[0]>-9,snare=J[2]>10&&Z[2]>(kick?-7:-13)&&J[1]>8;
  if(kick)hits.push([36,Z[0]]);
  if(snare)hits.push([38,Z[2]]);
  if(!kick&&!snare&&J[1]>7&&Z[1]>-9)hits.push([Z[0]>-12?41:45,Z[1]]);
  if(!snare&&J[4]>5&&Z[4]>-28&&(!kick||J[4]>J[2]+2)){let ring=0;for(let i=t+22;i<Math.min(frames,t+30);i++)ring=Math.max(ring,bands[4][i]);hits.push([10*Math.log10(ring/top[4]+1e-9)>Z[4]-13?46:42,Z[4]])}
  if(hits.length)last=t;
  for(const [pitch,level] of hits)out.push({start:at,end:at+.08,pitch,strength:1,level,doubt:''})
 }
 return out
}
