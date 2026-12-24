import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { CLASS_PLAN_IDS } from '../src/lesson/classPlans.js'

const VIDEOS_DIR = path.resolve('public/videos')
let passed = 0
function test(name, fn) {
  fn()
  passed++
  console.log(`  ✓ ${name}`)
}

console.log('Stage 05 Six Kazakh Video Lessons verification tests:')

const manifestPath = path.join(VIDEOS_DIR, 'manifest.json')
assert.ok(fs.existsSync(manifestPath), 'public/videos/manifest.json must exist')
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))

test('Manifest has all 6 lesson IDs with locale kk-KZ', () => {
  assert.equal(manifest.locale, 'kk-KZ')
  assert.equal(CLASS_PLAN_IDS.length, 6)
  for (const id of CLASS_PLAN_IDS) {
    assert.ok(manifest.videos[id], `Missing manifest entry for ${id}`)
  }
})

for (const id of CLASS_PLAN_IDS) {
  test(`${id}: MP4, JPG poster, WebVTT captions, 0:00/0:30/1:25/2:25 chapters, and provenance exist`, () => {
    const entry = manifest.videos[id]
    const mp4 = path.join(VIDEOS_DIR, `${id}.mp4`)
    const jpg = path.join(VIDEOS_DIR, `${id}.jpg`)
    const vtt = path.join(VIDEOS_DIR, `${id}.kk.vtt`)

    assert.ok(fs.existsSync(mp4), `Missing ${mp4}`)
    assert.ok(fs.existsSync(jpg), `Missing ${jpg}`)
    assert.ok(fs.existsSync(vtt), `Missing ${vtt}`)

    // Real non-trivial MP4 & poster sizes
    const mp4Stat = fs.statSync(mp4)
    const jpgStat = fs.statSync(jpg)
    assert.ok(mp4Stat.size > 500_000, `${id}.mp4 too small: ${mp4Stat.size}`)
    assert.ok(jpgStat.size > 15_000, `${id}.jpg too small: ${jpgStat.size}`)

    // Check MP4 ftyp header
    const head = fs.readFileSync(mp4).subarray(4, 8).toString('ascii')
    assert.equal(head, 'ftyp', `${id}.mp4 missing MP4 ftyp atom`)

    // Check duration = 180s and 16:9 1280x720
    assert.equal(entry.durationSec, 180)
    assert.equal(entry.resolution, '1280x720')
    assert.equal(entry.aspectRatio, '16:9')

    // Exact required chapter markers: 0:00, 0:30, 1:25, 2:25
    const labels = entry.chapters.map(c => c.timeLabel)
    assert.deepEqual(labels, ['0:00', '0:30', '1:25', '2:25'])

    // Valid WebVTT with Kazakh letters and >= 12 timed cues
    const vttTxt = fs.readFileSync(vtt, 'utf8')
    assert.ok(vttTxt.startsWith('WEBVTT'), `${id}.kk.vtt must start with WEBVTT`)
    const cueArrows = (vttTxt.match(/-->/g) || []).length
    assert.ok(cueArrows >= 12, `${id}.kk.vtt expected >=12 cues, got ${cueArrows}`)
    assert.match(vttTxt, /[әғқңөұүһіӘҒҚҢӨҰҮҺІ]/, `${id}.kk.vtt must contain Kazakh Cyrillic characters`)

    // Full transcript and provenance
    assert.ok(entry.transcript.length >= 12, `${id} transcript expected >=12 beats`)
    assert.equal(entry.provenance.containsStudentData, false)
    assert.match(entry.provenance.voiceSource, /gemini-3\.8-flash-tts/i)
  })
}

console.log(`ALL ${passed} Stage 05 video tests passed!`)
