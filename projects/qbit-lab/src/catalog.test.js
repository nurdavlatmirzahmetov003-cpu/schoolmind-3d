import test from 'node:test';
import assert from 'node:assert/strict';
import {parseBudget,recommend,validateBuild,totalPrice,initialBuild,categories,catalog} from './catalog.js';
test('budget accepts Kazakh/Russian units and grouped prices',()=>{
 for(const [text,n] of [['900 мың',900000],['1,5 млн теңге',1500000],['1 500 000 ₸',1500000],['750000',750000],['CS2 үшін 2 млн',2000000],['300 Гц монитор, бюджет 1.5 млн',1500000]])assert.equal(parseBudget(text),n,text);
 assert.equal(parseBudget('сәлем'),null);assert.equal(parseBudget('-500000'),null);
});
test('recommendations stay within budget and include every compatible part',()=>{
 for(const purpose of ['balanced','esports','creator'])for(const budget of [775000,900000,1500000,2000000,3000000,5000000]){const r=recommend(budget,purpose);assert.ok(r.build);assert.equal(Object.keys(r.build).length,categories.length);assert.ok(totalPrice(r.build)<=budget);assert.deepEqual(validateBuild(r.build),[]);for(const [k,id] of Object.entries(r.build))assert.ok(catalog[k].some(p=>p.id===id));}
});
test('insufficient budgets do not fabricate a complete affordable build',()=>{const r=recommend(100000);assert.equal(r.build,null);assert.ok(r.minimum>100000);});
test('high power GPU blocks an undersized power supply',()=>{const build={...initialBuild(),gpu:'g5090',psu:'650'};assert.ok(validateBuild(build).length);assert.deepEqual(validateBuild({...build,psu:'1000'}),[]);});
