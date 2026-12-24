# Landmarks for the expression work: the face mesh's midline profile (nose tip, lips, mouth line, chin) and the
# eye / brow / mouth part meshes' centres, all in rest pose, world space.
#   blender -b -P tools/blender/opening/face_probe2.py
import bpy
from mathutils import Vector as V

ROOT = 'D:/CyberQuest-Game'
FACE = {'kai': 'Object_624', 'aiko': 'Object_191', 'ren': 'face_New_Material_0', 'yuna': 'Object_15'}
for name in ('kai', 'aiko', 'ren', 'yuna'):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=f'{ROOT}/public/models-rig/{name}.glb', guess_original_bind_pose=False)
    arm = next(o for o in sc.objects if o.type == 'ARMATURE')
    if arm.animation_data: arm.animation_data.action = None
    for pb in arm.pose.bones: pb.matrix_basis.identity()
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    face = sc.objects[FACE[name]]
    ev = face.evaluated_get(dg); me = ev.to_mesh()
    vs = [face.matrix_world @ v.co for v in me.vertices]
    ev.to_mesh_clear()
    xs = sorted(v.x for v in vs); xmid = (xs[0] + xs[-1]) / 2
    zmin, zmax = min(v.z for v in vs), max(v.z for v in vs)
    print(f'===== {name} face={face.name} n={len(vs)} xmid={xmid:.4f} z=[{zmin:.3f},{zmax:.3f}] ymin={min(v.y for v in vs):.3f}')
    # midline profile: the front-most point per 3 mm slice
    z = zmax; prof = []
    while z > zmin:
        sl = [v for v in vs if abs(v.x - xmid) < 0.006 and z - 0.003 < v.z <= z]
        if sl: prof.append((round(z, 3), round(min(v.y for v in sl), 4)))
        z -= 0.003
    print('PROFILE', prof)
    for o in sc.objects:
        if o.type != 'MESH' or o is face: continue
        ws = [o.matrix_world @ V(c) for c in o.bound_box]
        lo = V((min(p.x for p in ws), min(p.y for p in ws), min(p.z for p in ws))); hi = V((max(p.x for p in ws), max(p.y for p in ws), max(p.z for p in ws)))
        if hi.z > zmin and lo.z < zmax and (hi - lo).length < 0.25:
            print(f'  PART {o.name[:34]:34s} v={len(o.data.vertices):5d} lo={tuple(round(c,3) for c in lo)} hi={tuple(round(c,3) for c in hi)}')
