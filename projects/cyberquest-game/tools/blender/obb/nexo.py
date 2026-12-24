# NEXO, the one master model for the login page, the site, the labs and the films (Blender 5.1).
#   blender -b -P tools/blender/obb/nexo.py -- sheet out.png      pose and emotion sheet (Cycles)
#   blender -b -P tools/blender/obb/nexo.py -- glb nexo.glb       web model: rigid parts under named joints
# Reference: the nine reference.png pictures. Metres, Z up, faces -Y, feet on z = 0, height about 1.2 m.
import bpy, math, sys
import numpy as np
from mathutils import Vector, Euler, Matrix

TAU = math.tau
M = {}
Q = 1.  # mesh density: 1 for films and stills, lower for the web model
q = lambda n, least=10: max(least, int(round(n * Q / 2)) * 2)


def hexc(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)


def material(name, color, rough=.3, metal=0., coat=0., emit=None, power=0.):
    m = bpy.data.materials.new('nexo_' + name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*hexc(color), 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .06
    if emit: b.inputs['Emission Color'].default_value = (*hexc(emit), 1); b.inputs['Emission Strength'].default_value = power
    M[name] = m; return m


def materials():
    M.clear()
    material('white', 'EDEAF6', .28, 0, .9); material('purple', '4517B0', .24, .45, .9); material('deep', '2A0D78', .3, .4, .7)
    material('black', '0B0B14', .34, .35, .5); material('visor', '03040A', .06, 0, 1.); material('seam', '1B1730', .5, .2)
    material('blue', '1F4BFF', .12, .1, 1., '2558FF', .55); material('cyan', '19D8FF', .2, 0, .6, '08BFFF', 2.2); material('core', '1AA6FF', .2, 0, .6, '0A7DFF', 1.1); material('eye', '8FF6FF', .4, 0, 0, '35E0FF', 4.)


# ------------------------------------------------------------------ mesh tools
def mesh(name, verts, faces, mat, parent, smooth=True, uv=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in verts], [], faces); me.validate(); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o.parent = parent; me.materials.append(M[mat])
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if uv is not None:
        layer = me.uv_layers.new(name='UVMap')
        for loop in me.loops: layer.data[loop.index].uv = uv(me.vertices[loop.vertex_index].co)
    return o


def grid(rows, closed=True, caps=(False, False)):
    """Faces for a list of equally long rings of points."""
    n = len(rows[0]); faces = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(rows) - 1) for j in range(n if closed else n - 1)]
    if caps[0]: faces.append(tuple(reversed(range(n))))
    if caps[1]: faces.append(tuple((len(rows) - 1) * n + j for j in range(n)))
    return np.concatenate(rows), faces


def spline(keys, t):
    """Smooth monotone interpolation of (t, value…) rows."""
    k = np.array(keys, float); x = k[:, 0]; i = int(np.clip(np.searchsorted(x, t) - 1, 0, len(x) - 2)); h = x[i + 1] - x[i]; u = (t - x[i]) / h; y = k[:, 1:]
    slope = lambda j: (y[min(j + 1, len(x) - 1)] - y[max(j - 1, 0)]) / (x[min(j + 1, len(x) - 1)] - x[max(j - 1, 0)])
    a, b = slope(i) * h, slope(i + 1) * h
    return (2 * u ** 3 - 3 * u ** 2 + 1) * y[i] + (u ** 3 - 2 * u ** 2 + u) * a + (-2 * u ** 3 + 3 * u ** 2) * y[i + 1] + (u ** 3 - u ** 2) * b


def cs(a, p): c, s = np.cos(a), np.sin(a); k = (np.abs(c) ** p + np.abs(s) ** p) ** (-1 / p); return c * k, s * k


class Loft:
    """Body of revolution-like part: rows of (z, half width, half depth[, y shift]) with a super-ellipse section."""
    def __init__(self, rows, p=2.2): self.rows, self.p = [(*r, 0)[:4] for r in rows], p; self.z0, self.z1 = rows[0][0], rows[-1][0]
    def point(self, a, z):
        r = spline(self.rows, z); c, s = cs(np.asarray(a, float), self.p); y = r[2] if len(r) > 2 else 0
        return np.stack([c * r[0], s * r[1] + y, np.full(np.shape(c), z, float)], -1)
    def build(self, name, mat, parent, n=64, m=40, caps=(True, True)):
        n, m = q(n, 18), q(m, 8)
        zs = self.z0 + (self.z1 - self.z0) * (1 - np.cos(np.linspace(0, math.pi, m))) / 2; a = np.linspace(0, TAU, n, endpoint=False)
        v, f = grid([self.point(a, z) for z in zs], caps=caps); return mesh(name, v, f, mat, parent)
    def front(self, angle, z0):
        """Surface patch coordinates: a = sideways metres, b = up metres, around one angle."""
        r = spline(self.rows, z0); R = (r[0] + r[1]) / 2
        return lambda a, b: self.point(angle + a / R, float(np.clip(z0 + b, self.z0, self.z1)))


class Blob:
    """Super-ellipsoid |x/a|^p + |y/b|^p + |z/c|^p = 1."""
    def __init__(self, size, p=2.5, at=(0, 0, 0), warp=None): self.s = np.array(size, float); self.p = p; self.at = np.array(at, float); self.warp = warp
    def cast(self, d):
        d = np.asarray(d, float); k = (np.abs(d / self.s) ** self.p).sum(-1, keepdims=True) ** (-1 / self.p); q = d * k
        if self.warp: q = self.warp(q)
        return q + self.at
    def build(self, name, mat, parent, n=96, m=56, low=-math.pi / 2, high=math.pi / 2, caps=(False, False)):
        n, m = q(n, 14), q(m, 8); rows = []; a = np.linspace(0, TAU, n, endpoint=False)
        for e in np.linspace(low, high, m): rows.append(self.cast(np.stack([np.cos(a) * math.cos(e) * self.s[0], np.sin(a) * math.cos(e) * self.s[1], np.full(n, math.sin(e) * self.s[2])], -1) + [0, 0, 1e-9]))
        v, f = grid(rows, caps=caps); return mesh(name, v, f, mat, parent)
    def patch(self, centre, up=(0, 0, 1)):
        """Gnomonic coordinates around a direction: a to the viewer's right, b up."""
        c = np.array(centre, float); n = c / np.linalg.norm(c); u = np.cross(n, up); u = -u / np.linalg.norm(u); v = np.cross(n, u); v = v if v[2] >= 0 or abs(v[2]) < 1e-6 else -v
        return lambda a, b: self.cast(c + a * u + b * v)


def normal(surf, a, b, inside):
    e = 5e-4; n = np.cross(surf(a + e, b) - surf(a - e, b), surf(a, b + e) - surf(a, b - e)); n = n / (np.linalg.norm(n) + 1e-12)
    return n if np.dot(n, surf(a, b) - inside) > 0 else -n


def panel(name, surf, outline, height, mat, parent, inside=(0, 0, 0), rings=14, edge=.006, dome=0., uv=False):
    """A raised, softly rounded plate that follows the surface; outline is an (n, 2) loop around 0,0."""
    o = np.array(outline, float); inside = np.array(inside, float)
    if Q < 1: o = o[::2]; rings = 7 if uv else 3 if np.abs(o).max() > .05 else 2
    fine = [.9, .985, 1.] if Q < 1 else [.94, .97, .99, 1.]
    size = np.abs(o).max(); rows = []
    for s in np.concatenate([np.linspace(.04, .82 if Q < 1 else .9, rings), fine]):
        k = max(0., (s - (1 - edge / size)) * size / edge) if s > 1 - edge / size else 0.; h = height * math.sqrt(max(0, 1 - k * k)) + dome * (1 - s * s) - (.003 if s == 1 else 0); row = []
        for a, b in o * s: row.append(surf(a, b) + normal(surf, a, b, inside) * h)
        rows.append(np.array(row))
    v, f = grid(rows, caps=(True, False)); w = np.abs(o).max(0)
    if not uv: return mesh(name, v, f, mat, parent)
    flat = np.concatenate([o * s for s in np.concatenate([np.linspace(.04, .82 if Q < 1 else .9, rings), fine])]); tree = {tuple(np.round(p, 5)): q for p, q in zip(v, flat)}
    return mesh(name, v, f, mat, parent, uv=lambda co: (lambda q: (.5 + q[0] / w[0] / 2, .5 + q[1] / w[1] / 2))(tree.get(tuple(np.round(np.array(co), 5)), (0, 0))))


def bead(name, surf, line, r, lift, mat, parent, inside=(0, 0, 0), closed=True, flat=1., seg=12):
    """A round bead along a line on the surface (visor rim, shield line, eyes)."""
    line = np.array(line, float); inside = np.array(inside, float)
    if Q < 1: seg = 6 if r < .006 else 8; line = line[::2] if closed else line[np.linspace(0, len(line) - 1, max(9, len(line) // 2)).astype(int)]
    n = len(line); pts = np.array([surf(a, b) for a, b in line]); nor = np.array([normal(surf, a, b, inside) for a, b in line]); pts = pts + nor * lift; rows = []
    for i in range(n):
        t = pts[(i + 1) % n if closed else min(i + 1, n - 1)] - pts[i - 1 if closed else max(i - 1, 0)]; t /= np.linalg.norm(t) + 1e-12; s = np.cross(t, nor[i]); k = 1. if closed else math.sqrt(max(.02, 1 - abs(2 * i / (n - 1) - 1) ** 14)); a = np.linspace(0, TAU, seg, endpoint=False)
        rows.append(pts[i] + (np.cos(a)[:, None] * s + np.sin(a)[:, None] * nor[i] * flat) * r * k)
    if closed: rows.append(rows[0])
    v, f = grid(rows, caps=(not closed, not closed)); return mesh(name, v, f, mat, parent)


def oval(a, b, p=2., n=56): t = np.linspace(0, TAU, n, endpoint=False); c, s = cs(t, p) if p != 2 else (np.cos(t), np.sin(t)); return np.stack([c * a, s * b], 1)
def poly(points, n=72, round_=2):
    p = np.array(points, float)
    for _ in range(round_): q = np.roll(p, -1, 0); p = np.stack([p * .78 + q * .22, p * .22 + q * .78], 1).reshape(-1, 2)
    d = np.linalg.norm(np.roll(p, -1, 0) - p, axis=1); t = np.concatenate([[0], np.cumsum(d)]); p = np.concatenate([p, p[:1]]); u = np.linspace(0, t[-1], n, endpoint=False); return np.stack([np.interp(u, t, p[:, 0]), np.interp(u, t, p[:, 1])], 1)


def lathe(name, profile, mat, parent, at=(0, 0, 0), rot=(0, 0, 0), n=64):
    """Turned part: (radius, height) profile around local Z."""
    n = q(n, 8)
    a = np.linspace(0, TAU, n, endpoint=False); v, f = grid([np.stack([np.cos(a) * max(r, 1e-5), np.sin(a) * max(r, 1e-5), np.full(n, h)], 1) for r, h in profile])
    o = mesh(name, v, f, mat, parent); o.location = at; o.rotation_euler = rot; return o


def torus(name, R, r, mat, parent, at=(0, 0, 0), rot=(0, 0, 0), sx=1., sy=1., tall=1., n=64, seg=14):
    n, seg = q(n, 16), q(seg, 8); a = np.linspace(0, TAU, n, endpoint=False); rows = []
    for t in np.linspace(0, TAU, seg + 1): rows.append(np.stack([np.cos(a) * (R + r * math.cos(t)) * sx, np.sin(a) * (R + r * math.cos(t)) * sy, np.full(n, r * math.sin(t) * tall)], 1))
    v, f = grid(rows); o = mesh(name, v, f, mat, parent); o.location = at; o.rotation_euler = rot; return o


def ball(name, r, mat, parent, at=(0, 0, 0), n=36): o = Blob((r, r, r) if np.isscalar(r) else r, 2).build(name, mat, parent, n, n // 2 + 2); o.location = at; return o
def capsule(name, r0, r1, length, mat, parent, at=(0, 0, 0), n=20):
    prof = [(r0 * math.sin(t), r0 * math.cos(t)) for t in np.linspace(0, math.pi / 2, 7 if Q == 1 else 4)] + [(r1 * math.cos(t), -length - r1 * math.sin(t)) for t in np.linspace(0, math.pi / 2, 7 if Q == 1 else 4)]; return lathe(name, prof, mat, parent, at, n=n)


def joint(name, parent, at=(0, 0, 0), rot=(0, 0, 0)):
    o = bpy.data.objects.new(name, None); o.empty_display_size = .03; bpy.context.scene.collection.objects.link(o); o.parent = parent; o.location = at; o.rotation_euler = rot; return o


def eye_lines(mood):
    """Strokes of the face in visor metres."""
    arc = lambda cx, cy, rx, ry, a0, a1, n=26: [(cx + rx * math.cos(t), cy + ry * math.sin(t)) for t in np.linspace(a0, a1, n)]; x = .074; pi = math.pi; out = []
    for s in (-1, 1):
        c = s * x
        if mood in ('happy', 'joy'): out.append(('line', arc(c, -.022, .031, .034, pi * .06, pi * .94), .0078))
        elif mood == 'calm': out.append(('dot', oval(.0165, .025) + [c, -.004]))
        elif mood == 'think': out.append(('dot', oval(.0155, .022 if s > 0 else .012) + [c + .012, .014]))
        elif mood == 'wow': out.append(('loop', oval(.025, .029) + [c, 0], .006))
        elif mood == 'sad': out += [('dot', oval(.0145, .019) + [c, -.012]), ('line', [(c - .024 * s * -1 - s * .0, .020 if s < 0 else .020), (c, .026), (c - s * .022, .036)], .0042)]
        elif mood == 'proud': out.append(('dot', poly([(math.cos(pi / 2 + i * pi / 5) * (.031 if i % 2 == 0 else .0145), math.sin(pi / 2 + i * pi / 5) * (.031 if i % 2 == 0 else .0145)) for i in range(10)], round_=1) + [c, 0]))
    if mood == 'joy': out.append(('dot', poly([(-.023, -.040), (.023, -.040), (.017, -.058), (0, -.066), (-.017, -.058)]) ))
    if mood == 'talk': out.append(('dot', oval(.0185, .0125, 2.4) + [0, -.050]))
    if mood == 'calm': out.append(('line', arc(0, -.044, .017, .011, pi * 1.12, pi * 1.88), .0042))
    if mood == 'wow': out.append(('loop', oval(.0085, .0105) + [0, -.055], .004))
    if mood == 'sad': out.append(('line', arc(0, -.064, .015, .010, pi * .15, pi * .85), .004))
    return out


def build(mood='happy', name='nexo'):
    """Returns {joint name: object}. Every joint rotates around its own origin, so poses are plain angles."""
    J = {}; root = J['root'] = joint(name, None); hips = J['hips'] = joint('hips', root, (0, 0, .44)); chest = J['chest'] = joint('chest', hips, (0, 0, .03))
    # ---- torso: broad shoulders that run down to a soft point
    body = Loft([(-.115, .030, .034, -.012), (-.085, .066, .062, -.008), (-.02, .112, .096), (.06, .147, .118), (.14, .160, .122), (.205, .146, .112), (.250, .104, .086), (.268, .062, .056)], 2.35)
    body.build('torso', 'white', chest, 96, 60); c = (0, 0, .1)
    lathe('collar', [(.046, .252), (.072, .262), (.076, .272), (.070, .282), (.050, .285)], 'purple', chest); lathe('neck', [(.044, .26), (.044, .275), (.038, .280), (.044, .287), (.038, .294), (.044, .301), (.040, .315)], 'black', chest)
    front = body.front(-math.pi / 2, .118); shield = [(0, .070), (.030, .056), (.062, .050), (.060, -.005), (.044, -.042), (0, -.078), (-.044, -.042), (-.060, -.005), (-.062, .050), (-.030, .056)]
    S = poly(shield, 88, 2); panel('shield_edge', front, S * 1.13, .0075, 'purple', chest, c, edge=.007); panel('shield_blue', front, S * .97, .0125, 'blue', chest, c, edge=.004); panel('shield_core', front, S * .80, .0150, 'core', chest, c, edge=.004, dome=.004); bead('shield_line', front, S * .80, .0030, .0158, 'eye', chest, c)
    for s in (-1, 1):
        side = body.front(-math.pi / 2 + s * 1.12, .168); panel('chest_plate', side, oval(.030, .022, 2.6), .0045, 'purple', chest, c)
        lathe('bolt', [(0, .0035), (.0035, .003), (.005, 0), (.0052, -.004)], 'seam', chest, body.front(-math.pi / 2, -.055)(s * .0, 0), (math.pi / 2, 0, 0), 20)
    back = body.front(math.pi / 2, .13); panel('back_plate', back, oval(.070, .062, 3), .009, 'purple', chest, c); panel('back_light', back, oval(.034, .008, 3), .013, 'cyan', chest, c)
    # ---- waist and hips
    Loft([(-.075, .078, .070), (-.03, .092, .078), (.01, .088, .074)], 2.2).build('waist', 'black', hips, 56, 16); torus('belt', .088, .012, 'purple', hips, (0, 0, -.036), sx=1.02, sy=.87, tall=1.3)

    # ---- head
    neck = J['neck'] = joint('neck', chest, (0, 0, .298)); head = J['head'] = joint('head', neck, (0, 0, .022))
    squash = lambda q: q * np.stack([1 + .05 * np.clip(-q[..., 2] / .2, -1, 1), np.ones_like(q[..., 0]), 1 - .10 * (q[..., 2] < 0)], -1)
    skull = Blob((.232, .212, .206), 2.55, (0, 0, .182), squash); skull.build('skull', 'white', head, 128, 72); hc = (0, 0, .182); R = .212
    face = skull.patch((0, -R, -.012)); rim = oval(.172, .122, 3.1, 120)
    panel('visor_gasket', face, rim * 1.035, .0045, 'black', head, hc, edge=.004); visor = panel('visor', face, rim * .985, .0065, 'visor', head, hc, edge=.006, dome=.004, rings=20, uv=True); J['visor'] = visor
    bead('visor_rim', face, rim * 1.06, .0105, .0015, 'white', head, hc, flat=.75, seg=16)
    lift = .0125; level = float(face(0, 0)[2]); depth = float(face(0, 0)[1]); J['faces'] = {}
    for one in ([mood] if isinstance(mood, str) else mood):
        parts = {k: joint(f'{k}_{one}', head, (0, depth, level + (0 if k == 'eyes' else -.05))) for k in ('eyes', 'mouth')}; J['faces'][one] = parts
        for item in eye_lines(one):
            loop = np.array(item[1]); mid = loop.mean(0); node = parts['mouth' if abs(mid[0]) < .005 and mid[1] < -.03 else 'eyes']
            if item[0] == 'line': o = bead('eye', face, item[1], item[2], lift, 'eye', None, hc, closed=False, flat=.35)
            elif item[0] == 'loop': o = bead('eye', face, item[1], item[2], lift, 'eye', None, hc, flat=.35)
            else: o = panel('eye', lambda a, b, m=mid: face(a + m[0], b + m[1]), loop - mid, lift + .001, 'eye', None, hc, edge=.003, rings=5)
            o.data.transform(Matrix.Translation(-node.location)); o.parent = node
    crown = skull.patch((0, -.085, R)); seam = lambda n_, s_, o_: panel(n_, s_, o_, .0012, 'seam', head, hc, edge=.0015)
    top = poly([(-.070, -.058), (.070, -.058), (.082, .10), (-.082, .10)], 80); seam('seam_top', crown, top * 1.05); panel('plate_top', crown, top, .0055, 'white', head, hc, edge=.005)
    for s in (-1, 1):
        cap = skull.patch((s * .150, -.095, .165)); q = poly([(-.046, -.020), (.030, -.034), (.047, .010), (.020, .040), (-.034, .032)], 64) * [s, 1]; seam('seam_side', cap, q * 1.07); panel('plate_side', cap, q, .006, 'purple', head, hc, edge=.005)
        rear = skull.patch((s * .125, .125, .135)); seam('seam_rear', rear, oval(.052, .040, 2.8) * 1.06); panel('plate_rear', rear, oval(.052, .040, 2.8), .006, 'purple', head, hc, edge=.005)
        ear = joint('ear_' + 'RL'[s > 0], head, (s * .222, .012, .172), (0, s * math.pi / 2, 0))
        lathe('ear_cup', [(.060, -.030), (.085, -.018), (.094, .004), (.094, .026), (.086, .040), (.074, .044), (.070, .040)], 'purple', ear); lathe('ear_ring', [(.078, .030), (.079, .046), (.073, .056), (.062, .058), (.056, .050)], 'white', ear)
        lathe('ear_in', [(.060, .044), (.058, .054), (.050, .057), (.044, .050)], 'deep', ear); o = Blob((.047, .047, .020), 2).build('ear_light', 'cyan', ear, 48, 24); o.location = (0, 0, .046); o.scale = (1.12, 1, 1)
        torus('ear_line', .0945, .0022, 'cyan', ear, (0, 0, .014))
        base = np.array([s * .236, .012, .262]); tip = np.array([s * .262, .020, .402]); ant = joint('antenna_' + 'RL'[s > 0], head, base, (0, 0, 0)); J['antenna_' + 'RL'[s > 0]] = ant; d = Vector(tip - base); tilt = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_euler(); L = d.length
        lathe('mast', [(.020, -.016), (.0195, .004), (.0130, .022), (.0098, .05), (.0082, L - .02), (.0105, L - .012), (.0105, L - .004), (.006, L)], 'purple', ant, rot=tilt, n=28); ball('bulb', .0245, 'cyan', ant, tip - base, 32)

    # ---- arms
    for s, side in ((-1, 'R'), (1, 'L')):
        sh = J['shoulder_' + side] = joint('shoulder_' + side, chest, (s * .163, 0, .185)); ball('shoulder_ball', .043, 'black', sh); cap = Blob((.056, .058, .054), 2.2).build('shoulder_cap', 'white', sh, 56, 24, .05, math.pi / 2); cap.rotation_euler = (0, s * .95, 0); cap.location = (s * .006, 0, 0)
        torus('shoulder_ring', .0555, .0075, 'purple', sh, (s * .006, 0, 0), (0, s * .95, 0))
        lathe('upper', [(.030, .0), (.0335, -.03), (.0335, -.085), (.030, -.10)], 'black', sh, (s * .008, 0, 0)); lathe('upper_ring', [(.0345, -.046), (.0395, -.050), (.0395, -.076), (.0345, -.080)], 'purple', sh, (s * .008, 0, 0))
        el = J['elbow_' + side] = joint('elbow_' + side, sh, (s * .008, 0, -.105)); ball('elbow_ball', .034, 'black', el)
        fore = Loft([(-.150, .038, .038), (-.142, .046, .046), (-.10, .0505, .0505), (-.05, .0475, .0475), (-.016, .043, .043), (-.006, .036, .036)], 2.15); fore.build('forearm', 'white', el, 64, 36); f = (0, 0, -.08)
        for ang, z, a, b in ((-math.pi / 2 - s * .55, -.062, .0165, .0225), (-math.pi / 2 + s * 1.05, -.105, .0135, .0185), (math.pi / 2, -.075, .016, .022)):
            sf = fore.front(ang, z); panel('oval_edge', sf, oval(a * 1.22, b * 1.2), .0035, 'deep', el, f, edge=.003); panel('oval', sf, oval(a, b), .0045, 'purple', el, f, edge=.004, dome=.003)
        torus('cuff', .0385, .0065, 'purple', el, (0, 0, -.152)); lathe('wrist_rod', [(.030, -.148), (.028, -.166)], 'black', el)
        hand = J['hand_' + side] = joint('hand_' + side, el, (0, 0, -.166)); palm = Blob((.0215, .034, .036), 2.8, (0, 0, -.034)).build('palm', 'purple', hand, 40, 24); panel('palm_light', Blob((.0215, .034, .036), 2.8, (0, 0, -.034)).patch((s * .0215, 0, 0)), oval(.013, .013), .002, 'deep', hand, (0, 0, -.034), edge=.002)
        # fingers point down at rest; the curl axis is Y because the palm faces the body
        for i, (fy, ln, rr) in enumerate(((-.0245, .030, .0098), (-.0005, .033, .0102), (.0235, .029, .0096))):
            a = J[f'finger{i}_{side}'] = joint(f'finger{i}_{side}', hand, (0, fy, -.062)); capsule('phalanx', rr, rr * .95, ln, 'purple', a); b = J[f'tip{i}_{side}'] = joint(f'tip{i}_{side}', a, (0, 0, -ln)); capsule('phalanx', rr * .95, rr * .84, ln * .72, 'purple', b)
        th = J['thumb_' + side] = joint('thumb_' + side, hand, (-s * .006, -.030, -.024), (-.85, 0, 0)); capsule('phalanx', .0104, .0098, .026, 'purple', th); t2 = J['thumbtip_' + side] = joint('thumbtip_' + side, th, (0, 0, -.026), (.45, 0, 0)); capsule('phalanx', .0098, .0085, .020, 'purple', t2)

    # ---- legs
    for s, side in ((-1, 'R'), (1, 'L')):
        hip = J['hip_' + side] = joint('hip_' + side, hips, (s * .084, 0, -.040)); ball('hip_ball', .052, 'black', hip); torus('hip_ring', .050, .0135, 'purple', hip, (s * .002, 0, -.030), tall=1.35)
        thigh = Loft([(-.150, .058, .060), (-.142, .064, .066), (-.10, .063, .066), (-.055, .057, .060), (-.044, .050, .052)], 2.2); thigh.build('thigh', 'white', hip, 64, 28); f = (0, 0, -.1)
        sf = thigh.front(-math.pi / 2 - (-s) * .55, -.098); panel('oval_edge', sf, oval(.0235, .031), .0035, 'deep', hip, f, edge=.003); panel('oval', sf, oval(.0190, .0262), .0048, 'blue', hip, f, edge=.004, dome=.004)
        knee = J['knee_' + side] = joint('knee_' + side, hip, (0, 0, -.152)); ball('knee_ball', .050, 'black', knee)
        shin = Loft([(-.135, .064, .066), (-.126, .0735, .076), (-.085, .0725, .075), (-.035, .0680, .070), (-.004, .0655, .0675), (.004, .058, .060)], 2.2); shin.build('shin', 'white', knee, 64, 30); f = (0, 0, -.07)
        for ang, z, a, b in ((-math.pi / 2 + s * 1.35, -.066, .0150, .0230), (-math.pi / 2 - s * 1.3, -.085, .0140, .0180)):
            sf = shin.front(ang, z); panel('oval_edge', sf, oval(a * 1.2, b * 1.2), .0035, 'deep', knee, f, edge=.003); panel('oval', sf, oval(a, b), .0045, 'purple', knee, f, edge=.004, dome=.003)
        ank = J['ankle_' + side] = joint('ankle_' + side, knee, (0, 0, -.150)); torus('ankle_ring', .064, .0145, 'purple', ank, (0, .006, .008), tall=1.25); lathe('ankle_rod', [(.055, .02), (.052, -.03)], 'black', ank, (0, .006, 0))
        z0 = -.098; dome = Blob((.094, .128, .098), 2.25); dome.build('boot', 'white', ank, 80, 30, .0, math.pi / 2).location = (0, -.026, z0 + .036)
        sole = Loft([(0, .088, .120), (.006, .098, .131), (.020, .1025, .1365), (.034, .1015, .1355), (.041, .096, .130)], 2.35); so = sole.build('sole', 'purple', ank, 88, 20); so.location = (0, -.026, z0)
        strip = []; nose = lambda a, b: sole.point(-math.pi / 2 + a, float(np.clip(.0375 + b, 0, .041))) + np.array([0, -.026, z0]); bead('boot_light', nose, [(a, 0) for a in np.linspace(-.95, .95, 40)], .0048, .0015, 'cyan', ank, (0, -.026, z0), closed=False)
        heel = joint('heel', ank, (0, .085, z0 + .045)); panel('heel_plate', dome.patch((0, .128, .03)), oval(.040, .026, 2.6), .004, 'purple', ank, (0, 0, 0)).location = (0, -.026, z0 + .036)
    return J


POSES = {  # angles in radians per joint: (x, y, z)
    'stand': dict(shoulder_R=(0, .30, 0), shoulder_L=(0, -.30, 0), elbow_R=(-.25, 0, 0), elbow_L=(-.25, 0, 0), curl_R=.35, curl_L=.35),
    'wave': dict(shoulder_R=(0, 2.25, 0), elbow_R=(0, .45, 0), hand_R=(0, 0, -1.5), shoulder_L=(0, -.34, 0), elbow_L=(-.3, 0, 0), curl_R=.02, curl_L=.4, head=(0, -.10, .06), hips=(0, .03, 0)),
    'point': dict(shoulder_L=(-.35, -1.28, 0), elbow_L=(-.10, -.28, 0), shoulder_R=(0, .30, 0), elbow_R=(-.30, 0, 0), curl_R=.45, curl_L=1.45, point_L=True, head=(0, .05, .28), hip_R=(0, .06, 0), hip_L=(0, -.07, 0)),
    'hide': dict(reach_R=((-.080, -.318, .436), (-1, -.1, -.5)), reach_L=((.080, -.318, .436), (1, -.1, -.5)), lift=(.030, -.050, .030), curl_R=.12, curl_L=.12, palm_R=1.45, palm_L=-1.45, neck=(.30, 0, 0)),
    'peek': dict(reach_R=((-.135, -.250, .330), (-1, -.1, -.5)), reach_L=((.080, -.318, .436), (1, -.1, -.5)), lift=(.030, -.050, .030), curl_R=.30, curl_L=.12, palm_R=1.2, palm_L=-1.45, neck=(.24, 0, .06), head=(0, .08, 0)),
    'watch': dict(reach_R=((-.050, -.205, .085), (-1, .1, -.7)), reach_L=((.050, -.215, .070), (1, .1, -.7)), curl_R=.8, curl_L=.8, palm_R=.5, palm_L=-.5, head=(.06, 0, 0)),
    'present': dict(shoulder_L=(-.45, -1.02, 0), elbow_L=(-.35, -.25, 0), hand_L=(0, 0, -1.1), curl_L=.10, shoulder_R=(0, .30, 0), elbow_R=(-.30, 0, 0), curl_R=.40, head=(0, .06, .20)),
    'cheer': dict(reach_R=((-.385, -.07, .400), (-1, 0, -.6)), reach_L=((.385, -.07, .400), (1, 0, -.6)), curl_R=1.3, curl_L=1.3, hip_R=(-.35, .10, 0), knee_R=(.6, 0, 0), head=(-.10, .06, 0)),
    'think': dict(reach_R=((-.070, -.262, .262), (-1, -.2, -1)), curl_R=.95, palm_R=.6, reach_L=((-.045, -.205, .055), (1, -.1, -.8)), curl_L=.55, head=(.02, .16, -.12)),
    'comfort': dict(shoulder_R=(-.65, .35, 0), shoulder_L=(-.65, -.35, 0), elbow_R=(-.75, .1, 0), elbow_L=(-.75, -.1, 0), hand_R=(0, 0, 1.2), hand_L=(0, 0, -1.2), curl_R=.15, curl_L=.15, head=(.14, .10, 0)),
}


def reach(J, side, target, pole, lift=(0, 0, 0)):
    s = -1 if side == 'R' else 1; A = Vector((s * (.163 + lift[0]), lift[1], .185 + lift[2])); J['shoulder_' + side].location = A; T = Vector(target); L1, L2 = .105, .232
    d = T - A; D = min(d.length, L1 + L2 - .004); u = d.normalized(); k = (L1 * L1 - L2 * L2 + D * D) / (2 * D); q = Vector(pole); q = (q - u * q.dot(u)).normalized(); E = A + u * k + q * math.sqrt(max(0, L1 * L1 - k * k)); T = A + u * D
    frame = lambda axis: (lambda z, x: Matrix((x, z.cross(x), z)).transposed())(-axis.normalized(), (Vector((1, 0, 0)) - axis.normalized() * axis.normalized().x).normalized())
    R1 = frame(E - A); R2 = frame(T - E); J['shoulder_' + side].rotation_euler = R1.to_euler(); J['elbow_' + side].rotation_euler = (R1.transposed() @ R2).to_euler()


def pose(J, name):
    wide = POSES[name].get('lift', (0, 0, 0))
    for s, side in ((-1, 'R'), (1, 'L')): J['hip_' + side].rotation_euler = (0, -s * .09, 0); J['ankle_' + side].rotation_euler = (0, s * .09, s * .16)
    for key, v in POSES[name].items():
        if key.startswith('curl_'):
            side = key[-1]; s = -1 if side == 'R' else 1
            for i in range(3):
                k = .05 if POSES[name].get('point_' + side) and i == 0 else v; J[f'finger{i}_{side}'].rotation_euler = (0, s * k, 0); J[f'tip{i}_{side}'].rotation_euler = (0, s * k * 1.15, 0)
        elif key.startswith('reach_'): reach(J, key[-1], *v, wide)
        elif key.startswith('palm_'): J['hand_' + key[-1]].rotation_euler = (0, 0, v)
        elif key.startswith('point_') or key == 'lift': pass
        else: J[key].rotation_euler = v


def studio(width, height, samples=160):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'
    s.cycles.device = 'GPU'; s.cycles.samples = samples; s.cycles.use_denoising = True; s.render.resolution_x, s.render.resolution_y = width, height; s.view_settings.view_transform = 'Khronos PBR Neutral'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.80, .88, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .32
    def area(at, size, power, color, look=(0, 0, .7)):
        l = bpy.data.lights.new('a', 'AREA'); l.energy = power; l.size = size; l.color = color; o = bpy.data.objects.new('a', l); s.collection.objects.link(o); o.location = at; o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    area((-2.2, -3.2, 3.4), 2.2, 85, (1, .96, .9)); area((3.2, -1.4, 2.2), 1.6, 45, (.6, .85, 1)); area((0, 3.2, 2.8), 2.4, 120, (.85, .75, 1)); area((0, -3, .4), 3, 8, (1, 1, 1))


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:]; mode, out = argv[0], argv[1]
    bpy.ops.wm.read_factory_settings(use_empty=True); materials()
    if mode == 'glb':
        import json
        Q = .42; J = build(['happy', 'joy', 'calm', 'think', 'wow', 'sad', 'proud', 'talk']); joints = {k: o for k, o in J.items() if k not in ('faces', 'visor', 'root')}; rest = {k: (o.location.copy(), o.rotation_euler.copy()) for k, o in joints.items()}
        def state(): return {k: ([round(v, 4) for v in (e.x, e.z, -e.y, e.w)] + ([round(v, 4) for v in (o.location.x, o.location.z, -o.location.y)] if (o.location - rest[k][0]).length > 1e-5 else [])) for k, o in joints.items() for e in [o.rotation_euler.to_quaternion()]}
        poses = {}
        for name in POSES:
            for k, o in joints.items(): o.location, o.rotation_euler = rest[k]
            pose(J, name); poses[name] = state()
        base = poses['stand']; poses = {n: {k: v for k, v in p.items() if n == 'stand' or v != base[k]} for n, p in poses.items()}
        for k, o in joints.items(): o.location, o.rotation_euler = rest[k]
        json.dump(poses, open(out.replace('.glb', '-poses.json'), 'w'), separators=(',', ':'))
        for parent in [o for o in bpy.data.objects if o.type == 'EMPTY']:  # one mesh per joint keeps the draw calls low
            kids = [o for o in parent.children if o.type == 'MESH']
            if len(kids) > 1:
                for o in kids: 
                    if o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
                with bpy.context.temp_override(active_object=kids[0], selected_editable_objects=kids, selected_objects=kids, object=kids[0]): bpy.ops.object.join()
                kids[0].name = parent.name + '_mesh'
        for i, o in enumerate(list(bpy.data.objects)):
            if o not in joints.values() and not o.name.startswith(('eyes_', 'mouth_')): o.name = f'part{i}'
        for k, o in joints.items(): o.name = 'J_' + k
        bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_apply=True, export_yup=True, export_texcoords=False)
    else:
        show = argv[2:] or ['wave:joy', 'point:happy', 'hide:calm', 'think:think', 'comfort:sad', 'cheer:proud']; gap = .78; n = len(show)
        for i, item in enumerate(show):
            p, mood = item.split(':'); J = build(mood, 'nexo' + str(i)); pose(J, p); J['root'].location = ((i - (n - 1) / 2) * gap, 0, 0); J['root'].rotation_euler = (0, 0, -.42 if p == 'point' else .12 if p != 'hide' else 0)
        studio(int(330 * n) if n > 1 else 1000, 720 if n > 1 else 1300); me = bpy.ops.mesh.primitive_plane_add(size=30); fl = bpy.context.active_object; material('floor', 'B9C4E6', .22); fl.data.materials.append(M['floor'])
        cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); bpy.context.scene.collection.objects.link(co); bpy.context.scene.camera = co
        wide = n * gap; aspect = bpy.context.scene.render.resolution_x / bpy.context.scene.render.resolution_y; cam.lens = 70; cam.sensor_width = 36; dist = (max(wide, 1.62 * aspect)) / 36 * 70
        co.location = (0, -dist, 1.0); co.rotation_euler = (Vector((0, 0, .72)) - co.location).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.render.filepath = out; bpy.ops.render.render(write_still=True)
    print('tris', sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
