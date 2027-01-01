// One room for the whole song, and how much of each part goes to it. The room is rendered
// ahead of time from each dry part (bounce.js) and plays beside the song as a return. The
// dry parts never change. Each part's return is kept at full level, so a send is only a
// level and acts at once. After an edit the old return plays until the new one is ready.
const roomSend={id:null,sends:Array(7).fill(0)},roomWets=new Map(),roomWatch=[];
// Returns for an export at another rate than the one that plays. Edits behind it leave them alone.
const roomOther=new Map(),wetsAt=rate=>rate===stemRate()?roomWets:roomOther;
// What is heard live: 'both', the 'dry' parts or the 'room' alone. A render always has both.
let roomSent=new Map(),roomHear='both',roomJob=null,roomTimer=0,roomTrouble='';
const roomUsed=()=>roomSend.id!==null&&roomSend.sends.some(x=>x>0);
const roomSaved=()=>roomUsed()?{id:roomSend.id,sends:roomSend.sends.slice()}:null;
const validRoom=r=>!!r&&typeof r==='object'&&!Array.isArray(r)&&Object.keys(r).length===2&&catalogList.rooms.some(x=>x.id===r.id)&&
 Array.isArray(r.sends)&&r.sends.length===7&&Array.from(r.sends).every(x=>typeof x==='number'&&x>=0&&x<=1)&&r.sends.some(x=>x>0);
// The dry part that goes to the room: one pass of the song and six seconds for it to die away.
const roomDry=rate=>{const frame=renderFrame({rate,tail:6});return {frame,base:bounceBase(frame)}};
// What a return was made from.
function roomKey(k,rate,{base}=roomDry(rate)){
 const {samples,mix,...rest}=dryOptions(base,k);
 return JSON.stringify([roomSend.id,rate,rest,samples?.routes,modeled[k]&&[stemKey(k,rate),modeled[k].gain,!!pianoModule,stemFailed(k)]])
}
const roomSings=k=>roomSend.sends[k]>0&&notes.some(n=>n[4]===k);
const roomFits=(k,rate=stemRate(),dry)=>wetsAt(rate).has(k)&&wetsAt(rate).get(k).key===roomKey(k,rate,dry);
// The return of part k at full level: {key,left,right,rate}.
async function roomWet(k,rate,{made,signal,progress=()=>{}}={}){
 const dry=roomDry(rate),key=roomKey(k,rate,dry),had=wetsAt(rate).get(k),id=roomSend.id;if(had?.key===key)return had;
 // A part whose instrument could not be rendered plays its synth, and so does its room.
 if(!stemFailed(k))made??=await partStem(k,rate,{signal});const [{left,right}]=await runEngines(rate,[runOf(dry.frame,dryOptions(dry.base,k,made&&{[k]:made}))],{signal,progress:x=>progress(.6*x)});
 const wet=await orStop(renderCatalog({room:id,rate,left,right},{signal,progress:x=>progress(.6+.4*x)}),signal);
 let end=wet.frames;while(end>rate&&Math.abs(wet.left[end-1])<1e-6&&Math.abs(wet.right[end-1])<1e-6)end--;
 const row={key,rate,left:wet.left.slice(0,end),right:wet.right.slice(0,end)};wetsAt(rate).set(k,row);return row
}
// The option of an engine that starts now.
function roomPlay(rate=stemRate()){
 if(!roomUsed())return {};
 const rows={},dry=roomDry(rate);for(let k=0;k<7;k++)if(roomSings(k)&&roomFits(k,rate,dry)){const {left,right}=wetsAt(rate).get(k);rows[k]={left,right,rate}}
 return {room:{rows,sends:roomSend.sends.slice()}}
}
const drawRoom=()=>{for(const f of roomWatch)f()};
// Tells the running engine. A return is large, so only a new one goes.
function sendRoom(){
 if(!node||!roomUsed()&&!roomSent.size)return;
 const rows={};for(let k=0;k<7;k++){const has=roomUsed()&&roomSend.sends[k]>0&&roomWets.get(k)||null;if((roomSent.get(k)??null)!==has){rows[k]=has&&{left:has.left,right:has.right,rate:has.rate};if(has)roomSent.set(k,has);else roomSent.delete(k)}}
 node.port.postMessage({room:{rows,sends:roomUsed()?roomSend.sends.slice():Array(7).fill(0)}})
}
// The engine just started with what mainOptions gave it.
function roomStarted(){
 roomSent=new Map(roomUsed()?[0,1,2,3,4,5,6].filter(k=>roomSings(k)&&roomFits(k)).map(k=>[k,roomWets.get(k)]):[]);
 if(roomHear!=='both')node.port.postMessage({room:{hear:roomHear}});roomMoved()
}
function hearRoom(how){roomHear=how;node?.port.postMessage({room:{hear:how}});drawRoom()}
// Something the engine heard about may have changed a part. Look when the editing rests.
function roomMoved(){if(!roomUsed())return;clearTimeout(roomTimer);roomTimer=setTimeout(()=>roomNext(),500)}
async function roomNext(){
 if(roomJob||!roomUsed())return;
 const rate=stemRate(),dry=roomDry(rate),k=[0,1,2,3,4,5,6].find(k=>roomSings(k)&&!roomFits(k,rate,dry));
 for(const j of [...roomWets.keys()])if(!roomSings(j))roomWets.delete(j);
 if(k===undefined){roomTrouble='';sendRoom();drawRoom();return}
 let again=false;const failed=stemFailed(k),stop=new AbortController(),job=roomJob={part:k,share:0,stop};drawRoom();
 try{
  await orStop(sampledSettled(),stop.signal);await orStop(syncModeled(),stop.signal);
  await roomWet(k,rate,{signal:stop.signal,progress:x=>{job.share=x;drawRoom()}});roomTrouble=''
 }catch(e){
  // The first failure of its instrument leaves the part on its synth, which can still have a room.
  again=e.stale||!failed&&stemFailed(k);if(!stop.signal.aborted&&!again){roomTrouble=e.message;$('status').textContent='The room could not be made, so the song plays dry. '+e.message}}
 finally{roomJob=null}
 if(stop.signal.aborted||again){roomMoved();return}
 sendRoom();drawRoom();if(!roomTrouble)return roomNext()
}
function setRoom(row){
 if(row&&!validRoom({id:row.id,sends:row.sends.some(x=>x>0)?row.sends:[1,0,0,0,0,0,0]}))throw Error('Choose a room and seven sends from 0 to 1.');
 if(row?.id!==roomSend.id)roomJob?.stop.abort();
 roomSend.id=row?.id??null;roomSend.sends=row?.sends.slice()??Array(7).fill(0);roomTrouble='';if(!roomUsed()){roomJob?.stop.abort();roomWets.clear();roomOther.clear()}
 // Without a room its own switch is off, so it must not stay on a room that is silent.
 if(!roomUsed()&&roomHear!=='both')hearRoom('both');
 sendRoom();roomMoved();drawRoom()
}
function restoreRoom(row){roomJob?.stop.abort();roomWets.clear();roomOther.clear();roomSent=new Map();roomSend.id=null;setRoom(row??null)}
// Waits until every send has its return at a rate. Gives the name of a room that cannot be had.
async function roomSettled(rate){
 if(!roomUsed())return [];
 try{for(let k=0;k<7;k++)if(roomSings(k))await roomWet(k,rate);return []}catch{return [catalogList.rooms.find(r=>r.id===roomSend.id).name]}
}
