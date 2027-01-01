// The render meter reads known signals right, agrees with FFmpeg and the page's own loudness
// meter on our music, and finds planted clicks, bad loops and silence.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {source} from '../tools/source.mjs';
import {make,render} from './lib/engine.mjs';
import {bloodModule} from './lib/blood.mjs';
import {loudness} from './lib/measure.mjs';
const {BloodMeter,meterJob,loudnessMeter}=new Function(source('blood','meter','loudness')+';return {BloodMeter,meterJob,loudnessMeter}')(),module=bloodModule('meter');
const close=(a,b,by,what)=>assert(Math.abs(a-b)<=by,what+': '+a+' against '+b),tone=(rate,seconds,f,amp=.5,phase=0)=>Float32Array.from({length:Math.round(rate*seconds)},(_,i)=>amp*Math.sin(2*Math.PI*f*i/rate+phase)),measure=(L,R,rate,title)=>meterJob({module,L,R,rate,title},()=>{}).result;
// A 997 Hz tone in both channels reads its own peak level, at any rate. A quarter-rate tone hides its peak between samples.
for(const rate of [22050,44100,48000,96000]){const x=tone(rate,4,997),m=measure(x,x,rate);close(m.lufs,-6.02,.1,rate+' Hz');close(m.shortTerm,-6.02,.1,'short term');close(m.truePeak,-6.02,.05,'true peak');assert(m.range<.05);assert.equal(m.correlation.toFixed(3),'1.000');assert.deepEqual(m.clicks,[])}
const hidden=tone(48000,1,12000,1,Math.PI/4).map((x,i)=>x*Math.min(1,i/4800,(48000-i)/4800)),m0=measure(hidden,hidden.map(x=>-x),48000);close(m0.samplePeak,-3.01,.01,'sample peak');close(m0.truePeak,0,.1,'true peak');assert.equal(m0.correlation.toFixed(3),'-1.000');
// Our chorus, against FFmpeg and the page's ungated meter. Blocks of any size give the same answer.
const {instantiate,opts}=make(),{data}=render(instantiate({...opts,polish:{power:true,carve:true,pump:true,punch:true,wide:true,master:true}}),48000*14),n=data.length/2,L=new Float32Array(n),R=new Float32Array(n);
for(let i=0;i<n;i++){L[i]=data[2*i];R[i]=data[2*i+1]}
const t=performance.now(),mix=measure(L,R,48000,'Duath Maethor'),ms=performance.now()-t,ff=loudness(data),old=loudnessMeter();old.add(L,R);
console.log('chorus '+mix.lufs.toFixed(2)+' LUFS, FFmpeg '+ff.lufs+', page '+old.read().toFixed(2)+', true peak '+mix.truePeak.toFixed(2)+', '+Math.round(14000/ms)+' times real time with the sheet');
close(mix.lufs,ff.lufs,.1,'loudness');close(mix.samplePeak,ff.peak,.06,'peak');close(old.read(),mix.lufs,.5,'page meter');assert(mix.truePeak>=mix.samplePeak);assert.deepEqual(mix.clicks,[],'the chorus has no clicks');
const live=new BloodMeter(module,48000,n),size=live.host.memory.byteLength;for(let i=0,k=1;i<n;i+=k,k=k*7%509+1)live.add(L.subarray(i,i+k),R.subarray(i,i+k));
assert.equal(live.host.memory.byteLength,size,'adding blocks reserves nothing');const again=live.read();close(again.lufs,mix.lufs,1e-9,'small blocks');close(again.truePeak,mix.truePeak,1e-9,'small blocks');assert.equal(live.curve(3).length,again.hops);assert.throws(()=>live.add(new Float32Array(9)),/longer than/);live.free();
// The sheet is a whole PNG.
const png=Buffer.from(mix.sheet),parts=[];assert.equal(png.toString('latin1',1,4),'PNG');for(let at=8;at<png.length;at+=12+png.readUInt32BE(at)){const type=png.toString('latin1',at+4,at+8);if(type==='IDAT')parts.push(png.subarray(at+8,at+8+png.readUInt32BE(at)))}
assert.equal(zlib.inflateSync(Buffer.concat(parts)).length,640*(1+3*1440));if(process.argv[2])fs.writeFileSync(process.argv[2],png);
// Planted breaks in one part: steps and dropped samples at known times. Nothing else is reported.
const solo=render(instantiate({...opts,mix:[0,0,0,1,0,0,0]}),48000*14).data,part=Float32Array.from({length:n},(_,i)=>solo[2*i]),spots=[.4,2,4.45,7.1,9.7,12.4],broke=part.slice();
assert.deepEqual(measure(part,part,48000).clicks,[],'the part has no clicks');
for(const [k,s] of spots.entries()){const at=Math.round(s*48000);if(k%2){for(let i=at;i<at+3;i++)broke[i]+=.1}else for(let i=at;i<n;i++)broke[i]+=.1*Math.exp(-(i-at)/4800)}
assert.deepEqual(measure(broke,part,48000).clicks.map(c=>c.at.toFixed(2)),spots.map(s=>s.toFixed(2)));
// A break in the last, part-full stretch counts too, at any rate.
for(const rate of [22050,44100,48000]){const x=tone(rate,2,220,.3);x[2*rate-50]+=.1;assert.deepEqual(measure(x,x,rate).clicks.map(c=>Math.round(c.at*rate)),[2*rate-50])}
const soft=tone(48000,3,220,.3);for(const s of [.7,2.2])soft[Math.round(s*48000)]+=.03;assert.deepEqual(measure(soft,soft,48000).clicks.map(c=>c.at.toFixed(3)),['0.700','2.200']);
// A tone that fits its loop joins cleanly. One cut short does not. Silence and broken samples are told apart.
const loop=tone(48000,2,200),cut=loop.subarray(0,loop.length-60);assert(measure(loop,loop,48000).seam.ok);assert(!measure(cut,cut,48000).seam.ok);
const padded=new Float32Array(48000*3);padded.set(tone(48000,1,300),36000);padded[100]=NaN;const p=measure(padded,padded,48000);close(p.silence.before,.75,.001,'silence before');close(p.silence.after,1.25,.001,'silence after');assert.equal(p.broken,2);
const off=loop.map(x=>x+.02),none=measure(new Float32Array(48000),new Float32Array(48000),48000);close(measure(off,off,48000).dc[0],.02,1e-4,'DC');assert.equal(none.lufs,null);assert.equal(none.silence.before,1);
assert.throws(()=>measure(loop,loop.subarray(9),48000),/differ in length/);assert.equal(measure(loop,loop,48000,null).sheet,null);
assert.throws(()=>new BloodMeter(module,1000,100),/cannot be measured/);
console.log('Meter passed.');
