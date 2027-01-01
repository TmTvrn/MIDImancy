// Standard MIDI Files. Parse tracks independently, keeping tick time until
// clipping so the two edges of a shared note boundary round identically.
// Tempo and meter changes keep their ticks. Pedal, modulation, expression and
// bends stay with the track and channel that sent them. The rest is counted.
const controlKinds={1:'modulation',11:'expression',64:'sustain',66:'sostenuto',67:'soft'};
const ccNames={0:'bank select',7:'volume',10:'pan',32:'bank select',91:'reverb send',93:'chorus send',121:'controller reset',123:'all notes off'};
const metaNames={1:'text',2:'text',4:'text',5:'lyric',6:'marker',7:'cue point',33:'port',84:'SMPTE offset',89:'key signature',127:'sequencer data'};
function parseMidi(bytes){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 let pos=0,end=bytes.length,total=0;
 function take(size){
  if(pos+size>end)throw Error('Truncated MIDI data.');
  const offset=pos;pos+=size;return offset
 }
 const byte=()=>view.getUint8(take(1)),word=()=>view.getUint16(take(2)),long=()=>view.getUint32(take(4));
 function delta(){
  let n=0;
  for(let i=0;i<4;i++){const v=byte();n=n*128+(v&127);if(v<128)return n}
  throw Error('Invalid MIDI variable-length value.')
 }
 if(long()!==0x4d546864)throw Error('Choose a standard MIDI file.');
 const head=long();if(head<6)throw Error('Choose a standard MIDI file.');
 const format=word(),count=word(),division=word();take(head-6);
 if(format>1||!count||(!format&&count!==1)||count>256||!division||division>=32768)
  throw Error('Use format 0 or 1 MIDI with ticks per quarter note and up to 256 tracks.');
 const lanes=[],names=[],tempos=[],meters=[],programs=new Map(),dropped={};
 const drop=(key,n=1)=>dropped[key]=(dropped[key]||0)+n;
 for(let track=1;track<=count;){
  end=bytes.length;
  const kind=long(),size=long();
  if(pos+size>bytes.length)throw Error('Incomplete MIDI track.');
  // Skip chunks of unknown type, as the standard requires.
  if(kind!==0x4d54726b){pos+=size;continue}
  end=pos+size;
  // Review markers wait in order. Each note-on takes the oldest one left at its own tick.
  let time=0,running=0,title='',finished=false,marks=[],next=0,cue;
  const channels=new Map(),active=new Map();
  const lane=ch=>{if(!channels.has(ch))channels.set(ch,{events:[],program:null,controls:{}});return channels.get(ch)};
  while(pos<end){
   time+=delta();
   let status=byte();
   if(status<128){if(!running)throw Error('Invalid running status.');pos--;status=running}
   // Meta and SysEx events leave running status in place, as tolerant readers do.
   if(status<240)running=status;
   if(status===255){
    const type=byte(),len=delta(),start=take(len),data=bytes.subarray(start,start+len);
    if(type===3){if(!title)title=new TextDecoder().decode(data.subarray(0,80)).trim()}
    // A review marker is short. Longer text is only counted, so it is never decoded whole.
    else if(type===1&&(cue=len<=64&&String.fromCharCode(...data).match(/^(?:flag: ([\w .,:;()+#'-]{1,40})|source) @(\d{1,6}(?:\.\d+)?)$/)))
     marks.push({time,reason:cue[1]??null,sourceSeconds:+cue[2]});
    else if(type===81){
     if(len!==3)throw Error('Invalid tempo event.');
     tempos.push([time,data[0]*65536+data[1]*256+data[2]])
    }
    else if(type===88){if(len<2||!data[0])throw Error('Invalid time signature.');meters.push([time,data[0],2**data[1]])}
    else if(type===47){finished=true;break}
    else if(metaNames[type])drop(metaNames[type]);
    continue
   }
   if(status===240||status===247){take(delta());drop('SysEx');continue}
   if(status>=240)throw Error('Unsupported MIDI event.');
   const type=status>>4,ch=status&15,key=byte(),v=type===12||type===13?0:byte();
   if(key>127||v>127)throw Error('Invalid MIDI data byte.');
   const id=ch*128+key;
   if(type===9&&v){
    if(++total>100000)throw Error('Choose a shorter file (100,000 notes maximum).');
    if(active.has(id))throw Error('Overlapping copies of the same pitch on one channel. Separate the voices first.');
    while(marks[next]?.time<time)next++;
    const mark=marks[next]?.time===time?marks[next++]:null;
    active.set(id,[time,key,v,mark?{reason:mark.reason,sourceSeconds:mark.sourceSeconds}:undefined])
   }else if(type===8||type===9){
    if(!active.has(id))continue;
    const [start,pitch,velocity,review]=active.get(id);active.delete(id);
    lane(ch).events.push(review?[start,time,pitch,velocity,review]:[start,time,pitch,velocity])
   }else if(type===11){
    const kind=controlKinds[key];
    if(kind)(lane(ch).controls[kind]??=[]).push([time,v]);else drop('CC'+key+(ccNames[key]?' '+ccNames[key]:''))
   }else if(type===14)(lane(ch).controls.bend??=[]).push([time,v*128+key-8192]);
   else if(type===12){
    const l=lane(ch);if(l.program===null)l.program=key;else if(l.program!==key)drop('later program changes');
    if(!programs.has(ch))programs.set(ch,key)
   }else drop(type===10?'aftertouch':'channel pressure')
  }
  if(!finished||active.size)throw Error('Incomplete track or missing note-off.');
  pos=end;names.push(title);
  for(const [channel,{events,program,controls}] of [...channels].sort((a,b)=>a[0]-b[0])){
   if(!events.length){for(const list of Object.values(controls))drop('controllers without notes',list.length);continue}
   lanes.push({track,channel,title,program,controls,events,label:(title||'Track '+track)+' · Ch '+(channel+1)+' · '+events.length+' notes'})
  }
  track++
 }
 // A channel without its own program change uses the first one sent to it.
 for(const l of lanes)if(l.program===null&&programs.has(l.channel))l.program=programs.get(l.channel);
 // The tempo is 120 BPM until the first tempo event. At equal ticks the last one wins.
 const map=[[0,500000]];
 for(const [t,us] of tempos.sort((a,b)=>a[0]-b[0])){if(map.at(-1)[0]===t)map.at(-1)[1]=us;else map.push([t,us])}
 const changes=map.filter((m,i)=>!i||m[1]!==map[i-1][1]);
 meters.sort((a,b)=>a[0]-b[0]);
 if(!lanes.some(l=>l.channel!==9))throw Error('No melodic channel found.');
 // Format 0 names its one track. In format 1 a first track without notes is the conductor.
 const name=!format||!lanes.some(l=>l.track===1)?names[0]:'';
 return {format,division,us:changes[0][1],tempos:changes,meters,lanes,names,name,dropped}
}
// The part a track or file name asks for: -1 for lead, 0 to 4 for keys to pluck.
const partWords=[[/back(ing|up)? ?(vocal|vox)|harmony|choir|\bpads?\b|string|atmos|drone/,3],[/bass(?!oon|et)|\bsub\b/,1],[/\blead|vocal|\bvox\b|\bvoice|melod|\btopline/,-1],[/reply|answer|counter|whistle|flute|recorder/,2],[/pluck|guitar|\bgtr\b|harp(?!s)|kalimba|\barp|clav/,4],[/\bkeys?\b|keyboard|piano|\bep\b|rhodes|organ/,0]];
const askedPart=title=>{const t=(title||'').toLowerCase().replace(/[\W_]+/g,' ');return partWords.find(([words])=>words.test(t))?.[1]};
// The lead is the track named so, or the first one that asks for no other part.
function defaultLead(song){
 const melodic=song.lanes.map((l,i)=>i).filter(i=>song.lanes[i].channel!==9),asks=melodic.map(i=>askedPart(song.lanes[i].title));
 const at=asks.indexOf(-1);return melodic[at>=0?at:Math.max(0,asks.indexOf(undefined))]
}
// Named tracks take their part. The rest fill what is left, in file order.
function defaultParts(song,index){
 const parts=Array(6).fill(-1),rest=[];
 song.lanes.forEach((lane,i)=>{
  if(i===index)return;
  if(lane.channel===9){if(parts[5]<0)parts[5]=i;return}
  const k=askedPart(lane.title);if(k>=0&&parts[k]<0)parts[k]=i;else rest.push(i)
 });
 for(let k=0;k<5&&rest.length;k++)if(parts[k]<0)parts[k]=rest.shift();
 return parts
}
function mapParts(){
 const {song}=pending,index=+$('melody').value,defaults=defaultParts(song,index);
 const box=$('backing');box.innerHTML='';
 pending.selectors=defaults.map((selected,k)=>{
  const label=document.createElement('label'),select=document.createElement('select');
  label.textContent=partNames[k+1];
  function add(i,text){
   const option=document.createElement('option');option.value=i;option.textContent=text;select.append(option)
  }
  add(-1,'Silent');
  song.lanes.forEach((lane,i)=>{if(i!==index&&(lane.channel===9)===(k===5))add(i,lane.label)});
  select.value=selected;select.onchange=describeFile;label.append(select);box.append(label);
  return select
 })
}
// Bar lines follow the meter map. Each meter event starts a new bar.
function meterSegments(song){
 const segments=[[0,1,4,4]];
 for(const [t,n,d] of song.meters||[]){
  const [t0,b0,n0,d0]=segments.at(-1);
  if(t<=t0)segments[segments.length-1]=[t0,b0,n,d];
  else segments.push([t,b0+Math.ceil((t-t0)/(song.division*4*n0/d0)-1e-9),n,d])
 }
 return segments
}
function barTick(song,bar){
 let s=meterSegments(song)[0];
 for(const x of meterSegments(song))if(x[1]<=bar)s=x;
 return Math.round(s[0]+(bar-s[1])*song.division*4*s[2]/s[3])
}
// The first bar of an eight-bar window that is not in 4/4, as [bar, num, den].
function meterIn(song,bar){
 const segments=meterSegments(song),a=barTick(song,bar),b=a+song.division*32;
 for(const [i,[t,first,n,d]] of segments.entries())
  if((n!==4||d!==4)&&t<b&&(segments[i+1]?.[0]??Infinity)>a)return [Math.max(first,bar),n,d];
 return null
}
// Open on bar 1, or on the first bar that starts eight bars of 4/4.
function openingBar(song){
 return [1,...meterSegments(song).map(x=>x[1])].find(b=>!meterIn(song,b))??1
}
// Controller lanes inside a window, led by any state already in force at its
// first tick. A release on the closing bar line still belongs to the excerpt.
const controlRest={sustain:0,sostenuto:0,soft:0,modulation:0,expression:127,bend:0};
function windowControls(controls,a,b,toTick){
 let out=null;
 for(const kind of Object.keys(controlRest)){
  const rows=[];let before=null;
  for(const [t,v] of controls?.[kind]??[])if(t<a)before=v;else if(t<=b)rows.push([toTick(t),v]);
  if(before!==null&&before!==controlRest[kind]&&rows[0]?.[0]!==0)rows.unshift([0,before]);
  if(rows.length)(out??={})[kind]=rows
 }
 return out
}
function excerpt(song,index,bar,title,backing=defaultParts(song,index)){
 const {lanes,division}=song,melody=lanes[index];
 if(!melody||melody.channel===9||!Number.isInteger(bar)||bar<1||bar>99992)throw Error('Choose a melody and a valid starting bar.');
 const origin=barTick(song,bar),toTick=t=>Math.round((t-origin)*480/division);
 const meter=meterIn(song,bar);
 if(meter)throw Error('Bar '+meter[0]+' is in '+meter[1]+'/'+meter[2]+'. Choose eight bars in 4/4.');
 // Tempo changes inside the window keep their ticks. The excerpt starts at the tempo in force.
 const tempos=[[0,song.us]];
 for(const [t,u] of song.tempos||[]){
  if(t<=origin)tempos[0][1]=u;
  else if(t<origin+division*32){const at=toTick(t);if(at>=clipTicks)continue;if(tempos.at(-1)[0]===at)tempos.at(-1)[1]=u;else tempos.push([at,u])}
 }
 const map=tempos.filter(([,u],i)=>!i||u!==tempos[i-1][1]),us=map[0][1];
 if(map.some(([,u])=>u<150000||u>3000000))throw Error('Use tempos between 20 and 400 BPM.');
 if(map.length>1024)throw Error('Choose a passage with fewer tempo changes (1,024 maximum).');
 const events=[];
 const selected=[index,...backing],used=new Set(),sources=Array(7).fill(null),controls=Array(7).fill(null),marks=new Map();let controlled=0;
 for(const [part,i] of selected.entries()){
  if(i===-1)continue;
  const lane=lanes[i];
  if(!lane||part>6||(lane.channel===9)!==(part===6))throw Error('Check the track assignments.');
  if(used.has(i))throw Error('Each MIDI track can play only one part. Choose Silent for unused parts.');
  used.add(i);
  const rows=[];
  for(const [a,b,pitch,v,review] of lane.events){
   if(b<=origin||a>=origin+division*32)continue;
   const start=Math.max(0,Math.min(clipTicks-1,toTick(a))),row=[start,Math.max(1,Math.min(clipTicks,toTick(b))-start),pitch,v];
   if(review)marks.set(row,review);rows.push(row)
  }
  if(!rows.length){if(lane===melody)throw Error('The selected lead is silent here. Try another bar.');continue}
  if(events.length+rows.length>4096)throw Error('Choose a less dense excerpt (4,096 notes maximum).');
  if(Number.isInteger(lane.track))sources[part]={track:lane.track,channel:lane.channel,title:lane.title||'',program:lane.program??null};
  const kept=windowControls(lane.controls,origin,origin+division*32,toTick);
  if(kept){controls[part]=kept;for(const list of Object.values(kept))controlled+=list.length}
  if(controlled>16384)throw Error('Choose a passage with fewer controller events (16,384 maximum).');
  for(const row of rows){const n=[...row,part];if(marks.has(row))marks.set(n,marks.get(row));events.push(n)}
 }
 events.sort(order);
 const first=events.findIndex(n=>n[4]===0),review={};
 events.forEach((n,i)=>{if(marks.has(n))review[i]=marks.get(n)});
 return {format:'MIDImancy',version:1,clip:{title,bar,us,imported:true,...map.length>1&&{tempos:map},...sources.some(Boolean)&&{parts:sources},...controls.some(Boolean)&&{controls},
  ...Number.isInteger(song.format)&&{file:{format:song.format,name:song.name||''}}},source:events,draft:events,locks:[],chosen:first,
  page:pageAt(events[first][0]),original:false,variant:0,tone:'prism',muted:[],solo:[],auto:true,frozen:null,
  held:names.map(()=>null),score:demo,...Object.keys(review).length&&{flags:review}}
}
