"""Turns the owner's nine laboratory pictures into living rooms.

  py -3.10 -X utf8 tools/rooms/prepare.py [lab-01 ...]

For every room in layout.json it writes into static/assets/rooms/<lab>/:
  plate.webp  the picture, sharpened and enlarged 1.5 times
  maps.webp   R = nearness (parallax), G = light that may glow, B = NEXO, lossless
  card.webp   a small cover for lists
A sheet for the eye goes to .cache/obb/rooms-check/.
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

from clean import clean

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT / 'obb-project/CyberQuest/app/static/assets/rooms'
CHECK = ROOT / '.cache/obb/rooms-check'
W, H = 1672, 941


def polygon(points):
    mask = np.zeros((H, W), np.uint8)
    cv2.fillPoly(mask, [np.array(points, np.int32)], 255)
    return mask


def nexo_mask(image, box, session):
    from rembg import remove
    x0, y0, x1, y1 = box
    pad = 46
    a, b, c, d = max(0, x0 - pad), max(0, y0 - pad), min(W, x1 + pad), min(H, y1 + pad)
    crop = image[b:d, a:c]
    soft = np.array(remove(Image.fromarray(crop[:, :, ::-1]), session=session, only_mask=True))
    inside = np.zeros(soft.shape, np.uint8)
    inside[y0 - b:y1 - b, x0 - a:x1 - a] = 255
    state = np.full(soft.shape, cv2.GC_PR_BGD, np.uint8)
    state[soft > 110] = cv2.GC_PR_FGD
    state[soft > 235] = cv2.GC_FGD
    state[inside == 0] = cv2.GC_BGD
    cv2.grabCut(crop, state, None, np.zeros((1, 65)), np.zeros((1, 65)), 3, cv2.GC_INIT_WITH_MASK)
    hard = np.isin(state, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8) * 255
    hard = cv2.morphologyEx(hard, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    count, labels, stats, _ = cv2.connectedComponentsWithStats(hard)
    if count > 1:
        big = stats[1:, cv2.CC_STAT_AREA]
        hard = np.isin(labels, 1 + np.flatnonzero(big > big.max() * .012)).astype(np.uint8) * 255
    full = np.zeros((H, W), np.uint8)
    full[b:d, a:c] = hard
    return full


def eyes(image, robot, box):
    """The two glowing eyes: cyan shapes with the dark visor all around them."""
    x0, y0, x1, y1 = box
    hsv = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)
    glow = ((hsv[..., 0] > 78) & (hsv[..., 0] < 108) & (hsv[..., 2] > 150) & (robot > 0)).astype(np.uint8)
    glow[:y0] = 0
    glow[y0 + int((y1 - y0) * .5):] = 0
    glow = cv2.dilate(glow, np.ones((3, 3), np.uint8))
    count, labels, stats, middle = cv2.connectedComponentsWithStats(glow)
    found = []
    for i in range(1, count):
        x, y, w, h, area = stats[i]
        if area < 60:
            continue
        ring = cv2.dilate((labels == i).astype(np.uint8), np.ones((17, 17), np.uint8)) - cv2.dilate((labels == i).astype(np.uint8), np.ones((7, 7), np.uint8))
        dark = float(np.mean(hsv[..., 2][ring > 0] < 70))
        found.append((dark, int(x), int(y), int(x + w), int(y + h)))
    best = sorted(sorted(found, reverse=True)[:2], key=lambda f: f[1])
    return [list(f[1:]) for f in best]


def prepare(name, room, session):
    source = next((ROOT / '.cache/obb/labs').rglob(f"{room['ref']} *"))
    image = cv2.imdecode(np.fromfile(source / 'reference.png', np.uint8), cv2.IMREAD_COLOR)
    horizon, floor = room['yh'], room['floor']
    near = lambda y: np.clip((np.asarray(y, np.float32) - horizon) / (H - horizon), 0, 1.3)
    rows = np.arange(H, dtype=np.float32)
    back = float(near(floor))
    ceiling = back + np.clip((horizon * .62 - rows) / horizon, 0, 1) * .34
    column = np.where(rows >= floor, near(rows), np.maximum(back, ceiling))
    depth = np.repeat(column[:, None], W, 1).astype(np.float32)
    # the side walls come towards the viewer
    side = np.clip(np.abs(np.linspace(-1, 1, W)) - .58, 0, 1) / .42
    wall = back + side[None, :] ** 1.4 * .22
    depth[:floor] = np.maximum(depth[:floor], np.repeat(wall, floor, 0))
    for base, points in room['objects']:
        depth = np.where(polygon(points) > 0, np.maximum(float(near(base)), 0), depth)
    depth = cv2.GaussianBlur(depth.astype(np.float32), (0, 0), 7)
    robot = nexo_mask(image, room['nexo'], session)
    body = cv2.GaussianBlur(cv2.dilate(robot, np.ones((9, 9), np.uint8)), (0, 0), 2.5).astype(np.float32) / 255
    depth = depth * (1 - body) + float(near(room['nexoBase'])) * body
    image = clean(image, room)
    hsv = cv2.cvtColor(image, cv2.COLOR_BGR2HSV).astype(np.float32)
    light = np.clip((hsv[..., 2] - 165) / 80, 0, 1) * np.clip((hsv[..., 1] - 45) / 110, 0, 1)
    for x in room['screens']:
        light[polygon(x) > 0] *= .25
    light = cv2.GaussianBlur(light, (0, 0), 1.3)
    reach = cv2.GaussianBlur(cv2.dilate(robot, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25))), (0, 0), 7)  # moves softly with NEXO
    maps = np.dstack([reach, light * 255, np.clip(depth / 1.3, 0, 1) * 255]).round().astype(np.uint8)  # BGR order
    folder = OUT / name
    folder.mkdir(parents=True, exist_ok=True)
    large = cv2.resize(image, (2508, 1412), interpolation=cv2.INTER_LANCZOS4)
    soft = cv2.GaussianBlur(large, (0, 0), 1.6)
    large = cv2.addWeighted(large, 1.55, soft, -.55, 0)
    Image.fromarray(large[:, :, ::-1]).save(folder / 'plate.webp', quality=86, method=5)
    Image.fromarray(maps[:, :, ::-1]).save(folder / 'maps.webp', lossless=True, method=5)
    Image.fromarray(cv2.resize(image, (836, 470), interpolation=cv2.INTER_AREA)[:, :, ::-1]).save(folder / 'card.webp', quality=84, method=5)
    CHECK.mkdir(parents=True, exist_ok=True)
    colour = cv2.applyColorMap(maps[:, :, 2], cv2.COLORMAP_TURBO)
    cut = (image * (robot[..., None] / 255.) + np.array([60, 200, 60]) * (1 - robot[..., None] / 255.)).astype(np.uint8)
    x0, y0, x1, y1 = room['nexo']
    robot_view = cv2.resize(cut[y0:y1, x0:x1], (int(470 * (x1 - x0) / (y1 - y0)), 470))
    sheet = np.hstack([cv2.resize(cv2.addWeighted(image, .5, colour, .5, 0), (836, 470)), robot_view])
    cv2.imwrite(str(CHECK / f'{name}.jpg'), sheet)
    box = np.argwhere(robot > 0)
    return dict(eyes=eyes(image, robot, room['nexo']), nexo=[int(box[:, 1].min()), int(box[:, 0].min()), int(box[:, 1].max()), int(box[:, 0].max())],
                sizes={f.name: f.stat().st_size // 1024 for f in folder.iterdir() if f.is_file()})


if __name__ == '__main__':
    from rembg import new_session
    layout = json.loads((HERE / 'layout.json').read_text('utf-8'))
    chosen = sys.argv[1:] or list(layout)
    session = new_session('isnet-general-use')
    out = HERE / 'measured.json'
    measured = json.loads(out.read_text('utf-8')) if out.exists() else {}
    for name in chosen:
        measured[name] = prepare(name, layout[name], session)
        print(name, measured[name], flush=True)
    out.write_text(json.dumps(measured), 'utf-8')
    rooms = {name: {key: room.get(key) for key in ('yh', 'title', 'count', 'bubble', 'holo', 'screens')} | {'nexo': measured[name]['nexo'], 'eyes': measured[name]['eyes']}
             for name, room in layout.items() if name in measured}
    (OUT / 'rooms.json').write_text(json.dumps(rooms, separators=(',', ':')), 'utf-8')
