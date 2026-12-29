// Click either side or slide the audition switch. Only commit on release.
const compare=$('compare');
compare.onpointerdown=e=>{
 if(e.button!==0||!e.isPrimary)return;
 const start=e.clientX,box=compare.getBoundingClientRect(),target=e.target;
 let dragging=false;
 target.setPointerCapture(e.pointerId);
 compare.onpointermove=ev=>{
  if(ev.pointerId!==e.pointerId)return;
  if(!dragging&&Math.abs(ev.clientX-start)<4)return;
  dragging=true;
  compare.style.setProperty('--slide',Math.max(0,Math.min(100,200*(ev.clientX-box.left)/box.width-50))+'%');
  compare.classList.add('sliding')
 };
 compare.onpointerup=compare.onpointercancel=ev=>{
  if(ev.pointerId!==e.pointerId)return;
  compare.onpointermove=compare.onpointerup=compare.onpointercancel=null;
  compare.classList.remove('sliding');
  if(!dragging||ev.type==='pointercancel')return;
  original=ev.clientX<box.left+box.width/2;
  update();
  // Suppress the synthetic click on the button where the drag began.
  const cancel=click=>{if(click.detail)click.stopPropagation()};
  compare.addEventListener('click',cancel,{capture:true,once:true});
  setTimeout(()=>compare.removeEventListener('click',cancel,true),300)
 }
};
