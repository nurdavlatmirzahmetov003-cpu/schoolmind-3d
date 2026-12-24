# Waist-up portraits of the game's characters for the lesson films (Remotion): transparent PNG, studio key + violet rim.
# Poses the rig with its idle clip when it has one (so arms hang naturally) and frames from the hips to above the head.
# blender -b -P tools/blender/film-portraits.py -- <in.glb> <out.png> [azim] [w] [h] [samples]
import bpy, math, os, re, sys
from mathutils import Vector as V

a = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT = os.path.abspath(a[0]), os.path.abspath(a[1])
AZ = float(a[2]) if len(a) > 2 else -18
W, H = (int(a[3]), int(a[4])) if len(a) > 4 else (1100, 1400)
SAMPLES = int(a[5]) if len(a) > 5 else 96
POSE = a[6] if len(a) > 6 else None   # action name, or 'rest'

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=SRC)

# pose: idle clip, a few frames in
arm = next((o for o in S.objects if o.type == 'ARMATURE'), None)
idle = None if POSE == 'rest' else next((x for x in bpy.data.actions if x.name == POSE), None) if POSE else next((x for x in bpy.data.actions if x.name.lower() == 'idle'), None) or next((x for x in bpy.data.actions if 'idle' in x.name.lower()), None)
if arm and idle:
    arm.animation_data_create(); arm.animation_data.action = idle
    try:
        slot = idle.slots[0] if hasattr(idle, 'slots') and len(idle.slots) else None
        if slot: arm.animation_data.action_slot = slot
    except Exception: pass
    S.frame_set(int(idle.frame_range[0]) + 8)
else:
    S.frame_set(1)
# hide anything that is not the body (shadow planes, helpers)
for o in S.objects:
    if o.type == 'MESH' and ('shadow' in o.name.lower() or 'ground' in o.name.lower() or 'plane' in o.name.lower()): o.hide_render = True

# true bounds of the deformed meshes
dg = bpy.context.evaluated_depsgraph_get()
pts = []
for o in S.objects:
    if o.type != 'MESH' or o.hide_render: continue
    e = o.evaluated_get(dg); m = e.to_mesh()
    mw = e.matrix_world
    vs = m.vertices
    pts += [mw @ vs[i].co for i in range(0, len(vs), 7)]
    e.to_mesh_clear()
lo = V((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
hi = V((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
Hgt = hi.z - lo.z
def bone(*keys):
    if not arm: return None
    for pb in arm.pose.bones:
        n = re.sub(r'(_scalecompensation)?(_\d+)?$', '', pb.name.lower().split(':')[-1])
        n = re.sub(r'^(cq|bip001_|mixamorig)', '', n)
        if n in keys: return arm.matrix_world @ pb.head
head, hips = bone('head'), bone('hips', 'pelvis', 'hip')
if head is not None and hips is not None:
    near = [p for p in pts if (p.x - head.x) ** 2 + (p.y - head.y) ** 2 < 0.35 ** 2 * (Hgt / 1.8) ** 2]
    crown = max(p.z for p in near if p.z > head.z) if near else head.z + 0.25
    top = crown + (crown - hips.z) * 0.06
    bottom = hips.z - (crown - hips.z) * 0.08
    cx, cy = (head.x * 2 + hips.x) / 3, (head.y * 2 + hips.y) / 3
else:
    core = sorted(p.z for p in pts if abs(p.x) < 0.7 and abs(p.y) < 0.7 and p.z > -0.05)
    lo.z, hi.z = core[int(len(core) * 0.002)], core[int(len(core) * 0.998)]; Hgt = hi.z - lo.z
    top, bottom = hi.z + Hgt * 0.035, lo.z + Hgt * 0.5
    body = [p for p in pts if p.z > bottom]
    cx = sum(p.x for p in body) / len(body); cy = sum(p.y for p in body) / len(body)
mid = V((cx, cy, (top + bottom) / 2))
Hgt = (top - bottom) / 0.5
print('FP height', round(Hgt, 3), 'center', [round(x, 3) for x in mid], 'pose', idle.name if idle else None)

# render
S.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences
for t in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
    try: pr.compute_device_type = t; break
    except TypeError: pass
pr.get_devices()
for d in pr.devices: d.use = True
S.cycles.device = 'GPU'; S.cycles.samples = SAMPLES; S.cycles.use_denoising = True
S.render.resolution_x, S.render.resolution_y = W, H; S.render.film_transparent = True
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.08, 0.07, 0.14, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.55

cd = bpy.data.cameras.new('cam'); cd.lens = 85; cd.sensor_fit = 'VERTICAL'
cam = bpy.data.objects.new('cam', cd); S.collection.objects.link(cam); S.camera = cam
fov = 2 * math.atan(cd.sensor_height / 2 / cd.lens)
dist = (top - bottom) / 2 / math.tan(fov / 2) * 1.02
az, el = math.radians(AZ), math.radians(4)
# the model faces -Y in glTF→Blender; camera in front
loc = mid + V((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))) * dist
cam.location = loc; cam.rotation_euler = (mid - loc).to_track_quat('-Z', 'Y').to_euler()

def light(n, off, energy, color, size):
    ld = bpy.data.lights.new(n, 'AREA'); ld.energy = energy; ld.color = color; ld.size = size
    lo_ = bpy.data.objects.new(n, ld); S.collection.objects.link(lo_)
    lo_.location = mid + V(off); lo_.rotation_euler = (mid - lo_.location).to_track_quat('-Z', 'Y').to_euler()
s = Hgt / 1.75
light('key', (1.6 * s, -2.4 * s, 1.1 * s), 420 * s * s, (1, .93, .86), 1.6 * s)
light('fill', (-2.2 * s, -1.6 * s, .3 * s), 140 * s * s, (.72, .8, 1), 2.2 * s)
light('rimL', (-1.4 * s, 2.0 * s, 1.0 * s), 520 * s * s, (.75, .45, 1), 1.0 * s)
light('rimR', (1.5 * s, 1.8 * s, .7 * s), 380 * s * s, (.35, .85, 1), 1.0 * s)
S.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print('FP wrote', OUT)
