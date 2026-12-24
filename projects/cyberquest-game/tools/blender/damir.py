# Damir Seitqali — the man behind MASK, former chief engineer of the «СЕНІМ» network (owner request A20: the mask
# comes off, then a «five years ago» photo with the team). Realistic human from MPFB2 with the CC0 MakeHuman packs that
# are already local (assets-src/mpfb) — nothing new downloaded. Made like tools/blender/arman.py.
# blender -b -P tools/blender/damir.py -- public/models/damir.glb [preview.png]
# Needs: MPFB2 extension + CC0 packs in the MPFB user data folder (see docs/ASSET_LICENSES.md, assets-src/mpfb/).
# A Kazakh man of about 35: lean, tired eyes, short dark hair, a casual jacket and shoes; a small glowing «СЕНІМ»
# engineer badge on the chest (he still wears it).
# Rig: MPFB "game_engine" skeleton (retargeted with tools/pipeline/retarget.mjs afterwards).
import bpy, os, sys, math
sys.path.append(os.path.dirname(__file__))
from common import args, mat, hexc, finish, sphere, cyl, torus, preview, parent_to_bone
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
from bl_ext.user_default.mpfb.services.locationservice import LocationService

out, prev = (args() + [None, None])[:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
D = LocationService.get_user_data()
A = lambda *p: os.path.join(D, *p)

macro = TargetService.get_default_macro_info_dict()
macro.update({'gender': 1.0, 'age': 0.55, 'muscle': 0.5, 'weight': 0.48, 'height': 0.58, 'proportions': 0.6})
macro['race'] = {'african': 0.0, 'asian': 0.9, 'caucasian': 0.1}
body = HumanService.create_human(macro_detail_dict=macro, detailed_helpers=True)
body.name = 'Damir'
HumanService.set_character_skin(A('skins', 'middleage_asian_male', 'middleage_asian_male.mhmat'), body, skin_type='GAMEENGINE')
rig = HumanService.add_builtin_rig(body, 'game_engine')
rig.name = 'DamirRig'
def add(path, kind):
    return HumanService.add_mhclo_asset(path, body, asset_type=kind, subdiv_levels=0, material_type='GAMEENGINE')
add(A('eyes', 'high-poly', 'high-poly.mhclo'), 'Eyes')
add(A('eyebrows', 'mindfront_eyebrows_05', 'mindfront_eyebrows_05.mhclo'), 'Eyebrows')
for d in os.listdir(A('eyelashes')):
    if d.startswith('mindfront') or d.startswith('eyelashes01'):
        f = [x for x in os.listdir(A('eyelashes', d)) if x.endswith('.mhclo')]
        if f: add(A('eyelashes', d, f[0]), 'Eyelashes'); break
add(A('hair', 'short02', 'short02.mhclo'), 'Hair')
SUIT = os.environ.get('SUIT', 'male_casualsuit01'); suit = add(A('clothes', SUIT, SUIT + '.mhclo'), 'Clothes')
shoes = add(A('clothes', 'shoes02', 'shoes02.mhclo'), 'Clothes')

import numpy as np
# ---- near-black hair and a dark graphite work suit (an engineer, not a clerk) ----
def retint(img, fn, name):
    w, h = img.size; px = np.array(img.pixels[:], dtype=np.float32).reshape(-1, 4)
    px[:, :3] = fn(px[:, :3]); new = bpy.data.images.new(name, w, h, alpha=True); new.pixels = px.ravel().tolist(); return new
LUM = np.array([0.3, 0.59, 0.11], dtype=np.float32)
for o in [x for x in bpy.data.objects if x.type == 'MESH']:
    key = o.name.lower(); fn = None
    if 'short02' in key: fn = lambda c: (c @ LUM)[:, None] * np.array([0.32, 0.28, 0.26], dtype=np.float32)
    elif 'worksuit' in key: fn = lambda c: (c @ LUM)[:, None] * np.array([0.42, 0.48, 0.58], dtype=np.float32) + 0.01
    if not fn: continue
    for m in o.data.materials:
        if not m or not m.use_nodes: continue
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image and n.image.colorspace_settings.name == 'sRGB' and 'norm' not in n.image.name.lower():
                n.image = retint(n.image, fn, 'Damir_' + key[-10:])
                n.image.filepath_raw = os.path.abspath(f'assets-src/m12/tex/damir_{key.split(".")[-1]}.png'); n.image.file_format = 'PNG'
                os.makedirs(os.path.dirname(n.image.filepath_raw), exist_ok=True); n.image.save()
# ---- alpha modes for glTF: skin/clothes/eyes opaque, hair/brows/lashes alpha-clipped (no sorting problems) ----
for m in bpy.data.materials:
    if not m.use_nodes: continue
    bsdf = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not bsdf: continue
    alpha = bsdf.inputs['Alpha']; strands = any(k in m.name.lower() for k in ('short0', 'hair', 'eyelash', 'eyebrow', 'high-poly'))  # eyes: the cornea layer is transparent
    for lk in list(alpha.links):
        src = lk.from_socket; m.node_tree.links.remove(lk)
        if strands:
            gt = m.node_tree.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = 0.4
            m.node_tree.links.new(src, gt.inputs[0]); m.node_tree.links.new(gt.outputs[0], alpha)
    if not strands: alpha.default_value = 1.0
    try: m.surface_render_method = 'DITHERED'
    except Exception: pass

# ---- apply shape keys / modifiers so the export is a clean skinned mesh ----
for o in [x for x in bpy.data.objects if x.type == 'MESH']:
    bpy.context.view_layer.objects.active = o
    if o.data.shape_keys:
        o.shape_key_add(name='mix', from_mix=True)
        while len(o.data.shape_keys.key_blocks) > 1:
            o.active_shape_key_index = 0; bpy.ops.object.shape_key_remove(all=False)
        bpy.ops.object.shape_key_remove(all=True)

# ---- the «СЕНІМ» engineer badge (rigid, on the chest) ----
glow = mat('DAMIR_Glow', hexc('#22d3ee'), rough=0.3, emit=hexc('#22d3ee'), emit_strength=4)
plate = mat('DAMIR_Plate', hexc('#1b2433'), rough=0.35, metal=0.6)
pb = rig.pose.bones
def bone_head(name): return rig.matrix_world @ pb[name].head
gi = body.vertex_groups['body'].index
zs = [(body.matrix_world @ v.co) for v in body.data.vertices if any(g.group == gi and g.weight > 0.5 for g in v.groups)]
chest = bone_head('spine_03')
front = min(v.y for v in zs if abs(v.z - (chest.z + 0.05)) < 0.02 and v.x > 0.04) - 0.035
bp = cyl('BadgePlate', 0.03, 0.006, (0.09, front - 0.004, chest.z + 0.05), rot=(math.radians(90), 0, 0), verts=6)
parent_to_bone(finish(bp, plate), rig, 'spine_03')
bg = cyl('BadgeGlow', 0.018, 0.004, (0.09, front - 0.009, chest.z + 0.05), rot=(math.radians(90), 0, 0), verts=24)
parent_to_bone(finish(bg, glow), rig, 'spine_03')

if prev:
    preview(prev, target=tuple(float(v) for v in os.environ.get('TG', '0,0,1.0').split(',')), dist=float(os.environ.get('DI', 3.3)), azim=float(os.environ.get('AZ', -25)), elev=6, lens=60)
if out:
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=os.path.abspath(out), export_format='GLB', export_yup=True, export_apply=True, export_animations=False, export_skins=True)
print('DAMIR done', [o.name for o in bpy.data.objects if o.type == 'MESH'][:12])
