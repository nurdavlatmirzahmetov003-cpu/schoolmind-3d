# Removes props that stick far out of a character (Mira: the long rod on Zani's belt) while keeping its own rig:
# vertices of the named meshes whose horizontal distance from the body axis is more than `frac` × body height go.
# blender -b -P tools/blender/strip_far.py -- in.glb out.glb MeshMaterialName[,Other] frac
import bpy, sys, os, bmesh
argv = sys.argv[sys.argv.index('--') + 1:]
src, out, names, frac = argv[0], argv[1], argv[2].split(','), float(argv[3])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.abspath(src))
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
pts = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
# the body's long axis is «up» (a skinned mesh can lie in its bind space); distance is measured across the other two
ext = [max(p[i] for p in pts) - min(p[i] for p in pts) for i in range(3)]; up = ext.index(max(ext)); A, B = [i for i in range(3) if i != up]; Hb = ext[up]
body = [p for o in meshes if any(m and m.name.startswith('UP_Skin') for m in o.data.materials) for p in [o.matrix_world @ v.co for v in o.data.vertices]] or pts
cx = sum(p[A] for p in body) / len(body); cy = sum(p[B] for p in body) / len(body)
removed = 0
for o in meshes:
    if not any(m and any(m.name.startswith(n) for n in names) for m in o.data.materials): continue
    bm = bmesh.new(); bm.from_mesh(o.data); mw = o.matrix_world
    far = [v for v in bm.verts if ((mw @ v.co)[A] - cx) ** 2 + ((mw @ v.co)[B] - cy) ** 2 > (frac * Hb) ** 2]
    removed += len(far); bmesh.ops.delete(bm, geom=far, context='VERTS'); bm.to_mesh(o.data); bm.free()
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.abspath(out), export_format='GLB', use_selection=True, export_animations=False, export_skins=True, export_yup=True)
print('STRIP done', removed, 'vertices removed; body height', round(Hb, 3))
