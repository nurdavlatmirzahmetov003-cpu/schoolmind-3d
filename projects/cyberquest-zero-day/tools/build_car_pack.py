"""Bake the supplied showroom GLB into ten road-ready, shared traffic templates.

No Blender or downloads. Preserve artist textures and attribution, discard the
showroom floor, bake transforms, resize textures, and give each wheel a pivot.
"""
import argparse
from copy import deepcopy
from io import BytesIO
import hashlib
import json
from pathlib import Path
import struct

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DT = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def prepare(source, output):
    raw = source.read_bytes()
    size = struct.unpack_from('<I', raw, 12)[0]
    old = json.loads(raw[20:20 + size])
    binary = raw[28 + size:]
    nodes = old['nodes']
    world = {}

    def visit(index, parent):
        node = nodes[index]
        if any(k in node for k in ('translation', 'rotation', 'scale')):
            raise ValueError('This source preparation expects matrix transforms')
        matrix = np.array(node.get('matrix', np.eye(4).flatten(order='F'))).reshape(4, 4, order='F')
        world[index] = parent @ matrix
        for child in node.get('children', []):
            visit(child, world[index])

    for root in old['scenes'][old.get('scene', 0)]['nodes']:
        visit(root, np.eye(4))

    def read(index):
        a = old['accessors'][index]
        v = old['bufferViews'][a['bufferView']]
        dtype, width = np.dtype(DT[a['componentType']]), WIDTH[a['type']]
        return np.ndarray((a['count'], width), dtype=dtype, buffer=binary,
                          offset=v.get('byteOffset', 0) + a.get('byteOffset', 0),
                          strides=(v.get('byteStride', width * dtype.itemsize), dtype.itemsize)).copy()

    def meshes(index):
        if 'mesh' in nodes[index]:
            yield index
        for child in nodes[index].get('children', []):
            yield from meshes(child)

    bodies = [i for i, n in enumerate(nodes) if 'body' in n.get('name', '').lower()
              and 'mesh' not in n and n.get('children')]
    wheels = [i for i, n in enumerate(nodes) if n.get('name', '').lower().startswith('wheel')
              and 'mesh' not in n and n.get('children')]
    assignments = {i: [] for i in bodies}
    for wheel in wheels:
        body = min(bodies, key=lambda i: np.linalg.norm(world[wheel][:3, 3] - world[i][:3, 3]))
        assignments[body].append(wheel)
    if len(bodies) != 10 or any(len(w) != 4 for w in assignments.values()):
        raise ValueError('Expected ten complete vehicles, each with four wheels')

    result = {k: deepcopy(old[k]) for k in ('materials', 'textures', 'samplers') if k in old}
    extras = deepcopy(old['asset'].get('extras', {}))
    result.update(asset={'version': '2.0', 'generator': 'CyberQuest traffic preparation',
                         'extras': {**extras, 'modifications': 'Texture resize; isolated vehicles; metre scale; wheel pivots; no showroom floor.'}},
                  scene=0, scenes=[{'nodes': []}], nodes=[], meshes=[], images=[], accessors=[], bufferViews=[])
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

    for image in old['images']:
        v = old['bufferViews'][image['bufferView']]
        pic = Image.open(BytesIO(binary[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]))
        pic.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
        buf = BytesIO()
        pic.convert('RGB').save(buf, format='JPEG', quality=88, optimize=True)
        result['images'].append({'mimeType': 'image/jpeg', 'bufferView': view(buf.getvalue())})

    manifest = []
    for body in bodies:
        name = nodes[body]['name'].lower().replace(' body', '').replace(' ', '-')
        inverse = np.linalg.inv(world[body])
        # The coupe's shell has a baked showroom yaw. Wheel-axis covariance
        # gives its true length direction; other models already use local Y.
        local_wheels = np.array([(inverse @ np.append(world[w][:3, 3], 1))[:3] for w in assignments[body]])
        length_axis = np.linalg.eigh(np.cov(local_wheels[:, :2].T))[1][:, -1]
        if length_axis[1] < 0:
            length_axis *= -1
        if name == 'coupe':
            # This shell has its nose on the opposite PCA eigenvector. The
            # source optics' red tail-light UVs identify the rear unambiguously.
            length_axis *= -1
        # local +Y is rear; canonical +Z is the driving direction, +Y is up.
        rotation = np.array([[length_axis[1], -length_axis[0], 0], [0, 0, 1],
                             [-length_axis[0], -length_axis[1], 0]])
        normalizer = np.eye(4)
        normalizer[:3, :3] = rotation
        normalizer = normalizer @ inverse
        parts = []
        for group in [body, *assignments[body]]:
            for mi in meshes(group):
                transform = normalizer @ world[mi]
                for primitive in old['meshes'][nodes[mi]['mesh']]['primitives']:
                    attrs = {k: read(v) for k, v in primitive['attributes'].items() if k in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'TEXCOORD_1')}
                    attrs['POSITION'] = attrs['POSITION'] @ transform[:3, :3].T + transform[:3, 3]
                    if 'NORMAL' in attrs:
                        normals = attrs['NORMAL'] @ np.linalg.inv(transform[:3, :3])
                        attrs['NORMAL'] = normals / np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-10)
                    indices = read(primitive['indices']).reshape(-1, 3)
                    if np.linalg.det(transform[:3, :3]) < 0:
                        indices = indices[:, [0, 2, 1]]
                    parts.append((group, attrs, indices, primitive['material']))
        lo = np.min([a['POSITION'].min(0) for _, a, _, _ in parts], axis=0)
        hi = np.max([a['POSITION'].max(0) for _, a, _, _ in parts], axis=0)
        # Source body-local units are millimetres; cap width for the avenue.
        scale = min(.001, 2.08 / (hi[0] - lo[0]), 5.3 / (hi[2] - lo[2]))
        origin = np.array([(hi[0] + lo[0]) / 2, lo[1], (hi[2] + lo[2]) / 2])
        root = len(result['nodes'])
        result['nodes'].append({'name': 'traffic_' + name, 'children': []})
        result['scenes'][0]['nodes'].append(root)
        wheel_info = []
        for group in [body, *assignments[body]]:
            is_wheel = group != body
            pivot = (normalizer @ np.append(world[group][:3, 3], 1))[:3] if is_wheel else origin
            position = (pivot - origin) * scale
            ni = len(result['nodes'])
            result['nodes'].append({'name': ('wheel_' if is_wheel else 'body_') + name + '_' + str(group),
                                    'translation': position.tolist(), 'children': []})
            result['nodes'][root]['children'].append(ni)
            radius = 0
            for part_group, attrs, indices, material in parts:
                if part_group != group:
                    continue
                attrs['POSITION'] = (attrs['POSITION'] - pivot) * scale
                radius = max(radius, float(np.max(np.abs(attrs['POSITION'][:, 1]))))
                attributes = {k: accessor(a, 'VEC' + str(a.shape[1]), 5126) for k, a in attrs.items()}
                component = 5123 if len(attrs['POSITION']) < 65536 else 5125
                mesh = len(result['meshes'])
                result['meshes'].append({'name': name, 'primitives': [{'attributes': attributes,
                    'indices': accessor(indices.reshape(-1), 'SCALAR', component), 'material': material}]})
                result['nodes'][ni]['children'].append(len(result['nodes']))
                result['nodes'].append({'name': old['materials'][material]['name'], 'mesh': mesh})
            if is_wheel:
                result['nodes'][ni]['extras'] = {'wheel': True, 'radius': radius}
                wheel_info.append({'position': position.tolist(), 'radius': radius})
        dims = (hi - lo) * scale
        manifest.append({'id': name, 'node': 'traffic_' + name, 'width': float(dims[0]),
                         'height': float(dims[1]), 'length': float(dims[2]), 'wheels': wheel_info,
                         'triangles': sum(len(i) for _, _, i, _ in parts)})

    result['buffers'] = [{'byteLength': len(data)}]
    js = json.dumps(result, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    data.extend(b'\0' * (-len(data) % 4))
    output.mkdir(parents=True, exist_ok=True)
    packed = struct.pack('<III', 0x46546c67, 2, 28 + len(js) + len(data))
    packed += struct.pack('<II', len(js), 0x4e4f534a) + js + struct.pack('<II', len(data), 0x004e4942) + data
    (output / 'passenger-cars.glb').write_bytes(packed)
    info = {'source': extras, 'source_sha256': hashlib.sha256(raw).hexdigest(), 'source_bytes': len(raw),
            'prepared_bytes': len(packed), 'texture_limit': 1024, 'front': '+Z', 'up': '+Y', 'variants': manifest}
    (output / 'passenger-cars.json').write_text(json.dumps(info, indent=2), encoding='utf-8')
    print(json.dumps(info, indent=2))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('source', type=Path)
    parser.add_argument('--output', type=Path, default=ROOT / 'assets' / 'vehicles')
    args = parser.parse_args()
    prepare(args.source, args.output)
