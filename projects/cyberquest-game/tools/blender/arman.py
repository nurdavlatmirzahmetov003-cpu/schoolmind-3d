# Captain Arman — Almaty 2040 cyber-police captain (M5). Realistic human from MPFB2 (MakeHuman, CC0 assets).
# blender -b -P tools/blender/arman.py -- public/models/arman.glb [preview.png]
# Needs: MPFB2 extension + CC0 packs in the MPFB user data folder (see docs/ASSET_LICENSES.md, assets-src/mpfb/).
# A Kazakh man of about 40: MakeHuman macro settings, middle-aged Asian skin, brown eyes, short hair, brows/lashes,
# a formal suit recoloured into a navy police dress uniform (light-blue shirt, dark tie), ankle boots; then hand-made
# police details: peaked cap with gold band and emblem, chest badge, shoulder boards, glowing "cyber-police" armband.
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
macro.update({'gender': 1.0, 'age': 0.62, 'muscle': 0.66, 'weight': 0.56, 'height': 0.62, 'proportions': 0.62})
macro['race'] = {'african': 0.0, 'asian': 0.85, 'caucasian': 0.15}
body = HumanService.create_human(macro_detail_dict=macro, detailed_helpers=True)
body.name = 'Arman'
HumanService.set_character_skin(A('skins', 'middleage_asian_male', 'middleage_asian_male.mhmat'), body, skin_type='GAMEENGINE')
rig = HumanService.add_builtin_rig(body, 'game_engine')
rig.name = 'ArmanRig'
def add(path, kind):
    return HumanService.add_mhclo_asset(path, body, asset_type=kind, subdiv_levels=0, material_type='GAMEENGINE')
add(A('eyes', 'high-poly', 'high-poly.mhclo'), 'Eyes')
add(A('eyebrows', 'mindfront_eyebrows_03', 'mindfront_eyebrows_03.mhclo'), 'Eyebrows')
for d in os.listdir(A('eyelashes')):
    if d.startswith('mindfront') or d.startswith('eyelashes01'):
        f = [x for x in os.listdir(A('eyelashes', d)) if x.endswith('.mhclo')]
        if f: add(A('eyelashes', d, f[0]), 'Eyelashes'); break
add(A('hair', 'short02', 'short02.mhclo'), 'Hair')
suit = add(A('clothes', 'male_elegantsuit01', 'male_elegantsuit01.mhclo'), 'Clothes')
boots = add(A('clothes', 'toigo_ankle_boots_male', 'toigo_ankle_boots_male.mhclo'), 'Clothes')

# ---- recolour the suit texture into a navy police uniform (shirt light blue, tie dark navy) ----
import numpy as np
def retint(img, fn, name):
    w, h = img.size; px = np.array(img.pixels[:], dtype=np.float32).reshape(-1, 4)
    px[:, :3] = fn(px[:, :3]); new = bpy.data.images.new(name, w, h, alpha=True); new.pixels = px.ravel().tolist(); return new
for o in [x for x in bpy.data.objects if x.type == 'MESH' and 'elegantsuit' in x.name.lower()]:
    for m in o.data.materials:
        if not m or not m.use_nodes: continue
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image and 'normal' not in n.image.name.lower() and n.image.colorspace_settings.name == 'sRGB':
                def police(c):
                    lum = c @ np.array([0.3, 0.59, 0.11], dtype=np.float32)
                    sat = c.max(axis=1) - c.min(axis=1)
                    navy = np.stack([lum * 0.25 + 0.012, lum * 0.42 + 0.02, lum * 0.85 + 0.05], axis=1)      # jacket/trousers
                    shirt = np.stack([lum * 0.72, lum * 0.82, lum * 0.95], axis=1)                            # light-blue shirt
                    is_shirt = ((lum > 0.55) & (sat < 0.12))[:, None]
                    return np.where(is_shirt, shirt, navy)
                n.image = retint(n.image, police, 'Arman_Uniform')
                n.image.filepath_raw = os.path.abspath('assets-src/m5/tex/arman_uniform.png'); n.image.file_format = 'PNG'; n.image.save()

# ---- black polished leather boots ----
for o in [x for x in bpy.data.objects if x.type == 'MESH' and 'boots' in x.name.lower()]:
    for m in o.data.materials:
        if not m or not m.use_nodes: continue
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image and n.image.colorspace_settings.name == 'sRGB' and 'norm' not in n.image.name.lower():
                n.image = retint(n.image, lambda c: (c @ np.array([0.3, 0.59, 0.11], dtype=np.float32))[:, None] * np.array([0.16, 0.13, 0.11], dtype=np.float32), 'Arman_Boots')
                n.image.filepath_raw = os.path.abspath('assets-src/m5/tex/arman_boots.png'); n.image.file_format = 'PNG'; n.image.save()
        b_ = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if b_: b_.inputs['Roughness'].default_value = 0.3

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

# ---- police details (rigid, parented to bones) ----
navy = mat('ARMAN_CapNavy', hexc('#0f1b33'), rough=0.45)
gold = mat('ARMAN_Gold', hexc('#d8a93a'), rough=0.25, metal=0.9)
visor = mat('ARMAN_Visor', hexc('#050608'), rough=0.08, clearcoat=1.0)
glow = mat('ARMAN_Glow', hexc('#22d3ee'), rough=0.3, emit=hexc('#22d3ee'), emit_strength=5)
pb = rig.pose.bones
def bone_head(name): return rig.matrix_world @ pb[name].head
def bone_tail(name): return rig.matrix_world @ pb[name].tail
head = bone_head('head'); top = bone_tail('head')
# top of the skull: highest body vertex near the head
gi = body.vertex_groups['body'].index  # helper geometry (hidden by MPFB's mask) must not count
zs = [(body.matrix_world @ v.co) for v in body.data.vertices if any(g.group == gi and g.weight > 0.5 for g in v.groups)]
crown_z = max(v.z for v in zs)
front_y = min(v.y for v in zs if v.z > head.z + 0.02)
cx, cy = head.x, head.y - 0.005
cap = []
c1 = cyl('CapCrown', 0.114, 0.07, (cx, cy + 0.006, crown_z - 0.016), r2=0.138, verts=48); c1.scale = (1.0, 1.12, 1.0); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
cap.append(finish(c1, navy, subdiv=1))
cap.append(finish(cyl('CapBand', 0.104, 0.04, (cx, cy + 0.006, crown_z - 0.07), verts=48), navy))
b = torus('CapGold', 0.1045, 0.006, (cx, cy + 0.006, crown_z - 0.058), scale=(1.0, 1.1, 1.0)); cap.append(finish(b, gold))
v = cyl('CapVisor', 0.095, 0.008, (cx, front_y - 0.035, crown_z - 0.088), rot=(math.radians(-16), 0, 0), verts=40); v.scale = (1.0, 0.55, 1.0); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
cap.append(finish(v, visor))
e = sphere('CapEmblem', 0.019, (cx, front_y - 0.012, crown_z - 0.035), (1.0, 0.35, 1.2)); cap.append(finish(e, gold, subdiv=1))
for o in cap: parent_to_bone(o, rig, 'head')
# chest badge, shoulder boards, armband
chest = bone_head('spine_03'); neck = bone_head('neck_01')
front = min(v.y for v in zs if abs(v.z - (chest.z + 0.06)) < 0.02 and v.x > 0.04) - 0.03  # jacket sits ~3 cm in front of the skin
bd = cyl('Badge', 0.026, 0.006, (0.085, front - 0.006, chest.z + 0.06), rot=(math.radians(90), 0, 0), r2=0.008, verts=5)
parent_to_bone(finish(bd, gold, subdiv=1), rig, 'spine_03')
el = bone_head('lowerarm_l'); ua = bone_head('upperarm_l')
mid = (ua * 0.35 + el * 0.65)
ab = torus('Armband', 0.05, 0.01, (0, 0, 0)); ab.rotation_mode = 'QUATERNION'; ab.rotation_quaternion = (el - ua).normalized().to_track_quat('Z', 'Y'); ab.location = mid
parent_to_bone(finish(ab, glow), rig, 'upperarm_l')

if prev:
    preview(prev, target=tuple(float(v) for v in os.environ.get('TG', '0,0,1.0').split(',')), dist=float(os.environ.get('DI', 3.3)), azim=float(os.environ.get('AZ', -25)), elev=6, lens=60)
if out:
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=os.path.abspath(out), export_format='GLB', export_yup=True, export_apply=True, export_animations=False, export_skins=True)
print('ARMAN done', [o.name for o in bpy.data.objects if o.type == 'MESH'][:12])
