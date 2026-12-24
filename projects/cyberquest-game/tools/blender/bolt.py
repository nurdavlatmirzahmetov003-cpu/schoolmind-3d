# BOLT — golden-eagle scout companion (fast, fragile), realistic pass.
# blender -b -P tools/blender/bolt.py -- assets-src/m5/bolt.glb [preview.png]
# Continuous skinned body (skin sculpt) with baked feather-scale texture (dark brown body, golden nape), a sculpted
# head with a hooked yellow beak and amber eyes ("BOLT_Eyes", recoloured per mood), wings and tail built from real
# feather cards (a painted feather texture with alpha: shaft, vanes, barbs) — primaries, secondaries, tertials and
# coverts — parented to a 3-segment wing rig. Small cyan cyber accents (wing-tip LEDs, collar band). Wingspan ≈ 1.5 m.
import bpy, math, sys, os, random
sys.path.append(os.path.dirname(__file__))
from common import *
from organic import *
from mathutils import Vector as V3

out, prev = (args() + [None, None])[:2]
reset()
random.seed(7)
TEX = os.path.abspath('assets-src/m5/tex')

# ---------- body ----------
N = [('tailbase', (0, 0.2, 0.0), (0.05, 0.035), None),
     ('rump', (0, 0.1, 0.01), (0.075, 0.065), 'tailbase'),
     ('body', (0, -0.02, 0.02), (0.09, 0.085), 'rump'),
     ('chest', (0, -0.12, 0.02), (0.085, 0.09), 'body'),
     ('neck', (0, -0.2, 0.06), (0.055, 0.055), 'chest'),
     ('head', (0, -0.25, 0.09), (0.045, 0.045), 'neck')]
for s, x in (('L', 1), ('R', -1)):
    N += [(f'thigh{s}', (0.045 * x, 0.04, -0.05), (0.04, 0.045), 'body'), (f'shank{s}', (0.045 * x, 0.02, -0.13), (0.016, 0.016), f'thigh{s}')]
HC = (0, -0.27, 0.1)
head = sculpt_head('BOLT_Head', HC, (0.048, 0.056, 0.046), [
    ('bump', (0.5, -0.6, 0.55), 0.3, 0.1), ('bump', (-0.5, -0.6, 0.55), 0.3, 0.1),      # heavy brow ridges (eagle frown)
    ('bump', (0.55, -0.7, 0.25), 0.22, -0.12), ('bump', (-0.55, -0.7, 0.25), 0.22, -0.12),  # eye sockets under the brow
    ('pull', (0, -1, 0), 0.45, 0.012), ('bump', (0, 0.8, 0.3), 0.5, 0.15),               # nape feathers volume
], pitch=-5)
body = skin_body('BOLT_Body', N, voxel=0.0028, smooth_iters=8, decimate_to=30000, extra=[head])
def surface(origin, direction):
    ok, loc, nrm, _ = body.ray_cast(V3(origin) - V3(direction) * 0.3, V3(direction))
    return (loc, nrm) if ok else (V3(origin), V3((0, -1, 0)))
EYE = [surface((0.03 * x, -0.29, 0.11), V3((-1 * x, 0.25, -0.05)).normalized()) for x in (1, -1)]

def plumage(n, l, b, tc):
    pos = tc.outputs['Object']
    def near(p, r0, r1):
        d = n.new('ShaderNodeVectorMath'); d.operation = 'DISTANCE'; l.new(pos, d.inputs[0]); d.inputs[1].default_value = tuple(p)
        m = n.new('ShaderNodeMapRange'); m.inputs['From Min'].default_value = r1; m.inputs['From Max'].default_value = r0; l.new(d.outputs['Value'], m.inputs['Value']); return m.outputs['Result']
    def paint(prev, mask, hexcol):
        mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; l.new(mask, mx.inputs['Factor']); l.new(prev, mx.inputs['A']); mx.inputs['B'].default_value = (*hexc(hexcol), 1); return mx.outputs['Result']
    # overlapping feather scales: voronoi cells stretched along the body
    mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.7, 0.55, 1.7); l.new(pos, mp.inputs['Vector'])
    vor = n.new('ShaderNodeTexVoronoi'); vor.inputs['Scale'].default_value = 70; l.new(mp.outputs['Vector'], vor.inputs['Vector'])
    edge = n.new('ShaderNodeTexVoronoi'); edge.feature = 'DISTANCE_TO_EDGE'; edge.inputs['Scale'].default_value = 70; l.new(mp.outputs['Vector'], edge.inputs['Vector'])
    em = n.new('ShaderNodeMapRange'); em.inputs['From Min'].default_value = 0.0; em.inputs['From Max'].default_value = 0.12; l.new(edge.outputs['Distance'], em.inputs['Value'])
    base = n.new('ShaderNodeMix'); base.data_type = 'RGBA'; base.inputs['A'].default_value = (*hexc('#2c1b10'), 1); base.inputs['B'].default_value = (*hexc('#5a3a20'), 1)
    l.new(vor.outputs['Distance'], base.inputs['Factor'])
    shade = n.new('ShaderNodeMix'); shade.data_type = 'RGBA'; shade.blend_type = 'MULTIPLY'; shade.inputs['Factor'].default_value = 0.28; l.new(base.outputs['Result'], shade.inputs['A'])
    inv = n.new('ShaderNodeMapRange'); inv.inputs['To Min'].default_value = 0.35; inv.inputs['To Max'].default_value = 1.0; l.new(em.outputs['Result'], inv.inputs['Value'])
    l.new(inv.outputs['Result'], shade.inputs['B'])
    c = shade.outputs['Result']
    c = paint(c, near((0, -0.235, 0.125), 0.035, 0.08), '#c9952f')    # golden nape (golden eagle)
    c = paint(c, near(HC, 0.02, 0.06), '#b78a3a')
    for e, _ in EYE: c = paint(c, near(e, 0.007, 0.012), '#1a120b')
    l.new(c, b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.7; b.inputs['Sheen Weight'].default_value = 0.5
    bump = n.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.25; bump.inputs['Distance'].default_value = 0.002
    l.new(em.outputs['Result'], bump.inputs['Height']); l.new(bump.outputs['Normal'], b.inputs['Normal'])
pl = node_mat('BOLT_Plumage', plumage); body.data.materials.append(pl)
unwrap(body); bake_textures(body, pl, 2048, TEX, 'bolt', passes=('base', 'normal', 'rough'))

# ---------- feather texture (painted in Python, with alpha) ----------
FW, FH = 128, 512
img = bpy.data.images.new('BOLT_FeatherTex', FW, FH, alpha=True)
px = [0.0] * (FW * FH * 4)
for y in range(FH):
    t = y / (FH - 1)                     # 0 = quill, 1 = tip
    half = 0.5 * (0.35 + 0.65 * math.sin(min(1, t * 1.15) * math.pi * 0.62)) * (1 - max(0, t - 0.86) * 4)  # vane outline
    for x in range(FW):
        u = (x + 0.5) / FW - 0.5; i = (y * FW + x) * 4
        if not (abs(u) < half and t > 0.06): continue
        shaft = abs(u) < 0.025
        barb = 0.5 + 0.5 * math.sin((t * 90 + abs(u) * 40) * math.pi)          # angled barbs
        band = 0.8 + 0.2 * math.sin(t * 22)                                     # faint bars
        tipdark = 1 - 0.45 * max(0, t - 0.7) / 0.3
        if shaft: r, g, bb = 0.62, 0.52, 0.36
        else:
            k = (0.75 + 0.25 * barb) * band * tipdark
            r, g, bb = 0.33 * k, 0.21 * k, 0.11 * k
        edge = max(0, min(1, (half - abs(u)) / 0.04))
        px[i:i + 4] = [r, g, bb, edge]
img.pixels = px
img.filepath_raw = os.path.join(TEX, 'bolt_feather.png'); img.file_format = 'PNG'; img.save()
fm = bpy.data.materials.new('BOLT_Feather'); fm.use_nodes = True; fm.blend_method = 'CLIP'; fm.alpha_threshold = 0.45
nt = fm.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; bs = nt.nodes['Principled BSDF']
nt.links.new(t.outputs['Color'], bs.inputs['Base Color']); nt.links.new(t.outputs['Alpha'], bs.inputs['Alpha']); bs.inputs['Roughness'].default_value = 0.65
fm.use_backface_culling = False

def feather(name, root, direction, length, width, lift=0.0, twist=0.0):
    """a gently curved feather card from root along direction (world), UV 0..1 with v along the feather"""
    d = V3(direction).normalized(); side = d.cross(V3((0, 0, 1))).normalized() * width / 2
    verts, faces, uvs = [], [], []
    seg = 6
    for k in range(seg + 1):
        t = k / seg; c = V3(root) + d * length * t + V3((0, 0, lift * math.sin(t * math.pi) - 0.004 * t))
        tw = side * math.cos(twist * t) + V3((0, 0, 1)) * side.length * math.sin(twist * t)
        verts += [c - tw, c + tw]; uvs += [(0, t), (1, t)]
    for k in range(seg): faces.append((2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2))
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.uv_layers.new(name='UV')
    for poly in me.polygons:
        poly.use_smooth = True
        for li in poly.loop_indices: me.uv_layers[0].data[li].uv = uvs[me.loops[li].vertex_index]
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); me.materials.append(fm)
    return ob

# ---------- wings, tail, beak, eyes ----------
extras = []
def ex(o, bone): extras.append((o, bone)); return o
wing_bones = []
cyan = mat('BOLT_Glow', hexc('#67e8f9'), rough=0.3, emit=hexc('#67e8f9'), emit_strength=6)
beakm = mat('BOLT_Beak', hexc('#e8b021'), rough=0.3, clearcoat=0.6)
dark = mat('BOLT_Dark', hexc('#3a2616'), rough=0.75)
eyes = mat('BOLT_Eyes', hexc('#2a1606'), rough=0.05, emit=hexc('#ffb020'), emit_strength=4, clearcoat=1)
for s, x in (('L', 1), ('R', -1)):
    J = [V3((0.06 * x, -0.08, 0.05)), V3((0.25 * x, -0.06, 0.07)), V3((0.46 * x, -0.03, 0.07)), V3((0.68 * x, 0.02, 0.06))]
    for i in range(3):
        wing_bones.append((f'wing{i + 1}{s}', tuple(J[i]), tuple(J[i + 1]), 'chest' if i == 0 else f'wing{i}{s}'))
        a = tube(f'WingArm{i}{s}', [tuple(J[i]), tuple((J[i] + J[i + 1]) / 2 + V3((0, 0, 0.006))), tuple(J[i + 1])], 0.016 - i * 0.004)
        a.data.materials.append(dark); ex(a, f'wing{i + 1}{s}')
    for k in range(10):   # primaries fan out from the hand
        root = J[2] + (J[3] - J[2]) * (k / 10)
        ex(feather(f'Primary{k}{s}', root, V3((x * (0.55 - k * 0.045), 0.85 + k * 0.02, -0.02)), 0.36 - abs(k - 6) * 0.012, 0.075, lift=0.01, twist=0.15 * x), f'wing3{s}')
    for k in range(12):   # secondaries hang from the forearm
        root = J[1] + (J[2] - J[1]) * (k / 11) + V3((0, 0.01, -0.004))
        ex(feather(f'Secondary{k}{s}', root, V3((x * 0.08, 1, -0.02)), 0.27 - k * 0.003, 0.075, lift=0.006), f'wing2{s}')
    for k in range(9):    # tertials near the body
        root = J[0] + (J[1] - J[0]) * (k / 8) + V3((0, 0.012, -0.004))
        ex(feather(f'Tertial{k}{s}', root, V3((x * 0.05, 1, -0.03)), 0.22, 0.07, lift=0.006), f'wing1{s}')
    for row in range(2):  # coverts overlap on top
        for k in range(14):
            p0 = J[0].lerp(J[2], k / 13)
            ex(feather(f'Covert{row}{k}{s}', p0 + V3((0, 0.005, 0.006 + row * 0.004)), V3((x * 0.1, 1, -0.05)), 0.11 - row * 0.03, 0.06, lift=0.004), ('wing1' if k < 7 else 'wing2') + s)
    ex(finish(sphere('TipLED', 0.012, tuple(J[3]), seg=16, rings=8), cyan), f'wing3{s}')
    lg = tube(f'Leg{s}', [(0.045 * x, 0.02, -0.11), (0.045 * x, 0.021, -0.13), (0.045 * x, 0.02, -0.15)], 0.009); lg.data.materials.append(beakm); ex(lg, f'shank{s}')
    for k in (-1, 0, 1):  # talons
        cl = tube(f'Toe{k}{s}', [(0.045 * x, 0.02, -0.15), (0.045 * x + 0.016 * k, -0.01, -0.165), (0.045 * x + 0.02 * k, -0.025, -0.16)], 0.006)
        cl.data.materials.append(beakm); ex(cl, f'shank{s}')
    eye_loc, eye_n = EYE[0 if x > 0 else 1]
    ex(finish(sphere('Eye', 0.011, tuple(eye_loc - eye_n * 0.003), (1, 1, 0.9)), eyes, subdiv=1), 'head')
    ex(finish(sphere('Pupil', 0.0055, tuple(eye_loc + eye_n * 0.006), (1, 0.5, 1)), mat('BOLT_Pupil', (0.005, 0.004, 0.003), rough=0.1), subdiv=1), 'head')
for k in range(12):   # tail fan
    a = math.radians((k - 5.5) * 6.5)
    ex(feather(f'Tail{k}', (math.sin(a) * 0.02, 0.18, 0.0), V3((math.sin(a), math.cos(a), -0.05)), 0.27 - abs(k - 5.5) * 0.006, 0.07, lift=0.004), 'tail')
beak = tube('Beak', [(0, -0.285, 0.098), (0, -0.33, 0.097), (0, -0.358, 0.082), (0, -0.362, 0.058)], 0.022)
for v in beak.data.vertices:  # taper towards the hook
    t = max(0.0, min(1.0, (-v.co.y - 0.285) / 0.08)); c = V3((0, v.co.y, 0.098 - 0.04 * t * t)); v.co = c + (v.co - c) * (1 - 0.75 * t)
    v.co.x *= 0.8  # beaks are narrower than tall
beak.data.materials.append(beakm); ex(beak, 'head')
ex(finish(sphere('Cere', 0.02, (0, -0.29, 0.105), (0.9, 0.8, 0.7)), beakm, subdiv=1), 'head')

# ---------- rig + clips ----------
chains = [['tailbase', 'rump', 'body', 'chest', 'neck', 'head'], ['body', 'thighL', 'shankL'], ['body', 'thighR', 'shankR']]
arm = rig_from_skeleton('BOLT', N, chains, extra=wing_bones + [('tail', (0, 0.12, 0.01), (0, 0.24, 0.0), 'rump')])
skin_to(body, arm)
for o, b in extras: parent_to_bone(o, arm, b)

def sine(n, amp, ph=0.0, axis=0, base=(0, 0, 0), steps=12, kind='rot'):
    out = []
    for i in range(steps + 1):
        v = list(base); v[axis] += amp * math.sin(2 * math.pi * (i / steps + ph)); out.append((round(1 + i * (n - 1) / steps), kind, tuple(v)))
    return out
def hold(n, v, kind='rot'): return [(1, kind, v), (n, kind, v)]
def flap(n, a1, a2):
    k = {}
    for s in 'LR':  # wing bones point along ±X: flapping is a rotation about the bone's local Z (vertical swing)
        sg = 1 if s == 'L' else -1
        k['wing1' + s] = sine(n, a1 * sg, 0, 2); k['wing2' + s] = sine(n, a2 * sg, -0.12, 2); k['wing3' + s] = sine(n, a2 * 0.8 * sg, -0.22, 2)
    return k
def bob(n, a): return [(round(1 + i * (n - 1) / 8), 'loc', (0, 0, a * math.sin(2 * math.pi * i / 8 + 1.2))) for i in range(9)]
Z = (0, 0, 0)
def folded(n):
    return {'wing1L': hold(n, (0, 70, 0)), 'wing1R': hold(n, (0, -70, 0)), 'wing2L': hold(n, (0, 150, 0)), 'wing2R': hold(n, (0, -150, 0))}
action(arm, 'idle', 24, {**flap(24, 34, 20), 'root': bob(24, 0.025), 'head': sine(24, 6, 0.3, 2, steps=8), 'tail': sine(24, 5, 0.2)})
action(arm, 'move', 40, {**flap(40, 7, 5), 'body': hold(40, (-10, 0, 0)), 'head': hold(40, (8, 0, 0)), 'root': bob(40, 0.012), 'tail': sine(40, 4, 0, 2)})
action(arm, 'run', 12, {**flap(12, 42, 26), 'body': hold(12, (-18, 0, 0)), 'head': hold(12, (14, 0, 0))})
action(arm, 'happy', 40, {**flap(40, 40, 25), 'rump': [(1, 'rot', Z), (30, 'rot', (0, 360, 0)), (40, 'rot', (0, 360, 0))], 'root': [(1, 'loc', Z), (15, 'loc', (0, 0, 0.18)), (40, 'loc', Z)]}, loop=False)
action(arm, 'angry', 16, {**flap(16, 28, 18), 'head': hold(16, (-15, 0, 0)), 'body': hold(16, (8, 0, 0)), 'tail': hold(16, (-15, 0, 0))})
action(arm, 'sad', 40, {**flap(40, 5, 3), 'head': hold(40, (25, 0, 0)), 'tail': hold(40, (20, 0, 0)), 'root': bob(40, 0.008)})
action(arm, 'special', 40, {**folded(40), 'body': [(1, 'rot', Z), (10, 'rot', (-40, 0, 0)), (26, 'rot', (-40, 0, 0)), (34, 'rot', (10, 0, 0)), (40, 'rot', Z)],
                            'root': [(1, 'loc', Z), (26, 'loc', (0, -0.3, -0.25)), (40, 'loc', Z)]}, loop=False)
action(arm, 'sleep', 90, {**folded(90), 'head': [(1, 'rot', (35, 0, 40)), (45, 'rot', (38, 0, 40)), (90, 'rot', (35, 0, 40))], 'root': hold(90, (0, 0, -0.05), 'loc')})
action(arm, 'sit', 60, {**folded(60), 'head': sine(60, 25, 0, 2, steps=8), 'tail': hold(60, (15, 0, 0))})
action(arm, 'surprised', 20, {**flap(20, 50, 30), 'root': [(1, 'loc', Z), (5, 'loc', (0, 0.1, 0.12)), (20, 'loc', Z)], 'head': [(1, 'rot', Z), (5, 'rot', (-25, 0, 0)), (20, 'rot', Z)]}, loop=False)
action(arm, 'play', 48, {**flap(48, 45, 28), 'rump': [(1, 'rot', Z), (24, 'rot', (360, 0, 0)), (48, 'rot', (360, 0, 0))], 'root': [(1, 'loc', Z), (24, 'loc', (0, 0, 0.25)), (48, 'loc', Z)]}, loop=False)
action(arm, 'eat', 48, {**folded(48), 'neck': [(1, 'rot', Z), (10, 'rot', (50, 0, 0)), (16, 'rot', (20, 0, 0)), (22, 'rot', (50, 0, 0)), (30, 'rot', (20, 0, 0)), (48, 'rot', Z)]}, loop=False)

if prev: preview(prev, target=tuple(float(v) for v in os.environ.get('TG', '0,0,0.03').split(',')), dist=float(os.environ.get('DI', 2.0)), azim=float(os.environ.get('AZ', -30)), elev=float(os.environ.get('EL', 22)))
if out: export_glb(out)
print('BOLT done', len(body.data.polygons), len(extras))
