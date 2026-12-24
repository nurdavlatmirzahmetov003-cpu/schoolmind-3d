from pathlib import Path
import requests
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
root=Path(__file__).resolve().parents[1]
out=root/'app/src/main/assets/fonts';out.mkdir(parents=True,exist_ok=True)
for family in ['montserrat']:
    name=family.title()
    url=f'https://raw.githubusercontent.com/google/fonts/main/ofl/{family}/{name}[wght].ttf'
    r=requests.get(url,timeout=45);r.raise_for_status();var=out/(family+'_variable.ttf');var.write_bytes(r.content)
    font=TTFont(var)
    chars='ӘәҒғҚқҢңӨөҰұҮүҺһІі'
    missing=[x for x in chars if ord(x) not in font.getBestCmap()]
    print(family,'Kazakh missing:',missing,flush=True)
    for weight in [400,600,700]:
        instance=instantiateVariableFont(font,{'wght':weight},inplace=False)
        instance.save(out/f'{family}_{weight}.ttf')
    license=requests.get(f'https://raw.githubusercontent.com/google/fonts/main/ofl/{family}/OFL.txt',timeout=30);license.raise_for_status();(out/(family+'_OFL.txt')).write_bytes(license.content)
    var.unlink()
