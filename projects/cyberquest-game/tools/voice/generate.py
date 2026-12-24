"""M11 voice generator: content/voice/script.json + cast.json -> public/voice/<id>.ogg + public/voice/index.json.

Run with the Python that has piper-tts 1.3 (the MAXVoiceCalculator build on this PC):
  D:/MAXVoiceCalculator/.voice-build/Scripts/python.exe tools/voice/generate.py [--force] [--only <id>...]
Steps per line: Kazakh text normalisation -> Piper (speaker / rate / noise from cast + mood) -> numpy effects
(ring modulation, chorus) -> ffmpeg (pitch, crusher / band-pass / echo, EBU R128 loudnorm -16 LUFS) -> lip frames
(30 fps mouth openness 0-9 + shape O/A/E) -> Opus/OGG mono 48 kHz. Unchanged lines (same params hash) are skipped.
"""
import hashlib, json, os, re, subprocess, sys, tempfile, wave
import numpy as np
from piper import PiperVoice
from piper.config import SynthesisConfig

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
FFMPEG = os.environ.get('CQ_FFMPEG') or next((p for p in [
    r'C:\Users\USER\AppData\Local\CapCut\Apps\7.7.0.3143\ffmpeg.exe', r'C:\Users\USER\AppData\Local\CapCut\Apps\7.5.0.3053\ffmpeg.exe', 'ffmpeg'] if p == 'ffmpeg' or os.path.exists(p)))
OUT = os.path.join(ROOT, 'public', 'voice')
EL = os.path.join(ROOT, 'assets-src', 'voice-human')
GEM = os.path.join(ROOT, 'assets-src', 'voice-gemini')  # v54: Gemini TTS takes with emotion (tools/voice/gemini.mjs) win over the rest  # S7: human characters' real voices (tools/voice/neural.py or elevenlabs.mjs)
FPS = 30

# ------------------------------------------------------------------------------------------- text normalisation
UNITS = ['нөл', 'бір', 'екі', 'үш', 'төрт', 'бес', 'алты', 'жеті', 'сегіз', 'тоғыз']
TENS = ['', 'он', 'жиырма', 'отыз', 'қырық', 'елу', 'алпыс', 'жетпіс', 'сексен', 'тоқсан']
ORD = {'бір': 'бірінші', 'екі': 'екінші', 'үш': 'үшінші', 'төрт': 'төртінші', 'бес': 'бесінші', 'алты': 'алтыншы', 'жеті': 'жетінші',
       'сегіз': 'сегізінші', 'тоғыз': 'тоғызыншы', 'он': 'оныншы', 'жиырма': 'жиырмасыншы', 'отыз': 'отызыншы', 'қырық': 'қырқыншы',
       'елу': 'елуінші', 'алпыс': 'алпысыншы', 'жетпіс': 'жетпісінші', 'сексен': 'сексенінші', 'тоқсан': 'тоқсаныншы', 'жүз': 'жүзінші', 'мың': 'мыңыншы', 'нөл': 'нөлінші'}

def words(n):
    n = int(n)
    if n < 10: return UNITS[n]
    if n < 100: return (TENS[n // 10] + (' ' + UNITS[n % 10] if n % 10 else ''))
    if n < 1000: return ((UNITS[n // 100] + ' ' if n // 100 > 1 else '') + 'жүз' + (' ' + words(n % 100) if n % 100 else ''))
    if n < 1_000_000: return ((words(n // 1000) + ' ' if n // 1000 > 1 else 'бір ') + 'мың' + (' ' + words(n % 1000) if n % 1000 else ''))
    return ' '.join(UNITS[int(d)] for d in str(n))

def ordinal(n):
    w = words(n).split(' '); w[-1] = ORD.get(w[-1], w[-1]); return ' '.join(w)

LATIN = [('«123456»', 'бір, екі, үш, төрт, бес, алты'), ('qwerty', 'кверти'), ('mailer-x7', 'мейлер икс жеті'), ('Kira Mall', 'Кира Молл'), ('KazPost', 'Казпост'),
         ('Robo Update Pro', 'Робо Апдейт Про'), ('Shift', 'Шифт'), ('Space', 'Спейс'), ('Park', 'парк'), ('QR', 'кью-ар '), ('CYBERQUEST', 'Сайберквест'), ('MASK', 'Маск'), ('PIXEL', 'Пиксель'), ('KAI', 'Кай'), ('AIKO', 'Айко'), ('REN', 'Рен'), ('YUNA', 'Юна'),
         ('BOLT', 'Болт'), ('FROST', 'Фрост'), ('SHADOW', 'Шэдоу'), ('SMS', 'эсэмэс'), ('Wi-Fi', 'уай-фай'), ('WiFi', 'уай-фай'),
         ('HTTPS', 'эйч-ти-ти-пи-эс'), ('2FA', 'екі сатылы растау'), ('PIN', 'пин'), ('VPN', 'ви-пи-эн'), ('URL', 'сілтеме'), ('OK', 'жарайды'),
         ('ISSAI', 'иссай'), ('GPS', 'жи-пи-эс'), ('PDF', 'пи-ди-эф'), ('PNG', 'пи-эн-жи'), ('XP', 'тәжірибе'), ('AI', 'жасанды интеллект'), ('Ctrl', 'контрол')]
TRANS = dict(zip('abcdefghijklmnopqrstuvwxyz', ['а', 'б', 'к', 'д', 'е', 'ф', 'г', 'х', 'и', 'ж', 'к', 'л', 'м', 'н', 'о', 'п', 'к', 'р', 'с', 'т', 'у', 'в', 'у', 'кс', 'и', 'з']))
LETTER = {'A': 'эй', 'B': 'би', 'C': 'си', 'D': 'ди', 'E': 'е', 'F': 'эф', 'G': 'жи', 'H': 'эйч', 'I': 'ай', 'J': 'жей', 'K': 'кей', 'L': 'эл', 'M': 'эм',
          'N': 'эн', 'O': 'о', 'P': 'пи', 'Q': 'кью', 'R': 'ар', 'S': 'эс', 'T': 'ти', 'U': 'ю', 'V': 'ви', 'W': 'дабл-ю', 'X': 'экс', 'Y': 'уай', 'Z': 'зед'}

def normalize(t):
    t = re.sub(r'[\U0001F300-\U0001FAFF\u2600-\u27BF\uFE0F]', '', t)               # emoji
    for a, b in LATIN: t = re.sub(r'(?<![A-Za-z])' + re.escape(a) + r'(?![A-Za-z])-?', b, t)  # «MASK-тың» → «Масктың»
    t = re.sub(r'(?<!\d)(\d{1,3}) (\d{3})(?!\d)', r'\1\2', t)                                   # 10 000 → 10000
    t = re.sub(r'(\d{1,2}):(\d{2})', lambda m: words(m.group(1)) + ' ' + (words(m.group(2)) if m.group(2) != '00' else 'нөл нөл'), t)   # 21:30
    t = re.sub(r'(\d+)\s*%', lambda m: words(m.group(1)) + ' пайыз', t)
    t = re.sub(r'(\d+)-(?=[а-яәғқңөұүһі])', lambda m: ordinal(m.group(1)) + ' ', t, flags=re.I)       # 10-бөлім
    t = re.sub(r'(\d+)\s*[–-]\s*(\d+)', lambda m: words(m.group(1)) + ' мен ' + words(m.group(2)), t)  # 1–7
    t = re.sub(r'\d+', lambda m: words(m.group(0)), t)
    t = re.sub(r'\b([A-Z])\b', lambda m: LETTER[m.group(1)], t)                                  # single key letters: E, V
    t = re.sub(r'[A-Z]{2,}', lambda m: '-'.join(LETTER[c] for c in m.group(0)), t)
    t = re.sub(r'[A-Za-z]+', lambda m: ''.join(TRANS.get(c.lower(), c) for c in m.group(0)), t)
    t = t.replace('«', '').replace('»', '').replace('—', ',').replace('–', ',').replace('·', ',').replace('/', ' ').replace('_', ' ')
    return re.sub(r'\s+', ' ', t).strip()

# ------------------------------------------------------------------------------------------- audio helpers
def ff(args):
    r = subprocess.run([FFMPEG, '-hide_banner', '-loglevel', 'error', '-y'] + args, capture_output=True, text=True)
    if r.returncode: raise RuntimeError(r.stderr)

def write_wav(path, x, sr):
    x = np.clip(x, -1, 1); a = (x * 32767).astype('<i2')
    with wave.open(path, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(a.tobytes())

def read_wav(path):
    with wave.open(path, 'rb') as w: sr = w.getframerate(); a = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(np.float32) / 32768
    return a, sr

def effects(x, sr, fx):
    t = np.arange(len(x)) / sr
    if fx == 'robot':   # light ring modulation + short chorus: a friendly machine voice
        ring = x * np.sin(2 * np.pi * 70 * t); d = int(0.011 * sr); ch = np.concatenate([np.zeros(d), x[:-d]])
        return 0.82 * x + 0.16 * ring + 0.25 * ch
    if fx == 'mask':    # MASK: deep ring-modulated vocoder layer + doubled voice
        ring = x * np.sin(2 * np.pi * 38 * t); d = int(0.018 * sr); dbl = np.concatenate([np.zeros(d), x[:-d]])
        return 0.6 * x + 0.45 * ring + 0.3 * dbl
    return x

def ff_chain(fx, semis):
    k = 2 ** (semis / 12); f = []
    if abs(semis) > 0.05: f += [f'asetrate={22050 * k:.0f}', 'aresample=22050', f'atempo={1 / k:.4f}']
    if fx == 'mask': f += ['acrusher=bits=9:mix=0.35:mode=log', 'aecho=0.7:0.45:45|90:0.25|0.12', 'lowpass=6500', 'bass=g=4']
    if fx == 'radio': f += ['highpass=f=320', 'lowpass=f=3400', 'acrusher=bits=11:mix=0.2']
    if fx == 'robot': f += ['highpass=f=120', 'treble=g=2']
    f += ['loudnorm=I=-16:TP=-1.5:LRA=11', 'aresample=22050']
    return ','.join(f)

def lip_frames(x, sr):
    """30 fps: mouth openness 0–9 (RMS) and shape (O round · A open · E wide · - closed) from the spectral centroid"""
    hop = sr // FPS; n = max(1, len(x) // hop); lv, sh = [], []
    rms = np.array([np.sqrt(np.mean(x[i * hop:(i + 1) * hop] ** 2) + 1e-12) for i in range(n)])
    ref = max(np.percentile(rms, 95), 1e-4)
    freqs = np.fft.rfftfreq(hop * 2, 1 / sr)
    for i in range(n):
        o = min(9, int(round(9 * min(1, rms[i] / ref) ** 0.8)))
        if o <= 1: lv.append(str(o)); sh.append('-'); continue
        seg = x[i * hop: i * hop + hop * 2]
        if len(seg) < hop * 2: seg = np.pad(seg, (0, hop * 2 - len(seg)))
        mag = np.abs(np.fft.rfft(seg * np.hanning(len(seg)))); c = float((mag * freqs).sum() / (mag.sum() + 1e-9))
        lv.append(str(o)); sh.append('O' if c < 1100 else 'A' if c < 2100 else 'E')
    return ''.join(lv), ''.join(sh)

# ------------------------------------------------------------------------------------------- main
def main():
    force = '--force' in sys.argv; only = set(sys.argv[sys.argv.index('--only') + 1:]) if '--only' in sys.argv else None
    script = json.load(open(os.path.join(ROOT, 'content', 'voice', 'script.json'), encoding='utf8'))
    cast = json.load(open(os.path.join(ROOT, 'content', 'voice', 'cast.json'), encoding='utf8'))
    os.makedirs(OUT, exist_ok=True)
    idx_path = os.path.join(OUT, 'index.json')
    old = json.load(open(idx_path, encoding='utf8')) if os.path.exists(idx_path) else {'lines': {}}
    voice = PiperVoice.load(cast['model'])
    lines, made, skipped = {}, 0, 0
    tmp = tempfile.mkdtemp(prefix='cqvoice')
    for L in script['lines']:
        c = next(ch for ch in cast['characters'] if L['who'].startswith(ch['who']))
        m = cast['moods'].get(L['mood'], cast['moods']['neutral'])
        text = normalize(L['text'])
        params = dict(text=text, speaker=c['speaker'], rate=round(c['rate'] * m['rate'], 3), noise=m['noise'], pitch=round(c['pitch'] + m['pitch'], 2), fx=c['fx'])
        el_mp3 = os.path.join(EL, L['id'] + '.mp3')
        if (c.get('el') or c.get('neural')) and os.path.exists(el_mp3) and os.path.exists(el_mp3 + '.json'):
            # a real human voice (neural / ElevenLabs): keep its pitch and pace, only the character's effect (MASK, radio) on top
            params = dict(el=json.load(open(el_mp3 + '.json', encoding='utf8'))['h'], pitch=c.get('elPitch', 0), fx=c['fx'])
        gem_wav = os.path.join(GEM, L['id'] + '.wav'); gem_man = os.path.join(GEM, 'manifest.json')
        if c.get('gemini') and os.path.exists(gem_wav) and os.path.exists(gem_man):
            gm = json.load(open(gem_man, encoding='utf8'))['lines'].get(L['id'])
            if gm: params = dict(gem=gm['hash'], pitch=c.get('gemPitch', 0), fx=c['fx'])
        h = hashlib.sha1(json.dumps(params, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:10]
        ogg = os.path.join(OUT, L['id'] + '.ogg'); prev = old['lines'].get(L['id'])
        if (only and L['id'] not in only) or (not force and prev and prev.get('h') == h and os.path.exists(ogg)):
            if prev: lines[L['id']] = prev
            skipped += 1; continue
        if 'gem' in params:
            dec = os.path.join(tmp, 'gem.wav'); ff(['-i', gem_wav, '-ac', '1', '-ar', '24000', dec]); audio, sr = read_wav(dec)
        elif 'el' in params:
            dec = os.path.join(tmp, 'el.wav'); ff(['-i', el_mp3, '-ac', '1', '-ar', '22050', dec]); audio, sr = read_wav(dec)
        else:
            cfg = SynthesisConfig(speaker_id=params['speaker'], length_scale=params['rate'], noise_scale=params['noise'], noise_w_scale=0.8)
            audio = np.concatenate([ch.audio_float_array for ch in voice.synthesize(text, cfg)])
            sr = voice.config.sample_rate
        audio = np.concatenate([np.zeros(int(0.06 * sr)), effects(audio.astype(np.float32), sr, params['fx']), np.zeros(int(0.18 * sr))])
        raw, fin = os.path.join(tmp, 'raw.wav'), os.path.join(tmp, 'fin.wav')
        write_wav(raw, audio / max(1e-6, np.abs(audio).max()) * 0.9, sr)
        ff(['-i', raw, '-af', ff_chain(params['fx'], params['pitch']), '-ac', '1', fin])
        x, sr2 = read_wav(fin)
        lv, sh = lip_frames(x, sr2)
        ff(['-i', fin, '-c:a', 'opus', '-strict', '-2', '-b:a', '40k', '-ar', '48000', '-ac', '1', ogg])
        lines[L['id']] = {'who': L['who'], 'd': round(len(x) / sr2, 2), 'h': h, 'f': lv, 's': sh}
        made += 1
        print(f'{made:3d} {L["id"]} {L["who"][:14]:14s} {len(x) / sr2:5.1f}s  {text[:70]}', flush=True)
    by_text = {}
    for L in script['lines']:
        if L['id'] in lines: by_text.setdefault(L['text'], L['id'])
    json.dump({'note': 'Generated by tools/voice/generate.py (Piper kk_KZ-issai-high, ISSAI KazakhTTS, CC BY 4.0; human characters with an "el" voice: neural Kazakh voices kk-KZ Daulet / Aigul via edge-tts; v54: Gemini TTS takes where recorded).', 'fps': FPS, 'lines': lines, 'byText': by_text},
              open(idx_path, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    total = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT))
    print(f'done: {made} generated, {skipped} unchanged, {len(lines)} in index, public/voice = {total / 1e6:.1f} MB')

if __name__ == '__main__':
    main()
