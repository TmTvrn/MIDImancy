// FLAC decoder for sample packs and imported SFZ libraries. Written from RFC 9639.
// Exact, so loop points stay on their frames. 16-bit files stay 16-bit in memory.
function flacInfo(bytes){
 const u8=ArrayBuffer.isView(bytes)?new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength):new Uint8Array(bytes);
 if(u8.length<42||u8[0]!==0x66||u8[1]!==0x4c||u8[2]!==0x61||u8[3]!==0x43)throw Error('Not a FLAC file.');
 const info={format:'flac',bits:0,channels:0,sampleRate:0,frames:0,dataOffset:0,loops:[],unity:null,fine:0,inst:null,warnings:[]};
 for(let p=4,last=false;!last;){
  if(p+4>u8.length)throw Error('The FLAC file is cut off.');
  last=u8[p]>127;const type=u8[p]&127,size=u8[p+1]<<16|u8[p+2]<<8|u8[p+3],b=p+4;
  if(type===0){
   if(size<34||b+34>u8.length)throw Error('The FLAC file is cut off.');
   info.sampleRate=u8[b+10]<<12|u8[b+11]<<4|u8[b+12]>>4;info.channels=(u8[b+12]>>1&7)+1;info.bits=((u8[b+12]&1)<<4|u8[b+13]>>4)+1;
   info.frames=(u8[b+13]&15)*2**32+(u8[b+14]*2**24+(u8[b+15]<<16|u8[b+16]<<8|u8[b+17]))
  }
  p=b+size;info.dataOffset=p
 }
 if(!info.sampleRate)throw Error('The FLAC file has no stream information.');
 if(info.bits>24)throw Error('FLAC files above 24-bit are not supported.');
 if(!info.frames)throw Error('This FLAC file does not say how long it is. Encode it again.');
 return info
}
function decodeFlac(bytes){
 const u8=ArrayBuffer.isView(bytes)?new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength):new Uint8Array(bytes);
 const info=flacInfo(u8),{channels,frames:total}=info,used=Math.min(2,channels),end=u8.length*8;
 // A frame holds at most 65535 samples in at least 10 bytes, so a false length cannot claim gigabytes.
 if(total>u8.length/10*65535)throw Error('The FLAC file is cut off.');
 if(channels>2)info.warnings.push(`Only the first two of ${channels} channels are used.`);
 const whole=info.bits<=16,data=Array.from({length:used},()=>whole?new Int16Array(total):new Float32Array(total));
 const scale=whole?2**(16-info.bits):2**(1-info.bits);
 const block=Array.from({length:channels},()=>new Int32Array(65536)),coefs=new Float64Array(36),wave=new Float64Array(65540),fixed=[[],[1],[2,-1],[3,-3,1],[4,-6,4,-1]];
 let at=info.dataOffset*8;
 // The next 32 bits, left aligned. At least 25 of them are valid.
 const peek=()=>{const p=at>>>3;return (u8[p]<<24|u8[p+1]<<16|u8[p+2]<<8|u8[p+3])<<(at&7)};
 const bits=n=>{if(!n)return 0;if(n>24){const hi=bits(n-16);return hi*65536+bits(16)}const x=peek()>>>32-n;at+=n;return x};
 const signed=n=>{if(!n)return 0;const x=bits(n),half=2**(n-1);return x>=half?x-2*half:x};
 const unary=()=>{let n=0;for(;;){const x=peek(),z=Math.clz32(x),have=25;if(z<have){at+=z+1;return n+z}n+=have;at+=have;if(at>end)throw Error('The FLAC file is cut off.')}};
 function residual(x,order,n){
  const wide=bits(2),parts=1<<bits(4),size=n/parts;
  if(wide>1||size!==Math.floor(size)||size<order)throw Error('The FLAC file is damaged.');
  for(let part=0,i=order;part<parts;part++){
   const stop=(part+1)*size,k=bits(wide?5:4);
   if(k===(wide?31:15)){const w=bits(5);for(;i<stop;i++)x[i]=signed(w)}
   else for(;i<stop;i++){
    // Most codes fit in one look: zeros, a one, then k bits.
    const p=at>>>3,look=(u8[p]<<24|u8[p+1]<<16|u8[p+2]<<8|u8[p+3])<<(at&7),z=Math.clz32(look);let v;
    if(z+k<25){at+=z+1+k;v=z<<k|look<<z+1>>>1>>>31-k}
    else{const q=unary();if(k<=16){v=q<<k|(k?peek()>>>32-k:0);at+=k}else v=q*2**k+bits(k)|0}
    x[i]=v>>>1^-(v&1)
   }
   if(at>end)throw Error('The FLAC file is cut off.')
  }
 }
 function subframe(x,n,bps){
  if(bits(1))throw Error('The FLAC file is damaged.');
  const type=bits(6);let waste=0;if(bits(1))waste=unary()+1;bps-=waste;
  if(type===0)x.fill(signed(bps),0,n);
  else if(type===1)for(let i=0;i<n;i++)x[i]=signed(bps);
  else{
   const lpc=type>=32,order=lpc?type-31:type-8;if(order<0||order>32||!lpc&&order>4||order>n)throw Error('The FLAC file is damaged.');
   for(let i=0;i<order;i++)x[i]=signed(bps);
   let shift=0,precision=3;
   if(lpc){precision=bits(4)+1;shift=signed(5);if(precision>15||shift<0)throw Error('The FLAC file is damaged.');for(let i=0;i<order;i++)coefs[i]=signed(precision)}
   else for(let i=0;i<order;i++)coefs[i]=fixed[order][i];
   residual(x,order,n);
   // Sums can pass 32 bits, and stay exact as doubles. Four taps a pass; coefficients past the last are zero.
   const q=2**-shift;coefs.fill(0,order,order+3);
   for(let i=0;i<order;i++)wave[i+4]=x[i];
   for(let i=order;i<n;i++){
    let s=0;for(let j=0,k=i+3;j<order;j+=4,k-=4)s+=coefs[j]*wave[k]+coefs[j+1]*wave[k-1]+coefs[j+2]*wave[k-2]+coefs[j+3]*wave[k-3];
    wave[i+4]=x[i]+=Math.floor(s*q)
   }
  }
  if(waste)for(let i=0;i<n;i++)x[i]<<=waste
 }
 let done=0;
 while(done<total){
  if(at+80>end)throw Error('The FLAC file is cut off.');
  if(bits(15)!==0x7ffc)throw Error('The FLAC file is damaged.');
  bits(1);const size=bits(4),rate=bits(4),mode=bits(4);bits(4);
  let lead=bits(8);while(lead>=192){bits(8);lead=lead<<1&255}
  const n=size===1?192:size===6?bits(8)+1:size===7?bits(16)+1:size<6?576<<size-2:256<<size-8;
  if(rate===12)bits(8);else if(rate>12)bits(16);bits(8);
  if(!size||mode>10||(mode<8?mode+1:2)!==channels||n>65536)throw Error('The FLAC file is damaged.');
  for(let c=0;c<channels;c++)subframe(block[c],n,info.bits+(mode===8&&c===1||mode===9&&c===0||mode===10&&c===1?1:0));
  const [a,b]=block;
  if(mode===8)for(let i=0;i<n;i++)b[i]=a[i]-b[i];
  else if(mode===9)for(let i=0;i<n;i++)a[i]+=b[i];
  else if(mode===10)for(let i=0;i<n;i++){const s=b[i],m=2*a[i]+(s&1);a[i]=m+s>>1;b[i]=m-s>>1}
  const m=Math.min(n,total-done);
  for(let c=0;c<used;c++){const x=block[c],y=data[c];for(let i=0;i<m;i++)y[done+i]=x[i]*scale}
  done+=m;at=(at+7&~7)+16
 }
 return Object.assign(info,{data})
}
const isFlac=b=>b.length>3&&b[0]===0x66&&b[1]===0x4c&&b[2]===0x61&&b[3]===0x43;
const soundInfo=b=>isFlac(b)?flacInfo(b):wavInfo(b),decodeSound=b=>isFlac(b)?decodeFlac(b):decodeWav(b);
// Decodes several files and gives {error} for one that fails. FLAC goes to workers, which
// need only the two functions above, so the page keeps answering. WAV is a plain copy.
async function decodeSounds(list){
 const out=[],here=i=>{try{out[i]=decodeSound(list[i])}catch(e){out[i]={error:e.message}}};
 const queue=[...list.keys()].filter(i=>typeof Worker!=='undefined'&&isFlac(list[i])||here(i));
 if(!queue.length)return out;
 const code=URL.createObjectURL(new Blob([flacInfo+'\n'+decodeFlac+`;
onmessage=({data})=>{let sound;try{sound=decodeFlac(data)}catch(e){sound={error:e.message}}postMessage(sound,(sound.data??[]).map(d=>d.buffer))}`],{type:'text/javascript'}));
 const one=()=>new Promise(done=>{
  const worker=new Worker(code);let i;
  const next=()=>{i=queue.shift();if(i===undefined){worker.terminate();done()}else worker.postMessage(list[i])};
  worker.onmessage=({data})=>{out[i]=data;next()};
  // A browser that will not run the worker decodes on the page.
  worker.onerror=()=>{here(i);while((i=queue.shift())!==undefined)here(i);worker.terminate();done()};next()
 });
 await Promise.all(Array.from({length:Math.min(queue.length,Math.max(1,Math.min(3,(navigator.hardwareConcurrency||2)-1)))},one));
 URL.revokeObjectURL(code);
 return out
}
