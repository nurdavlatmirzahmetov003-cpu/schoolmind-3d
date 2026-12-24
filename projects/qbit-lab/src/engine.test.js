import test from 'node:test';
import assert from 'node:assert/strict';
import {gradeAssembly,gradeNetwork,requiredEdges,edgeKey,bubbleFrames,parseNumbers,gateOutput,thermalModel,gradeExperiment} from './engine.js';

test('assembly: missing, swapped and correct components receive appropriate scores',()=>{
 assert.equal(gradeAssembly({}).score,0);
 const correct=Object.fromEntries(['cpu','ram','gpu','ssd','psu','cooler'].map(id=>[id,id]));
 assert.equal(gradeAssembly(correct).score,100);
 assert.equal(gradeAssembly({...correct,cpu:'ram',ram:'cpu'}).score,67);
 assert.deepEqual(gradeAssembly({...correct,cpu:'ram',ram:'cpu'}).wrong,['cpu','ram']);
});
test('network: orientation, duplicate and excess connections cannot inflate marks',()=>{
 assert.equal(edgeKey('switch','pc1'),'pc1|switch');
 assert.equal(gradeNetwork(requiredEdges).score,100);
 assert.equal(gradeNetwork([...requiredEdges,...requiredEdges]).score,100);
 assert.equal(gradeNetwork(requiredEdges.slice(1)).score,80);
 assert.equal(gradeNetwork([...requiredEdges,edgeKey('pc1','pc2')]).score,80);
 assert.equal(gradeNetwork([]).score,0);
});
test('bubble visualisation sorts inputs and preserves duplicates in all frames',()=>{
 for(const values of [[9,3,1,6],[4,4,1,4],[1,2,3],[99,80,30,2,1]]){
  const p=bubbleFrames(values),expected=[...values].sort((a,b)=>a-b);
  assert.deepEqual(p.sorted,expected);
  assert.deepEqual(p.frames.at(-1).array,expected);
  for(const f of p.frames)assert.deepEqual([...f.array].sort((a,b)=>a-b),expected);
 }
 assert.equal(bubbleFrames([3,2,1]).swaps,3);
});
test('array input validates range, count and syntax',()=>{
 assert.deepEqual(parseNumbers(' 7, 2, 2, 90 '),[7,2,2,90]);
 for(const v of ['1,2','1,,2,3','0,2,3','1.5,2,3','1,2,100','a,2,3','1,2,3,4,5,6,7,8,9,10,11'])assert.equal(parseNumbers(v),null);
});
test('all logical gates match their full truth tables',()=>{
 for(const [gate,expected] of Object.entries({AND:[0,0,0,1],OR:[0,1,1,1],XOR:[0,1,1,0],NAND:[1,1,1,0]}))assert.deepEqual([[0,0],[0,1],[1,0],[1,1]].map(([a,b])=>gateOutput(gate,a,b)),expected);
});
test('thermal mission requires full load, safe temperature, and power reserve simultaneously',()=>{
 assert.equal(gradeExperiment({load:100,fan:70,psu:450}).score,100);
 assert.notEqual(gradeExperiment({load:60,fan:100,psu:650}).score,100);
 assert.notEqual(gradeExperiment({load:100,fan:20,psu:650}).score,100);
 assert.notEqual(gradeExperiment({load:100,fan:100,psu:350}).score,100);
 assert.equal(thermalModel({load:100,fan:70,psu:450}).power,320);
 assert.equal(thermalModel({load:100,fan:70,psu:250}).overloaded,true);
});
