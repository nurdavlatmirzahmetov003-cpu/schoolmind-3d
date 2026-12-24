# Close-up review of the built expressions: one front shot per hero per expression (EEVEE, orthographic).
#   blender -b -P tools/blender/opening/face_review.py -- <outdir> [hero ...]
import bpy, sys, os, importlib
from mathutils import Vector as V
sys.path.insert(0, os.path.dirname(__file__))
import face_rig; importlib.reload(face_rig)

ROOT = 'D:/CyberQuest-Game'
args = sys.argv[sys.argv.index('--') + 1:]
OUT = args[0]; HEROES = args[1:] or ['kai', 'aiko', 'ren', 'yuna']
os.makedirs(OUT, exist_ok=True)
STATES = [('neutral', {}), ('blink', {'blink': 1}), ('half', {'blink': .5}), ('smile', {'smile': 1}),
          ('happy', {'smile': 1, 'eye_smile': 1, 'brow_up': .5}), ('determined', {'determined': 1}), ('brow_up', {'brow_up': 1})]
for name in HEROES:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=f'{ROOT}/public/models-rig/{name}.glb', guess_original_bind_pose=False)
    arm = next(o for o in sc.objects if o.type == 'ARMATURE')
    if arm.animation_data: arm.animation_data.action = None
    for pb in arm.pose.bones: pb.matrix_basis.identity()
    bpy.context.view_layer.update()
    f = face_rig.Face(name, list(sc.objects)).build()
    e = list(f.eyes.values()); zc = sum(x['zc'] for x in e) / 2; yf = min(x['yf'] for x in e)
    zm = f.cfg['mouth'][0]
    sc.render.engine = 'BLENDER_EEVEE'
    sc.render.resolution_x, sc.render.resolution_y = 700, 760
    sc.view_settings.view_transform = 'AgX'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
    cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = (zc - zm) * 3.4
    c = bpy.data.objects.new('c', cd); sc.collection.objects.link(c); sc.camera = c
    c.location = V((f.cfg['xmid'], yf - 0.5, (zc + zm) / 2 + (zc - zm) * .15)); c.rotation_euler = (1.5708, 0, 0)
    ld = bpy.data.lights.new('l', 'AREA'); ld.energy = 40; ld.size = .8; l = bpy.data.objects.new('l', ld); sc.collection.objects.link(l)
    l.location = c.location + V((.25, 0, .3)); l.rotation_euler = (1.0, 0, .45)
    for tag, wts in STATES:
        f.set(**wts); bpy.context.view_layer.update()
        sc.render.filepath = os.path.join(OUT, f'{name}-{tag}.png'); bpy.ops.render.render(write_still=True)
