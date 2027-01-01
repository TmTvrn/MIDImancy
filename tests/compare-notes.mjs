// Note lists side by side: what agrees, what differs and what is missing.
import assert from 'node:assert/strict';
import {source} from '../tools/source.mjs';
const {compareNotes}=new Function(source('compare-notes')+';return {compareNotes}')();
const n=(start,end,pitch,doubt)=>({start,end,pitch,doubt});
const part={name:'part',notes:[n(0,.4,60),n(.5,.9,62),n(1,1.4,64),n(1.5,1.9,65),n(2,2.9,67),n(3,3.4,69)]};
const voice={name:'voice',notes:[n(.02,.4,60),n(.51,.9,74,'faint'),n(1.2,1.4,64),n(1.5,1.8,66),n(2,2.4,67),n(2.45,2.9,67),n(4,4.2,70)]};
const before=JSON.stringify([part,voice]),{agreements,disagreements,gaps}=compareNotes([part,voice]);
assert.equal(JSON.stringify([part,voice]),before,'the lists stay as they were');
assert.deepEqual(agreements.map(a=>a.pitch),[60,67]);assert(Math.abs(agreements[0].late-.02)<1e-9);
assert.deepEqual(disagreements.map(d=>[d.kind,...d.keys]),[['octave',62,74],['timing',64],['pitch',65,66],['repeat',67]]);
assert.equal(disagreements[0].notes[1].doubt,'faint');assert.deepEqual(disagreements[3].held,['part']);
assert.deepEqual(gaps.map(g=>[g.start,g.pitch,g.missing[0]]),[[3,69,'voice'],[4,70,'part']]);
// Every note appears once, and points back to its own list.
for(const lists of [[part,voice],[part,voice,{name:'model',notes:[n(0,.4,60),n(.5,.9,62),n(3.01,3.4,69),n(5,5,60)]}]]){
 const r=compareNotes(lists),seen=[...r.agreements,...r.disagreements,...r.gaps].flatMap(i=>i.notes);
 assert.equal(new Set(seen.map(x=>x.from+x.index)).size,seen.length);assert.equal(seen.length,lists.flatMap(l=>l.notes).filter(x=>x.end>x.start).length);
 for(const x of seen)assert.equal(lists.find(l=>l.name===x.from).notes[x.index].pitch,x.pitch)
}
const three=compareNotes([part,voice,{name:'model',notes:[n(0,.4,60),n(.5,.9,62),n(3.01,3.4,69)]}]);
assert.deepEqual(three.agreements.map(a=>a.pitch),[60]);assert.deepEqual(three.gaps.find(g=>g.pitch===69).missing,['voice']);
// Chords pair key by key, and a busy song stays quick.
assert.equal(compareNotes([{name:'a',notes:[n(0,1,60),n(0,1,64),n(0,1,67)]},{name:'b',notes:[n(.01,1,67),n(.01,1,60),n(.01,1,64)]}]).agreements.length,3);
const many=k=>Array.from({length:8000},(_,i)=>n(i*.05+k,i*.05+k+.2,40+i*7%40)),t=performance.now();assert.equal(compareNotes([{name:'a',notes:many(0)},{name:'b',notes:many(.01)}]).agreements.length,8000);console.log('8000 notes in '+Math.round(performance.now()-t)+' ms');
assert.deepEqual(compareNotes([part,{name:'b',notes:[]}]).gaps.length,6);
assert.throws(()=>compareNotes([part]),/at least two/);assert.throws(()=>compareNotes([part,part]),/own name/);
console.log('Note comparison passed.');
