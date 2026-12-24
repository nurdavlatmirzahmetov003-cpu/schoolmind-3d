# Traces the approved CYBERQUEST wordmark into one rigid slab outline for the Blender opening sign.
# python tools/blender/opening/sign_contour.py  → tools/blender/opening/sign-outline.json
import cv2, json, numpy as np, os
src = 'website/CyberQuest-v51/dist/client/shell/assets/brand-v8/wordmark.png'
im = cv2.imread(src, cv2.IMREAD_UNCHANGED); a = im[:, :, 3]
h, w = a.shape
mask = (a > 150).astype(np.uint8) * 255
# the letters + their dark backing: close the gaps between glyphs so the sign is one solid body
k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (23, 23))
body = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, k)
n, lab, stats, _ = cv2.connectedComponentsWithStats(body)
big = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
body = np.where(lab == big, 255, 0).astype(np.uint8)
cs, _ = cv2.findContours(body, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
c = max(cs, key=cv2.contourArea)
c = cv2.approxPolyDP(c, 1.6, True)[:, 0, :]
x, y, bw, bh = cv2.boundingRect(c)
out = {'image': [w, h], 'outline': c.tolist(), 'box': [x, y, bw, bh]}
json.dump(out, open('tools/blender/opening/sign-outline.json', 'w'))
cv2.imwrite('C:/Users/USER/AppData/Local/Temp/claude/s/038140608937/scratchpad/sign-body.png', body)
print('points', len(c), 'box', x, y, bw, bh, 'image', w, h)
