# AYU — the flying robot-cat companion (M5). Run: blender -b -P tools/blender/ayu.py -- assets-src/m5/ayu.glb [preview.png]
# Design (reference/design-v5/06-team-ayu-settings-save.png): chibi robot cat, glossy white shell with lilac accents,
# big black face visor (the face itself is drawn at runtime on the "AYU_Face" screen), cat ears with lilac inner pads,
# headphone rings, antenna with a pink heart, violet scarf, small paws, cyan hover thrusters, a curled tail.
# Origin = centre of the body; it faces -Y in Blender (= +Z in glTF).
import bpy, math, sys, os
sys.path.append(os.path.dirname(__file__))
from common import *

out, prev = (args() + [None, None])[:2]
reset()

shell = mat('AYU_Shell', hexc('#f4f2ff'), rough=0.22, clearcoat=0.6)
lilac = mat('AYU_Lilac', hexc('#b9a3ff'), rough=0.35)
violet = mat('AYU_Violet', hexc('#6d3df2'), rough=0.45)
visor = mat('AYU_Visor', hexc('#0a0b1a'), rough=0.05, metal=0.3, clearcoat=1.0)
face = mat('AYU_Face', hexc('#000000'), rough=0.2, emit=hexc('#67f3ff'), emit_strength=1.0)
# a tiny placeholder image keeps the screen's UVs through export/optimisation (the runtime replaces the texture)
_img = bpy.data.images.new('AYU_FaceTex', 8, 8); _img.pixels = [0.02, 0.02, 0.06, 1] * 64
_n = face.node_tree.nodes; _t = _n.new('ShaderNodeTexImage'); _t.image = _img
face.node_tree.links.new(_t.outputs['Color'], _n['Principled BSDF'].inputs['Emission Color'])
cyan = mat('AYU_Glow', hexc('#5eead4'), rough=0.3, emit=hexc('#5eead4'), emit_strength=4)
pink = mat('AYU_Heart', hexc('#ff5fa2'), rough=0.3, emit=hexc('#ff5fa2'), emit_strength=5)
dark = mat('AYU_Joint', hexc('#2a2840'), rough=0.4, metal=0.5)

H = 0.13  # head centre height
parts = {}
def keep(name, obj, bone): parts[name] = (obj, bone); return obj

# ---- head ----
keep('head', finish(sphere('Head', 0.2, (0, 0, H), (1.1, 0.95, 0.9)), shell, subdiv=0), 'head')
keep('visor', finish(sphere('Visor', 0.18, (0, -0.045, H - 0.008), (1.05, 0.8, 0.82)), visor, subdiv=0), 'head')
# face screen: the front of the visor, lifted 2 mm, UV-projected from the front (runtime draws eyes/mouth on it)
import bmesh
vis = parts['visor'][0]
vis.data.transform(vis.matrix_world); vis.matrix_world = __import__('mathutils').Matrix.Identity(4)  # work in world coordinates
fs = vis.copy(); fs.data = vis.data.copy(); fs.name = 'Face'; bpy.context.collection.objects.link(fs)
bm = bmesh.new(); bm.from_mesh(fs.data)
c0 = (0, -0.045, H - 0.008)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().y > -0.12 or abs(f.calc_center_median().z - H) > 0.11], context='FACES')
for v in bm.verts:
    d = (v.co - __import__('mathutils').Vector(c0)); v.co += d.normalized() * 0.003
uv = bm.loops.layers.uv.verify()
xs = [v.co.x for v in bm.verts]; zs = [v.co.z for v in bm.verts]
x0, x1, z0, z1 = min(xs), max(xs), min(zs), max(zs)
for f in bm.faces:
    for l in f.loops: l[uv].uv = ((l.vert.co.x - x0) / (x1 - x0), (l.vert.co.z - z0) / (z1 - z0))
bm.to_mesh(fs.data); bm.free()
keep('face', finish(fs, face, smooth=True), 'head')
# ears with inner pads
for s, side in [(-1, 'L'), (1, 'R')]:
    side = 'L' if s > 0 else 'R'  # Blender +X is the character's left when it faces -Y
    ear = cyl('Ear.' + side, 0.075, 0.15, (0.12 * s, 0.005, H + 0.19), rot=(0, math.radians(22 * s), 0), r2=0.012, verts=24)
    keep('ear' + side, finish(ear, shell, subdiv=1), 'ear.' + side)
    pad = cyl('EarPad.' + side, 0.045, 0.09, (0.118 * s, -0.03, H + 0.18), rot=(math.radians(-8), math.radians(22 * s), 0), r2=0.006, verts=20)
    pad.scale = (1, 0.35, 1); bpy.ops.object.transform_apply(scale=True)
    keep('pad' + side, finish(pad, lilac, subdiv=1), 'ear.' + side)
    ring = torus('Phone.' + side, 0.055, 0.018, (0.215 * s, 0, H), rot=(0, math.radians(90), 0))
    keep('ring' + side, finish(ring, violet), 'head')
    cap = finish(sphere('PhoneCap.' + side, 0.045, (0.215 * s, 0, H), (0.45, 1, 1)), cyan, subdiv=0)
    keep('cap' + side, cap, 'head')
# antenna + heart
keep('stalk', finish(tube('Antenna', [(0, 0.02, H + 0.17), (0.01, 0.03, H + 0.24), (0.025, 0.02, H + 0.3)], 0.006), dark), 'antenna')
h1 = sphere('HeartL', 0.026, (0.012, 0.02, H + 0.335)); h2 = sphere('HeartR', 0.026, (0.038, 0.02, H + 0.335))
hc = cyl('HeartTip', 0.036, 0.045, (0.025, 0.02, H + 0.305), rot=(math.radians(180), 0, 0), r2=0.002, verts=20)
for o in (h1, h2, hc): o.select_set(True)
bpy.context.view_layer.objects.active = h1; bpy.ops.object.join(); h1.name = 'Heart'
h1.scale = (1, 0.55, 1); bpy.ops.object.transform_apply(scale=True)
keep('heart', finish(h1, pink, subdiv=1), 'antenna')

# ---- body ----
keep('torso', finish(sphere('Torso', 0.12, (0, 0, -0.1), (1, 0.9, 1.05)), shell, subdiv=0), 'body')
keep('belly', finish(sphere('Belly', 0.07, (0, -0.085, -0.1), (1, 0.4, 1.1)), lilac, subdiv=0), 'body')
gem = sphere('Gem', 0.022, (0, -0.118, -0.085), (1, 0.5, 1.3), seg=4, rings=2)
keep('gem', finish(gem, cyan, smooth=False), 'body')
keep('collar', finish(torus('Scarf', 0.105, 0.03, (0, 0, -0.025), scale=(1, 0.95, 0.8)), violet, subdiv=0), 'body')
for s in (-1, 1):
    tail = cube('ScarfTail', 1, (0.03 * s, 0.11, -0.07), (0.045, 0.012, 0.11)); tail.rotation_euler = (math.radians(-25), math.radians(15 * s), 0)
    keep('scarf' + str(s), finish(tail, violet, subdiv=2), 'scarf')
# paws
for s in (-1, 1):
    side = 'L' if s > 0 else 'R'
    arm = finish(sphere('Arm.' + side, 0.042, (0.135 * s, -0.01, -0.09), (1, 1, 1.5)), shell, subdiv=0)
    keep('arm' + side, arm, 'arm.' + side)
    keep('paw' + side, finish(sphere('Paw.' + side, 0.03, (0.15 * s, -0.025, -0.145)), lilac, subdiv=0), 'arm.' + side)
    foot = finish(sphere('Foot.' + side, 0.045, (0.055 * s, -0.01, -0.21), (1, 1.2, 0.75)), shell, subdiv=0)
    keep('foot' + side, foot, 'body')
    keep('jet' + side, finish(cyl('Jet.' + side, 0.026, 0.02, (0.055 * s, -0.01, -0.245), r2=0.012), cyan), 'body')
# tail
keep('tail', finish(tube('Tail', [(0, 0.1, -0.16), (0, 0.19, -0.12), (0, 0.23, -0.02), (0, 0.2, 0.05)], 0.016), shell), 'tail')
keep('tailtip', finish(sphere('TailTip', 0.03, (0, 0.2, 0.065)), cyan, subdiv=0), 'tail')

# ---- rig ----
arm = armature('AYU', [
    ('root', (0, 0, -0.3), (0, 0, -0.2), None),
    ('body', (0, 0, -0.2), (0, 0, -0.02), 'root'),
    ('head', (0, 0, -0.02), (0, 0, 0.3), 'body'),
    ('ear.L', (0.1, 0.005, H + 0.12), (0.15, 0.005, H + 0.26), 'head'),
    ('ear.R', (-0.1, 0.005, H + 0.12), (-0.15, 0.005, H + 0.26), 'head'),
    ('antenna', (0, 0.02, H + 0.17), (0.02, 0.02, H + 0.3), 'head'),
    ('arm.L', (0.12, -0.01, -0.06), (0.15, -0.025, -0.15), 'body'),
    ('arm.R', (-0.12, -0.01, -0.06), (-0.15, -0.025, -0.15), 'body'),
    ('scarf', (0, 0.1, -0.03), (0, 0.13, -0.13), 'body'),
    ('tail', (0, 0.1, -0.16), (0, 0.2, 0.05), 'body'),
])
for name, (obj, bone) in parts.items(): parent_to_bone(obj, arm, bone)

# ---- clips (30 fps) ----
def loop(n, bone, kind, a, b, phase=0.0, steps=4):
    """smooth loop: value oscillates between a and b over n frames"""
    out = []
    for i in range(steps + 1):
        f = 1 + i * (n - 1) / steps; k = 0.5 - 0.5 * math.cos(2 * math.pi * (i / steps + phase))
        out.append((round(f), kind, tuple(a[j] + (b[j] - a[j]) * k for j in range(3))))
    return out
Z = (0, 0, 0)
action(arm, 'idle', 60, {
    'root': loop(60, 'root', 'loc', (0, 0, -0.015), (0, 0, 0.015)),
    'head': loop(60, 'head', 'rot', (-3, 0, -4), (3, 0, 4), 0.25),
    'ear.L': loop(60, 'e', 'rot', Z, (0, -8, 0), 0.1), 'ear.R': loop(60, 'e', 'rot', Z, (0, 8, 0), 0.35),
    'antenna': loop(60, 'a', 'rot', (0, -10, 0), (0, 10, 0)),
    'arm.L': loop(60, 'a', 'rot', (0, 5, 0), (0, -5, 0)), 'arm.R': loop(60, 'a', 'rot', (0, -5, 0), (0, 5, 0)),
    'tail': loop(60, 't', 'rot', (0, -20, 0), (0, 20, 0)), 'scarf': loop(60, 's', 'rot', (-5, 0, 0), (8, 0, 0), 0.2)})
action(arm, 'fly', 30, {
    'body': [(1, 'rot', (-18, 0, 0)), (30, 'rot', (-18, 0, 0))],
    'root': loop(30, 'r', 'loc', (0, 0, -0.01), (0, 0, 0.01)),
    'head': [(1, 'rot', (14, 0, 0)), (30, 'rot', (14, 0, 0))],
    'arm.L': [(1, 'rot', (45, 0, 20)), (30, 'rot', (45, 0, 20))], 'arm.R': [(1, 'rot', (45, 0, -20)), (30, 'rot', (45, 0, -20))],
    'ear.L': loop(30, 'e', 'rot', (25, 0, 0), (32, 0, 0)), 'ear.R': loop(30, 'e', 'rot', (25, 0, 0), (32, 0, 0), 0.3),
    'tail': loop(30, 't', 'rot', (35, -10, 0), (35, 10, 0)), 'scarf': loop(30, 's', 'rot', (35, 0, 0), (50, 0, 0))})
action(arm, 'happy', 40, {
    'root': [(1, 'loc', Z), (12, 'loc', (0, 0, 0.12)), (28, 'loc', (0, 0, 0.12)), (40, 'loc', Z)],
    'body': [(1, 'rot', Z), (30, 'rot', (0, 0, 360)), (40, 'rot', (0, 0, 360))],
    'arm.L': [(1, 'rot', Z), (10, 'rot', (0, -110, 0)), (30, 'rot', (0, -110, 0)), (40, 'rot', Z)],
    'arm.R': [(1, 'rot', Z), (10, 'rot', (0, 110, 0)), (30, 'rot', (0, 110, 0)), (40, 'rot', Z)],
    'ear.L': [(1, 'rot', Z), (10, 'rot', (-15, 0, 0)), (40, 'rot', Z)], 'ear.R': [(1, 'rot', Z), (10, 'rot', (-15, 0, 0)), (40, 'rot', Z)],
    'tail': loop(40, 't', 'rot', (0, -35, 0), (0, 35, 0), 0, 8)}, loop=False)
action(arm, 'angry', 30, {
    'body': [(1, 'rot', (-12, 0, 0)), (30, 'rot', (-12, 0, 0))],
    'ear.L': [(1, 'rot', (55, 0, 25)), (30, 'rot', (55, 0, 25))], 'ear.R': [(1, 'rot', (55, 0, -25)), (30, 'rot', (55, 0, -25))],
    'arm.L': loop(30, 'a', 'rot', (-60, -40, 0), (-75, -40, 0), 0, 6), 'arm.R': loop(30, 'a', 'rot', (-75, 40, 0), (-60, 40, 0), 0, 6),
    'tail': loop(30, 't', 'rot', (-10, -12, 0), (-10, 12, 0), 0, 8), 'root': loop(30, 'r', 'loc', (-0.004, 0, 0), (0.004, 0, 0), 0, 8)})
action(arm, 'sad', 60, {
    'root': loop(60, 'r', 'loc', (0, 0, -0.04), (0, 0, -0.03)),
    'head': [(1, 'rot', (22, 0, 0)), (60, 'rot', (22, 0, 0))],
    'ear.L': [(1, 'rot', (40, 0, 55)), (60, 'rot', (40, 0, 55))], 'ear.R': [(1, 'rot', (40, 0, -55)), (60, 'rot', (40, 0, -55))],
    'arm.L': [(1, 'rot', (0, 15, 0)), (60, 'rot', (0, 15, 0))], 'arm.R': [(1, 'rot', (0, -15, 0)), (60, 'rot', (0, -15, 0))],
    'tail': [(1, 'rot', (-40, 0, 0)), (60, 'rot', (-40, 0, 0))], 'antenna': [(1, 'rot', (35, 0, 0)), (60, 'rot', (35, 0, 0))]})
action(arm, 'wave', 40, {
    'arm.R': [(1, 'rot', (0, 140, 0)), (10, 'rot', (0, 140, 25)), (20, 'rot', (0, 140, -25)), (30, 'rot', (0, 140, 25)), (40, 'rot', (0, 140, 0))],
    'head': [(1, 'rot', (0, -8, 0)), (40, 'rot', (0, -8, 0))], 'root': loop(40, 'r', 'loc', (0, 0, -0.01), (0, 0, 0.02)),
    'ear.L': loop(40, 'e', 'rot', Z, (0, -10, 0)), 'tail': loop(40, 't', 'rot', (0, -25, 0), (0, 25, 0), 0, 6)})
action(arm, 'scan', 40, {
    'head': [(1, 'rot', (0, 0, -30)), (20, 'rot', (0, 0, 30)), (40, 'rot', (0, 0, -30))],
    'antenna': [(1, 'rot', (-15, 0, 0)), (20, 'rot', (-15, 0, 0)), (40, 'rot', (-15, 0, 0))],
    'ear.L': [(1, 'rot', (-10, 0, 0)), (40, 'rot', (-10, 0, 0))], 'ear.R': [(1, 'rot', (-10, 0, 0)), (40, 'rot', (-10, 0, 0))]})
action(arm, 'celebrate', 45, {
    'root': [(1, 'loc', Z), (12, 'loc', (0, 0, 0.25)), (34, 'loc', (0, 0, 0.25)), (45, 'loc', Z)],
    'body': [(1, 'rot', Z), (12, 'rot', Z), (34, 'rot', (-360, 0, 0)), (45, 'rot', (-360, 0, 0))],
    'arm.L': [(1, 'rot', Z), (8, 'rot', (0, -150, 0)), (40, 'rot', (0, -150, 0)), (45, 'rot', Z)],
    'arm.R': [(1, 'rot', Z), (8, 'rot', (0, 150, 0)), (40, 'rot', (0, 150, 0)), (45, 'rot', Z)]}, loop=False)
action(arm, 'sleep', 90, {
    'root': loop(90, 'r', 'loc', (0, 0, -0.06), (0, 0, -0.045)),
    'head': loop(90, 'h', 'rot', (18, 0, 14), (22, 0, 16)),
    'ear.L': [(1, 'rot', (30, 0, 40)), (90, 'rot', (30, 0, 40))], 'ear.R': [(1, 'rot', (30, 0, -40)), (90, 'rot', (30, 0, -40))],
    'arm.L': [(1, 'rot', (-30, 20, 0)), (90, 'rot', (-30, 20, 0))], 'arm.R': [(1, 'rot', (-30, -20, 0)), (90, 'rot', (-30, -20, 0))],
    'tail': [(1, 'rot', (-30, 0, 30)), (90, 'rot', (-30, 0, 30))]})
action(arm, 'surprised', 24, {
    'root': [(1, 'loc', Z), (6, 'loc', (0, 0.06, 0.08)), (24, 'loc', Z)],
    'ear.L': [(1, 'rot', Z), (5, 'rot', (-20, 0, -10)), (24, 'rot', Z)], 'ear.R': [(1, 'rot', Z), (5, 'rot', (-20, 0, 10)), (24, 'rot', Z)],
    'arm.L': [(1, 'rot', Z), (5, 'rot', (-40, -60, 0)), (24, 'rot', Z)], 'arm.R': [(1, 'rot', Z), (5, 'rot', (-40, 60, 0)), (24, 'rot', Z)],
    'tail': [(1, 'rot', Z), (5, 'rot', (-30, 0, 0)), (24, 'rot', Z)]}, loop=False)

if prev:
    preview(prev, target=(0, 0, 0.02), dist=1.45, azim=-30)
if out:
    export_glb(out)
print('AYU done', len(parts), 'parts')
