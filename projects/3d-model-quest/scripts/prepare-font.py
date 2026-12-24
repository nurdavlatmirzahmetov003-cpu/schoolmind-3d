from fontTools.ttLib import TTFont
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'public/fonts'
font=TTFont(root/'NotoSans.ttf')
cmap=font.getBestCmap()
missing=[letter for letter in 'ӘәҒғҚқҢңӨөҰұҮүҺһІі' if ord(letter) not in cmap]
if missing: raise RuntimeError(f'Missing Kazakh glyphs: {missing}')
font.flavor='woff2'
font.save(root/'NotoSans-Variable.woff2')
print('All 18 Kazakh glyphs verified; variable WOFF2 saved.')
