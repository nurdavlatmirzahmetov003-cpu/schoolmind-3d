import test from 'node:test';
import assert from 'node:assert/strict';
let creates=0,resumes=0,starts=0,stops=0;
const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},setTargetAtTime(){},cancelScheduledValues(){}});
class AudioStub{
 constructor(){creates++;this.currentTime=0;this.state='suspended';this.destination={};}
 async resume(){resumes++;this.state='running';}
 createGain(){return {gain:param(),connect(){return this;},disconnect(){}};}
 createBiquadFilter(){return {frequency:param(),connect(){return this;},disconnect(){}};}
 createOscillator(){return {frequency:param(),detune:param(),connect(){return this;},start(){starts++;},stop(){stops++;},disconnect(){}};}
 async close(){}
}
globalThis.window={AudioContext:AudioStub,addEventListener(){}};
globalThis.document={addEventListener(){},dispatchEvent(){}};
globalThis.CustomEvent=class{constructor(type,options){this.type=type;this.detail=options.detail;}};
const {ambientMusic}=await import('../app/static/js/ambient-music.js');
test('enabling saved music never creates or starts audio without play',()=>{
 ambientMusic.configure(true,35);assert.equal(creates,0);assert.equal(starts,0);assert.equal(ambientMusic.state().playing,false);
});
test('explicit play starts four quiet voices, volume updates, disabling stops them',async()=>{
 assert.equal(await ambientMusic.play(),true);assert.equal(creates,1);assert.equal(resumes,1);assert.equal(starts,4);assert.equal(ambientMusic.state().playing,true);
 ambientMusic.configure(true,65);assert.equal(ambientMusic.state().volume,65);ambientMusic.configure(false,65);assert.equal(stops,4);assert.equal(ambientMusic.state().playing,false);
 assert.equal(await ambientMusic.play(),false);assert.equal(starts,4);
});
test('unsupported audio is reported instead of claiming playback',async()=>{
 delete window.AudioContext;ambientMusic.configure(true,25);assert.equal(ambientMusic.state().supported,false);assert.equal(await ambientMusic.play(),false);assert.equal(ambientMusic.state().playing,false);
});
