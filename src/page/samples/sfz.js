// Local sample import: a documented SFZ subset, a WAV decoder and the plan
// that turns a file selection into instruments. SF2 is read by src/page/samples/sf2.js,
// which the build places next to this file. Runs on the main thread.
// Anything the subset cannot play is counted and reported, never dropped quietly.
const sfzNames={c:0,d:2,e:4,f:5,g:7,a:9,b:11};
// MIDI note from a number or a name. c4 is 60, c-1 is 0.
function sfzNote(value){
 const s=String(value).trim();
 if(/^-?\d+$/.test(s))return +s;
 const m=/^([a-g])([#b♯♭]?)(-?\d+)$/i.exec(s);
 if(!m)return NaN;
 return sfzNames[m[1].toLowerCase()]+(/[#♯]/.test(m[2])?1:m[2]?-1:0)+12*(+m[3]+1)
}
// Supported opcodes: kind, range, and the zone field each one sets.
const sfzOpcodes={
 sample:['path'],default_path:['path'],
 lokey:['note'],hikey:['note'],key:['note'],pitch_keycenter:['note'],
 lovel:['int',0,127],hivel:['int',0,127],
 tune:['num',-9600,9600],transpose:['int',-127,127],volume:['num',-144,48],pan:['num',-100,100],
 offset:['int',0,4294967295],end:['int',-1,4294967295],
 loop_mode:['mode'],loop_start:['int',0,4294967295],loop_end:['int',0,4294967295],
 ampeg_attack:['num',0,100],ampeg_hold:['num',0,100],ampeg_decay:['num',0,100],ampeg_sustain:['num',0,100],ampeg_release:['num',0,100],
 amp_veltrack:['num',-100,100],pitch_keytrack:['num',-1200,1200],trigger:['trigger'],
 // Round robins: a sequence per region, or one random draw per note.
 seq_length:['int',1,100],seq_position:['int',1,100],lorand:['num',0,1],hirand:['num',0,1],
 // Choke groups: a note in group n fades every sounding note marked off_by=n.
 group:['int',0,4294967295],off_by:['int',0,4294967295],
 // One low-pass per zone. Other filter types are reported and play unfiltered.
 cutoff:['num',0,96000],resonance:['num',0,40],fil_veltrack:['num',-9600,9600],fil_type:['filter']
};
const sfzFilters=['lpf_2p'];
// SFZ 1 spellings that sfizz also accepts.
const sfzAliases={loopmode:'loop_mode',loopstart:'loop_start',loopend:'loop_end'};
// The longest line a #define may expand to, and the longest value that can be a number.
const sfzLineCap=65536,sfzNumberCap=40;
const sfzClip=x=>x.length>40?x.slice(0,40)+'…':x;
function parseSfz(text){
 // Counted in a Map: names such as constructor or __proto__ are counted under
 // their own names, not looked up on Object.prototype.
 const tally=new Map(),warnings=[],regions=[],defines=Object.create(null);
 const report=k=>tally.set(k,(tally.get(k)||0)+1);
 let defaultPath='';
 // Blank out comments but keep line numbers for warnings.
 const lines=String(text).replace(/\r\n?/g,'\n').replace(/\/\*[\s\S]*?\*\//g,m=>m.replace(/[^\n]/g,' ')).split('\n');
 const levels={global:[],master:[],group:[]};
 let scope=null,region=null,skipped=null;
 const close=()=>{
  if(skipped&&skipped.count)warnings.push(`Line ${skipped.line}: <${skipped.header}> is not supported. Skipped ${skipped.count} opcode${skipped.count>1?'s':''}.`);
  skipped=null;
  if(region){regions.push(sfzResolve([...levels.global,...levels.master,...levels.group,...region.ops],region.line));region=null}
 };
 // Every pattern below runs in linear time on one line. [\s\S] rather than .
 // because . stops at U+2028, which made the anchored patterns backtrack
 // quadratically; \b keeps an opcode name from being retried inside a long word.
 lines.forEach((raw,index)=>{
  const line=index+1;
  let s=raw.replace(/\/\/[\s\S]*$/,'');
  const directive=/^\s*#(\w+)\s*([\s\S]*)$/.exec(s);
  if(directive){
   if(directive[1]==='define'){
    const d=/^(\$\w+)\s+([\s\S]*)$/.exec(directive[2]);
    if(d)defines[d[1]]=d[2].trim();else warnings.push(`Line ${line}: malformed #define.`)
   }else{report('#'+directive[1]);warnings.push(`Line ${line}: #${sfzClip(directive[1])} is not supported.`)}
   return
  }
  // Defines may nest only as far as one line can hold, so $a$a$a… cannot grow without bound.
  const limit=Math.max(sfzLineCap,s.length);let grown=s.length;
  s=s.replace(/\$\w+/g,name=>{
   if(!(name in defines)){warnings.push(`Line ${line}: ${sfzClip(name)} is not defined.`);return name}
   grown+=defines[name].length-name.length;return grown>limit?'':defines[name]
  });
  if(grown>limit){warnings.push(`Line ${line}: its #define values make it longer than ${sfzLineCap} characters. Skipped.`);return}
  const tokens=[],re=/<(\w*)>|\b([A-Za-z_]\w*)=/g;let m;
  while((m=re.exec(s))){
   if(m[2]&&m.index>0&&!/[\s>]/.test(s[m.index-1]))continue;
   tokens.push({at:m.index,end:re.lastIndex,header:m[1],op:m[2]})
  }
  const loose=s.replace(/<\w*>|\b[A-Za-z_]\w*=[\s\S]*/g,'').trim();
  if(!tokens.length&&loose)warnings.push(`Line ${line}: ignored text “${loose.slice(0,40)}”.`);
  tokens.forEach((t,i)=>{
   if(t.header!==undefined){
    close();
    const h=t.header.toLowerCase();
    if(h==='region'){scope='region';region={ops:[],line}}
    else if(h==='group'){scope='group';levels.group=[]}
    else if(h==='master'){scope='master';levels.master=[];levels.group=[]}
    else if(h==='global'){scope='global';levels.global=[];levels.master=[];levels.group=[]}
    else if(h==='control'){scope='control'}
    else{scope=null;report('<'+h+'>');skipped={header:h,line,count:0}}
    return
   }
   const name=Object.hasOwn(sfzAliases,t.op)?sfzAliases[t.op]:t.op;
   const value=s.slice(t.end,i+1<tokens.length?tokens[i+1].at:s.length).trim();
   if(skipped){skipped.count++;return}
   if(!scope){warnings.push(`Line ${line}: ${name} appears before any header and was skipped.`);return}
   const kind=Object.hasOwn(sfzOpcodes,name)?sfzOpcodes[name]:undefined;
   if(!kind||(name==='default_path')!==(scope==='control')){report(name);return}
   const v=sfzValue(kind,value);
   if(v===undefined){warnings.push(`Line ${line}: ${name}=${sfzClip(value)} is not a valid value.`);return}
   if(name==='trigger'&&v!=='attack')report('trigger='+v);
   if(name==='fil_type'&&!sfzFilters.includes(v))report('fil_type='+v);
   if(name==='default_path'){defaultPath=v;return}
   (scope==='region'?region.ops:levels[scope]).push([name,v])
  })
 });
 close();
 const kept=regions.filter(r=>{
  if(r.trigger!=='attack'){warnings.push(`Line ${r.line}: trigger=${r.trigger} regions are skipped. Only attack is played.`);return false}
  if(r.end===-1){warnings.push(`Line ${r.line}: end=-1 disables this region.`);return false}
  if(!r.sample){warnings.push(`Line ${r.line}: region has no sample.`);return false}
  if(/^\*/.test(r.sample)){report('sample='+r.sample);warnings.push(`Line ${r.line}: generator ${r.sample} is not supported.`);return false}
  if(r.seqPosition>r.seqLength)warnings.push(`Line ${r.line}: seq_position=${r.seqPosition} is past seq_length=${r.seqLength}, so this region never plays.`);
  if(r.lorand>=r.hirand&&r.hirand<1)warnings.push(`Line ${r.line}: empty lorand to hirand range.`);
  if(r.cutoff!=null&&!sfzFilters.includes(r.filType)){warnings.push(`Line ${r.line}: fil_type=${r.filType} is not supported. Only lpf_2p is filtered, so this region plays unfiltered.`);r.cutoff=null}
  if(r.lokey>r.hikey||r.lovel>r.hivel)warnings.push(`Line ${r.line}: empty key or velocity range.`);
  r.sample=sfzJoin(defaultPath,r.sample);
  return true
 });
 return {regions:kept,unsupported:Object.fromEntries(tally),warnings,defaultPath}
}
function sfzValue([kind,lo,hi],value){
 if(kind==='path')return value?value.replace(/\\/g,'/'):undefined;
 if(kind==='mode')return ['no_loop','one_shot','loop_continuous','loop_sustain'].includes(value)?value:undefined;
 if(kind==='filter')return /^[a-z]+_\dp(_sv)?$|^(pink|lsh|hsh|peq|comb|apf_1p)$/.test(value)?value:undefined;
 if(kind==='trigger')return ['attack','release','first','legato','release_key'].includes(value)?value:undefined;
 if(kind==='note'){
  if(value==='sample')return value;
  const n=sfzNote(value);return Number.isInteger(n)&&n>=0&&n<=127?n:undefined
 }
 // Checked before the pattern, which backtracks on long runs of digits.
 if(value.length>sfzNumberCap||!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(value))return undefined;
 const n=+value;
 if(kind==='int'&&!Number.isInteger(n))return undefined;
 return n<lo||n>hi?undefined:n
}
// Opcodes apply in order from global to region, so a later key= or
// pitch_keycenter= wins exactly as it would in sfizz.
function sfzResolve(ops,line){
 const r={line,sample:'',lokey:0,hikey:127,lovel:1,hivel:127,root:60,tune:0,transpose:0,gain:0,pan:0,offset:0,end:null,
  loopMode:null,loopStart:null,loopEnd:null,ampAttack:0,ampHold:0,ampDecay:0,ampSustain:100,ampRelease:.001,
  ampVeltrack:100,pitchKeytrack:100,trigger:'attack',
  seqLength:1,seqPosition:1,lorand:0,hirand:1,cutoff:null,resonance:0,filVeltrack:0,filType:'lpf_2p',group:0,offBy:0};
 const field={lokey:'lokey',hikey:'hikey',lovel:'lovel',hivel:'hivel',pitch_keycenter:'root',tune:'tune',transpose:'transpose',
  volume:'gain',pan:'pan',offset:'offset',end:'end',loop_mode:'loopMode',loop_start:'loopStart',loop_end:'loopEnd',
  ampeg_attack:'ampAttack',ampeg_hold:'ampHold',ampeg_decay:'ampDecay',ampeg_sustain:'ampSustain',ampeg_release:'ampRelease',
  amp_veltrack:'ampVeltrack',pitch_keytrack:'pitchKeytrack',trigger:'trigger',sample:'sample',seq_length:'seqLength',seq_position:'seqPosition',lorand:'lorand',hirand:'hirand',
  cutoff:'cutoff',resonance:'resonance',fil_veltrack:'filVeltrack',fil_type:'filType',group:'group',off_by:'offBy'};
 for(const [name,v] of ops){
  if(name==='key'){r.lokey=r.hikey=r.root=v}
  else r[field[name]]=v
 }
 return r
}
function sfzJoin(...parts){
 const out=[];
 for(const seg of parts.join('/').replace(/\\/g,'/').split('/')){
  if(!seg||seg==='.')continue;
  if(seg==='..'){if(out.length&&out.at(-1)!=='..')out.pop();else out.push(seg)}
  else out.push(seg)
 }
 return out.join('/')
}
// WAV header and chunks, without decoding the audio.
function wavInfo(bytes){
 const u8=ArrayBuffer.isView(bytes)?new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength):new Uint8Array(bytes);
 const v=new DataView(u8.buffer,u8.byteOffset,u8.byteLength);
 const tag=p=>String.fromCharCode(u8[p],u8[p+1],u8[p+2],u8[p+3]);
 if(u8.length<12||tag(8)!=='WAVE'||tag(0)!=='RIFF')throw Error(u8.length>=12&&tag(0)==='RF64'?'RF64 WAV files are not supported yet.':'Not a WAV file.');
 const info={format:'',bits:0,channels:0,sampleRate:0,frames:0,dataOffset:0,align:0,loops:[],unity:null,fine:0,inst:null,warnings:[]};
 let p=12,code=0,data=false;
 while(p+8<=u8.length){
  const id=tag(p);let size=v.getUint32(p+4,true);const body=p+8;
  if(body+size>u8.length){
   if(id!=='data')break;
   size=u8.length-body;info.warnings.push('The data chunk is truncated.')
  }
  if(id==='fmt '&&size>=16){
   code=v.getUint16(body,true);info.channels=v.getUint16(body+2,true);info.sampleRate=v.getUint32(body+4,true);
   info.align=v.getUint16(body+12,true);info.bits=v.getUint16(body+14,true);
   if(code===0xfffe&&size>=26)code=v.getUint16(body+24,true)
  }else if(id==='data'){info.dataOffset=body;info.frames=size;data=true}
  else if(id==='smpl'&&size>=36){
   const unity=v.getUint32(body+12,true);
   if(unity<=127)info.unity=unity;
   info.fine=v.getUint32(body+16,true)/2**32*100;
   const n=v.getUint32(body+28,true);
   for(let i=0;i<n;i++){
    const q=body+36+24*i;if(q+24>body+size)break;
    info.loops.push({type:v.getUint32(q+4,true),start:v.getUint32(q+8,true),end:v.getUint32(q+12,true)})
   }
  }else if(id==='inst'&&size>=7){
   info.inst={note:u8[body],fine:v.getInt8(body+1),gain:v.getInt8(body+2),lokey:u8[body+3],hikey:u8[body+4],lovel:u8[body+5],hivel:u8[body+6]}
  }
  p=body+size+(size&1)
 }
 if(!info.channels)throw Error('The WAV file has no format chunk.');
 if(!data)throw Error('The WAV file has no audio data.');
 info.format=code===3?'float':code===1?'pcm':'';
 const ok=code===1&&[8,16,24,32].includes(info.bits)||code===3&&[32,64].includes(info.bits);
 if(!ok)throw Error(`WAV format ${code} with ${info.bits}-bit samples is not supported. Use PCM 8, 16, 24 or 32-bit, or 32-bit float.`);
 if(info.align!==info.channels*info.bits/8)info.align=info.channels*info.bits/8;
 info.frames=Math.floor(info.frames/info.align);
 if(info.loops.some(l=>l.type!==0))info.warnings.push('Ping-pong and reverse loops play forward.');
 return info
}
function decodeWav(bytes){
 const u8=ArrayBuffer.isView(bytes)?new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength):new Uint8Array(bytes);
 const info=wavInfo(u8),v=new DataView(u8.buffer,u8.byteOffset,u8.byteLength);
 const {frames,channels,bits,align,dataOffset}=info,used=Math.min(2,channels),width=bits/8;
 if(channels>2)info.warnings.push(`Only the first two of ${channels} channels are used.`);
 const data=Array.from({length:used},()=>new Float32Array(frames));
 // Float files can hold NaN, infinities or absurd levels. Those samples become
 // silence here so they never reach the voice, the filter state or the bus.
 let wild=0;
 for(let c=0;c<used;c++){
  const out=data[c];let p=dataOffset+c*width;
  if(info.format==='float'&&bits===32)for(let i=0;i<frames;i++,p+=align){const x=v.getFloat32(p,true);if(Math.abs(x)<8)out[i]=x;else wild++}
  else if(info.format==='float')for(let i=0;i<frames;i++,p+=align){const x=Math.fround(v.getFloat64(p,true));if(Math.abs(x)<8)out[i]=x;else wild++}
  else if(bits===16)for(let i=0;i<frames;i++,p+=align)out[i]=v.getInt16(p,true)/32768;
  else if(bits===24)for(let i=0;i<frames;i++,p+=align)out[i]=((u8[p]|u8[p+1]<<8|u8[p+2]<<16)<<8>>8)/8388608;
  else if(bits===32)for(let i=0;i<frames;i++,p+=align)out[i]=v.getInt32(p,true)/2147483648;
  else for(let i=0;i<frames;i++,p+=align)out[i]=(u8[p]-128)/128
 }
 if(wild)info.warnings.push(`${wild} sample${wild>1?'s were':' was'} not a number or over +18 dB and ${wild>1?'play':'plays'} as silence.`);
 return Object.assign(info,{data})
}
// Root note from a file name such as "Harp C4.wav" or "harp_db3.wav".
function sampleNoteFromName(name){
 const base=String(name).replace(/^.*\//,'').replace(/\.\w+$/,'');
 const all=[...base.matchAll(/(?:^|[^A-Za-z])([A-Ga-g])([#b♯♭]?)(-?\d)(?!\d)/g)];
 for(let i=all.length-1;i>=0;i--){const n=sfzNote(all[i][1]+all[i][2]+all[i][3]);if(n>=0&&n<=127)return n}
 return null
}
// files: [{name, path, size, bytes: Uint8Array or null when not read}]. Each SFZ
// becomes one instrument. Without an SFZ the WAVs become one instrument, one zone per file.
function planSampleImport(files){
 const out={instruments:[],errors:[],notes:[]};
 const key=f=>sfzJoin(f.path||f.name).toLowerCase();
 const byPath=new Map(files.map(f=>[key(f),f]));
 const byName=new Map();
 for(const f of files){const b=f.name.toLowerCase();byName.set(b,byName.has(b)?null:f)}
 const sfz=files.filter(f=>/\.sfz$/i.test(f.name)),wavs=files.filter(f=>/\.(wave?|flac)$/i.test(f.name));
 const used=new Set();let other=0;
 for(const f of files){
  // SoundFonts come from src/page/samples/sf2.js: one instrument per playable preset.
  if(/\.sf2$/i.test(f.name)){try{const p=sf2Plan(f,key(f));out.instruments.push(...p.instruments);if(!p.instruments.length)out.errors.push(f.name+': no playable presets.')}catch(e){out.errors.push(f.name+': '+e.message)}}
  else if(/licen[cs]e|readme|copying|credits|notice|terms/i.test(f.name))out.notes.push(`Found ${f.name}. Read its terms before filling in the license.`);
  else if(!/\.(sfz|wave?|flac)$/i.test(f.name))other++
 }
 if(other)out.notes.push(`Skipped ${other} file${other>1?'s':''} that are not SFZ, WAV, FLAC or SF2.`);
 for(const f of sfz){
  let parsed;
  try{parsed=parseSfz(new TextDecoder().decode(f.bytes))}catch(e){out.errors.push(f.name+': '+e.message);continue}
  const dir=key(f).split('/').slice(0,-1).join('/'),warnings=parsed.warnings.slice(),members=new Map([[key(f),f]]);
  const regions=parsed.regions.filter(r=>{
   const hit=byPath.get(sfzJoin(dir,r.sample).toLowerCase())||byName.get(r.sample.replace(/^.*\//,'').toLowerCase());
   if(!hit){warnings.push(`Line ${r.line}: ${r.sample} was not in the selection.`);return false}
   // The library passes files it does not read, such as Ogg, by name only.
   if(!hit.bytes){warnings.push(`Line ${r.line}: ${r.sample} is not a WAV or FLAC file, so this region was skipped.`);return false}
   r.file=key(hit);members.set(r.file,hit);used.add(r.file);return true
  });
  if(!regions.length){out.errors.push(f.name+': no playable regions.'+(warnings.length?' '+warnings[0]:''));continue}
  out.instruments.push(sampleInstrumentPlan(f.name.replace(/\.sfz$/i,''),'sfz',regions,members,parsed.unsupported,warnings))
 }
 if(sfz.length){
  const spare=wavs.filter(f=>!used.has(key(f))).length;
  if(spare)out.notes.push(`${spare} audio file${spare>1?'s were':' was'} not used by any SFZ and ${spare>1?'were':'was'} skipped.`)
 }else if(wavs.length){
  const warnings=[],zones=[];
  for(const f of wavs){
   let info;
   try{info=soundInfo(f.bytes)}catch(e){warnings.push(f.name+': '+e.message);continue}
   let root=sampleNoteFromName(f.name),tune=0;
   if(root===null&&info.unity!==null){root=info.unity;tune=-info.fine}
   else if(root===null&&info.inst){root=info.inst.note;tune=info.inst.fine}
   if(root===null){root=60;warnings.push(`${f.name}: no note in the name or smpl chunk. Mapped to C4.`)}
   zones.push({f,root,tune,inst:info.inst})
  }
  zones.sort((a,b)=>a.root-b.root);
  const regions=zones.map((z,i)=>{
   if(i&&zones[i-1].root===z.root)warnings.push(`${z.f.name} shares its root with ${zones[i-1].f.name}. Both play as layers.`);
   const roots=[...new Set(zones.map(q=>q.root))],k=roots.indexOf(z.root);
   const ranged=z.inst&&(z.inst.lokey>0||z.inst.hikey<127)&&z.inst.lokey<=z.inst.hikey;
   return {line:0,sample:z.f.name,file:key(z.f),root:z.root,tune:z.tune,transpose:0,
    lokey:ranged?z.inst.lokey:k?((roots[k-1]+z.root)>>1)+1:0,hikey:ranged?z.inst.hikey:k<roots.length-1?(z.root+roots[k+1])>>1:127,
    lovel:1,hivel:127,gain:z.inst?.gain||0,pan:0,offset:0,end:null,loopMode:null,loopStart:null,loopEnd:null,
    ampAttack:0,ampHold:0,ampDecay:0,ampSustain:100,ampRelease:.25,ampVeltrack:100,pitchKeytrack:100,trigger:'attack'}
  });
  if(regions.length){
   const members=new Map(zones.map(z=>[key(z.f),z.f]));
   out.instruments.push(sampleInstrumentPlan(sampleCommonName(zones.map(z=>z.f)),'wav',regions,members,{},warnings))
  }else out.errors.push(...warnings)
 }
 if(!out.instruments.length&&!out.errors.length)out.errors.push('Choose an .sfz file with its WAV or FLAC files, those files on their own, or an .sf2 file.');
 return out
}
function sampleInstrumentPlan(name,format,regions,members,unsupported,warnings){
 const files=[...members.entries()].map(([path,f])=>({path,name:f.name,size:f.size??f.bytes.length,bytes:f.bytes}));
 return {name,format,regions,files,unsupported,warnings,downloadBytes:files.reduce((n,f)=>n+f.size,0)}
}
function sampleCommonName(files){
 const dirs=new Set(files.map(f=>(f.path||'').split('/').slice(0,-1).join('/')));
 if(dirs.size===1){const d=[...dirs][0].split('/').at(-1);if(d)return d}
 const names=files.map(f=>f.name.replace(/\.\w+$/,''));
 let prefix=names[0]||'';
 for(const n of names)while(!n.startsWith(prefix))prefix=prefix.slice(0,-1);
 prefix=prefix.replace(/[\s_\-.]*([A-Ga-g][#b]?-?\d?)?$/,'').trim();
 return prefix.length>1?prefix:'Imported samples'
}
// Regions plus decoded WAVs (Map from file key to decodeWav output) give zones for SampleZone.
function sampleZones(regions,decoded){
 const zones=[],warnings=[];
 for(const r of regions){
  const w=decoded.get(r.file);
  if(!w){warnings.push(`${r.sample} could not be decoded.`);continue}
  let root=r.root,tune=r.tune+100*r.transpose;
  if(root==='sample'){root=w.unity??60;tune-=w.fine;if(w.unity==null)warnings.push(`${r.sample}: pitch_keycenter=sample but the file has no smpl note. Using C4.`)}
  const loop=r.loopStart==null&&r.loopEnd==null?w.loops[0]:null;
  zones.push({name:r.sample.replace(/^.*\//,''),lokey:r.lokey,hikey:r.hikey,lovel:r.lovel,hivel:r.hivel,root,tune,gain:r.gain,pan:r.pan,
   offset:r.offset,end:r.end==null?undefined:r.end,loopMode:r.loopMode??undefined,
   loopStart:loop?loop.start:r.loopStart??undefined,loopEnd:loop?loop.end:r.loopEnd??undefined,
   ampAttack:r.ampAttack,ampHold:r.ampHold,ampDecay:r.ampDecay,ampSustain:r.ampSustain,ampRelease:r.ampRelease,
   ampVeltrack:r.ampVeltrack,pitchKeytrack:r.pitchKeytrack,
   // Loose WAV regions carry none of these, so each falls back to off.
   seqLength:r.seqLength??1,seqPosition:r.seqPosition??1,lorand:r.lorand??0,hirand:r.hirand??1,
   cutoff:r.cutoff??0,resonance:r.resonance??0,filVeltrack:r.filVeltrack??0,group:r.group??0,offBy:r.offBy??0,sampleRate:w.sampleRate,channels:w.data.length,data:w.data,file:r.file})
 }
 return {zones,warnings}
}
