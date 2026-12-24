# v59 prompt §2 «secondary motion»: hair, skirts, coat tails and sleeve flaps follow the body with inertia.
# Each free bone (weighted, not driven by the mocap) is a damped spring on its tip point:
#   a = k·(target − p) − c·(v − v_target) − drag·v,   k = (2πf)², c = 2ζ·2πf
# integrated at SUB× the film rate, its length kept, its swing limited to a cone around the animated pose and pushed
# out of capsule colliders on the legs/hips (no skirt through the thighs). The result is stored per film frame as each
# bone's local rotation; the renderer's sub-frames (motion blur) slerp between neighbours.
#
# The chain is evaluated analytically (pose = parent_pose · rest_rel · basis), so one depsgraph update per frame is
# enough; validate() checks that formula against Blender's own evaluation for every simulated bone.
import math, re
from mathutils import Vector as V, Matrix, Quaternion as Q

SUB = 6                                   # substeps per 120 fps frame → 720 Hz
KIND = {                                   # natural frequency (Hz), damping ratio, cone limit (deg), air drag (1/s)
    'hair':   (2.8, .40, 24, .3),
    'skirt':  (1.9, .38, 30, .25),
    'coat':   (1.7, .40, 28, .25),
    'sleeve': (3.2, .45, 24, .25),
}
SKIP = re.compile(r'finger|thumb|twist|eye|tongue|tooth|toe|legadjust|clavicle|shoulder|neck|spine|chest|wrist|hand|'
                  r'breast|pelvis|thigh|calf|knee|foot|head|upperarm|forearm|elbow|arm_|leg_|_end', re.I)

class Springs:
    def __init__(self, hero, arm, animated, colliders=()):
        self.hero = hero; self.arm = arm; self.bones = []; self.state = {}; self.frames = {}
        bs = arm.data.bones
        weighted = set()
        for o in arm.children_recursive:
            if o.type != 'MESH': continue
            gi = {g.index: g.name for g in o.vertex_groups}
            for v in o.data.vertices:
                for g in v.groups:
                    if g.weight > .02: weighted.add(gi[g.group])
        def kind_of(n):
            l = n.lower()
            if 'hair' in l: return 'hair'
            if 'sleeve' in l: return 'sleeve'
            if 'skirt' in l: return 'skirt'
            for a in bs[n].parent_recursive:
                al = a.name.lower()
                if 'head' in al: return 'hair'
                if re.search('forearm|elbow|upperarm|wrist', al): return 'sleeve'
            return 'coat'
        sel = []; passthru = set()
        for b in bs:   # parents come before children in bone order
            n = b.name
            if 'scaleCompensation' in n and b.parent and b.parent.name in {x.name for x in sel}:
                sel.append(b); passthru.add(n); continue      # Yuna: the hair chain runs through these helper joints
            if n in animated and hero != 'yuna': continue
            if hero == 'yuna' and 'hair' not in n.lower(): continue
            if n not in weighted or SKIP.search(n) or 'scaleCompensation' in n: continue
            if hero == 'kai' and not (re.search(r'hair|front|back', n, re.I) or re.search(r'[^\x00-\x7f]', n)): continue
            if hero == 'kai' and n.startswith('Skirt_'): continue   # Kai's 21-joint hem rings are a cloth-sim rig: as springs they shred
            sel.append(b)
        names = {b.name for b in sel}
        for b in sel:
            p = b.parent
            if b.name in passthru:
                self.bones.append(dict(name=b.name, parent=p.name, sim_parent=True, rest_rel=p.matrix_local.inverted() @ b.matrix_local,
                                       tip=V((0, b.length, 0)), passthru=True, kind='pass'))
                continue
            tipb = next((c for c in b.children), None)
            if tipb is not None and 'scaleCompensation' in tipb.name and tipb.children: tipb = tipb.children[0]   # tip = next real joint
            tip = (b.matrix_local.inverted() @ tipb.matrix_local).translation if tipb else V((0, b.length, 0))
            if tip.length < 1e-6: continue
            f, z, cone, drag = KIND[kind_of(b.name)]
            if b.name.lower().endswith(('_023',)) and hero == 'kai': continue   # Kai's coat root rides the hips
            # the spring acts on the tip position, so a short joint would swing far for the same lag: keep the
            # angular stiffness the same for every joint length (k ∝ 1/length; ζ unchanged)
            Lw = (arm.matrix_world.to_3x3() @ tip).length
            w = 2 * math.pi * f * math.sqrt(max(1.0, min(6.0, .12 / max(Lw, 1e-4))))
            self.bones.append(dict(name=b.name, parent=p.name if p else None, sim_parent=(p.name in names) if p else False,
                                   rest_rel=(p.matrix_local.inverted() @ b.matrix_local) if p else b.matrix_local.copy(),
                                   tip=tip, k=w * w, c=2 * z * w, cone=math.radians(cone), drag=drag, kind=kind_of(b.name)))
        names = {d['name'] for d in self.bones}; depth = {}
        for d in self.bones:
            d['sim_parent'] = d['parent'] in names
            depth[d['name']] = depth.get(d['parent'], 0) + 1 if d['sim_parent'] else 1
            if 'cone' in d: d['cone'] /= 1 + .15 * (depth[d['name']] - 1)   # long chains bend as a whole, not curl
        self.tip_err = 0.0
        self.colliders = colliders   # [(bone_a, bone_b, radius)] — capsules between two bones' heads (world)
        self.prev_roots = None
        print('SPRINGS det', hero, round(arm.matrix_world.determinant(), 6))
        print('SPRINGS', hero, len(self.bones), {k: sum(1 for d in self.bones if d['kind'] == k) for k in list(KIND) + ['pass']})

    # ---------------------------------------------------------------- inputs from Blender's evaluation
    def snapshot(self):
        A = self.arm.matrix_world.copy(); pb = self.arm.pose.bones
        roots = {}
        for d in self.bones:
            if not d['sim_parent'] and d['parent'] and d['parent'] not in roots: roots[d['parent']] = A @ pb[d['parent']].matrix
        basis = {d['name']: pb[d['name']].matrix_basis.copy() for d in self.bones}
        caps = [((A @ pb[a].head), (A @ pb[b].head), r) for a, b, r in self.colliders]   # radius in metres
        return roots, basis, caps

    @staticmethod
    def _lerp_m(m0, m1, u):
        l0, r0, s0 = m0.decompose(); l1, r1, s1 = m1.decompose()
        return Matrix.LocRotScale(l0.lerp(l1, u), r0.slerp(r1, u), s0.lerp(s1, u))

    def _chain(self, roots, basis, dt, caps, init=False):
        W = {}; out = {}
        for d in self.bones:
            Wp = W[d['parent']] if d['sim_parent'] else roots[d['parent']]
            Wa = Wp @ d['rest_rel'] @ basis[d['name']]
            if d.get('passthru'): W[d['name']] = Wa; continue
            H = Wa.translation; T = Wa @ d['tip']
            st = self.state.get(d['name'])
            if init or st is None:
                st = self.state[d['name']] = dict(p=T.copy(), v=V(), t=T.copy())
            def _d(q, a0, b0):
                ab = b0 - a0; u = max(0.0, min(1.0, (q - a0).dot(ab) / max(ab.length_squared, 1e-12))); return (q - (a0 + ab * u)).length
            # cloth the animation already puts closer to a leg than r keeps that clearance (tip and midpoint), no more
            clr = [{f: min(r, .95 * _d(H + (T - H) * f, a0, b0)) for f in (1.0, .5)} for a0, b0, r in caps]
            vt = (T - st['t']) / dt if dt > 0 else V()
            p0 = st['p'].copy()
            if dt > 0:
                a = (T - st['p']) * d['k'] - (st['v'] - vt) * d['c'] - st['v'] * d['drag']
                st['v'] = st['v'] + a * dt; st['p'] = st['p'] + st['v'] * dt
            L = (T - H).length; rd = (T - H).normalized(); dv = st['p'] - H
            dn = dv.normalized() if dv.length > 1e-9 else rd
            ang = rd.angle(dn, 0.0)
            if ang > d['cone']:   # swing limit: rotate back onto the cone
                axis = rd.cross(dn)
                if axis.length > 1e-9: dn = Q(axis.normalized(), d['cone']) @ rd
            p = H + dn * L
            for (a0, b0, _), rr in zip(caps, clr):   # capsule push-out: tip and midpoint stay outside the legs
                for frac in (1.0, .5):
                    r = rr[frac]
                    q = H + (p - H) * frac; ab = b0 - a0
                    u = max(0.0, min(1.0, (q - a0).dot(ab) / max(ab.length_squared, 1e-12))); c = a0 + ab * u
                    off = q - c
                    if off.length < r:
                        q2 = c + (off.normalized() if off.length > 1e-9 else rd) * r
                        p = H + ((q2 - H) / frac).normalized() * L
            dn = (p - H).normalized()   # the cone wins over a collision (a deep push would fold the cloth over)
            if rd.angle(dn, 0.0) > d['cone'] * 1.25:
                axis = rd.cross(dn)
                if axis.length > 1e-9: p = H + (Q(axis.normalized(), d['cone'] * 1.25) @ rd) * L
            st['p'] = p
            if dt > 0: st['v'] = (p - p0) / dt
            st['t'] = T.copy()
            qw = (T - H).rotation_difference(p - H)
            R = Wa.to_3x3().normalized().to_quaternion()
            ql = R.inverted() @ qw @ R
            b = basis[d['name']].to_quaternion() @ ql
            W[d['name']] = Wp @ d['rest_rel'] @ b.to_matrix().to_4x4()
            self.tip_err = max(self.tip_err, ((W[d['name']] @ d['tip']) - p).length)
            out[d['name']] = b
        return out

    def step(self, fr, fps, init=False):
        """call after the film frame `fr` has been posed and evaluated"""
        roots, basis, caps = self.snapshot()
        if init or self.prev_roots is None:
            for _ in range(240): q = self._chain(roots, basis, 1 / (fps * SUB), caps, init=(_ == 0))   # settle 0.33 s
        else:
            r0, b0, c0 = self.prev_roots
            for k in range(1, SUB + 1):
                u = k / SUB
                rr = {n: self._lerp_m(r0[n], roots[n], u) for n in roots}
                bb = {n: b0[n].to_quaternion().slerp(basis[n].to_quaternion(), u).to_matrix().to_4x4() for n in basis}
                cc = [(a0.lerp(a1, u), e0.lerp(e1, u), r) for (a0, e0, r), (a1, e1, _) in zip(c0, caps)]
                q = self._chain(rr, bb, 1 / (fps * SUB), cc)
        self.prev_roots = (roots, basis, caps)
        self.frames[fr] = q

    def apply(self, ft):
        """set the stored rotations for film time ft (frame number, may be fractional)"""
        f0 = int(math.floor(ft)); u = ft - f0
        a = self.frames.get(f0); b = self.frames.get(f0 + 1, a)
        if a is None: return
        pb = self.arm.pose.bones
        for n, qa in a.items():
            pb[n].rotation_quaternion = qa.slerp(b[n], u) if u > 1e-6 else qa

    def validate(self):
        """analytic chain (with the animated basis) vs Blender's evaluation — worst tip error in metres"""
        roots, basis, caps = self.snapshot(); A = self.arm.matrix_world; pb = self.arm.pose.bones
        W = {}; worst = (0.0, None)
        for d in self.bones:
            Wp = W[d['parent']] if d['sim_parent'] else roots[d['parent']]
            Wa = Wp @ d['rest_rel'] @ basis[d['name']]; W[d['name']] = Wa
            if d.get('passthru'): continue
            ev = A @ pb[d['name']].matrix
            e = ((Wa @ d['tip']) - (ev @ d['tip'])).length + (Wa.translation - ev.translation).length
            if e > worst[0]: worst = (e, d['name'])
        print('SPRINGS validate', self.hero, 'worst', round(worst[0], 5), worst[1])
        return worst[0]
