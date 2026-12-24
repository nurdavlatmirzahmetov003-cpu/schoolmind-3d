import test from 'node:test';
import assert from 'node:assert/strict';
import {formatRemaining,kazakhVoices} from '../app/static/js/preference-utils.js';
test('remaining time never adds a minute at a minute boundary',()=>{
  for(const [seconds,expected] of [[600,'10:00'],[599.2,'10:00'],[599,'09:59'],[59.1,'01:00'],[59,'00:59'],[0,'00:00'],[-1,'00:00'],[null,'Шектеусіз']])assert.equal(formatRemaining(seconds),expected);
});
test('only available Kazakh-language voices are offered',()=>{
  const voices=[{lang:'en-US'},{lang:'kk-KZ'},{lang:'KK_kz'},{lang:'ru-RU'},{lang:'kk'}];
  assert.deepEqual(kazakhVoices(voices),[voices[1],voices[2],voices[4]]);
  assert.deepEqual(kazakhVoices([]),[]);
});
