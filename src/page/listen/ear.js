// Listen: audio to notes. Basic Pitch (Spotify, Apache-2.0) run in plain JavaScript.
// createEar builds the model from its packed weights and has no outside references, so
// the page can hand its source to a worker. Audio is mono at 22,050 Hz.
function createEar(packed){
 const WIN=43844,HOP=256,FRAMES=172,EDGE=15,STEP=WIN-2*EDGE*HOP,KEEP=FRAMES-2*EDGE,RATE=22050,LEAD=8;
 const half=new Float32Array(packed.length>>1),view=new DataView(packed.buffer,packed.byteOffset,packed.byteLength);
 for(let i=0;i<half.length;i++){const h=view.getUint16(2*i,true),e=h>>10&31,m=h&1023;half[i]=(h>>15?-1:1)*(e?2**(e-15)*(1+m/1024):2**-14*m/1024)}
 let at=0;const take=n=>half.subarray(at,at+=n);
 const sin=take(36*256),cos=take(36*256),low=take(256),scale=take(309),[gain]=take(1),[shift]=take(1);
 const conv=(out,inp,h,w,stride,ph,pw)=>({w:take(out*inp*h*w),b:take(out),out,inp,h,wide:w,stride,ph,pw});
 const contourA=conv(8,8,3,39,1,1,19),contourB=conv(1,8,5,5,1,2,2),noteA=conv(32,1,7,7,3,3,2),noteB=conv(1,32,7,3,1,3,1),onsetA=conv(32,8,5,5,3,2,1),onsetB=conv(1,33,3,3,1,1,1);
 // Two-dimensional convolution over [channel, frame, bin]. A window keeps only its middle
 // frames, so each layer fills those and the few beside them that later layers look at.
 function run(c,x,bins,beside){
  const from=EDGE-beside,to=FRAMES-from,cols=Math.floor((bins+2*c.pw-c.wide)/c.stride)+1,y=new Float32Array(c.out*FRAMES*cols),{stride}=c;
  const wide=bins+2*c.pw,rows=FRAMES+2*c.ph,p=new Float32Array(c.inp*rows*wide+4);
  for(let i=0;i<c.inp;i++)for(let t=0;t<FRAMES;t++)p.set(x.subarray((i*FRAMES+t)*bins,(i*FRAMES+t+1)*bins),(i*rows+t+c.ph)*wide+c.pw);
  for(let o=0;o<c.out;o++){
   y.fill(c.b[o],o*FRAMES*cols,(o+1)*FRAMES*cols);
   for(let i=0;i<c.inp;i++)for(let kh=0;kh<c.h;kh++)for(let kw=0;kw<c.wide;kw+=4){
    // Four taps a pass. Missing taps at the end count as zero.
    const k=((o*c.inp+i)*c.h+kh)*c.wide,g=c.w[k+kw],g1=kw+1<c.wide?c.w[k+kw+1]:0,g2=kw+2<c.wide?c.w[k+kw+2]:0,g3=kw+3<c.wide?c.w[k+kw+3]:0;
    for(let t=from;t<to;t++){
     let a=(i*rows+t+kh)*wide+kw;const row=(o*FRAMES+t)*cols;
     for(let j=row,end=row+cols;j<end;j++,a+=stride)y[j]+=g*p[a]+g1*p[a+1]+g2*p[a+2]+g3*p[a+3]
    }
   }
  }
  return y
 }
 const relu=x=>{for(let i=0;i<x.length;i++)if(x[i]<0)x[i]=0;return x},sigmoid=x=>{for(let i=0;i<x.length;i++)x[i]=1/(1+Math.exp(-x[i]));return x};
 // Constant-Q magnitude: nine octaves, each from audio at half the rate of the one above.
 function spectrum(x){
  const all=new Float32Array(FRAMES*324);let hop=HOP;
  for(let octave=8;octave>=0;octave--){
   const n=x.length,p=new Float32Array(n+256);p.set(x,128);for(let i=1;i<=128;i++){p[128-i]=x[i];p[127+n+i]=x[n-1-i]}
   for(let t=0;t<FRAMES;t++)for(let k=0;k<36;k++){
    let a=0,b=0;const s=t*hop,w=k*256;for(let i=0;i<256;i++){const v=p[s+i];a+=v*sin[w+i];b+=v*cos[w+i]}
    all[t*324+octave*36+k]=Math.hypot(a,b)
   }
   if(octave){const y=new Float32Array((n>>1));for(let j=0;j<y.length;j++){let a=0;for(let i=0;i<256;i++){const v=2*j+i-127;if(v>=0&&v<n)a+=x[v]*low[i]}y[j]=a}x=y;hop>>=1}
  }
  const q=new Float32Array(FRAMES*309);let lo=Infinity,hi=-Infinity;
  for(let t=0;t<FRAMES;t++)for(let k=0;k<309;k++){const m=all[t*324+15+k]*scale[k],d=10*Math.log10(m*m+1e-10);q[t*309+k]=d;if(d<lo)lo=d;if(d>hi)hi=d}
  // Loudness of each key: its first three partials, held near the first so a lower octave stays dark, before the model's own scaling.
  const loud=new Float32Array(FRAMES*88);
  for(let t=0;t<FRAMES;t++)for(let p=0;p<88;p++){let e=0,own=0;for(const h of [0,36,57]){let m=-100;for(let j=-1;j<2;j++){const b=p*3+h+j;if(b>=0&&b<309&&q[t*309+b]>m)m=q[t*309+b]}e+=10**(m/10);if(!h)own=e}loud[t*88+p]=Math.min(e,own*10)}
  const span=hi-lo;for(let i=0;i<q.length;i++)q[i]=(span?(q[i]-lo)/span:0)*gain+shift;
  return {q,loud}
 }
 // The model hears each frame beside itself shifted by an octave down and seven harmonics up.
 const shifts=[-36,0,36,57,72,84,93,101];
 function window(x){
  const {q,loud}=spectrum(x),stack=new Float32Array(8*FRAMES*264);
  shifts.forEach((s,c)=>{for(let t=0;t<FRAMES;t++)for(let k=0;k<264;k++){const j=k+s;if(j>=0&&j<309)stack[(c*FRAMES+t)*264+k]=q[t*309+j]}});
  const contour=sigmoid(run(contourB,relu(run(contourA,stack,264,9)),264,7)),note=sigmoid(run(noteB,relu(run(noteA,contour,264,4)),88,1));
  const both=new Float32Array(33*FRAMES*88);both.set(note);both.set(relu(run(onsetA,stack,264,1)),FRAMES*88);
  return {note,loud,onset:sigmoid(run(onsetB,both,88,0))}
 }
 const time=k=>{const w=Math.floor(k/KEEP);return Math.max(0,(w*STEP+(k-w*KEEP-LEAD)*HOP)/RATE)};
 // Frame-by-frame likelihoods for 88 keys. progress may be async, so a caller can breathe.
 // Windows do not depend on each other: share [k, n] hears the kth of n parts, for join to put together.
 async function hear(x,progress,[k,n]=[0,1]){
  // A little silence first, so a note on the very first frame still has an attack.
  const pad=(EDGE+LEAD)*HOP,size=x.length,all=Math.ceil((size+pad)/STEP),first=Math.floor(all*k/n),windows=Math.floor(all*(k+1)/n)-first,note=new Float32Array(windows*KEEP*88),onset=new Float32Array(windows*KEEP*88),loud=new Float32Array(windows*KEEP*88);
  for(let w=0;w<windows;w++){
   const part=new Float32Array(WIN),s=(first+w)*STEP-pad;for(let i=Math.max(0,-s);i<WIN&&s+i<size;i++)part[i]=x[s+i];
   const y=window(part);note.set(y.note.subarray(EDGE*88,(FRAMES-EDGE)*88),w*KEEP*88);onset.set(y.onset.subarray(EDGE*88,(FRAMES-EDGE)*88),w*KEEP*88);
   loud.set(y.loud.subarray(EDGE*88,(FRAMES-EDGE)*88),w*KEEP*88);
   if(progress)await progress((w+1)/windows)
  }
  let frames=windows*KEEP;while(frames&&time(first*KEEP+frames-1)>size/RATE)frames--;
  return {note,onset,loud,frames}
 }
 function join(parts){
  const whole={frames:parts.reduce((n,p)=>n+p.frames,0)};
  for(const k of ['note','onset','loud']){let at=0;whole[k]=new Float32Array(whole.frames*88);for(const p of parts){whole[k].set(p[k].subarray(0,p.frames*88),at);at+=p.frames*88}}
  return whole
 }
 // Likelihoods to notes, after Basic Pitch's own decoder. Then a pass of ours marks doubtful notes:
 // an echo repeats a louder note of the same pitch, an overtone starts with a louder note
 // and sits on one of its harmonics. The caller decides whether to drop or flag them.
 function decode({note,onset,loud,frames},{start=.5,hold=.3,least=6,low=21,high=108,echo=3}={}){
  const on=new Float32Array(frames*88),left=note.slice(0,frames*88);let top=0,rise=0;
  for(let t=2;t<frames;t++)for(let p=0;p<88;p++){const i=t*88+p,d=Math.max(0,Math.min(note[i]-note[i-88],note[i]-note[i-176]));on[i]=d;if(d>rise)rise=d}
  for(let i=0;i<frames*88;i++)if(onset[i]>top)top=onset[i];
  for(let i=0;i<frames*88;i++)on[i]=Math.max(onset[i],rise?on[i]*top/rise:0);
  // Decibels just after the attack, less what was already ringing.
  const level=(t,p)=>{let m=0,b=Infinity;for(let k=t;k<Math.min(frames,t+12);k++)m=Math.max(m,loud[k*88+p]);for(let k=Math.max(0,t-6);k<t;k++)b=Math.min(b,loud[k*88+p]);return 10*Math.log10(Math.max(m-(b<Infinity?b*.5:0),m*.05,1e-12))};
  const found=[];
  for(let t=frames-2;t>0;t--)for(let p=87;p>=0;p--){
   const i=t*88+p;if(on[i]<start||on[i]<=on[i-88]||on[i]<=on[i+88])continue;
   let u=t+1,quiet=0;while(u<frames-1&&quiet<11){quiet=left[u*88+p]<hold?quiet+1:0;u++}
   u-=quiet;if(u-t<=least)continue;
   let sum=0;for(let k=t;k<u;k++){const j=k*88+p;sum+=note[j];left[j]=0;if(p<87)left[j+1]=0;if(p)left[j-1]=0}
   if(p+21>=low&&p+21<=high)found.push({start:time(t),end:time(u),pitch:p+21,strength:sum/(u-t),level:level(t,p),doubt:''})
  }
  found.sort((a,b)=>a.start-b.start||a.pitch-b.pitch);
  for(const a of found)for(const b of found){
   if(b.start>a.start+.05)break;
   const later=a.start-b.start,up=a.pitch-b.pitch;
   if(!up&&later>.08&&later<3&&a.level<b.level-echo){a.doubt='echo';break}
   if(later<=.05&&[12,19,24,28,31].includes(up)&&!b.doubt&&a.level<b.level-6&&a.end<=b.end+.12){a.doubt='overtone';break}
  }
  return found
 }
 return {hear,join,decode}
}
