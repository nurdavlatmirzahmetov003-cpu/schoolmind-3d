# Normalises a downloaded (Sketchfab) model to game units: real metres in the mesh data, feet on the ground, centred,
# facing +Y→ glTF +Z kept as authored. Skinned meshes and armatures get the scale APPLIED (rest pose + vertices), so
# Babylon and the mocap retargeter see the true size (a root-node scale is not enough for skinned glTF meshes).
# blender -b -P tools/blender/normalize.py -- <in.glb> <out.glb> <height_m> [y|max]
import bpy, sys, os
from mathutils import Vector as V

argv = sys.argv[sys.argv.index('--') + 1:]
src, dst, height = argv[0], argv[1], float(argv[2]); axis = argv[3] if len(argv) > 3 else 'y'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.abspath(src))
# the glTF importer adds an «Icosphere» as the bone display shape: it is not part of the model
for o in list(bpy.context.scene.objects):
    if o.type == 'MESH' and o.parent is None and o.name.startswith('Icosphere'): bpy.data.objects.remove(o, do_unlink=True)
import re
drop = os.environ.get('CQ_DROP')  # optional regex: helper meshes to remove (e.g. bone-parented flame cones)
if drop:
    for o in list(bpy.context.scene.objects):
        if o.type == 'MESH' and re.search(drop, o.name): bpy.data.objects.remove(o, do_unlink=True)
objs = list(bpy.context.scene.objects)
dg = bpy.context.evaluated_depsgraph_get()

def bounds():
    """bind-pose bounds of the mesh DATA (no armature deformation, no animation), skipping floor/shadow helpers"""
    lo, hi = V((1e18,) * 3), V((-1e18,) * 3)
    for o in bpy.context.scene.objects:
        if o.type != 'MESH' or not o.data.vertices or any(k in o.name.lower() for k in ('plane', 'ground', 'floor', 'shadow', 'backdrop')): continue
        m = o.matrix_world
        for v in o.data.vertices:
            w = m @ v.co
            lo = V((min(lo.x, w.x), min(lo.y, w.y), min(lo.z, w.z))); hi = V((max(hi.x, w.x), max(hi.y, w.y), max(hi.z, w.z)))
    return lo, hi

# stop animations from moving the measured pose: rest position
for o in objs:
    if o.type == 'ARMATURE': o.data.pose_position = 'REST'
bpy.context.view_layer.update()
lo, hi = bounds(); size = hi - lo
ref = max(size) if axis == 'max' else size.z
s = height / ref
tops = [o for o in objs if o.parent is None]
for o in tops:
    o.matrix_world = o.matrix_world.copy()
    o.scale = o.scale * s; o.location = o.location * s
bpy.context.view_layer.update()
# animation location keys are in the old units: scale them too (bone and object translations)
for act in bpy.data.actions:
    for fc in (act.fcurves if hasattr(act, 'fcurves') else []):
        if fc.data_path.endswith('location'):
            for kp in fc.keyframe_points:
                kp.co.y *= s; kp.handle_left.y *= s; kp.handle_right.y *= s
    for layer in getattr(act, 'layers', []):
        for strip in layer.strips:
            for bag in getattr(strip, 'channelbags', []):
                for fc in bag.fcurves:
                    if fc.data_path.endswith('location'):
                        for kp in fc.keyframe_points: kp.co.y *= s; kp.handle_left.y *= s; kp.handle_right.y *= s
# apply rotation + scale down the whole hierarchy (parents first), so mesh data and bones are in metres
bpy.ops.object.select_all(action='DESELECT')
for o in objs: o.select_set(True)
bpy.context.view_layer.objects.active = tops[0]
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True, properties=False)
bpy.context.view_layer.update()
lo, hi = bounds(); c = (lo + hi) / 2
for o in tops: o.location -= V((c.x, c.y, lo.z))
bpy.context.view_layer.update()
bpy.ops.object.select_all(action='DESELECT')
for o in objs: o.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=False, scale=False, properties=False)
for o in objs:
    if o.type == 'ARMATURE': o.data.pose_position = 'POSE'
lo, hi = bounds()
print('NORMALIZED', os.path.basename(dst), 'scale %.5f' % s, 'size', tuple(round(v, 2) for v in (hi - lo)), 'min z %.3f' % lo.z)
bpy.ops.export_scene.gltf(filepath=os.path.abspath(dst), export_format='GLB', export_animations=True, export_skins=True, export_apply=False, export_yup=True)
