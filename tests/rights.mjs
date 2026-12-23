// Every tracked file must match a row in RIGHTS.md. The most specific
// pattern decides the file's status. Pass --json for a machine summary.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const rows=fs.readFileSync('RIGHTS.md','utf8').split('\n').filter(l=>l.startsWith('| `')).map(l=>{
 const cells=l.split('|').slice(1,-1).map(c=>c.trim()),pattern=cells[0].slice(1,-1);
 const source='^'+pattern.replace(/[.+^${}()|\\]/g,'\\$&').replace(/\*\*/g,'\0').replace(/\*/g,'[^/]*').replace(/\?/g,'[^/]').replace(/\0/g,'.*')+'$';
 return {pattern,re:new RegExp(source),specific:pattern.replace(/\*/g,'').length,status:cells[4]}
});
const files=execFileSync('git',['ls-files'],{encoding:'utf8'}).trim().split('\n');
const byStatus={},uncovered=[];
for(const f of files){
 const best=rows.filter(r=>r.re.test(f)).sort((a,b)=>b.specific-a.specific)[0];
 if(!best){uncovered.push(f);continue}
 const s=best.status.split(' ')[0];(byStatus[s]??=[]).push(f)
}
const summary={files:files.length,rows:rows.length,uncovered,counts:Object.fromEntries(Object.entries(byStatus).map(([k,v])=>[k,v.length])),open:byStatus.Open??[]};
if(process.argv.includes('--json'))console.log(JSON.stringify({...summary,passed:!uncovered.length}));
else console.log(`${files.length} files: ${Object.entries(summary.counts).map(([k,v])=>k+' '+v).join(', ')}. Open: ${summary.open.join(', ')||'none'}.`);
assert.deepEqual(uncovered,[],'Add these files to RIGHTS.md: '+uncovered.join(', '));
// The Glasshouse folder, its checksum list and its ledger table must name the same files.
const wavs=files.filter(f=>f.startsWith('Samples/Glasshouse/WAV/')).map(f=>f.slice(23)).sort();
const sums=fs.readFileSync('Samples/Glasshouse/SHA256SUMS.txt','utf8').trim().split('\n').map(l=>l.replace(/^\S+\s+\*?/,'').replace(/^WAV\//,'')).sort();
const ledger=fs.readFileSync('Samples/Glasshouse/Sources.md','utf8').split('\n').filter(l=>/^\| \d\d /.test(l)).map(l=>l.slice(2,4)).sort();
assert.deepEqual(sums,wavs,'SHA256SUMS.txt and the WAV folder differ');
assert.deepEqual(ledger,wavs.map(w=>w.slice(0,2)),'Sources.md and the WAV folder differ');
