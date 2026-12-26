$('ai').onclick=()=>{handoff();$('panel').showModal()};
$('more').onclick=()=>{handoff();$('panel').querySelector(':scope > details').open=true;$('panel').showModal();$('score').focus()};
function layout(){paint(beat,p,0,0)}
$('hideBay').onclick=$('showBay').onclick=()=>{if(trial!==null)seat(false);$('showBay').hidden=!document.body.classList.toggle('noBay');layout()};
$('focusMode').onclick=()=>{if(trial!==null)seat(false);const full=document.body.classList.toggle('focus');$('focusMode').textContent=full?'⛶ Restore':'⛶ Focus';$('showBay').hidden=full||!document.body.classList.contains('noBay');layout()};
