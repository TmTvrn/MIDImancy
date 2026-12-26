// Space plays and pauses, and Ctrl+Z or Command+Z undoes. Text fields, open dialogs and
// focused buttons keep their own keys. A note is the exception: it is already chosen, so
// Space on it plays. Enter still presses any button.
window.addEventListener('keydown',e=>{
 const at=e.target,space=e.key===' '&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey,undo=e.key.toLowerCase()==='z'&&(e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey;
 if(!space&&!undo||e.defaultPrevented||document.querySelector('dialog[open]')||at.closest?.('textarea,select,input:not([type=range]),[contenteditable]'))return;
 if(space&&at.closest?.('button,a,summary,[role=button]')&&!at.closest('#grid'))return;
 e.preventDefault();
 if(!space||!e.repeat)$(space?'play':'undo').click()
});
$('skip').onclick=e=>{e.preventDefault();gridFocus();$('grid').scrollIntoView({block:'nearest'})};
