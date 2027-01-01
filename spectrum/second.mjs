// Scores the editor's second opinion on sound whose notes we know: how many wrong notes of the
// draft it points at, how many right ones it would spoil, and what accepting everything does.
//   node spectrum/second.mjs            tunes 1 to 3, about three minutes
//   node spectrum/second.mjs 7 8        other tunes, by number
// Needs FFmpeg. README.md holds the findings.
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {R,solo,mix,plain,sung,withNoise,anyTune} from './material.mjs';
import {bloodModule} from '../tests/lib/blood.mjs';
import {source} from '../tools/source.mjs';
const {BloodVoice,createEar,earWeights,secondOpinion,opinionBars}=new Function(source('blood','blood-voice','ear-model','ear','compare-notes','opinion')+';return {BloodVoice,createEar,earWeights,secondOpinion,opinionBars}')();
const module=bloodModule('voice'),ear=createEar(Uint8Array.from(Buffer.from(earWeights,'base64')));
export const cases={
 'engine lead':n=>plain(0,.9,anyTune(n,66)),'engine bass':n=>plain(2,.85,anyTune(n*5,38)),'engine keys':n=>plain(1,.85,anyTune(n*7,60)),'engine reply':n=>plain(3,.9,anyTune(n*3,70)),
 'sung, plain':n=>sung({cents:20,line:anyTune(n*11,69)}),'sung, vibrato and scoops':n=>sung({cents:55,scoop:120,line:anyTune(n*13,69),down:n%2?12:5}),
 'sung, noise 10 dB below':n=>withNoise(sung({cents:40,line:anyTune(n*17,69),down:n%2?12:20}),10),'sung, sliding between notes':n=>sung({cents:30,slide:.1,line:anyTune(n*19,69)})
};
// The notes that are right: the key matches and the start is within 50 ms.
const right=(notes,real)=>{const used=new Set();for(const [a,,p] of real){let best=-1,d=.05+1e-9;notes.forEach((n,i)=>{const e=Math.abs(n.start-a);if(!used.has(i)&&n.pitch===p&&e<=d){best=i;d=e}});if(best>=0)used.add(best)}return used};
const f1=(notes,real)=>2*right(notes,real).size/(notes.length+real.length);
function accept(notes,list){
 let out=notes.map(n=>({...n}));
 for(const {kind,ids:[id],start,end,pitch} of list){
  const n=out.find(x=>x.id===id);
  if(kind==='pitch')n.pitch=pitch;else if(kind==='timing')n.start=start;else if(kind==='remove'||kind==='join')out=out.filter(x=>x!==n);else if(kind==='split')n.end=start;
  if(kind==='split'||kind==='add')out.push({start,end,pitch})
 }
 return out
}
// The page does the same: both listeners hear one channel at 22,050 Hz.
export async function judge({x,notes:real}){
 const b=execFileSync('ffmpeg',['-v','error','-f','f32le','-ar',R,'-ac','1','-i','-','-ar','22050','-f','f32le','-'],{input:Buffer.from(x.buffer,x.byteOffset,x.byteLength),maxBuffer:1<<28}),low=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));
 const draft=ear.decode(await ear.hear(low),{echo:6}).filter(n=>!n.doubt).map((n,id)=>({...n,id})),v=new BloodVoice(module,{L:low,rate:22050}),began=performance.now(),heard=v.melody().notes,ms=performance.now()-began;v.close();
 const bars=opinionBars(draft),r=secondOpinion(draft,heard),offered=bars||r.trust==='none'?[]:r.proposals,list=offered.filter(p=>p.kind!=='slide'),good=right(draft,real),touched=new Set(list.filter(p=>!['split','add'].includes(p.kind)).map(p=>p.ids[0])),before=f1(draft,real);
 return {trust:bars?'chords':r.trust,ms,draft:draft.length,real:real.length,good:good.size,wrong:draft.length-good.size,found:draft.filter((n,i)=>!good.has(i)&&touched.has(i)).length,spoiled:draft.filter((n,i)=>good.has(i)&&touched.has(i)).length,
  offered:list.length,helped:list.filter(p=>f1(accept(draft,[p]),real)>before+1e-9).length,before,after:f1(accept(draft,list),real),slides:offered.length-list.length,agreed:r.agreed.length,agreedRight:r.agreed.filter(i=>good.has(i)).length}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const total={},show=(name,r)=>{console.log(name.padEnd(32)+r.trust.padEnd(8)+('draft '+r.good+' of '+r.draft+' right').padEnd(22)+('points at '+r.found+' of '+r.wrong+' wrong, '+r.spoiled+' right').padEnd(36)+('helped '+r.helped+' of '+r.offered).padEnd(18)+'F1 '+r.before.toFixed(2)+' → '+r.after.toFixed(2)+', agreed '+r.agreedRight+' of '+r.agreed+' right, '+r.slides+' slides');const t=total[r.trust]??={parts:0,worse:0};t.parts++;t.worse+=r.after<r.before-1e-9;for(const k of ['good','wrong','found','spoiled','offered','helped','agreed','agreedRight'])t[k]=(t[k]??0)+r[k]};
 const numbers=process.argv.slice(2).map(Number);
 if(!numbers.length){show('V4 keys, chords',await judge(solo(1,13)));show('V4 pad, chords',await judge(solo(4,13)));show('V4 mix, lead wanted',await judge({...solo(0,13),x:mix(13)}))}
 for(const n of numbers.length?numbers:[1,2,3])for(const [name,make] of Object.entries(cases))show(name+', tune '+n,await judge(make(n)));
 console.table(total)
}
