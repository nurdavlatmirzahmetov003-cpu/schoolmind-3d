"""Prepare the user-supplied CC-BY city: smaller textures, real-world scale and collision raster.

No Blender, network access or source-file modification. Geometry optimization is a
separate, build-only meshoptimizer step. Runtime assets remain plain glTF 2.0.
"""
import argparse
import base64
from collections import deque
from copy import deepcopy
from io import BytesIO
import hashlib
import json
from pathlib import Path
import struct

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
DT = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def prepare(source, output):
    raw = source.read_bytes()
    length = struct.unpack_from('<I', raw, 12)[0]
    old = json.loads(raw[20:20 + length])
    binary = raw[28 + length:]
    extras = old['asset'].get('extras', {})
    output.mkdir(parents=True, exist_ok=True)

    def read(index):
        a = old['accessors'][index]
        v = old['bufferViews'][a['bufferView']]
        dtype, width = np.dtype(DT[a['componentType']]), WIDTH[a['type']]
        return np.ndarray((a['count'], width), dtype=dtype, buffer=binary,
                          offset=v.get('byteOffset', 0) + a.get('byteOffset', 0),
                          strides=(v.get('byteStride', width * dtype.itemsize), dtype.itemsize)).copy()

    parts = []

    def walk(index, parent):
        node = old['nodes'][index]
        matrix = np.array(node.get('matrix', np.eye(4).flatten(order='F'))).reshape(4, 4, order='F')
        world = parent @ matrix
        if 'mesh' in node:
            for primitive in old['meshes'][node['mesh']]['primitives']:
                attrs = {k: read(v) for k, v in primitive['attributes'].items()}
                attrs['POSITION'] = attrs['POSITION'] @ world[:3, :3].T + world[:3, 3]
                if 'NORMAL' in attrs:
                    normals = attrs['NORMAL'] @ np.linalg.inv(world[:3, :3])
                    attrs['NORMAL'] = normals / np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-10)
                indices = read(primitive['indices']).reshape(-1, 3)
                if np.linalg.det(world[:3, :3]) < 0:
                    indices = indices[:, [0, 2, 1]]
                parts.append((attrs, indices, primitive.get('material', 0)))
        for child in node.get('children', []):
            walk(child, world)

    walk(old['scenes'][old.get('scene', 0)]['nodes'][0], np.eye(4))
    low = np.min([a['POSITION'].min(0) for a, _, _ in parts], axis=0)
    high = np.max([a['POSITION'].max(0) for a, _, _ in parts], axis=0)
    center = (low + high) / 2
    for attrs, _, _ in parts:
        attrs['POSITION'][:, [0, 2]] -= center[[0, 2]]
        attrs['POSITION'] *= 10  # Typical storefront doors become ~3.5 m tall.

    result = {'asset': {'version': '2.0', 'generator': 'CyberQuest imported-city preparation', 'extras': extras},
              'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [],
              'materials': deepcopy(old['materials']), 'textures': deepcopy(old.get('textures', [])),
              'samplers': deepcopy(old.get('samplers', [])), 'images': [], 'bufferViews': [], 'accessors': []}
    if old.get('extensionsUsed'):
        result['extensionsUsed'] = old['extensionsUsed']
    data = bytearray()

    def view(blob):
        data.extend(b'\0' * (-len(data) % 4))
        result['bufferViews'].append({'buffer': 0, 'byteOffset': len(data), 'byteLength': len(blob)})
        data.extend(blob)
        return len(result['bufferViews']) - 1

    def accessor(array, kind, component):
        array = np.asarray(array, dtype=DT[component]).reshape(-1, WIDTH[kind])
        entry = {'bufferView': view(array.tobytes()), 'componentType': component, 'count': len(array), 'type': kind}
        if kind == 'VEC3':
            entry.update(min=array.min(0).tolist(), max=array.max(0).tolist())
        result['accessors'].append(entry)
        return len(result['accessors']) - 1

    image_stats = []
    for image in old.get('images', []):
        v = old['bufferViews'][image['bufferView']]
        pic = Image.open(BytesIO(binary[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]))
        original = pic.size
        pic.thumbnail((2048, 2048), Image.Resampling.LANCZOS)
        buf = BytesIO()
        pic.convert('RGB').save(buf, format='JPEG', quality=88, optimize=True)
        result['images'].append({'mimeType': 'image/jpeg', 'bufferView': view(buf.getvalue())})
        image_stats.append({'original': original, 'prepared': pic.size, 'bytes': buf.tell()})

    for i, (attrs, indices, material) in enumerate(parts):
        attributes = {k: accessor(a, 'VEC' + str(a.shape[1]), 5126) for k, a in attrs.items() if k in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'TEXCOORD_1')}
        result['meshes'].append({'name': f'city_surface_{i}', 'primitives': [{'attributes': attributes, 'indices': accessor(indices.flatten(), 'SCALAR', 5125), 'material': material}]})
        result['nodes'].append({'name': f'city_surface_{i}', 'mesh': i})
        result['scenes'][0]['nodes'].append(i)
    result['buffers'] = [{'byteLength': len(data)}]
    json_chunk = json.dumps(result, separators=(',', ':')).encode()
    json_chunk += b' ' * (-len(json_chunk) % 4)
    data.extend(b'\0' * (-len(data) % 4))
    target = output / 'city-prepared.glb'
    target.write_bytes(struct.pack('<III', 0x46546c67, 2, 28 + len(json_chunk) + len(data)) + struct.pack('<II', len(json_chunk), 0x4e4f534a) + json_chunk + struct.pack('<II', len(data), 0x004e4942) + data)

    # Conservative half-metre collision cells derived from actual triangles,
    # clipped separately at each altitude. Streets and low kerbs remain walkable.
    triangles = np.concatenate([a['POSITION'][indices] for a, indices, _ in parts])
    step, x0, z0, nx, nz = .5, -150., -79., 600, 316
    mask = np.zeros((nz, nx), dtype=np.uint16)
    floors = np.full((nz, nx), 9, dtype=np.uint8)
    normals = np.cross(triangles[:, 1] - triangles[:, 0], triangles[:, 2] - triangles[:, 0])
    magnitude = np.linalg.norm(normals, axis=1)
    horizontal = np.abs(normals[:, 1]) > magnitude * .85
    y_min, y_max = triangles[:, :, 1].min(1), triangles[:, :, 1].max(1)
    y_mid = triangles[:, :, 1].mean(1)

    def project(polygon):
        return [((float(p[0]) - x0) / step, (float(p[2]) - z0) / step) for p in polygon]

    floor_image = Image.fromarray(floors)
    draw = ImageDraw.Draw(floor_image)
    valid = np.where(horizontal & (y_min > -.1) & (y_max < .63))[0]
    for index in valid[np.argsort(y_mid[valid])]:
        draw.polygon(project(triangles[index]), fill=int(np.clip(y_mid[index] * 100, 0, 63)))
    floors = np.array(floor_image)
    bands = [(.65, 1.3), (1.3, 2.2), (2.2, 3.5), (3.5, 5), (5, 8), (8, 15), (15, 30), (30, 60), (60, 250)]

    def clip(poly, value, keep_above):
        out = []
        prev = poly[-1]
        prev_in = prev[1] >= value if keep_above else prev[1] <= value
        for point in poly:
            inside = point[1] >= value if keep_above else point[1] <= value
            if inside != prev_in:
                ratio = (value - prev[1]) / (point[1] - prev[1])
                out.append(prev + (point - prev) * ratio)
            if inside:
                out.append(point)
            prev, prev_in = point, inside
        return out

    for band, (bottom, top) in enumerate(bands):
        picture = Image.new('L', (nx, nz))
        draw = ImageDraw.Draw(picture)
        relevant = np.where((y_max >= bottom) & (y_min <= top) & (magnitude > 1e-9))[0]
        for index in relevant:
            poly = clip(list(triangles[index]), bottom, True)
            if not poly:
                continue
            poly = clip(poly, top, False)
            if len(poly) >= 3:
                points = project(poly)
                draw.polygon(points, fill=1)
        mask |= np.array(picture, dtype=np.uint16) << band
        print('Collision band', band, 'cells', int(np.count_nonzero(np.array(picture))), flush=True)

    # Keep navigation inside the largest connected, street-level component.
    free = (mask & 3) == 0
    seen = np.zeros_like(free)
    largest = []
    for zi, xi in zip(*np.where(free)):
        if seen[zi, xi]:
            continue
        queue = deque([(int(xi), int(zi))]); seen[zi, xi] = True; component = []
        while queue:
            x, z = queue.popleft(); component.append((x, z))
            for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                xx, zz = x + dx, z + dz
                if 0 <= xx < nx and 0 <= zz < nz and free[zz, xx] and not seen[zz, xx]:
                    seen[zz, xx] = True; queue.append((xx, zz))
        if len(component) > len(largest):
            largest = component
    connected = np.zeros_like(free)
    for x, z in largest:
        connected[z, x] = True
    roam = []
    for z in range(8, nz - 8, 8):
        for x in range(8, nx - 8, 8):
            if connected[z-2:z+3, x-2:x+3].all():
                roam.append({'x': x0 + (x + .5) * step, 'z': z0 + (z + .5) * step})

    nav = {'version': 2, 'bits': 16, 'cell': step, 'x0': x0, 'z0': z0, 'nx': nx, 'nz': nz,
           'bands': bands, 'mask': base64.b64encode(mask.tobytes()).decode(),
           'floors': base64.b64encode(floors.tobytes()).decode(), 'roam': roam,
           'spawn': {'x': -90., 'y': .09, 'z': .0}, 'bounds': {'x': [-149, 149], 'z': [-78, 78]}}
    (output / 'city-collision.json').write_text(json.dumps(nav, separators=(',', ':')), encoding='utf-8')
    (output / 'city-source.json').write_text(json.dumps({'source': extras, 'source_sha256': hashlib.sha256(raw).hexdigest(),
        'source_bytes': len(raw), 'source_triangles': len(triangles), 'world_scale': 10,
        'world_bounds': {'min': [(low[0]-center[0])*10, low[1]*10, (low[2]-center[2])*10],
                         'max': [(high[0]-center[0])*10, high[1]*10, (high[2]-center[2])*10]},
        'textures': image_stats, 'navigation_cells': len(largest)}, indent=2), encoding='utf-8')
    plan = np.full((nz, nx, 3), [15, 22, 38], dtype=np.uint8)
    plan[connected] = [77, 112, 144]; plan[mask & 3 != 0] = [160, 70, 157]
    Image.fromarray(plan).resize((1200, 632)).save(output / 'collision-plan.png')
    print('Prepared', target, 'bytes', target.stat().st_size, 'walkable', len(largest), 'roam', len(roam), flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('source', type=Path)
    parser.add_argument('--output', type=Path, default=ROOT / 'assets' / 'city')
    args = parser.parse_args()
    prepare(args.source, args.output)
