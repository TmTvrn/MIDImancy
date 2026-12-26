// Fold the bay away or give the editor the window, then draw the page for the first time.
const repaint=()=>paint(beat,p,0,0);
$('hideBay').onclick=$('showBay').onclick=()=>{if(trial!==null)seat(false);$('showBay').hidden=!document.body.classList.toggle('noBay')};
$('focusMode').onclick=()=>{if(trial!==null)seat(false);const full=document.body.classList.toggle('focus');$('focusMode').textContent=full?'⛶ Restore':'⛶ Focus';$('showBay').hidden=full||!document.body.classList.contains('noBay')};
handoff();renderReview();edit();displayCart();window.onresize=repaint;
// Runs after layout and before the picture reaches the screen, once at the start and at each change of size.
if(window.ResizeObserver){
 const watch=new ResizeObserver(seen=>{for(const {target:c} of seen)canvasSizes.set(c,[c.clientWidth,c.clientHeight]);repaint()});
 for(const id of ['scope','roll'])watch.observe($(id))
}
