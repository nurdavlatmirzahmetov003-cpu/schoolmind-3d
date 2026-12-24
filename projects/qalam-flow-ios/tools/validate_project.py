from pathlib import Path
import json, plistlib, re, sys, xml.etree.ElementTree as ET
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'verification/python-packages'))
from tree_sitter import Language, Parser
import tree_sitter_swift
from pbxproj import XcodeProject
parser=Parser(Language(tree_sitter_swift.language()))
swift=[]
for file in sorted((ROOT/'ios').rglob('*.swift')):
    tree=parser.parse(file.read_bytes()); assert not tree.root_node.has_error,file
    swift.append(file.relative_to(ROOT).as_posix())
project=XcodeProject.load(str(ROOT/'ios/QalamFlow.xcodeproj/project.pbxproj'))
targets=[t.name for t in project.objects.get_targets()]
assert set(targets)=={'QalamFlow','QalamFlowTests'}
for file in (ROOT/'ios').rglob('*.xcprivacy'): plistlib.loads(file.read_bytes())
for file in (ROOT/'ios').rglob('*.entitlements'): plistlib.loads(file.read_bytes())
for file in (ROOT/'ios').rglob('*.xcscheme'): ET.parse(file)
manifest=json.loads((ROOT/'web/dist/manifest.webmanifest').read_text(encoding='utf-8'))
for icon in manifest['icons']: assert (ROOT/'web/dist'/icon['src']).is_file()
appicon=ROOT/'ios/QalamFlow/Assets.xcassets/AppIcon.appiconset/AppIcon.png'
from PIL import Image
with Image.open(appicon) as im: assert im.size==(1024,1024) and im.mode=='RGB'
font=ROOT/'web/dist/assets/nunito.ttf'
from fontTools.ttLib import TTFont
glyphs=TTFont(font).getBestCmap()
assert all(ord(c) in glyphs for c in 'ӘҒҚҢӨҰҮҺІәғқңөұүһі')
sw=(ROOT/'web/dist/sw.js').read_text(encoding='utf-8')
files=re.search(r'const FILES = (\[.*?\]);',sw).group(1)
for asset in re.findall(r"'([^']+)'",files): assert (ROOT/'web/dist'/asset.removeprefix('./')).exists(),asset
report={'swift_files_parsed':swift,'swift_parse_errors':0,'xcode_targets':targets,'ios_compilation':'NOT RUN — macOS/Xcode unavailable','ios_device_tests':'NOT RUN — physical iPhone unavailable','kazakh_font_glyphs':18,'assets_and_plists':'passed'}
(ROOT/'verification/source-validation.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(report,ensure_ascii=False,indent=2))
