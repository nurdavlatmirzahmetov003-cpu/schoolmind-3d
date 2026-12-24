# FROST — snow-leopard cyber companion (strong, tanky), realistic pass.
# blender -b -P tools/blender/frost.py -- assets-src/m5/frost.glb [preview.png]
# One continuous smooth body (skin-modifier sculpt from a leopard skeleton), skinned to a 30-bone rig, baked textures:
# snow-leopard fur with rosettes, fine fur bump, glowing ice-blue circuit lines on the back. Smooth armour plates on
# the shoulders/hips, glossy eyes with glowing irises ("FROST_Eyes": recoloured per mood at runtime).
import bpy, math, sys, os
sys.path.append(os.path.dirname(__file__))
from common import *
from organic import *

out, prev = (args() + [None, None])[:2]
reset()
TEX = os.path.abspath('assets-src/m5/tex')

N = [  # key, position, skin radius (x, y), parent — a stocky snow leopard: deep chest, thick legs, huge tail
    ('pelvis', (0, 0.4, 0.58), (0.17, 0.17), None),
    ('belly', (0, 0.12, 0.57), (0.19, 0.19), 'pelvis'),
    ('chest', (0, -0.16, 0.58), (0.2, 0.22), 'belly'),
    ('withers', (0, -0.3, 0.64), (0.155, 0.17), 'chest'),
    ('neck', (0, -0.42, 0.73), (0.115, 0.12), 'withers'),
    ('head', (0, -0.5, 0.79), (0.085, 0.085), 'neck'),
]
for s, x in (('L', 1), ('R', -1)):
    N += [(f'sh{s}', (0.11 * x, -0.2, 0.48), (0.1, 0.11), 'chest'), (f'el{s}', (0.12 * x, -0.18, 0.3), (0.075, 0.08), f'sh{s}'),
          (f'wr{s}', (0.12 * x, -0.22, 0.1), (0.058, 0.058), f'el{s}'), (f'paw{s}', (0.12 * x, -0.27, 0.035), (0.075, 0.042), f'wr{s}'),
          (f'hip{s}', (0.11 * x, 0.38, 0.48), (0.12, 0.13), 'pelvis'), (f'kn{s}', (0.12 * x, 0.26, 0.31), (0.085, 0.09), f'hip{s}'),
          (f'hk{s}', (0.12 * x, 0.48, 0.14), (0.055, 0.055), f'kn{s}'), (f'hpaw{s}', (0.12 * x, 0.42, 0.035), (0.075, 0.042), f'hk{s}')]
N += [('t1', (0, 0.58, 0.6), (0.085, 0.085), 'pelvis'), ('t2', (0, 0.83, 0.54), (0.09, 0.09), 't1'), ('t3', (0, 1.08, 0.43), (0.095, 0.095), 't2'),
      ('t4', (0, 1.3, 0.39), (0.1, 0.1), 't3'), ('t5', (0, 1.48, 0.47), (0.09, 0.09), 't4')]

HC = (0, -0.53, 0.81)  # head centre
L1, R1 = 1, -1
head = sculpt_head('FROST_Head', HC, (0.112, 0.1, 0.1), [
    ('pull', (0, -1, -0.2), 0.45, 0.022),             # short feline muzzle
    ('bump', (0, -0.8, -0.55), 0.3, 0.06),            # chin
    ('bump', (0.5, -0.78, -0.3), 0.32, 0.2), ('bump', (-0.5, -0.78, -0.3), 0.32, 0.2),     # whisker pads
    ('bump', (0.4, -0.75, 0.45), 0.22, 0.05), ('bump', (-0.4, -0.75, 0.45), 0.22, 0.05),   # brow ridges
    ('bump', (0.42, -0.8, 0.3), 0.18, -0.13), ('bump', (-0.42, -0.8, 0.3), 0.18, -0.13),  # eye sockets
    ('bump', (0, -0.9, 0.32), 0.28, -0.04),           # stop between the eyes
    ('bump', (0, -0.97, 0.05), 0.15, 0.06),           # nose pad
    ('bump', (0, 0, 1), 0.6, -0.12),                  # flatter skull
    ('widen', (1, -0.2, -0.1), 0.6, 0.03), ('widen', (-1, -0.2, -0.1), 0.6, 0.03),         # cheekbones / broad face
    ('bump', (0, 0.3, 0.9), 0.5, 0.06),                # rounded back of the skull
], pitch=6)
ears = []
for x in (1, -1):
    e = cyl('Ear', 0.036, 0.06, (0.078 * x, -0.502, 0.9), rot=(math.radians(-14), math.radians(24 * x), 0), r2=0.012, verts=32)
    e.scale = (1, 0.42, 1); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    sd = e.modifiers.new('s', 'SUBSURF'); sd.levels = 2; bpy.context.view_layer.objects.active = e; bpy.ops.object.modifier_apply(modifier='s')
    ears.append(e)
body = skin_body('FROST_Body', N, voxel=0.0055, smooth_iters=10, decimate_to=52000, extra=[head] + ears)
from mathutils import Vector as V3
def surface(origin, direction):
    """first hit on the body from outside along direction (world space)"""
    ok, loc, nrm, _ = body.ray_cast(V3(origin) - V3(direction) * 0.5, V3(direction))
    return (loc, nrm) if ok else (V3(origin), V3((0, -1, 0)))
EYE = [surface((0.046 * x, -0.6, 0.835), V3((-0.3 * x, 1, -0.05)).normalized()) for x in (1, -1)]
NOSE = surface((0, -0.66, 0.8), V3((0, 1, 0.15)).normalized())
MUZ = surface((0, -0.65, 0.775), V3((0, 1, 0)))

# ---- procedural snow-leopard fur + cyber lines (baked) ----
def fur(n, l, b, tc):
    pos = tc.outputs['Object']
    vor = n.new('ShaderNodeTexVoronoi'); vor.inputs['Scale'].default_value = 10; vor.inputs['Randomness'].default_value = 0.9; l.new(pos, vor.inputs['Vector'])
    ring = n.new('ShaderNodeMapRange'); ring.inputs['From Min'].default_value = 0.16; ring.inputs['From Max'].default_value = 0.24; l.new(vor.outputs['Distance'], ring.inputs['Value'])
    ring2 = n.new('ShaderNodeMapRange'); ring2.inputs['From Min'].default_value = 0.44; ring2.inputs['From Max'].default_value = 0.34; l.new(vor.outputs['Distance'], ring2.inputs['Value'])
    spot = n.new('ShaderNodeMath'); spot.operation = 'MULTIPLY'; l.new(ring.outputs['Result'], spot.inputs[0]); l.new(ring2.outputs['Result'], spot.inputs[1])
    noise = n.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 14; noise.inputs['Detail'].default_value = 6; l.new(pos, noise.inputs['Vector'])
    base = n.new('ShaderNodeMix'); base.data_type = 'RGBA'; base.inputs['A'].default_value = (*hexc('#cfd6de'), 1); base.inputs['B'].default_value = (*hexc('#f4f6f8'), 1)
    l.new(noise.outputs['Fac'], base.inputs['Factor'])
    # belly and inner legs lighter: geometry normal z < 0
    geo = n.new('ShaderNodeNewGeometry'); sep = n.new('ShaderNodeSeparateXYZ'); l.new(geo.outputs['Normal'], sep.inputs['Vector'])
    up = n.new('ShaderNodeMapRange'); up.inputs['From Min'].default_value = -0.2; up.inputs['From Max'].default_value = 0.5; l.new(sep.outputs['Z'], up.inputs['Value'])
    # small solid spots (head, legs) on top of the rosettes
    dots = n.new('ShaderNodeTexVoronoi'); dots.inputs['Scale'].default_value = 26; dots.inputs['Randomness'].default_value = 1; l.new(pos, dots.inputs['Vector'])
    dm = n.new('ShaderNodeMapRange'); dm.inputs['From Min'].default_value = 0.2; dm.inputs['From Max'].default_value = 0.12; l.new(dots.outputs['Distance'], dm.inputs['Value'])
    dmask = n.new('ShaderNodeTexNoise'); dmask.inputs['Scale'].default_value = 3; l.new(pos, dmask.inputs['Vector'])
    dmm = n.new('ShaderNodeMapRange'); dmm.inputs['From Min'].default_value = 0.5; dmm.inputs['From Max'].default_value = 0.62; l.new(dmask.outputs['Fac'], dmm.inputs['Value'])
    dsp = n.new('ShaderNodeMath'); dsp.operation = 'MULTIPLY'; l.new(dm.outputs['Result'], dsp.inputs[0]); l.new(dmm.outputs['Result'], dsp.inputs[1])
    allsp = n.new('ShaderNodeMath'); allsp.operation = 'MAXIMUM'; l.new(spot.outputs['Value'], allsp.inputs[0]); l.new(dsp.outputs['Value'], allsp.inputs[1])
    spots = n.new('ShaderNodeMath'); spots.operation = 'MULTIPLY'; l.new(allsp.outputs['Value'], spots.inputs[0]); l.new(up.outputs['Result'], spots.inputs[1])
    col = n.new('ShaderNodeMix'); col.data_type = 'RGBA'; l.new(spots.outputs['Value'], col.inputs['Factor']); l.new(base.outputs['Result'], col.inputs['A']); col.inputs['B'].default_value = (*hexc('#2f3540'), 1)
    # face and body markings (positions measured on the sculpted surface)
    def near(p, r0, r1):
        d = n.new('ShaderNodeVectorMath'); d.operation = 'DISTANCE'; l.new(pos, d.inputs[0]); d.inputs[1].default_value = tuple(p)
        m = n.new('ShaderNodeMapRange'); m.inputs['From Min'].default_value = r1; m.inputs['From Max'].default_value = r0; l.new(d.outputs['Value'], m.inputs['Value']); return m.outputs['Result']
    def paint(prev, mask, hexcol):
        mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; l.new(mask, mx.inputs['Factor']); l.new(prev, mx.inputs['A']); mx.inputs['B'].default_value = (*hexc(hexcol), 1); return mx.outputs['Result']
    c = col.outputs['Result']
    # no big rosettes on the face: plain fur with fine dots there
    hm = near(HC, 0.1, 0.17); inv = n.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1; l.new(hm, inv.inputs[1])
    sp2 = n.new('ShaderNodeMath'); sp2.operation = 'MULTIPLY'; l.new(spots.outputs['Value'], sp2.inputs[0]); l.new(inv.outputs['Value'], sp2.inputs[1])
    col2 = n.new('ShaderNodeMix'); col2.data_type = 'RGBA'; l.new(sp2.outputs['Value'], col2.inputs['Factor']); l.new(base.outputs['Result'], col2.inputs['A']); col2.inputs['B'].default_value = (*hexc('#2f3540'), 1)
    c = col2.outputs['Result']
    hd = n.new('ShaderNodeMath'); hd.operation = 'MULTIPLY'; l.new(dsp.outputs['Value'], hd.inputs[0]); l.new(hm, hd.inputs[1])
    c = paint(c, hd.outputs['Value'], '#3a404c')                             # small dots on the forehead
    c = paint(c, near(MUZ[0], 0.03, 0.075), '#fbfcfd')                      # white muzzle
    nz = NOSE[0]
    for t in range(6):                                                       # philtrum + mouth line (inverted Y)
        c = paint(c, near((0, nz.y + 0.004, nz.z - 0.012 - t * 0.004), 0.0025, 0.005), '#4a4f5a')
    for x in (1, -1):
        for t in range(7):
            c = paint(c, near((x * (0.004 + t * 0.006), nz.y + 0.006 + t * 0.004, nz.z - 0.036 - (t * 0.0025) + (t * t) * 0.0004), 0.0025, 0.005), '#4a4f5a')
        c = paint(c, near((0.072 * x, -0.522, 0.898), 0.01, 0.022), '#e6d7dc')  # pinkish inner ear
    for e, _ in EYE: c = paint(c, near(e, 0.026, 0.034), '#1d2028')         # dark almond eye liner
    c = paint(c, near(NOSE[0], 0.012, 0.024), '#8a6f78')                    # pink-grey nose leather
    wd = n.new('ShaderNodeTexVoronoi'); wd.inputs['Scale'].default_value = 140; l.new(pos, wd.inputs['Vector'])
    wdm = n.new('ShaderNodeMapRange'); wdm.inputs['From Min'].default_value = 0.16; wdm.inputs['From Max'].default_value = 0.08; l.new(wd.outputs['Distance'], wdm.inputs['Value'])
    for x in (1, -1):
        pad = near((0.03 * x, MUZ[0].y + 0.01, MUZ[0].z - 0.005), 0.012, 0.03)
        wm = n.new('ShaderNodeMath'); wm.operation = 'MULTIPLY'; l.new(pad, wm.inputs[0]); l.new(wdm.outputs['Result'], wm.inputs[1])
        c = paint(c, wm.outputs['Value'], '#3a3f4a')                         # whisker dots
        c = paint(c, near((0.07 * x, -0.48, 0.9), 0.012, 0.03), '#3a3f4a')   # dark ear backs
    c = paint(c, near((0, 1.48, 0.47), 0.05, 0.1), '#2f3540')               # dark tail tip
    l.new(c, b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.62; b.inputs['Sheen Weight'].default_value = 0.4
    # fine fur bump + rosette relief
    fn = n.new('ShaderNodeTexNoise'); fn.inputs['Scale'].default_value = 420; fn.inputs['Detail'].default_value = 2; l.new(pos, fn.inputs['Vector'])
    # fur strands: noise stretched along the body axis
    sc = n.new('ShaderNodeMapping'); sc.inputs['Scale'].default_value = (1, 0.25, 1); l.new(pos, sc.inputs['Vector'])
    st = n.new('ShaderNodeTexNoise'); st.inputs['Scale'].default_value = 650; st.inputs['Detail'].default_value = 3; l.new(sc.outputs['Vector'], st.inputs['Vector'])
    mixb = n.new('ShaderNodeMath'); mixb.operation = 'ADD'; l.new(fn.outputs['Fac'], mixb.inputs[0]); l.new(st.outputs['Fac'], mixb.inputs[1])
    bump = n.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.18; bump.inputs['Distance'].default_value = 0.004; l.new(mixb.outputs['Value'], bump.inputs['Height']); l.new(bump.outputs['Normal'], b.inputs['Normal'])
    # glowing circuit lines along the back (top-facing areas), voronoi cell borders
    vc = n.new('ShaderNodeTexVoronoi'); vc.feature = 'DISTANCE_TO_EDGE'; vc.inputs['Scale'].default_value = 5; l.new(pos, vc.inputs['Vector'])
    line = n.new('ShaderNodeMapRange'); line.inputs['From Min'].default_value = 0.012; line.inputs['From Max'].default_value = 0.0; l.new(vc.outputs['Distance'], line.inputs['Value'])
    top = n.new('ShaderNodeMapRange'); top.inputs['From Min'].default_value = 0.75; top.inputs['From Max'].default_value = 0.95; l.new(sep.outputs['Z'], top.inputs['Value'])
    em = n.new('ShaderNodeMath'); em.operation = 'MULTIPLY'; l.new(line.outputs['Result'], em.inputs[0]); l.new(top.outputs['Result'], em.inputs[1])
    emc = n.new('ShaderNodeMix'); emc.data_type = 'RGBA'; l.new(em.outputs['Value'], emc.inputs['Factor']); emc.inputs['A'].default_value = (0, 0, 0, 1); emc.inputs['B'].default_value = (*hexc('#7df9ff'), 1)
    l.new(emc.outputs['Result'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1
fur_mat = node_mat('FROST_Fur', fur)
body.data.materials.append(fur_mat)
unwrap(body)
bake_textures(body, fur_mat, 2048, TEX, 'frost')

# ---- rigid extras: armour plates, collar, eyes ----
plate = mat('FROST_Armor', hexc('#e9eef6'), rough=0.18, metal=0.4, clearcoat=1.0)
trim = mat('FROST_Trim', hexc('#1c2230'), rough=0.3, metal=0.8)
glow = mat('FROST_Glow', hexc('#7df9ff'), rough=0.3, emit=hexc('#7df9ff'), emit_strength=5)
eyes = mat('FROST_Eyes', hexc('#0d1a24'), rough=0.05, emit=hexc('#7df9ff'), emit_strength=3, clearcoat=1)
extras = []
def ex(o, bone): extras.append((o, bone)); return o
for (loc, nrm), x in zip(EYE, (1, -1)):
    c = loc - nrm * 0.006
    e = sphere('Eye', 0.022, tuple(c), (1.25, 1.0, 0.78)); e.rotation_euler = (0, math.radians(-14 * x), 0)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False); ex(finish(e, eyes, subdiv=1), 'head')
nl, nn = NOSE
ex(finish(sphere('Nose', 0.016, tuple(nl - nn * 0.004), (1.25, 0.6, 0.75)), trim, subdiv=1), 'head')
ex(finish(torus('Collar', 0.112, 0.009, (0, -0.39, 0.7), rot=(math.radians(55), 0, 0)), trim), 'neck')
ex(finish(torus('CollarGlow', 0.114, 0.004, (0, -0.386, 0.706), rot=(math.radians(55), 0, 0)), glow), 'neck')
ex(finish(sphere('CollarTag', 0.016, (0, -0.465, 0.645), (1, 0.4, 1.2)), glow), 'neck')
ex(finish(torus('TailRing', 0.1, 0.01, (0, 1.2, 0.41), rot=(math.radians(80), 0, 0)), glow), 't4')

# ---- rig ----
chains = [['pelvis', 'belly', 'chest', 'withers', 'neck', 'head'],
          ['chest', 'shL', 'elL', 'wrL', 'pawL'], ['chest', 'shR', 'elR', 'wrR', 'pawR'],
          ['pelvis', 'hipL', 'knL', 'hkL', 'hpawL'], ['pelvis', 'hipR', 'knR', 'hkR', 'hpawR'],
          ['pelvis', 't1', 't2', 't3', 't4', 't5']]
arm = rig_from_skeleton('FROST', N, chains, extra=[('snout', (0, -0.5, 0.79), (0, -0.66, 0.79), 'head'), ('jaw', (0, -0.55, 0.77), (0, -0.66, 0.75), 'head'),
    ('earL', (0.065, -0.505, 0.86), (0.08, -0.505, 0.94), 'head'), ('earR', (-0.065, -0.505, 0.86), (-0.08, -0.505, 0.94), 'head')])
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
action(arm, 'move', 32, gait(32, 20, 45, 0.015))
action(arm, 'run', 18, gait(18, 34, 70, 0.04))
action(arm, 'happy', 48, {'root': [(1, 'loc', Z), (12, 'loc', (0, 0, 0.2)), (24, 'loc', Z), (36, 'loc', (0, 0, 0.12)), (48, 'loc', Z)],
                          't2': sine(48, 30, 0, 2, steps=16), 't3': sine(48, 35, 0.15, 2, steps=16), 't4': sine(48, 35, 0.3, 2, steps=16),
                          'neck': hold(48, (-15, 0, 0)), 'jaw': hold(48, (14, 0, 0)), 'earL': hold(48, (-12, 0, 0)), 'earR': hold(48, (-12, 0, 0))}, loop=False)
action(arm, 'angry', 30, {'root': hold(30, (0, 0, -0.08), 'loc'), 'neck': hold(30, (22, 0, 0)), 'head': hold(30, (-14, 0, 0)), 'jaw': sine(30, 6, 0, 0, (24, 0, 0), 6),
                          'earL': hold(30, (55, 0, 35)), 'earR': hold(30, (55, 0, -35)), 't1': hold(30, (-20, 0, 0)), 't3': sine(30, 8, 0, 2, steps=6),
                          'elL': hold(30, (-14, 0, 0)), 'elR': hold(30, (-14, 0, 0)), 'knL': hold(30, (16, 0, 0)), 'knR': hold(30, (16, 0, 0))})
action(arm, 'sad', 80, {'neck': hold(80, (30, 0, 0)), 'head': hold(80, (16, 0, 0)), 'earL': hold(80, (40, 0, 50)), 'earR': hold(80, (40, 0, -50)),
                        't1': hold(80, (30, 0, 0)), 't2': hold(80, (15, 0, 0)), 'root': sine(80, 0.006, 0, 2, (0, 0, -0.02), 8, 'loc')})
action(arm, 'sleep', 120, {'root': hold(120, (0, 0, -0.3), 'loc'), **{f'el{s}': hold(120, (-75, 0, 0)) for s in 'LR'}, **{f'wr{s}': hold(120, (95, 0, 0)) for s in 'LR'},
                           **{f'kn{s}': hold(120, (80, 0, 0)) for s in 'LR'}, **{f'hk{s}': hold(120, (-110, 0, 0)) for s in 'LR'},
                           'neck': sine(120, 2, 0, 0, (35, 0, 28), 8), 'earL': hold(120, (25, 0, 30)), 'earR': hold(120, (25, 0, -30)),
                           't1': hold(120, (15, 0, 55)), 't2': hold(120, (0, 0, 55)), 't3': hold(120, (0, 0, 45)), 'chest': sine(120, 1.5, 0, 0, steps=8)})
action(arm, 'sit', 80, {'pelvis' if False else 'belly': hold(80, (-22, 0, 0)), 'root': hold(80, (0, 0, -0.1), 'loc'),
                        'knL': hold(80, (70, 0, 0)), 'knR': hold(80, (70, 0, 0)), 'hkL': hold(80, (-100, 0, 0)), 'hkR': hold(80, (-100, 0, 0)),
                        'elL': hold(80, (20, 0, 0)), 'elR': hold(80, (20, 0, 0)), 'neck': sine(80, 4, 0, 2, (-14, 0, 0), 8), 't2': sine(80, 10, 0, 2, steps=8)})
action(arm, 'surprised', 26, {'root': [(1, 'loc', Z), (7, 'loc', (0, 0.1, 0.16)), (26, 'loc', Z)], 'earL': [(1, 'rot', Z), (6, 'rot', (-25, 0, 0)), (26, 'rot', Z)],
                              'earR': [(1, 'rot', Z), (6, 'rot', (-25, 0, 0)), (26, 'rot', Z)], 't1': [(1, 'rot', Z), (6, 'rot', (-35, 0, 0)), (26, 'rot', Z)], 'neck': [(1, 'rot', Z), (6, 'rot', (-18, 0, 0)), (26, 'rot', Z)]}, loop=False)
action(arm, 'special', 56, {'chest': [(1, 'rot', Z), (16, 'rot', (-32, 0, 0)), (26, 'rot', (6, 0, 0)), (56, 'rot', Z)], 'root': [(1, 'loc', Z), (16, 'loc', (0, 0.08, 0.12)), (26, 'loc', (0, 0, -0.05)), (56, 'loc', Z)],
                            'elL': [(1, 'rot', Z), (16, 'rot', (-60, 0, 0)), (26, 'rot', (10, 0, 0)), (56, 'rot', Z)], 'elR': [(1, 'rot', Z), (16, 'rot', (-60, 0, 0)), (26, 'rot', (10, 0, 0)), (56, 'rot', Z)],
                            'jaw': [(1, 'rot', Z), (16, 'rot', (32, 0, 0)), (34, 'rot', Z)], 'neck': [(1, 'rot', Z), (16, 'rot', (-20, 0, 0)), (34, 'rot', Z)]}, loop=False)
action(arm, 'play', 60, {'root': [(1, 'loc', Z), (10, 'loc', (0, 0, -0.06)), (20, 'loc', (0, -0.15, 0.18)), (30, 'loc', Z), (60, 'loc', Z)],
                         'elL': [(1, 'rot', Z), (20, 'rot', (-50, 0, 0)), (30, 'rot', (20, 0, 0)), (40, 'rot', (-30, 0, 0)), (60, 'rot', Z)],
                         't2': sine(60, 30, 0, 2, steps=12), 't3': sine(60, 40, 0.2, 2, steps=12), 'neck': [(1, 'rot', Z), (20, 'rot', (-10, 0, 20)), (40, 'rot', (0, 0, -20)), (60, 'rot', Z)]}, loop=False)
action(arm, 'eat', 60, {'neck': [(1, 'rot', Z), (12, 'rot', (55, 0, 0)), (48, 'rot', (55, 0, 0)), (60, 'rot', Z)], 'head': [(1, 'rot', Z), (12, 'rot', (25, 0, 0)), (48, 'rot', (25, 0, 0)), (60, 'rot', Z)],
                        'jaw': sine(60, 10, 0, 0, (10, 0, 0), 12), 't3': sine(60, 15, 0, 2, steps=12)}, loop=False)

if prev: preview(prev, target=tuple(float(v) for v in os.environ.get('TG', '0,0.15,0.48').split(',')), dist=float(os.environ.get('DI', 2.6)), azim=float(os.environ.get('AZ', -38)), elev=float(os.environ.get('EL', 12)))
if out: export_glb(out)
print('FROST done', len(body.data.polygons))
