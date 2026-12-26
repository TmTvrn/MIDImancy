// Unsaved work is copied to this browser after each action and offered back when the
// page next opens. Every open page keeps a copy of its own, so two tabs never overwrite
// each other. Saving a session, or undoing back to it, removes the copy.
const recovery=(()=>{
 const prefix='midimancy-unsaved:',own=prefix+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
 let clean=null,timer=0,failed=false,warned=false,offered=null;
 // What a musician would miss. Selections and the page on screen are left out.
 const content=(s=session())=>{
  for(const k of ['chosen','page','original','variant','part'])delete s[k];
  if(s.silk)delete s.silk.selected;
  return JSON.stringify(s)
 };
 const dirty=()=>content()!==clean;
 function write(){
  clearTimeout(timer);timer=0;
  try{
   if(dirty())localStorage.setItem(own,JSON.stringify({saved:Date.now(),session:session()}));
   else localStorage.removeItem(own);
   failed=false
  }catch(e){
   // Private windows and full storage end up here. Leaving the page then asks first.
   if(!warned&&dirty()){warned=true;$('status').textContent='This browser cannot keep a recovery copy. Use Files to save your session.'}
   failed=true
  }
  return !failed
 }
 function markClean(){clean=content();write()}
 function copies(){
  const found=[];
  try{
   for(let i=0;i<localStorage.length;i++){
    const key=localStorage.key(i);if(!key.startsWith(prefix)||key===own)continue;
    try{const {saved,session}=JSON.parse(localStorage.getItem(key));if(Number.isFinite(saved)&&Array.isArray(session?.draft))found.push({key,saved,session})}catch{}
   }
  }catch{}
  return found.sort((a,b)=>b.saved-a.saved)
 }
 const drop=()=>{try{localStorage.removeItem(offered.key)}catch{}};
 const plural=(n,one,many)=>n+' '+(n===1?one:many);
 function describe({saved,session:s}){
  const off=new Set(s.noteEdits?.deleted),n=(s.draft??[]).filter((d,i)=>off.has(i)||String(d)!==String(s.source?.[i])).length,k=s.locks?.length??0;
  const parts=[n&&plural(n,'note changed','notes changed'),k&&k+' approved'].filter(Boolean);
  return (s.clip?.title??'Untitled')+' · '+(parts.join(' · ')||'Sound or control changes')+' · '+new Date(saved).toLocaleString([],{dateStyle:'medium',timeStyle:'short'})
 }
 // Offer the newest copy, then any older ones as each is answered.
 function offer(){
  offered=copies()[0]??null;
  if(!offered){$('recover').close();return}
  $('recoverInfo').textContent=describe(offered);$('recoverStatus').textContent='';
  $('recoverOpen').disabled=false;
  if(!$('recover').open)$('recover').showModal()
 }
 $('recoverOpen').onclick=()=>{
  try{restoreSession(offered.session)}
  catch(e){$('recoverStatus').textContent='This copy cannot be opened. '+e.message;$('recoverOpen').disabled=true;return}
  // Still unsaved. The old copy goes only once this page has written its own.
  clean=null;if(write())drop();
  $('status').textContent='Restored unsaved work. Use Files to save it as a session.';
  $('recover').close()
 };
 $('recoverDrop').onclick=()=>{drop();offer()};
 clean=content();
 // Only a person or a script changes the session, and most of that arrives as input.
 for(const type of ['click','change','pointerup','keyup'])window.addEventListener(type,()=>{clearTimeout(timer);timer=setTimeout(write,300)},true);
 window.addEventListener('pagehide',write);
 window.addEventListener('beforeunload',e=>{if(!write()&&dirty()||produceChanged())e.preventDefault()});
 if(!/[?&]qa=1\b/.test(window.location?.search??''))offer();
 return {dirty,markClean}
})();
