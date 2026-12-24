"""CyberQuest M11 score pack — four more original music states for the state machine in apps/game/src/app/audio.ts.
Offline deterministic synthesis only (numpy): no samples, recordings or borrowed melodies. Same loop contract as
the M2 «Midnight Protocol» pack (source-blender/work/step-07-08-release/compose-night.py): 120 BPM, 16 bars,
32 s, tails wrapped into the loop start, so states crossfade on a shared epoch.

  investigation  calm minor pulse under dialogue, soft bells, brushed hats
  boss           driving 16th bass, detuned saw stabs, sidechain pump, tom fills
  victory        bright major lift, arpeggio and a short heroic motif
  credits        warm slow major ballad, piano-like plucks, wide pad

Usage: python tools/music/compose.py [ffmpeg.exe]  → public/audio/cq-<mood>.ogg (+ cq-m11-credits.json)
"""
from pathlib import Path
import sys, json, hashlib, wave, subprocess, tempfile
import numpy as np

SR = 32000; BPM = 120; BEAT = 60 / BPM; BARS = 16; LENGTH = BARS * 4 * BEAT; N = round(LENGTH * SR)
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public' / 'audio'
FFMPEG = sys.argv[1] if len(sys.argv) > 1 else r'C:\Users\USER\AppData\Local\CapCut\Apps\7.7.0.3143\ffmpeg.exe'
PI = np.pi

def hz(n): return 440 * 2 ** ((n - 69) / 12)
def env(t, d, a=.015, r=.18):
    return np.sin(np.minimum(1, t / a) * PI / 2) ** 2 * np.sin(np.minimum(1, np.maximum(0, d - t) / r) * PI / 2) ** 2
def lowpass(x, cut):
    """one-pole low-pass (cut in Hz), vectorised via cumulative filtering in blocks"""
    a = np.exp(-2 * PI * cut / SR); y = np.empty_like(x); s = 0.0
    for i in range(len(x)): s = (1 - a) * x[i] + a * s; y[i] = s
    return y

def tone(note, d, kind='pluck'):
    t = np.arange(round(d * SR)) / SR; f = hz(note)
    if kind == 'pad':
        s = sum(g * np.sin(2 * PI * f * (1 + det) * t + ph) for det, g, ph in [(-.0021, .42, .1), (.0019, .42, .6), (0, .26, 1.1), (.0042, .12, 2.0)])
        s += .12 * np.sin(2 * PI * 2 * f * t) + .03 * np.sin(2 * PI * 3 * f * t)
        s *= env(t, d, .35, .7) * (1 + .06 * np.sin(2 * PI * .5 * t))
    elif kind == 'bass':
        s = np.sin(2 * PI * f * t) + .25 * np.sin(2 * PI * 2 * f * t) + .06 * np.sin(2 * PI * 3 * f * t)
        s *= env(t, d, .006, .06) * (.7 + .3 * np.exp(-t * 6))
    elif kind == 'sub':  # boss bass: sine + soft-clipped saw, short
        saw = sum(np.sin(2 * PI * f * k * t) / k for k in range(1, 9))
        s = np.tanh(1.6 * (np.sin(2 * PI * f * t) + .35 * saw)) * env(t, d, .004, .04) * (.6 + .4 * np.exp(-t * 9))
    elif kind == 'saw':  # detuned stab
        s = sum(sum(np.sin(2 * PI * f * (1 + det) * k * t) / k for k in range(1, 12)) for det in (-.006, 0, .007)) / 3
        s = lowpass(s.astype(np.float32), 2400) * env(t, d, .004, .09) * np.exp(-t * 3.5)
    elif kind == 'bell':
        s = np.sin(2 * PI * f * t) + .23 * np.sin(2 * PI * 2 * f * t + .1) + .1 * np.sin(2 * PI * 2.76 * f * t) * np.exp(-t * 6)
        s *= env(t, d, .006, .3) * np.exp(-t * 2.8)
    elif kind == 'piano':  # struck string: inharmonic partials, faster decay up top
        s = sum(np.sin(2 * PI * f * k * np.sqrt(1 + .0004 * k * k) * t) * np.exp(-t * (1.6 + k * .9)) / k ** 1.1 for k in range(1, 8))
        s *= env(t, d, .004, .35)
    elif kind == 'brass':  # soft synth horn for the victory motif
        s = sum(np.sin(2 * PI * f * k * t) * (1 / k) * (1 - np.exp(-t * (18 / k))) for k in range(1, 7))
        s *= env(t, d, .05, .2) * (1 + .03 * np.sin(2 * PI * 5.2 * t))
    else:  # pluck
        s = np.sin(2 * PI * f * t) + .22 * np.sin(2 * PI * 2 * f * t) + .05 * np.sin(2 * PI * 4 * f * t)
        s *= env(t, d, .01, .15) * np.exp(-t * 4.5)
    return np.asarray(s, np.float32)

def drum(kind, rng):
    d = {'kick': .36, 'snare': .22, 'hat': .05, 'open': .2, 'rim': .1, 'tom': .32, 'clap': .2, 'brush': .14}[kind]
    t = np.arange(round(SR * d)) / SR
    if kind == 'kick':
        v = np.sin(2 * PI * (45 * t + 90 * .025 * (1 - np.exp(-t / .025)))) * np.exp(-t * 12) + rng.normal(0, .03, len(t)) * np.exp(-t * 140)
    elif kind == 'snare':
        n = rng.normal(0, .7, len(t)); n = n - np.roll(n, 1)
        v = .5 * n * np.exp(-t * 24) + .25 * np.sin(2 * PI * 180 * t) * np.exp(-t * 32)
    elif kind == 'clap':
        n = rng.normal(0, .6, len(t)); n = n - np.roll(n, 1); burst = sum(np.exp(-np.maximum(0, t - o) * 90) * (t >= o) for o in (0, .011, .023))
        v = n * (burst * .5 + np.exp(-t * 18) * .4)
    elif kind == 'tom':
        v = np.sin(2 * PI * (95 * t + 60 * .05 * (1 - np.exp(-t / .05)))) * np.exp(-t * 9)
    elif kind == 'rim':
        v = (np.sin(2 * PI * 820 * t) + .35 * np.sin(2 * PI * 1230 * t)) * np.exp(-t * 65)
    elif kind == 'brush':
        n = rng.normal(0, .4, len(t)); v = (n - np.roll(n, 2)) * np.sin(np.minimum(1, t / .03) * PI / 2) * np.exp(-t * 22)
    else:
        n = rng.normal(0, .5, len(t)); n = n - np.roll(n, 1)
        v = n * np.exp(-t * (25 if kind == 'open' else 100))
    return (v * env(t, d, .002, .012)).astype(np.float32)

def compose(kind):
    rng = np.random.default_rng({'investigation': 9101, 'boss': 9102, 'victory': 9103, 'credits': 9104}[kind])
    mix = np.zeros((N, 2), np.float32); duck = np.ones(N, np.float32)
    def add(beat, sig, amp, pan=0., space=False, pump=True):
        start = round(beat * BEAT * SR)
        taps = [(0, 1, pan)] + ([(BEAT * .75, .26, -pan), (BEAT * 1.5, .11, pan)] if space else [])
        for delay, g, p in taps:
            w = np.sqrt([(1 - p) / 2, (1 + p) / 2]); idx = (start + round(delay * SR) + np.arange(len(sig))) % N
            for c in range(2): np.add.at(mix[:, c], idx, sig * (amp * g * w[c]) * (duck[idx] if pump else 1))
    def pumpAt(beat, depth=.55, rel=.22):  # sidechain: the kick ducks the sustained parts
        start = round(beat * BEAT * SR); t = np.arange(round(rel * SR)) / SR
        idx = (start + np.arange(len(t))) % N; duck[idx] = np.minimum(duck[idx], 1 - depth * (1 - t / rel) ** 2)

    if kind == 'investigation':  # D minor colour: Dm9 – Bbmaj7 – Gm9 – A7sus
        prog = [(38, [0, 3, 7, 14]), (34, [0, 4, 7, 11]), (43, [0, 3, 7, 14]), (45, [0, 5, 7, 10])]
        motif = [14, None, 12, 10, None, 7, 10, None]
        for bar in range(BARS):
            root, ch = prog[(bar // 2) % 4]; b = bar * 4
            for i, iv in enumerate(ch): add(b, tone(root + 12 + iv, BEAT * 4.6, 'pad'), .044, [-.6, -.2, .2, .6][i], True)
            for i in range(8):
                add(b + i * .5, tone(root - 12 + [0, 0, 7, 0, 12, 0, 7, 3 if ch[1] == 3 else 4][i], BEAT * .55, 'bass'), .085)
                add(b + i * .5, drum('brush' if i % 2 else 'hat', rng), .011 if i % 2 else .008, (-1 if i % 2 else 1) * .45)
            add(b, drum('kick', rng), .14); add(b + 2.75, drum('kick', rng), .08); add(b + 2, drum('rim', rng), .016, -.25)
            if bar % 2 == 1 or bar >= 8:
                for i in range(4):
                    n = motif[(i + bar * 2) % 8]
                    if n is not None: add(b + .5 + i * .75, tone(root + 24 + n if root < 40 else root + 12 + n, BEAT * 1.6, 'bell'), .036, np.sin(bar * 1.7 + i) * .55, True)
        target = -20.5
    elif kind == 'boss':  # F minor, aggressive: Fm – Db – Eb – C (power)
        prog = [(41, [0, 7, 12]), (37, [0, 7, 12]), (39, [0, 7, 12]), (36, [0, 7, 12])]
        for bar in range(BARS):
            root, ch = prog[bar % 4]; b = bar * 4; hot = bar >= 8
            for i in range(4): pumpAt(b + i, .6)
            for i, iv in enumerate(ch): add(b, tone(root + 12 + iv, BEAT * 4.4, 'pad'), .03, [-.5, 0, .5][i], True)
            for i in range(16):
                add(b + i * .25, tone(root - 12 + (12 if i % 4 == 2 else 0), BEAT * .22, 'sub'), .12 if i % 4 == 0 else .085)
                add(b + i * .25, drum('hat', rng), .02 if i % 4 == 2 else .011, (-1 if i % 2 else 1) * .5)
            for i in range(4): add(b + i, drum('kick', rng), .3, pump=False)
            for i in [1, 3]: add(b + i, drum('snare', rng), .1, .1); add(b + i, drum('clap', rng), .05, -.1)
            # stabs: an original rising call on the off-beats
            for j, (pos, iv) in enumerate([(.5, 0), (1.5, 3), (2.25, 7), (3.5, 10 if bar % 2 else 8)]):
                for v in (0, 7): add(b + pos, tone(root + 12 + iv + v, BEAT * .4, 'saw'), .05 if hot else .038, (-1 if j % 2 else 1) * .35, True)
            if bar % 4 == 3:
                for i, tn in enumerate([3, 3.25, 3.5, 3.75]): add(b + tn, drum('tom', rng), .12, -.4 + i * .27, pump=False)
            if hot:
                for i in range(8): add(b + i * .5 + .25, tone(root + 36 + ch[i % 3], BEAT * .2, 'pluck'), .022, (-1 if i % 2 else 1) * .6, True)
        target = -16.8
    elif kind == 'victory':  # C major lift: C – G/B – Am – F – C – G – F – G
        prog = [(48, [0, 4, 7, 14]), (47, [0, 3, 8, 15]), (45, [0, 3, 7, 14]), (41, [0, 4, 7, 11]), (48, [0, 4, 7, 12]), (43, [0, 4, 7, 14]), (41, [0, 4, 7, 14]), (43, [0, 5, 7, 10])]
        melody = [[(0, 12, 1), (1, 14, .5), (1.5, 16, 1.5), (3, 19, 1)], [(0, 19, 1.5), (1.5, 17, .5), (2, 16, 2)],
                  [(0, 12, 1), (1, 16, 1), (2, 21, 2)], [(0, 21, 1), (1, 19, 1), (2, 17, 1), (3, 16, 1)]]
        for bar in range(BARS):
            root, ch = prog[bar % 8]; b = bar * 4
            for i in range(4): pumpAt(b + i, .3)
            for i, iv in enumerate(ch): add(b, tone(root + iv, BEAT * 4.4, 'pad'), .042, [-.6, -.2, .2, .6][i], True)
            for i in range(8): add(b + i * .5, tone(root - 12 + (0 if i % 4 != 3 else 7), BEAT * .45, 'bass'), .11)
            for i in range(16): add(b + i * .25, tone(root + 24 + ch[i % 4], BEAT * .3, 'pluck'), .026, (-1 if i % 2 else 1) * .55, True)
            for i in [0, 2]: add(b + i, drum('kick', rng), .22, pump=False)
            for i in [1, 3]: add(b + i, drum('clap', rng), .06, .15)
            for i in range(8): add(b + i * .5, drum('open' if i % 2 else 'hat', rng), .014, (-1 if i % 2 else 1) * .4)
            if bar >= 4:  # the heroic motif enters after the lift
                for pos, n, d in melody[(bar - 4) % 4]: add(b + pos, tone(60 + n - 12 + 12, BEAT * d * 1.05, 'brass'), .05, .1, True)
        target = -18
    else:  # credits: F major ballad, half-time: F – C/E – Dm7 – Bb – F/A – Gm7 – Bbmaj7 – C
        prog = [(41, [0, 4, 7, 16]), (40, [0, 3, 8, 15]), (38, [0, 3, 7, 10]), (46, [0, 4, 7, 14]), (45, [0, 3, 8, 12]), (43, [0, 3, 7, 10]), (46, [0, 4, 7, 11]), (48, [0, 4, 7, 14])]
        tune = [[(0, 9), (1.5, 7), (2, 5)], [(0, 4), (2, 7)], [(0, 5), (1, 9), (2, 12), (3, 10)], [(0, 9), (2, 5)],
                [(0, 4), (1.5, 5), (2, 7)], [(0, 10), (2, 9)], [(0, 7), (1, 9), (2, 11)], [(0, 12), (2, 7)]]
        for bar in range(BARS):
            root, ch = prog[bar % 8]; b = bar * 4
            for i, iv in enumerate(ch): add(b, tone(root + 12 + iv, BEAT * 4.8, 'pad'), .05, [-.7, -.25, .25, .7][i], True)
            add(b, tone(root - 12, BEAT * 3.6, 'bass'), .1); add(b + 3, tone(root - 5, BEAT * .9, 'bass'), .06)
            for i in range(8): add(b + i * .5, tone(root + 24 + ch[[0, 2, 1, 3, 2, 1, 3, 2][i]], BEAT * 1.4, 'piano'), .032, np.sin(i * .9) * .5, True)
            add(b, drum('kick', rng), .12); add(b + 2, drum('snare', rng), .035, .1)
            for i in range(4): add(b + i + .5, drum('brush', rng), .01, (-1 if i % 2 else 1) * .4)
            if bar >= 8:
                for pos, n in tune[bar % 8]: add(b + pos, tone(65 + n, BEAT * 1.9, 'piano'), .07, 0, True)
        target = -21

    dry = mix.copy(); mix[:, 0] += .11 * np.roll(dry[:, 1], round(.093 * SR)); mix[:, 1] += .11 * np.roll(dry[:, 0], round(.137 * SR))
    mix = np.tanh(mix * 1.05); mix -= mix.mean(axis=0)
    rms = np.sqrt(np.mean(mix ** 2)); mix *= min(10 ** (target / 20) / max(rms, 1e-8), .78 / max(np.abs(mix).max(), 1e-8))
    k = round(SR * .003); e = np.sin(np.linspace(0, PI / 2, k)) ** 2; mix[:k] *= e[:, None]; mix[-k:] *= e[::-1, None]
    pcm = np.round(mix * 32767).astype('<i2')
    tmp = Path(tempfile.gettempdir()) / f'cq-{kind}.wav'
    with wave.open(str(tmp), 'wb') as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes(pcm.tobytes())
    out = OUT / f'cq-{kind}.ogg'
    subprocess.run([FFMPEG, '-y', '-loglevel', 'error', '-i', str(tmp), '-ar', '48000', '-c:a', 'opus', '-strict', '-2', '-b:a', '112k', str(out)], check=True)
    tmp.unlink()
    q = pcm.astype(np.float64) / 32768
    res = {'file': out.name, 'mood': kind, 'bpm': BPM, 'bars': BARS, 'seconds': LENGTH, 'peakDbFS': round(20 * np.log10(np.abs(q).max()), 2),
           'rmsDbFS': round(20 * np.log10(np.sqrt(np.mean(q ** 2))), 2), 'bytes': out.stat().st_size, 'sha256': hashlib.sha256(out.read_bytes()).hexdigest()}
    assert res['peakDbFS'] <= -.8 and np.isfinite(q).all()
    print(res['file'], res['rmsDbFS'], 'dBFS', res['bytes'] // 1024, 'KB')
    return res

if __name__ == '__main__':
    moods = sys.argv[2:] or ['investigation', 'boss', 'victory', 'credits']
    meta = {'title': 'CyberQuest M11 states', 'author': 'Original CyberQuest deterministic synthesis / 2026-11-18', 'license': 'Original project composition and synthesis. No third-party samples, recordings or commercial song melodies.',
            'source': 'tools/music/compose.py', 'loopContract': '16 bars, 120 BPM, 32 s, tails wrapped (same epoch as Midnight Protocol); Opus 112 kbps in Ogg, 48 kHz stereo.',
            'listening': 'Objective signal checks passed; subjective listening is not certified by this generator.', 'tracks': [compose(m) for m in moods]}
    (OUT / 'cq-m11-credits.json').write_text(json.dumps(meta, indent=2), encoding='utf-8')
