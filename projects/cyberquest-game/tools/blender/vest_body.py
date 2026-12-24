# Plate-carrier base shell (M5): extracted from an MPFB human torso so the vest has a real anatomical shape
# (chest, shoulder line, arm-holes, neck opening), then smoothed, inflated and thickened.
# blender -b -P tools/blender/vest_body.py -- assets-src/m5/vest_shell.obj
import bpy, bmesh, os, sys
sys.path.append(os.path.dirname(__file__))
from common import args
from mathutils import Vector as V
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService

out = args()[0]
bpy.ops.wm.read_factory_settings(use_empty=True)
macro = TargetService.get_default_macro_info_dict()
macro.update({'gender': 0.85, 'muscle': 0.6, 'weight': 0.55})
body = HumanService.create_human(macro_detail_dict=macro, detailed_helpers=False)
rig = HumanService.add_builtin_rig(body, 'game_engine')
heads = {b.name: (rig.matrix_world @ b.head_local) for b in rig.data.bones}
z_waist = heads['spine_01'].z + 0.02
print('landmarks', {k: round(heads[k].z, 3) for k in ('pelvis', 'spine_01', 'spine_03', 'neck_01')})

bpy.context.view_layer.objects.active = body; body.select_set(True)
if body.data.shape_keys: bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
for md in list(body.modifiers): body.modifiers.remove(md)
body.parent = None

G = {g.name: g.index for g in body.vertex_groups}
TORSO = [G[n] for n in ('spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r') if n in G]
CUT = [G[n] for n in ('neck_01', 'head', 'upperarm_l', 'upperarm_r') if n in G]
real = G.get('body')
keep = set()
for v in body.data.vertices:
    w = {g.group: g.weight for g in v.groups}
    if real is not None and w.get(real, 0) <= 0: continue
    t = sum(w.get(i, 0) for i in TORSO); c = sum(w.get(i, 0) for i in CUT)
    if t >= 0.5 and c < 0.25 and v.co.z > z_waist: keep.add(v.index)
bm = bmesh.new(); bm.from_mesh(body.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in keep], context='VERTS')
# drop tiny islands / single faces left at the trim line
bm.verts.ensure_lookup_table()
bmesh.ops.delete(bm, geom=[v for v in bm.verts if len(v.link_faces) < 2], context='VERTS')
bm.to_mesh(body.data); bm.free()
for g in list(body.vertex_groups): body.vertex_groups.remove(g)
body.data.materials.clear()
print('kept', len(body.data.vertices))

def mod(kind, **kw):
    m = body.modifiers.new(kind, kind)
    for k, v in kw.items(): setattr(m, k, v)
    bpy.ops.object.modifier_apply(modifier=m.name)
mod('SMOOTH', factor=0.9, iterations=25)                 # erase anatomy (pecs, abs), keep the silhouette
mod('DISPLACE', strength=0.03, mid_level=0.0)             # inflate off the body: room for clothes underneath
mod('SMOOTH', factor=0.5, iterations=6)
mod('SOLIDIFY', thickness=0.016, offset=1)
mod('SUBSURF', levels=1)
# origin: centred on x/y, bottom edge at z = 0
bb = [V(c) for c in body.bound_box]; lo = V((min(c.x for c in bb), min(c.y for c in bb), min(c.z for c in bb))); hi = V((max(c.x for c in bb), max(c.y for c in bb), max(c.z for c in bb)))
off = V(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
for v in body.data.vertices: v.co -= off
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
print('dims', [round(d, 3) for d in hi - lo], 'polys', len(body.data.polygons))
bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); bpy.context.view_layer.objects.active = body
bpy.ops.wm.obj_export(filepath=os.path.abspath(out), export_selected_objects=True, export_materials=False, export_uv=False)
print('VEST shell ->', out)
