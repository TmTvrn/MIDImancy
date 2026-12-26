// Holds the style sheets to the scales in DESIGN.md: spacing, type, corners and
// the widths at which the layout changes. Name files to list only theirs:
//   node tests/style.mjs panel.css
// Drawn objects such as screws, keys and dials keep their own measures. Mark such
// a rule with /*drawn*/ anywhere inside its braces.
import fs from 'node:fs';
const folder=new URL('../src/page/',import.meta.url),only=process.argv.slice(2);
const scales={
 space:[0,1,2,4,6,8,12,16,24,32,48],
 type:[11,12,13,15,18,22,26,32,40],
 corner:[0,1,2,4,6,8,12],
 width:[600,990,1280,1600],
 height:[800]
};
const kinds=[[/^(padding|margin)(-.+)?$|^(row-|column-)?gap$/,'space'],[/^font(-size)?$/,'type'],[/^border(-.+)?-radius$/,'corner']];
const wrong=[];let checked=0;
for(const file of fs.readdirSync(folder,{recursive:true}).filter(f=>/\.(css|html)$/.test(f)&&(!only.length||only.includes(f.split('/').at(-1))))){
 const source=fs.readFileSync(new URL(file,folder),'utf8'),text=file.endsWith('.css')?source:source.replace(/^[\s\S]*?(?=<style|$)|<\/style>[\s\S]*?(?=<style|$)/g,s=>s.replace(/[^\n]/g,' '));
 const report=(at,what)=>wrong.push(`${file}:${source.slice(0,at).split('\n').length}  ${what}`);
 for(const m of text.matchAll(/@(media|container)([^{]+)\{/g))for(const [,edge,side,n] of m[2].matchAll(/(min|max)-(width|height):([\d.]+)px/g)){
  // One pixel past a limit is the other side of the same change.
  checked++;if(!scales[side].includes(edge==='min'?n-1:+n))report(m.index,`@media ${edge}-${side}:${n}px`)
 }
 for(const m of text.matchAll(/([^{}]*)\{([^{}]*)\}/g)){
  if(m[2].includes('/*drawn*/'))continue;
  for(const part of m[2].replace(/\/\*[\s\S]*?\*\//g,'').split(/;(?![^(]*\))/)){
   const cut=part.indexOf(':'),name=part.slice(0,cut).trim(),kind=kinds.find(([p])=>p.test(name))?.[1];if(!kind)continue;
   // Only the size counts in the font shorthand, not the line height after it.
   const value=part.slice(cut+1).replace(/\b(calc|var)\((?:[^()]|\([^()]*\))*\)/g,'').replace(/\/[\d.]+(px)?/g,s=>kind==='type'?'':s);
   for(const [n] of value.matchAll(/-?[\d.]+(?=px)/g)){checked++;if(!scales[kind].includes(Math.abs(n)))report(m.index+m[1].length,`${m[1].trim().split('\n').at(-1).slice(0,60)} { ${name}: ${n}px }`)}
  }
 }
}
if(wrong.length){console.error(wrong.join('\n')+`\n${wrong.length} of ${checked} values are off the scales in DESIGN.md.`);process.exit(1)}
console.log(checked+' spacing, type, corner and screen values are on the scales.');
