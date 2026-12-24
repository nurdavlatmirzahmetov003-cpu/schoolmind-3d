# AYU v2 — the 3D island companion, built to match the approved art (shell/assets/ayu-approved-v1.webp).
# Run: blender -b -P tools/blender/ayu_v2.py -- <out.glb> [preview-prefix]
# Chibi robot cat: wide pearl helmet with a big black glass visor (the face is drawn live on the "AYU2_Face" screen),
# big pointed ears with violet pads and a neon triangle, violet headphones with a neon ring, a neon heart-outline antenna,
# a small pearl egg body with a neon diamond, bullet arms with violet tips, a translucent lilac cape (ornament drawn at
# runtime on "AYU2_Cape"), a violet bottom cap with a cyan hover jet. No legs.
# Origin = centre of the body; she faces -Y in Blender (= +Z in glTF). v1 (tools/blender/ayu.py) stays for the 3D game.
import bpy, bmesh, math, sys, os
from mathutils import Vector, Matrix, Euler
sys.path.append(os.path.dirname(__file__))
from common import args, reset, hexc, finish, sphere, cube, cyl, torus, parent_to_bone, armature

out, prev = (args() + [None, None])[:2]
reset()

def mat(name, color, rough=0.4, metal=0.0, emit=None, strength=0.0, coat=0.0, alpha=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if coat: b.inputs['Coat Weight'].default_value = coat
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = strength
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        for attr, val in (('surface_render_method', 'BLENDED'), ('blend_method', 'BLEND')):
            try: setattr(m, attr, val)
            except Exception: pass
    return m

def placeholder(m, name, rgb=(0.02, 0.02, 0.06)):
    """a tiny image keeps the UVs through export (the runtime replaces the texture)"""
    img = bpy.data.images.new(name, 8, 8); img.pixels = [*rgb, 1] * 64
    n = m.node_tree.nodes; t = n.new('ShaderNodeTexImage'); t.image = img
    m.node_tree.links.new(t.outputs['Color'], n['Principled BSDF'].inputs['Base Color'])

PEARL = mat('AYU2_Shell', hexc('#f3efff'), rough=0.18, coat=0.8)
LILAC = mat('AYU2_Lilac', hexc('#c6b2ff'), rough=0.3)
VIOLET = mat('AYU2_Violet', hexc('#7a4dff'), rough=0.35)
DEEP = mat('AYU2_Deep', hexc('#3b2390'), rough=0.4)
VISOR = mat('AYU2_Visor', hexc('#07060f'), rough=0.05, coat=1.0)
FACE = mat('AYU2_Face', hexc('#000000'), rough=0.15); placeholder(FACE, 'AYU2_FaceTex')  # runtime: canvas face as map + emissiveMap
NEON = mat('AYU2_Neon', hexc('#ff4fd8'), rough=0.3, emit=hexc('#ff4fd8'), strength=6)
CYAN = mat('AYU2_Cyan', hexc('#5ef2ff'), rough=0.3, emit=hexc('#5ef2ff'), strength=5)
CAPE = mat('AYU2_Cape', hexc('#c9b4ff'), rough=0.6, alpha=0.82); placeholder(CAPE, 'AYU2_CapeTex', (0.55, 0.45, 0.95))

H = 0.165                      # head centre height
HX, HY, HZ = 0.24, 0.2, 0.178  # head half-sizes (wide helmet)
parts = {}
def keep(name, obj, bone): parts[name] = (obj, bone); return obj

def loop_tube(name, pts, radius, sharp=False):
    """closed smooth tube through points"""
    cd = bpy.data.curves.new(name, 'CURVE'); cd.dimensions = '3D'; cd.bevel_depth = radius; cd.bevel_resolution = 2; cd.resolution_u = 4
    sp = cd.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1); sp.use_cyclic_u = True
    for p, c in zip(sp.bezier_points, pts):
        p.co = c; p.handle_left_type = p.handle_right_type = 'VECTOR' if sharp else 'AUTO'
    o = bpy.data.objects.new(name, cd); bpy.context.collection.objects.link(o)
    for s in bpy.context.selected_objects: s.select_set(False)
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.convert(target='MESH')
    return bpy.context.active_object

def open_tube(name, pts, radius):
    cd = bpy.data.curves.new(name, 'CURVE'); cd.dimensions = '3D'; cd.bevel_depth = radius; cd.bevel_resolution = 2; cd.resolution_u = 6; cd.use_fill_caps = True
    sp = cd.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for p, c in zip(sp.bezier_points, pts): p.co = c; p.handle_left_type = p.handle_right_type = 'AUTO'
    o = bpy.data.objects.new(name, cd); bpy.context.collection.objects.link(o)
    for s in bpy.context.selected_objects: s.select_set(False)
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.convert(target='MESH')
    return bpy.context.active_object

def prism(name, tri, y0, depth):
    """a triangle (x, z) extruded along Y from y0 by depth"""
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    f = [bm.verts.new((x, y0, z)) for x, z in tri]; b = [bm.verts.new((x, y0 + depth, z)) for x, z in tri]
    bm.faces.new(f[::-1]); bm.faces.new(b)
    for i in range(3): j = (i + 1) % 3; bm.faces.new((f[i], f[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    for s in bpy.context.selected_objects: s.select_set(False)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    return o

def ring(name, R, r, loc, rot=(0, 0, 0), maj=28, mn=8):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, location=loc, rotation=rot, major_segments=maj, minor_segments=mn)
    o = bpy.context.active_object; o.name = name; return o

def shrink(tri, k):
    cx = sum(p[0] for p in tri) / 3; cz = sum(p[1] for p in tri) / 3
    return [(cx + (x - cx) * k, cz + (z - cz) * k) for x, z in tri]

# ---------------- head ----------------
head = keep('head', finish(sphere('Head', 1.0, (0, 0, H), (HX, HY, HZ), seg=72, rings=36), PEARL), 'head')

def front_cap(name, ax, az, zc, grow, material):
    """the front oval of the helmet (copied from the head mesh), pushed out by `grow` — visor / face screen"""
    o = head.copy(); o.data = head.data.copy(); o.name = name; bpy.context.collection.objects.link(o)
    bm = bmesh.new(); bm.from_mesh(o.data)
    c = Vector((0, 0, 0))  # the head mesh is local (object sits at z = H)
    def inside(p): return p.y < -0.02 and (p.x / ax) ** 2 + ((p.z - zc) / az) ** 2 < 1
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not inside(f.calc_center_median())], context='FACES')
    # snap the stair-stepped border onto the exact ellipse, back on the helmet surface (smooth visor edge)
    for v in [v for v in bm.verts if v.is_boundary]:
        x, z = v.co.x, v.co.z - zc; k = 1 / math.sqrt((x / ax) ** 2 + (z / az) ** 2)
        x, z = x * k, z * k + zc; v.co.x, v.co.z = x, z
        v.co.y = -HY * math.sqrt(max(1e-4, 1 - (x / HX) ** 2 - (z / HZ) ** 2))
    for v in bm.verts: v.co = c + (v.co - c) * grow
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        for l in f.loops: l[uv].uv = ((l.vert.co.x + ax) / (2 * ax), (l.vert.co.z - zc + az) / (2 * az))
    bm.to_mesh(o.data); bm.free(); o.data.materials.clear(); o.data.materials.append(material)
    return o

visor = front_cap('Visor', 0.205, 0.142, -0.012, 1.018, VISOR)
for s in bpy.context.selected_objects: s.select_set(False)
bpy.context.view_layer.objects.active = visor; visor.select_set(True)
sol = visor.modifiers.new('sol', 'SOLIDIFY'); sol.thickness = 0.012; sol.offset = -1
keep('visor', finish(visor, None), 'head')
keep('face', finish(front_cap('Face', 0.198, 0.136, -0.012, 1.024, FACE), None), 'head')
# white rim around the visor (a flattened ring following the visor edge)
rim_pts = []
for i in range(32):
    a = 2 * math.pi * i / 32; x = 0.212 * math.cos(a); z = H - 0.012 + 0.149 * math.sin(a)
    ny = 1 - (x / HX) ** 2 - ((z - H) / HZ) ** 2; y = -HY * math.sqrt(max(ny, 0.02)) * 1.012
    rim_pts.append((x, y, z))
keep('rim', finish(loop_tube('Rim', rim_pts, 0.011), PEARL), 'head')

# ears: big rounded triangles, violet pad, neon triangle outline (Blender +X = her left)
for s in (1, -1):
    side = 'L' if s > 0 else 'R'
    tri = [(0.05 * s, H + 0.11), (0.236 * s, H + 0.05), (0.185 * s, H + 0.37)]
    ear = prism('Ear.' + side, tri, -0.03, 0.06)
    b = ear.modifiers.new('bev', 'BEVEL'); b.width = 0.024; b.segments = 4
    keep('ear' + side, finish(ear, PEARL, subdiv=1), 'ear.' + side)
    pad = prism('EarPad.' + side, shrink(tri, 0.66), -0.046, 0.03)
    b = pad.modifiers.new('bev', 'BEVEL'); b.width = 0.01; b.segments = 3
    keep('pad' + side, finish(pad, VIOLET, subdiv=1), 'ear.' + side)
    t2 = shrink(tri, 0.42)
    keep('earglow' + side, finish(loop_tube('EarGlow.' + side, [(x, -0.05, z) for x, z in t2], 0.0055, sharp=True), NEON), 'ear.' + side)

# headphones: violet discs with a neon ring and a thin cyan line
for s in (1, -1):
    side = 'L' if s > 0 else 'R'
    x = (HX - 0.006) * s
    keep('phone' + side, finish(cyl('Phone.' + side, 0.072, 0.05, (x, 0.012, H - 0.01), rot=(0, math.radians(90), 0), verts=48), VIOLET, bevel=0.012), 'head')
    keep('ring' + side, finish(ring('PhoneRing.' + side, 0.045, 0.0065, (x + 0.026 * s, 0.012, H - 0.01), rot=(0, math.radians(90), 0)), NEON), 'head')
    keep('pcore' + side, finish(cyl('PhoneCore.' + side, 0.036, 0.012, (x + 0.022 * s, 0.012, H - 0.01), rot=(0, math.radians(90), 0), verts=40), DEEP), 'head')
    arc = [(x * 0.985, 0.012 - 0.09 * math.cos(a), H - 0.01 + 0.09 * math.sin(a)) for a in [math.radians(d) for d in range(95, 170, 15)]]
    keep('pline' + side, finish(open_tube('PhoneLine.' + side, arc, 0.0035), CYAN), 'head')

# antenna: violet socket + stem, neon heart outline
keep('socket', finish(sphere('Socket', 0.03, (0, 0.0, H + HZ - 0.004), (1, 1, 0.55), seg=20, rings=10), VIOLET), 'head')
keep('stem', finish(open_tube('Stem', [(0, 0.0, H + HZ), (0.006, 0.004, H + HZ + 0.05), (0.0, 0.0, H + HZ + 0.1)], 0.009), VIOLET), 'antenna')
hp = []
for i in range(26):
    t = 2 * math.pi * i / 26
    hx = 16 * math.sin(t) ** 3; hz = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
    hp.append((hx * 0.0042, 0.0, H + HZ + 0.16 + hz * 0.0042))
keep('heart', finish(loop_tube('Heart', hp, 0.0085), NEON), 'antenna')

# ---------------- body ----------------
BZ = -0.118
keep('torso', finish(sphere('Torso', 1.0, (0, 0, BZ), (0.105, 0.098, 0.118), seg=48, rings=24), PEARL), 'body')
keep('cap', finish(sphere('BottomCap', 1.0, (0, 0, BZ - 0.1), (0.072, 0.068, 0.04), seg=40, rings=16), VIOLET), 'body')
keep('jet', finish(cyl('Jet', 0.04, 0.012, (0, 0, BZ - 0.14), verts=32, r2=0.022), CYAN), 'body')
# chest diamond: violet plate + neon outline
dz = BZ + 0.02
keep('gem', finish(cyl('Gem', 0.032, 0.02, (0, -0.094, dz), rot=(math.radians(90), math.radians(45), 0), verts=4), DEEP, bevel=0.004), 'body')
dia = [(0, -0.106, dz + 0.034), (0.034, -0.106, dz), (0, -0.106, dz - 0.034), (-0.034, -0.106, dz)]
keep('gemglow', finish(loop_tube('GemGlow', dia, 0.0045, sharp=True), NEON), 'body')
slot = cube('Slot', 1, (0, -0.085, BZ - 0.058), (0.012, 0.012, 0.03)); slot.rotation_euler = (math.radians(-28), 0, 0)
keep('slot', finish(slot, DEEP, bevel=0.004), 'body')
# neck collar + clasp (two neon rings)
col = ring('Collar', 0.082, 0.016, (0, 0.006, -0.012), maj=40, mn=10); col.scale = (1, 0.95, 0.55); bpy.ops.object.transform_apply(scale=True)
keep('collar', finish(col, VIOLET), 'body')
for s in (1, -1):
    keep('clasp' + str(s), finish(ring('Clasp', 0.012, 0.0035, (0.022 * s, -0.09, -0.022), rot=(math.radians(90), 0, 0), maj=16, mn=6), NEON), 'body')

# arms: bullets with violet tips, resting down-out
for s in (1, -1):
    side = 'L' if s > 0 else 'R'
    piv = Vector((0.095 * s, -0.005, BZ + 0.035))
    a = sphere('Arm.' + side, 1.0, (0, 0, -0.055), (0.036, 0.036, 0.07), seg=32, rings=16)
    t = sphere('Tip.' + side, 1.0, (0, 0, -0.112), (0.031, 0.031, 0.034), seg=32, rings=16)
    for o in (a, t):
        o.data.transform(Matrix.Rotation(math.radians(32 * s), 4, 'Y')); o.location = piv
    keep('arm' + side, finish(a, PEARL), 'arm.' + side)
    keep('tip' + side, finish(t, VIOLET), 'arm.' + side)

# ---------------- cape (skinned to cape1/cape2, ornament drawn at runtime) ----------------
NU, NV = 14, 10
me = bpy.data.meshes.new('Cape'); bm = bmesh.new(); uvl = bm.loops.layers.uv.new(); grid = []
for j in range(NV + 1):
    v = j / NV; row = []
    for i in range(NU + 1):
        u = i / NU * 2 - 1
        half = 0.085 + 0.1 * v
        x = u * half
        wrap = 0.098 * math.sqrt(max(0.0, 1 - (u * 0.92) ** 2))
        y = 0.02 + wrap + 0.05 * v * v
        z = -0.018 - 0.21 * v + 0.025 * (u * u) * v
        row.append(bm.verts.new((x, y, z)))
    grid.append(row)
for j in range(NV):
    for i in range(NU):
        f = bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
        for l in f.loops:
            jj = next(k for k in range(NV + 1) if l.vert in grid[k]); ii = grid[jj].index(l.vert)
            l[uvl].uv = (ii / NU, 1 - jj / NV)
bm.to_mesh(me); bm.free()
cape = bpy.data.objects.new('Cape', me); bpy.context.collection.objects.link(cape)
for s in bpy.context.selected_objects: s.select_set(False)
bpy.context.view_layer.objects.active = cape; cape.select_set(True)
sol = cape.modifiers.new('sol', 'SOLIDIFY'); sol.thickness = 0.004
finish(cape, CAPE)

# ---------------- rig ----------------
arm = armature('AYU2', [
    ('root', (0, 0, -0.32), (0, 0, -0.24), None),
    ('body', (0, 0, -0.24), (0, 0, -0.02), 'root'),
    ('head', (0, 0, -0.02), (0, 0, 0.32), 'body'),
    ('ear.L', (0.12, 0.0, H + 0.08), (0.2, 0.0, H + 0.3), 'head'),
    ('ear.R', (-0.12, 0.0, H + 0.08), (-0.2, 0.0, H + 0.3), 'head'),
    ('antenna', (0, 0, H + HZ), (0, 0, H + HZ + 0.16), 'head'),
    ('arm.L', (0.095, -0.005, BZ + 0.035), (0.135, -0.005, BZ - 0.075), 'body'),
    ('arm.R', (-0.095, -0.005, BZ + 0.035), (-0.135, -0.005, BZ - 0.075), 'body'),
    ('cape1', (0, 0.1, -0.02), (0, 0.13, -0.11), 'body'),
    ('cape2', (0, 0.13, -0.11), (0, 0.16, -0.23), 'cape1'),
])
# fewer draw calls: join the parts that share a bone and a material (35 meshes → ~16)
groups = {}
for name, (obj, bone) in parts.items(): groups.setdefault((bone, obj.data.materials[0].name), []).append(obj)
for (bone, mname), objs in groups.items():
    for s_ in bpy.context.selected_objects: s_.select_set(False)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    objs[0].name = f'{bone}_{mname}'
    parent_to_bone(objs[0], arm, bone)
# cape weights: top rows follow the body, then cape1, then cape2
vb, v1, v2 = (cape.vertex_groups.new(name=n) for n in ('body', 'cape1', 'cape2'))
for v in cape.data.vertices:
    t = min(1.0, max(0.0, (-0.018 - v.co.z) / 0.21))
    wb = max(0.0, 1 - t / 0.25); w2 = max(0.0, (t - 0.45) / 0.55); w1 = max(0.0, 1 - wb - w2)
    for g, w in ((vb, wb), (v1, w1), (v2, w2)):
        if w > 0: g.add([v.index], w, 'REPLACE')
cape.parent = arm; md = cape.modifiers.new('arm', 'ARMATURE'); md.object = arm

# ---------------- clips (30 fps) ----------------
def fcurves(act):
    try: return list(act.fcurves)
    except AttributeError:
        out = []
        for layer in act.layers:
            for strip in layer.strips:
                for bag in strip.channelbags: out += list(bag.fcurves)
        return out

def action(name, frames, keys, loop=True):
    act = bpy.data.actions.new(name); act.use_fake_user = True
    arm.animation_data_create(); arm.animation_data.action = act
    for bn, ks in keys.items():
        pb = arm.pose.bones[bn]; pb.rotation_mode = 'XYZ'
        for f, kind, v in ks:
            if kind == 'rot': pb.rotation_euler = Euler([math.radians(x) for x in v]); pb.keyframe_insert('rotation_euler', frame=f)
            elif kind == 'loc': pb.location = Vector(v); pb.keyframe_insert('location', frame=f)
    for fc in fcurves(act):
        for kp in fc.keyframe_points: kp.interpolation = 'BEZIER'; kp.easing = 'AUTO'
    for pb in arm.pose.bones: pb.location = (0, 0, 0); pb.rotation_euler = (0, 0, 0); pb.scale = (1, 1, 1)
    tr = arm.animation_data.nla_tracks.new(); tr.name = name; tr.strips.new(name, 1, act); tr.mute = True
    arm.animation_data.action = None

def osc(n, a, b, phase=0.0, steps=4, kind='rot'):
    o = []
    for i in range(steps + 1):
        k = 0.5 - 0.5 * math.cos(2 * math.pi * (i / steps + phase))
        o.append((round(1 + i * (n - 1) / steps), kind, tuple(a[j] + (b[j] - a[j]) * k for j in range(3))))
    return o
Z = (0, 0, 0)
def hold(n, v, kind='rot'): return [(1, kind, v), (n, kind, v)]
# bone rotations are in bone space (Y along the bone); arm.L "raise" = +Y-ish around the bone's own axes — tuned by eye
action('idle', 60, {
    'root': osc(60, (0, 0, -0.012), (0, 0, 0.012), kind='loc'),
    'head': osc(60, (-3, 0, -3), (3, 0, 3), 0.25),
    'ear.L': osc(60, Z, (0, -6, 0), 0.1), 'ear.R': osc(60, Z, (0, 6, 0), 0.35),
    'antenna': osc(60, (0, -8, 0), (0, 8, 0)),
    'arm.L': osc(60, (4, 0, 0), (-4, 0, 0)), 'arm.R': osc(60, (-4, 0, 0), (4, 0, 0)),
    'cape1': osc(60, (-4, 0, 0), (6, 0, 0), 0.2), 'cape2': osc(60, (-6, 0, 0), (10, 0, 0), 0.45)})
action('fly', 30, {
    'body': hold(30, (-14, 0, 0)), 'head': hold(30, (10, 0, 0)),
    'root': osc(30, (0, 0, -0.008), (0, 0, 0.008), kind='loc'),
    'arm.L': hold(30, (-50, 0, 0)), 'arm.R': hold(30, (-50, 0, 0)),
    'ear.L': osc(30, (18, 0, 0), (26, 0, 0)), 'ear.R': osc(30, (18, 0, 0), (26, 0, 0), 0.3),
    'cape1': osc(30, (-40, 0, 0), (-52, 0, 0), 0, 6), 'cape2': osc(30, (-18, 0, 0), (-38, 0, 0), 0.3, 6)})
action('happy', 40, {
    'root': [(1, 'loc', Z), (12, 'loc', (0, 0, 0.09)), (26, 'loc', (0, 0, 0.09)), (40, 'loc', Z)],
    'body': [(1, 'rot', Z), (28, 'rot', (0, 0, 360)), (40, 'rot', (0, 0, 360))],
    'arm.L': [(1, 'rot', Z), (10, 'rot', (0, 0, 115)), (30, 'rot', (0, 0, 115)), (40, 'rot', Z)],
    'arm.R': [(1, 'rot', Z), (10, 'rot', (0, 0, -115)), (30, 'rot', (0, 0, -115)), (40, 'rot', Z)],
    'ear.L': [(1, 'rot', Z), (10, 'rot', (-12, 0, 0)), (40, 'rot', Z)], 'ear.R': [(1, 'rot', Z), (10, 'rot', (-12, 0, 0)), (40, 'rot', Z)],
    'cape1': osc(40, (-10, 0, 0), (-30, 0, 0), 0, 6)}, loop=False)
action('wave', 40, {
    'arm.R': [(1, 'rot', (0, 0, -140)), (10, 'rot', (0, 25, -140)), (20, 'rot', (0, -25, -140)), (30, 'rot', (0, 25, -140)), (40, 'rot', (0, 0, -140))],
    'head': hold(40, (0, 0, 8)), 'root': osc(40, (0, 0, -0.008), (0, 0, 0.016), kind='loc'),
    'ear.L': osc(40, Z, (0, -8, 0)), 'cape1': osc(40, (-4, 0, 0), (8, 0, 0))})
action('point', 40, {
    'arm.L': hold(40, (-80, 0, 35)), 'head': hold(40, (0, 0, 14)), 'body': hold(40, (0, 0, 8)),
    'root': osc(40, (0, 0, -0.006), (0, 0, 0.01), kind='loc'), 'antenna': osc(40, (0, -10, 0), (0, 10, 0))})
action('think', 60, {
    'arm.R': hold(60, (-70, 0, -60)), 'head': osc(60, (6, 0, 10), (8, 0, 14)),
    'antenna': osc(60, (0, -14, 0), (0, 14, 0), 0, 6), 'root': osc(60, (0, 0, -0.006), (0, 0, 0.006), kind='loc'),
    'ear.L': hold(60, (0, -10, 0))})
action('encourage', 30, {
    'arm.L': osc(30, (0, 0, 60), (0, 0, 120), 0, 6), 'arm.R': osc(30, (0, 0, -60), (0, 0, -120), 0, 6),
    'root': osc(30, (0, 0, 0), (0, 0, 0.04), 0, 6, kind='loc'), 'head': osc(30, (-4, 0, 0), (4, 0, 0), 0, 6)})
action('celebrate', 45, {
    'root': [(1, 'loc', Z), (12, 'loc', (0, 0, 0.2)), (34, 'loc', (0, 0, 0.2)), (45, 'loc', Z)],
    'body': [(1, 'rot', Z), (12, 'rot', Z), (34, 'rot', (-360, 0, 0)), (45, 'rot', (-360, 0, 0))],
    'arm.L': [(1, 'rot', Z), (8, 'rot', (0, 0, 150)), (40, 'rot', (0, 0, 150)), (45, 'rot', Z)],
    'arm.R': [(1, 'rot', Z), (8, 'rot', (0, 0, -150)), (40, 'rot', (0, 0, -150)), (45, 'rot', Z)]}, loop=False)
action('sad', 60, {
    'root': osc(60, (0, 0, -0.035), (0, 0, -0.025), kind='loc'), 'head': hold(60, (18, 0, 0)),
    'ear.L': hold(60, (30, 0, -35)), 'ear.R': hold(60, (30, 0, 35)), 'antenna': hold(60, (30, 0, 0)),
    'cape1': hold(60, (8, 0, 0))})

# ---------------- previews / export ----------------
def render(path, azim, elev=8, dist=1.9):
    s = bpy.context.scene
    for eng in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
        try: s.render.engine = eng; break
        except Exception: pass
    s.render.resolution_x = s.render.resolution_y = 720; s.render.film_transparent = True
    try: s.view_settings.view_transform = 'AgX'
    except Exception: pass
    if not s.world:
        w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
        w.node_tree.nodes['Background'].inputs[0].default_value = (0.75, 0.72, 0.9, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.8
    t = Vector((0, 0, 0.1)); a, e = math.radians(azim), math.radians(elev)
    cam = s.camera
    if not cam:
        cd = bpy.data.cameras.new('cam'); cd.lens = 50; cam = bpy.data.objects.new('cam', cd); bpy.context.collection.objects.link(cam); s.camera = cam
        for n, loc, en, col in [('key', (2, -2.5, 3), 500, (1, 0.96, 0.95)), ('fill', (-3, -1.5, 1.2), 260, (0.85, 0.85, 1)), ('rim', (0, 3, 2.5), 420, (0.85, 0.65, 1))]:
            ld = bpy.data.lights.new(n, 'AREA'); ld.energy = en; ld.size = 2; ld.color = col
            lo = bpy.data.objects.new(n, ld); bpy.context.collection.objects.link(lo); lo.location = loc; lo.rotation_euler = (t - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    loc = t + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * dist
    cam.location = loc; cam.rotation_euler = (t - loc).to_track_quat('-Z', 'Y').to_euler()
    s.render.filepath = os.path.abspath(path); bpy.ops.render.render(write_still=True)

if out:
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True,
                              export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=True,
                              export_materials='EXPORT', export_extras=False)
if prev:
    render(prev + '-front.png', 0); render(prev + '-34.png', -35)
tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
print('AYU2 done', len(parts) + 1, 'parts', tris, 'tris')
for o in sorted([o for o in bpy.data.objects if o.type == 'MESH'], key=lambda o: -len(o.data.polygons))[:12]:
    print('  TRIS', o.name, sum(len(p.vertices) - 2 for p in o.data.polygons))
