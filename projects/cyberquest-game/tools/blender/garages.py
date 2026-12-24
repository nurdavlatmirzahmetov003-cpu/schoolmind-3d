# Fast-travel garages (M5): three exterior variants of the detectives' garage that stand at street ends around the
# district (fast-travel points on the holo-map later). Hard-surface: bevelled concrete shell with panel seams, a recessed
# roll-up door with real slats, neon door frame, hazard-striped pillars, Kazakh 3D signage, roof AC units with fans,
# antenna and dish, wall lamps, concrete apron with painted bay lines and glowing bollards.
# Front faces -Y in Blender (= +Z in the game). Glowing parts use material "GAR_Glow" (tinted per variant).
# blender -b -P tools/blender/garages.py -- <models_dir> <preview_dir>
import bpy, math, os, sys
sys.path.append(os.path.dirname(__file__))
from common import args, mat, hexc, preview
from hardsurface import block, tube, ring, groove, cutter, join

a = args() + [None, None]
models_dir, prev_dir = a[0], a[1]
FONT = 'C:/Windows/Fonts/arialbd.ttf'
VARIANTS = [('garage-ft2', '#22d3ee', '2', 'ОҢТҮСТІК'), ('garage-ft3', '#f472b6', '3', 'ШЫҒЫС'), ('garage-ft4', '#fbbf24', '4', 'БАТЫС')]

def text3d(s, loc, size, depth, m, align='CENTER'):
    cu = bpy.data.curves.new('txt', 'FONT'); cu.body = s; cu.size = size; cu.extrude = depth; cu.align_x = align; cu.align_y = 'CENTER'
    cu.bevel_depth = depth * 0.25; cu.bevel_resolution = 1
    try: cu.font = bpy.data.fonts.load(FONT)
    except Exception: pass
    o = bpy.data.objects.new('Text', cu); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_euler = (math.radians(90), 0, 0)
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.convert(target='MESH')
    o = bpy.context.active_object; o.data.materials.clear(); o.data.materials.append(m); return o

def build(gid, col, num, side, k):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    M = dict(conc=mat('GAR_Concrete', hexc('#5b6270'), rough=0.85), dark=mat('GAR_Metal', hexc('#262b35'), rough=0.4, metal=0.85),
             door=mat('GAR_Door', hexc('#3a4150'), rough=0.45, metal=0.7), glow=mat('GAR_Glow', hexc(col), rough=0.3, emit=hexc(col), emit_strength=8),
             yellow=mat('GAR_Hazard', hexc('#f2c230'), rough=0.5), black=mat('GAR_Black', hexc('#111318'), rough=0.6),
             glass=mat('GAR_Glass', hexc('#0e2a3a'), rough=0.05, metal=0.3, emit=hexc('#7dd3fc'), emit_strength=0.6), white=mat('GAR_Lamp', hexc('#fff4dd'), rough=0.2, emit=hexc('#fff1d6'), emit_strength=10),
             apron=mat('GAR_Apron', hexc('#3b404a'), rough=0.9), paint=mat('GAR_Paint', hexc('#d8dde6'), rough=0.6))
    W, D, H = 12.0, 10.0, 5.6; P = []
    shell = block('Shell', (W, D, H), (0, D / 2, H / 2), M['conc'], bevel=0.12)
    cuts = [cutter((7.6, 1.2, 4.6), (0, -0.2, 2.3))]                         # door recess
    cuts += [cutter((0.06, 0.08, H - 0.6), (x, -0.02, H / 2)) for x in (-4.8, 4.8)]            # front panel seams
    cuts += [cutter((0.08, 0.06, H - 0.6), (sx * W / 2, y, H / 2)) for sx in (-1, 1) for y in (2.5, 5.0, 7.5)]  # side seams
    cuts += [cutter((W + 0.2, 0.06, 0.06), (0, D / 2, z)) for z in (1.6, 3.4)]                   # horizontal seams (sides)
    groove(shell, cuts); P.append(shell)
    # roll-up door: slats with grooves, bottom rail, guide rails
    door = block('Door', (7.4, 0.12, 4.4), (0, 0.35, 2.2), M['door'], bevel=0.02)
    groove(door, [cutter((7.5, 0.05, 0.035), (0, 0.29, 0.25 + i * 0.28)) for i in range(15)]); P.append(door)
    P += [block('DoorRail', (7.4, 0.2, 0.12), (0, 0.32, 0.06), M['dark'], bevel=0.02), block('DoorBox', (7.9, 0.5, 0.45), (0, 0.15, 4.62), M['dark'], bevel=0.05)]
    P += [block(f'Guide{sx}', (0.16, 0.25, 4.4), (sx * 3.78, 0.3, 2.2), M['dark'], bevel=0.02) for sx in (-1, 1)]
    # neon frame round the door opening
    P += [block('NeonTop', (7.9, 0.08, 0.08), (0, -0.62, 4.68), M['glow'], bevel=0.03)] + [block(f'NeonSide{sx}', (0.08, 0.08, 4.6), (sx * 3.95, -0.62, 2.3), M['glow'], bevel=0.03) for sx in (-1, 1)]
    # hazard-striped pillars either side of the door
    for sx in (-1, 1):
        P.append(block('Pillar', (0.7, 0.5, 4.8), (sx * 4.3, -0.35, 2.4), M['dark'], bevel=0.05))
        for i in range(8):
            s = block('Stripe', (0.72, 0.52, 0.22), (sx * 4.3, -0.35, 0.3 + i * 0.55), M['yellow'] if i % 2 == 0 else M['black'], bevel=0.01)
            P.append(s)
    # sign board with number + Kazakh text
    P += [block('SignBoard', (6.4, 0.25, 1.0), (0, -0.25, H - 0.1), M['black'], bevel=0.05)]
    P += [text3d(f'ГАРАЖ №{num}', (-0.55, -0.4, H - 0.08), 0.55, 0.05, M['glow']), text3d(side, (2.25, -0.4, H - 0.12), 0.32, 0.04, M['paint'])]
    P += [tube('NumRing', 0.42, 0.08, (-2.55, -0.42, H - 0.1), M['glow'], axis='Y', verts=48), text3d(num, (-2.55, -0.48, H - 0.1), 0.5, 0.05, M['white'])]
    # pedestrian door with lit window + keypad
    P += [block('PedDoor', (1.0, 0.1, 2.2), (-5.2, -0.06, 1.1), M['door'], bevel=0.02), block('PedWin', (0.5, 0.04, 0.6), (-5.2, -0.12, 1.65), M['glass'], bevel=0.01),
          block('Keypad', (0.18, 0.06, 0.26), (-4.55, -0.06, 1.2), M['dark'], bevel=0.01), block('KeyLed', (0.12, 0.02, 0.04), (-4.55, -0.1, 1.28), M['glow'], bevel=0.005)]
    # wall lamps
    for x in (-5.2, 5.2):
        P += [block('LampArm', (0.08, 0.5, 0.08), (x, -0.25, 3.3), M['dark'], bevel=0.02), block('LampHood', (0.5, 0.35, 0.12), (x, -0.5, 3.25), M['dark'], bevel=0.03),
              block('LampLight', (0.42, 0.28, 0.03), (x, -0.5, 3.18), M['white'], bevel=0.01)]
    # roof: parapet, AC units with fan rings, antenna mast, dish
    P += [block(f'Parapet{i}', s, l, M['conc'], bevel=0.05) for i, (s, l) in enumerate([((W, 0.25, 0.5), (0, 0.12, H + 0.25)), ((W, 0.25, 0.5), (0, D - 0.12, H + 0.25)),
                                                                                         ((0.25, D, 0.5), (-W / 2 + 0.12, D / 2, H + 0.25)), ((0.25, D, 0.5), (W / 2 - 0.12, D / 2, H + 0.25))])]
    for i, (x, y) in enumerate([(-3.0, 6.0), (0.2, 7.2), (3.4, 5.6)][:2 + (k % 2)]):
        P += [block('AC', (1.6, 1.2, 0.8), (x, y, H + 0.4), M['paint'], bevel=0.06), ring('Fan', 0.42, 0.05, (x, y, H + 0.82), M['dark'], axis='Z'),
              tube('FanHub', 0.1, 0.06, (x, y, H + 0.8), M['dark'], axis='Z'), block('Grill', (1.5, 0.04, 0.5), (x, y - 0.62, H + 0.4), M['dark'], bevel=0.01)]
    P += [tube('Mast', 0.06, 3.2 + k * 0.6, (4.6, 8.4, H + 1.6 + k * 0.3), M['dark'], axis='Z'), tube('MastTip', 0.09, 0.2, (4.6, 8.4, H + 3.25 + k * 0.6), M['glow'], axis='Z')]
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.7, segments=32, ring_count=16, location=(-4.4, 8.2, H + 1.3)); dish = bpy.context.active_object
    import bmesh; bm = bmesh.new(); bm.from_mesh(dish.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > -0.25], context='VERTS'); bm.to_mesh(dish.data); bm.free()
    dish.rotation_euler = (math.radians(-120), 0, math.radians(30)); dish.data.materials.append(M['paint'])
    so = dish.modifiers.new('s', 'SOLIDIFY'); so.thickness = 0.04; bpy.context.view_layer.objects.active = dish; bpy.ops.object.modifier_apply(modifier='s'); bpy.ops.object.shade_smooth(); P.append(dish)
    P += [tube('DishPole', 0.05, 1.0, (-4.4, 8.2, H + 0.5), M['dark'], axis='Z')]
    # apron with bay lines + glowing bollards
    P += [block('Apron', (11.0, 6.0, 0.08), (0, -3.0, 0.04), M['apron'], bevel=0.03)]
    P += [block(f'Line{sx}', (0.14, 5.4, 0.012), (sx * 3.6, -3.0, 0.086), M['paint'], bevel=0.003) for sx in (-1, 1)]
    P += [block('Chevron', (2.0, 0.14, 0.012), (0, -5.4, 0.086), M['glow'], bevel=0.003)]
    for sx in (-1, 1):
        for y in (-1.8, -4.6):
            P += [tube('Bollard', 0.13, 0.9, (sx * 4.9, y, 0.45), M['dark'], axis='Z'), tube('BollardTop', 0.135, 0.12, (sx * 4.9, y, 0.84), M['glow'], axis='Z')]
    return join(P, gid)

for k, (gid, col, num, side) in enumerate(VARIANTS):
    g = build(gid, col, num, side, k)
    if prev_dir: preview(os.path.join(prev_dir, f'{gid}.png'), target=(0, 1.5, 2.8), dist=19, azim=-32, elev=14, size=720, lens=45)
    if models_dir: bpy.ops.export_scene.gltf(filepath=os.path.abspath(os.path.join(models_dir, f'{gid}.glb')), export_format='GLB', export_yup=True, export_apply=True)
    print('garage', gid, len(g.data.polygons))
print('GARAGES done')
