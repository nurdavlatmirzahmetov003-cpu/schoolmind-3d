# Looks at each hero's face before any expression work: which meshes make the head, eyes, brows, teeth;
# which bones exist near the head; and a front close-up render of every face.
#   blender -b -P tools/blender/opening/face_probe.py -- <outdir>
import bpy, sys, os, math
from mathutils import Vector as V

ROOT = 'D:/CyberQuest-Game'
OUT = sys.argv[sys.argv.index('--') + 1]
os.makedirs(OUT, exist_ok=True)
KEYS = ('head', 'eye', 'brow', 'lash', 'lid', 'face', 'teeth', 'tooth', 'tongue', 'mouth', 'jaw', 'lip', 'hair')

for name in ('kai', 'aiko', 'ren', 'yuna'):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=f'{ROOT}/public/models-rig/{name}.glb', guess_original_bind_pose=False)
    arm = next(o for o in sc.objects if o.type == 'ARMATURE')
    if arm.animation_data: arm.animation_data.action = None
    for pb in arm.pose.bones: pb.matrix_basis.identity()
    bpy.context.view_layer.update()
    print(f'===== {name}')
    heads = [b for b in arm.data.bones if 'head' in b.name.lower()]
    head = max(heads, key=lambda b: b.head_local.z) if heads else max(arm.data.bones, key=lambda b: b.head_local.z)
    hp = arm.matrix_world @ head.head_local
    print('HEADBONE', head.name, [round(c, 3) for c in hp])
    for b in arm.data.bones:
        if any(k in b.name.lower() for k in ('eye', 'jaw', 'brow', 'lid', 'mouth', 'lip', 'tongue', 'face')):
            print('  BONE', b.name, [round(c, 3) for c in (arm.matrix_world @ b.head_local)])
    for o in sc.objects:
        if o.type != 'MESH': continue
        ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
        zs = [(o.matrix_world @ V(c)).z for c in o.bound_box]
        mats = [m.name for m in o.data.materials if m]
        groups = {g.name for g in o.vertex_groups}
        near = max(zs) > hp.z - 0.05
        tag = any(k in (o.name + ' '.join(mats)).lower() for k in KEYS)
        if near or tag:
            print(f'  MESH {o.name[:60]:60s} v={len(o.data.vertices):6d} z=[{min(zs):.2f},{max(zs):.2f}] mats={[m[:30] for m in mats][:4]} headgrp={head.name in groups} sk={bool(o.data.shape_keys)}')
    # close-up render of the face, straight on, soft light
    sc.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in {e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items} else 'BLENDER_EEVEE'
    sc.render.resolution_x = sc.render.resolution_y = 900
    sc.view_settings.view_transform = 'AgX'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 1.2
    # face direction: the rigs face −Y in Blender after glTF import
    target = hp + V((0, 0, 0.09))
    for tag, off in (('front', V((0, -0.62, 0.02))), ('three', V((0.38, -0.5, 0.04)))):
        cd = bpy.data.cameras.new('c'); cd.lens = 85; c = bpy.data.objects.new('c', cd); sc.collection.objects.link(c); sc.camera = c
        c.location = target + off; c.rotation_euler = (target - c.location).to_track_quat('-Z', 'Y').to_euler()
        ld = bpy.data.lights.new('l', 'AREA'); ld.energy = 60; ld.size = 1.0; l = bpy.data.objects.new('l', ld); sc.collection.objects.link(l)
        l.location = c.location + V((0.3, -0.2, 0.4)); l.rotation_euler = (target - l.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(OUT, f'{name}-{tag}.png'); bpy.ops.render.render(write_still=True)
