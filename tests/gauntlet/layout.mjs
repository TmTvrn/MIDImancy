// Photograph and measure the interface. A development tool that needs Playwright.
//   node tests/gauntlet/layout.mjs OUT [surfaces] [widths] [page.html]
//   node tests/gauntlet/layout.mjs renders/after silk,produce 1440,390
// Writes OUT/surface-width.png and prints what breaks the rules in DESIGN.md:
// sideways overflow, cut-off text, small targets, neighbours that overlap,
// text under 11 px, and how many different sizes each surface uses.
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import http from 'node:http';
import fs from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const [out='renders/layout',only,widths,file=fileURLToPath(new URL('../../MIDImancy.html',import.meta.url))]=process.argv.slice(2);
const click=id=>page=>page.click(id);
const surfaces={
 main:[()=>{},'main'],
 shelf:[click('#latch'),'main'],
 silk:[click('#silkOpen'),'#silkPanel'],
 pewter:[async p=>{await p.click('#silkOpen');await p.selectOption('#silkPage','3');await p.locator('#silkBank button:visible').last().click()},'#silkPanel'],
 produce:[click('#pdOpen'),'#pd'],
 library:[click('#libOpen'),'#library'],
 boost:[click('#boostOpen'),'#boost'],
 theme:[click('#museum'),'#gallery'],
 recover:[async p=>{await p.click('#suggest');await p.reload()},'#recover'],
 files:[click('#files'),'#filePanel'],
 handoff:[click('#ai'),'#panel'],
 finish:[click('#brand'),'#finish']
};
const heights={1440:900,1920:1080,1100:760,768:1024,390:844,320:640};
const html=fs.readFileSync(file),server=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end(html)}).listen(0,'127.0.0.1');
await new Promise(ok=>server.once('listening',ok));fs.mkdirSync(out,{recursive:true});
function measure(selector){
 const root=document.querySelector(selector),name=e=>(e.id?'#'+e.id:e.tagName.toLowerCase()+(e.classList[0]?'.'+e.classList[0]:''))+(e.textContent.trim()?' "'+e.textContent.trim().replace(/\s+/g,' ').slice(0,22)+'"':'');
 const seen=[...root.querySelectorAll('*')].filter(e=>e.checkVisibility({opacityProperty:true,visibilityProperty:true})&&!e.closest('svg,[aria-hidden=true]')&&e.getBoundingClientRect().width>1);
 const used={font:{},gap:{},pad:{},radius:{}},add=(k,v)=>{if(v&&v!=='0px'&&v!=='normal')used[k][v]=(used[k][v]??0)+1},cut=[],tiny=[],small=[],over=[];
 for(const e of seen){
  const s=getComputedStyle(e),b=e.getBoundingClientRect(),text=[...e.childNodes].some(n=>n.nodeType===3&&n.data.trim());
  if(text){add('font',s.fontSize);if(parseFloat(s.fontSize)<11)small.push(name(e)+' '+s.fontSize)}
  add('gap',s.columnGap);add('gap',s.rowGap);add('radius',s.borderTopLeftRadius);for(const side of ['Top','Right','Bottom','Left'])add('pad',s['padding'+side]);
  if(text&&s.overflowX!=='visible'&&!['auto','scroll'].includes(s.overflowX)&&e.scrollWidth>e.clientWidth+1)cut.push(name(e));
  if(e.matches('button,select,input:not([type=range]),summary,a,[role=button]')&&!e.matches('#grid *,#vel *,label input[type=checkbox]')){
   if(b.width<24||b.height<24)tiny.push(name(e)+` ${Math.round(b.width)}×${Math.round(b.height)}`);
   for(const n of e.parentElement.children)if(n!==e&&n.matches('button,select,input')&&e.compareDocumentPosition(n)&4&&n.checkVisibility()){const c=n.getBoundingClientRect(),w=Math.min(b.right,c.right)-Math.max(b.left,c.left),h=Math.min(b.bottom,c.bottom)-Math.max(b.top,c.top);if(w>1&&h>1&&!e.matches('#silkKeys *,#libKeys *'))over.push(name(e)+' over '+name(n))}
  }
 }
 const count=o=>Object.keys(o).length+': '+Object.entries(o).sort((a,b)=>parseFloat(a[0])-parseFloat(b[0])).map(([k,n])=>k.replace('px','')+'×'+n).join(' ');
 const doc=document.documentElement;
 return {sideways:[doc.scrollWidth-doc.clientWidth,root.scrollWidth-root.clientWidth],tall:[root.scrollHeight,root.clientHeight],cut,tiny,small,over,sizes:Object.fromEntries(Object.entries(used).map(([k,o])=>[k,count(o)]))}
}
const browser=await chromium.launch(),jobs=[];
for(const width of (widths||'1440,1100,768,390').split(',').map(Number))for(const id of only?only.split(','):Object.keys(surfaces))jobs.push([id,width]);
const report=[];
await Promise.all(Array.from({length:3},async()=>{
 for(let job;job=jobs.shift();){
  const [id,width]=job,[open,root]=surfaces[id],page=await browser.newPage({viewport:{width,height:heights[width]??900},reducedMotion:'reduce'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto('http://127.0.0.1:'+server.address().port);await open(page);await page.waitForTimeout(350);
   await page.screenshot({path:`${out}/${id}-${width}.png`,fullPage:root==='main'});
   report.push({id,width,errors,...await page.evaluate(measure,root)})
  }catch(e){report.push({id,width,errors:[...errors,e.message.split('\n')[0]]})}
  await page.close()
 }
}));
await browser.close();server.close();
const list=(label,a)=>a?.length?`\n   ${label} (${a.length}): ${a.slice(0,12).join(' · ')}`:'';
for(const r of report.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:b.width-a.width))console.log(`${r.id} ${r.width}  sideways ${r.sideways}  height ${r.tall}`+list('errors',r.errors)+list('cut off',r.cut)+list('under 24 px',r.tiny)+list('text under 11 px',r.small)+list('overlap',r.over)+(r.sizes?`\n   font ${r.sizes.font}\n   gap ${r.sizes.gap}\n   pad ${r.sizes.pad}\n   radius ${r.sizes.radius}`:''));
