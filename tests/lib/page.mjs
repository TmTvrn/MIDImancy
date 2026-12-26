// The shipping page script in its own realm, over a DOM that accepts every call
// and draws nothing. Elements are plain objects, so a test can set and read them.
import vm from 'node:vm';
import {read,split} from './engine.mjs';
export function openPage(globals={},prepare=()=>{}){
 const [,ui]=split('MIDImancy.html');
 const el=()=>({
  value:'',selectedIndex:0,selectedOptions:[{text:'Prism'}],clientWidth:700,clientHeight:320,style:{setProperty(){}},
  classList:{toggle(){}},children:[],append(child){this.children.push(child)},
  addEventListener(){},setAttribute(name,value){this[name]=value},querySelector:el,
  querySelectorAll:()=>[],getContext:()=>new Proxy({},{get:()=>()=>{}}),
  showModal(){this.open=true},close(){this.open=false}
 });
 const ids=Object.fromEntries([...read('MIDImancy.html').matchAll(/id="([^"]+)"/g)].map(m=>[m[1],el()]));
 const ctx=vm.createContext({structuredClone,TextDecoder,devicePixelRatio:1,addEventListener(){},clearTimeout(){},
  document:{querySelector:()=>null,getElementById:id=>ids[id],createElement:el,querySelectorAll:()=>[]},...globals});
 ctx.window=ctx;prepare(ids);
 const run=code=>vm.runInContext(code,ctx);run(ui);
 return {ids,ctx,run,studio:ctx.midimancy}
}
