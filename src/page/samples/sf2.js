// SoundFont 2 import for the local sample library. Runs on the main thread.
// One preset becomes one instrument; zones have the shape sampleZones() gives.
// Every generator or modulator that is not applied is counted, never dropped quietly.
const sf2GenNames=['startAddrsOffset','endAddrsOffset','startloopAddrsOffset','endloopAddrsOffset','startAddrsCoarseOffset',
 'modLfoToPitch','vibLfoToPitch','modEnvToPitch','initialFilterFc','initialFilterQ','modLfoToFilterFc','modEnvToFilterFc',
 'endAddrsCoarseOffset','modLfoToVolume','unused1','chorusEffectsSend','reverbEffectsSend','pan','unused2','unused3','unused4',
 'delayModLFO','freqModLFO','delayVibLFO','freqVibLFO','delayModEnv','attackModEnv','holdModEnv','decayModEnv','sustainModEnv',
 'releaseModEnv','keynumToModEnvHold','keynumToModEnvDecay','delayVolEnv','attackVolEnv','holdVolEnv','decayVolEnv','sustainVolEnv',
 'releaseVolEnv','keynumToVolEnvHold','keynumToVolEnvDecay','instrument','reserved1','keyRange','velRange',
 'startloopAddrsCoarseOffset','keynum','velocity','initialAttenuation','reserved2','endloopAddrsCoarseOffset','coarseTune',
 'fineTune','sampleID','sampleModes','reserved3','scaleTuning','exclusiveClass','overridingRootKey'];
// Generators applied at instrument level, and the subset that a preset may add to.
const sf2Applied=new Set([0,1,2,3,4,12,17,34,35,36,37,38,43,44,45,48,50,51,52,53,54,56,58]);
const sf2Additive=new Set([17,34,35,36,37,38,48,51,52,56]);
// Spec defaults where they are not zero.
const sf2Defaults={34:-12000,35:-12000,36:-12000,38:-12000,56:100,58:-1};
// Timecents to seconds. −12000 is the spec's "instant" (about 1 ms), played as 0.
const sf2Seconds=tc=>tc<=-12000?0:Math.min(100,2**(Math.min(8000,tc)/1200));
function parseSf2(bytes){
 const u8=ArrayBuffer.isView(bytes)?new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength):new Uint8Array(bytes||[]);
 const v=new DataView(u8.buffer,u8.byteOffset,u8.byteLength);
 const tag=p=>String.fromCharCode(u8[p],u8[p+1],u8[p+2],u8[p+3]);
 if(u8.length<12||tag(0)!=='RIFF'||tag(8)!=='sfbk')throw Error('Not an SF2 file.');
 const bad=what=>{throw Error('The SF2 file is damaged: '+what+'.')};
 // Each step moves at least 8 bytes forward, so a hostile size cannot stall the walk.
 const walk=(p,end,name,each)=>{
  while(p+8<=end){
   const id=tag(p),size=v.getUint32(p+4,true),body=p+8;
   if(body+size>end)bad(`the ${id.trim()||'?'} chunk in ${name} runs past the end`);
   each(id,body,size);p=body+size+(size&1)
  }
 };
 const chunks={},warnings=[];
 walk(12,Math.min(u8.length,8+v.getUint32(4,true)),'the file',(id,body,size)=>{
  if(id!=='LIST'||size<4)return;
  const list=tag(body);
  if(list==='INFO'||list==='sdta'||list==='pdta')walk(body+4,body+size,list,(sub,at,n)=>{chunks[sub]??={at,n}})
 });
 const need=(id,rec)=>{
  const c=chunks[id];
  if(!c)throw Error(`The SF2 file has no ${id} chunk.`);
  if(rec&&(c.n%rec||c.n<rec))bad(`the ${id} chunk has ${c.n} bytes, not a multiple of ${rec}`);
  return {at:c.at,count:rec?c.n/rec:c.n}
 };
 const text=(p,n)=>{let s='';for(let i=0;i<n&&u8[p+i];i++)s+=String.fromCharCode(u8[p+i]);return s.trim()};
 const smpl=need('smpl'),frames=smpl.count>>1;
 const phdr=need('phdr',38),pbag=need('pbag',4),pgen=need('pgen',4),inst=need('inst',22),ibag=need('ibag',4),igen=need('igen',4),shdr=need('shdr',46);
 const pmod=chunks.pmod?need('pmod',10):null,imod=chunks.imod?need('imod',10):null;
 let sm24=chunks.sm24||null;
 if(sm24&&sm24.n<frames){warnings.push('The sm24 chunk is too short and was ignored. Samples play at 16 bits.');sm24=null}
 const name=chunks.INAM?text(chunks.INAM.at,chunks.INAM.n):'';
 // Bag b of a header table covers generators [gen(b), gen(b+1)). Indices must rise.
 const span=(table,rec,off,i,limit,what)=>{
  const a=v.getUint16(table.at+rec*i+off,true),b=v.getUint16(table.at+rec*(i+1)+off,true);
  if(a>b||b>limit)bad(what+' indices are out of order');
  return [a,b]
 };
 const zoneOf=(bag,gens,mods,b,tally)=>{
  const [g0,g1]=span(bag,4,0,b,gens.count-1,'generator'),z=new Map();
  for(let g=g0;g<g1;g++){
   const op=v.getUint16(gens.at+4*g,true);
   z.set(op,v.getUint16(gens.at+4*g+2,true));
   tally.push(op)
  }
  if(mods){const [m0,m1]=span(bag,4,2,b,mods.count-1,'modulator');tally.mods+=m1-m0}
  return z
 };
 // Zones of one header: a first zone without the terminal generator is the global zone.
 const zonesOf=(head,rec,i,bag,gens,mods,terminal,tally)=>{
  const [b0,b1]=span(head,rec,rec===38?24:20,i,bag.count-1,'bag'),out=[];let global=new Map();
  for(let b=b0;b<b1;b++){
   const z=zoneOf(bag,gens,mods,b,tally);
   if(z.has(terminal))out.push(new Map([...global,...z]));
   else if(b===b0)global=z
  }
  return out
 };
 const signed=x=>x<<16>>16;
 const cache=new Map();
 const audio=(a,b)=>{
  const k=a+':'+b;let d=cache.get(k);
  if(!d){
   d=new Float32Array(b-a);const p=smpl.at+2*a;
   if(sm24)for(let i=0;i<d.length;i++)d[i]=(v.getInt16(p+2*i,true)*256+u8[sm24.at+a+i])/8388608;
   else for(let i=0;i<d.length;i++)d[i]=v.getInt16(p+2*i,true)/32768;
   cache.set(k,d)
  }
  return d
 };
 const header=s=>{
  const p=shdr.at+46*s;
  return {name:text(p,20),start:v.getUint32(p+20,true),end:v.getUint32(p+24,true),loopStart:v.getUint32(p+28,true),loopEnd:v.getUint32(p+32,true),
   rate:v.getUint32(p+36,true),pitch:u8[p+40],fine:v.getInt8(p+41),link:v.getUint16(p+42,true),type:v.getUint16(p+44,true)}
 };
 const instruments=new Map();
 const instrument=i=>{
  if(!instruments.has(i)){const tally=Object.assign([],{mods:0});instruments.set(i,{name:text(inst.at+22*i,20),zones:zonesOf(inst,22,i,ibag,igen,imod,53,tally),tally})}
  return instruments.get(i)
 };
 const presets=[],total={};
 for(let p=0;p<phdr.count-1;p++){
  const at=phdr.at+38*p,unsupported={},notes=[],tally=Object.assign([],{mods:0});
  const report=(k,n=1)=>{if(n){unsupported[k]=(unsupported[k]||0)+n;total[k]=(total[k]||0)+n}};
  const preset={name:text(at,20)||'Preset '+p,program:v.getUint16(at+20,true),bank:v.getUint16(at+22,true),zones:[],unsupported,warnings:notes};
  const used=new Set(),rom=new Set();
  for(const pz of zonesOf(phdr,38,p,pbag,pgen,pmod,41,tally)){
   const n=pz.get(41);
   if(n>=inst.count-1){notes.push(`${preset.name}: a zone names instrument ${n}, which does not exist.`);continue}
   const ins=instrument(n),made=[];used.add(ins);
   for(const iz of ins.zones){
    const range=op=>{const a=iz.get(op)??0x7f00,b=pz.get(op)??0x7f00;return [Math.max(a&255,b&255),Math.min(a>>8,b>>8)]};
    const [lokey,hikey]=range(43),[lovel,hivel]=range(44);
    if(lokey>hikey||lovel>hivel)continue;
    const id=iz.get(53);
    if(id>=shdr.count-1){notes.push(`${ins.name}: a zone names sample ${id}, which does not exist.`);continue}
    const h=header(id);
    if(h.type&0x8000){rom.add(h.name);continue}
    // Instrument value or spec default, plus the preset's relative offset.
    const val=op=>signed(iz.get(op)??sf2Defaults[op]??0)+(sf2Additive.has(op)?signed(pz.get(op)??0):0);
    const a=h.start+val(0)+32768*val(4),b=Math.min(h.end+val(1)+32768*val(12),frames);
    if(!(a>=0&&b-a>1)){notes.push(`${h.name}: the sample lies outside the audio data and was skipped.`);continue}
    const ls=h.loopStart+val(2)+32768*val(45)-a,le=h.loopEnd+val(3)+32768*val(50)-a,mode=val(54)&3;
    // SF2 marks the frame after the loop; the sampler's loop end is the last frame inside it.
    const looped=(mode===1||mode===3)&&ls>=0&&le-1>ls&&le<=b-a;
    if((mode===1||mode===3)&&!looped)notes.push(`${h.name}: the loop points are not usable. The zone plays without a loop.`);
    const rootKey=val(58),sus=Math.min(1000,Math.max(0,val(37)));
    if(!h.rate)notes.push(`${h.name}: no sample rate. Using 44100 Hz.`);
    made.push({name:h.name,lokey,hikey,lovel,hivel,root:rootKey>=0&&rootKey<=127?rootKey:h.pitch<=127?h.pitch:60,
     tune:100*val(51)+val(52)+h.fine,gain:-Math.max(0,val(48))/10,pan:Math.min(100,Math.max(-100,val(17)/5)),
     offset:0,end:undefined,loopMode:looped?mode===1?'loop_continuous':'loop_sustain':'no_loop',
     loopStart:looped?ls:undefined,loopEnd:looped?le-1:undefined,
     ampAttack:sf2Seconds(val(34)),ampHold:sf2Seconds(val(35)),ampDecay:sf2Seconds(val(36)),
     // Sustain is centibels of attenuation; the sampler wants percent of full level.
     ampSustain:100*10**(-sus/200),ampRelease:Math.max(.001,sf2Seconds(val(38))),
     ampVeltrack:100,pitchKeytrack:Math.min(1200,Math.max(0,val(56))),
     sampleRate:h.rate||44100,channels:1,data:[audio(a,b)],sf2:{id,link:h.link,type:h.type&15}})
   }
   // A left zone and the right zone its sample links to, over the same keys, become one stereo zone.
   for(const z of made){
    if(z.sf2.type!==4||z.dead)continue;
    const r=made.find(q=>!q.dead&&q!==z&&q.sf2.type===2&&q.sf2.id===z.sf2.link&&q.lokey===z.lokey&&q.hikey===z.hikey&&q.lovel===z.lovel&&q.hivel===z.hivel);
    if(!r)continue;
    const len=Math.min(z.data[0].length,r.data[0].length);
    z.data=[z.data[0].length===len?z.data[0]:z.data[0].subarray(0,len),r.data[0].length===len?r.data[0]:r.data[0].subarray(0,len)];
    z.channels=2;z.pan=(z.pan+r.pan)/2;r.dead=true;
    if(z.loopEnd>=len){z.loopMode='no_loop';z.loopStart=z.loopEnd=undefined}
   }
   for(const z of made)if(!z.dead){delete z.sf2;preset.zones.push(z)}
  }
  for(const op of tally)if(!sf2Additive.has(op)&&op!==41&&op!==43&&op!==44)report(sf2GenNames[op]||'generator '+op);
  report('modulator',tally.mods);
  for(const ins of used){
   for(const op of ins.tally)if(!sf2Applied.has(op))report(sf2GenNames[op]||'generator '+op);
   report('modulator',ins.tally.mods)
  }
  if(rom.size)notes.push(`${preset.name}: ${rom.size} ROM sample${rom.size>1?'s are':' is'} not in the file and cannot play.`);
  if(!preset.zones.length)notes.push(`${preset.name}: no playable zones.`);
  presets.push(preset)
 }
 if(!presets.length)throw Error('The SF2 file has no presets.');
 presets.sort((a,b)=>a.bank-b.bank||a.program-b.program);
 return {name,presets,unsupported:total,warnings:[...warnings,...presets.flatMap(p=>p.warnings)]}
}
// Library plans, one per playable preset, in the shape planSampleImport() returns.
// Regions are the zones without audio; sf2Decode() finds the audio again by preset and index.
function sf2Plan(file,key=String(file.path||file.name).toLowerCase()){
 const parsed=parseSf2(file.bytes),size=file.size??file.bytes.length;
 // Every preset shares one file entry, which carries this parse (not enumerable,
 // so it is never stored): importing all presets of a font parses it once.
 const entry=Object.defineProperty({path:key,name:file.name,size,bytes:file.bytes},'parsed',{value:parsed});
 const instruments=parsed.presets.filter(p=>p.zones.length).map(p=>({name:p.name,format:'sf2',
  regions:p.zones.map(({data,...z},zone)=>({...z,line:0,sample:z.name,file:key,sf2:{bank:p.bank,program:p.program,name:p.name,zone}})),
  files:[entry],unsupported:p.unsupported,warnings:p.warnings.slice(),downloadBytes:size}));
 return {name:parsed.name,instruments,warnings:parsed.warnings}
}
// Same result shape as the library's decodeAll(): zones, warnings and a map of decoded files.
function sf2Decode(regions,files){
 const zones=[],warnings=[],decoded=new Map(),parsed=new Map();
 for(const r of regions){
  const f=files.find(x=>x.path===r.file);
  if(!f){warnings.push(`${r.sample}: ${r.file} is missing.`);continue}
  if(!parsed.has(r.file)){
   try{parsed.set(r.file,f.parsed||parseSf2(f.bytes))}catch(e){parsed.set(r.file,null);warnings.push((f.name||f.path)+': '+e.message)}
  }
  const sf=parsed.get(r.file),s=r.sf2;
  const z=sf?.presets.find(p=>p.bank===s.bank&&p.program===s.program&&p.name===s.name)?.zones[s.zone];
  if(!z){if(sf)warnings.push(`${r.sample} could not be decoded.`);continue}
  // The stored region wins, so edits made to it after import survive a reload.
  zones.push({...r,data:z.data,channels:z.data.length,sampleRate:z.sampleRate});
  const seen=decoded.get(r.file)||decoded.set(r.file,{data:[]}).get(r.file);
  for(const d of z.data)if(!seen.data.includes(d))seen.data.push(d)
 }
 return {zones,warnings,decoded}
}
