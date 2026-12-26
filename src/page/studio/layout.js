// Fold the bay away or give the editor the window, then draw the page for the first time.
const repaint=()=>paint(beat,p,0,0);
$('hideBay').onclick=$('showBay').onclick=()=>{if(trial!==null)seat(false);$('showBay').hidden=!document.body.classList.toggle('noBay');repaint()};
$('focusMode').onclick=()=>{if(trial!==null)seat(false);const full=document.body.classList.toggle('focus');$('focusMode').textContent=full?'⛶ Restore':'⛶ Focus';$('showBay').hidden=full||!document.body.classList.contains('noBay');repaint()};
handoff();renderReview();edit();displayCart();window.onresize=repaint;
