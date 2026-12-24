# The round laboratory behind the login page (Blender 5.1, Cycles): night violet and neon, the colours of the site inside.
#   blender -b --factory-startup -P tools/blender/obb/login_lab.py -- still out.png [degrees]   look test, 1600x900
#   blender -b --factory-startup -P tools/blender/obb/login_lab.py -- pano out.png [width]       360 x 180 panorama
# Metres, Z up. The viewer stands in the middle, eyes at 1.55 m; the hall is 9 m in radius.
import bpy, math, sys, os, random
from mathutils import Vector, Matrix

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..')); TAU = math.tau; R = 9.; M = {}; random.seed(7)


def hexc(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)


def mat(name, color, rough=.35, metal=0., coat=0., emit=None, power=0., glass=0., alpha=1.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; i = b.inputs
    i['Base Color'].default_value = (*hexc(color), 1); i['Roughness'].default_value = rough; i['Metallic'].default_value = metal; i['Coat Weight'].default_value = coat; i['Coat Roughness'].default_value = .05; i['Transmission Weight'].default_value = glass; i['Alpha'].default_value = alpha
    if emit: i['Emission Color'].default_value = (*hexc(emit), 1); i['Emission Strength'].default_value = power
    M[name] = m; return m


def streaks(m):
    """Falling water: long bright threads, see-through between them."""
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; c = nt.nodes.new('ShaderNodeTexCoord'); s = nt.nodes.new('ShaderNodeMapping'); s.inputs['Scale'].default_value = (7, 1, .5); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.6; n.inputs['Detail'].default_value = 6; r = nt.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value = .38; r.inputs[2].default_value = .62; r.inputs[3].default_value = .12; r.inputs[4].default_value = .95
    nt.links.new(c.outputs['Object'], s.inputs[0]); nt.links.new(s.outputs[0], n.inputs[0]); nt.links.new(n.outputs['Fac'], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs['Alpha'])


def materials():
    mat('wall', '33227A', .38, .1, .4); mat('panel', '4B2A9C', .26, .15, .7); mat('blue', '4A22C4', .2, .2, .9); mat('azure', '5A1FB8', .16, .2, .9, '7A2BFF', .35); mat('navy', '120A33', .25, .3, .8); mat('lilac', '9B35DC', .22, .15, .8)
    mat('gold', 'E79BFF', .20, .85, 0, 'C63BFF', .55); mat('steel', '8C7CD0', .25, 1.); mat('glass', 'DDF4FF', .03, 0, 0, None, 0, 1.); mat('crystal', '7BE6FF', .04, 0, 0, '25CFFF', 1.5, .85); mat('violet_crystal', 'FF8BF0', .04, 0, 0, 'F23BFF', 1.5, .85)
    mat('cyan', '6FE9FF', .3, 0, 0, '22CBFF', 8.); mat('warm', 'FF9BEF', .3, 0, 0, 'FF3FE0', 8.); mat('soft', 'F3D9FF', .4, 0, 0, 'D88CFF', 5.); mat('holo', '7BE8FF', .3, 0, 0, '2BC6FF', 1.8, 0, .30); mat('holo_line', '7BE8FF', .3, 0, 0, '3FD6FF', 6.)
    mat('leaf', 'A63BB8', .45, 0, .2, 'E04FE0', .10); mat('leaf2', 'FF8FE0', .45, 0, .2, 'FF6AE0', .30); mat('pot', '6B52C8', .24, .25, .9); mat('shell', '2B1C6E', .25, .3, .9); mat('soil', '1D1030', .9); mat('screen', '0B0626', .12, 0, 1., '3B12A0', .5); mat('ui', 'DFF6FF', .4, 0, 0, '7FE3FF', 3.); mat('ui_gold', 'FFD6FA', .4, 0, 0, 'FF6BE6', 3.2); mat('ui_green', 'B8FFE9', .4, 0, 0, '3BE5C8', 3.)
    mat('blossom', 'FF9AD8', .55, 0, 0, 'FF62CC', .55); mat('rock', '4A3592', .8); mat('water', '0B0630', .05, .2, 1.); mat('fall', 'BFF2FF', .3, 0, 0, '3FC8FF', 3.2, 0, .75); mat('tower', '3A2694', .5, .1, .3); streaks(M['fall']); mat('planet', '7A4BFF', .7, 0, 0, '6A3BFF', .9); mat('halo', 'FF9BF0', .4, 0, 0, 'E66BFF', 1.6, 0, .55)
    # marble floor: soft veins in a polished stone
    m = mat('marble', '150C38', .07, .1, .9); nt = m.node_tree; b = nt.nodes['Principled BSDF']; n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = .55; n.inputs['Detail'].default_value = 9; n.inputs['Distortion'].default_value = 2.2; c = nt.nodes.new('ShaderNodeValToRGB')
    c.color_ramp.elements[0].position = .46; c.color_ramp.elements[0].color = (*hexc('120A30'), 1); c.color_ramp.elements[1].position = .56; c.color_ramp.elements[1].color = (*hexc('1B1046'), 1); e = c.color_ramp.elements.new(.505); e.color = (*hexc('6A2FD0'), 1); t = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(t.outputs['Object'], n.inputs['Vector']); nt.links.new(n.outputs['Fac'], c.inputs['Fac']); nt.links.new(c.outputs['Color'], b.inputs['Base Color'])


# ------------------------------------------------------------------ building blocks
def obj(name, verts, faces, m, smooth=False, bevel=0., at=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.validate(); me.materials.append(M[m]); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if bevel: d = o.modifiers.new('b', 'BEVEL'); d.width = bevel; d.segments = 3; d.limit_method = 'ANGLE'; me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); w = o.modifiers.new('w', 'WEIGHTED_NORMAL')
    if at is not None: o.matrix_world = at
    return o


def place(angle, r=0., z=0., turn=0.): return Matrix.Rotation(angle, 4, 'Z') @ Matrix.Translation((0, r, z)) @ Matrix.Rotation(turn, 4, 'Z')  # local -Y looks at the centre


def box(size, at, m, bevel=.01, frame=Matrix()):
    x, y, z = (s / 2 for s in size); v = [(i * x, j * y, k * z) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]; f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return obj('box', v, f, m, False, min(bevel, min(size) * .45), frame @ Matrix.Translation(at))


def lathe(profile, m, frame=Matrix(), n=64, a0=0., a1=TAU, smooth=True, bevel=0.):
    full = abs(a1 - a0 - TAU) < 1e-6; k = n if full else n + 1; v = [(r * math.cos(a0 + (a1 - a0) * j / n), r * math.sin(a0 + (a1 - a0) * j / n), z) for r, z in profile for j in range(k)]
    f = [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(len(profile) - 1) for j in range(n)]
    if not full and len(profile) > 3: q = len(profile) - (profile[0] == profile[-1]); f += [tuple(i * k for i in range(q)), tuple(i * k + n for i in reversed(range(q)))]
    o = obj('lathe', v, f, m, smooth, bevel, frame)
    if smooth and not bevel: d = o.modifiers.new('e', 'EDGE_SPLIT'); d.split_angle = .6
    return o


def ring(radius, width, height, z, m, frame=Matrix(), n=160): return lathe([(radius - width / 2, z), (radius - width / 2, z + height), (radius + width / 2, z + height), (radius + width / 2, z), (radius - width / 2, z)], m, frame, n)
def tube(points, r, m, frame=Matrix(), closed=False):
    c = bpy.data.curves.new('tube', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 4; s = c.splines.new('POLY'); s.points.add(len(points) - 1); s.use_cyclic_u = closed
    for p, q in zip(s.points, points): p.co = (*q, 1)
    c.materials.append(M[m]); o = bpy.data.objects.new('tube', c); bpy.context.scene.collection.objects.link(o); o.matrix_world = frame; return o


def prism(outline, depth, m, frame=Matrix(), bevel=.01):
    """Outline in X/Z, extruded along Y."""
    n = len(outline); v = [(x, -depth / 2, z) for x, z in outline] + [(x, depth / 2, z) for x, z in outline]; f = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return obj('prism', v, f, m, False, bevel, frame)


def arch(w, h, n=28): return [(-w / 2, 0)] + [(-w / 2 * math.cos(t), h - w / 2 + w / 2 * math.sin(t)) for t in [math.pi * i / n for i in range(n + 1)]] + [(w / 2, 0)]
def move(x=0, y=0, z=0): return Matrix.Translation((x, y, z))


def crystal(at, h, r, m, frame=Matrix(), lean=0.):
    a = [TAU * i / 6 for i in range(6)]; v = [(0, 0, 0)] + [(r * .55 * math.cos(t), r * .55 * math.sin(t), 0) for t in a] + [(r * math.cos(t), r * math.sin(t), h * .62) for t in a] + [(0, 0, h)]
    f = [(1 + i, 1 + (i + 1) % 6, 7 + (i + 1) % 6, 7 + i) for i in range(6)] + [(7 + i, 7 + (i + 1) % 6, 13) for i in range(6)] + [tuple(range(6, 0, -1))]; return obj('crystal', v, f, m, False, .004, frame @ Matrix.Translation(at) @ Matrix.Rotation(lean, 4, 'Y'))


def plant(frame, size=1., bloom=False):
    lathe([(0, 0), (.20, 0), (.27, .06), (.29, .40), (.31, .43), (.28, .45), (.26, .41), (0, .40)], 'pot', frame @ Matrix.Scale(size, 4), 48); lathe([(.292, .30), (.300, .31), (.300, .345), (.292, .355)], 'gold', frame @ Matrix.Scale(size, 4), 48)
    for i in range(34):
        a = i * 2.4; L = (.55 + random.random() * .55) * size; up = .35 + .95 * random.random(); w = .055 * size * (1 + random.random() * .6); v = []; n = 9
        for k in range(n):
            t = k / (n - 1); r = L * t * math.cos(up * (1 - t * .75)); z = L * math.sin(up) * t * (1.35 - .55 * t) ; s = w * math.sin(math.pi * min(1, t * .93 + .07)) ** .8
            for q in (-1, 0, 1): v.append((r * math.cos(a) - q * s * math.sin(a), r * math.sin(a) + q * s * math.cos(a), .40 * size + z - abs(q) * -.012 * size))
        obj('leaf', v, [(k * 3 + j, k * 3 + j + 1, k * 3 + j + 4, k * 3 + j + 3) for k in range(n - 1) for j in (0, 1)], 'leaf' if i % 3 else 'leaf2', True, 0, frame)
    if bloom:
        for i in range(60): a = random.random() * TAU; r = random.random() ** .5 * .5 * size; lathe([(0, 0), (.022, .01), (.030, .03), (0, .035)], 'blossom', frame @ move(r * math.cos(a), r * math.sin(a), (.75 + random.random() * .5) * size), 8)


def monitor(frame, w=.92, h=.54, kind=0):
    """Screen with a small readable-from-afar interface; its face looks at local -Y."""
    box((w, .035, h), (0, 0, h / 2 + .20), 'pot', .016, frame); box((w - .035, .006, h - .035), (0, -.020, h / 2 + .20), 'screen', .003, frame); lathe([(.15, 0), (.16, .006), (.15, .014), (.02, .02), (.018, .22)], 'steel', frame @ move(0, .02, 0), 40)
    y = -.0255; z0 = .20 + .03; W, H = w - .10, h - .09; bar = lambda x, z, a, b, m: box((a, .003, b), (x, y, z0 + z), m, .0014, frame)
    bar(-W * .32, H * .95, W * .34, .022, 'ui'); bar(W * .42, H * .95, .05, .022, 'ui_gold')
    if kind == 0:
        for i in range(4): bar(-W * .42, H * (.74 - i * .2), .045, .045, 'ui_green' if i != 2 else 'ui_gold'); bar(-W * .08, H * (.74 - i * .2), W * (.46 - .08 * (i % 2)), .016, 'ui'); bar(W * .38, H * (.74 - i * .2), .07, .026, 'blue')
    elif kind == 1:
        for i in range(9): bar(-W * .42 + i * W * .105, H * (.10 + .30 * (.5 + .5 * math.sin(i * 1.3))), .035, H * (.20 + .60 * (.5 + .5 * math.sin(i * 1.3))), 'ui' if i % 3 else 'ui_gold')
    else:
        s = [(x * .13, z * .16) for x, z in ((0, 1), (.55, .75), (1, .72), (.95, -.1), (.6, -.65), (0, -1), (-.6, -.65), (-.95, -.1), (-1, .72), (-.55, .75))]; tube([(x, y, z0 + H * .42 + z) for x, z in s], .006, 'ui', frame, True); tube([(-.05, y, z0 + H * .42), (-.012, y, z0 + H * .42 - .045), (.06, y, z0 + H * .42 + .05)], .008, 'ui_green', frame)


def desk(angle, r=6.4, kinds=(0, 1), colour='blue'):
    """A curved work desk: white shell, coloured drawers, gold edge, light line, monitors, keyboard, chair."""
    F = place(angle, r); rr = 2.2; C = F @ move(0, -rr + .45, 0); a0, a1 = math.pi / 2 - .62, math.pi / 2 + .62
    lathe([(rr - .52, .76), (rr + .16, .76), (rr + .18, .775), (rr + .18, .805), (rr + .16, .82), (rr - .52, .82), (rr - .54, .805), (rr - .54, .775), (rr - .52, .76)], 'shell', C, 60, a0, a1); lathe([(rr - .552, .778), (rr - .552, .802), (rr - .54, .802), (rr - .54, .778), (rr - .552, .778)], 'gold', C, 60, a0, a1)
    lathe([(rr - .30, .10), (rr - .30, .75), (rr + .08, .75), (rr + .08, .10), (rr - .30, .10)], 'panel', C, 60, a0 + .03, a1 - .03); lathe([(rr - .34, 0), (rr - .34, .09), (rr + .06, .09), (rr + .06, 0)], 'navy', C, 60, a0 + .05, a1 - .05); lathe([(rr - .345, .095), (rr - .345, .112), (rr - .30, .112)], 'cyan', C, 60, a0 + .03, a1 - .03)
    for i in range(6):
        t = a0 + .12 + i * (a1 - a0 - .24) / 5; D = C @ Matrix.Rotation(t - math.pi / 2, 4, 'Z') @ move(0, rr - .31, 0); box((.36, .03, .54), (0, 0, .43), colour if i in (0, 5) else 'pot', .012, D); box((.14, .018, .014), (0, -.024, .62), 'gold', .006, D)
    for i, k in enumerate(kinds): t = (i - (len(kinds) - 1) / 2) * .44; D = C @ Matrix.Rotation(-t, 4, 'Z') @ move(0, rr - .08, .82); monitor(D, kind=k)
    K = F @ move(0, .07, .82); box((.46, .15, .016), (0, -.02, .010), 'pot', .006, K)
    for a in range(4):
        for b in range(12): box((.030, .026, .008), (-.19 + b * .0345, -.070 + a * .033, .021), 'panel' if (a + b) % 7 else 'cyan', .003, K)
    lathe([(0, .0), (.032, 0), (.036, .012), (.026, .028), (0, .034)], 'navy', K @ move(.34, 0, 0), 28); lathe([(.036, 0), (.040, .10), (.037, .10), (.033, .008), (0, .008)], colour, K @ move(-.40, .10, 0), 32)
    for i in range(5): box((.032 + .01 * (i % 2), .16, .22 + .03 * (i % 3)), (-.98 + i * .048, .12, .125), ('blue', 'gold', 'lilac', 'pot', 'navy')[i], .006, C @ move(0, rr - .36, .82))
    crystal((.95, rr - .26, .82), .26, .055, 'crystal', C); crystal((1.03, rr - .22, .82), .17, .04, 'violet_crystal', C, .25)
    S = F @ move(.25, -.72, 0) @ Matrix.Rotation(.5, 4, 'Z')  # chair
    lathe([(0, .42), (.20, .42), (.25, .45), (.26, .50), (.22, .54), (0, .55)], colour, S, 48); lathe([(.24, .56), (.28, .60), (.295, .86), (.275, .98), (.25, .98), (.245, .86), (.225, .62), (.24, .56)], 'pot', S, 40, math.pi * 1.12, math.pi * 1.88); lathe([(.030, .10), (.030, .42)], 'gold', S, 24)
    for i in range(5): a = i * TAU / 5; box((.28, .035, .022), (.15, 0, .075), 'gold', .009, S @ Matrix.Rotation(a, 4, 'Z')); lathe([(0, -.028), (.02, -.02), (.028, 0), (.02, .02), (0, .028)], 'navy', S @ Matrix.Rotation(a, 4, 'Z') @ move(.28, 0, .03), 16)


def pedestal(angle, r, kind):
    """Round hologram table."""
    F = place(angle, r); lathe([(0, 0), (.80, 0), (.82, .03), (.80, .08), (.60, .13), (.50, .30), (.50, .62), (.62, .76), (.80, .84), (.82, .88), (.80, .92), (.66, .93), (0, .93)], 'shell', F, 96)
    for z, q, m in ((.885, .825, 'gold'), (.06, .825, 'cyan'), (.46, .512, 'gold')): ring(q, .016, .016, z, m, F)
    ring(.62, .05, .012, .930, 'cyan', F); lathe([(0, .934), (.50, .934)], 'navy', F, 64)
    for i in range(8): box((.16, .012, .20), (0, -.506, .40), 'blue' if i % 2 else 'lilac', .01, F @ Matrix.Rotation(i * TAU / 8, 4, 'Z'))
    H = F @ move(0, 0, 1.62)
    lathe([(.60, -.67), (.36, .52)], 'holo', F @ move(0, 0, 1.62), 64) if kind == 'none' else None
    if kind == 'shield':
        s = [(0, .56), (.20, .46), (.44, .42), (.43, .02), (.30, -.28), (0, -.52), (-.30, -.28), (-.43, .02), (-.44, .42), (-.20, .46)]; prism(s, .05, 'holo', H, .015); tube([(x, 0, z) for x, z in s], .014, 'holo_line', H, True); tube([(x * .78, -.04, z * .78) for x, z in s], .007, 'holo_line', H, True)
        box((.26, .05, .20), (0, -.05, -.06), 'ui_gold', .02, H); tube([(.085 * math.cos(t), -.05, .04 + .11 * math.sin(t)) for t in [math.pi * i / 16 for i in range(17)]], .018, 'ui_gold', H)
    if kind == 'globe':
        for i in range(6): t = math.pi * i / 6; tube([(.46 * math.cos(a) * math.cos(t), .46 * math.cos(a) * math.sin(t), .46 * math.sin(a)) for a in [TAU * k / 64 for k in range(64)]], .005, 'holo_line', H, True)
        for i in range(-3, 4): e = i * .36; tube([(.46 * math.cos(e) * math.cos(a), .46 * math.cos(e) * math.sin(a), .46 * math.sin(e)) for a in [TAU * k / 64 for k in range(64)]], .005, 'holo_line', H, True)
        pts = [Vector((math.cos(k * 2.39996) * math.sqrt(1 - z * z), math.sin(k * 2.39996) * math.sqrt(1 - z * z), z)) for k in range(18) for z in [1 - 2 * (k + .5) / 18]]
        for p in pts: lathe([(0, -.022), (.016, -.014), (.022, 0), (.016, .014), (0, .022)], 'ui_gold', H @ Matrix.Translation(p * .47), 16)
        for k, p in enumerate(pts):
            for q in sorted(pts, key=lambda q: (q - p).length)[1:3]: tube([(p.lerp(q, t / 12).normalized() * (.47 + .05 * math.sin(math.pi * t / 12)))[:] for t in range(13)], .003, 'ui_gold', H)
    if kind == 'key':
        for k in range(44): a = k * .42; z = -.60 + k * .028; [lathe([(0, -.026), (.019, -.016), (.026, 0), (.019, .016), (0, .026)], m, H @ move(.22 * math.cos(a + o), .22 * math.sin(a + o), z), 16) for o, m in ((0, 'holo_line'), (math.pi, 'ui_gold'))]; tube([(.22 * math.cos(a), .22 * math.sin(a), z), (-.22 * math.cos(a), -.22 * math.sin(a), z)], .005, 'holo', H) if k % 2 == 0 else None


def hall():
    lathe([(0, 0), (R + .4, 0)], 'marble', n=128)
    for r, w, m in ((2.3, .05, 'gold'), (2.42, .03, 'cyan'), (4.6, .06, 'gold'), (7.9, .05, 'gold'), (8.0, .025, 'cyan')): ring(r, w, .004, 0, m)
    for i in range(12): a = i * TAU / 12 + TAU / 24; box((.035, 2.1, .004), (0, 3.45, .002), 'gold', .001, Matrix.Rotation(a, 4, 'Z')); box((.10, .10, .006), (0, 4.6, .003), 'cyan', .002, Matrix.Rotation(a, 4, 'Z') @ move())
    N = 12; step = TAU / N; half = R * math.tan(step / 2); ww, wh, sill = 2.9, 4.0, .75
    for i in range(N):
        F = place(i * step, R); door = i == 0; s0 = 0 if door else sill; hh = 4.35 if door else wh  # wall bay with an arched opening
        o = arch(ww, hh); top = 5.4; n = len(o); outer = [(-half - .02, 0 - s0)] + [(-half - .02 + (2 * half + .04) * k / (n - 3), top - s0) for k in range(n - 2)] + [(half + .02, 0 - s0)]
        v = [(x, y, z + s0) for y in (0, .42) for x, z in o] + [(x, y, z + s0) for y in (0, .42) for x, z in outer]; f = []
        for k in range(n - 1): f += [(k, k + 1, 2 * n + k + 1, 2 * n + k), (n + k, 3 * n + k, 3 * n + k + 1, n + k + 1), (k, n + k, n + k + 1, k + 1)]
        if not door: f += [(0, 2 * n, 3 * n - 1, n - 1), (0, n - 1, 2 * n - 1, n)]
        obj('bay', v, f, 'wall', False, 0, F); tube([(x, -.03, z + s0) for x, z in o], .045, 'gold', F); tube([(x * .955, .10, s0 + z * .985 + .02) for x, z in o], .016, 'cyan', F)
        if not door: box((ww + .5, .60, .09), (0, .0, sill - .02), 'pot', .03, F); box((ww + .1, .05, .50), (0, -.02, .36), 'panel', .02, F); box((ww - .5, .03, .06), (0, -.055, .36), 'gold', .012, F)
        for x in (-ww / 6, ww / 6): box((.05, .07, hh - .28), (x, .24, s0 + hh / 2 - .10), 'pot', .015, F)
        for z in (1.25, 2.45): box((ww, .06, .045), (0, .24, s0 + z), 'pot', .012, F)
        P = place((i + .5) * step, R / math.cos(step / 2) - .12)  # column
        lathe([(.36, 0), (.36, .14), (.31, .18), (.29, .26), (.235, .30), (.215, .9), (.205, 4.4), (.22, 4.5), (.28, 4.56), (.32, 4.72), (.38, 4.80), (.38, 4.92)], 'pot', P, 56)
        for z, q in ((.285, .262), (1.15, .222), (4.47, .228), (4.74, .34)): ring(q, .03, .035, z, 'gold', P, 56)
        box((.05, .02, 2.5), (0, -.208, 2.8), 'cyan', .008, P); crystal((0, -.46, 4.1), -.34, .07, 'crystal', P); lathe([(.10, 4.10), (.12, 4.14), (.06, 4.22)], 'gold', P @ move(0, -.46, 0), 32); box((.03, .30, .03), (0, -.32, 4.2), 'gold', .01, P)
    ring(R - .12, .30, .30, 5.08, 'blue'); ring(R - .28, .03, .03, 5.36, 'gold'); lathe([(7.45, .003), (7.85, .003)], 'azure', n=128); lathe([(3.95, .003), (4.5, .003)], 'azure', n=128); lathe([(2.5, .003), (2.72, .003)], 'lilac', n=128)
    ring(R - .1, .55, .16, 4.95, 'pot'); ring(R - .40, .05, .06, 5.00, 'gold'); ring(R - .36, .06, .03, 4.94, 'warm')
    # glass dome: twelve ribs, three hoops, a light ring in the middle
    dome = lambda t: ((R - .05) * math.cos(t), 5.1 + 3.6 * math.sin(t))
    for i in range(12): a = (i + .5) * step; tube([(dome(t * 1.32 / 24)[0] * math.cos(a), dome(t * 1.32 / 24)[0] * math.sin(a), dome(t * 1.32 / 24)[1]) for t in range(25)], .085, 'pot'); tube([((dome(t * 1.32 / 24)[0] - .09) * math.cos(a), (dome(t * 1.32 / 24)[0] - .09) * math.sin(a), dome(t * 1.32 / 24)[1] - .06) for t in range(25)], .022, 'gold')
    for t in (.38, .80, 1.32): r, z = dome(t); ring(r, .12, .10, z - .05, 'pot'); ring(r - .07, .03, .05, z - .04, 'gold')
    for r, z, m in ((1.9, 7.0, 'pot'), (1.9, 6.97, 'soft'), (1.25, 6.75, 'gold'), (1.25, 6.73, 'cyan')): ring(r, .20 if m == 'pot' else .08, .12 if m == 'pot' else .04, z, m)
    for i in range(6): a = i * TAU / 6; tube([(1.9 * math.cos(a), 1.9 * math.sin(a), 7.05), (2.1 * math.cos(a), 2.1 * math.sin(a), 8.6)], .018, 'gold'); crystal((1.25 * math.cos(a), 1.25 * math.sin(a), 6.72), -.42, .085, 'crystal' if i % 2 else 'violet_crystal')
    crystal((0, 0, 6.9), -1.15, .24, 'crystal')


def shelves(angle, r=8.45):
    F = place(angle, r); box((2.3, .40, 2.5), (0, .12, 1.25), 'pot', .03, F); box((2.14, .04, 2.34), (0, -.08, 1.25), 'panel', .01, F); tube([(-1.13, -.10, .03), (-1.13, -.10, 2.47), (1.13, -.10, 2.47), (1.13, -.10, .03)], .016, 'gold', F)
    for k in range(4):
        z = .42 + k * .54; box((2.14, .30, .03), (0, -.16, z), 'pot', .008, F); box((2.10, .012, .010), (0, -.305, z - .012), 'cyan', .003, F); x = -1.0
        while x < .95:
            if random.random() < .16: crystal((x + .08, -.16, z + .015), .2 + random.random() * .12, .05, random.choice(('crystal', 'violet_crystal')), F); x += .2; continue
            w = .032 + random.random() * .03; h = .24 + random.random() * .13; box((w, .20, h), (x + w / 2, -.17, z + .015 + h / 2), random.choice(('blue', 'navy', 'lilac', 'pot', 'gold', 'panel')), .005, F); x += w + .006


def outside():
    """The academy at night: floating islands with towers and falls, sakura, a lake and a ringed planet."""
    lathe([(0, -9.2), (260, -9.2)], 'water', n=64)
    def tower(F, w, h, k):
        lathe([(w * 1.2, 0), (w, 2), (w * .82, h), (w * 1.1, h + .8), (w * 1.1, h + 1.6), (w * .75, h + 2)], 'tower', F, 28); ring(w * 1.12, .14, .3, h + 1.0, 'warm' if k % 2 else 'cyan', F, 28); lathe([(w * .78, h + 2), (w * .52, h + 4), (.13, h + 8 + w), (0, h + 8.1 + w)], 'blue' if k % 2 else 'lilac', F, 28); crystal((0, 0, h + 7.6 + w), 2.2, .45, 'violet_crystal' if k % 2 else 'crystal', F)
        for q in range(int(h / 3)): ring(w * .93 - q * .03, .10, .34, 3 + q * 3, ('warm', 'cyan', 'soft')[(k + q) % 3], F, 28)
    for i in range(22): a = i * TAU / 22 + random.random() * .12; tower(Matrix.Rotation(a, 4, 'Z') @ move(0, 62 + random.random() * 60, -9), 1.5 + random.random() * 2, 8 + random.random() * 17, i)
    tex = bpy.data.textures.new('crag', 'CLOUDS'); tex.noise_scale = 1.6
    def tree(F, at, s):
        tube([at, (at[0] + .2 * s, at[1], at[2] + .9 * s), (at[0] - .1 * s, at[1], at[2] + 1.7 * s)], .10 * s, 'rock', F)
        v, f = [], {0: [], 1: []}
        for k in range(8):  # a cloud of petals around a dark heart
            c = Vector((at[0] + random.gauss(0, .75) * s, at[1] + random.gauss(0, .65) * s, at[2] + (1.65 + random.random() * .95) * s)); q = s * (.42 + random.random() * .42)
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=q * .80, location=(F @ c).to_tuple()); o = bpy.context.active_object; bpy.ops.object.shade_smooth(); o.data.materials.append(M['leaf'])
            for _ in range(420):
                n = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized(); g = c + n * q * (.82 + random.random() * .34); x = n.cross(Vector((random.random(), random.random(), 1))).normalized(); y = (n * random.uniform(-.7, .7) + n.cross(x)).normalized(); w = s * (.045 + random.random() * .045); j = len(v)
                v += [g - x * w, g - y * w * .8, g + x * w, g + y * w * .8]; f[random.random() < .45].append((j, j + 1, j + 2, j + 3))
        for side, m in ((0, 'blossom'), (1, 'leaf2')):
            me = bpy.data.meshes.new('petals'); me.from_pydata([tuple(q) for q in v], [], f[side]); me.materials.append(M[m]); o = bpy.data.objects.new('petals', me); bpy.context.scene.collection.objects.link(o); o.matrix_world = F
    for i in range(9):
        a = (0, 1.03, 2.16, 3.0, 4.9, 6.1, 7.05, 8.9, 11.0)[i] * TAU / 12; d = 25 + (i * 7 % 5) * 2.6; F = Matrix.Rotation(a, 4, 'Z') @ move(0, d, 2.2 + (i * 5 % 4) * 1.1); r = 3.6 + (i * 3 % 4) * .6
        o = lathe([(0, -r * 1.5), (r * .22, -r * 1.2), (r * .55, -r * .62), (r * .95, -r * .16), (r, 0), (r * .93, .10), (0, .14)], 'rock', F, 72); o.modifiers.clear(); z = o.modifiers.new('s', 'SUBSURF'); z.levels = z.render_levels = 2; z = o.modifiers.new('d', 'DISPLACE'); z.texture = tex; z.strength = .8; z.mid_level = .6
        tower(F @ move(0, .4, -.4) @ Matrix.Scale(.42, 4), 2.1, 7 + (i % 3) * 3, i); tower(F @ move(-r * .45, .1, -.4) @ Matrix.Scale(.28, 4), 2.0, 6, i + 1)
        tree(F, (r * .52, -.5, .05), .85); tree(F, (-r * .62, -.9, .05), .62); w = r * .16; v = [(x, -r * .88 - .06 * q * q, .05 - q * 1.15) for q in range(7) for x in (-w, w)]; obj('fall', v, [(2 * q, 2 * q + 1, 2 * q + 3, 2 * q + 2) for q in range(6)], 'fall', True, 0, F)
    for i in range(34): a = random.random() * TAU; tree(Matrix.Rotation(a, 4, 'Z') @ move(0, 13 + random.random() * 16, 0), (0, 0, -5.6 - random.random() * 2), 1.5 + random.random() * 1.2)
    P = Matrix.Rotation(-.62, 4, 'Z') @ move(0, 190, 74); bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=27, location=P.translation.to_tuple()); o = bpy.context.active_object; bpy.ops.object.shade_smooth(); o.data.materials.append(M['planet'])
    n = M['planet'].node_tree; s = n.nodes['Principled BSDF']; x = n.nodes.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = .07; x.inputs['Detail'].default_value = 8; m = n.nodes.new('ShaderNodeMapping'); m.inputs['Scale'].default_value = (1, 1, 3.5); q = n.nodes.new('ShaderNodeTexCoord'); r = n.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .36; r.color_ramp.elements[0].color = (*hexc('3A14B8'), 1); r.color_ramp.elements[1].position = .66; r.color_ramp.elements[1].color = (*hexc('F07BFF'), 1); n.links.new(q.outputs['Object'], m.inputs[0]); n.links.new(m.outputs[0], x.inputs[0]); n.links.new(x.outputs['Fac'], r.inputs[0]); n.links.new(r.outputs[0], s.inputs['Emission Color']); n.links.new(r.outputs[0], s.inputs['Base Color'])
    T = Matrix.Translation(P.translation) @ Matrix.Rotation(.42, 4, 'X') @ Matrix.Rotation(.35, 4, 'Y'); ring(41, 7, .2, 0, 'halo', T, 200); ring(50, 2, .2, 0, 'halo', T, 200)


def scene():
    hall(); outside(); step = TAU / 12
    for i, k, c in ((1, (0, 1), 'blue'), (3, (2, 0), 'lilac'), (5, (1, 2), 'blue'), (7, (0, 2), 'lilac'), (9, (1, 0), 'blue'), (11, (2, 1), 'lilac')): desk(i * step, 6.5, k, c)
    for i, k in ((2, 'globe'), (6, 'shield'), (10, 'key')): pedestal(i * step, 6.1, k)
    for i in (4, 8): pedestal(i * step, 6.6, 'shield' if i == 4 else 'globe')
    for i in range(12): plant(place((i + .5) * step, 7.75), 1.05 + .25 * (i % 2), i % 3 == 0)
    for i in range(0, 12, 3): shelves((i + 1.5) * step + .30, 8.15) if False else None


def light():
    s = bpy.context.scene; w = bpy.data.worlds.new('sky'); s.world = w; w.use_nodes = True; nt = w.node_tree; N = nt.nodes.new; L = nt.links.new; bg = nt.nodes['Background']; bg.inputs['Strength'].default_value = 1.0
    co = N('ShaderNodeTexCoord'); sep = N('ShaderNodeSeparateXYZ'); L(co.outputs['Generated'], sep.inputs[0]); up = N('ShaderNodeMapRange'); up.inputs[1].default_value = -.10; up.inputs[2].default_value = .85; L(sep.outputs['Z'], up.inputs[0]); r = N('ShaderNodeValToRGB'); e = r.color_ramp.elements
    e[0].position = 0; e[0].color = (*hexc('E23FB4'), 1); e[1].position = 1; e[1].color = (*hexc('06031A'), 1)
    for at, c in ((.14, 'A62BD6'), (.30, '4A1AA0'), (.58, '160A4A')): q = e.new(at); q.color = (*hexc(c), 1)
    L(up.outputs[0], r.inputs[0]); m = N('ShaderNodeMapping'); m.inputs['Scale'].default_value = (1.5, 1.5, 4.6); L(co.outputs['Generated'], m.inputs[0]); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.9; n.inputs['Detail'].default_value = 10; n.inputs['Roughness'].default_value = .56; L(m.outputs[0], n.inputs[0]); k = N('ShaderNodeValToRGB'); k.color_ramp.elements[0].position = .52; k.color_ramp.elements[1].position = .68; L(n.outputs['Fac'], k.inputs[0])
    mix = N('ShaderNodeMixRGB'); L(k.outputs[0], mix.inputs[0]); L(r.outputs[0], mix.inputs[1]); mix.inputs[2].default_value = (*hexc('8A35CF'), 1); k.color_ramp.elements[1].color = (.62, .62, .62, 1)
    v = N('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 150; L(co.outputs['Generated'], v.inputs['Vector']); g = N('ShaderNodeMapRange'); g.inputs[1].default_value = .10; g.inputs[2].default_value = .02; L(v.outputs['Distance'], g.inputs[0]); w2 = N('ShaderNodeSeparateXYZ'); L(v.outputs['Color'], w2.inputs[0]); b2 = N('ShaderNodeMath'); b2.operation = 'POWER'; L(w2.outputs[0], b2.inputs[0]); b2.inputs[1].default_value = 5; star = N('ShaderNodeMath'); star.operation = 'MULTIPLY'; L(g.outputs[0], star.inputs[0]); L(b2.outputs[0], star.inputs[1]); st = N('ShaderNodeMath'); st.operation = 'MULTIPLY'; L(star.outputs[0], st.inputs[0]); st.inputs[1].default_value = 5.
    add = N('ShaderNodeMixRGB'); add.blend_type = 'ADD'; add.inputs[0].default_value = 1; L(mix.outputs[0], add.inputs[1]); L(st.outputs[0], add.inputs[2]); L(add.outputs[0], bg.inputs['Color'])
    def lamp(kind, at, look, power, size, color): l = bpy.data.lights.new('l', kind); l.energy = power; l.color = color; o = bpy.data.objects.new('l', l); s.collection.objects.link(o); o.location = at; o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); (setattr(l, 'size', size) if kind == 'AREA' else setattr(l, 'angle', size)); o.visible_camera = False; o.visible_glossy = False
    lamp('SUN', (-14, 18, 20), (0, 0, 0), 3.2, .04, (.66, .55, 1)); lamp('SUN', (10, -20, 12), (0, 0, 0), 1.6, .1, (1, .45, .85)); lamp('AREA', (0, 0, 6.4), (0, 0, 0), 330, 5, (.78, .62, 1))
    for i in range(6): a = (i + .5) * TAU / 6; lamp('AREA', (7.6 * math.cos(a), 7.6 * math.sin(a), 4.4), (2 * math.cos(a), 2 * math.sin(a), .6), 130, 1.6, (1, .36, .88) if i % 2 else (.22, .70, 1))


def render(mode, out, value):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'
    c = s.cycles; c.device = 'GPU'; c.samples = 160 if mode == 'still' else 220; c.adaptive_threshold = .02; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 10; c.transparent_max_bounces = 12; c.sample_clamp_indirect = 6; c.caustics_reflective = c.caustics_refractive = False
    s.view_settings.view_transform = 'Khronos PBR Neutral'; s.view_settings.exposure = .05
    cam = bpy.data.cameras.new('cam'); o = bpy.data.objects.new('cam', cam); s.collection.objects.link(o); s.camera = o; o.location = (0, 0, 1.55); s.render.filepath = out
    if mode == 'sheet':
        c.samples = 48; cam.lens = 18; s.render.resolution_x, s.render.resolution_y = 960, 540
        for i in range(4): o.rotation_euler = (math.pi / 2 + .05, 0, math.radians(i * 90)); s.render.filepath = out.replace('.png', f'{i}.png'); bpy.ops.render.render(write_still=True)
        return
    if mode == 'pano': cam.type = 'PANO'; cam.panorama_type = 'EQUIRECTANGULAR'; o.rotation_euler = (math.pi / 2, 0, 0); s.render.resolution_x, s.render.resolution_y = int(value), int(value) // 2; c.tile_size = 2048
    else: cam.lens = 20; o.rotation_euler = (math.pi / 2 + .06, 0, math.radians(value)); s.render.resolution_x, s.render.resolution_y = 1600, 900
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:]; bpy.ops.wm.read_factory_settings(use_empty=True); materials(); scene(); light(); render(argv[0], argv[1], float(argv[2]) if len(argv) > 2 else (0 if argv[0] == 'still' else 6144))
