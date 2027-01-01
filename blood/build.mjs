// Builds the WebAssembly modules in blood/modules/ from Blood source. The page and its
// tests need only the built modules, so most work never runs this.
//   node blood/build.mjs setup          fetch the pinned compiler and blood-sound
//   node blood/build.mjs [name …]       build all modules, or the named ones
//   node blood/build.mjs --check        build and compare with the stored modules
// BLOOD_HOME and BLOOD_SOUND point to an unpacked compiler and a checkout to use instead
// of blood/vendor/. Packages of our own sit in blood/<name>/ and join the workspace here.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const here=fileURLToPath(new URL('.',import.meta.url)),vendor=here+'vendor/',json=f=>JSON.parse(fs.readFileSync(here+f,'utf8'));
const {blood,sound,linker}=json('toolchain.json'),registry=json('modules.json'),sha=b=>createHash('sha256').update(b).digest('hex');
const home=process.env.BLOOD_HOME??vendor+'blood-'+blood.version,checkout=process.env.BLOOD_SOUND??vendor+'blood-sound';
const run=(cmd,args,o)=>execFileSync(cmd,args,{encoding:'utf8',maxBuffer:1e8,...o});
async function setup(){
 fs.mkdirSync(vendor,{recursive:true});
 if(!fs.existsSync(home)){
  const platform=(process.platform==='darwin'?'macos':process.platform)+'-'+(process.arch==='x64'?'x86_64':process.arch),want=blood.sha256[platform];
  if(!want)throw Error('No pinned compiler for '+platform);
  const r=await fetch(blood.url.replace('{platform}',platform));if(!r.ok)throw Error('Compiler download: '+r.status);
  const archive=Buffer.from(await r.arrayBuffer());if(sha(archive)!==want)throw Error('The compiler archive does not match its checksum.');
  const file=vendor+'blood.tar.gz',part=home+'.part';fs.writeFileSync(file,archive);fs.rmSync(part,{recursive:true,force:true});fs.mkdirSync(part);
  run('tar',['xzf',file,'-C',part]);fs.renameSync(part,home);fs.rmSync(file)
 }
 if(!fs.existsSync(checkout)){
  run('git',['init','-q',checkout]);run('git',['-C',checkout,'fetch','-q','--depth','1',sound.url,sound.revision]);run('git',['-C',checkout,'checkout','-q','FETCH_HEAD'])
 }
 console.log(compiler()+'\n'+revision())
}
// The compiler reads the standard library beside it, so check both.
const binary=()=>[home+'/blood',home+'/bin/blood'].find(f=>fs.existsSync(f));
function compiler(){
 const file=binary();if(!file)throw Error('No Blood compiler in '+home+'. Run: node blood/build.mjs setup');
 const found=run(file,['--version']).trim();if(found!==blood.compiler)throw Error('Expected '+blood.compiler+', found '+found);return found
}
function revision(){
 const found=run('git',['-C',checkout,'rev-parse','HEAD']).trim();if(found!==sound.revision)throw Error('Expected blood-sound '+sound.revision+', found '+found);return found
}
// One workspace in a temporary folder: blood-sound as committed, and our packages beside it.
function workspace(dir){
 const tar=dir+'.tar';run('git',['-C',checkout,'archive','-o',tar,'HEAD']);run('tar',['xf',tar,'-C',dir]);fs.rmSync(tar);
 const ours=fs.readdirSync(here).filter(d=>fs.existsSync(here+d+'/package.blood'));
 for(const d of ours)fs.cpSync(here+d,dir+'/midimancy/'+d,{recursive:true});
 const members=['pkg/sounds','pkg/sounds/verify','live',...ours.map(d=>'midimancy/'+d)].map(m=>'"'+m+'"').join(', ');
 fs.writeFileSync(dir+'/workspace.blood',`Workspace {\n    toolchain: "${blood.version}"\n    members: [${members}]\n    default: [${members}]\n}\n`)
}
// Raises the memory a module starts with. Growing later empties every view of the old
// memory, and one emptied buffer makes the JavaScript engine beside it about 15 % slower.
function roomy(code,megabytes){
 const read=at=>{let v=0,shift=0,b;do{b=code[at++];v+=(b&127)*2**shift;shift+=7}while(b&128);return [v,at]};
 const write=v=>{const out=[];do{const b=v%128;v=Math.floor(v/128);out.push(v?b|128:b)}while(v);return out};
 for(let at=8;at<code.length;){
  const id=code[at],[size,body]=read(at+1),end=body+size;
  if(id===5){
   const [least,rest]=read(body+2),section=[code[body],code[body+1],...write(Math.max(least,megabytes*16)),...code.subarray(rest,end)];
   return Buffer.concat([code.subarray(0,at),Buffer.from([5,...write(section.length),...section]),code.subarray(end)])
  }
  at=end
 }
 throw Error('The module has no memory of its own.')
}
function compile(names){
 compiler();revision();
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'midimancy-blood-'));
 try{
  workspace(dir);
  return Object.fromEntries(names.map(name=>{
   const {package:entry,flags,memory}=registry[name]??(()=>{throw Error('No module is named '+name)})(),out=dir+'/'+name+'.wasm';
   run(binary(),['--db',dir+'/store','build',entry,'--release','--target','wasm32-unknown-unknown','--emit','cdylib',...flags,'-o',out],{cwd:dir,env:{...process.env,BLOOD_OFFLINE:'1'},stdio:['ignore','ignore','inherit']});
   const built=fs.readFileSync(out),code=memory?roomy(built,memory):built,imports=WebAssembly.Module.imports(new WebAssembly.Module(code));
   if(imports.length)throw Error(name+' asks the host for '+imports.map(i=>i.name).join(', '));
   return [name,code]
  }))
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
const args=process.argv.slice(2),check=args.includes('--check'),names=args.filter(a=>!a.startsWith('-')&&a!=='setup');
if(args[0]==='setup')await setup();
else{
 const list=here+'modules/manifest.json',manifest=fs.existsSync(list)?JSON.parse(fs.readFileSync(list,'utf8')):{modules:{}},built=compile(names.length?names:Object.keys(registry));let stale=0;
 for(const [name,code] of Object.entries(built)){
  const same=manifest.modules[name]?.sha256===sha(code);
  console.log(name+': '+code.length+' bytes'+(same?', as stored':check?', DIFFERS from the stored module':''));
  if(same)continue;stale++;if(check)continue;
  const packed=zlib.gzipSync(code,{level:9});fs.writeFileSync(here+'modules/'+name+'.wasm.gz',packed);
  manifest.modules[name]={bytes:code.length,sha256:sha(code),packed:packed.length,packedSha256:sha(packed)}
 }
 if(check)process.exitCode=stale?1:0;
 else{
  manifest.compiler=blood.compiler;manifest.sound=sound.revision;manifest.linker=linker;
  manifest.modules=Object.fromEntries(Object.keys(registry).filter(k=>manifest.modules[k]).map(k=>[k,manifest.modules[k]]));
  fs.writeFileSync(list,JSON.stringify(manifest,null,1)+'\n')
 }
}
