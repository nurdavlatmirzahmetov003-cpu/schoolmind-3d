import json
import math
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

from PIL import Image


STUDIO = Path('D:/CoppeliaSim_results/Smart_Home_Studio_3D')
ORIGINAL = Path('D:/CoppeliaSim_results/Smart_Home_Single_Tasks')
LAUNCHER = Path(__file__).parent / 'transfer'
NAMES = ('01_Smart_Light', '02_Climate_Control', '03_Auto_Irrigation', '04_Gas_Alarm', '05_Smart_Curtain')
DESCRIPTIONS = (
    'Кіреберіс: ашық есік, еден тақтайлары, CoppeliaSim кітапханасындағы кресло және өсімдік.',
    'Климат зертханасы: аспап сөресі, желдеткіш торы, ауа арнасы және DHT22 жұмыс үстелі.',
    'Жылыжай: мөлдір панельдер, көшет сөресі, өсімдіктер, су құбыры мен резервуар.',
    'Қауіпсіздік аймағы: мыс құбыр, газ краны, пеш, қорғаныш торы бар дабыл шамы және телефон үлгісі.',
    'Қонақ бөлме: терезе жақтауы, ауладағы ағаштар, кресло, өсімдік және моторға бекітілген перде қатпарлары.',
)


def verify():
    assert (STUDIO / 'qa/build.log').read_text().splitlines()[-1] == 'DONE'
    traces = []
    for number, name in enumerate(NAMES, 1):
        rows = [json.loads(line) for line in (STUDIO / 'qa' / f'{name}.ndjson').read_text().splitlines()]
        assert len(rows) > 120 and all(row['number'] == number for row in rows), name
        assert (STUDIO / f'{name}.ttt').read_bytes() != (ORIGINAL / f'{name}.ttt').read_bytes()
        for state in ('on', 'off'):
            with Image.open(STUDIO / 'previews' / f'{name}_{state}.png') as image:
                assert image.size == (1600, 1000)
                image.verify()
        traces.append(rows)

    light, climate, irrigation, alarm, curtain = traces
    assert any(row['value'] and row['enabled'] for row in light)
    lamp_off = next(row for row in light if row['last_motion'] is not None and not row['enabled'])
    assert 5.0 - 1e-6 <= lamp_off['time'] - lamp_off['last_motion'] <= 5.10

    spinning = [row for row in climate if row['value'] == 31 and row['enabled']]
    assert len({round(row['angle'], 2) for row in spinning}) > 10
    assert any(row['value'] == 27 and row['enabled'] for row in climate)
    assert any(row['value'] == 25 and not row['enabled'] for row in climate)

    assert any(row['value'] < 35 and row['enabled'] for row in irrigation)
    assert any(60 <= row['value'] < 61 and not row['enabled'] for row in irrigation)

    assert any(row['value'] == 72 and row['enabled'] and row['audio'] for row in alarm)
    assert any(row['value'] == 19 and not row['enabled'] and not row['audio'] for row in alarm)
    assert max(row['notifications'] for row in alarm) == 1

    assert any(row['value'] == 720 and math.isclose(row['position'], .78) for row in curtain)
    assert any(row['value'] == 400 and math.isclose(row['position'], .78) for row in curtain)
    assert any(row['value'] == 135 and row['position'] == 0 for row in curtain)


def package():
    archive = STUDIO / 'CoppeliaSim_Aqylly_Ui_5_Studio_3D.zip'
    base = 'Smart_Home_Studio_3D/'
    readme = (LAUNCHER / 'README_KZ.txt').read_text(encoding='utf-8')
    intro = '\n\n3D ОРТАЛАР\n' + '\n'.join(f'{i:02} {description}' for i, description in enumerate(DESCRIPTIONS, 1))
    with ZipFile(archive, 'w', compression=ZIP_DEFLATED) as bundle:
        for name in NAMES:
            bundle.write(STUDIO / f'{name}.ttt', base + f'Scenes/{name}.ttt')
            bundle.write(ORIGINAL / f'{name}.py', base + f'Python_Code/{name}.py')
            bundle.write(STUDIO / 'previews' / f'{name}_on.png', base + f'Previews/{name}.png')
        for name in ('OPEN_ALL.cmd', 'Open_Scenes.lua'):
            data = (LAUNCHER / name).read_text(encoding='ascii')
            if name.endswith('.cmd'):
                data = data.replace('\n', '\r\n')
            bundle.writestr(base + name, data.encode('ascii'))
        bundle.writestr(base + 'README_KZ.txt', (readme.rstrip() + intro + '\n').replace('\n', '\r\n').encode('utf-8-sig'))
    with ZipFile(archive) as bundle:
        assert bundle.testzip() is None and len(bundle.namelist()) == 18
        for name in NAMES:
            assert bundle.read(base + f'Scenes/{name}.ttt') == (STUDIO / f'{name}.ttt').read_bytes()
    print(archive, archive.stat().st_size)


if __name__ == '__main__':
    verify()
    package()
