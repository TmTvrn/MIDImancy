// The second opinion: what it proposes, how the editor takes it, and whether it helps on sound
// whose notes we know. spectrum/second.mjs scores it on more.
import assert from 'node:assert/strict';
import {source} from '../tools/source.mjs';
import {openPage} from './lib/page.mjs';
import {judge,cases} from '../spectrum/second.mjs';
const {secondOpinion,opinionBars,noteSlide}=new Function(source('compare-notes','opinion')+';return {secondOpinion,opinionBars,noteSlide}')();
const n=(id,start,end,pitch,flag=null)=>({id,start,end,pitch,flag}),v=(start,end,pitch,doubt=null,bend=[])=>({start,end,pitch,doubt,bend,confidence:.9});
// One of each kind, with the reason.
const draft=[n(0,0,.4,60),n(1,.5,.9,74,'faint'),n(2,1,1.4,64),n(3,1.5,1.9,65),n(4,2,2.4,67),n(5,2.45,2.9,67),n(6,3,4,69),n(7,5,5.4,72)];
const heard=[v(.02,.4,60),v(.5,.9,62),v(1.2,1.4,64),v(1.5,1.9,66),v(2,2.9,67),v(3,3.4,69),v(3.5,4,69),v(4.5,4.8,71)],r=secondOpinion(draft,heard);
assert.deepEqual(r.proposals.map(p=>[p.kind,p.ids[0]??null]),[['pitch',1],['timing',2],['pitch',3],['join',5],['split',6],['add',null],['remove',7]]);
assert.equal(r.proposals[0].reason,'The listeners are an octave apart.');assert.equal(r.proposals[0].doubt,'faint');assert.equal(r.proposals.at(-1).confidence,null);assert.deepEqual(r.agreed,[0,4,6]);assert.equal(r.trust,'mixed');
// Where the second listener doubts itself it stays silent.
const shy=secondOpinion(draft,heard.map(x=>({...x,doubt:'faint'})));assert.equal(shy.proposals.filter(p=>p.kind!=='remove').length,0);assert(shy.unclear>=6);assert.equal(shy.trust,'none');
// Chords are refused. Notes that ring over the next one, and octave doubles, are still one line.
const line=Array.from({length:12},(_,i)=>n(i,i*.5,i*.5+.8,60+i));assert.equal(opinionBars(line),'');assert.equal(opinionBars([...line,...line.map(x=>({...x,pitch:x.pitch+12}))]),'');assert.match(opinionBars([...line,...line.map(x=>({...x,pitch:x.pitch+4}))]),/chords/);assert.match(opinionBars(line.slice(0,2)),/too few/);
// A slide settles. Vibrato and a flat singer are not slides.
const curve=f=>Array.from({length:20},(_,i)=>[i*.02,f(i*.02)]),bent=f=>noteSlide({bend:curve(f),start:0,end:.4});
const slide=bent(t=>-20-150*Math.max(0,1-t/.08));assert(Math.abs(slide.from+150)<10&&slide.seconds<=.08&&slide.seconds>=.05);assert.equal(bent(()=>-45),null);assert.equal(bent(t=>60*Math.cos(35*t)),null);assert.equal(bent(t=>-300*(1-t/.4)),null);
// ---- In the page. A stand-in listener answers, so this is about the editor alone.
const {ids,run,studio}=openPage({AbortController}),plain=x=>JSON.parse(JSON.stringify(x));
assert(!('opinions' in studio.session()),'a session that was never checked has its old form');assert(ids.second.hidden);
run(`var take=listenSong([{name:'Vocal',notes:[[0,.4,60],[.5,.9,62],[1,1.4,64],[1.45,1.9,64],[2,2.4,65],[2.5,2.9,67],[3,3.4,69],[3.5,3.9,71]].map(([start,end,pitch])=>({start,end,pitch,strength:.8,level:-20,doubt:''}))}],{bpm:120,first:0});
restoreSession(excerpt(take,0,1,'Vocal'));setRecording({parts:new Map([[0,{sound:new Float32Array(22050*5)}]]),beat:.5,origin:0,snap:false});
var tell=(a,b,pitch,bend=[])=>({start:a,end:b,pitch,bend,doubt:null,confidence:.95}),rise=Array.from({length:20},(_,i)=>[i*.02,-150*Math.max(0,1-i/4)]),asked=null;
var answer=[tell(0,.4,60),tell(.5,.9,62),tell(1,1.9,64),tell(2,2.4,66),tell(2.5,2.9,67,rise),tell(3,3.4,69),tell(3.5,3.9,71),tell(4.2,4.6,72)];
hearVoice=async(x,ask)=>{asked=[x.L.length,ask];return {melody:{notes:answer}}}`);
assert(!ids.second.hidden);const first=plain(studio.session());
await run('opinionOpen=true,askSecond()');
assert.deepEqual(plain(run('openProposals().map(p=>p.kind)')),['join','pitch','add','slide']);assert.match(ids.opinionText.textContent,/3 changes and 1 slide/);assert.equal(ids.opinionAll.hidden,false);assert.deepEqual(plain(run('asked[1]')),{melody:{}});
assert.deepEqual(plain(studio.session()).draft,first.draft,'asking changes nothing');
// Accept one, undo it, reject one, undo that.
const rows=()=>plain(run('draft.filter((_,i)=>!gone.has(i))')),before=rows(),state=()=>plain([rows(),studio.session().clip,studio.session().locks]),start=state();
ids.opinionAccept.onclick();assert.equal(rows().length,before.length-1);assert.equal(rows()[2][1],864,'the held note reaches the end of its repeat');ids.undo.onclick();assert.deepEqual(state(),start);assert.equal(run('openProposals().length'),4);
ids.opinionReject.onclick();assert.equal(run('openProposals().length'),3);assert.deepEqual(rows(),before);ids.undo.onclick();assert.equal(run('openProposals().length'),4);
// An approved note is out of reach, and comes back when it is unlocked. The one before a repeat keeps its length.
run('locks.add(4)');assert.deepEqual(plain(run('openProposals().map(p=>p.kind)')),['join','add','slide']);run('locks.delete(4);locks.add(2)');ids.opinionAll.onclick();
assert.deepEqual(rows()[2],before[2]);assert.equal(rows().length,before.length);assert(rows().some(x=>x[2]===66)&&rows().some(x=>x[2]===72));assert.deepEqual(plain(studio.session()).source,first.source,'the first draft is kept');ids.undo.onclick();assert.deepEqual(rows(),before);run('locks.delete(2)');
// A note the musician moved is left alone.
run('amend(4,[1000,300,65,90,0]);update()');assert(!run("openProposals().some(p=>p.kind==='pitch')"));run('draft[4]=source[4].slice();update()');assert.equal(run('openProposals().length'),4);
// Adjusting moves the proposal and not the draft.
run("showProposal(openProposals()[2]);$('step').value='120';adjust(0,1);adjust(120,0)");assert.deepEqual(plain(run('chosenProposal().row.slice(0,3)')),[4152,384,73]);assert.deepEqual(rows(),before);run('adjust(-120,-1)');
// A slide becomes a bend only where the sound plays one. Original keeps the controllers it had.
run("showProposal(openProposals().find(p=>p.kind==='slide'))");assert(ids.opinionAccept.disabled);assert.match(ids.opinionWhy.textContent,/cannot bend/);
run("window.midimancy.insert('ember');renderReview()");assert(!ids.opinionAccept.disabled);ids.opinionAccept.onclick();
const bend=plain(run('clip.controls[0].bend'));assert.equal(bend[0][0],2400);assert(bend[0][1]<-5500);assert.equal(bend.at(-1)[1],0);
const at=()=>plain(run('performed(notes).find(n=>n[0]===2400)'))[5]?.bend;assert(Math.abs(at()+150)<1);ids.original.onclick();assert.equal(at(),undefined);ids.draft.onclick();assert(at());
// It all survives a save, and damaged files are refused.
ids.opinionReject.onclick();const saved=plain(studio.session());studio.restoreSession(saved);assert.deepEqual(plain(studio.session()),saved);assert.equal(run('openProposals().length'),2);assert(!ids.second.hidden);ids.original.onclick();assert.equal(at(),undefined);ids.draft.onclick();
for(const spoil of [o=>{o.parts[0].proposals[0].kind='toString'},o=>{o.parts[0].proposals[0].id=99},o=>{o.parts[0].trust='yes'},o=>{o.parts[0].proposals[0].state='maybe'},o=>{o.parts.push(o.parts[0])},o=>{o.carried[0].rows=[[1]]},o=>{o.parts[0].part=6}]){const bad=plain(saved);spoil(bad.opinions);assert.throws(()=>studio.restoreSession(bad),/second opinion/)}
// The handoff lists what is open. A reply can take a pitch up.
ids.task.selectedIndex=1;ids.task.onchange();assert.match(ids.instructions.value,/second listener/);const open=plain(studio.read()).proposals,edit=open.find(p=>p.kind==='pitch');assert(open.some(p=>p.kind==='add'));
ids.reply.value=JSON.stringify({revision:studio.revision(),edits:[{id:edit.id,ticks:edit.ticks,pitch:edit.pitch}]});ids.inspect.onclick();ids.accept.onclick();assert(rows().some(x=>x[2]===66));assert(!run("openProposals().some(p=>p.kind==='pitch')"));
studio.restoreSession(first);assert(!('opinions' in studio.session()));assert(!ids.instructions.value.includes('undefined'));
// Failure and cancelling leave the draft alone and say so.
run("setRecording({parts:new Map([[0,{sound:new Float32Array(22050*5)}]]),beat:.5,origin:0});hearVoice=async()=>{throw Error('No module.')}");await run('opinionOpen=true,askSecond()');assert.match(ids.opinionText.textContent,/No module\. The draft is unchanged/);assert.deepEqual(plain(studio.session()),first);
run("hearVoice=(x,ask,{signal})=>new Promise((_,no)=>signal.addEventListener('abort',()=>no(Error('Stopped.'))))");const waiting=run('askSecond()');ids.opinionStop.onclick();await waiting;assert.match(ids.opinionText.textContent,/Stopped/);
run('showPart(6)');await run('askSecond()');assert.match(ids.opinionText.textContent,/Drums have no melody/);
// Accept all leaves the slides out. What a check knew about a note that Undo took back is not saved,
// since a session that names a missing note would not open again.
const reopens=()=>{const s=plain(studio.session());studio.restoreSession(s);return s},again=async()=>{studio.restoreSession(first);run("setRecording({parts:new Map([[0,{sound:new Float32Array(22050*5)}]]),beat:.5,origin:0,snap:false});window.midimancy.insert('ember');hearVoice=async()=>({melody:{notes:answer}})");await run('opinionOpen=true,askSecond()')};
run('answer[3].bend=rise');await again();assert(run("openProposals().some(p=>p.kind==='pitch'&&bendPlan(p,p.row[0]).rows)"));ids.opinionAll.onclick();assert.equal(studio.session().clip.controls,undefined);assert.match(ids.hint.textContent,/Slides were left out/);
await run('askSecond()');ids.undo.onclick();assert.equal(rows().length,before.length);reopens();
// So is a part whose last note went. The choice stays on a note of that part.
await again();run("gone=new Set(draft.keys());gone.delete(7);chosen=7;opinions={0:{...opinions[0],proposals:[{key:'x',kind:'remove',id:7,was:draft[7].slice(),row:null,source:[3.5,3.9],confidence:1,reason:'',doubt:null,slide:null}]}};accept(openProposals())");assert.equal(rows().length,0);reopens();
// A check that ends after its strip was closed does not move the editor.
await again();run('hearVoice=()=>new Promise(r=>finish=()=>r({melody:{notes:answer}}))');const late=run('askSecond()');run('opinionOpen=false;page=3;chosen=7;finish()');await late;assert.deepEqual(plain(run('[page,chosen]')),[3,7]);
// ---- Against known notes: it mends a sung draft and does not offer Accept all for an instrument.
const sung=await judge(cases['sung, vibrato and scoops'](2)),lead=await judge(cases['engine lead'](1));
console.log('sung: '+sung.found+' of '+sung.wrong+' wrong notes found, '+sung.spoiled+' right ones touched, F1 '+sung.before.toFixed(2)+' to '+sung.after.toFixed(2)+'. Engine lead: '+lead.trust+', F1 '+lead.before.toFixed(2)+' to '+lead.after.toFixed(2)+' if all were accepted');
assert.equal(sung.trust,'good');assert(sung.wrong>=5&&sung.found>=.9*sung.wrong&&!sung.spoiled&&sung.after>.9);assert.notEqual(lead.trust,'good');
console.log('Second opinion passed.');
