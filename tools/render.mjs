// Renders a saved session to audio files and a report, without a browser.
//   node tools/render.mjs SESSION.json --out DIR [--rate 44100|48000] [--stems] [--room]
//     [--form song|loop] [--lead SECONDS] [--tail SECONDS]
// It runs the page's own script (MIDImancy.html), so the files are the ones the Render panel
// makes. It writes mix.wav, stems/*.wav, room.wav, a .png sheet beside each and report.json.
// The same session, options and revision give the same bytes. It stops with a message, and
// writes nothing, when an instrument or the room is not available.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {openStudio,root} from './page.mjs';
const usage='node tools/render.mjs SESSION.json --out DIR [--rate 44100|48000] [--stems] [--room] [--form song|loop] [--lead SECONDS] [--tail SECONDS]';
const sha=b=>createHash('sha256').update(b).digest('hex'),plain=x=>JSON.parse(JSON.stringify(x));
function read(args){
 const o={rate:48000,form:'song',lead:0,tail:6,stems:false,room:false},names={'--rate':'rate','--lead':'lead','--tail':'tail'};
 for(let i=0;i<args.length;i++){
  const a=args[i],value=()=>{if(args[++i]===undefined)throw Error(a+' needs a value.');return args[i]};
  if(a==='--stems'||a==='--room')o[a.slice(2)]=true;else if(a==='--out'||a==='--form')o[a.slice(2)]=value();
  else if(names[a]){const v=value();o[names[a]]=Number(v);if(v.trim()===''||!Number.isFinite(o[names[a]]))throw Error(a+' needs a number.')}
  else if(a.startsWith('--')||o.session)throw Error('Unexpected '+a+'.\n'+usage);else o.session=a
 }
 if(!o.session||!o.out)throw Error(usage);return o
}
const git=(...args)=>{try{return execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()}catch{return null}};
async function main(){
 const {session:input,out,...options}=read(process.argv.slice(2)),bytes=fs.readFileSync(input),began=performance.now(),say=text=>process.stderr.write(text+'\n');
 let saved;try{saved=JSON.parse(bytes)}catch{throw Error(input+' is not a JSON file.')}
 const {ctx,run,ids}=openStudio();ctx.saved=saved;run('validateSession(saved)');
 // Sample packs are in this repository. Recordings someone imported are in their browser only.
 const packs=JSON.parse(fs.readFileSync(path.join(root,'Samples/Packs/index.json'))).packs;
 for(const id of new Set((saved.samples??[]).filter(Boolean).map(r=>r.id))){
  ctx.id=id;const name=saved.samples.find(r=>r?.id===id).name;
  if(!packs.some(p=>'pack-'+p.id===id))throw Error(name+' is a sampled instrument that was imported in a browser. A session holds its name but not its recordings, so only the page on that device can render it.');
  say('Reading '+name);await run('sampleLibrary.installPack(id.slice(5))')
 }
 run('restoreSession(saved)');
 if(options.room&&!saved.room)throw Error('This session sends nothing to a room. Set one in the Render panel, or add "room" to the session.');
 ctx.options={...options,check:options.stems,strict:true};let last='';ctx.how={progress:(x,text)=>{if(text!==last)say(last=text)}};
 const {files,frame,report,measured,raw}=await run('midimancy.render.run(options,how)');
 if(options.room&&!files.some(f=>f.kind==='room'))say('No part that is heard goes to the room, so there is no room.wav.');
 let sum=null;
 if(raw){
  // How far the stems and the room are from the raw sum the mix is made of.
  const ahead=files.filter(f=>f.kind==='stem'),room=files.find(f=>f.kind==='room')??null,whole=raw;let peak=0;
  for(const side of ['left','right'])for(let i=0;i<frame.frames;i++){let x=whole[side][i];for(const f of ahead)x-=f[side][i];if(room)x-=room[side][i];peak=Math.max(peak,Math.abs(x))}
  sum=!room&&report.room?{note:'Add --room to compare. The mix has a room and its file was not asked for.'}:{residualPeakDb:peak?+(20*Math.log10(peak)).toFixed(1):null,note:'The raw sum minus the stems'+(room?' and the room':'')+', as a peak in dBFS. null means every sample is equal.'}
 }
 fs.mkdirSync(out,{recursive:true});const sums={};
 // An earlier render in this folder may have files that this one does not. They must not pass for part of it.
 let before=null;try{before=JSON.parse(fs.readFileSync(path.join(out,'report.json')))}catch{}
 if(before?.format===report.format&&Array.isArray(before.files))for(const {file} of before.files)if(/^(mix|room|stems\/[1-7]-[a-z]+)\.wav$/.test(file))for(const f of [file,file.replace('.wav','.png')])fs.rmSync(path.join(out,f),{force:true});
 fs.rmSync(path.join(out,'report.json'),{force:true});
 const put=(name,data)=>{const file=path.join(out,name);fs.mkdirSync(path.dirname(file),{recursive:true});const b=Buffer.from(data);fs.writeFileSync(file,b);return sums[name]=sha(b)};
 ctx.rate=frame.rate;
 for(const [i,f] of files.entries()){ctx.file=f;const name=report.files[i].file;report.files[i].sha256=put(name,run('waveFile(file,rate)'));put(name.replace('.wav','.png'),measured[i].sheet)}
 const modules=JSON.parse(fs.readFileSync(path.join(root,'blood/modules/manifest.json')));
 const full={...plain(report),...sum&&{sum},
  input:{sha256:sha(bytes),bytes:bytes.length},git:{revision:git('rev-parse','HEAD'),changed:!!git('status','--porcelain','--untracked-files=no')},
  page:{sha256:sha(fs.readFileSync(path.join(root,'MIDImancy.html')))},modules:Object.fromEntries(Object.entries(modules.modules).map(([name,m])=>[name,m.sha256]))};
 put('report.json',JSON.stringify(full,null,1)+'\n');
 for(const f of full.files)console.log(f.file+'  '+(f.lufs===null?'silent':f.lufs.toFixed(1)+' LUFS, true peak '+f.truePeak.toFixed(1)+' dBTP')+(f.notes.length?'  '+f.notes.join(' '):''));
 if(sum?.residualPeakDb!==undefined)console.log('sum of stems'+(files.some(f=>f.kind==='room')?' and room':'')+' against the raw mix: '+(sum.residualPeakDb===null?'equal':sum.residualPeakDb+' dBFS'));
 say('Wrote '+path.resolve(out)+' in '+((performance.now()-began)/1000).toFixed(1)+' s')
}
main().then(()=>process.exit(0),e=>{console.error(e.message);process.exit(1)});
