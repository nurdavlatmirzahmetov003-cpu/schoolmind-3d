# SHADOW - black cyber-fox (stealth, playful), realistic pass.
# blender -b -P tools/blender/shadow.py -- assets-src/m5/shadow.glb [preview.png]
# Slim continuous body (skin sculpt), long pointed muzzle, big ears, a huge bushy tail with a white tip; glossy black
# fur with violet circuit glow; violet eyes ("SHADOW_Eyes") recoloured per mood at runtime.
import bpy, math, sys, os
sys.path.append(os.path.dirname(__file__))
from common import *
from organic import *

out, prev = (args() + [None, None])[:2]
reset()
TEX = os.path.abspath('assets-src/m5/tex')

N = [  # a red-fox build, ~0.42 m at the shoulder
    ('pelvis', (0, 0.24, 0.4), (0.085, 0.09), None),
    ('belly', (0, 0.08, 0.39), (0.1, 0.105), 'pelvis'),
    ('chest', (0, -0.1, 0.4), (0.108, 0.125), 'belly'),
    ('withers', (0, -0.19, 0.44), (0.075, 0.085), 'chest'),
    ('neck', (0, -0.27, 0.51), (0.058, 0.06), 'withers'),
    ('head', (0, -0.32, 0.56), (0.05, 0.05), 'neck'),
]
for s_, x in (('L', 1), ('R', -1)):
    N += [(f'sh{s_}', (0.06 * x, -0.12, 0.33), (0.045, 0.05), 'chest'), (f'el{s_}', (0.065 * x, -0.11, 0.2), (0.036, 0.04), f'sh{s_}'),
          (f'wr{s_}', (0.065 * x, -0.13, 0.065), (0.025, 0.025), f'el{s_}'), (f'paw{s_}', (0.065 * x, -0.155, 0.022), (0.036, 0.022), f'wr{s_}'),
          (f'hip{s_}', (0.06 * x, 0.23, 0.33), (0.055, 0.065), 'pelvis'), (f'kn{s_}', (0.065 * x, 0.16, 0.2), (0.045, 0.05), f'hip{s_}'),
          (f'hk{s_}', (0.065 * x, 0.29, 0.09), (0.027, 0.027), f'kn{s_}'), (f'hpaw{s_}', (0.065 * x, 0.25, 0.022), (0.036, 0.022), f'hk{s_}')]
N += [('t1', (0, 0.34, 0.41), (0.06, 0.06), 'pelvis'), ('t2', (0, 0.48, 0.36), (0.085, 0.085), 't1'), ('t3', (0, 0.62, 0.3), (0.095, 0.095), 't2'),
      ('t4', (0, 0.76, 0.27), (0.085, 0.085), 't3'), ('t5', (0, 0.88, 0.3), (0.045, 0.045), 't4')]

HC = (0, -0.34, 0.58)  # head centre
head = sculpt_head('SHADOW_Head', HC, (0.06, 0.06, 0.052), [
    ('pull', (0, -1, -0.25), 0.5, 0.075),             # long pointed muzzle
    ('bump', (0, -0.8, -0.5), 0.3, -0.05),            # slim lower jaw
    ('widen', (1, 0.1, -0.2), 0.5, 0.012), ('widen', (-1, 0.1, -0.2), 0.5, 0.012),   # cheek ruff
    ('bump', (0.45, -0.75, 0.35), 0.18, -0.15), ('bump', (-0.45, -0.75, 0.35), 0.18, -0.15),  # eye sockets
    ('bump', (0, 0, 1), 0.6, -0.1),
], pitch=8)
ears = []
for x in (1, -1):
    e = cyl('Ear', 0.037, 0.09, (0.037 * x, -0.33, 0.64), rot=(math.radians(-8), math.radians(16 * x), 0), r2=0.004, verts=32)
    e.scale = (1, 0.35, 1); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    sd = e.modifiers.new('s', 'SUBSURF'); sd.levels = 2; bpy.context.view_layer.objects.active = e; bpy.ops.object.modifier_apply(modifier='s')
    ears.append(e)
body = skin_body('SHADOW_Body', N, voxel=0.0035, smooth_iters=10, decimate_to=48000, extra=[head] + ears)
from mathutils import Vector as V3
def surface(origin, direction):
    """first hit on the body from outside along direction (world space)"""
    ok, loc, nrm, _ = body.ray_cast(V3(origin) - V3(direction) * 0.5, V3(direction))
    return (loc, nrm) if ok else (V3(origin), V3((0, -1, 0)))
EYE = [surface((0.025 * x, -0.375, 0.6), V3((-0.35 * x, 1, -0.1)).normalized()) for x in (1, -1)]
NOSE = surface((0, -0.44, 0.56), V3((0, 1, 0.1)).normalized())
MUZ = surface((0, -0.42, 0.55), V3((0, 1, 0)))

# ---- procedural snow-leopard fur + cyber lines (baked) ----
def fur(n, l, b, tc):
    pos = tc.outputs['Object']
    def near(p, r0, r1):
        d = n.new('ShaderNodeVectorMath'); d.operation = 'DISTANCE'; l.new(pos, d.inputs[0]); d.inputs[1].default_value = tuple(p)
        m = n.new('ShaderNodeMapRange'); m.inputs['From Min'].default_value = r1; m.inputs['From Max'].default_value = r0; l.new(d.outputs['Value'], m.inputs['Value']); return m.outputs['Result']
    def paint(prev, mask, hexcol):
        mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; l.new(mask, mx.inputs['Factor']); l.new(prev, mx.inputs['A']); mx.inputs['B'].default_value = (*hexc(hexcol), 1); return mx.outputs['Result']
    noise = n.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 18; noise.inputs['Detail'].default_value = 6; l.new(pos, noise.inputs['Vector'])
    base = n.new('ShaderNodeMix'); base.data_type = 'RGBA'; base.inputs['A'].default_value = (*hexc('#08070c'), 1); base.inputs['B'].default_value = (*hexc('#1d1826'), 1)
    l.new(noise.outputs['Fac'], base.inputs['Factor'])
    geo = n.new('ShaderNodeNewGeometry'); sep = n.new('ShaderNodeSeparateXYZ'); l.new(geo.outputs['Normal'], sep.inputs['Vector'])
    c = base.outputs['Result']
    c = paint(c, near((0, -0.2, 0.36), 0.03, 0.09), '#d9d4e4')     # light chest bib
    c = paint(c, near((0, -0.39, 0.53), 0.02, 0.05), '#d9d4e4')    # light chin
    c = paint(c, near((0, 0.9, 0.3), 0.08, 0.14), '#f1eef7')       # white tail tip
    streak = n.new('ShaderNodeTexNoise'); streak.inputs['Scale'].default_value = 60; streak.inputs['Detail'].default_value = 8
    sm2 = n.new('ShaderNodeMapping'); sm2.inputs['Scale'].default_value = (1, 0.2, 1); l.new(pos, sm2.inputs['Vector']); l.new(sm2.outputs['Vector'], streak.inputs['Vector'])
    sk = n.new('ShaderNodeMix'); sk.data_type = 'RGBA'; sk.blend_type = 'OVERLAY'; sk.inputs['Factor'].default_value = 0.15; l.new(c, sk.inputs['A']); l.new(streak.outputs['Color'], sk.inputs['B']); c = sk.outputs['Result']   # fur streaks
    for e, _ in EYE: c = paint(c, near(e, 0.016, 0.022), '#000000')
    c = paint(c, near(NOSE[0], 0.008, 0.016), '#050407')
    l.new(c, b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.68; b.inputs['Sheen Weight'].default_value = 0.8; b.inputs['Coat Weight'].default_value = 0.0
    sc = n.new('ShaderNodeMapping'); sc.inputs['Scale'].default_value = (1, 0.25, 1); l.new(pos, sc.inputs['Vector'])
    st = n.new('ShaderNodeTexNoise'); st.inputs['Scale'].default_value = 900; st.inputs['Detail'].default_value = 3; l.new(sc.outputs['Vector'], st.inputs['Vector'])
    bump = n.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.4; bump.inputs['Distance'].default_value = 0.003; l.new(st.outputs['Fac'], bump.inputs['Height']); l.new(bump.outputs['Normal'], b.inputs['Normal'])
    vc = n.new('ShaderNodeTexVoronoi'); vc.feature = 'DISTANCE_TO_EDGE'; vc.inputs['Scale'].default_value = 9; l.new(pos, vc.inputs['Vector'])
    line = n.new('ShaderNodeMapRange'); line.inputs['From Min'].default_value = 0.012; line.inputs['From Max'].default_value = 0.0; l.new(vc.outputs['Distance'], line.inputs['Value'])
    top = n.new('ShaderNodeMapRange'); top.inputs['From Min'].default_value = 0.7; top.inputs['From Max'].default_value = 0.95; l.new(sep.outputs['Z'], top.inputs['Value'])
    em = n.new('ShaderNodeMath'); em.operation = 'MULTIPLY'; l.new(line.outputs['Result'], em.inputs[0]); l.new(top.outputs['Result'], em.inputs[1])
    emc = n.new('ShaderNodeMix'); emc.data_type = 'RGBA'; l.new(em.outputs['Value'], emc.inputs['Factor']); emc.inputs['A'].default_value = (0, 0, 0, 1); emc.inputs['B'].default_value = (*hexc('#b56cff'), 1)
    l.new(emc.outputs['Result'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1
fur_mat = node_mat('SHADOW_Fur', fur)
body.data.materials.append(fur_mat)
unwrap(body)
bake_textures(body, fur_mat, 2048, TEX, 'shadow')

# ---- rigid extras: armour plates, collar, eyes ----
trim = mat('SHADOW_Trim', hexc('#0a0910'), rough=0.25, metal=0.7)
glow = mat('SHADOW_Glow', hexc('#b56cff'), rough=0.3, emit=hexc('#b56cff'), emit_strength=6)
eyes = mat('SHADOW_Eyes', hexc('#12081f'), rough=0.05, emit=hexc('#c084fc'), emit_strength=6, clearcoat=1)
extras = []
def ex(o, bone): extras.append((o, bone)); return o
for (loc, nrm), x in zip(EYE, (1, -1)):
    c = loc - nrm * 0.004
    e = sphere('Eye', 0.016, tuple(c), (1.35, 1.0, 0.7)); e.rotation_euler = (0, math.radians(-18 * x), 0)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False); ex(finish(e, eyes, subdiv=1), 'head')
nl, nn = NOSE
ex(finish(sphere('Nose', 0.011, tuple(nl - nn * 0.003), (1.2, 0.7, 0.8)), trim, subdiv=1), 'head')
ex(finish(torus('Collar', 0.06, 0.005, (0, -0.25, 0.49), rot=(math.radians(55), 0, 0)), glow), 'neck')

# ---- rig ----
chains = [['pelvis', 'belly', 'chest', 'withers', 'neck', 'head'],
          ['chest', 'shL', 'elL', 'wrL', 'pawL'], ['chest', 'shR', 'elR', 'wrR', 'pawR'],
          ['pelvis', 'hipL', 'knL', 'hkL', 'hpawL'], ['pelvis', 'hipR', 'knR', 'hkR', 'hpawR'],
          ['pelvis', 't1', 't2', 't3', 't4', 't5']]
arm = rig_from_skeleton('SHADOW', N, chains, extra=[('snout', (0, -0.32, 0.56), (0, -0.45, 0.55), 'head'), ('jaw', (0, -0.36, 0.54), (0, -0.44, 0.53), 'head'),
    ('earL', (0.03, -0.33, 0.6), (0.04, -0.33, 0.67), 'head'), ('earR', (-0.03, -0.33, 0.6), (-0.04, -0.33, 0.67), 'head')])
skin_to(body, arm)
for o, b in extras: parent_to_bone(o, arm, b)

# ---- clips ----
def sine(n, amp, ph=0.0, axis=0, base=(0, 0, 0), steps=12, kind='rot'):
    out = []
    for i in range(steps + 1):
        v = list(base); v[axis] += amp * math.sin(2 * math.pi * (i / steps + ph)); out.append((round(1 + i * (n - 1) / steps), kind, tuple(v)))
    return out
def hold(n, v, kind='rot'): return [(1, kind, v), (n, kind, v)]
def gait(n, swing, bend, bob):
    k = {}
    for leg, ph, up, low in [('L', 0, 'el', 'wr'), ('R', 0.5, 'el', 'wr')]:
        k[f'el{leg}'] = sine(n, swing, ph); k[f'wr{leg}'] = [(round(1 + i * (n - 1) / 12), 'rot', (bend * max(0, math.sin(2 * math.pi * (i / 12 + ph + 0.25))), 0, 0)) for i in range(13)]
    for leg, ph in (('R', 0), ('L', 0.5)):  # hind legs opposite to the front leg on the same side (walk)
        k[f'kn{leg}'] = sine(n, swing, ph); k[f'hk{leg}'] = [(round(1 + i * (n - 1) / 12), 'rot', (-bend * max(0, math.sin(2 * math.pi * (i / 12 + ph + 0.25))), 0, 0)) for i in range(13)]
    k['root'] = [(round(1 + i * (n - 1) / 12), 'loc', (0, 0, bob * abs(math.sin(2 * math.pi * i / 12)))) for i in range(13)]
    k['chest'] = sine(n, 3, 0, 2); k['belly'] = sine(n, 2, 0.5, 2)
    k['t1'] = sine(n, 6, 0.2, 2); k['t2'] = sine(n, 9, 0.35, 2); k['t3'] = sine(n, 12, 0.5, 2)
    k['head'] = sine(n, 3, 0.1)
    return k
Z = (0, 0, 0)
legs_all = ['elL', 'elR', 'wrL', 'wrR', 'knL', 'knR', 'hkL', 'hkR']
action(arm, 'idle', 120, {'chest': sine(120, 1.5, 0, 0, steps=8), 'neck': sine(120, 4, 0.1, 2, steps=8), 'head': sine(120, 5, 0.3, 0, steps=8),
                          'earL': sine(120, 10, 0.2, 1, steps=8), 'earR': sine(120, 10, 0.7, 1, steps=8),
                          't2': sine(120, 10, 0, 2, steps=8), 't3': sine(120, 14, 0.15, 2, steps=8), 't4': sine(120, 18, 0.3, 2, steps=8), 't5': sine(120, 20, 0.45, 2, steps=8)})
action(arm, 'move', 24, gait(24, 22, 50, 0.012))
action(arm, 'run', 14, gait(14, 36, 75, 0.03))
action(arm, 'happy', 48, {'root': [(1, 'loc', Z), (12, 'loc', (0, 0, 0.14)), (24, 'loc', Z), (36, 'loc', (0, 0, 0.08)), (48, 'loc', Z)],
                          't2': sine(48, 30, 0, 2, steps=16), 't3': sine(48, 35, 0.15, 2, steps=16), 't4': sine(48, 35, 0.3, 2, steps=16),
                          'neck': hold(48, (-15, 0, 0)), 'jaw': hold(48, (14, 0, 0)), 'earL': hold(48, (-12, 0, 0)), 'earR': hold(48, (-12, 0, 0))}, loop=False)
action(arm, 'angry', 30, {'root': hold(30, (0, 0, -0.05), 'loc'), 'neck': hold(30, (22, 0, 0)), 'head': hold(30, (-14, 0, 0)), 'jaw': sine(30, 6, 0, 0, (24, 0, 0), 6),
                          'earL': hold(30, (55, 0, 35)), 'earR': hold(30, (55, 0, -35)), 't1': hold(30, (-20, 0, 0)), 't3': sine(30, 8, 0, 2, steps=6),
                          'elL': hold(30, (-14, 0, 0)), 'elR': hold(30, (-14, 0, 0)), 'knL': hold(30, (16, 0, 0)), 'knR': hold(30, (16, 0, 0))})
action(arm, 'sad', 80, {'neck': hold(80, (30, 0, 0)), 'head': hold(80, (16, 0, 0)), 'earL': hold(80, (40, 0, 50)), 'earR': hold(80, (40, 0, -50)),
                        't1': hold(80, (30, 0, 0)), 't2': hold(80, (15, 0, 0)), 'root': sine(80, 0.006, 0, 2, (0, 0, -0.02), 8, 'loc')})
action(arm, 'sleep', 120, {'root': hold(120, (0, 0, -0.2), 'loc'), **{f'el{s}': hold(120, (-75, 0, 0)) for s in 'LR'}, **{f'wr{s}': hold(120, (95, 0, 0)) for s in 'LR'},
                           **{f'kn{s}': hold(120, (80, 0, 0)) for s in 'LR'}, **{f'hk{s}': hold(120, (-110, 0, 0)) for s in 'LR'},
                           'neck': sine(120, 2, 0, 0, (35, 0, 28), 8), 'earL': hold(120, (25, 0, 30)), 'earR': hold(120, (25, 0, -30)),
                           't1': hold(120, (15, 0, 55)), 't2': hold(120, (0, 0, 55)), 't3': hold(120, (0, 0, 45)), 'chest': sine(120, 1.5, 0, 0, steps=8)})
action(arm, 'sit', 80, {'pelvis' if False else 'belly': hold(80, (-22, 0, 0)), 'root': hold(80, (0, 0, -0.07), 'loc'),
                        'knL': hold(80, (70, 0, 0)), 'knR': hold(80, (70, 0, 0)), 'hkL': hold(80, (-100, 0, 0)), 'hkR': hold(80, (-100, 0, 0)),
                        'elL': hold(80, (20, 0, 0)), 'elR': hold(80, (20, 0, 0)), 'neck': sine(80, 4, 0, 2, (-14, 0, 0), 8), 't2': sine(80, 10, 0, 2, steps=8)})
action(arm, 'surprised', 26, {'root': [(1, 'loc', Z), (7, 'loc', (0, 0.1, 0.16)), (26, 'loc', Z)], 'earL': [(1, 'rot', Z), (6, 'rot', (-25, 0, 0)), (26, 'rot', Z)],
                              'earR': [(1, 'rot', Z), (6, 'rot', (-25, 0, 0)), (26, 'rot', Z)], 't1': [(1, 'rot', Z), (6, 'rot', (-35, 0, 0)), (26, 'rot', Z)], 'neck': [(1, 'rot', Z), (6, 'rot', (-18, 0, 0)), (26, 'rot', Z)]}, loop=False)
action(arm, 'special', 50, {'root': [(1, 'loc', Z), (12, 'loc', (0, 0, -0.06)), (30, 'loc', (0, 0, -0.06)), (38, 'loc', (0, -0.12, 0.1)), (50, 'loc', Z)],
                            't2': [(1, 'rot', Z), (12, 'rot', (0, 0, 70)), (30, 'rot', (0, 0, 70)), (50, 'rot', Z)], 't3': [(1, 'rot', Z), (12, 'rot', (0, 0, 60)), (30, 'rot', (0, 0, 60)), (50, 'rot', Z)],
                            'earL': [(1, 'rot', Z), (12, 'rot', (40, 0, 20)), (38, 'rot', (-15, 0, 0)), (50, 'rot', Z)], 'earR': [(1, 'rot', Z), (12, 'rot', (40, 0, -20)), (38, 'rot', (-15, 0, 0)), (50, 'rot', Z)]}, loop=False)
action(arm, 'play', 60, {'root': [(1, 'loc', Z), (10, 'loc', (0, 0, -0.04)), (20, 'loc', (0, -0.1, 0.12)), (30, 'loc', Z), (60, 'loc', Z)],
                         'elL': [(1, 'rot', Z), (20, 'rot', (-50, 0, 0)), (30, 'rot', (20, 0, 0)), (40, 'rot', (-30, 0, 0)), (60, 'rot', Z)],
                         't2': sine(60, 30, 0, 2, steps=12), 't3': sine(60, 40, 0.2, 2, steps=12), 'neck': [(1, 'rot', Z), (20, 'rot', (-10, 0, 20)), (40, 'rot', (0, 0, -20)), (60, 'rot', Z)]}, loop=False)
action(arm, 'eat', 60, {'neck': [(1, 'rot', Z), (12, 'rot', (55, 0, 0)), (48, 'rot', (55, 0, 0)), (60, 'rot', Z)], 'head': [(1, 'rot', Z), (12, 'rot', (25, 0, 0)), (48, 'rot', (25, 0, 0)), (60, 'rot', Z)],
                        'jaw': sine(60, 10, 0, 0, (10, 0, 0), 12), 't3': sine(60, 15, 0, 2, steps=12)}, loop=False)

if prev: preview(prev, target=tuple(float(v) for v in os.environ.get('TG', '0,0.2,0.35').split(',')), dist=float(os.environ.get('DI', 1.8)), azim=float(os.environ.get('AZ', -38)), elev=float(os.environ.get('EL', 12)))
if out: export_glb(out)
print('SHADOW done', len(body.data.polygons))
