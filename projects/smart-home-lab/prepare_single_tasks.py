import ast
import shutil
from pathlib import Path


WORK = Path('D:/CoppeliaSim_results/Smart_Home_Single_Tasks')
SOURCE = Path('D:/CoppeliaSim_results/Smart_Home_Lab/Smart_Home_Python.py')
HERE = Path(__file__).resolve().parent
source = SOURCE.read_text(encoding='utf-8')
module = ast.parse(source)
declarations = {node.name: node for node in module.body if isinstance(node, (ast.ClassDef, ast.FunctionDef))}
objects = next(ast.literal_eval(node.value) for node in module.body if isinstance(node, ast.Assign)
               and any(isinstance(target, ast.Name) and target.id == 'OBJECTS' for target in node.targets))
runtime = (HERE/'single_task_controller.py').read_text(encoding='utf-8')

TASKS = [
    ('01_Smart_Light', '01_PIR', '01 SMART LIGHT', '01 Ақылды жарықтандыру', 'motion', 'lamp', 'PIR қозғалысы', '', 0, 1, [1,.67,.17], [
        '1  PIR келушінің қозғалысын байқайды.',
        '2  Python соңғы қозғалыс уақытын сақтайды.',
        '3  Реле шамды қосады, 5 с өткенде сөндіреді.',
    ]),
    ('02_Climate_Control', '02_DHT22', '02 CLIMATE CONTROL', '02 Температураны реттеу', 'temperature', 'fan', 'Температура', '°C', 15, 40, [.18,.56,.85], [
        '1  DHT22 температура мәнін береді.',
        '2  28°C-тан жоғары болса, реле қосылады.',
        '3  25°C және төменде желдеткіш тоқтайды.',
        '4  Екі шектің арасында күй сақталады.',
    ]),
    ('03_Auto_Irrigation', '03_SOIL', '03 AUTO IRRIGATION', '03 Өсімдікті автоматты суару', 'soil', 'pump', 'Топырақ ылғалы', '%', 0, 100, [.23,.63,.30], [
        '1  Сенсор топырақ ылғалын өлшейді.',
        '2  35%-дан төмен болса, сорғы қосылады.',
        '3  Ылғал 60%-ға жеткенде сорғы тоқтайды.',
    ]),
    ('04_Gas_Alarm', '04_GAS', '04 GAS ALARM', '04 Газды анықтау және дабыл', 'gas', 'alarm', 'Газ индексі', '/ 100', 0, 100, [.91,.25,.25], [
        '1  Газ индексі 55-ке жеткенде дабыл жанады.',
        '2  Сирена ойнап, телефон макеті ескертеді.',
        '3  Бір газ оқиғасына бір хабарлама беріледі.',
        '4  Индекс 30 немесе төмен болса, дабыл сөнеді.',
    ]),
    ('05_Smart_Curtain', '05_LUX', '05 SMART CURTAIN', '05 Ақылды перде', 'lux', 'curtain_open', 'Жарық', 'лк', 0, 900, [.59,.40,.81], [
        '1  Жарық сенсоры люкс мәнін береді.',
        '2  550 лк және жоғарыда перде ашылады.',
        '3  220 лк және төменде перде жабылады.',
        '4  Аралықта перденің күйі сақталады.',
    ]),
]


def sources_for(number):
    logic = declarations['HomeLogic']
    method = next(node for node in logic.body if isinstance(node,ast.FunctionDef) and node.name=='update')
    branches = [method.body[:2], *[[statement] for statement in method.body[2:]]]
    lines = source.splitlines()
    prefix = '\n'.join(lines[logic.lineno-1:method.lineno])
    body = '\n'.join(lines[branches[number-1][0].lineno-1:branches[number-1][-1].end_lineno])
    pieces = [runtime, 'from dataclasses import dataclass', '@dataclass\n'+ast.get_source_segment(source,declarations['SensorReadings'])]
    if number == 4:
        pieces += ['import os\nfrom pathlib import Path\nimport struct\nimport tempfile\nimport wave', ast.get_source_segment(source,declarations['AlarmAudio'])]
    if number == 5:
        pieces.append(ast.get_source_segment(source,declarations['approach']))
    return '\n\n'.join([*pieces, prefix+'\n'+body])


WORK.mkdir(parents=True,exist_ok=True)
(WORK/'previews').mkdir(exist_ok=True)
(WORK/'qa').mkdir(exist_ok=True)
for number, (slug,zone,heading,title,field,output,unit_name,unit,minval,maxval,accent,steps) in enumerate(TASKS,1):
    task = dict(number=number,title=title,field=field,output=output,unit_name=unit_name,unit=unit,min=minval,max=maxval,accent=accent,steps=steps)
    kept = {key: value for key,value in objects.items()
            if (value[0] if isinstance(value,list) else value).startswith('/Smart_Home_Lab/'+zone)}
    kept['output_led'] = '/Smart_Home_Lab/Output_LED'
    kept['pi_led'] = '/Smart_Home_Lab/Raspberry_Pi/GPIO_activity'
    code = sources_for(number) + '\n\nTASK = '+repr(task)+'\nOBJECTS = '+repr(kept)+'\n'
    compile(code,slug,'exec')
    (WORK/f'{slug}.py').write_text(code,encoding='utf-8')

for name in ('build_single_tasks.lua','open_single_tasks.lua'):
    shutil.copy2(HERE/name,WORK/'qa'/name)
print('Prepared five independent Python scripts.')
