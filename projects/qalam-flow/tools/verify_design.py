"""Check hand-authored native design resources and local font coverage."""
from pathlib import Path
import json, xml.etree.ElementTree as ET
ROOT=Path(__file__).resolve().parents[1]
res=ROOT/'app/src/main/res'
xml=list(res.rglob('*.xml'))
for f in xml:ET.parse(f)
letters='ӘәҒғҚқҢңӨөҰұҮүҺһІі'
result={'xml_files':len(xml),'xml_valid':True,'local_vectors':len(list((res/'drawable').glob('*.xml'))),'font':'Nunito Sans','kazakh_glyphs':len(letters)}
try:
 from fontTools.ttLib import TTFont
 cmap=TTFont(res/'font/nunito_sans_variable.ttf').getBestCmap()
 result['missing_glyphs']=[c for c in letters if ord(c) not in cmap]
 assert not result['missing_glyphs'],result
 result['font_verified']=True
except ImportError:
 result['font_verified']=False
 result['font_check_note']='Install fontTools to repeat the glyph inspection.'
manifest=ET.parse(ROOT/'app/src/main/AndroidManifest.xml').getroot()
permissions=[e.get('{http://schemas.android.com/apk/res/android}name') for e in manifest.findall('uses-permission')]
assert 'android.permission.INTERNET' not in permissions
result['runtime_offline']=True
(ROOT/'verification/design-validation.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(result,ensure_ascii=False))
