# Signal towers of the «СЕНІМ» network and MASK's main tower (M5).
# blender -b -P tools/blender/towers.py -- <out_dir> [preview_dir]
# signal-tower.glb: a 40 m tapered steel lattice telecom tower — four legs, X-bracing on every face, three grated
# platforms with railings, a caged ladder, a top mast with panel antennas and two dishes, red aviation lights,
# red/white aviation paint on the upper sections, an equipment cabinet with an extruded Kazakh sign on a concrete
# foundation. The four lowest leg sections are separate objects "Support_0…3" (destructible in tier 3) and every
# glowing part uses the material "TOWER_Glow" so the game can switch it red (captured by MASK) or cyan (restored).
# mask-tower.glb: MASK's 86 m obsidian spire — hexagonal bevelled core, red energy ribs, ring platforms and a giant
# mask emblem at the top ("MASKT_Glow" for its red light).
import bpy, bmesh, math, os, sys
sys.path.append(os.path.dirname(__file__))
from common import args, mat, hexc, finish, sphere, cyl, torus, preview
from mathutils import Vector as V, Matrix

out_dir, prev_dir = (args() + [None, None])[:2]
FONT = 'C:/Windows/Fonts/arialbd.ttf'

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def beam(a, b, r, m, verts=10, name='Beam'):
    """round tube between two points"""
    a, b = V(a), V(b); d = b - a; L = d.length
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=L, location=(a + b) / 2)
    o = bpy.context.active_object; o.name = name
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.normalized().to_track_quat('Z', 'Y')
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    o.data.materials.append(m); bpy.ops.object.shade_smooth()
    return o

def box(c, size, m, bevel=0.0, name='Box', rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=c, rotation=rot)
    o = bpy.context.active_object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if bevel:
        bv = o.modifiers.new('b', 'BEVEL'); bv.width = bevel; bv.segments = 2; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='b')
    o.data.materials.append(m)
    return o

def join(objs, name):
    objs = [o for o in objs if o]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); objs[0].name = name
    return objs[0]

def text3d(s, loc, size, depth, m, rot=(math.radians(90), 0, 0), align='CENTER'):
    cu = bpy.data.curves.new('txt', 'FONT'); cu.body = s; cu.size = size; cu.extrude = depth; cu.align_x = align; cu.align_y = 'CENTER'
    cu.bevel_depth = depth * 0.25; cu.bevel_resolution = 1
    try: cu.font = bpy.data.fonts.load(FONT)
    except Exception: pass
    o = bpy.data.objects.new('Text', cu); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_euler = rot
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.convert(target='MESH')
    o = bpy.context.active_object; o.data.materials.clear(); o.data.materials.append(m)
    return o

def export(path):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=os.path.abspath(path), export_format='GLB', export_yup=True, export_apply=True)

# =====================================================================================================  signal tower
def signal_tower():
    reset()
    steel = mat('TOWER_Steel', hexc('#9aa4ae'), rough=0.42, metal=0.9)
    red = mat('TOWER_Red', hexc('#c2362b'), rough=0.5, metal=0.4)
    white = mat('TOWER_White', hexc('#eef0f2'), rough=0.5, metal=0.3)
    dark = mat('TOWER_Dark', hexc('#2b3038'), rough=0.6, metal=0.6)
    concrete = mat('TOWER_Concrete', hexc('#8f8b84'), rough=0.92)
    grate = mat('TOWER_Grate', hexc('#5d646d'), rough=0.55, metal=0.8)
    glow = mat('TOWER_Glow', hexc('#22d3ee'), rough=0.3, emit=hexc('#22d3ee'), emit_strength=6)
    sign = mat('TOWER_Sign', hexc('#0d2a4a'), rough=0.4)
    H, W0, W1 = 36.0, 3.0, 1.0
    hw = lambda z: W0 + (W1 - W0) * (z / H)
    corners = lambda z: [V((sx * hw(z), sy * hw(z), z)) for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
    levels = [0, 4, 8, 12, 16, 20, 24, 28, 32, 36]
    parts = {'steel': [], 'red': [], 'white': [], 'dark': [], 'concrete': [], 'grate': [], 'glow': [], 'sign': []}
    supports = []
    for li in range(len(levels) - 1):
        z0, z1 = levels[li], levels[li + 1]; c0, c1 = corners(z0), corners(z1)
        paint = 'steel' if z0 < 24 else ('red' if (li % 2 == 0) else 'white')
        m = {'steel': steel, 'red': red, 'white': white}[paint]
        for k in range(4):
            leg = beam(c0[k], c1[k], 0.16 - 0.08 * (z0 / H), m, verts=12, name='Leg')
            if li == 0: leg.name = f'Support_{k}'; supports.append(leg)
            else: parts[paint].append(leg)
            # X-bracing on the face k → k+1
            a0, a1, b0, b1 = c0[k], c0[(k + 1) % 4], c1[k], c1[(k + 1) % 4]
            parts[paint].append(beam(a0, b1, 0.055, m, verts=8, name='Brace'))
            parts[paint].append(beam(a1, b0, 0.055, m, verts=8, name='Brace'))
            parts[paint].append(beam(b0, b1, 0.07, m, verts=8, name='Ring'))
    # foundation pads, anchor bolts
    for c in corners(0):
        parts['concrete'].append(box((c.x, c.y, 0.25), (1.2, 1.2, 0.6), concrete, bevel=0.05))
        for dx, dy in ((0.3, 0.3), (-0.3, 0.3), (-0.3, -0.3), (0.3, -0.3)):
            parts['dark'].append(beam((c.x + dx, c.y + dy, 0.5), (c.x + dx, c.y + dy, 0.7), 0.035, dark, verts=8))
    parts['concrete'].append(box((0, 0, 0.12), (8.5, 8.5, 0.24), concrete, bevel=0.04))
    # platforms with railings
    for z in (12, 24, 36):
        w = hw(z) + 0.6
        parts['grate'].append(box((0, 0, z), (2 * w, 2 * w, 0.08), grate, bevel=0.015))
        rc = [V((sx * w, sy * w, z)) for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
        for k in range(4):
            a, b = rc[k], rc[(k + 1) % 4]
            for h in (0.55, 1.1): parts['steel'].append(beam(a + V((0, 0, h)), b + V((0, 0, h)), 0.025, steel, verts=8))
            n = int((b - a).length / 0.9)
            for t in range(n + 1): p = a.lerp(b, t / max(1, n)); parts['steel'].append(beam(p, p + V((0, 0, 1.1)), 0.02, steel, verts=6))
    # caged ladder up the +Y face
    for z in range(0, 36):
        y = hw(z + 0.5) + 0.45
        parts['steel'].append(beam((-0.22, y, z + 0.3), (0.22, y, z + 0.3), 0.018, steel, verts=6))
    for sx in (-0.22, 0.22):
        parts['steel'].append(beam((sx, hw(0) + 0.45, 0.2), (sx, hw(36) + 0.45, 36), 0.03, steel, verts=8))
    for z in range(3, 36, 2):
        y = hw(z) + 0.45; ring = torus('Hoop', 0.42, 0.015, (0, y + 0.25, z), scale=(1, 1, 1)); ring.data.materials.append(steel); parts['steel'].append(ring)
    # mast, antennas, dishes, aviation lights
    parts['white'].append(beam((0, 0, 36), (0, 0, 44), 0.18, white, verts=16))
    parts['red'].append(beam((0, 0, 41), (0, 0, 43), 0.185, red, verts=16))
    for k in range(3):
        a = k * 2 * math.pi / 3
        for z in (38.5, 40.5):
            p = V((math.cos(a) * 0.55, math.sin(a) * 0.55, z))
            parts['white'].append(box(tuple(p), (0.28, 0.12, 1.6), white, bevel=0.03, rot=(0, 0, a + math.pi / 2)))
            parts['dark'].append(beam(p * 0.4 + V((0, 0, z * 0.6)), p, 0.03, dark, verts=6))
    for k, (a, z) in enumerate(((0.6, 33.5), (3.6, 30.5))):
        d = V((math.cos(a), math.sin(a), 0)); c = d * (hw(z) + 0.4) + V((0, 0, z))
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.9, segments=32, ring_count=16, location=c)
        dish = bpy.context.active_object; bm = bmesh.new(); bm.from_mesh(dish.data)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.x > 0.35], context='VERTS'); bm.to_mesh(dish.data); bm.free()
        dish.rotation_euler = (0, 0, a); bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
        so = dish.modifiers.new('s', 'SOLIDIFY'); so.thickness = 0.04; bpy.ops.object.modifier_apply(modifier='s'); bpy.ops.object.shade_smooth()
        dish.data.materials.append(white); parts['white'].append(dish)
        parts['dark'].append(beam(c, c - d * 0.5, 0.05, dark, verts=8))
    for z in (24.4, 36.4, 44.2):
        for c in (corners(min(z, 36)) if z < 44 else [V((0, 0, 44))]):
            parts['glow'].append(finish(sphere('Beacon', 0.13, (c.x, c.y, z), seg=16, rings=8), glow))
    # glowing «СЕНІМ» network ring + data cables on the mast
    parts['glow'].append(finish(torus('NetRing', 1.25, 0.05, (0, 0, 36.6)), glow))
    for k in range(4):
        c0, c1 = corners(0)[k], corners(36)[k]
        parts['glow'].append(beam(c0 * 0.92 + V((0, 0, 0.8)), c1 * 0.92, 0.025, glow, verts=6))
    # equipment cabinet with an extruded Kazakh sign
    parts['dark'].append(box((0, -5.2, 1.3), (3.2, 1.6, 2.6), dark, bevel=0.06))
    parts['sign'].append(box((0, -6.02, 2.0), (3.0, 0.06, 0.9), sign, bevel=0.02))
    parts['glow'].append(text3d('СЕНІМ ТОРАБЫ', (0, -6.07, 2.12), 0.42, 0.03, glow))
    parts['white'].append(text3d('МҰНАРА №1 · АЛМАТЫ 2040', (0, -6.07, 1.72), 0.18, 0.02, white))
    parts['glow'].append(box((0, -6.02, 0.95), (2.6, 0.05, 0.06), glow))
    # join by material (few draw calls); supports stay separate
    objs = []
    for k, lst in parts.items():
        if lst: objs.append(join(lst, f'Tower_{k}'))
    return objs + supports

# =====================================================================================================  MASK tower
def mask_tower():
    reset()
    obsidian = mat('MASKT_Obsidian', hexc('#0c0d12'), rough=0.18, metal=0.7, clearcoat=0.8)
    plate = mat('MASKT_Plate', hexc('#1f2229'), rough=0.35, metal=0.85)
    glow = mat('MASKT_Glow', hexc('#ff2d55'), rough=0.3, emit=hexc('#ff2d55'), emit_strength=8)
    maskw = mat('MASKT_Mask', hexc('#f2f2f6'), rough=0.25, clearcoat=0.6, emit=hexc('#f2f2f6'), emit_strength=0.35)
    parts = {'ob': [], 'pl': [], 'gl': [], 'mk': []}
    # hexagonal tapered core in three stages
    for z0, h, r0, r1 in ((0, 34, 7.0, 5.2), (34, 26, 5.0, 3.4), (60, 18, 3.2, 1.6)):
        c = cyl('Core', r0, h, (0, 0, z0 + h / 2), r2=r1, verts=6); bv = c.modifiers.new('b', 'BEVEL'); bv.width = 0.35; bv.segments = 3; bv.limit_method = 'ANGLE'
        bpy.context.view_layer.objects.active = c; bpy.ops.object.modifier_apply(modifier='b'); c.data.materials.append(obsidian); parts['ob'].append(c)
        # ring platform at the top of the stage
        parts['pl'].append(finish(cyl('Ring', r1 + 1.6, 0.6, (0, 0, z0 + h), verts=48), plate, bevel=0.08))
        parts['gl'].append(finish(torus('RingGlow', r1 + 1.65, 0.08, (0, 0, z0 + h + 0.2)), glow))
        # red energy ribs on the six edges
        for k in range(6):
            a = k * math.pi / 3
            pa = V((math.cos(a) * r0 * 0.99, math.sin(a) * r0 * 0.99, z0 + 1)); pb = V((math.cos(a) * r1 * 0.99, math.sin(a) * r1 * 0.99, z0 + h - 1))
            parts['gl'].append(beam(pa, pb, 0.12, glow, verts=8, name='Rib'))
    # stepped hexagonal podium
    for r, h, z in ((12.5, 1.6, 0.8), (10.5, 1.6, 2.4), (8.6, 1.2, 3.8)):
        parts['pl'].append(finish(cyl('Podium', r, h, (0, 0, z), verts=6), plate, bevel=0.12))
        parts['gl'].append(finish(torus('PodiumGlow', r * 0.94, 0.06, (0, 0, z + h / 2 + 0.02)), glow))
    # spire
    parts['ob'].append(finish(cyl('Spire', 1.5, 10, (0, 0, 83), r2=0.05, verts=6), obsidian))
    # the giant mask emblem facing the city (-Y)
    F = 1.8  # mask size
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=64, ring_count=32, location=(0, 0, 0))
    m = bpy.context.active_object; bm = bmesh.new(); bm.from_mesh(m.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y > 0.15], context='VERTS')
    for v in bm.verts:
        x, y, z = v.co; v.co = V((x * 3.2, y * 1.6, z * 4.2 - (0.9 if z < -0.5 else 0) * (z + 0.5) ** 2)) * F
    bm.to_mesh(m.data); bm.free()
    so = m.modifiers.new('s', 'SOLIDIFY'); so.thickness = 0.25 * F; bpy.context.view_layer.objects.active = m; bpy.ops.object.modifier_apply(modifier='s')
    # eye slits
    for sx in (-1, 1):
        cut = box((sx * 1.25 * F, -1.5 * F, 1.0 * F), (1.5 * F, 3 * F, 0.55 * F), plate, rot=(0, math.radians(-12 * sx), 0))
        bo = m.modifiers.new('cut', 'BOOLEAN'); bo.object = cut; bo.operation = 'DIFFERENCE'; bpy.context.view_layer.objects.active = m; bpy.ops.object.modifier_apply(modifier='cut')
        bpy.data.objects.remove(cut)
        parts['gl'].append(finish(sphere('EyeGlow', 0.5 * F, (sx * 1.25 * F, -0.6 * F - 3.6 - 1.2, 1.0 * F + 68), (1.6, 0.4, 0.55)), glow))
    m.location = (0, -3.6 - 1.2, 68); bpy.ops.object.transform_apply(location=True, rotation=False, scale=False); bpy.ops.object.shade_smooth()
    m.data.materials.append(maskw); parts['mk'].append(m)
    for k in range(2):
        parts['gl'].append(finish(torus(f'Halo{k}', 9 + k * 3, 0.09, (0, 0, 68 + k * 4), rot=(math.radians(8 * (1 - 2 * k)), 0, 0)), glow))
    objs = []
    for k, lst in parts.items():
        if lst: objs.append(join(lst, f'MaskTower_{k}'))
    return objs

signal_tower()
if prev_dir: preview(os.path.join(prev_dir, 'signal-tower.png'), target=(0, 0, 20), dist=62, azim=-35, elev=8, lens=50)
if out_dir: export(os.path.join(out_dir, 'signal-tower.glb'))
if prev_dir: preview(os.path.join(prev_dir, 'signal-tower-base.png'), target=(0, -4, 2.5), dist=13, azim=-25, elev=10, lens=45)
mask_tower()
if prev_dir: preview(os.path.join(prev_dir, 'mask-tower.png'), target=(0, 0, 45), dist=135, azim=-30, elev=6, lens=50)
if out_dir: export(os.path.join(out_dir, 'mask-tower.glb'))
print('TOWERS done')
