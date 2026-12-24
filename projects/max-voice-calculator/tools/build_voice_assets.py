"""Rebuild the calculator's bundled speech. Not needed for an Android build.

python -m venv .voice-build
.voice-build/Scripts/python -m pip install piper-tts==1.3.0
.voice-build/Scripts/python tools/build_voice_assets.py

Only public model files are downloaded. No user recordings or calculations are sent.
The APK contains generated PCM clips, not Piper or the neural models.
"""
import argparse
import hashlib
import json
import time
import urllib.request
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / '.voice-build' / 'models'
OUT = ROOT / 'app/src/main/assets/speech'
MODELS = {
    'kk': ('kk/kk_KZ/issai/high', 'kk_KZ-issai-high', 0),
    'ru': ('ru/ru_RU/denis/medium', 'ru_RU-denis-medium', 0),
    'en': ('en/en_US/ljspeech/high', 'en_US-ljspeech-high', 0),
}


def download(url, path):
    if path.exists():
        return
    for attempt in range(3):
        try:
            print('Downloading', path.name, flush=True)
            with urllib.request.urlopen(url, timeout=120) as response, path.with_suffix(path.suffix + '.part').open('wb') as out:
                while data := response.read(1024 * 1024):
                    out.write(data)
            path.with_suffix(path.suffix + '.part').replace(path)
            return
        except Exception:
            if attempt == 2:
                raise
            time.sleep(2)


def catalog(lang):
    units = {
        'kk': 'нөл бір екі үш төрт бес алты жеті сегіз тоғыз'.split(),
        'ru': 'ноль один два три четыре пять шесть семь восемь девять'.split(),
        'en': 'zero one two three four five six seven eight nine'.split(),
    }[lang]
    teens = {
        'kk': ['он'] + ['он ' + units[n] for n in range(1, 10)],
        'ru': 'десять одиннадцать двенадцать тринадцать четырнадцать пятнадцать шестнадцать семнадцать восемнадцать девятнадцать'.split(),
        'en': 'ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(),
    }[lang]
    tens = {
        'kk': 'жиырма отыз қырық елу алпыс жетпіс сексен тоқсан'.split(),
        'ru': 'двадцать тридцать сорок пятьдесят шестьдесят семьдесят восемьдесят девяносто'.split(),
        'en': 'twenty thirty forty fifty sixty seventy eighty ninety'.split(),
    }[lang]
    result = {f'n{n}': units[n] if n < 10 else teens[n - 10] if n < 20 else tens[n // 10 - 2] + ((' ' + units[n % 10]) if n % 10 else '') for n in range(100)}
    hundreds = {
        'kk': ['жүз'] + [units[n] + ' жүз' for n in range(2, 10)],
        'ru': 'сто двести триста четыреста пятьсот шестьсот семьсот восемьсот девятьсот'.split(),
        'en': [units[n] + ' hundred' for n in range(1, 10)],
    }[lang]
    result.update({f'n{n * 100}': hundreds[n - 1] for n in range(1, 10)})
    phrases = {
        'kk': {
            'answer': 'Жауабы', 'equals': 'тең', 'plus': 'қосу', 'minus': 'азайту', 'negative': 'минус',
            'multiply': 'көбейту', 'divide': 'бөлу', 'sqrt': 'квадрат түбір', 'cbrt': 'куб түбір',
            'power': 'дәрежесі', 'point': 'үтір', 'percent': 'пайыз', 'factorial': 'факториал',
            'open': 'жақша ашылады', 'close': 'жақша жабылады',
            'scale3': 'мың', 'scale6': 'миллион', 'scale9': 'миллиард', 'scale12': 'триллион',
            'err_invalid': 'Өрнек дұрыс емес. Есепті қайта айтыңыз.',
            'err_zero': 'Нөлге бөлуге болмайды.', 'err_domain': 'Бұл есептің нақты сандарда шешімі жоқ.',
            'err_large': 'Нәтиже тым үлкен.', 'err_factorial': 'Факториал үшін теріс емес бүтін сан қажет.',
            'err_brackets': 'Жақшалар жабылмаған.', 'err_understood': 'Түсінбедім. Есепті қайта айтыңыз.',
        },
        'ru': {
            'answer': 'Ответ', 'equals': 'равно', 'plus': 'плюс', 'minus': 'минус', 'negative': 'минус',
            'multiply': 'умножить на', 'divide': 'разделить на', 'sqrt': 'квадратный корень из', 'cbrt': 'кубический корень из',
            'power': 'в степени', 'point': 'запятая', 'percent': 'процентов', 'factorial': 'факториал',
            'open': 'скобка открывается', 'close': 'скобка закрывается',
            'scale3': 'тысяча', 'scale3_few': 'тысячи', 'scale3_many': 'тысяч',
            'scale6': 'миллион', 'scale6_few': 'миллиона', 'scale6_many': 'миллионов',
            'scale9': 'миллиард', 'scale9_few': 'миллиарда', 'scale9_many': 'миллиардов',
            'scale12': 'триллион', 'scale12_few': 'триллиона', 'scale12_many': 'триллионов',
            'n1_f': 'одна', 'n2_f': 'две',
            'err_invalid': 'Некорректное выражение. Повторите вычисление.',
            'err_zero': 'Деление на ноль недопустимо.', 'err_domain': 'У этого выражения нет действительного значения.',
            'err_large': 'Результат слишком большой.', 'err_factorial': 'Факториал требует неотрицательное целое число.',
            'err_brackets': 'Скобки не закрыты.', 'err_understood': 'Не удалось понять. Повторите вычисление.',
        },
        'en': {
            'answer': 'The answer is', 'equals': 'equals', 'plus': 'plus', 'minus': 'minus', 'negative': 'negative',
            'multiply': 'times', 'divide': 'divided by', 'sqrt': 'square root of', 'cbrt': 'cube root of',
            'power': 'to the power of', 'point': 'point', 'percent': 'percent', 'factorial': 'factorial',
            'open': 'open bracket', 'close': 'close bracket',
            'scale3': 'thousand', 'scale6': 'million', 'scale9': 'billion', 'scale12': 'trillion',
            'err_invalid': 'Invalid expression. Please repeat the calculation.',
            'err_zero': 'Division by zero is not allowed.', 'err_domain': 'This expression has no real value.',
            'err_large': 'The result is too large.', 'err_factorial': 'Factorial requires a non-negative integer.',
            'err_brackets': 'The brackets are not closed.', 'err_understood': 'I could not understand. Please repeat the calculation.',
        },
    }[lang]
    result.update(phrases)
    return result


def main():
    args = argparse.ArgumentParser()
    args.add_argument('--language', choices=list(MODELS))
    args.add_argument('--download-only', action='store_true')
    options = args.parse_args()
    CACHE.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    for lang in ([options.language] if options.language else MODELS):
        folder, name, speaker = MODELS[lang]
        url = f'https://huggingface.co/rhasspy/piper-voices/resolve/main/{folder}'
        model = CACHE / (name + '.onnx')
        for suffix in ['.onnx', '.onnx.json']:
            download(f'{url}/{name}{suffix}', CACHE / (name + suffix))
        download(f'{url}/MODEL_CARD', CACHE / (name + '.MODEL_CARD'))
        if options.download_only:
            continue
        import numpy as np
        from piper import PiperVoice, SynthesisConfig
        voice = PiperVoice.load(model)
        config = SynthesisConfig(speaker_id=speaker, length_scale=0.98, noise_scale=0.5, noise_w_scale=0.6)
        target = OUT / lang
        target.mkdir(exist_ok=True)
        metadata = {}
        for index, (key, text) in enumerate(catalog(lang).items()):
            path = target / (key + '.pcm')
            if not path.exists():
                chunks = list(voice.synthesize(text + ('' if text.endswith('.') else '.'), syn_config=config))
                assert chunks and all(c.sample_rate == 22050 and c.sample_channels == 1 for c in chunks)
                samples = np.concatenate([c.audio_float_array for c in chunks])
                active = np.flatnonzero(np.abs(samples) > max(0.006, float(np.max(np.abs(samples))) * 0.015))
                assert len(active), (lang, key, 'silent')
                # Keep consonant onsets and endings; only remove surrounding silence.
                samples = samples[max(0, active[0] - 1323):min(len(samples), active[-1] + 2205)]
                samples *= 0.88 / max(0.01, float(np.max(np.abs(samples))))
                pcm = np.clip(samples * 32767, -32767, 32767).astype('<i2').tobytes()
                path.write_bytes(pcm)
            data = path.read_bytes()
            metadata[key] = {'text': text, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()}
            if index % 25 == 0:
                print(lang, index, '/', len(catalog(lang)), flush=True)
        manifest = {'sampleRate': 22050, 'channels': 1, 'sampleWidth': 2, 'model': name,
                    'modelSha256': hashlib.sha256(model.read_bytes()).hexdigest(), 'speakerId': speaker, 'clips': metadata}
        (target / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
        with wave.open(str(ROOT / f'voice-sample-{lang}.wav'), 'wb') as wav:
            wav.setparams((1, 2, 22050, 0, 'NONE', 'not compressed'))
            for key in ['n8', 'plus', 'n10', 'equals', 'n18']:
                wav.writeframes((target / (key + '.pcm')).read_bytes() + bytes(1102))
        print('Completed', lang, len(metadata), 'clips', flush=True)


if __name__ == '__main__':
    main()
