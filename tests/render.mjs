// The arrangement render: the room in a session, files that line up and add up, the loop,
// the return in the engine, the zip, and the command, twice, with the same bytes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {openStudio,root} from '../tools/page.mjs';
import {make,render,send} from './lib/engine.mjs';
const {run,ctx}=openStudio(),plain=x=>JSON.parse(JSON.stringify(x)),db=x=>20*Math.log10(x),peak=(n,f)=>{let p=0;for(let i=0;i<n;i++)p=Math.max(p,Math.abs(f(i)));return p};
// A session that uses no room keeps its older form. A room comes back as it was, and a strange one is refused.
const factory=plain(run('session()'));assert(!('room' in factory));
const saved={...structuredClone(factory),room:{id:'vanguard_club',sends:[.5,0,0,.25,0,0,0]}};
ctx.s=saved;run('restoreSession(s)');assert.deepEqual(plain(run('session()')),saved);
for(const room of [null,{},{id:'cave',sends:[1,0,0,0,0,0,0]},{id:'guildhall',sends:[1]},{id:'guildhall',sends:[2,0,0,0,0,0,0]},{id:'guildhall',sends:Array(7).fill(0)},{id:'guildhall',sends:Array(7).fill('1')},{id:'guildhall',sends:[1,0,0,0,0,0,0],size:3}]){ctx.s={...factory,room};assert.throws(()=>run('validateSession(s)'),/Invalid room/)}
ctx.s=factory;run('restoreSession(s)');assert.deepEqual(plain(run('session()')),factory);
// With Boost off the mix is .92 tanh of the stems and the room, in every form and at both rates.
const bounce=async(s,o)=>{ctx.s=s;ctx.o={stems:true,room:true,check:true,strict:true,...o};run('restoreSession(s)');return run('renderArrangement(o)')};
const off={...saved,muted:[4],polish:{power:false,carve:true,pump:true,punch:true,wide:true,master:true}};
for(const o of [{rate:44100,form:'song',lead:.25,tail:2},{rate:48000,form:'loop'}]){
 const {frame,files,raw,skipped,missing}=await bounce(off,o),n=frame.frames,mix=files[0],rest=files.slice(1);
 assert.deepEqual(plain(files.map(f=>f.id)),['mix','1-lead','2-keys','3-bass','4-reply','6-pluck','7-drums','room']);
 assert.deepEqual(plain([skipped,missing]),[[{part:'pad',why:'muted'}],[]]);assert(files.every(f=>f.left.length===n&&f.right.length===n));
 assert.equal(n,Math.round(18.2857142857*o.rate)+(o.form==='song'?Math.round(.25*o.rate)+2*o.rate:0));
 const sum=i=>rest.reduce((a,f)=>a+f.left[i],0),end=n-(o.form==='song'?.03*o.rate:0),apart=peak(n,i=>sum(i)-raw.left[i]),folded=peak(end,i=>.92*Math.tanh(sum(i))-mix.left[i]);
 assert(apart<1e-6&&folded<1e-6,'The files add up: '+apart+', '+folded);
 if(o.form==='song')for(const f of files){let at=0;while(!f.left[at])at++;assert(at>=frame.lead,f.id+' starts early');assert(Math.abs(f.left[n-1])<1e-6)}
 console.log(o.form+' at '+o.rate+': stems and room against the raw mix '+db(apart).toFixed(0)+' dBFS')
}
// With Boost on, its own drums are in the stem, and the loop joins.
{const {files,raw,frame}=await bounce(saved,{form:'loop'}),n=frame.frames;assert(peak(n,i=>files.slice(1).reduce((a,f)=>a+f.right[i],0)-raw.right[i])<1e-6);
 ctx.f=files[0];ctx.fr=frame;const m=await run('measureFile(f,fr,"Loop")');assert(m.seam.ok,'The loop clicks');assert.deepEqual(plain(run('renderNotes')(m,files[0],frame)),[])}
// The return in the engine: a send, Mute and the audition switch act on it at once.
{const rate=48000,e=make(rate),tone=Float32Array.from({length:rate*4},(_,i)=>.2*Math.sin(i*.05)),rows={1:{left:tone,right:tone,rate}},start=o=>e.instantiate({notes:[],bpm:120,...o,room:{rows,sends:[0,.5,0,0,0,0,0]}}),rms=(p,n=rate/2)=>{render(p,9600);return render(p,n).rms};
 const full=rms(start({raw:true}));assert(full>.06&&full<.08);
 const p=start({raw:true});render(p,4800);for(const [m,level] of [[{mix:[1,0,1,1,1,1,1]},0],[{mix:Array(7).fill(1)},1],[{room:{hear:'dry'}},0],[{room:{hear:'room'}},1],[{room:{hear:'both',sends:[0,.25,0,0,0,0,0]}},.5],[{room:{rows:{1:null}}},0]]){send(p,m);assert(Math.abs(rms(p)-level*full)<.002,JSON.stringify(m))}
 // The dry parts go silent while the room is heard alone, and come back.
 const q=e.instantiate({});render(q,9600);send(q,{room:{rows:{},hear:'room'}});render(q,rate);assert(q.mix.every(x=>x<1e-4));send(q,{room:{hear:'both'}});render(q,rate);assert(q.mix.every(x=>x>.999))}
// A render can be stopped, and refuses what it does not know.
ctx.stop=new AbortController();const halted=run('renderArrangement({},{signal:stop.signal,progress:()=>stop.abort()})');await assert.rejects(halted,/Stopped/);
for(const o of [{rate:22050},{form:'round'},{lead:-1},{tail:1e3}]){ctx.o=o;await assert.rejects(run('renderArrangement(o)'))}
// A sound card may run at any rate, and the room follows it.
ctx.s=saved;run('restoreSession(s)');assert.deepEqual(plain(run('roomPlay(96000)')),{room:{rows:{},sends:saved.room.sends}});
// Without a room the song is never left silent by the switch that hears the room alone.
run('hearRoom("room");setRoom(null)');assert.equal(run('roomHear'),'both');
// A song that is edited during a render gives a message, not files from two versions.
{await assert.rejects(run('renderArrangement({tail:0},{progress:(x,text)=>{if(/^Rendering ./.test(text))clip.title="Edited"}})'),/changed while/);ctx.s=factory;run('restoreSession(s)')}
// Waiting for a download ends at once when it is cancelled.
run('globalThis.halt=new AbortController();globalThis.hung=orStop(new Promise(()=>{}),halt.signal);halt.abort()');await assert.rejects(run('hung'),/Stopped/);
// Two parts render at once. Stopping one leaves the other, and another rate leaves the frozen stem in place.
{const ins=Array(7).fill(null);ins[0]={id:'felt_upright',preset:3,room:1,mix:null,gain:0,touch:1,knobs:{},frozen:true};ctx.s={...factory,instruments:ins};run('restoreSession(s)');await run('modeledSettled(48000)');
 run('globalThis.halt=new AbortController();globalThis.one=partStem(0,48000,{signal:halt.signal});globalThis.two=partStem(0,44100);halt.abort()');
 await assert.rejects(run('one'),/Stopped/);assert((await run('two')).left.length>44100);
 await run('partStem(0,48000)');await run('partStem(0,44100)');assert(run('stemFits(0)'))}
// Instruments of the catalog are in the mix, in their stems and in the room, and the files still add up.
{const ins=Array(7).fill(null);ins[0]={id:'nylon_guitar',gain:0,seed:1,dry:false};ins[6]={id:'electronic',gain:-3,seed:2,dry:true};
 const {files,raw,frame,missing}=await bounce({...saved,instruments:ins},{rate:44100,tail:2}),n=frame.frames;assert.deepEqual(plain(missing),[]);assert.equal(files[1].name,'Nylon Guitar');
 assert(peak(n,i=>files.slice(1).reduce((a,f)=>a+f.left[i],0)-raw.left[i])<1e-6);for(const f of [files[1],files.at(-2),files.at(-1)])assert(peak(n,i=>f.left[i])>.001,f.id+' is silent');
 // One that cannot be rendered stops a strict render, and is named by any other.
 run('globalThis.real=renderCatalog;renderCatalog=(j,o)=>j.instrument?Promise.reject(Error("no module")):real(j,o);modeled[0].seed=9');
 await assert.rejects(run('renderArrangement({strict:true})'),/no module/);const some=await run('renderArrangement({tail:0})');assert(some.missing.some(m=>m.why==='no module'));run('renderCatalog=real')}
// A room that cannot be had is tried once and then reported, and one good render clears the trouble for the rest.
{const ins=Array(7).fill(null);ins[0]={id:'oboe',gain:0,seed:1,dry:true};ctx.s={...factory,instruments:ins,room:{id:'guildhall',sends:[.5,0,0,.5,0,0,0]}};
 run('globalThis.real=renderCatalog;globalThis.tries=0;renderCatalog=()=>{tries++;return Promise.reject(Error("offline"))};restoreSession(s)');
 const wait=ms=>new Promise(r=>setTimeout(r,ms)),until=async q=>{for(let i=0;i<300&&!run(q);i++)await wait(50);assert(run(q),q)};
 await until('roomTrouble');const tries=run('tries');assert(tries<=3);await wait(1500);assert.equal(run('tries'),tries);assert.equal(run('roomJob'),null);
 run('renderCatalog=real;stemTrouble.clear();scoreMoved();roomMoved()');await until('roomFits(0)&&roomFits(3)');assert.equal(run('roomTrouble'),'');
 // An export at another rate has its own returns.
 assert.deepEqual(plain(await run('roomSettled(44100)')),[]);assert.deepEqual(plain(run('Object.keys(roomPlay(44100).room.rows)')),['0','3']);assert(run('roomFits(0)&&roomFits(3)'));
 // A stem made for the room or a file reaches the engine that plays.
 run('node={port:{postMessage:m=>{if(m.stems?.[0])told.push(!!m.stems[0].left)}}};globalThis.told=[];stemsSent.clear();stemsReady.clear();stemsKept=[]');await run('partStem(0,48000)');assert(run('told.includes(true)'));run('node=null')}
// The zip opens, and its checksums hold.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'render-'));
try{
 const zip=run('zipFiles([{name:"a/é.txt",bytes:new TextEncoder().encode("one")},{name:"b.bin",bytes:new Uint8Array(70000).fill(7)}])');fs.writeFileSync(dir+'/x.zip',Buffer.from(await zip.arrayBuffer()));
 assert.equal(execFileSync('python3',['-c','import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print([(i.filename,i.file_size) for i in z.infolist()])',dir+'/x.zip'],{encoding:'utf8'}).trim(),"[('a/é.txt', 3), ('b.bin', 70000)]");
 // The command gives the same bytes twice. It says what it cannot do, and then writes nothing.
 const tool=(s,out,...o)=>{fs.writeFileSync(dir+'/s.json',JSON.stringify(s));return spawnSync('node',[root+'tools/render.mjs',dir+'/s.json','--out',dir+'/'+out,...o],{encoding:'utf8'})},tree=d=>fs.readdirSync(d,{recursive:true}).filter(f=>f.includes('.')).sort();
 for(const out of ['one','two']){const r=tool(saved,out,'--stems','--room','--tail','1');assert.equal(r.status,0,r.stderr)}
 assert.deepEqual(tree(dir+'/one'),tree(dir+'/two'));assert.equal(tree(dir+'/one').length,19);for(const f of tree(dir+'/one'))assert(fs.readFileSync(dir+'/one/'+f).equals(fs.readFileSync(dir+'/two/'+f)),f+' differs');
 const report=JSON.parse(fs.readFileSync(dir+'/one/report.json'));assert.equal(report.files.length,9);assert(report.sum.residualPeakDb<-120);assert.equal(report.input.sha256.length,64);assert.equal(report.room.sends.lead,.5);assert(report.files.every(f=>f.seconds===report.seconds));
 // A second render into the same folder leaves no file of the first that it did not make, and no other file is touched.
 fs.writeFileSync(dir+'/two/mine.wav','');assert.equal(tool(saved,'two','--tail','0').status,0);assert.deepEqual(tree(dir+'/two'),['mine.wav','mix.png','mix.wav','report.json']);
 const foreign=tool({...factory,samples:[null,{id:'s1',name:'My harp',gain:0},null,null,null,null,null]},'no');assert.equal(foreign.status,1);assert.match(foreign.stderr,/My harp.*imported in a browser/);
 assert.match(tool(factory,'no','--room').stderr,/nothing to a room/);assert(!fs.existsSync(dir+'/no'))
}finally{fs.rmSync(dir,{recursive:true})}
console.log('Render: room, stems, loop, return, zip and command passed.');process.exit();
