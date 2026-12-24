# Organic creature builder (M5, "realistic" pass): one continuous smooth body grown from a skeleton graph with the
# Skin modifier, subdivided, voxel-remeshed and smoothed (no blocky parts), UV-unwrapped, skinned to an armature built
# from the same skeleton with automatic weights (the body bends like skin), and textured by baking procedural
# Cycles materials (fur pattern, fine bump, glowing cyber lines) into image textures that glTF can carry.
import bpy, bmesh, math, os
from mathutils import Vector, Matrix

def skin_body(name, nodes, voxel=0.006, smooth_iters=12, decimate_to=None, extra=()):
    """nodes: list of (key, (x,y,z), (rx, ry), parent_key); extra: sculpted meshes (head, ears…) fused into the body
    by the voxel remesh. Returns the smooth mesh object (world space)."""
    idx = {k: i for i, (k, *_r) in enumerate(nodes)}
    me = bpy.data.meshes.new(name)
    me.from_pydata([Vector(c) for _, c, _, _ in nodes], [(idx[p], idx[k]) for k, _, _, p in nodes if p], [])
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    sk = ob.modifiers.new('skin', 'SKIN'); sk.use_smooth_shade = True; sk.branch_smoothing = 0.6
    for i, (_, _, r, _) in enumerate(nodes): me.skin_vertices[0].data[i].radius = r
    me.skin_vertices[0].data[0].use_root = True
    sub = ob.modifiers.new('sub', 'SUBSURF'); sub.levels = 2; sub.render_levels = 2
    for m in list(ob.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    if len(ob.data.vertices) < len(nodes) * 8: raise RuntimeError(f'{name}: the skin modifier failed (try other radii)')
    if extra: ob = join_into(ob, list(extra))
    rm = ob.modifiers.new('remesh', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = voxel; rm.adaptivity = 0
    bpy.ops.object.modifier_apply(modifier=rm.name)
    sm = ob.modifiers.new('smooth', 'LAPLACIANSMOOTH'); sm.iterations = smooth_iters; sm.lambda_factor = 0.6; sm.use_volume_preserve = True
    bpy.ops.object.modifier_apply(modifier=sm.name)
    if decimate_to:
        n = len(ob.data.polygons) * 2
        if n > decimate_to:
            d = ob.modifiers.new('dec', 'DECIMATE'); d.ratio = decimate_to / n; bpy.ops.object.modifier_apply(modifier=d.name)
    bpy.ops.object.shade_smooth()
    return ob

def join_into(target, others):
    for o in others: o.select_set(True)
    target.select_set(True); bpy.context.view_layer.objects.active = target
    bpy.ops.object.join()
    return target

def unwrap(ob, margin=0.004):
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=margin)
    bpy.ops.object.mode_set(mode='OBJECT')

def bake_textures(ob, mat, size, out_dir, prefix, passes=('base', 'normal', 'emit', 'rough')):
    """bake the procedural material of `ob` into images; returns a new Principled material using them"""
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = 8; s.cycles.bake_type = 'DIFFUSE'
    nt = mat.node_tree; os.makedirs(out_dir, exist_ok=True)
    imgs = {}
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    for p in passes:
        img = bpy.data.images.new(f'{prefix}_{p}', size, size, alpha=False, float_buffer=False)
        if p == 'normal': img.colorspace_settings.name = 'Non-Color'
        if p == 'rough': img.colorspace_settings.name = 'Non-Color'
        tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = img; nt.nodes.active = tex
        bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
        if p == 'base':
            s.render.bake.use_pass_direct = False; s.render.bake.use_pass_indirect = False; s.render.bake.use_pass_color = True
            bpy.ops.object.bake(type='DIFFUSE', margin=8)
        elif p == 'normal': bpy.ops.object.bake(type='NORMAL', margin=8)
        elif p == 'emit': bpy.ops.object.bake(type='EMIT', margin=8)
        elif p == 'rough': bpy.ops.object.bake(type='ROUGHNESS', margin=8)
        img.filepath_raw = os.path.join(out_dir, f'{prefix}_{p}.png'); img.file_format = 'PNG'; img.save()
        imgs[p] = img; nt.nodes.remove(tex)
    # final glTF-friendly material
    m = bpy.data.materials.new(mat.name); m.use_nodes = True
    n = m.node_tree.nodes; l = m.node_tree.links; b = n['Principled BSDF']
    t = n.new('ShaderNodeTexImage'); t.image = imgs['base']; l.new(t.outputs['Color'], b.inputs['Base Color'])
    if 'rough' in imgs:
        t = n.new('ShaderNodeTexImage'); t.image = imgs['rough']; l.new(t.outputs['Color'], b.inputs['Roughness'])
    if 'normal' in imgs:
        t = n.new('ShaderNodeTexImage'); t.image = imgs['normal']; nm = n.new('ShaderNodeNormalMap'); l.new(t.outputs['Color'], nm.inputs['Color']); l.new(nm.outputs['Normal'], b.inputs['Normal'])
    if 'emit' in imgs:
        t = n.new('ShaderNodeTexImage'); t.image = imgs['emit']; l.new(t.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.0
    b.inputs['Coat Weight'].default_value = mat.node_tree.nodes[bsdf.name].inputs['Coat Weight'].default_value
    b.inputs['Metallic'].default_value = mat.node_tree.nodes[bsdf.name].inputs['Metallic'].default_value
    ob.data.materials.clear(); ob.data.materials.append(m)
    m.name = mat.name.replace('_proc', '')
    return m

def rig_from_skeleton(name, nodes, chains, extra=()):
    """chains: list of node-key sequences; each consecutive pair becomes a bone named after the child node.
    extra: (bone, head, tail, parent) tuples. The first chain's first bone gets parent 'root'."""
    pos = {k: Vector(c) for k, c, _, _ in nodes}
    ad = bpy.data.armatures.new(name); arm = bpy.data.objects.new(name, ad); bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
    eb = ad.edit_bones; root = eb.new('root'); root.head = (0, 0, 0); root.tail = (0, 0, 0.1)
    made = {'root': root}
    for chain in chains:
        for a, b in zip(chain, chain[1:]):
            bn = eb.new(b); bn.head = pos[a]; bn.tail = pos[b]
            par = made.get(a)
            bn.parent = par if par else made['root']
            bn.use_connect = False
            made[b] = bn
    for n, h, t, p in extra:
        bn = eb.new(n); bn.head = h; bn.tail = t; bn.parent = made.get(p, made['root']); made[n] = bn
    bpy.ops.object.mode_set(mode='OBJECT')
    return arm

def skin_to(ob, arm):
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')

def node_mat(name, build):
    """procedural material for baking: build(nodes, links, bsdf, coord) wires the shader"""
    m = bpy.data.materials.new(name + '_proc'); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; tc = nt.nodes.new('ShaderNodeTexCoord')
    build(nt.nodes, nt.links, b, tc)
    return m


def _g(d, c, w):
    """gaussian bump around direction c (unit sphere coordinates)"""
    return math.exp(-((d.x - c[0]) ** 2 + (d.y - c[1]) ** 2 + (d.z - c[2]) ** 2) / (w * w))

def sculpt_head(name, center, radii, feats, res=(96, 64), pitch=0.0):
    """Parametric animal head: a dense sphere whose radius is shaped per direction.
    radii: (rx, ry_front, rz); feats: list of (kind, direction(x,y,z), width, amount) where kind 'bump' adds
    amount*radius along the normal, 'pull' moves vertices along -Y (muzzle), 'flat' presses towards the centre.
    The head faces -Y. pitch tilts the head (degrees, + looks down)."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=res[0], ring_count=res[1], radius=1, location=(0, 0, 0))
    ob = bpy.context.active_object; ob.name = name
    rx, ry, rz = radii
    for v in ob.data.vertices:
        d = v.co.normalized(); p = Vector((d.x * rx, d.y * ry, d.z * rz))
        for kind, c, w, a in feats:
            g = _g(d, c, w)
            if kind == 'bump': p += d * (a * g * ry)
            elif kind == 'pull': p += Vector((0, -a * g, 0))
            elif kind == 'lift': p += Vector((0, 0, a * g))
            elif kind == 'widen': p += Vector((math.copysign(a * g, d.x), 0, 0))
        v.co = p
    ob.rotation_euler = (math.radians(-pitch), 0, 0); ob.location = center
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.shade_smooth()
    return ob
