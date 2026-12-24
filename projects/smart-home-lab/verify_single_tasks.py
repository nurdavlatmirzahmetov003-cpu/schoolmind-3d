import json
import math
import zipfile
from pathlib import Path

from PIL import Image


ROOT = Path('D:/CoppeliaSim_results/Smart_Home_Single_Tasks')
names = ('01_Smart_Light','02_Climate_Control','03_Auto_Irrigation','04_Gas_Alarm','05_Smart_Curtain')
assert (ROOT/'qa/build.log').read_text().strip().endswith('DONE')


def trace(number):
    source = ROOT/'qa'/f'{names[number-1]}.ndjson'
    rows = [json.loads(line) for line in source.read_text().splitlines()]
    assert len(rows)>60 and all(row['number']==number for row in rows)
    return rows


def rows_matching(rows, predicate):
    selected = [row for row in rows if predicate(row)]
    assert selected, 'Expected transition was not recorded'
    return selected


lighting = trace(1)
rows_matching(lighting,lambda x:x['value'] and x['enabled'])
off = rows_matching(lighting,lambda x:not x['enabled'] and x['last_motion'] is not None)[0]
timeout = off['time']-off['last_motion']
assert 4.999<=timeout<=5.10, timeout

climate = trace(2)
rotating = rows_matching(climate,lambda x:x['value']==31 and x['enabled'])
assert len({round(x['angle'],3) for x in rotating})>8
assert all(x['enabled'] for x in rows_matching(climate,lambda x:x['value']==27))
stopped = rows_matching(climate,lambda x:x['value']==25)
assert all(not x['enabled'] for x in stopped) and len({x['angle'] for x in stopped})==1

watering = trace(3)
wetting = rows_matching(watering,lambda x:x['enabled'])
assert wetting[0]['value']<35 and len({round(x['angle'],3) for x in wetting})>8
wet = rows_matching(watering,lambda x:x['time']>wetting[-1]['time'] and not x['enabled'])[0]['value']
assert 60<=wet<=60.41, wet

gas = trace(4)
alert = rows_matching(gas,lambda x:x['value']==72)
assert all(x['enabled'] and x['notifications']==1 for x in alert)
assert any(x['audio'] for x in alert)
clear = rows_matching(gas,lambda x:x['value']==19)
assert all(not x['enabled'] and not x['audio'] and x['notifications']==1 for x in clear)

curtain = trace(5)
rows_matching(curtain,lambda x:x['value']==720 and math.isclose(x['position'],.78))
assert all(math.isclose(x['position'],.78) for x in rows_matching(curtain,lambda x:x['value']==400))
rows_matching(curtain,lambda x:x['value']==135 and x['position']==0)

for slug in names:
    assert (ROOT/f'{slug}.ttt').stat().st_size>100000
    compile((ROOT/f'{slug}.py').read_text(encoding='utf8'),slug,'exec')
    for state in ('on','off'):
        with Image.open(ROOT/'previews'/f'{slug}_{state}.png') as image:
            assert image.size==(1600,1000)
            image.verify()

archive = Path.home()/'Downloads'/'CoppeliaSim_Smart_Home_5_Scenes.zip'
with zipfile.ZipFile(archive,'w',compression=zipfile.ZIP_DEFLATED) as z:
    for slug in names:
        for ext in ('.ttt','.py'):
            z.write(ROOT/(slug+ext),'Smart_Home_5_Scenes/'+slug+ext)
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None and len(z.namelist())==10
result = {'scenes_passed':5,'lamp_timeout_s':round(timeout,2),'pump_stop_moisture':round(wet,2),
          'gas_local_alerts':1,'curtain_travel_m':.78,'archive':str(archive)}
(ROOT/'qa/verification.json').write_text(json.dumps(result,indent=2),encoding='utf8')
print(json.dumps(result,indent=2))
