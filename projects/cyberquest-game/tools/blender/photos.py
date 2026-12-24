# Photo-realistic «photos» for the ch7 minigame «Суреттегі құпия» (Cycles, GPU). Each scene is built from procedural
# PBR materials (plaster, brick, roof tiles, wood, concrete, paper, glass), real sky light, particle grass, lumpy foliage
# and the game's own people (MPFB / scanned citizens, posed with their retargeted idle clip). The objects that leak
# personal data (house number, street sign, school sign, badge, note, name on the ticket…) and the decoys are
# projected through the camera; their screen boxes go to <out>/spots-<scene>.json (400×260 game space).
# blender -b -P tools/blender/photos.py -- <scene: house|school|ticket|selfie> <out_dir> [samples]
import bpy, math, os, sys, json, random
from mathutils import Vector as V
from bpy_extras.object_utils import world_to_camera_view

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
SCENE, OUT = argv[0], os.path.abspath(argv[1])
SAMPLES = int(argv[2]) if len(argv) > 2 else 160
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
FONT_B, FONT_R, FONT_I = 'C:/Windows/Fonts/arialbd.ttf', 'C:/Windows/Fonts/arial.ttf', 'C:/Windows/Fonts/ariali.ttf'
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene

# ---------------------------------------------------------------- render
def render_setup(w=1200, h=780):
    S.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA'):
        try: prefs.compute_device_type = t; break
        except TypeError: pass
    prefs.get_devices()
    for d in prefs.devices: d.use = True
    S.cycles.device = 'GPU'; S.cycles.samples = SAMPLES; S.cycles.use_denoising = True
    S.cycles.max_bounces = 8
    S.render.resolution_x, S.render.resolution_y = w, h
    S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
    S.render.image_settings.file_format = 'JPEG'; S.render.image_settings.quality = 90

def sky(elev=38, rot=40, strength=0.55, sun=4.0):
    w = bpy.data.worlds.new('sky'); S.world = w; w.use_nodes = True; nt = w.node_tree
    bg = nt.nodes['Background']; sk = nt.nodes.new('ShaderNodeTexSky'); sk.sky_type = 'NISHITA'
    sk.sun_elevation = math.radians(elev); sk.sun_rotation = math.radians(rot); sk.altitude = 600; sk.air_density = 1.0; sk.dust_density = 0.6
    nt.links.new(sk.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = strength
    ld = bpy.data.lights.new('sun', 'SUN'); ld.energy = sun; ld.angle = math.radians(1.2); ld.color = (1, 0.96, 0.9)
    o = bpy.data.objects.new('sun', ld); S.collection.objects.link(o)
    o.rotation_euler = (math.radians(90 - elev), 0, math.radians(rot + 90))

def camera(loc, look, lens=35, fstop=None, focus=None):
    cd = bpy.data.cameras.new('cam'); cd.lens = lens; c = bpy.data.objects.new('cam', cd); S.collection.objects.link(c)
    c.location = V(loc); c.rotation_euler = (V(look) - V(loc)).to_track_quat('-Z', 'Y').to_euler(); S.camera = c
    if fstop: cd.dof.use_dof = True; cd.dof.aperture_fstop = fstop; cd.dof.focus_distance = focus or (V(look) - V(loc)).length
    return c

# ---------------------------------------------------------------- materials
def _p(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; return m, nt, b
def _bump(nt, b, height_socket, strength=0.2, dist=0.02):
    bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = strength; bm.inputs['Distance'].default_value = dist
    nt.links.new(height_socket, bm.inputs['Height']); nt.links.new(bm.outputs['Normal'], b.inputs['Normal'])
def _noise(nt, scale, detail=8, rough=0.6):
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough; return n
def _ramp(nt, fac, c0, c1):
    r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (*c0, 1); r.color_ramp.elements[1].color = (*c1, 1); nt.links.new(fac, r.inputs[0]); return r

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

def plain(name, hexc, rough=0.5, metal=0.0, coat=0.0):
    m, nt, b = _p(name); b.inputs['Base Color'].default_value = (*srgb(hexc), 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if coat: b.inputs['Coat Weight'].default_value = coat
    return m

def plaster(name, a, bcol, scale=18):
    m, nt, b = _p(name); n = _noise(nt, scale); r = _ramp(nt, n.outputs['Fac'], srgb(a), srgb(bcol))
    nt.links.new(r.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 0.85
    fine = _noise(nt, 140, 4); _bump(nt, b, fine.outputs['Fac'], 0.25, 0.01); return m

def brick(name, c1, c2, mortar, scale=4.0, row=0.28, width=0.55, rough=0.8, xz=False):
    m, nt, b = _p(name); t = nt.nodes.new('ShaderNodeTexBrick')
    t.inputs['Color1'].default_value = (*srgb(c1), 1); t.inputs['Color2'].default_value = (*srgb(c2), 1); t.inputs['Mortar'].default_value = (*srgb(mortar), 1)
    t.inputs['Scale'].default_value = scale; t.inputs['Row Height'].default_value = row; t.inputs['Brick Width'].default_value = width; t.inputs['Mortar Size'].default_value = 0.012
    co = nt.nodes.new('ShaderNodeTexCoord')
    if xz:  # walls facing ±Y and roof slopes: courses follow height
        sp = nt.nodes.new('ShaderNodeSeparateXYZ'); cb = nt.nodes.new('ShaderNodeCombineXYZ'); nt.links.new(co.outputs['Object'], sp.inputs[0])
        nt.links.new(sp.outputs['X'], cb.inputs['X']); nt.links.new(sp.outputs['Z'], cb.inputs['Y']); nt.links.new(cb.outputs[0], t.inputs['Vector'])
    else: nt.links.new(co.outputs['Object'], t.inputs['Vector'])
    n = _noise(nt, 30); mix = nt.nodes.new('ShaderNodeMixRGB'); mix.blend_type = 'MULTIPLY'; mix.inputs[0].default_value = 0.25
    nt.links.new(t.outputs['Color'], mix.inputs[1]); nt.links.new(n.outputs['Color'], mix.inputs[2]); nt.links.new(mix.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough; _bump(nt, b, t.outputs['Fac'], 0.6, 0.02); return m

def wood(name, a='#7a4a2a', bcol='#4a2a16', scale=6):
    m, nt, b = _p(name); w = nt.nodes.new('ShaderNodeTexWave'); w.wave_type = 'BANDS'; w.inputs['Scale'].default_value = scale; w.inputs['Distortion'].default_value = 2.5; w.inputs['Detail'].default_value = 4; w.inputs['Detail Scale'].default_value = 2
    co = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(co.outputs['Object'], w.inputs['Vector'])
    r = _ramp(nt, w.outputs['Fac'], srgb(a), srgb(bcol)); nt.links.new(r.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 0.45
    _bump(nt, b, w.outputs['Fac'], 0.15, 0.01); return m

def concrete(name, a='#9a9a96', bcol='#7d7e7c'):
    m, nt, b = _p(name); n = _noise(nt, 12); r = _ramp(nt, n.outputs['Fac'], srgb(a), srgb(bcol)); nt.links.new(r.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.9; f = _noise(nt, 300, 3); _bump(nt, b, f.outputs['Fac'], 0.3, 0.005); return m

def glass_window(name):
    m, nt, b = _p(name); b.inputs['Base Color'].default_value = (1, 1, 1, 1); b.inputs['Roughness'].default_value = 0.0
    b.inputs['Transmission Weight'].default_value = 1.0; b.inputs['IOR'].default_value = 1.5; return m

def foliage(name, a, bcol, trans=0.25):
    m, nt, b = _p(name); vo = nt.nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 45
    r = _ramp(nt, vo.outputs['Distance'], srgb(a), srgb(bcol)); nt.links.new(r.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.65; b.inputs['Subsurface Weight'].default_value = trans; b.inputs['Subsurface Radius'].default_value = (0.2, 0.3, 0.1)
    _bump(nt, b, vo.outputs['Distance'], 0.9, 0.05); return m

def grass_mat():
    m, nt, b = _p('grass'); hi = nt.nodes.new('ShaderNodeHairInfo'); n = _noise(nt, 6)
    mix = nt.nodes.new('ShaderNodeMixRGB'); mix.inputs[0].default_value = 0.5
    r = _ramp(nt, hi.outputs['Intercept'], srgb('#1f3d12'), srgb('#7fae45')); r2 = _ramp(nt, n.outputs['Fac'], srgb('#4f7a2a'), srgb('#9cbf55'))
    nt.links.new(r.outputs[0], mix.inputs[1]); nt.links.new(r2.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.6; return m

# ---------------------------------------------------------------- geometry helpers
def box(name, size, loc, mat, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = bpy.context.active_object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel: md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = 3
    o.data.materials.append(mat); return o

def cyl(name, r, h, loc, mat, rot=(0, 0, 0), verts=32):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=loc, rotation=rot, vertices=verts); o = bpy.context.active_object; o.name = name; o.data.materials.append(mat)
    bpy.ops.object.shade_smooth(); return o

def text(name, body, loc, size, mat, rot=(math.radians(90), 0, 0), font=FONT_B, extrude=0.003, align='CENTER'):
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = body; cu.font = bpy.data.fonts.load(font, check_existing=True); cu.size = size; cu.extrude = extrude
    cu.align_x = align; cu.align_y = 'CENTER'
    o = bpy.data.objects.new(name, cu); S.collection.objects.link(o); o.location = loc; o.rotation_euler = rot; o.data.materials.append(mat); return o

def ground(size=80, mat=None, grass=False, density=60000, length=0.09):
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, 0)); g = bpy.context.active_object; g.name = 'ground'
    if mat: g.data.materials.append(mat)
    if grass:
        g.modifiers.new('ps', 'PARTICLE_SYSTEM'); ps = g.particle_systems[0].settings
        ps.type = 'HAIR'; ps.count = density; ps.hair_length = length; ps.use_advanced_hair = True; ps.child_type = 'INTERPOLATED'; ps.child_percent = 6; ps.rendered_child_count = 12
        ps.root_radius = 0.0035; ps.tip_radius = 0.0004; ps.factor_random = 0.25; ps.brownian_factor = 0.02; ps.roughness_2 = 0.02; ps.child_length = 0.85
        g.data.materials.append(grass_mat()); ps.material = len(g.data.materials)
    return g

def tree(name, x, y, h=4.5, crown=2.2, leaf=None, bark=None, blossoms=False):
    bark = bark or plain('bark', '#4b3a2c', 0.9)
    parts = [cyl(name + '_trunk', 0.14, h * 0.55, (x, y, h * 0.275), bark, verts=16)]
    leaf = leaf or (foliage('leafPink', '#f7a6c4', '#d76d98', 0.35) if blossoms else foliage('leafGreen', '#2e5a1e', '#6c9a35'))
    for k in range(6):
        a = k * 1.05 + random.random(); r = crown * (0.35 + random.random() * 0.25)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=crown * (0.45 + random.random() * 0.2), location=(x + math.cos(a) * r, y + math.sin(a) * r * 0.7, h * 0.72 + random.random() * crown * 0.5))
        o = bpy.context.active_object; o.name = name + '_crown'
        tx = bpy.data.textures.new('cl', 'CLOUDS'); tx.noise_scale = 0.45; d = o.modifiers.new('d', 'DISPLACE'); d.texture = tx; d.strength = crown * 0.35
        o.data.materials.append(leaf); bpy.ops.object.shade_smooth(); parts.append(o)
    # a few branches reaching into the crown
    for k in range(4):
        a = k * 1.57 + 0.4; bpy.ops.mesh.primitive_cylinder_add(radius=0.05, depth=crown * 0.9, location=(x + math.cos(a) * crown * 0.25, y + math.sin(a) * crown * 0.25, h * 0.62), rotation=(math.sin(a) * 0.9, -math.cos(a) * 0.9, 0), vertices=10)
        o = bpy.context.active_object; o.data.materials.append(bark); parts.append(o)
    return parts

def person(path, loc, yaw, frame=20, height=None):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path); new = [o for o in bpy.data.objects if o not in before]
    arm = next((o for o in new if o.type == 'ARMATURE'), None)
    if arm:
        act = next((a for a in bpy.data.actions if a.name.lower().startswith('idle')), None)
        if act: arm.animation_data_create(); arm.animation_data.action = act
    S.frame_set(frame)
    roots = [o for o in new if o.parent is None]
    for r in roots: r.location = V(loc); r.rotation_euler = (0, 0, yaw)
    return new

def ray_front(x, z, y0=-6.0):
    """first surface hit when looking from the front (-Y) towards +Y at (x, z)"""
    dg = bpy.context.evaluated_depsgraph_get(); hit, loc, n, i, o, m = S.ray_cast(dg, V((x, y0, z)), V((0, 1, 0)))
    return loc if hit else None

# ---------------------------------------------------------------- spots (screen boxes in the 400×260 game space)
SPOTS = {}
def spot(sid, objs, pad=4):
    cam = S.camera; dg = bpy.context.evaluated_depsgraph_get(); xs, ys = [], []
    for o in objs:
        ev = o.evaluated_get(dg)
        try: me = ev.to_mesh()
        except RuntimeError: continue
        for v in me.vertices:
            p = world_to_camera_view(S, cam, ev.matrix_world @ v.co)
            if p.z > 0: xs.append(p.x); ys.append(p.y)
        ev.to_mesh_clear()
    if not xs: return
    x0, x1, y0, y1 = max(0, min(xs)) * 400, min(1, max(xs)) * 400, (1 - min(1, max(ys))) * 260, (1 - max(0, min(ys))) * 260
    SPOTS[sid] = [round(x0 - pad), round(y0 - pad), round(x1 - x0 + 2 * pad), round(y1 - y0 + 2 * pad)]

# ================================================================= scenes
CUTTERS = []
def window(x, z, y, w, h, trim, gw, curtain):
    """a real opening: the wall gets a hole (boolean), a 4-bar frame, glass, a sill, curtains and a lit room behind"""
    c = box('cut', (w, 0.6, h), (x, y + 0.2, z), trim); c.display_type = 'WIRE'; c.hide_render = True; CUTTERS.append(c)
    t = 0.08
    for (sx, sz, dx, dz) in [(w + 2 * t, t, 0, h / 2 + t / 2), (w + 2 * t, t, 0, -h / 2 - t / 2), (t, h, -w / 2 - t / 2, 0), (t, h, w / 2 + t / 2, 0)]:
        box('frame', (sx, 0.14, sz), (x + dx, y, z + dz), trim, bevel=0.01)
    box('mull', (0.05, 0.06, h), (x, y + 0.06, z), trim); box('sill', (w + 0.35, 0.25, 0.07), (x, y - 0.08, z - h / 2 - 0.08), trim)
    box('pane', (w, 0.01, h), (x, y + 0.08, z), gw)
    box('room', (w + 1.2, 0.05, h + 1.0), (x, y + 1.6, z), plain('roomWall', '#b9a58a', 0.9))
    box('roomFloor', (w + 1.2, 1.4, 0.05), (x, y + 1.0, z - h / 2 - 0.4), wood('roomFloor', '#7a5a3a', '#5a3f26', 4))
    box('curtL', (w * 0.18, 0.03, h * 0.98), (x - w * 0.41, y + 0.2, z), curtain); box('curtR', (w * 0.18, 0.03, h * 0.98), (x + w * 0.41, y + 0.2, z), curtain)
    box('lampIn', (0.3, 0.3, 0.2), (x + w * 0.1, y + 1.0, z + h * 0.3), plain('shade', '#e8c27a', 0.6))

def cut_holes(target):
    for c in CUTTERS:
        m = target.modifiers.new('hole', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.object = c; m.solver = 'EXACT'
    CUTTERS.clear()

def bush(x, y, r, mat):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=r, location=(x, y, r * 0.7)); o = bpy.context.active_object; o.scale.z = 0.8
    tx = bpy.data.textures.new('bc', 'CLOUDS'); tx.noise_scale = 0.18; d = o.modifiers.new('d', 'DISPLACE'); d.texture = tx; d.strength = r * 0.5
    o.data.materials.append(mat); bpy.ops.object.shade_smooth(); return o

def gable_house(name, cx, cy, w, d, h, wall, roofm, rh=2.4):
    import bmesh
    body = box(name, (w, d, h), (cx, cy, h / 2), wall); globals()['LAST_BODY'] = body
    me = bpy.data.meshes.new(name + 'Roof'); bm = bmesh.new(); hw, hd = w / 2 + 0.45, d / 2 + 0.5
    vs = [bm.verts.new(p) for p in [(cx - hw, cy - hd, h), (cx + hw, cy - hd, h), (cx + hw, cy, h + rh), (cx - hw, cy, h + rh), (cx - hw, cy + hd, h), (cx + hw, cy + hd, h)]]
    for f in [(0, 1, 2, 3), (3, 2, 5, 4), (0, 3, 4), (1, 5, 2)]: bm.faces.new([vs[i] for i in f])
    bm.to_mesh(me); bm.free(); roof = bpy.data.objects.new(name + 'Roof', me); S.collection.objects.link(roof); me.materials.append(roofm)
    sl = roof.modifiers.new('s', 'SOLIDIFY'); sl.thickness = 0.12
    me2 = bpy.data.meshes.new(name + 'Gable'); bm = bmesh.new()
    for sx in (-1, 1):
        a = bm.verts.new((cx + sx * w / 2, cy - d / 2, h)); b = bm.verts.new((cx + sx * w / 2, cy + d / 2, h)); c = bm.verts.new((cx + sx * w / 2, cy, h + rh - 0.1)); bm.faces.new([a, b, c])
    bm.to_mesh(me2); bm.free(); gab = bpy.data.objects.new(name + 'Gable', me2); S.collection.objects.link(gab); me2.materials.append(wall)
    return roof

def house():
    sky(elev=34, rot=-35, strength=0.5, sun=3.0)
    ground(36, plaster('lawn', '#4f7a2a', '#3b5f20', 4), grass=True, density=90000, length=0.1)
    box('road', (80, 7, 0.03), (0, -11, 0.015), concrete('asphalt', '#3d3f42', '#2e3033'))
    for k in range(9): box('lane', (2.2, 0.15, 0.032), (-18 + k * 4.6, -11, 0.017), plain('laneW', '#e8e6df', 0.6))
    box('kerb', (80, 0.25, 0.16), (0, -7.4, 0.08), concrete('kerb', '#b9b6ae', '#9c9990'))
    box('sidewalk', (80, 2.2, 0.08), (0, -6.2, 0.04), concrete('pave'))
    box('path', (1.4, 4.2, 0.06), (0.3, -3.2, 0.03), concrete('path', '#b3aea4', '#8f8a80'))
    wall = plaster('plasterWall', '#efe2c6', '#d9c7a4'); trim = plain('trim', '#f4f1ea', 0.5)
    roofm = brick('roofTiles', '#8e3b26', '#a24a30', '#3d1f17', scale=3.0, row=0.16, width=0.36, rough=0.6, xz=True)
    gable_house('house', 0, 2.5, 9.0, 7.0, 5.6, wall, roofm, rh=2.6)
    box('plinth', (9.1, 7.1, 0.55), (0, 2.5, 0.27), brick('plinthStone', '#6f6a63', '#5d5852', '#3b3936', scale=6, row=0.3, width=0.6, xz=True))
    gw = glass_window('glass'); curtain = plaster('curtain', '#e9dcc8', '#d8c6ad', 30)
    body = LAST_BODY
    for (x, z) in [(-2.9, 1.75), (2.9, 1.75), (-2.9, 4.2), (2.9, 4.2), (0, 4.2)]: window(x, z, -1.06, 1.15, 1.25, trim, gw, curtain)
    cut_holes(body)
    box('door', (1.15, 0.1, 2.25), (0, -1.03, 1.12), wood('doorWood', '#7a4628', '#5a3018', scale=3), bevel=0.01)
    for k in range(3): box('doorPanel', (0.8, 0.02, 0.5), (0, -1.09, 0.5 + k * 0.62), wood('doorPanelW', '#6e3f22', '#4f2b15', scale=3), bevel=0.01)
    cyl('knob', 0.04, 0.08, (0.4, -1.12, 1.05), plain('brass', '#c79a4a', 0.25, 1.0), rot=(math.radians(90), 0, 0))
    box('lamp', (0.14, 0.14, 0.28), (-0.85, -1.12, 2.4), plain('lampBlack', '#1b1c1e', 0.4, 0.8))
    box('step', (1.8, 0.7, 0.18), (0, -1.35, 0.09), concrete('step', '#c9c4ba', '#a9a49a'))
    plate = box('numPlate', (0.5, 0.04, 0.34), (1.05, -1.07, 2.25), plain('enamel', '#1d4f9c', 0.25, coat=0.8), bevel=0.02)
    text('num', '27', (1.05, -1.1, 2.25), 0.26, plain('white', '#f6f6f2', 0.3))
    cyl('signPole', 0.035, 2.6, (5.6, -5.0, 1.3), plain('pole', '#5d636b', 0.4, 0.8))
    sign = box('streetSign', (1.25, 0.04, 0.32), (5.6, -5.03, 2.35), plain('signWhite', '#f1f1ec', 0.4), bevel=0.01)
    text('streetText', 'Шие көшесі', (5.6, -5.07, 2.35), 0.16, plain('ink', '#1b1f2a', 0.5))
    bench = [box('benchSeat', (1.6, 0.42, 0.06), (-3.6, -4.9, 0.46), wood('benchWood', '#8a5a34', '#6c4426', scale=4)), box('benchBack', (1.6, 0.06, 0.38), (-3.6, -4.72, 0.78), wood('benchWood2', '#8a5a34', '#6c4426', scale=4))]
    for sx in (-4.3, -2.9): bench.append(box('benchLeg', (0.06, 0.4, 0.46), (sx, -4.9, 0.23), plain('iron', '#2a2c30', 0.5, 0.9)))
    tr = tree('tree', -6.8, -1.5, h=5.5, crown=2.3)
    for k in range(14): box('fence', (0.06, 0.06, 0.9), (-4.5 + k * 0.7, -2.4, 0.45), trim)
    box('fenceRail', (9.2, 0.05, 0.06), (0, -2.4, 0.75), trim)
    leafb = foliage('bushLeaf', '#2f5a1f', '#5d8a33', 0.2)
    for k in range(7): bush(-3.9 + k * 1.3 + (0.6 if k > 2 else 0), -1.6, 0.42 + random.random() * 0.12, leafb)
    # neighbourhood behind: two more houses, a row of trees
    gable_house('nbL', -15, 6, 8, 7, 5.0, plaster('wallB', '#cfd8dc', '#b5c0c5'), brick('roofB', '#4a4f57', '#565c65', '#2a2c30', scale=3.0, row=0.16, width=0.36, rough=0.6, xz=True), rh=2.2)
    gable_house('nbR', 15, 7, 8, 7, 5.4, plaster('wallC', '#e7c9a9', '#d3b18e'), brick('roofC', '#6b3a22', '#7a4428', '#3a1f12', scale=3.0, row=0.16, width=0.36, rough=0.6, xz=True), rh=2.3)
    for k in range(6): tree('bg', -12 + k * 5 + random.random(), 13 + random.random() * 2, h=6 + random.random(), crown=2.4)
    camera((1.6, -15.5, 1.75), (0.3, 0, 2.6), lens=32)
    for sid, objs in [('num', [plate]), ('street', [sign]), ('bench', bench), ('tree', tr)]: spot(sid, objs)

def school():
    sky(elev=40, rot=20, strength=0.6, sun=4.2)
    ground(70, concrete('yard', '#a5a39d', '#8c8a84'))
    br = brick('schoolBrick', '#b3684a', '#9a553c', '#d8d0c4', scale=3.5, xz=True)
    trim = plain('trimW', '#eeeeea', 0.5); gw = glass_window('glassS')
    sb = box('school', (24, 9, 12), (0, 7, 6), br)
    curtain = plaster('blinds', '#dfe6ea', '#c9d2d8', 40)
    for fl in range(3):
        for k in range(8):
            x = -10.5 + k * 3; z = 2.2 + fl * 3.6
            if abs(x) < 2.5 and fl == 0: continue
            window(x, z, 2.44, 1.7, 1.9, trim, gw, curtain)
    cut_holes(sb)
    box('entrance', (3.2, 0.2, 2.8), (0, 2.42, 1.4), glass_window('doorGlass'))
    box('canopy', (4.4, 1.6, 0.16), (0, 1.7, 3.05), plain('canopy', '#2c3e57', 0.4, 0.6))
    signb = box('schoolSign', (5.6, 0.12, 0.95), (0, 2.38, 3.75), plain('signBlue', '#1f4f97', 0.3, coat=0.6), bevel=0.02)
    text('schoolSignText', '№ 54 мектеп', (0, 2.3, 3.75), 0.55, plain('signW', '#ffffff', 0.3))
    # the student in uniform, with a school badge on the chest (personal data!)
    st = person(os.path.join(ROOT, 'public/models-rig/citizen-student.glb'), (1.2, -3.4, 0), math.radians(8))
    meshes = [o for o in st if o.type == 'MESH']
    dg = bpy.context.evaluated_depsgraph_get(); zs = [((o.evaluated_get(dg).matrix_world @ V(c)).z) for o in meshes for c in o.bound_box]
    H = max(zs) - min(zs); zc = min(zs) + H * 0.70
    hit = ray_front(1.32, zc) or V((1.32, -3.55, zc))
    badge = cyl('badge', 0.045, 0.012, (hit.x, hit.y - 0.01, hit.z), plain('badgeGold', '#e3b341', 0.3, 1.0), rot=(math.radians(90), 0, 0))
    text('badgeText', '54', (hit.x, hit.y - 0.018, hit.z), 0.045, plain('badgeInk', '#16285a', 0.4), extrude=0.001)
    # a note pinned to the yard board (time + place: personal data!)
    box('boardPost', (0.08, 0.08, 1.6), (-2.4, -2.9, 0.8), plain('post', '#4a4f57', 0.4, 0.8))
    board = box('board', (1.6, 0.06, 1.0), (-2.4, -2.95, 1.75), plain('cork', '#a77b4f', 0.9), bevel=0.01)
    note = box('note', (1.25, 0.012, 0.42), (-2.4, -2.99, 1.8), plain('paper', '#f6f2e6', 0.9))
    text('noteText', 'Сабақтан соң 15:00-де\nаулада күтемін! — Арман', (-2.4, -3.012, 1.8), 0.085, plain('pen', '#203a8f', 0.5), font=FONT_I, extrude=0.002)
    # decoy: a football
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.11, location=(2.8, -4.6, 0.11)); ball = bpy.context.active_object
    bm = _p('ballMat'); vo = bm[1].nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 7
    r = _ramp(bm[1], vo.outputs['Distance'], (0.02, 0.02, 0.02), (0.9, 0.9, 0.9)); r.color_ramp.elements[0].position = 0.3; r.color_ramp.elements[1].position = 0.33
    bm[1].links.new(r.outputs[0], bm[2].inputs['Base Color']); ball.data.materials.append(bm[0]); bpy.ops.object.shade_smooth()
    tree('treeS', -9, -2, h=6, crown=2.4); tree('treeS2', 9.5, -1.5, h=5.5, crown=2.2)
    camera((0.4, -9.5, 1.55), (0.2, 0, 2.3), lens=30)
    for sid, objs in [('sign', [signb]), ('badge', [badge]), ('time', [note]), ('ball', [ball])]: spot(sid, objs, pad=6 if sid == 'badge' else 4)

def ticket():
    sky(elev=50, rot=10, strength=0.2, sun=0.5)
    ld = bpy.data.lights.new('key', 'AREA'); ld.energy = 35; ld.size = 1.2; o = bpy.data.objects.new('key', ld); S.collection.objects.link(o); o.location = (0.6, -0.5, 1.3); o.rotation_euler = (math.radians(35), 0, math.radians(40))
    box('table', (2.0, 1.4, 0.04), (0, 0, -0.02), wood('tableWood', '#5e3a20', '#2f1b0e', scale=3))
    paper = plain('ticketPaper', '#f4eedf', 0.85); ink = plain('ticketInk', '#1c1f26', 0.6); red = plain('ticketRed', '#d6404d', 0.6)
    t = box('ticket', (0.21, 0.085, 0.0012), (0, 0, 0.0006), paper)
    box('stub', (0.05, 0.085, 0.0013), (-0.13, 0, 0.00065), red)
    flat = (0, 0, 0)
    text('tStub', 'КОНЦЕРТ', (-0.13, 0, 0.0016), 0.011, plain('stubInk', '#ffffff', 0.5), rot=(0, 0, math.radians(90)), extrude=0.0002)
    text('tTitle', '«Алатау жұлдыздары»', (-0.095, 0.028, 0.0016), 0.0115, ink, rot=flat, extrude=0.0002, align='LEFT')
    text('tDate', 'Сенбі · 19:00 · Орталық сарай', (-0.095, 0.015, 0.0016), 0.0075, ink, rot=flat, font=FONT_R, extrude=0.0001, align='LEFT')
    name = text('tName', 'Аты: Мира Серікқызы', (-0.095, 0.0, 0.0016), 0.0085, plain('nameRed', '#a32a33', 0.5), rot=flat, extrude=0.0002, align='LEFT')
    seat = text('tSeat', 'Қатар 7 · Орын 12', (-0.095, -0.012, 0.0016), 0.0078, ink, rot=flat, font=FONT_R, extrude=0.0001, align='LEFT')
    bars = []
    for k in range(48):
        w = 0.0006 if k % 3 else 0.0013; bars.append(box('bar', (w, 0.016, 0.0003), (-0.094 + k * 0.0026, -0.03, 0.0014), ink))
    # decoy: a coffee mug, and a phone and keys for life
    mug = cyl('mug', 0.045, 0.1, (0.2, 0.12, 0.05), plain('ceramic', '#e9ecef', 0.15, coat=1.0), verts=48)
    cyl('coffee', 0.042, 0.002, (0.2, 0.12, 0.093), plain('coffee', '#3b2414', 0.05), verts=48)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.03, minor_radius=0.008, location=(0.252, 0.12, 0.05), rotation=(math.radians(90), 0, 0)); h = bpy.context.active_object; h.data.materials.append(mug.data.materials[0])
    box('phone', (0.075, 0.155, 0.008), (-0.22, 0.14, 0.004), plain('phoneBlack', '#111316', 0.15, 0.3), rot=(0, 0, math.radians(18)), bevel=0.008)
    camera((0.07, -0.3, 0.34), (0.05, 0.03, 0.0), lens=40, fstop=5.6, focus=0.46)
    for sid, objs in [('name', [name]), ('seat', [seat]), ('code', bars), ('mug', [mug, h])]: spot(sid, objs, pad=3)

def selfie():
    sky(elev=24, rot=-60, strength=0.7, sun=3.5)
    ground(80, plaster('lawnP', '#5a8a30', '#3f6a22', 3), grass=True, density=80000, length=0.1)
    box('parkPath', (2.4, 40, 0.05), (1.5, 8, 0.025), concrete('gravel', '#b9ab95', '#9d907b'))
    trees = []
    for (x, y) in [(-3.5, 6), (3.8, 9), (-1.2, 13), (5.5, 15), (-5.5, 12), (1.5, 19), (-3, 22)]: trees += tree('cherry', x, y, h=4.2, crown=1.9, blossoms=True)
    for k in range(3): box('parkBench', (1.6, 0.45, 0.06), (3.4, 4.5 + k * 6, 0.46), wood('pbw', '#8a5a34', '#5c3a20'))
    girl = person(os.path.join(ROOT, 'public/models-rig/rp-sophia.glb'), (0, 0, 0), 0.0)
    meshes = [o for o in girl if o.type == 'MESH']
    dg = bpy.context.evaluated_depsgraph_get(); pts = [(o.evaluated_get(dg).matrix_world @ V(c)) for o in meshes for c in o.bound_box]
    H = max(p.z for p in pts); head = V((0, 0, H - 0.13))
    camera((0.18, -0.85, H - 0.02), (0.02, 0, H - 0.2), lens=26, fstop=2.0, focus=0.75)
    # the face as a decoy box (the photo itself is fine — the overlays are the problem)
    face = [o for o in meshes]; spot('face', face, pad=0)
    if 'face' in SPOTS:  # keep only the head part of the person's box
        x, y, w, h = SPOTS['face']; SPOTS['face'] = [x + int(w * 0.18), y, int(w * 0.64), min(h, 110)]
    spot('trees', trees[:8], pad=0)
    SPOTS['geo'] = [10, 12, 196, 28]; SPOTS['alone'] = [286, 12, 104, 28]

{'house': house, 'school': school, 'ticket': ticket, 'selfie': selfie}[SCENE]()
render_setup()
os.makedirs(OUT, exist_ok=True)
S.render.filepath = os.path.join(OUT, f'ch7-{SCENE}.jpg'); bpy.ops.render.render(write_still=True)
json.dump(SPOTS, open(os.path.join(OUT, f'spots-{SCENE}.json'), 'w'))
print('PHOTO', SCENE, SPOTS)
