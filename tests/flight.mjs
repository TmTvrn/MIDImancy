import {make,render,save,send} from './lib/engine.mjs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const hash=x=>createHash('sha256').update(Buffer.from(x.buffer)).digest('hex');
const {instantiate,ui,rate}=make();
const opts=new Function(ui.slice(ui.indexOf('function museumScore'),ui.indexOf('// Gallery player'))+';return v=>museumOptions(museumScore(),v)')();
const start=opts(false),rich=opts(true);
const seconds=process.argv.includes('--full')?120:5;
const run=(name,p)=>{
 const result=render(p,seconds*rate);
 assert(result.data.every(Number.isFinite)&&result.peak<.92);
 console.log(name,result.peak.toFixed(3),result.rms.toFixed(4),result.ms,'ms',result.high,'voices',p.silk?.steals,'steals');
 if(seconds===120)save('flight-'+name,result.data);
 return hash(result.data)
};
const base=run('classic',instantiate(start));
const full=run('silk',instantiate(rich));assert.notEqual(base,full);
const alt=instantiate(start);
send(alt,{silk:{enabled:true}});send(alt,{seek:104});
render(alt,6*rate);
assert(alt.silk.voices.some(v=>v.patch?.id==='vesper'));
send(alt,{silk:{enabled:false}});send(alt,{seek:120});
render(alt,2*rate);
assert.equal(alt.silk.serial,0);
console.log('Flight A/B, chapter reset and twilight choir passed')
