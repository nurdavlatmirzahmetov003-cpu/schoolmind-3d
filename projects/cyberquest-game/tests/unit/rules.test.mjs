// Unit tests (fix H1): server rules, economy targets, content consistency. Run: npm run test:unit
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { tierForAge, pointsOf, weekOf, badNick } from '../../apps/server/src/rules.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..');
const json = p => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

test('age → tier: 5–10 junior, 11–14 detective, 15+ cyber operation (combat only there)', () => {
  assert.deepEqual([5, 10, 11, 14, 15, 40].map(a => tierForAge(a).tier), [1, 1, 2, 2, 3, 3]);
});

test('leaderboard points are computed from the profile and capped (a hacked profile cannot explode the board)', () => {
  assert.equal(pointsOf({}), 0);
  const p = { chapters: { 1: { stars: { 1: 3, 2: 2 } } }, evidence: ['a', 'b'], codexRead: ['x'], achievements: ['q'], level: 3 };
  assert.equal(pointsOf(p), 5 * 100 + 2 * 150 + 40 + 25 + 2 * 20);
  const big = { chapters: { 1: { stars: Object.fromEntries(Array.from({ length: 200 }, (_, i) => [i, 99])) } }, evidence: Array(500).fill('e'), level: 1e9 };
  assert.equal(pointsOf(big), 90 * 100 + 10 * 150 + 998 * 20);
});

test('weekly race key is the Monday of the week', () => {
  const wed = new Date(2026, 10, 18, 15).getTime(), mon = new Date(2026, 10, 16, 9).getTime(), sun = new Date(2026, 10, 22, 23).getTime();
  assert.equal(weekOf(wed), weekOf(mon)); assert.equal(weekOf(sun), weekOf(mon));
  assert.notEqual(weekOf(new Date(2026, 10, 23, 1).getTime()), weekOf(mon));
});

test('nickname filter: rude or impersonating names are refused, ordinary ones pass', () => {
  for (const n of ['Айдос_07', 'Кибер_Мира', 'Хлебный', 'Себастьян', 'Детектив', 'Polina', 'KAI']) assert.equal(badNick(n), false, n);
  for (const n of ['F_u_c_k', 'Х у й', 'admin2040', 'Сука', 'Қотақ', 'b1tch']) assert.equal(badNick(n), true, n);
});

test('economy: a normal playthrough reaches the target purchases (tools/sim/economy-sim.mjs)', () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools/sim/economy-sim.mjs')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /PASS/);
});

test('every chapter has lessons, practice and objectives for all three tiers', () => {
  for (let n = 1; n <= 10; n++) {
    const d = json(`content/chapters/ch${n}.json`);
    for (const t of ['1', '2', '3']) {
      assert.ok(Array.isArray(d.lesson?.[t]) && d.lesson[t].length > 0, `ch${n} lesson tier ${t}`);
      assert.ok(Array.isArray(d.practice?.[t]) && d.practice[t].length > 0, `ch${n} practice tier ${t}`);
    }
    assert.ok(d.title && d.codex && d.evidence && d.objectives && Object.keys(d.objectives).length > 3, `ch${n} meta`);
  }
});

test('default profile has every setting the game reads (save migration fills missing ones from it)', () => {
  const s = json('content/profile-default.json').settings;
  for (const k of ['quality', 'musicVolume', 'sfxVolume', 'voiceVolume', 'language', 'subtitles', 'largeText', 'highContrast', 'reducedMotion', 'sensitivity', 'invertY', 'defaultView', 'dayNight', 'playReminder', 'showFps', 'aimAssist'])
    assert.ok(k in s, k);
});

test('localization: every Kazakh source string has a Russian and an English translation', () => {
  const src = json('content/i18n/source.json'), ru = json('content/i18n/ru.json'), en = json('content/i18n/en.json');
  const id = s => { let h = 0x811c9dc5; for (const b of new TextEncoder().encode(s.replace(/\s+/g, ' ').trim())) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };
  const miss = src.filter(s => !ru[id(s)] || !en[id(s)]);
  assert.equal(miss.length, 0, miss.slice(0, 5).join(' | '));
});

test('voice: every line of the script has a recording in the index', () => {
  const script = json('content/voice/script.json'), index = json('public/voice/index.json');
  const lines = Array.isArray(script) ? script : script.lines;
  const missing = lines.filter(l => !index.lines[l.id]);
  assert.equal(missing.length, 0, missing.slice(0, 3).map(l => l.text).join(' | '));
});

test('credits are in sync with docs/ASSET_LICENSES.md', () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools/credits/build-credits.mjs')], { encoding: 'utf8' });
  assert.equal(r.status, 0); assert.ok(json('content/credits.json').groups.some(g => /Sketchfab/.test(g.title)));
});
