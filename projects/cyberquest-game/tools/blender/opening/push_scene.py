# CyberQuest opening: Kai, Aiko, Ren and Yuna push the rigid CYBERQUEST sign in from the left (reference 02).
# Real hero rigs (public/models-rig/*.glb), their own mocap clips, stride-locked feet, IK hands on the sign.
# Renders a transparent RGBA sequence (Cycles, shadow catcher floor) for the site's opening video layer.
#
#   blender -b -P tools/blender/opening/push_scene.py -- <outdir> [first] [last] [samples] [scale%]
#
# Writes <outdir>/f####.png and <outdir>/layout.json (sign screen rectangle per frame, timings).
import bpy, json, math, os, sys
from mathutils import Vector as V, Quaternion as Q, Euler, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import face_rig      # v59: facial shape keys (blink, eye_smile, smile, determined, brow_up)
import spring_bones  # v59: hair / skirt / coat / sleeve secondary motion

ROOT = 'D:/CyberQuest-Game'
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else ROOT + '/tools/blender/opening/out'
PICK = [int(x) for x in argv[1].split(',')] if len(argv) > 1 and ',' in argv[1] else None   # explicit frame list
FIRST = PICK[0] if PICK else (int(argv[1]) if len(argv) > 1 else 0)
FPS = 120          # v59: real 120 fps frames (no interpolation); the site picks 120 or every 2nd frame (60)
PUSH = 3.5          # seconds the team pushes (video time; the site starts the video 0.35 s after «Бастау»)
SETTLE = 0.5        # stop, hands off the sign
JUMPS = 3.0         # turn to the camera, jump onto / beside the sign, land, each hero's own emotion
HOLD = 0.0          # the site holds the last frame and sweeps into the approved lockup art
TOTAL = int(round((PUSH + SETTLE + JUMPS + HOLD) * FPS))
LAST = int(argv[2]) if len(argv) > 2 and argv[2] != '-' else TOTAL - 1
SAMPLES = int(argv[3]) if len(argv) > 3 else 160
SCALE = int(argv[4]) if len(argv) > 4 else 100
STEP = int(argv[5]) if len(argv) > 5 else 1        # preview: render every STEP-th frame
CLOSEUP = argv[6] if len(argv) > 6 else ''         # review: 'face:<hero>' follows that hero's head with a tele camera
os.makedirs(OUT, exist_ok=True)

clamp = lambda x, a=0.0, b=1.0: max(a, min(b, x))
smooth = lambda x: (lambda t: t * t * (3 - 2 * t))(clamp(x))

# ------------------------------------------------------------------ scene
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.fps = FPS
sc.render.engine = 'CYCLES'
sc.render.film_transparent = True
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 2560, 1440, SCALE   # supersampled, scaled down on encode
sc.render.filter_size = 1.5                       # Blackman-Harris width: clean edges on hair, belts and the sign outline
sc.render.use_motion_blur = True; sc.render.motion_blur_shutter = 0.5   # 180° shutter at 120 fps
sc.render.motion_blur_position = 'CENTER'
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 6
sc.cycles.transparent_max_bounces = 12
sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = 0.012
sc.cycles.max_bounces = 6; sc.cycles.diffuse_bounces = 3; sc.cycles.glossy_bounces = 4; sc.cycles.transmission_bounces = 6
sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False
sc.cycles.denoiser = 'OPENIMAGEDENOISE'           # keeps the cloth texture (OptiX smears it at these sample counts)
sc.cycles.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; sc.cycles.denoising_prefilter = 'ACCURATE'
try: sc.cycles.denoising_use_gpu = True
except Exception: pass
sc.render.image_settings.color_depth = '16'
sc.render.use_persistent_data = True
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
        try:
            prefs.compute_device_type = kind
            prefs.refresh_devices()
            gpus = [d for d in prefs.devices if d.type == kind]
            if gpus:
                for d in prefs.devices: d.use = d.type == kind
                sc.cycles.device = 'GPU'
                print('DEVICE', kind, [d.name for d in gpus])
                break
        except Exception:
            pass
except Exception as e:
    print('DEVICE cpu', e)

world = bpy.data.worlds.new('night'); sc.world = world; world.use_nodes = True
bg = world.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.05, 0.04, 0.12, 1); bg.inputs[1].default_value = 0.55

def light(name, kind, loc, rot, energy, color, size=2.0):
    d = bpy.data.lights.new(name, kind); d.energy = energy; d.color = color
    if kind == 'AREA': d.size = size
    o = bpy.data.objects.new(name, d); o.location = loc; o.rotation_euler = Euler([math.radians(a) for a in rot]); sc.collection.objects.link(o)
    return o
light('key', 'AREA', (-3.5, -6.5, 5.0), (58, 0, -28), 1500, (1.0, 0.93, 0.86), 4)     # warm front key
light('fill', 'AREA', (4.5, -6.0, 2.2), (75, 0, 38), 520, (0.78, 0.82, 1.0), 5)       # soft cool fill
light('cyan', 'AREA', (-6.0, 4.0, 3.2), (70, 0, -130), 2200, (0.35, 0.85, 1.0), 3)   # cyan rim (city side left)
light('pink', 'AREA', (6.5, 3.5, 3.0), (70, 0, 130), 1900, (1.0, 0.42, 0.85), 3)     # magenta rim
light('under', 'AREA', (0, -3.0, 0.15), (-80, 0, 0), 120, (0.55, 0.5, 1.0), 6)       # floor bounce

floor = bpy.data.objects.new('floor', bpy.data.meshes.new('floor'))
import bmesh
bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=30); bm.to_mesh(floor.data); bm.free()
sc.collection.objects.link(floor); floor.is_shadow_catcher = True
fm = bpy.data.materials.new('floor'); fm.use_nodes = True
fm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.25
floor.data.materials.append(fm)

cam_data = bpy.data.cameras.new('cam'); cam_data.lens = 50; cam_data.sensor_width = 36   # v59: the team a little bigger in frame
cam = bpy.data.objects.new('cam', cam_data); sc.collection.objects.link(cam); sc.camera = cam
cam.location = (0, -9.5, 1.0)
aim = V((0, 0, 1.5)) - cam.location
cam.rotation_euler = aim.to_track_quat('-Z', 'Y').to_euler()

# ------------------------------------------------------------------ the sign: one rigid body traced from the approved wordmark
outline = json.load(open(ROOT + '/tools/blender/opening/sign-outline.json'))
IW, IH = outline['image']
SIGN_W = 3.8; S = SIGN_W / IW; SIGN_CZ = 0.86; DEPTH = 0.2
px = lambda x, y: (x - IW / 2) * S
pz = lambda x, y: (IH / 2 - y) * S + SIGN_CZ
sign = bpy.data.objects.new('SignRoot', None); sc.collection.objects.link(sign)

pts = [(px(x, y), pz(x, y)) for x, y in outline['outline']]
slab_mesh = bpy.data.meshes.new('slab'); bm = bmesh.new()
vs = [bm.verts.new((x, -DEPTH / 2, z)) for x, z in pts]
f = bm.faces.new(vs)
bmesh.ops.recalc_face_normals(bm, faces=[f])
if f.normal.y > 0: f.normal_flip()
ext = bmesh.ops.extrude_face_region(bm, geom=[f])
for v in [e for e in ext['geom'] if isinstance(e, bmesh.types.BMVert)]: v.co.y += DEPTH
bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
bm.to_mesh(slab_mesh); bm.free()
slab = bpy.data.objects.new('slab', slab_mesh); slab.parent = sign; sc.collection.objects.link(slab)
bev = slab.modifiers.new('bevel', 'BEVEL'); bev.width = 0.022; bev.segments = 3; bev.limit_method = 'ANGLE'
sm = bpy.data.materials.new('slab'); sm.use_nodes = True; p = sm.node_tree.nodes['Principled BSDF']
p.inputs['Base Color'].default_value = (0.055, 0.04, 0.13, 1); p.inputs['Metallic'].default_value = 0.85; p.inputs['Roughness'].default_value = 0.28
p.inputs['Emission Color'].default_value = (0.35, 0.2, 1.0, 1); p.inputs['Emission Strength'].default_value = 0.08
slab.data.materials.append(sm)

# front face: the approved wordmark art itself, slightly embossed in front of the slab
dec_mesh = bpy.data.meshes.new('decal'); bm = bmesh.new()
x0, x1 = px(0, 0), px(IW, 0); z0, z1 = pz(0, IH), pz(0, 0); y = -DEPTH / 2 - 0.004
vv = [bm.verts.new(c) for c in ((x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1))]
face = bm.faces.new(vv); uv = bm.loops.layers.uv.new()
for loop, c in zip(face.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): loop[uv].uv = c
bm.to_mesh(dec_mesh); bm.free()
decal = bpy.data.objects.new('decal', dec_mesh); decal.parent = sign; sc.collection.objects.link(decal)
dm = bpy.data.materials.new('wordmark'); dm.use_nodes = True; nt = dm.node_tree; p = nt.nodes['Principled BSDF']
tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = bpy.data.images.load(ROOT + '/website/CyberQuest-v51/dist/client/shell/assets/brand-v8/wordmark.png'); tex.extension = 'CLIP'; tex.interpolation = 'Cubic'
nt.links.new(tex.outputs['Color'], p.inputs['Base Color']); nt.links.new(tex.outputs['Alpha'], p.inputs['Alpha'])
nt.links.new(tex.outputs['Color'], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = 0.55
p.inputs['Metallic'].default_value = 0.35; p.inputs['Roughness'].default_value = 0.22; p.inputs['Coat Weight'].default_value = 0.6
decal.data.materials.append(dm)

def top_z(x):   # highest point of the sign outline at a given x (sign space)
    near = [z for (xx, z) in pts if abs(xx - x) < 0.09]
    return max(near) if near else SIGN_CZ + 0.35
def left_edge(z):
    near = [xx for (xx, zz) in pts if abs(zz - z) < 0.07]
    return min(near) if near else -SIGN_W / 2

# v59: depth of field — focus rides on the sign's centre (the team stands within half a metre of it), f/5.6
focus = bpy.data.objects.new('focus', None); focus.parent = sign; focus.location = (0, 0.1, SIGN_CZ + 0.3); sc.collection.objects.link(focus)
cam_data.dof.use_dof = True; cam_data.dof.focus_object = focus; cam_data.dof.aperture_fstop = 5.6; cam_data.dof.aperture_blades = 7

# ------------------------------------------------------------------ heroes
RIGS = {
    'kai':  dict(arm=('Left arm_039', 'Left elbow_041', 'Left wrist_043', 'Right arm_096', 'Right elbow_098', 'Right wrist_0100'),
                 feet=('Left ankle_014', 'Right ankle_010')),
    'aiko': dict(arm=('ValveBiped.Bip01_L_UpperArm_057', 'ValveBiped.Bip01_L_Forearm_061', 'ValveBiped.Bip01_L_Hand_071',
                      'ValveBiped.Bip01_R_UpperArm_086', 'ValveBiped.Bip01_R_Forearm_090', 'ValveBiped.Bip01_R_Hand_0100'),
                 feet=('ValveBiped.Bip01_L_Foot_0119', 'ValveBiped.Bip01_R_Foot_0124')),
    'ren':  dict(arm=('CQLeftUpperArm', 'CQLeftLowerArm', 'CQLeftHand', 'CQRightUpperArm', 'CQRightLowerArm', 'CQRightHand'),
                 feet=('CQLeftFoot', 'CQRightFoot')),
    'yuna': dict(arm=('Bip001_L_UpperArm_071', 'Bip001_L_Forearm_072', 'Bip001_L_Hand_073', 'Bip001_R_UpperArm_040', 'Bip001_R_Forearm_041', 'Bip001_R_Hand_042'),
                 feet=('Bip001_L_Foot_0137', 'Bip001_R_Foot_0155')),
}
# place relative to the sign (sign space): x along the sign, y depth (+ = behind the sign), lean in degrees
CAST = {
    'kai':  dict(x=None, y=0.02, lean=24, settle_lean=7, phase=0.0,
                 jump=4.15, to=(-2.45, -0.25, 0), yaw=28, air=.42, emote='kick', em_ofs=1.12, free_feet=True),   # v60: guard → high kick toward the logo
    'aiko': dict(x=-1.05, y=0.46, lean=12, settle_lean=3, phase=0.37,
                 jump=3.9, to=(-0.62, -0.03, 'sit'), yaw=6, air=.82, emote='wave', flip=True),  # somersault, sits on top, waves
    'ren':  dict(x=0.15, y=0.5, lean=13, settle_lean=3, phase=0.71,
                 jump=4.1, to=(0.62, 0.02, 'top'), yaw=-40, air=.58, emote='punch', em_ofs=0.5, em_speed=1.35),  # v60: boxing combo on the sign, feet stay pinned
    'yuna': dict(x=1.22, y=0.44, lean=11, settle_lean=3, phase=0.18,
                 jump=4.0, to=(2.5, -0.25, 0), yaw=14, air=.42, emote='dance', em_ofs=1.6, free_feet=True),    # v60: dance steps
}
CLIPS = ('jog', 'idle', 'jump', 'land', 'guide', 'wave', 'respond', 'byebye', 'kick', 'punch', 'dance')
TAKEOFF = 0.2      # crouch before the feet leave the ground
def fcurves_of(act):
    try:
        return list(act.fcurves)
    except Exception:
        out = []
        for layer in act.layers:
            for strip in layer.strips:
                for bag in strip.channelbags: out += list(bag.fcurves)
        return out

heroes = {}
for name, spec in RIGS.items():
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f'{ROOT}/public/models-rig/{name}.glb', guess_original_bind_pose=False)  # keeps Aiko's cloth bound
    new = [o for o in bpy.data.objects if o not in before]
    bpy.context.view_layer.update()
    for o in new:   # helper spheres and oversized props (Aiko's scythe) are not part of the brand pose
        if o.type != 'MESH': continue
        zs = [(o.matrix_world @ V(c)).z for c in o.bound_box]
        if o.name.startswith('Icosphere'):
            print('DROP', name, o.name, round(min(zs), 2), round(max(zs), 2))
            bpy.data.objects.remove(o, do_unlink=True)
    new = [o for o in bpy.data.objects if o not in before]
    arm = next(o for o in new if o.type == 'ARMATURE')
    if arm.animation_data: arm.animation_data.action = None     # expressions are built on the rest pose
    for pb in arm.pose.bones: pb.matrix_basis.identity()
    bpy.context.view_layer.update()
    face = face_rig.Face(name, new).build()
    # v59 prompt §5.2 materials: smooth texture filtering, living skin (subsurface), cloth sheen
    import re as _re
    done = set(); n_skin = n_cloth = 0
    for o in new:
        if o.type != 'MESH': continue
        for m in o.data.materials:
            if not m or not m.use_nodes or m.name in done: continue
            done.add(m.name); nt = m.node_tree
            for nd in nt.nodes:
                if nd.type == 'TEX_IMAGE': nd.interpolation = 'Cubic'
            bs = next((nd for nd in nt.nodes if nd.type == 'BSDF_PRINCIPLED'), None)
            if not bs: continue
            key = (o.name + ' ' + m.name).lower()
            if _re.search(r'eye|brow|lash|teeth|tooth|tongue|mouth|cheek|hair|alpha|hi_|white|jie|mei|bai|kou|lip|she_', key): continue
            metal = bs.inputs['Metallic'].default_value if not bs.inputs['Metallic'].is_linked else 0.5
            if _re.search(r'face|head|skin|ear_|body|object_624|object_191|object_15\b', key):
                bs.inputs['Subsurface Weight'].default_value = 0.18
                bs.inputs['Subsurface Radius'].default_value = (1.0, 0.2, 0.1)
                bs.inputs['Subsurface Scale'].default_value = 0.012; n_skin += 1
            elif metal < 0.4:
                bs.inputs['Sheen Weight'].default_value = 0.22; bs.inputs['Sheen Roughness'].default_value = 0.5; n_cloth += 1
    print('MATERIALS', name, 'skin', n_skin, 'cloth', n_cloth)
    if name == 'ren':   # Ren's coat panels are skinned to the arm/leg bones in the source model, so they swing out
        # like boards whenever a limb moves. A vertex bound to a limb but far from that limb's bone is cloth, not
        # sleeve: hand its weight to the torso (arms → chest, legs → hips).
        inv = arm.matrix_world.inverted(); bones = arm.data.bones
        LIMB = {'CQLeftUpperArm': ('CQLeftLowerArm', 'CQChest'), 'CQRightUpperArm': ('CQRightLowerArm', 'CQChest'),
                'CQLeftLowerArm': ('CQLeftHand', 'CQChest'), 'CQRightLowerArm': ('CQRightHand', 'CQChest'),
                'CQLeftUpperLeg': ('CQLeftLowerLeg', 'CQHips'), 'CQRightUpperLeg': ('CQRightLowerLeg', 'CQHips')}
        def seg_d(p, a, b):
            ab = b - a; u = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.length_squared, 1e-9))); return (a + ab * u - p).length
        for o in new:
            if o.type != 'MESH': continue
            groups = {g.name: g for g in o.vertex_groups}
            if not any(k in groups for k in LIMB): continue
            moved = 0
            for v in o.data.vertices:
                p = inv @ (o.matrix_world @ v.co)
                for g in list(v.groups):
                    gn = o.vertex_groups[g.group].name
                    if gn not in LIMB or g.weight < 1e-4: continue
                    child, torso = LIMB[gn]
                    d = seg_d(p, bones[gn].head_local, bones[child].head_local)
                    nxt = LIMB.get(child)          # sleeve/trouser of the next segment is still limb, not cloth
                    if nxt: d = min(d, seg_d(p, bones[child].head_local, bones[nxt[0]].head_local))
                    elif child in ('CQLeftLowerLeg', 'CQRightLowerLeg'):
                        foot = child.replace('LowerLeg', 'Foot'); d = min(d, seg_d(p, bones[child].head_local, bones[foot].head_local))
                    elif child in ('CQLeftLowerArm', 'CQRightLowerArm'):
                        hand = child.replace('LowerArm', 'Hand'); d = min(d, seg_d(p, bones[child].head_local, bones[hand].head_local))
                    k = smooth((d - 0.10) / 0.06)
                    if k <= 0: continue
                    tg = groups.get(torso) or o.vertex_groups.new(name=torso); groups[torso] = tg
                    w = g.weight * k; g.weight -= w; tg.add([v.index], w, 'ADD'); moved += 1
            if moved: print('REWEIGHT', o.name[-24:], moved)
    root = bpy.data.objects.new(name + '_root', None); sc.collection.objects.link(root)
    for o in new:
        if o.parent is None: o.parent = root
    clips = {}
    for act in bpy.data.actions:
        if act.name in ('jog', 'idle', 'walk') or act.name.startswith(('jog.', 'idle.', 'walk.')):
            pass
    # the importer names each rig's clips identically; keep the ones bound to this armature
    acts = {}
    for act in list(bpy.data.actions):
        if act.get('cq_owner'): continue
        act['cq_owner'] = name
        acts[act.name.split('.')[0]] = act
    chans = {}
    for key in CLIPS:
        act = acts[key]
        lo, hi = act.frame_range
        bones = {}
        for fc in fcurves_of(act):
            dp = fc.data_path
            if not dp.startswith('pose.bones["'): continue
            bn = dp[12:dp.index('"]')]; attr = dp[dp.rindex('.') + 1:]
            if bn not in arm.pose.bones: continue
            bones.setdefault(bn, {}).setdefault(attr, {})[fc.array_index] = fc
        chans[key] = dict(lo=lo, hi=hi, bones=bones)
    if arm.animation_data: arm.animation_data.action = None
    for pb in arm.pose.bones: pb.rotation_mode = 'QUATERNION'
    animated = set(chans['jog']['bones'])
    movers = {bn for bn in animated if not any(p.name in animated for p in arm.pose.bones[bn].parent_recursive)}
    print('MOVERS', name, sorted(movers)[:4])
    animated = set().union(*(set(ch['bones']) for ch in chans.values()))
    caps = []
    for ft in spec['feet']:   # leg capsules: thigh (hip → knee) and shin (knee → ankle)
        calf = arm.data.bones[ft].parent; thigh = calf.parent
        caps += [(thigh.name, calf.name, .085), (calf.name, ft, .06)]
    springs = spring_bones.Springs(name, arm, animated, caps)
    heroes[name] = dict(arm=arm, root=root, chans=chans, spec=spec, cast=CAST[name], movers=movers, face=face,
                        springs=springs if springs.bones else None)

def sample(ch, attr, comps, t, n):
    vals = []
    for i in range(n):
        fc = comps.get(i)
        vals.append(fc.evaluate(t) if fc else (1.0 if (attr == 'rotation_quaternion' and i == 0) or attr == 'scale' else 0.0))
    return vals

def clip_frame(ch, t, loop):
    span = ch['hi'] - ch['lo']
    f = t * FPS
    return ch['lo'] + (f % span if loop else min(max(f, 0), span))

def pose_mix(h, mix):
    # mix: [(clip, seconds, weight)] — quaternion-blended, only the pelvis translates
    arm = h['arm']; mix = [(h['chans'][k], clip_frame(h['chans'][k], t, k in ('jog', 'idle')), w) for k, t, w in mix if w > 1e-4]
    total = sum(w for _, _, w in mix)
    bones = set().union(*[set(ch['bones']) for ch, _, _ in mix])
    for bn in bones:
        pb = arm.pose.bones[bn]; q = None; acc = 0.0; loc = None
        for ch, f, w in mix:
            comps = ch['bones'].get(bn)
            if not comps: continue
            if 'rotation_quaternion' in comps:
                qi = Q(sample(ch, 'rotation_quaternion', comps['rotation_quaternion'], f, 4)); qi.normalize()
                if q is None: q = qi
                else:
                    if q.dot(qi) < 0: qi.negate()
                    q = q.slerp(qi, w / (acc + w))
            if bn in h['movers'] and 'location' in comps:
                li = V(sample(ch, 'location', comps['location'], f, 3))
                loc = li if loc is None else loc.lerp(li, w / (acc + w))
            acc += w
        if q is not None: pb.rotation_quaternion = q
        if loc is not None: pb.location = loc

def pose_at(h, t_jog, t_idle, w_idle):
    pose_mix(h, [('jog', t_jog, 1 - w_idle), ('idle', t_idle, w_idle)])

# stride: how far the body travels per second of clip time, measured from the planted foot
def stride_speed(h):
    arm = h['arm']; J = h['chans']['jog']; feet = h['spec']['feet']
    samples = []; prev = None
    steps = int(J['hi'] - J['lo'])
    for k in range(steps + 1):
        pose_at(h, k / FPS, 0, 0); bpy.context.view_layer.update()
        ps = [arm.matrix_world @ arm.pose.bones[f].head for f in feet]
        low = min(ps, key=lambda p: p.z)
        hips = arm.matrix_world @ arm.pose.bones[0].head if False else None
        if prev is not None:
            pl, pi = prev
            if pi == ps.index(low):
                samples.append((pl.y - low.y) * FPS)  # forward is -Y before the turn; planted foot slides +Y
        prev = (low, ps.index(low))
    samples = sorted(abs(s) for s in samples if abs(s) > 0.05)
    v = samples[len(samples) // 2] if samples else 2.0
    return v

# ------------------------------------------------------------------ motion
# v59 physics: the sign is a 180 kg slab sliding on the stage. Four pushers ramp their force up step by step
# (a pulse per footfall), static friction holds it until the push beats it, kinetic friction brakes it after the
# release, and it stops dead where friction says — no hand-made easing. Integrated at 1/960 s, then tabulated.
G = 9.81; MASS = 180.0; MU_S = 0.45; MU_K = 0.35; STEP_HZ = 2.6
X0 = -5.0; BRACE = 0.28           # shoulders on the sign, legs loaded, before it breaks loose — the sign tip is in frame from the first frame (no empty opening)
DT = 1 / 960
def simulate(f_peak, t_rel):
    x, v, t, out, moving = X0, 0.0, 0.0, [], False
    while t < PUSH + SETTLE + JUMPS + 0.5:
        ramp = smooth((t - 0.05) / 0.55) * (1 - smooth((t - t_rel) / 0.12))
        F = f_peak * ramp * (1 + 0.10 * math.sin(2 * math.pi * STEP_HZ * t) ** 2) if t > 0.05 else 0.0
        if not moving:
            if F > MU_S * MASS * G and t >= BRACE: moving = True
        if moving:
            a = (F - MU_K * MASS * G * (1 if v > 0 else 0)) / MASS
            v = max(0.0, v + a * DT)
            if v == 0.0 and t > t_rel: moving = False
            x += v * DT
        out.append((t, x, v)); t += DT
        if t > t_rel and not moving and x > X0: break      # at rest again: the rest of the timeline is constant
    stop = t
    while t < PUSH + SETTLE + JUMPS + 0.5: out.append((t, x, 0.0)); t += DT
    return out, x, stop
def solve():
    lo_t, hi_t = 1.8, PUSH - 0.05
    for _ in range(26):                       # release time so the slide ends exactly at PUSH …
        t_rel = (lo_t + hi_t) / 2
        lo_f, hi_f = MU_S * MASS * G * 1.01, MU_S * MASS * G * 6
        for _ in range(32):                   # … and the push force so it stops exactly at x = 0
            f = (lo_f + hi_f) / 2; out, x, stop = simulate(f, t_rel)
            if x > 0: hi_f = f
            else: lo_f = f
        if stop > PUSH: hi_t = t_rel
        else: lo_t = t_rel
    return out, f, t_rel, stop
SIM, F_PEAK, T_REL, T_STOP = solve()
print('PHYSICS push force', round(F_PEAK), 'N · release', round(T_REL, 3), 's · stop', round(T_STOP, 3), 's · x', round(SIM[-1][1], 4))
def _lookup(t, k):
    i = min(len(SIM) - 2, max(0, int(t / DT))); f = clamp((t - SIM[i][0]) / DT)
    return SIM[i][k] + (SIM[i + 1][k] - SIM[i][k]) * f
def sign_x(t): return _lookup(max(0.0, t), 1)
def speed(t, dt=None): return _lookup(max(0.0, t), 2)
# the slab's pitch is a damped spring driven by its own acceleration (tips back while it speeds up, rocks forward
# when friction stops it); ζ 0.35, ω 9 rad/s
PITCH = []
def _pitch():
    th, om, prev_v = 0.0, 0.0, 0.0; W, Z = 9.0, 0.35
    for (t, x, v) in SIM:
        a = (v - prev_v) / DT; prev_v = v
        drive = -a * 0.0045
        om += (-W * W * (th - drive) - 2 * Z * W * om) * DT; th += om * DT
        PITCH.append(th)
_pitch()
def sign_pitch(t):
    i = min(len(PITCH) - 1, max(0, int(max(0.0, t) / DT))); return PITCH[i]

# IK targets attached to the sign
for name, h in heroes.items():
    arm, c = h['arm'], h['cast']
    if name == 'kai':
        ex = left_edge(SIGN_CZ + 0.05)
        c['x'] = ex - 0.5
        tgt = {'R': (ex - 0.03, -0.07, SIGN_CZ + 0.16), 'L': (ex - 0.03, 0.07, SIGN_CZ - 0.02)}
    else:
        tz = lambda x: top_z(x) + 0.035
        tgt = {'R': (c['x'] + 0.30, -0.02, tz(c['x'] + 0.30)), 'L': (c['x'] + 0.52, 0.06, tz(c['x'] + 0.52))}
    up_l, fo_l, ha_l, up_r, fo_r, ha_r = h['spec']['arm']
    for side, fore, upper in (('L', fo_l, up_l), ('R', fo_r, up_r)):
        e = bpy.data.objects.new(f'{name}_{side}_hand', None); e.parent = sign; e.location = tgt[side]; sc.collection.objects.link(e)
        chain, b = 1, arm.pose.bones[fore]
        while b.parent and b.name != upper: b = b.parent; chain += 1
        ik = arm.pose.bones[fore].constraints.new('IK'); ik.target = e; ik.chain_count = chain; ik.use_stretch = False
        h.setdefault('ik', []).append(ik)
    def proper_parent(b):
        p = b.parent
        while p is not None and 'scaleCompensation' in p.name: p = p.parent
        return p
    legs = []; h['foot_ik'] = []
    for f in h['spec']['feet']:
        knee = proper_parent(arm.pose.bones[f]); thigh = proper_parent(knee); legs.append((thigh.name, knee.name))
        e = bpy.data.objects.new(f'{name}_{f}_plant', None); sc.collection.objects.link(e)
        chain, b = 0, arm.pose.bones[f].parent
        while b is not None and b.name != thigh.name: b = b.parent; chain += 1
        ik = arm.pose.bones[f].constraints.new('IK'); ik.target = e; ik.use_tail = False
        ik.chain_count = chain + 1; ik.use_stretch = False; ik.influence = 0.0
        h['foot_ik'].append((f, e, ik))
    h['legs'] = legs; print('LEGS', name, legs)
    # ankle height above the sole in the idle pose (for ground contact)
    h['root'].location = (0, 0, 0); h['root'].rotation_euler = (0, 0, 0)
    for _, _, ik in h['foot_ik']: ik.influence = 0
    for ik in h.get('ik', []): ik.influence = 0
    pose_at(h, 0, 0, 1); bpy.context.view_layer.update()
    h['ankle'] = min((arm.matrix_world @ arm.pose.bones[f].head).z for f in h['spec']['feet'])
    print('ANKLE', name, round(h['ankle'], 3))
    h['speed'] = stride_speed(h)
    print('STRIDE', name, round(h['speed'], 3))

layout = {'fps': FPS, 'frames': TOTAL, 'push': PUSH, 'settle': SETTLE, 'jumps': JUMPS, 'sign': [], 'events': []}
from bpy_extras.object_utils import world_to_camera_view
def screen(p):
    v = world_to_camera_view(sc, cam, p); return [round(v.x, 4), round(1 - v.y, 4)]

for name, h in heroes.items():   # resolve jump targets: standing on the sign top or beside it on the floor
    c = h['cast']; x, y, z = c['to']
    c['sit'] = z == 'sit'
    c['to'] = V((x, y, top_z(x) + 0.075 if z == 'sit' else top_z(x) - 0.02 if z == 'top' else z))
    c['from'] = V((c['x'], c['y'], 0))
    c['land'] = c['jump'] + TAKEOFF + c['air']

def ballistic_z(z0, z1, T, u):
    # height under gravity for a flight of T seconds from z0 to z1: z = z0 + vz·t − g·t²/2
    tt = u * T; vz = (z1 - z0) / T + G * T / 2
    return z0 + vz * tt - G * tt * tt / 2
_SPIN = []
def _spin_table(n=400):
    acc = [0.0]
    for k in range(n):
        u = (k + .5) / n
        if u < 0.06 or u > 0.92: w = 0.0
        else:
            tuck = math.sin(math.pi * clamp((u - .05) / .85))
            w = 1.0 / (1.0 - 0.55 * tuck)                  # I shrinks when tucked → ω grows (L = I·ω constant)
        acc.append(acc[-1] + w)
    _SPIN.extend(a / acc[-1] for a in acc)
_spin_table()
def spin_frac(u):
    u = clamp(u); i = min(len(_SPIN) - 2, int(u * (len(_SPIN) - 1))); f = u * (len(_SPIN) - 1) - i
    return _SPIN[i] + (_SPIN[i + 1] - _SPIN[i]) * f

def hero_state(h, t, w_idle, jog_t):
    c = h['cast']; tj = t - c['jump']
    if tj < 0:   # pushing / settling
        mix = [('jog', jog_t, 1 - w_idle), ('idle', t, w_idle)]
        pos = c['from'].copy(); air = 0.0
    else:
        u = clamp((tj - TAKEOFF) / c['air'])
        pos = c['from'].lerp(c['to'], u)                    # v59: constant horizontal velocity in the air
        pos.z = ballistic_z(c['from'].z, c['to'].z, c['air'], u)   # and a true g = 9.81 parabola
        tl = t - c['land']
        w_jump = 1 - smooth(tl / 0.08) if tl > -0.05 else 1.0
        w_em = smooth((tl - 0.35) / 0.35)
        mix = [('idle', t, (1 - smooth(tj / 0.12)) * 1.0), ('jump', min(tj, 0.46), w_jump * smooth(tj / 0.12)),
               ('land', max(tl, 0), (1 - w_jump) * (1 - w_em)), (c['emote'], max(tl - 0.35, 0) * c.get('em_speed', 1.0) + c.get('em_ofs', 0.0), w_em)]
        air = 1.0 if 0 < u < 1 else 0.0
    return mix, pos

def aim_bone(arm, bn, world_dir, w, child=None):
    # rotate a pose bone (in armature space, about its head) so it points along world_dir; w blends from the clip pose
    pb = arm.pose.bones[bn]
    want = (arm.matrix_world.inverted().to_3x3() @ world_dir).normalized()
    M = pb.matrix.copy(); head = M.to_translation()
    cur = ((arm.pose.bones[child].head if child else pb.tail) - pb.head).normalized()   # rig tails can point anywhere
    R = Q((1, 0, 0, 0)).slerp(cur.rotation_difference(want), w)
    R4 = R.to_matrix().to_4x4()
    N = Matrix.Translation(head) @ R4 @ Matrix.Translation(-head) @ M
    pb.matrix = N
    bpy.context.view_layer.update()

def legs_pose(h, thigh_dir, shin_dir, w, spread=0.16):
    # body-relative directions (root space: forward -Y, up +Z) → world, one leg each side
    if w <= 1e-3: return
    R = h['root'].matrix_world.to_3x3().normalized()
    mid = pelvis(h)
    for (thigh, knee), foot in zip(h['legs'], h['spec']['feet']):
        side = 1 if (h['arm'].matrix_world @ h['arm'].pose.bones[thigh].head - mid).dot(R @ V((1, 0, 0))) >= 0 else -1
        td = V(thigh_dir) + V((spread * side, 0, 0))
        aim_bone(h['arm'], thigh, R @ td.normalized(), w, knee)
        aim_bone(h['arm'], knee, R @ V(shin_dir).normalized(), w, foot)

def pelvis(h):
    a = h['arm']; ps = [a.matrix_world @ a.pose.bones[t].head for t, _ in h['legs']]
    return (ps[0] + ps[1]) / 2

def flip_frame(h, t, dz):
    # the flipper: crouch → jump with a forward somersault about the hips (tucked) → lands sitting on the top edge
    c = h['cast']; tj = t - c['jump']; tl = t - c['land']
    u = clamp((tj - TAKEOFF) / c['air'])
    turn = smooth((tj - TAKEOFF - c['air'] * .55) / (c['air'] * .5))
    yaw = 90 + (c['yaw'] - 90) * turn
    ang = 2 * math.pi * spin_frac(u) if tj > TAKEOFF else 0   # spins faster tucked (angular momentum is kept)
    lean = c['settle_lean'] * (1 - smooth(tj / .2))
    if tl < 0:
        w_em = 0.0
        mix = [('idle', t, 1 - smooth(tj / .12)), ('jump', min(max(tj, 0), 0.46), smooth(tj / .12))]
    else:
        w_em = smooth((tl - 0.15) / 0.4)
        mix = [('land', min(tl, .3), 1 - w_em), (c['emote'], max(tl - .15, 0), w_em)]
    # hips path: from the standing pelvis to the seat, ballistic with a high apex
    root = h['root']
    rot = Matrix.Rotation(math.radians(yaw), 4, 'Z') @ Matrix.Rotation(math.radians(lean), 4, 'Y')
    axis = (Matrix.Rotation(math.radians(yaw), 3, 'Z') @ V((0, 1, 0))).normalized()
    root.matrix_world = Matrix.Translation(V((sign.location.x + c['from'].x, c['from'].y, 0))) @ rot
    bpy.context.view_layer.update()
    pose_mix(h, mix); bpy.context.view_layer.update()
    tuck = math.sin(math.pi * clamp((u - .05) / .85)) if 0 < u < 1 else 0.0
    sit = smooth(clamp((u - .8) / .2)) if tl < 0 else 1.0
    if tj > 0: legs_pose(h, (0, -1, .55), (0, .75, -1), tuck * .95)          # knees to the chest
    if u > .75: legs_pose(h, (0, -1, -.1), (0, -.12, -1), sit)              # thighs on the sign, shins hanging
    if 0 < tj < TAKEOFF + .05: legs_pose(h, (0, -.5, -1), (0, .5, -1), math.sin(math.pi * clamp(tj / (TAKEOFF + .05))) * .5)  # crouch
    p0 = pelvis(h)
    # the pelvis is not above the root origin: keep that offset (captured once, on the first flip frame of the
    # sequential layout pass) so the hand-over from pushing to the flip has no jump — motion blur would show it
    ofs = h.setdefault('pofs', V((p0.x - (sign.location.x + c['from'].x), p0.y - c['from'].y, 0)))
    start = V((sign.location.x + c['from'].x + ofs.x, c['from'].y + ofs.y, h.setdefault('hip0', p0.z)))
    goal = V((sign.location.x + c['to'].x, c['to'].y, c['to'].z + dz))
    want = start.lerp(goal, u); want.z = ballistic_z(start.z, goal.z, c['air'], u)   # the hips fly a real parabola
    if tj <= TAKEOFF: want = start.copy(); want.z = p0.z
    if tl > 0: want = goal
    if tl > 0: want = goal + V((0, 0, -0.035 * math.exp(-tl * 7) * math.cos(tl * 14)))   # seat compression
    flipM = Matrix.Translation(want) @ Matrix.Rotation(ang, 4, axis) @ Matrix.Translation(-p0)
    root.matrix_world = flipM @ root.matrix_world
    bpy.context.view_layer.update()
    # the hand that isn't waving takes weight on the sign top beside the hip
    hand = bpy.data.objects[f"{next(k for k, v in heroes.items() if v is h)}_L_hand"]
    hx = c['to'].x + 0.27
    hand.location = (hx, 0.0, top_z(hx) + 0.03)
    w = smooth((tl - 0.1) / 0.3) if tl > 0 else 0.0
    h['ik'][0].influence = w; h['ik'][1].influence = 0.0
    bpy.context.view_layer.update()

def support_z(h, wx, dz):
    c = h['cast']
    if c['to'].z > 0.1: return top_z(wx - sign.location.x) + dz - 0.005
    return 0.0

def plant_feet(h, t, dz, fr=None, layout=False):
    # physics contact after the landing: soles rest on the support surface (floor or the sign's top), then each
    # foot is pinned where it touched down so the emote can't slide it. v60: heroes with free_feet (kick, dance)
    # release a foot the moment the clip lifts it and re-pin it where it lands again (a real contact model).
    # The contact state is logged per frame in the sequential layout pass; render sub-frames read that log.
    c = h['cast']; tl = t - c['land']; arm = h['arm']; free = c.get('free_feet', False)
    for _, _, ik in h['foot_ik']: ik.influence = 0.0
    if tl < -0.02:
        h.pop('plant', None)
        return
    bpy.context.view_layer.update()
    feet = [arm.matrix_world @ arm.pose.bones[f].head for f in h['spec']['feet']]
    want = max(support_z(h, p.x, dz) for p in feet) + h['ankle']
    low = min(p.z for p in feet)
    h['root'].location.z += (want - low) * smooth((tl + .02) / .06)
    bpy.context.view_layer.update()
    if tl < 0.22: return
    feet = [arm.matrix_world @ arm.pose.bones[f].head for f in h['spec']['feet']]
    low = min(p.z for p in feet)
    log = h.setdefault('plant_log', {})
    if layout:
        plants = h.setdefault('plant', [None, None])
        for i, p in enumerate(feet):
            lift = p.z - low
            if free and lift > 0.05: plants[i] = None                 # the clip lifts this foot: let it go
            elif plants[i] is None and (lift < 0.025 or not free): plants[i] = p.copy()   # touch-down: pin here
        log[int(fr)] = [q.copy() if q is not None else None for q in plants]
    else:
        plants = log.get(int(math.floor(fr + 1e-6)), [None, None]) if fr is not None else h.get('plant', [None, None])
    wb = smooth((tl - 0.22) / 0.15)
    for (f, e, ik), p, q in zip(h['foot_ik'], plants, feet):
        if p is None: continue
        wl = 1 - smooth((q.z - low - 0.02) / 0.04) if free else 1.0
        e.location = (p.x + (sign.location.x - h.setdefault('plant_sx', sign.location.x)), p.y, support_z(h, p.x, dz) + h['ankle'])
        ik.influence = wb * wl
    bpy.context.view_layer.update()

# ------------------------------------------------------------------ emotions (v59 prompt §3)
# blinks: fast close, short hold, slower open; none at take-off or in the air. Times in seconds of video time.
BLINKS = {'kai': (1.12, 3.72, 5.62), 'aiko': (0.58, 2.41, 3.66, 6.28), 'ren': (1.63, 3.81, 5.95), 'yuna': (0.93, 2.87, 3.7, 5.4, 6.6)}
EMOTE_FACE = {   # each hero's own landing emotion: the weights the face settles to
    'guide':   dict(smile=.75, eye_smile=.25, brow_up=.3),    # Kai: confident, presents the logo
    'wave':    dict(smile=1.0, eye_smile=.9, brow_up=.4),     # Aiko: delighted after the somersault
    'respond': dict(smile=.55, eye_smile=.2, brow_up=.15),    # Ren: calm, quietly pleased
    'byebye':  dict(smile=.9, eye_smile=.55, brow_up=.5),     # Yuna: bright hello
    'kick':    dict(determined=.55, smile=.4, brow_up=.1),    # Kai v60: focused, a cocky half-smile
    'punch':   dict(determined=.6, smile=.3),                 # Ren v60: fierce, controlled
    'dance':   dict(smile=1.0, eye_smile=.7, brow_up=.45),    # Yuna v60: pure joy
}
def blink_w(name, t):
    w = 0.0
    for t0 in BLINKS[name]:
        d = t - t0
        if 0 <= d < .05: w = max(w, smooth(d / .05))
        elif .05 <= d < .08: w = 1.0
        elif .08 <= d < .19: w = max(w, 1 - smooth((d - .08) / .11))
    return w
def emotion(name, h, t):
    c = h['cast']; f = dict(blink=0.0, eye_smile=0.0, smile=0.0, determined=0.0, brow_up=0.0)
    # pushing: effort, pulsing with every stride (the shove), easing off as the sign stops
    push = smooth(t / .3) * (1 - smooth((t - (PUSH - .2)) / .45))
    stroke = .5 + .5 * math.sin(2 * math.pi * (STEP_HZ * t + c['phase']))
    f['determined'] = push * (.55 + .3 * stroke)
    # the sign stops: relief — a small smile and a breath before the jump
    rel = smooth((t - PUSH) / .25) * (1 - smooth((t - c['jump']) / .15))
    f['smile'] += .35 * rel; f['brow_up'] += .2 * rel
    # crouch → take-off: focus; in the air: excitement (brows up, mouth opening into a smile)
    tj = t - c['jump']; land = c['land']; tl = t - land
    if 0 <= tj < TAKEOFF: f['determined'] = max(f['determined'], .45 * smooth(tj / .08))
    air = smooth((tj - TAKEOFF + .03) / .1) * (1 - smooth((tl + .02) / .06))
    if c.get('flip'): f['eye_smile'] += .6 * air; f['smile'] += .8 * air     # eyes squeezed with joy through the somersault
    else: f['brow_up'] += .9 * air; f['smile'] += .45 * air
    # landing: a reflex squint on impact, then the hero's own emotion settles in
    if tl >= 0:
        squint = math.exp(-tl / .07) * (1 - math.exp(-tl / .012))
        f['blink'] = max(f['blink'], .9 * squint)     # peaks ≈ .55
        em = EMOTE_FACE[c['emote']]; k = smooth((tl - .05) / .3)
        pulse = 1 + .15 * math.exp(-((tl - .4) / .15) ** 2)           # the greeting beat: brows lift a little more
        for key, v in em.items(): f[key] = max(f[key] * (1 - k), v * k * (pulse if key == 'brow_up' else 1))
    f['blink'] = max(f['blink'], blink_w(name, t))
    # a blink closes the lids from wherever they are: lid-moving keys fade under it (no double rotation)
    b = _c01(f['blink']); f['eye_smile'] *= 1 - b; f['determined'] *= 1 - .7 * b
    return f
def _c01(x): return max(0.0, min(1.0, x))

def pose_frame(fr, events=None):
    t = fr / FPS
    for name, h in heroes.items(): h['face'].set(**({} if os.environ.get('CQ_NOFACE') else emotion(name, h, t)))
    sign.location.x = sign_x(t)
    # physics: the slab pitches back a little while it accelerates, and dips + rocks when someone lands on top
    dz = 0.0; roll = 0.0
    for h in heroes.values():
        c = h['cast']
        if c['to'].z > 0.1 and t > c['land']:
            d = t - c['land']; k = math.exp(-d * 6.5)
            dz -= 0.03 * k * math.cos(d * 17)
            roll += (0.9 if c['to'].x < 0 else -0.9) * k * math.sin(d * 15)
    sign.location.z = dz
    sign.rotation_euler = (sign_pitch(t), math.radians(roll), 0)
    w_idle = smooth((t - (PUSH - 0.25)) / 0.6)
    dist = sign_x(t) - X0          # the slab never moves backwards: travelled distance is exact
    for name, h in heroes.items():
        c = h['cast']
        if c.get('flip') and t >= c['jump']:
            for ik in h['ik']: ik.influence = 0.0
            for _, _, ik in h['foot_ik']: ik.influence = 0.0
            flip_frame(h, t, dz)
            continue
        jog_t = dist / h['speed'] + c['phase'] * (h['chans']['jog']['hi'] - h['chans']['jog']['lo']) / FPS
        mix, pos = hero_state(h, t, w_idle, jog_t)
        pose_mix(h, mix)
        lean = (c['lean'] + (c['settle_lean'] - c['lean']) * w_idle) * (1 - smooth((t - c['jump'] + .1) / .25))
        turn = smooth((t - c['jump'] + .05) / .45)
        yaw = 90 + (c['yaw'] - 90) * turn
        if c['to'].z > 0.1 and t > c['land']: pos.z += dz      # riders move with the slab
        h['root'].location = (sign.location.x + pos.x, pos.y, pos.z)
        h['root'].rotation_euler = (0, math.radians(lean), math.radians(yaw))
        for ik in h['ik']: ik.influence = 1 - smooth((t - (c['jump'] - .3)) / .25)
        plant_feet(h, t, dz, fr, events is not None)
    bpy.context.view_layer.update()
    if events is not None:   # foot contacts (dust), landings (burst) — the site's physics layer spawns from these
        for name, h in heroes.items():
            arm = h['arm']; prev = h.setdefault('feet_prev', {})
            flying = h['cast'].get('flip') and t >= h['cast']['jump']   # no footsteps while flipping / seated
            for f in ([] if flying else h['spec']['feet']):
                p = arm.matrix_world @ arm.pose.bones[f].head
                ground = h['root'].location.z
                down = p.z - ground < 0.13
                if down and not prev.get(f, True):
                    events.append({'t': round(t, 3), 'kind': 'step', 'who': name, 'at': screen(p)})
                prev[f] = down
            c = h['cast']
            if t - 1 / FPS < c['land'] <= t:   # the frame that crosses the landing
                at = pelvis(h) if c.get('sit') else h['root'].location
                events.append({'t': round(t, 3), 'kind': 'land', 'who': name, 'at': screen(at), 'top': c['to'].z > 0.1})
        if abs(t - PUSH) < 0.5 / FPS:
            events.append({'t': round(t, 3), 'kind': 'stop', 'at': screen(sign.matrix_world @ V((px(IW, 0) - .1, -DEPTH / 2, SIGN_CZ)))})
    corners = [sign.matrix_world @ V((px(0, 0), -DEPTH / 2, pz(0, 0))), sign.matrix_world @ V((px(IW, 0), -DEPTH / 2, pz(0, IH)))]
    cv = [world_to_camera_view(sc, cam, p) for p in corners]
    return [round(cv[0].x, 5), round(1 - cv[0].y, 5), round(cv[1].x, 5), round(1 - cv[1].y, 5)]

layout['floor'] = screen(V((0, 0, 0)))[1]
for fr in range(TOTAL):
    layout['sign'].append(pose_frame(fr, layout['events']))
    for h in heroes.values():   # secondary motion runs forward in time with the film (720 Hz substeps)
        if h['springs'] and not os.environ.get('CQ_NOSPRING'):
            if fr == 100: h['springs'].validate()
            h['springs'].step(fr, FPS, init=(fr == 0))
if os.environ.get('CQ_SPRINGDEBUG'):   # largest swing per bone (angle from the animated pose) at a few times
    for name, h in heroes.items():
        sp = h['springs']
        if not sp: continue
        depth = {}
        for d in sp.bones: depth[d['name']] = depth.get(d['parent'], 0) + 1 if d['sim_parent'] else 1
        for fr in (300, 480, 600, 720, 839):
            q = sp.frames[fr]; top = sorted(((math.degrees(v.angle), n) for n, v in q.items()), reverse=True)[:6]
            print('SWING', name, fr, [(round(a), n[-14:], depth[n]) for a, n in top])
        print('SWING tip error', name, round(sp.tip_err, 6), 'scale', [round(x, 4) for x in h['arm'].matrix_world.to_scale()])
    raise SystemExit
json.dump(layout, open(os.path.join(OUT, 'layout.json'), 'w'))
print('LAYOUT final sign rect', layout['sign'][-1])

# v59: the pose is set by Python, so motion blur needs it at every sub-frame the renderer samples
CLOSE = None
BODY = CLOSEUP.startswith('body:')
if CLOSEUP.startswith(('face:', 'body:')):   # review mode: a camera on one hero (face 85 mm / whole body), film camera's side
    ch = heroes[CLOSEUP[5:]]; cd2 = bpy.data.cameras.new('close'); cd2.lens = 85; cd2.dof.use_dof = False
    CLOSE = bpy.data.objects.new('close', cd2); sc.collection.objects.link(CLOSE); sc.camera = CLOSE
    sc.render.resolution_x = sc.render.resolution_y = 720; sc.render.resolution_percentage = 100
    hb = max((b for b in ch['arm'].pose.bones if 'head' in b.name.lower()), key=lambda b: b.head.z)
def _on_frame(scene, depsgraph=None):
    ft = scene.frame_current + scene.frame_subframe
    pose_frame(ft)
    for h in heroes.values():
        if h['springs'] and h['springs'].frames: h['springs'].apply(ft)
    if CLOSE:
        hd = ch['arm'].matrix_world @ hb.head + V((0, 0, .08))
        if BODY: hd = V((hd.x, hd.y, hd.z - .75))
        CLOSE.location = hd + (cam.matrix_world.translation - hd).normalized() * (3.4 if BODY else 0.9)
        CLOSE.rotation_euler = (hd - CLOSE.location).to_track_quat('-Z', 'Y').to_euler()
bpy.app.handlers.frame_change_pre.append(_on_frame)
sc.frame_start, sc.frame_end = 0, TOTAL - 1
for fr in (PICK or range(FIRST, LAST + 1, STEP)):
    sc.frame_set(fr)
    sc.render.filepath = os.path.join(OUT, f'f{fr:04d}.png')
    bpy.ops.render.render(write_still=True)
    print('FRAME', fr, flush=True)
