# Quick look at any GLB: imports it, frames it and renders one studio preview (asset triage).
# blender -b -P tools/blender/peek.py -- <in.glb> <out.png> [azim]
import bpy, os, sys
sys.path.append(os.path.dirname(__file__))
from common import args, preview
from mathutils import Vector as V
a = args() + [None]
src, out, az = a[0], a[1], float(a[2]) if a[2] else -35
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.abspath(src))
pts = [o.matrix_world @ V(c) for o in bpy.context.scene.objects if o.type == 'MESH' for c in o.bound_box]
lo = V((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))); hi = V((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
ctr, L = (lo + hi) / 2, max(hi - lo)
print('PEEK size', [round(x, 3) for x in (hi - lo)], 'meshes', sum(1 for o in bpy.context.scene.objects if o.type == 'MESH'),
      'tris', sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.context.scene.objects if o.type == 'MESH'),
      'actions', [x.name for x in bpy.data.actions])
preview(out, target=tuple(ctr), dist=L * 1.9, azim=az, elev=12, size=640, lens=50)
