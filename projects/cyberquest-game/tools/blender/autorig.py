# Procedural humanoid rig for static Sketchfab characters (A20: Damir, Mira) — the same 19-bone «CQ» rig REN got
# (source-blender/work/story-assets/rig_ren.py), but landmarks are measured on the mesh instead of fixed numbers:
# the model is normalised to the target height (feet on 0, centred, facing -Y in Blender = +Z in glTF), arm bones run
# from the shoulder to the farthest fingertip vertex on each side, legs follow the mesh at knee height; vertices are
# weighted to their nearest bones (inverse distance^4, top 4) inside anatomical regions.
# blender -b -P tools/blender/autorig.py -- in.glb out.glb height [preview.png]
import bpy, sys, math, os
from mathutils import Vector, Matrix
argv = sys.argv[sys.argv.index('--') + 1:]
src, out, H = argv[0], argv[1], float(argv[2]); prev = argv[3] if len(argv) > 3 else None

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.abspath(src))
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in meshes:
    m = o.matrix_world.copy(); o.parent = None; o.matrix_world = Matrix.Identity(4); o.data.transform(m)
for o in list(bpy.context.scene.objects):
    if o.type != 'MESH': bpy.data.objects.remove(o, do_unlink=True)
# drop tiny helper meshes (stars, decals floating away from the body)
def verts(o): return [v.co for v in o.data.vertices]
allv = [p for o in meshes for p in verts(o)]
lo = Vector((min(p.x for p in allv), min(p.y for p in allv), min(p.z for p in allv))); hi = Vector((max(p.x for p in allv), max(p.y for p in allv), max(p.z for p in allv)))
s = H / (hi.z - lo.z); T = Matrix.Translation((-(lo.x + hi.x) / 2 * s, -(lo.y + hi.y) / 2 * s, -lo.z * s)) @ Matrix.Scale(s, 4)
for o in meshes: o.data.transform(T)
allv = [p for o in meshes for p in verts(o)]
# face -Y: the toes stick out in front of the ankles
low = [p for p in allv if p.z < 0.04 * H]; cy = sum(p.y for p in allv) / len(allv)
if low and sum(p.y for p in low) / len(low) > cy:
    R = Matrix.Rotation(math.pi, 4, 'Z')
    for o in meshes: o.data.transform(R)
    allv = [p for o in meshes for p in verts(o)]
def band(z0, z1): return [p for p in allv if z0 <= p.z <= z1]
def mid_y(z0, z1): b = band(z0, z1); return sum(p.y for p in b) / max(1, len(b))
yc = mid_y(0.70 * H, 0.82 * H)
# landmarks (fractions of height from a standing human; the arms and knees are measured)
hip_z, spine_z, chest_z, neck_z, head_z, top_z = 0.535 * H, 0.60 * H, 0.716 * H, 0.82 * H, 0.866 * H, 0.995 * H
sh_z, sh_x = 0.815 * H, 0.105 * H
def tip(side):
    cand = [p for p in band(0.45 * H, 0.95 * H) if p.x * side > sh_x]
    return max(cand, key=lambda p: p.x * side) if cand else Vector((side * 0.42 * H, yc, 0.6 * H))
def knee_x(side):
    b = [p for p in band(0.27 * H, 0.31 * H) if p.x * side > 0.01]
    return sum(p.x for p in b) / len(b) if b else side * 0.06 * H

arm = bpy.data.objects.new('CQRig', bpy.data.armatures.new('CQRig')); bpy.context.scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm; arm.select_set(True); bpy.ops.object.mode_set(mode='EDIT')
spec = [('CQHips', (0, yc, hip_z), (0, yc, spine_z), None), ('CQSpine', (0, yc, spine_z), (0, yc, chest_z), 'CQHips'),
        ('CQChest', (0, yc, chest_z), (0, yc, neck_z), 'CQSpine'), ('CQNeck', (0, yc, neck_z), (0, yc, head_z), 'CQChest'),
        ('CQHead', (0, yc, head_z), (0, yc, top_z), 'CQNeck')]
for side, sg in [('Left', 1), ('Right', -1)]:
    sh = Vector((sg * sh_x, yc, sh_z)); t = tip(sg); d = t - sh
    elbow, wrist, hand = sh + d * 0.47, sh + d * 0.84, sh + d * 0.97
    kx = knee_x(sg); hx = sg * 0.06 * H
    spec += [(f'CQ{side}Shoulder', (sg * 0.02 * H, yc, sh_z - 0.01 * H), tuple(sh), 'CQChest'), (f'CQ{side}UpperArm', tuple(sh), tuple(elbow), f'CQ{side}Shoulder'),
             (f'CQ{side}LowerArm', tuple(elbow), tuple(wrist), f'CQ{side}UpperArm'), (f'CQ{side}Hand', tuple(wrist), tuple(hand), f'CQ{side}LowerArm'),
             (f'CQ{side}UpperLeg', (hx, yc, hip_z), (kx, yc - 0.005 * H, 0.29 * H), 'CQHips'), (f'CQ{side}LowerLeg', (kx, yc - 0.005 * H, 0.29 * H), (kx, yc + 0.01 * H, 0.06 * H), f'CQ{side}UpperLeg'),
             (f'CQ{side}Foot', (kx, yc + 0.01 * H, 0.06 * H), (kx, yc - 0.085 * H, 0.025 * H), f'CQ{side}LowerLeg')]
for name, h, tl, par in spec:
    b = arm.data.edit_bones.new(name); b.head = h; b.tail = tl
    if par: b.parent = arm.data.edit_bones[par]
bpy.ops.object.mode_set(mode='OBJECT')
seg = {n: (Vector(a), Vector(b)) for n, a, b, _ in spec}
def dist(p, a, b):
    ab = b - a; t = max(0, min(1, (p - a).dot(ab) / ab.length_squared)); return (p - (a + ab * t)).length
for o in meshes:
    g = {n: o.vertex_groups.new(name=n) for n, *_ in spec}
    for v in o.data.vertices:
        p = v.co; side = 'Left' if p.x >= 0 else 'Right'
        if p.z > neck_z + 0.01 * H: cand = ['CQHead', 'CQNeck']
        elif abs(p.x) > sh_x + 0.025 * H and p.z > hip_z + 0.02 * H: cand = [f'CQ{side}UpperArm', f'CQ{side}LowerArm', f'CQ{side}Hand', f'CQ{side}Shoulder', 'CQChest']
        elif p.z < hip_z + 0.005 * H: cand = [f'CQ{side}UpperLeg', f'CQ{side}LowerLeg', f'CQ{side}Foot', 'CQHips']
        else: cand = ['CQHips', 'CQSpine', 'CQChest', 'CQNeck', f'CQ{side}Shoulder']
        w = sorted([(1 / max(0.02 * H, dist(p, *seg[n])) ** 4, n) for n in cand], reverse=True)[:4]; tot = sum(x for x, _ in w)
        for x, n in w: g[n].add([v.index], x / tot, 'REPLACE')
    mod = o.modifiers.new('CQ weights', 'ARMATURE'); mod.object = arm; o.parent = arm
if prev:
    sys.path.append(os.path.dirname(__file__))
    from common import preview
    preview(prev, target=(0, 0, H * 0.55), dist=H * 1.9, azim=-25, elev=6, lens=60)
bpy.ops.object.select_all(action='SELECT')
os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=os.path.abspath(out), export_format='GLB', use_selection=True, export_animations=False, export_skins=True, export_yup=True)
print('AUTORIG done', len(meshes), 'meshes', [b[0] for b in spec][:3])
