# v59: facial expressions for the four heroes. None of the shipped rigs has shape keys, so they are built here as
# displacement fields on the rest-pose geometry (world space), per hero, from measured landmarks:
#   blink      both eyes closed — anime eye decals fold onto a soft lash line; Yuna's real upper lids come down
#   eye_smile  the lower lids rise into happy, crescent eyes
#   smile      mouth corners up and out, cheeks lift
#   determined effort: brows pulled down to the nose, a slight squint, lips pressed
#   brow_up    brows raised (friendly / surprised)
# Landmarks come from tools/blender/opening/face_probe2.py (rest pose, Blender world, the faces look toward −Y).
import math
from mathutils import Vector as V

def _clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def _smooth(x): x = _clamp(x); return x * x * (3 - 2 * x)
def _g(d2, s): return math.exp(-d2 / (2 * s * s))

# eyes: centre x per side is found from the eye geometry; z centre, half height, half width given or measured
HEROES = {
    'kai':  dict(face='Object_624', xmid=0.001, eyes=dict(meshes=('Object_621', 'Object_622', 'Object_623', 'Object_625', 'Object_628', 'Object_629')),
                 lash=('Object_621',), mouth=(1.6195, 0.0105), brows=(), smile=(1.9, 1.0)),
    'aiko': dict(face='Object_191', xmid=0.0163, eyes=dict(box_mesh='Object_185', bones=('+EyeBone L A02', '+EyeBone R A02')),
                 lash=(), mouth=(1.5695, 0.0100), brows=(), smile=(1.7, 1.0), soft_top=1.0),
    'ren':  dict(face='face_New_Material_0', xmid=0.0, eyes=dict(meshes=('bai_2_bai_2Mat_0', 'eye__eye_Mat_0', 'eye_eyeMat_0',
                 'eye_hi_New_Material_Variant_0', 'jie_New_Material_0', 'white_New_Material_Variant_0'), extra_290=True),
                 lash=('jie_New_Material_0',), mouth=(1.6240, 0.0180), brows=('mei_New_Material_0',),
                 mouth_parts=('lip_New_Material_0', 'kou_New_Material_1_0', 'teeth_New_Material_1_0', 'she_New_Material_0'),
                 push_back=(('eye_eyeMat_0', .001),)),
    'yuna': dict(face='Object_15', xmid=-0.0357, eyes=dict(meshes=('Object_23',), lids=True), lash=('Object_21',),
                 mouth=(1.5410, 0.0205), brows=('Object_17',), mouth_parts=('Object_19',), smile=(.55, .62)),
}

def _base(n): return n.rsplit('.', 1)[0] if n[-4:-3] == '.' and n[-3:].isdigit() else n

class Face:
    def __init__(self, hero, objects):
        self.hero = hero; self.cfg = HEROES[hero]
        self.obj = {_base(o.name): o for o in objects if o.type == 'MESH'}
        self.keys = {}          # key name → list of shape key blocks
        self.fields = {}        # object name → {key: [world deltas]}

    # ---------------------------------------------------------------- helpers
    def world(self, o): return [o.matrix_world @ v.co for v in o.data.vertices]
    def mesh(self, n):
        o = self.obj.get(n)
        if o is None: print('FACE missing', self.hero, n)
        return o
    def eye_meshes(self):
        e = self.cfg['eyes']; out = [self.mesh(n) for n in e.get('meshes', ())]
        if e.get('extra_290'):   # Ren: two unnamed 290-vertex eye layers behind the iris
            out += [o for n, o in self.obj.items() if len(o.data.vertices) == 290 and o not in out
                    and 1.67 < min((o.matrix_world @ V(c)).z for c in o.bound_box) < 1.69]
        return [o for o in out if o]

    def measure(self):
        c = self.cfg; xm = c['xmid']; eyes = {}
        if 'box_mesh' in c['eyes']:   # Aiko: eyes live inside the hair/atlas mesh, weighted to the eye bones
            o = self.mesh(c['eyes']['box_mesh']); gi = {g.index: g.name for g in o.vertex_groups}
            for side, bone in zip((1, -1), c['eyes']['bones']):
                ps = [o.matrix_world @ v.co for v in o.data.vertices
                      if any(gi[g.group].startswith(bone) and g.weight > .5 for g in v.groups)]
                lo = V((min(p.x for p in ps), min(p.y for p in ps), min(p.z for p in ps))); hi = V((max(p.x for p in ps), max(p.y for p in ps), max(p.z for p in ps)))
                eyes[side] = dict(xc=(lo.x + hi.x) / 2, zc=(lo.z + hi.z) / 2, hw=(hi.x - lo.x) / 2 * 1.35, hh=(hi.z - lo.z) / 2 * 1.3, yf=lo.y)
        else:
            ps = [p for o in self.eye_meshes() for p in self.world(o)]
            for side in (1, -1):
                q = [p for p in ps if (p.x - xm) * side > 0]
                lo = V((min(p.x for p in q), min(p.y for p in q), min(p.z for p in q))); hi = V((max(p.x for p in q), max(p.y for p in q), max(p.z for p in q)))
                eyes[side] = dict(xc=(lo.x + hi.x) / 2, zc=(lo.z + hi.z) / 2, hw=(hi.x - lo.x) / 2, hh=(hi.z - lo.z) / 2, yf=lo.y)
        self.eyes = eyes
        if c['eyes'].get('lids'):   # Yuna: where the upper-lid margin sits above the eye centre (lowest skin above the iris)
            for e in eyes.values():
                # measured on the neutral close-up: the lid margin crosses the iris 0.6·hh above its centre
                e['hm'] = .6 * e['hh']
        for s, e in eyes.items(): print('FACE eye', self.hero, s, {k: round(v, 4) for k, v in e.items()})

    # ---------------------------------------------------------------- the fields
    def side_of(self, p): return 1 if p.x - self.cfg['xmid'] > 0 else -1
    def eye_close_z(self, e, x, happy=False):
        u = _clamp(abs(x - e['xc']) / max(e['hw'], 1e-4))
        if happy: return e['zc'] - .15 * e['hh'] + .45 * e['hh'] * (1 - u * u)     # «^» crescent
        return e['zc'] - .3 * e['hh'] - .18 * e['hh'] * (1 - u * u)                # relaxed lash line, drooping a little

    def f_blink_part(self, p, w=1.0):
        e = self.eyes[self.side_of(p)]; zt = self.eye_close_z(e, p.x)
        return V((0, 0, (zt + (p.z - e['zc']) * .04 - p.z) * w))
    def f_eye_smile_part(self, p, w=1.0):
        e = self.eyes[self.side_of(p)]
        if p.z > e['zc'] + .2 * e['hh']: return V((0, 0, -(p.z - e['zc'] - .2 * e['hh']) * .25 * w))   # upper lid relaxes a touch
        zt = self.eye_close_z(e, p.x, happy=True)                                                 # lower lid rises to the crescent
        return V((0, 0, (max(p.z, zt - (e['zc'] - p.z) * .05) - p.z) * w * .92))
    def f_wide(self, p, w=1.0):
        e = self.eyes[self.side_of(p)]
        return V((0, 0, (p.z - e['zc']) * .14 * w))

    def in_eye_box(self, p, e, grow=1.0, top=None, layer=None):
        u = abs(p.x - e['xc']) / (e['hw'] * grow); v = abs(p.z - e['zc']) / (e['hh'] * grow * 1.15)
        w = (1 - _smooth((u - .85) / .3)) * (1 - _smooth((v - .85) / .3)) * (1 if p.y < e['yf'] + .012 else 0)
        if top is not None: w *= 1 - _smooth((p.z - (e['zc'] + top * e['hh'])) / (.3 * e['hh']))   # keep the brow where it is
        if layer is not None and p.y < e['yf'] - layer: w = 0                                       # hair strands in front stay
        return w

    def f_lid(self, p, close=1.0, lash=False):
        # Yuna: the upper lid slides over the eyeball — rotate it about the ball's centre (no penetration). Per column x the
        # angle takes the margin from where it is open to the closed lash line, so the corners stay fixed and the lid
        # keeps its almond shape; skin above follows with the same arc length, fading out toward the brow (no folds).
        e = self.eyes[self.side_of(p)]; r = e['hh']
        cy = e['yf'] + r * .95
        if p.y > cy + .002: return V((0, 0, 0))
        u = (p.x - e['xc']) / e['hw']
        if abs(u) >= 1.3: return V((0, 0, 0))
        k = math.sqrt(max(0.0, 1 - u * u)); rm = 1.05 * r
        z_open = e['hm'] * k; z_shut = -.45 * r * k
        if p.z - e['zc'] < (-.35 * r if lash else z_open - .25 * r): return V((0, 0, 0))
        above = (p.z - e['zc']) - z_open
        if above > 0 and not lash:   # the skin above spreads the pull wider and further up: no cup-shaped crease
            kw = math.sqrt(max(0.0, 1 - (u / 1.3) ** 2)); b = _smooth(above / (.6 * r)); k = k * (1 - b) + kw * b
            z_open = e['hm'] * k; z_shut = -.45 * r * k
        elif abs(u) >= 1: return V((0, 0, 0))
        wz = 1.0 if (lash or above <= 0) else 1 - _smooth(above / (2.4 * r))
        c = V((p.x, cy, e['zc'])); d = p - c
        dl = max(math.hypot(d.y, d.z), 1e-6)
        arc = 1.0 if lash else min(1.0, rm / dl)
        th = (math.asin(_clamp(z_open / rm, -1, 1)) - math.asin(_clamp(z_shut / rm, -1, 1))) * close * wz * arc
        rot = V((0, d.y * math.cos(th) - d.z * math.sin(th), d.y * math.sin(th) + d.z * math.cos(th)))
        return (c + rot) - p

    def f_smile(self, p, amp=1.0):
        zm, w = self.cfg['mouth']; xm = self.cfg['xmid']; dx = p.x - xm; s = 1 if dx > 0 else -1
        k, sk = self.cfg.get('smile', (1.0, 1.0)); amp *= k
        yfront = min(e['yf'] for e in self.eyes.values())
        if p.y > yfront + .06: return V((0, 0, 0))
        corner = _g((abs(dx) - w) ** 2 + ((p.z - zm) * 1.1) ** 2, w * .85 * sk)
        cheek = _g((abs(dx) - 2.3 * w) ** 2 + (p.z - zm - 2.2 * w) ** 2, w * 1.3 * sk)
        lip = _g(dx * dx * .3 + (p.z - zm) ** 2, w * .7)
        return V((s * .2 * w * corner, -.12 * w * cheek, .34 * w * corner + .14 * w * cheek - .03 * w * lip)) * amp
    def f_press(self, p, amp=1.0):   # determined: corners slightly down and in
        zm, w = self.cfg['mouth']; xm = self.cfg['xmid']; dx = p.x - xm; s = 1 if dx > 0 else -1
        corner = _g((abs(dx) - w) ** 2 + (p.z - zm) ** 2, w * .8)
        return V((-s * .1 * w * corner, 0, -.14 * w * corner)) * amp
    def f_brow(self, p, up=1.0, inner=0.0):
        e = self.eyes[self.side_of(p)]
        inn = _clamp(1 - abs(p.x - self.cfg['xmid']) / (e['hw'] * 2.2))   # 1 at the inner end
        return V((0, 0, .0045 * up + .004 * inner * inn))

    # ---------------------------------------------------------------- build the shape keys
    def add(self, o, key, deltas):
        if not o.data.shape_keys: o.shape_key_add(name='Basis', from_mix=False)
        k = o.data.shape_keys.key_blocks.get(key) or o.shape_key_add(name=key, from_mix=False)
        inv = o.matrix_world.inverted().to_3x3()
        moved = 0
        for v, d in zip(o.data.vertices, deltas):
            if d.length_squared > 1e-12: k.data[v.index].co = v.co + inv @ d; moved += 1
        k.value = 0.0; self.keys.setdefault(key, []).append(k)
        return moved

    def fix_layers(self):
        # Ren: the plain white eye layer (eye_eyeMat_0) sits exactly on the iris layer (eye_hi_…) — coincident faces, so
        # from some angles the white wins and the iris vanishes. Set it 1 mm behind the iris.
        for n, back in self.cfg.get('push_back', ()):
            o = self.mesh(n)
            if not o: continue
            inv = o.matrix_world.inverted().to_3x3(); d = inv @ V((0, back, 0))
            for v in o.data.vertices: v.co += d
            print('FACE layer moved back', self.hero, n, back)

    def build(self):
        self.fix_layers()
        self.measure(); c = self.cfg; acc = {}                # object → key → deltas
        def put(o, key, ds):
            cur = acc.setdefault(o, {}).get(key)
            acc[o][key] = ds if cur is None else [x + y for x, y in zip(cur, ds)]
        lids = c['eyes'].get('lids')
        face = self.mesh(c['face'])
        eye_objs = self.eye_meshes()
        # anime: the eye decals AND the eye drawing on the face / atlas texture fold to a lash line
        soft = [face] + ([self.mesh(c['eyes']['box_mesh'])] if 'box_mesh' in c['eyes'] else [])
        if not lids:
            for o in eye_objs:
                ps = self.world(o)
                put(o, 'blink', [self.f_blink_part(p) for p in ps])
                put(o, 'eye_smile', [self.f_eye_smile_part(p) for p in ps])
                put(o, 'determined', [self.f_eye_smile_part(p, .22) for p in ps])
            top = c.get('soft_top')
            for o in eye_objs:   # surprise: anime eyes open wider (Kai and Aiko have no brow mesh to lift)
                ps = self.world(o); put(o, 'brow_up', [self.f_wide(p) for p in ps])
            for o in soft:
                lay = .006 if o is not face else None
                ps = self.world(o); ws = [self.in_eye_box(p, self.eyes[self.side_of(p)], 1.12, top, lay) for p in ps]
                put(o, 'blink', [self.f_blink_part(p, w) for p, w in zip(ps, ws)])
                put(o, 'eye_smile', [self.f_eye_smile_part(p, w) for p, w in zip(ps, ws)])
                put(o, 'determined', [self.f_eye_smile_part(p, w * .22) for p, w in zip(ps, ws)])
                put(o, 'brow_up', [self.f_wide(p, w) for p, w in zip(ps, ws)])
        else:
            for n in (c['face'],) + tuple(c['lash']):
                o = self.mesh(n); ps = self.world(o); lash = n != c['face']
                put(o, 'blink', [self.f_lid(p, 1.0, lash) for p in ps])
                put(o, 'eye_smile', [self.f_lid(p, .28, lash) for p in ps])
                put(o, 'determined', [self.f_lid(p, .18, lash) for p in ps])
        ps = self.world(face)
        put(face, 'smile', [self.f_smile(p) for p in ps])
        put(face, 'eye_smile', [self.f_smile(p, .35) for p in ps])
        put(face, 'determined', [self.f_press(p) for p in ps])
        for n in c.get('mouth_parts', ()):
            o = self.mesh(n)
            if not o: continue
            q = self.world(o); put(o, 'smile', [self.f_smile(p) for p in q]); put(o, 'eye_smile', [self.f_smile(p, .35) for p in q])
            put(o, 'determined', [self.f_press(p) for p in q])
        for n in c['brows']:
            o = self.mesh(n)
            if not o: continue
            q = self.world(o)
            put(o, 'brow_up', [self.f_brow(p, 1.0) for p in q])
            put(o, 'determined', [self.f_brow(p, -.35, -1.0) for p in q])
        report = {}
        for o, keys in acc.items():
            for key, ds in keys.items(): report[key] = report.get(key, 0) + self.add(o, key, ds)
        print('FACE built', self.hero, report)
        return self

    def set(self, **w):
        for key, blocks in self.keys.items():
            for k in blocks: k.value = _clamp(w.get(key, 0.0))
