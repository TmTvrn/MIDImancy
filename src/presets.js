 // A sound bank contains performance settings only. Loading it is transactional:
 // validate every lane first, then keep the entire previous bank as one undo.
 function capture(){
  return {format:'MIDImancy Silk',version:2,selected:active.id,lead:library[installed].id,...silkState()}
 }
 function checkBank(raw){
  if(!raw||raw.format!=='MIDImancy Silk'||![1,2].includes(raw.version)||!byId(raw.selected)||
    !library.some(p=>p.id===raw.lead)||typeof raw.effect!=='boolean'||
    !Array.isArray(raw.routes)||raw.routes.length!==6||raw.routes[0]!==null)
   throw Error('Choose a Silk sound bank.');
  for(let k=1;k<6;k++){
   const id=raw.routes[k];
   if(id!==null&&(!byId(id)||byId(id).home!==k&&!(k===3&&id==='copper')))throw Error('Unrecognized instrument assignment.')
  }
  for(const id of order){
   if(raw.version===1&&byId(id).phrase)continue;
   if(byId(id).astral&&raw.settings?.[id]===undefined&&raw.layers?.[id]===undefined)continue;
   const row=raw.settings?.[id];
   if(!Array.isArray(row)||row.length!==(raw.version===1?4:8)||!Array.from(row).every(n=>Number.isFinite(n)&&n>=0&&n<=100)||
     typeof raw.layers?.[id]!=='boolean')throw Error('Invalid '+byId(id).name+' settings.')
  }
 }
 function recall(raw,record=true){
  checkBank(raw);
  if(record){
   previous.push({bank:capture(),original:initial&&structuredClone(initial)});
   if(previous.length>64)previous.shift();
   if(!initial)initial={lead:library[installed].id,routes:silkRoutes.slice()}
  }
  stop();allOff();
  restoreSounds(raw);
  applyRoutes(raw.routes.slice(),raw.lead);status(record?'Bank loaded. Notes unchanged.':'Bank restored.')
 }
 function restoreSounds(raw){
  for(const id of order){
   const legacy=(raw.version===1&&byId(id).phrase)||(byId(id).astral&&raw.settings?.[id]===undefined);
   silkControls[id]=byId(id).settings.slice();
   if(!legacy)silkControls[id].splice(0,raw.settings[id].length,...raw.settings[id]);
   silkLayers[id]=legacy?false:raw.layers[id]
  }
  silkWet=raw.effect;active=byId(raw.selected);octave(active.oct);
 }
 const factory=capture();
 silkSession={capture,validate:checkBank,restore(raw=factory){
  // A file predating Silk or a fresh MIDI excerpt starts on stock backing.
  // A previous document's undo entries must not leak into this one.
  previous.length=0;initial=null;generation++;
  if(panel.open){stop();allOff()}
  restoreSounds(raw);
  raw.routes.forEach((id,k)=>{
   silkRoutes[k]=id;
   if(k>0)silkTitles[k].textContent=byId(id)?.name??parts[k]
  });
  if(panel.open){broadcast();refresh()}
 }};
 $('silkStore').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(capture(),null,2)],{type:'application/json'}));
  a.download='Silk-bank.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 };
 $('silkRead').onclick=()=>$('silkFile').click();
 $('silkFile').onchange=async e=>{
  const input=e.currentTarget,file=input.files[0],token=generation;
  input.value='';if(!file)return;
  try{
   if(file.size>65536)throw Error('Bank exceeds 64 KB.');
   const raw=JSON.parse(await file.text());
   if(token===generation)recall(raw)
  }catch(error){status(error instanceof SyntaxError?'Choose a valid Silk JSON file.':error.message)}
 };
