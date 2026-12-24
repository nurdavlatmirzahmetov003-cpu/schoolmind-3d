# Items, armour and evidence (M5) — in-world models + 512 px icons from one studio light rig.
# blender -b -P tools/blender/items.py -- <models_dir> <icons_dir> [only_id]
import bpy, math, os, sys
sys.path.append(os.path.dirname(__file__))
from common import args, mat, hexc
from hardsurface import block, tube, ring, groove, cutter, join, icon_render, shade
from mathutils import Vector as V

a = args() + [None, None, None]
models_dir, icons_dir, only = a[0], a[1], a[2]

def M():
    return dict(white=mat('IT_White', hexc('#eef1f5'), rough=0.35, clearcoat=0.6), dark=mat('IT_Dark', hexc('#20242c'), rough=0.45, metal=0.6),
                red=mat('IT_Red', hexc('#d93a3a'), rough=0.4), metal=mat('IT_Metal', hexc('#a7b0bb'), rough=0.3, metal=0.95),
                glow=mat('IT_Glow', hexc('#22d3ee'), rough=0.3, emit=hexc('#22d3ee'), emit_strength=3), pink=mat('IT_Pink', hexc('#f472b6'), rough=0.3, emit=hexc('#f472b6'), emit_strength=5),
                gold=mat('IT_Gold', hexc('#e3b341'), rough=0.25, metal=0.9), screen=mat('IT_Screen', hexc('#0b1a2a'), rough=0.05, emit=hexc('#38bdf8'), emit_strength=2.5),
                fabric=mat('IT_Fabric', hexc('#2f3b52'), rough=0.85), olive=mat('IT_Armor', hexc('#3a4252'), rough=0.5, metal=0.4), glass=mat('IT_Glass', hexc('#9fd8ff'), rough=0.02, alpha=0.35))

def sph(name, r, loc, m, scale=(1, 1, 1), seg=48):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=seg, ring_count=seg // 2, location=loc); o = bpy.context.active_object; o.name = name
    o.scale = scale; bpy.ops.object.transform_apply(scale=True); o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o

import bmesh
VEST_SHELL = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'assets-src', 'm5', 'vest_shell.obj'))

def shell(name, r, loc, m, keep, scale=(1, 1, 1), thick=0.01, seg=64):
    """partial sphere shell: keep(v) decides which vertices of the unit sphere survive; solidified and smoothed"""
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=seg, ring_count=seg // 2, location=(0, 0, 0)); o = bpy.context.active_object; o.name = name
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep(v.co / r)], context='VERTS'); bm.to_mesh(o.data); bm.free()
    o.scale = scale; o.location = loc; bpy.ops.object.transform_apply(location=True, scale=True)
    s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = thick; s.offset = -1
    sd = o.modifiers.new('sd', 'SUBSURF'); sd.levels = 1
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='s'); bpy.ops.object.modifier_apply(modifier='sd')
    o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o

def vest(m, lv):
    """plate carrier on an anatomical torso shell (vest_body.py, from an MPFB human): plates are patches cut from the
    shell itself so they follow the chest exactly; pouches, buckles and the badge sit on ray-cast surface points"""
    bpy.ops.wm.obj_import(filepath=VEST_SHELL); o = bpy.context.selected_objects[0]; o.name = 'Carrier'
    bpy.context.view_layer.objects.active = o; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)  # importer leaves a 90° X rotation
    o.data.materials.clear(); o.data.materials.append(m['olive']); bpy.context.view_layer.objects.active = o; bpy.ops.object.shade_smooth()
    H = o.dimensions.z; P = [o]
    plate_m = m['dark'] if lv < 3 else m['metal']

    def patch(name, test, thick, mt, off=0.0):
        me = o.data.copy(); p = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(p)
        bm = bmesh.new(); bm.from_mesh(me); bm.normal_update()
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not test(v.co, v.normal)], context='VERTS')
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if len(v.link_faces) < 2], context='VERTS')
        for v in bm.verts: v.co += v.normal * off
        bm.to_mesh(me); bm.free(); me.materials.clear(); me.materials.append(mt)
        s = p.modifiers.new('s', 'SOLIDIFY'); s.thickness = thick; s.offset = 1
        b = p.modifiers.new('b', 'BEVEL'); b.width = 0.004; b.segments = 2; b.limit_method = 'ANGLE'
        bpy.context.view_layer.objects.active = p
        for n in ('s', 'b'): bpy.ops.object.modifier_apply(modifier=n)
        bpy.ops.object.shade_smooth(); return p

    def conform(name, w, h, cx, cz, thick, mt, side=-1, off=0.006, cut=0.0):
        """plate panel (grid, optional shooter's-cut top corners) projected onto the shell along Y: crisp edges that
        follow the body; where the shell is open (arm-holes, neck) the panel continues flat from the last hit"""
        me = bpy.data.meshes.new(name); bm = bmesh.new()
        bmesh.ops.create_grid(bm, x_segments=22, y_segments=22, size=0.5)
        for v in bm.verts:
            u, t = v.co.x, v.co.y + 0.5                               # u -0.5..0.5 across, t 0 (bottom)..1 (top)
            k = 1.0 - cut * max(0.0, (t - 0.62) / 0.38)                # top corners taper inwards
            v.co = V((cx + u * w * k, 0, cz + (t - 0.5) * h))
        bm.to_mesh(me); bm.free(); p = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(p)
        for v in p.data.vertices:
            x = v.co.x
            for _ in range(12):
                ok, hit, nrm, _ = o.ray_cast(V((x, side * 1.0, v.co.z)), V((0, -side, 0)))
                if ok: break
                x = cx + (x - cx) * 0.85
            if ok: v.co = V((v.co.x, hit.y + side * off, v.co.z))
        if side > 0: me.flip_normals()
        so = p.modifiers.new('so', 'SOLIDIFY'); so.thickness = thick; so.offset = 1
        bv = p.modifiers.new('bv', 'BEVEL'); bv.width = min(0.004, thick / 3); bv.segments = 2; bv.limit_method = 'ANGLE'
        bpy.context.view_layer.objects.active = p
        for n in ('so', 'bv'): bpy.ops.object.modifier_apply(modifier=n)
        p.data.materials.append(mt); bpy.ops.object.shade_smooth(); return p

    def surf(x, z, side=-1):
        """point + normal on the outer surface, looking from the front (side=-1) or back (+1)"""
        ok, loc, nrm, _ = o.ray_cast(V((x, side * 1.0, z)), V((0, -side, 0)))
        return (loc, nrm) if ok else (V((x, side * 0.15, z)), V((0, side, 0)))

    def stick(name, size, x, z, mt, side=-1, bevel=0.008):
        loc, n = surf(x, z, side)
        tilt = math.atan2(n.z, -side * n.y)
        return block(name, size, tuple(loc + n * (size[1] / 2 - 0.004)), mt, bevel=bevel, rot=(side * -tilt, 0, 0))

    out = lambda c, n: n.x * c.x + n.y * c.y > 0          # outer layer of the solidified shell only
    front = lambda c, n: out(c, n) and c.y < 0 and n.y < -0.35
    back = lambda c, n: out(c, n) and c.y > 0 and n.y > 0.35
    # chest plate(s): L1 one plate, L2 + abdomen plate, L3 + side plates and a raised collar
    P.append(conform('ChestPlate', 0.24, H * 0.3, 0.0, H * 0.66, 0.018, plate_m, cut=0.4))
    P.append(conform('BackPlate', 0.26, H * 0.5, 0.0, H * 0.58, 0.016, plate_m, side=1, cut=0.35))
    if lv >= 2: P.append(conform('AbPlate', 0.2, H * 0.15, 0.0, H * 0.41, 0.016, plate_m))
    # cummerbund band and webbing rows (thin raised strips that follow the body)
    P.append(patch('Cummerbund', lambda c, n: out(c, n) and c.z < H * 0.2, 0.012, m['fabric'], 0.004))
    for k in range(3 if lv < 3 else 2):
        z0 = H * (0.56 + k * 0.1) if lv == 1 else H * (0.6 + k * 0.1)
        P.append(conform(f'Molle{k}', 0.22 - k * 0.02, 0.012, 0.0, z0, 0.006, m['dark'], off=0.026))
    for i, x in enumerate((-0.085, 0.0, 0.085)):  # magazine pouches on the belly
        P += [stick(f'Pouch{i}', (0.072, 0.045, 0.1), x, H * 0.2, m['fabric']), stick(f'PouchLid{i}', (0.076, 0.05, 0.024), x, H * 0.29, m['olive'])]
    for sx in (-1, 1):
        # padded shoulder strap: a flat ribbon arching from the front panel's top over the shoulder to the back panel
        xs = sx * 0.1
        band = [v.co for v in o.data.vertices if abs(v.co.x - xs) < 0.012]
        f = max((c for c in band if c.y < 0), key=lambda c: c.z); bk = max((c for c in band if c.y > 0), key=lambda c: c.z)
        peak = max(f.z, bk.z) + 0.035
        cu = bpy.data.curves.new('strap', 'CURVE'); cu.dimensions = '3D'; cu.extrude = 0.024; cu.bevel_depth = 0.006; cu.bevel_resolution = 2
        sp = cu.splines.new('BEZIER'); sp.bezier_points.add(2)
        for bp, co in zip(sp.bezier_points, [(xs, f.y + 0.004, f.z - 0.03), (xs, (f.y + bk.y) / 2, peak), (xs, bk.y - 0.004, bk.z - 0.03)]):
            bp.co = co; bp.handle_left_type = bp.handle_right_type = 'AUTO'
        so = bpy.data.objects.new('Strap', cu); bpy.context.collection.objects.link(so); so.data.materials.append(m['dark'])
        bpy.context.view_layer.objects.active = so; bpy.ops.object.select_all(action='DESELECT'); so.select_set(True); bpy.ops.object.convert(target='MESH')
        so = bpy.context.active_object; bpy.ops.object.shade_smooth(); P.append(so)
        P += [stick('Buckle', (0.034, 0.016, 0.03), xs, f.z - 0.05, m['metal'], bevel=0.004),
              stick('Radio', (0.05, 0.04, 0.08), sx * 0.14, H * 0.46, m['dark'] if sx < 0 else m['fabric'])]
        if lv >= 2:  # shoulder pad: a thicker, wider ribbon over the strap
            cu2 = cu.copy(); cu2.extrude = 0.034; cu2.bevel_depth = 0.012
            for bp in cu2.splines[0].bezier_points: bp.co.z += 0.006
            po = bpy.data.objects.new('ShoulderPad', cu2); bpy.context.collection.objects.link(po); po.data.materials.clear(); po.data.materials.append(m['olive'] if lv < 3 else plate_m)
            bpy.ops.object.select_all(action='DESELECT'); po.select_set(True); bpy.context.view_layer.objects.active = po; bpy.ops.object.convert(target='MESH')
            bpy.ops.object.shade_smooth(); P.append(bpy.context.active_object)
    P += [stick('Badge', (0.12, 0.012, 0.018), 0.0, H * 0.82 if lv == 1 else H * 0.8, m['glow'], bevel=0.003)]
    if lv == 3: P += [stick('Core', (0.05, 0.014, 0.05), 0.0, H * 0.66, m['glow'], bevel=0.008)]
    return P

def helmet(m, lv):
    """tactical helmet: shell cut high at the ears, side rails, ear cups, neck guard, curved front visor"""
    hm = m['olive'] if lv < 3 else m['dark']
    P = [shell('Shell', 0.13, (0, 0, 0.1), hm, lambda c: c.z > -0.05 - (0.35 if c.y > 0.3 else 0) and not (abs(c.x) > 0.75 and c.z < 0.25 and c.y < 0.2), (1.0, 1.12, 1.0), 0.014)]
    P += [shell('Brim', 0.134, (0, 0, 0.1), hm, lambda c: -0.08 < c.z < 0.02 and c.y < 0.1, (1.0, 1.12, 1.0), 0.008)]
    vm = m['glass'] if lv == 1 else m['screen']
    P += [shell('Visor', 0.145, (0, -0.004, 0.09), vm, lambda c: c.y < -0.5 and 0.0 < c.z < 0.42, (1.0, 1.15, 1.0), 0.006)]
    for sx in (-1, 1):
        P += [block('Rail', (0.014, 0.12, 0.022), (sx * 0.117, 0.01, 0.155), m['metal'], bevel=0.004, rot=(0, sx * math.radians(-22), 0)),
              tube('EarCup', 0.042, 0.032, (sx * 0.128, 0.02, 0.06), m['dark'], axis='X', bevel=0.008),
              block('Band', (0.012, 0.025, 0.09), (sx * 0.122, 0.02, 0.12), m['dark'], bevel=0.004)]
    P += [block('NVG_Mount', (0.04, 0.02, 0.04), (0, -0.14, 0.17), m['metal'], bevel=0.006), sph('Lamp', 0.011, (0.128, -0.05, 0.165), m['glow'], seg=16)]
    if lv >= 2: P += [block('Sensor', (0.03, 0.04, 0.02), (0, 0.06, 0.235), m['dark'], bevel=0.006), sph('SensorEye', 0.006, (0, 0.04, 0.245), m['glow'], seg=12)]
    if lv == 3: P += [block('Fin', (0.016, 0.16, 0.022), (0, 0.03, 0.24), m['glow'], bevel=0.007)]
    return P

def build(iid):
    bpy.ops.wm.read_factory_settings(use_empty=True); m = M(); P = []
    if iid == 'medkit':
        P += [block('Case', (0.3, 0.1, 0.22), (0, 0, 0.11), m['white'], bevel=0.02), block('Lid', (0.304, 0.104, 0.03), (0, 0, 0.2), m['white'], bevel=0.012),
              block('CrossV', (0.04, 0.006, 0.12), (0, -0.053, 0.11), m['red'], bevel=0.004), block('CrossH', (0.12, 0.006, 0.04), (0, -0.053, 0.11), m['red'], bevel=0.004),
              block('LatchL', (0.03, 0.012, 0.03), (-0.1, -0.055, 0.19), m['dark'], bevel=0.004), block('LatchR', (0.03, 0.012, 0.03), (0.1, -0.055, 0.19), m['dark'], bevel=0.004)]
        h = ring('Handle', 0.05, 0.008, (0, 0, 0.24), m['dark'], axis='Y'); h.scale = (1.4, 1, 0.8); P.append(h)
    elif iid == 'energy':
        P += [tube('Can', 0.033, 0.12, (0, 0, 0.06), m['dark'], axis='Z', verts=48), tube('Band', 0.0335, 0.045, (0, 0, 0.065), m['glow'], axis='Z', verts=48),
              tube('Top', 0.03, 0.006, (0, 0, 0.123), m['metal'], axis='Z', verts=48), ring('Rim', 0.03, 0.003, (0, 0, 0.126), m['metal'], axis='Z'),
              block('Tab', (0.012, 0.022, 0.002), (0, 0.008, 0.128), m['metal'], bevel=0.001)]
    elif iid == 'emp':
        P += [sph('Shell', 0.04, (0, 0, 0.05), m['dark'], (1, 1, 1.2))]
        P += [ring(f'Rib{k}', 0.0405, 0.0035, (0, 0, 0.05), m['glow'], axis='Z') for k in range(1)]
        for k in range(3):
            r = ring(f'Band{k}', 0.041, 0.003, (0, 0, 0.05), m['metal'], axis='X'); r.rotation_euler = (0, 0, k * math.pi / 3); r.scale = (1, 1, 1.2); P.append(r)
        P += [tube('Cap', 0.016, 0.02, (0, 0, 0.104), m['metal'], axis='Z'), ring('Pin', 0.012, 0.0025, (0.018, 0, 0.11), m['metal'], axis='Y'),
              block('Lever', (0.008, 0.012, 0.06), (0.03, 0, 0.08), m['metal'], bevel=0.002, rot=(0, math.radians(-10), 0))]
    elif iid == 'scanner':
        P += [block('Body', (0.08, 0.035, 0.15), (0, 0, 0.075), m['dark'], bevel=0.012), block('Screen', (0.064, 0.004, 0.07), (0, -0.0185, 0.1), m['screen'], bevel=0.003),
              block('Grip', (0.06, 0.04, 0.06), (0, 0.002, 0.02), m['fabric'], bevel=0.012), tube('Antenna', 0.004, 0.06, (0.028, 0, 0.18), m['metal'], axis='Z'),
              sph('Tip', 0.007, (0.028, 0, 0.212), m['glow']), block('Button', (0.02, 0.006, 0.01), (0, -0.02, 0.045), m['glow'], bevel=0.002)]
    elif iid == 'flashlight':
        P += [tube('Body', 0.016, 0.16, (0, 0.03, 0.02), m['dark']), tube('Head', 0.026, 0.05, (0, -0.075, 0.02), m['metal'], r2=0.018),
              tube('Lens', 0.024, 0.004, (0, -0.1, 0.02), m['glow']), block('Switch', (0.008, 0.02, 0.006), (0, 0.0, 0.037), m['red'], bevel=0.002)]
        P += [ring(f'Knurl{k}', 0.0165, 0.0018, (0, 0.06 + k * 0.012, 0.02), m['metal']) for k in range(4)]
    elif iid == 'decoder':
        P += [block('Body', (0.14, 0.09, 0.025), (0, 0, 0.0125), m['dark'], bevel=0.008), block('Screen', (0.11, 0.035, 0.003), (0, -0.018, 0.026), m['screen'], bevel=0.002)]
        for i in range(4):
            for j in range(2): P.append(block(f'Key{i}{j}', (0.02, 0.012, 0.005), (-0.033 + i * 0.022, 0.018 + j * 0.016, 0.026), m['glow'] if (i + j) % 3 == 0 else m['metal'], bevel=0.002))
        P += [block('Port', (0.02, 0.01, 0.01), (0.07, 0.03, 0.012), m['metal'], bevel=0.002)]
    elif iid == 'lockpick':
        P += [block('Body', (0.03, 0.09, 0.012), (0, 0.02, 0.006), m['dark'], bevel=0.004), block('Glow', (0.02, 0.05, 0.003), (0, 0.02, 0.0125), m['glow'], bevel=0.001)]
        P += [block(f'Prong{k}', (0.004, 0.05, 0.003), (-0.009 + k * 0.009, -0.045, 0.006), m['metal'], bevel=0.001) for k in range(3)]
    elif iid == 'compass':
        P += [tube('Case', 0.05, 0.016, (0, 0, 0.008), m['gold'], axis='Z', verts=64), tube('Face', 0.044, 0.002, (0, 0, 0.0165), m['white'], axis='Z', verts=64),
              block('NeedleN', (0.006, 0.04, 0.002), (0, -0.018, 0.019), m['red'], bevel=0.001, taper=(0.1, 1)), block('NeedleS', (0.006, 0.04, 0.002), (0, 0.018, 0.019), m['dark'], bevel=0.001),
              sph('Pivot', 0.004, (0, 0, 0.02), m['gold'], seg=16), tube('Glass', 0.045, 0.004, (0, 0, 0.021), m['glass'], axis='Z', verts=64), ring('Loop', 0.01, 0.0025, (0, 0.056, 0.008), m['gold'], axis='X')]
    elif iid == 'backpack':
        P += [block('Bag', (0.3, 0.16, 0.42), (0, 0, 0.21), m['fabric'], bevel=0.05), block('Pocket', (0.22, 0.06, 0.16), (0, -0.1, 0.14), m['fabric'], bevel=0.03),
              block('Zip', (0.2, 0.004, 0.006), (0, -0.131, 0.21), m['glow'], bevel=0.001), block('Flap', (0.3, 0.17, 0.06), (0, 0.0, 0.42), m['olive'], bevel=0.025),
              block('StrapL', (0.04, 0.02, 0.36), (-0.08, 0.09, 0.22), m['dark'], bevel=0.008), block('StrapR', (0.04, 0.02, 0.36), (0.08, 0.09, 0.22), m['dark'], bevel=0.008)]
    elif iid.startswith('vest'):
        lv = int(iid[-1])
        P += vest(m, lv)
    elif iid.startswith('helmet'):
        lv = int(iid[-1])
        P += helmet(m, lv)
    elif iid == 'shield_cell':
        bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.07, depth=0.03, location=(0, 0, 0.015)); c = bpy.context.active_object; c.data.materials.append(m['dark']); shade(c, 0.006); P.append(c)
        bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.055, depth=0.034, location=(0, 0, 0.015)); g = bpy.context.active_object; g.data.materials.append(m['glow']); shade(g, 0.004); P.append(g)
    # ---- evidence ----
    elif iid == 'ev_bracelet':
        P += [ring('Band', 0.04, 0.009, (0, 0, 0.01), m['white'], axis='Z'), ring('Glow', 0.04, 0.0035, (0, 0, 0.019), m['pink'], axis='Z'), block('Face', (0.03, 0.012, 0.03), (0, -0.04, 0.012), m['screen'], bevel=0.006, rot=(math.radians(90), 0, 0))]
    elif iid == 'ev_phone':
        P += [block('Phone', (0.075, 0.155, 0.009), (0, 0, 0.0045), m['dark'], bevel=0.008), block('Screen', (0.068, 0.145, 0.002), (0, 0, 0.0095), m['screen'], bevel=0.004),
              block('Msg', (0.05, 0.022, 0.0015), (-0.004, -0.03, 0.0108), m['red'], bevel=0.003), block('Cam', (0.018, 0.018, 0.003), (0.02, 0.06, 0.011), m['metal'], bevel=0.003)]
    elif iid == 'ev_usb':
        P += [block('Body', (0.02, 0.055, 0.009), (0, 0.01, 0.0045), m['red'], bevel=0.003), block('Plug', (0.013, 0.015, 0.005), (0, -0.025, 0.0045), m['metal'], bevel=0.001), block('Led', (0.004, 0.004, 0.002), (0, 0.025, 0.0095), m['glow'])]
    elif iid == 'ev_keycard':
        P += [block('Card', (0.086, 0.054, 0.002), (0, 0, 0.001), m['white'], bevel=0.0008), block('Chip', (0.012, 0.01, 0.0006), (-0.025, 0.005, 0.0022), m['gold']), block('Stripe', (0.086, 0.01, 0.0005), (0, -0.018, 0.0022), m['glow'])]
    elif iid == 'ev_qr':
        P += [block('Sticker', (0.08, 0.08, 0.002), (0, 0, 0.001), m['white'], bevel=0.0008)]
        import random as _r; _r.seed(4)
        for i in range(7):
            for j in range(7):
                if _r.random() < 0.5 or (i < 2 and j < 2) or (i > 4 and j < 2) or (i < 2 and j > 4): P.append(block(f'q{i}{j}', (0.009, 0.009, 0.0008), (-0.028 + i * 0.0094, -0.028 + j * 0.0094, 0.0022), m['dark']))
    elif iid == 'ev_chip':
        P += [block('Board', (0.06, 0.04, 0.003), (0, 0, 0.0015), m['olive'], bevel=0.0008), block('Die', (0.02, 0.02, 0.004), (0, 0, 0.005), m['dark'], bevel=0.001), block('Mark', (0.008, 0.008, 0.001), (0, 0, 0.0075), m['red'])]
        P += [block(f'Pin{k}', (0.002, 0.006, 0.001), (-0.009 + k * 0.006, 0.013, 0.0035), m['gold']) for k in range(4)]
    elif iid == 'ev_router':
        P += [block('Box', (0.16, 0.11, 0.03), (0, 0, 0.015), m['dark'], bevel=0.008)]
        P += [tube(f'Ant{k}', 0.004, 0.09, (-0.05 + k * 0.05, 0.05, 0.075), m['dark'], axis='Z') for k in range(3)]
        P += [block(f'Led{k}', (0.006, 0.003, 0.004), (-0.05 + k * 0.016, -0.056, 0.02), m['red'] if k % 2 else m['glow']) for k in range(6)]
    elif iid == 'ev_recorder':
        P += [block('Body', (0.04, 0.1, 0.014), (0, 0, 0.007), m['metal'], bevel=0.005), block('Grill', (0.03, 0.025, 0.002), (0, -0.03, 0.0145), m['dark'], bevel=0.001), block('Rec', (0.008, 0.008, 0.002), (0, 0.02, 0.0145), m['red'], bevel=0.002)]
    elif iid == 'ev_photo':
        P += [block('Photo', (0.1, 0.075, 0.0015), (0, 0, 0.001), m['white'], bevel=0.0005), block('Image', (0.088, 0.055, 0.0006), (0, 0.004, 0.0018), m['screen'])]
    elif iid == 'ev_token':
        P += [tube('Coin', 0.03, 0.005, (0, 0, 0.0025), m['dark'], axis='Z', verts=64), ring('Rim', 0.03, 0.002, (0, 0, 0.005), m['red'], axis='Z')]
        P += [sph('Mask', 0.018, (0, 0, 0.006), m['white'], (1, 1.3, 0.25))]
    # ---- companion care (food and toys for the robot helpers) ----
    elif iid in PET:
        P += pet(iid, m)
    return join(P, iid)

PET = ['snack_cookie', 'snack_berry', 'snack_fish', 'snack_battery', 'toy_ball', 'toy_yarn', 'toy_laser', 'toy_disc', 'toy_mouse']
def pet(iid, m):
    import random as _r; _r.seed(sum(map(ord, iid)))
    brown = mat('IT_Cookie', hexc('#b9824a'), rough=0.8); choc = mat('IT_Choc', hexc('#3b2316'), rough=0.5)
    berry = mat('IT_Berry', hexc('#c0182c'), rough=0.18, clearcoat=0.8); leaf = mat('IT_Leaf', hexc('#2f8f3a'), rough=0.55)
    amber = mat('IT_Amber', hexc('#fbbf24'), rough=0.3, emit=hexc('#fbbf24'), emit_strength=4)
    P = []
    if iid == 'snack_cookie':
        P.append(tube('Cookie', 0.045, 0.014, (0, 0, 0.007), brown, axis='Z', verts=64, bevel=0.005))
        for k in range(9):
            a = _r.random() * 6.283; r = 0.008 + _r.random() * 0.03
            P.append(sph(f'Chip{k}', 0.0045 + _r.random() * 0.002, (math.cos(a) * r, math.sin(a) * r, 0.0145), choc, (1, 1, 0.6), seg=12))
        P.append(block('Bolt1', (0.008, 0.026, 0.002), (-0.004, 0.008, 0.0152), amber, bevel=0.001, rot=(0, 0, math.radians(-25))))
        P.append(block('Bolt2', (0.008, 0.026, 0.002), (0.004, -0.010, 0.0152), amber, bevel=0.001, rot=(0, 0, math.radians(-25))))
    elif iid == 'snack_berry':
        for k, (x, y, z) in enumerate([(0, 0, 0.022), (0.026, 0.006, 0.02), (-0.02, 0.016, 0.019), (0.006, -0.024, 0.018), (0.012, 0.012, 0.042)]):
            P.append(sph(f'Berry{k}', 0.02, (x, y, z), berry, (1, 1, 1.12), seg=32))
            for s in range(6):
                a = s * 1.047 + k; P.append(sph(f'Seed{k}{s}', 0.0018, (x + math.cos(a) * 0.0185, y + math.sin(a) * 0.0185, z + 0.004), amber, seg=8))
        for k in range(4):
            l = sph(f'Leaf{k}', 0.012, (0.012 + math.cos(k * 1.57) * 0.012, 0.012 + math.sin(k * 1.57) * 0.012, 0.06), leaf, (1.4, 0.55, 0.12), seg=24); l.rotation_euler = (0, math.radians(-20), k * 1.57); P.append(l)
        P.append(tube('Stem', 0.003, 0.03, (0.012, 0.012, 0.072), leaf, axis='Z'))
    elif iid == 'snack_fish':
        P += [sph('Body', 0.03, (0, 0, 0.03), m['metal'], (1, 2.2, 1)), sph('Belly', 0.026, (0, 0.004, 0.024), m['glow'], (0.85, 1.9, 0.8)),
              block('Tail', (0.004, 0.05, 0.05), (0, 0.085, 0.03), m['glow'], bevel=0.002, taper=(1, 2.0)), block('Fin', (0.004, 0.04, 0.025), (0, 0.0, 0.062), m['glow'], bevel=0.002, taper=(1, 0.3)),
              sph('EyeL', 0.006, (-0.022, -0.045, 0.038), m['dark'], seg=12), sph('EyeR', 0.006, (0.022, -0.045, 0.038), m['dark'], seg=12)]
        P += [ring(f'Scale{k}', 0.028 - abs(k - 1.5) * 0.003, 0.0016, (0, -0.02 + k * 0.018, 0.03), m['dark'], axis='Y') for k in range(4)]
    elif iid == 'snack_battery':
        P += [tube('Cell', 0.022, 0.09, (0, 0, 0.045), m['gold'], axis='Z', verts=48), tube('Band', 0.0225, 0.03, (0, 0, 0.05), m['dark'], axis='Z', verts=48),
              tube('Plus', 0.009, 0.008, (0, 0, 0.094), m['metal'], axis='Z'), ring('Rim', 0.021, 0.0025, (0, 0, 0.09), m['metal'], axis='Z')]
        P += [block(f'Bar{k}', (0.006, 0.002, 0.012), (-0.009 + k * 0.009, -0.0225, 0.05), amber, bevel=0.001) for k in range(3)]
    elif iid == 'toy_ball':
        P += [sph('Ball', 0.05, (0, 0, 0.05), m['dark'], seg=64), ring('SeamA', 0.0503, 0.003, (0, 0, 0.05), m['glow'], axis='Z'),
              ring('SeamB', 0.0503, 0.003, (0, 0, 0.05), m['pink'], axis='X'), ring('SeamC', 0.0503, 0.003, (0, 0, 0.05), m['glow'], axis='Y')]
    elif iid == 'toy_yarn':
        P.append(sph('Core', 0.042, (0, 0, 0.044), m['pink'], seg=48))
        for k in range(14):
            r = ring(f'Wrap{k}', 0.043, 0.0022, (0, 0, 0.044), m['pink'], axis='Z'); r.rotation_euler = (_r.random() * 3.14, _r.random() * 3.14, _r.random() * 3.14); P.append(r)
        bpy.ops.curve.primitive_bezier_curve_add(location=(0, 0, 0)); cu = bpy.context.active_object
        pts = cu.data.splines[0].bezier_points
        pts[0].co = (0.03, -0.02, 0.012); pts[0].handle_left = (0.02, -0.01, 0.02); pts[0].handle_right = (0.05, -0.04, 0.0)
        pts[1].co = (0.11, -0.03, 0.003); pts[1].handle_left = (0.08, -0.07, 0.003); pts[1].handle_right = (0.14, 0.0, 0.003)
        cu.data.bevel_depth = 0.0025; cu.data.bevel_resolution = 3; cu.data.materials.append(m['pink']); bpy.ops.object.convert(target='MESH'); P.append(bpy.context.active_object)
    elif iid == 'toy_laser':
        P += [tube('Body', 0.009, 0.12, (0, 0, 0.01), m['metal'], verts=32), tube('Grip', 0.0095, 0.05, (0, 0.025, 0.01), m['dark'], verts=32),
              tube('Tip', 0.009, 0.012, (0, -0.066, 0.01), m['dark'], r2=0.006), sph('Lens', 0.0045, (0, -0.073, 0.01), mat('IT_Laser', hexc('#ff2244'), emit=hexc('#ff2244'), emit_strength=8), seg=16),
              block('Btn', (0.006, 0.012, 0.004), (0, -0.02, 0.019), m['red'], bevel=0.0015), block('Clip', (0.004, 0.05, 0.003), (0, 0.02, 0.021), m['metal'], bevel=0.001)]
    elif iid == 'toy_disc':
        P += [tube('Disc', 0.1, 0.012, (0, 0, 0.012), m['white'], axis='Z', verts=96, r2=0.088), ring('Rim', 0.098, 0.006, (0, 0, 0.008), m['glow'], axis='Z'),
              tube('Hub', 0.03, 0.004, (0, 0, 0.019), m['dark'], axis='Z', verts=64), ring('HubGlow', 0.03, 0.002, (0, 0, 0.021), m['pink'], axis='Z')]
        P += [block(f'Stripe{k}', (0.05, 0.006, 0.002), (math.cos(k * 1.257) * 0.06, math.sin(k * 1.257) * 0.06, 0.0185), m['glow'], bevel=0.001, rot=(0, 0, k * 1.257)) for k in range(5)]
    elif iid == 'toy_mouse':
        holo = mat('IT_Holo', hexc('#67e8f9'), rough=0.05, emit=hexc('#22d3ee'), emit_strength=1.6, alpha=0.55)
        P += [sph('Body', 0.03, (0, 0, 0.026), holo, (0.8, 1.35, 0.75)), sph('Head', 0.02, (0, -0.042, 0.03), holo, (0.9, 1.1, 0.85)),
              sph('EarL', 0.011, (-0.014, -0.045, 0.05), holo, (1, 0.35, 1), seg=16), sph('EarR', 0.011, (0.014, -0.045, 0.05), holo, (1, 0.35, 1), seg=16),
              sph('Nose', 0.004, (0, -0.064, 0.029), m['pink'], seg=10), sph('EyeL', 0.003, (-0.009, -0.058, 0.036), m['dark'], seg=8), sph('EyeR', 0.003, (0.009, -0.058, 0.036), m['dark'], seg=8),
              tube('Base', 0.032, 0.004, (0, 0.0, 0.002), m['dark'], axis='Z', verts=48), ring('BaseGlow', 0.032, 0.0018, (0, 0, 0.004), m['glow'], axis='Z'),
              ring('Tail', 0.025, 0.0022, (0, 0.06, 0.012), holo, axis='X')]
    return P

ITEMS = ['medkit', 'energy', 'emp', 'scanner', 'flashlight', 'decoder', 'lockpick', 'compass', 'backpack', 'vest1', 'vest2', 'vest3', 'helmet1', 'helmet2', 'helmet3', 'shield_cell',
         'ev_bracelet', 'ev_phone', 'ev_usb', 'ev_keycard', 'ev_qr', 'ev_chip', 'ev_router', 'ev_recorder', 'ev_photo', 'ev_token'] + PET
for iid in ITEMS:
    if only and iid not in only.split(','): continue
    o = build(iid)
    bb = [o.matrix_world @ V(c) for c in o.bound_box]; ctr = sum(bb, V()) / 8; L = max(o.dimensions)
    if icons_dir: icon_render(os.path.join(icons_dir, f'item-{iid}.png'), target=tuple(ctr), dist=L * 1.8 + 0.015, azim=(-28 if iid[:4] in ('vest', 'helm') else -35), elev=28, lens=55)
    if models_dir: bpy.ops.export_scene.gltf(filepath=os.path.abspath(os.path.join(models_dir, f'item-{iid}.glb')), export_format='GLB', export_yup=True, export_apply=True)
    print('item', iid, len(o.data.polygons))
print('ITEMS done')
