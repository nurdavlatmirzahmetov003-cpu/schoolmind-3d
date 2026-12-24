# BOLT — golden-eagle scout drone (fast, fragile). blender -b -P tools/blender/bolt.py -- assets-src/m5/bolt.glb [preview.png]
# Bronze body with gold armour, white-gold head with a hooked beak and amber visor eyes ("BOLT_Eyes"), a cyan lift
# rotor in the belly, three-segment wings with blade feathers, a fan tail and folded talons. Wingspan ≈ 1.4 m.
import bpy, math, sys, os
sys.path.append(os.path.dirname(__file__))
from common import *

out, prev = (args() + [None, None])[:2]
reset()
gold = mat('BOLT_Gold', hexc('#e3b341'), rough=0.28, metal=0.85)
bronze = mat('BOLT_Bronze', hexc('#5b3a1e'), rough=0.4, metal=0.6)
white = mat('BOLT_Head', hexc('#f3ead6'), rough=0.3, clearcoat=0.4)
dark = mat('BOLT_Dark', hexc('#191b24'), rough=0.35, metal=0.6)
beakm = mat('BOLT_Beak', hexc('#f2a516'), rough=0.3, metal=0.4)
glow = mat('BOLT_Glow', hexc('#67e8f9'), rough=0.3, emit=hexc('#67e8f9'), emit_strength=6)
eyes = mat('BOLT_Eyes', hexc('#ffb020'), rough=0.2, emit=hexc('#ffb020'), emit_strength=8)
parts = {}
def keep(n, o, b): parts[n] = (o, b); return o

# body + head
keep('body', finish(sphere('Body', 0.13, (0, 0.04, 0), (0.9, 1.9, 0.85)), bronze), 'body')
keep('chest', finish(sphere('Chest', 0.1, (0, -0.1, -0.02), (0.95, 1.1, 1.0)), gold), 'body')
keep('back', finish(sphere('Back', 0.1, (0, 0.06, 0.06), (0.9, 1.8, 0.45)), gold), 'body')
keep('rotor', finish(torus('Rotor', 0.06, 0.012, (0, 0.04, -0.105)), glow), 'body')
keep('rotorhub', finish(cyl('Hub', 0.04, 0.02, (0, 0.04, -0.1), verts=24), dark), 'body')
keep('neckm', finish(sphere('Neck', 0.075, (0, -0.2, 0.04), (1, 1.1, 1)), white), 'head')
keep('head', finish(sphere('Head', 0.085, (0, -0.27, 0.07), (0.95, 1.15, 0.9)), white), 'head')
keep('crest', finish(sphere('Crest', 0.05, (0, -0.25, 0.135), (0.5, 1.6, 0.4)), gold), 'head')
bk = cyl('Beak', 0.032, 0.11, (0, -0.37, 0.06), rot=(math.radians(-100), 0, 0), r2=0.004, verts=20)
keep('beak', finish(bk, beakm, subdiv=1), 'head')
keep('beaklow', finish(cyl('BeakLow', 0.022, 0.07, (0, -0.35, 0.03), rot=(math.radians(-80), 0, 0), r2=0.003, verts=16), beakm), 'beak')
for s in (-1, 1):
    e = sphere('Eye', 0.022, (0.05 * s, -0.33, 0.09), (0.6, 1.4, 0.55), seg=20, rings=10)
    e.rotation_euler = (0, 0, math.radians(25 * s)); bpy.ops.object.transform_apply(rotation=True)
    keep('eye' + str(s), finish(e, eyes), 'head')
    keep('brow' + str(s), finish(cube('Brow', 1, (0.048 * s, -0.33, 0.112), (0.05, 0.05, 0.012)), dark, bevel=0.004), 'head')
# wings: three segments with blade feathers
wing_bones = []
for s, side in ((1, 'L'), (-1, 'R')):
    joints = [(0.08 * s, -0.06, 0.04), (0.3 * s, -0.02, 0.06), (0.52 * s, 0.03, 0.06), (0.72 * s, 0.1, 0.05)]
    for i in range(3):
        a, b = joints[i], joints[i + 1]; bn = f'wing{i + 1}.{side}'
        wing_bones.append((bn, a, b, 'body' if i == 0 else f'wing{i}.{side}'))
        keep(f'arm{i}{side}', finish(tube(f'WingBone{i}{side}', [a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + 0.01), b], 0.022 - i * 0.005), bronze), bn)
        n = 6 if i < 2 else 7
        for k in range(n):
            t = (k + 0.5) / n; x = a[0] + (b[0] - a[0]) * t; y = a[1] + (b[1] - a[1]) * t; z = a[2] + (b[2] - a[2]) * t - 0.005
            ln = 0.2 + 0.07 * i + (0.08 if i == 2 and k == n - 1 else 0)
            th = -math.radians((6 + 9 * i + 3 * k) * s)  # fan out towards the tip, pivoting on the wing bone
            f = cube(f'Feather{i}{k}{side}', 1, (x - math.sin(th) * ln / 2, y + math.cos(th) * ln / 2 - 0.015, z - 0.002 * k), (0.07, ln, 0.007))
            f.rotation_euler = (0, 0, th); bpy.ops.object.transform_apply(rotation=True)
            keep(f'f{i}{k}{side}', finish(f, bronze if i == 0 else gold, bevel=0.003), bn)
        if i == 2: keep('tip' + side, finish(sphere('WingTip', 0.016, b), glow), bn)
    # talons
    keep('leg' + side, finish(tube('Leg' + side, [(0.04 * s, 0.05, -0.08), (0.045 * s, 0.07, -0.14), (0.045 * s, 0.05, -0.19)], 0.014), beakm), 'body')
    for k in (-1, 0, 1):
        keep(f'claw{k}{side}', finish(cyl('Claw', 0.008, 0.045, (0.045 * s + 0.012 * k, 0.03, -0.2), rot=(math.radians(-70), 0, 0), r2=0.002, verts=10), dark), 'body')
# tail fan
for k in range(5):
    ang = (k - 2) * 14
    f = cube(f'Tail{k}', 1, (math.sin(math.radians(ang)) * 0.12, 0.38, 0.02), (0.055, 0.24, 0.008))
    f.rotation_euler = (math.radians(-6), 0, math.radians(-ang)); bpy.ops.object.transform_apply(rotation=True)
    keep(f'tail{k}', finish(f, gold if k % 2 else bronze, bevel=0.003), 'tail')
keep('tailglow', finish(cube('TailGlow', 1, (0, 0.27, 0.035), (0.12, 0.02, 0.01)), glow, bevel=0.003), 'tail')

arm = armature('BOLT', [('root', (0, 0, -0.3), (0, 0, -0.2), None), ('body', (0, 0.2, 0), (0, -0.15, 0), 'root'),
                        ('head', (0, -0.18, 0.04), (0, -0.33, 0.07), 'body'), ('beak', (0, -0.33, 0.05), (0, -0.4, 0.03), 'head'),
                        ('tail', (0, 0.25, 0.02), (0, 0.5, 0.02), 'body')] + wing_bones)
for n, (o, b) in parts.items(): parent_to_bone(o, arm, b)

def sine(n, amp, ph=0.0, axis=0, base=(0, 0, 0), steps=12):
    out = []
    for i in range(steps + 1):
        v = list(base); v[axis] += amp * math.sin(2 * math.pi * (i / steps + ph)); out.append((round(1 + i * (n - 1) / steps), 'rot', tuple(v)))
    return out
def wings(n, amp1, amp2, base1=(0, 0, 0), base2=(0, 0, 0), base3=(0, 0, 0), ph=0.0):
    k = {}
    for side in ('L', 'R'):
        k['wing1.' + side] = sine(n, amp1, ph, 0, base1); k['wing2.' + side] = sine(n, amp2, ph - 0.12, 0, base2); k['wing3.' + side] = sine(n, amp2 * 0.8, ph - 0.22, 0, base3)
    return k
def hold(n, v, kind='rot'): return [(1, kind, v), (n, kind, v)]
def bob(n, a): return [(round(1 + i * (n - 1) / 8), 'loc', (0, 0, a * math.sin(2 * math.pi * i / 8 + 1.2))) for i in range(9)]

action(arm, 'idle', 20, {**wings(20, 38, 22), 'root': bob(20, 0.03), 'head': sine(20, 4, 0.3, 2), 'tail': sine(20, 6, 0.2)})
action(arm, 'move', 40, {**wings(40, 8, 6), 'body': hold(40, (-12, 0, 0)), 'head': hold(40, (10, 0, 0)), 'root': bob(40, 0.015), 'tail': sine(40, 4, 0, 2)})
action(arm, 'run', 12, {**wings(12, 45, 28), 'body': hold(12, (-20, 0, 0)), 'head': hold(12, (16, 0, 0))})
action(arm, 'happy', 40, {**wings(40, 40, 25), 'body': [(1, 'rot', (0, 0, 0)), (30, 'rot', (0, 360, 0)), (40, 'rot', (0, 360, 0))],
                          'root': [(1, 'loc', (0, 0, 0)), (15, 'loc', (0, 0, 0.18)), (40, 'loc', (0, 0, 0))]}, loop=False)
action(arm, 'angry', 16, {**wings(16, 30, 20, base1=(30, 0, 0), base2=(20, 0, 0)), 'head': hold(16, (-15, 0, 0)), 'beak': sine(16, 12, 0, 0, (18, 0, 0), 4), 'body': hold(16, (8, 0, 0)), 'tail': hold(16, (-15, 0, 0))})
action(arm, 'sad', 40, {**wings(40, 10, 6, base1=(-30, 0, 0), base2=(-20, 0, 0), base3=(-10, 0, 0)), 'head': hold(40, (25, 0, 0)), 'tail': hold(40, (20, 0, 0)), 'root': bob(40, 0.01)})
action(arm, 'special', 40, {**{f'wing{i}.{s}': [(1, 'rot', (0, 0, 0)), (10, 'rot', (0, 0, (-70 if s == 'L' else 70) if i == 1 else 0)), (26, 'rot', (0, 0, (-70 if s == 'L' else 70) if i == 1 else 0)), (34, 'rot', (25, 0, 0)), (40, 'rot', (0, 0, 0))] for i in (1, 2, 3) for s in ('L', 'R')},
                            'body': [(1, 'rot', (0, 0, 0)), (10, 'rot', (-45, 0, 0)), (26, 'rot', (-45, 0, 0)), (34, 'rot', (10, 0, 0)), (40, 'rot', (0, 0, 0))],
                            'root': [(1, 'loc', (0, 0, 0)), (26, 'loc', (0, -0.3, -0.25)), (40, 'loc', (0, 0, 0))], 'head': [(1, 'rot', (0, 0, 0)), (10, 'rot', (30, 0, 0)), (34, 'rot', (0, 0, 0))]}, loop=False)
action(arm, 'sleep', 90, {**{f'wing1.{s}': hold(90, (-25, 0, -80 if s == 'L' else 80)) for s in ('L', 'R')}, **{f'wing2.{s}': hold(90, (-10, 0, -150 if s == 'L' else 150)) for s in ('L', 'R')},
                          'head': [(1, 'rot', (35, 0, 40)), (45, 'rot', (38, 0, 40)), (90, 'rot', (35, 0, 40))], 'root': hold(90, (0, 0, -0.05), 'loc')})
action(arm, 'surprised', 20, {**wings(20, 50, 30), 'root': [(1, 'loc', (0, 0, 0)), (5, 'loc', (0, 0.1, 0.12)), (20, 'loc', (0, 0, 0))], 'head': [(1, 'rot', (0, 0, 0)), (5, 'rot', (-25, 0, 0)), (20, 'rot', (0, 0, 0))]}, loop=False)
action(arm, 'sit', 60, {**{f'wing1.{s}': hold(60, (-20, 0, -75 if s == 'L' else 75)) for s in ('L', 'R')}, **{f'wing2.{s}': hold(60, (-8, 0, -140 if s == 'L' else 140)) for s in ('L', 'R')},
                        'head': sine(60, 20, 0, 2), 'tail': hold(60, (15, 0, 0))})
if prev: preview(prev, target=tuple(float(v) for v in os.environ.get('TG', '0,0,0').split(',')), dist=float(os.environ.get('DI', 2.4)), azim=float(os.environ.get('AZ', -30)), elev=float(os.environ.get('EL', 22)))
if out: export_glb(out)
print('BOLT done', len(parts))
for n in ('eye1', 'eye-1', 'beak'): o = parts[n][0]; print(n, [round(v, 3) for v in o.matrix_world.translation], [round(v, 3) for v in o.dimensions])
