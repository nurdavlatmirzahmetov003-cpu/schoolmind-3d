# NEXO in the four roles and the eight avatar portraits, on a transparent ground (Cycles).
#   blender -b --factory-startup -P tools/blender/obb/roles.py -- out_dir [role:student role:teacher role:parent role:admin avatar:nova ...]
import bpy, math, os, sys
import numpy as np
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import nexo as N
from nexo import M, ball, capsule, hexc, joint, lathe, material, oval, poly, torus

# body, trim, deep trim, shield, light, eyes
COATS = {
    'nova': ('EDEAF6', '4517B0', '2A0D78', '1F4BFF', '19D8FF', '8FF6FF'), 'sky': ('EAF4FF', '0B6FD8', '07408F', '19B8FF', '7CF0FF', 'B4FBFF'),
    'mint': ('EAFBF3', '0A9B74', '055A48', '12D6A0', '8CFFD8', 'B8FFE6'), 'sun': ('FFF6E2', 'EE9410', 'A35A00', 'FFB21F', 'FFE27A', 'FFF0A8'),
    'rose': ('FFF0F6', 'D62D82', '8A1352', 'FF5CA8', 'FFB0D6', 'FFD3EA'), 'coral': ('FFF1EA', 'E8502E', '9A2A12', 'FF7A4F', 'FFC09A', 'FFDCC4'),
    'night': ('2A3568', '101A48', '080E2C', '3A6BFF', '48E0FF', '9DF4FF'), 'pearl': ('FFFFFF', '8C9AC6', '55628F', 'B9C8F5', 'FFFFFF', 'E8F2FF'),
}


def paint(coat):
    body, trim, deep, shield, light, eyes = COATS[coat]; M.clear(); N.materials()
    for name, color, glow in (('white', body, 0), ('purple', trim, 0), ('deep', deep, 0), ('blue', shield, .5), ('core', shield, 1.), ('cyan', light, 1.6), ('eye', eyes, 3.6)):
        b = M[name].node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*hexc(color), 1)
        if glow: b.inputs['Emission Color'].default_value = (*hexc(light if name in ('cyan', 'eye') else shield), 1); b.inputs['Emission Strength'].default_value = glow
    material('gold', 'F7B23C', .22, .85, .6); material('cloth', '1B2C7A', .6); material('strap', 'F08A2C', .55); material('bag', 'FF9E3D', .5, 0, .3); material('paper', 'FFFDF5', .7); material('cover', '2D7BFF', .35, 0, .8)
    material('heart', 'FF4D7E', .18, 0, 1., 'FF2D66', .12); material('wood', 'C98B4B', .5); material('glass', '7FB8FF', .05, 0, 1., '2F7BFF', .5)


def box(name, size, mat, parent, at=(0, 0, 0), rot=(0, 0, 0), round_=.01, seg=5):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.active_object; o.name = name; o.scale = size; bpy.ops.object.transform_apply(scale=True); o.parent = parent; o.location = at; o.rotation_euler = rot; o.data.materials.append(M[mat])
    m = o.modifiers.new('b', 'BEVEL'); m.width = min(round_, min(size) * .49); m.segments = seg; m.limit_method = 'NONE'
    for p in o.data.polygons: p.use_smooth = True
    return o


def prism(name, outline, depth, mat, parent, at=(0, 0, 0), rot=(0, 0, 0), round_=.012):
    """A flat shape with soft edges standing in the XZ plane."""
    n = len(outline); v = [(x, y, z) for y in (-depth / 2, depth / 2) for x, z in outline]; f = [list(range(n)), list(range(2 * n - 1, n - 1, -1))] + [[i, i + n, (i + 1) % n + n, (i + 1) % n] for i in range(n)]
    o = N.mesh(name, v, f, mat, parent, False); o.location = at; o.rotation_euler = rot; m = o.modifiers.new('b', 'BEVEL'); m.width = round_; m.segments = 5; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(50)
    bpy.context.view_layer.objects.active = o
    for p in o.data.polygons: p.use_smooth = True
    o.modifiers.new('n', 'WEIGHTED_NORMAL').keep_sharp = False; return o


def heart(size, n=72):
    t = np.linspace(0, 2 * math.pi, n, endpoint=False); x = 16 * np.sin(t) ** 3; z = 13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t); return [(a * size / 16, b * size / 16) for a, b in zip(x, z)][::-1]


def book(parent, at, rot, scale=1.):
    g = joint('book', parent, at, rot); s = scale; box('pages', (.150 * s, .030 * s, .196 * s), 'paper', g, (.004 * s, 0, 0), round_=.004)
    for y in (-.019, .019): box('cover', (.166 * s, .008 * s, .212 * s), 'cover', g, (0, y * s, 0), round_=.006)
    box('spine', (.012 * s, .046 * s, .212 * s), 'cover', g, (-.080 * s, 0, 0), round_=.006); sh = [(0, .045), (.032, .032), (.028, -.018), (0, -.045), (-.028, -.018), (-.032, .032)]
    prism('mark', [(x * s, z * s) for x, z in sh][::-1], .006, 'gold', g, (0, -.026 * s, .010 * s), round_=.002); return g


def student(J):
    chest = J['chest']; bag = joint('bag', chest, (0, .185, .125)); box('sack', (.370, .170, .400), 'bag', bag, round_=.065, seg=8); box('pocket', (.270, .050, .170), 'strap', bag, (0, .090, -.090), round_=.022)
    box('flap', (.350, .186, .105), 'strap', bag, (0, .004, .165), round_=.040, seg=8); torus('handle', .036, .010, 'strap', bag, (0, .0, .222), (math.pi / 2, 0, 0), sx=1.2)
    for s in (-1, 1):  # straps run over the shoulders and back under the arms
        line = [(s * .080, .120, .250), (s * .084, .050, .272), (s * .086, -.030, .262), (s * .090, -.088, .222), (s * .096, -.110, .150), (s * .098, -.098, .070), (s * .104, -.052, .006), (s * .100, .040, -.030), (s * .090, .110, -.030)]
        c = bpy.data.curves.new('strap', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = .0135; c.bevel_resolution = 5; c.resolution_u = 14; sp = c.splines.new('BEZIER'); sp.bezier_points.add(len(line) - 1)
        for p, q in zip(sp.bezier_points, line): p.co = q; p.handle_left_type = p.handle_right_type = 'AUTO'
        o = bpy.data.objects.new('strap', c); bpy.context.scene.collection.objects.link(o); o.parent = chest; c.materials.append(M['strap'])
    book(J['root'], (.315, -.170, .600), (.10, .10, -.10), 1.05); J['root'].rotation_euler = (0, 0, -.52)


def teacher(J):
    cap = joint('cap', J['head'], (0, .004, .384), (.16, .07, .12)); lathe('band', [(.122, -.050), (.128, -.028), (.124, .004), (0, .010)], 'cloth', cap, n=64)
    box('board', (.330, .330, .016), 'cloth', cap, (0, 0, .020), (0, 0, math.pi / 4), .006); ball('button', (.014, .014, .010), 'gold', cap, (0, 0, .032))
    line = [(0, 0, .032), (.110, -.085, .034), (.165, -.130, .010), (.172, -.136, -.070)]; c = bpy.data.curves.new('cord', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = .0046; c.bevel_resolution = 4; sp = c.splines.new('BEZIER'); sp.bezier_points.add(3)
    for p, q in zip(sp.bezier_points, line): p.co = q; p.handle_left_type = p.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('cord', c); bpy.context.scene.collection.objects.link(o); o.parent = cap; c.materials.append(M['gold']); lathe('tassel', [(.0, .006), (.011, .0), (.013, -.020), (.019, -.072), (0, -.074)], 'gold', cap, (.172, -.136, -.070), n=28)
    w = joint('board_stand', J['root'], (.555, .16, .665), (0, 0, -.30)); box('frame', (.560, .030, .400), 'wood', w, round_=.014); box('slate', (.505, .036, .345), 'cloth', w, round_=.008)
    prism('shield', [(0, .105), (.085, .075), (.078, -.030), (0, -.110), (-.078, -.030), (-.085, .075)][::-1], .014, 'cyan', w, (.075, -.024, .01), round_=.006)
    tick = [(-.042, .002), (-.028, .016), (-.010, -.004), (.034, .044), (.047, .031), (-.010, -.030)]; prism('tick', tick[::-1], .012, 'paper', w, (.075, -.036, .01), round_=.003)


def parent(J, kid):
    kid['root'].scale = (.60,) * 3; kid['root'].location = (.40, -.10, 0); kid['root'].rotation_euler = (0, 0, -.28); J['root'].location = (-.14, 0, 0); J['root'].rotation_euler = (0, 0, .26)
    g = joint('heart', None, (.36, -.04, 1.00), (0, .16, .10)); prism('heart', heart(.118), .096, 'heart', g, round_=.044); g2 = joint('heart2', None, (.575, -.02, .905), (0, -.22, -.1)); prism('heart', heart(.054), .046, 'heart', g2, round_=.020)


def admin(J):
    g = joint('seal', J['root'], (.385, -.10, .735), (0, 0, -.22)); S = [(0, .205), (.085, .160), (.172, .142), (.165, -.015), (.118, -.125), (0, -.215), (-.118, -.125), (-.165, -.015), (-.172, .142), (-.085, .160)]
    S = [tuple(q) for q in poly(S, 96, 2)]; face = S if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(S, S[1:] + S[:1])) < 0 else S[::-1]
    prism('rim', [(x * 1.10, z * 1.10) for x, z in face], .046, 'gold', g, round_=.014); prism('plate', [(x * .93, z * .93) for x, z in face], .066, 'glass', g, round_=.010)
    teeth = []; k = 10
    for i in range(k):
        for da, r in ((-.5, .066), (-.30, .066), (-.22, .086), (.22, .086), (.30, .066)): a = 2 * math.pi * (i + da) / k; teeth.append((math.cos(-a) * r, math.sin(-a) * r))
    prism('gear', teeth, .026, 'gold', g, (0, -.040, .008), round_=.004); ball('hub', (.036, .020, .036), 'core', g, (0, -.052, .008)); torus('hub_ring', .040, .007, 'paper', g, (0, -.054, .008), (math.pi / 2, 0, 0))


def light(look, warm=1.):
    for o in [o for o in bpy.data.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)
    def area(at, size, power, color):
        l = bpy.data.lights.new('a', 'AREA'); l.energy = power; l.size = size; l.color = color; o = bpy.data.objects.new('a', l); bpy.context.scene.collection.objects.link(o); o.location = at; o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    area((-2.2, -3.2, 3.4), 2.2, 92 * warm, (1, .96, .9)); area((3.2, -1.6, 2.2), 1.6, 48, (.6, .85, 1)); area((0, 3.2, 2.8), 2.4, 130, (.85, .75, 1)); area((0, -3.2, .4), 3, 12, (1, 1, 1))


def shoot(out, size, aim, span, samples):
    s = bpy.context.scene; N.studio(*size, samples); light(aim); s.render.film_transparent = True; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); s.collection.objects.link(co); s.camera = co; cam.lens = 75; cam.sensor_fit = 'VERTICAL'; cam.sensor_height = 36; dist = span / 36 * 75
    co.location = (aim[0], aim[1] - dist, aim[2] + dist * .085); co.rotation_euler = (Vector(aim) - co.location).to_track_quat('-Z', 'Y').to_euler(); s.render.filepath = out; bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:]; out = argv[0]; jobs = argv[1:] or [f'role:{r}' for r in ('student', 'teacher', 'parent', 'admin')] + [f'avatar:{c}' for c in COATS]
    for job in jobs:
        kind, name = job.split(':'); bpy.ops.wm.read_factory_settings(use_empty=True)
        if kind == 'avatar':
            paint(name); J = N.build({'nova': 'happy', 'sky': 'joy', 'mint': 'happy', 'sun': 'proud', 'rose': 'joy', 'coral': 'wow', 'night': 'calm', 'pearl': 'happy'}[name]); N.pose(J, 'stand'); J['head'].rotation_euler = (.02, .05, .20); bpy.context.view_layer.update()
            shoot(os.path.join(out, f'avatar-{name}.png'), (512, 512), (0, 0, .93), .78, 200); continue
        if name == 'parent':
            paint('rose'); J = N.build('happy'); N.pose(J, 'present'); hold = dict(M); paint('sky'); K = N.build('joy', 'kid'); N.pose(K, 'cheer'); parent(J, K); M.update({k: hold[k] for k in ()}); bpy.context.view_layer.update(); shoot(os.path.join(out, 'role-parent.png'), (900, 900), (.11, 0, .58), 1.36, 260); continue
        paint({'student': 'nova', 'teacher': 'sky', 'admin': 'night'}[name]); J = N.build({'student': 'joy', 'teacher': 'happy', 'admin': 'proud'}[name]); N.pose(J, {'student': 'wave', 'teacher': 'point', 'admin': 'present'}[name]); globals()[name](J); bpy.context.view_layer.update()
        aim, span = {'student': ((.03, 0, .60), 1.36), 'teacher': ((.26, 0, .60), 1.46), 'admin': ((.13, 0, .59), 1.36)}[name]; shoot(os.path.join(out, f'role-{name}.png'), (900, 900), aim, span, 260)
