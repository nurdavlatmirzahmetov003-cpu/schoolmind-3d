# Hard-surface helpers for weapons, armour and items (M5): every part gets rounded bevels and weighted normals so
# surfaces read as machined/moulded parts (no blocky "lego" boxes); panel seams are real chamfered grooves.
import bpy, bmesh, math, os
from mathutils import Vector as V

def _apply(o, *mods):
    bpy.context.view_layer.objects.active = o
    for name in mods: bpy.ops.object.modifier_apply(modifier=name)

def shade(o, bevel=0.0, segments=3, subdiv=0, angle=40):
    """bevel the hard edges, optionally subdivide, then weighted normals for crisp-but-soft shading"""
    if bevel:
        b = o.modifiers.new('bv', 'BEVEL'); b.width = bevel; b.segments = segments; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(angle); b.harden_normals = True
        _apply(o, 'bv')
    if subdiv:
        s = o.modifiers.new('sd', 'SUBSURF'); s.levels = subdiv; _apply(o, 'sd')
    bpy.context.view_layer.objects.active = o; bpy.ops.object.shade_smooth()
    w = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); w.keep_sharp = True; _apply(o, 'wn')
    return o

def block(name, size, loc, m, bevel=0.004, rot=(0, 0, 0), taper=None):
    """rounded box; taper=(sx, sz) scales the +Y end (gun shapes narrow towards the muzzle)"""
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0))
    o = bpy.context.active_object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if taper:
        for v in o.data.vertices:
            if v.co.y > 0: v.co.x *= taper[0]; v.co.z *= taper[1]
    o.rotation_euler = rot; o.location = loc; bpy.ops.object.transform_apply(location=True, rotation=True)
    o.data.materials.append(m)
    return shade(o, bevel)

def tube(name, r, length, loc, m, axis='Y', verts=32, bevel=0.002, r2=None, hollow=0.0):
    rot = {'Y': (math.radians(90), 0, 0), 'X': (0, math.radians(90), 0), 'Z': (0, 0, 0)}[axis]
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=length, location=loc, rotation=rot)
    else: bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=length, location=loc, rotation=rot)
    o = bpy.context.active_object; o.name = name; bpy.ops.object.transform_apply(location=False, rotation=True)
    if hollow:
        bm = bmesh.new(); bm.from_mesh(o.data)
        caps = [f for f in bm.faces if len(f.verts) > 4]
        bmesh.ops.inset_region(bm, faces=caps, thickness=hollow, depth=0); bmesh.ops.delete(bm, geom=caps, context='FACES')
        bm.to_mesh(o.data); bm.free()
        s = o.modifiers.new('so', 'SOLIDIFY'); s.thickness = hollow * 0.8; _apply(o, 'so')
    o.data.materials.append(m)
    return shade(o, bevel)

def ring(name, R, r, loc, m, axis='Y'):
    rot = {'Y': (math.radians(90), 0, 0), 'X': (0, math.radians(90), 0), 'Z': (0, 0, 0)}[axis]
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, location=loc, rotation=rot, major_segments=48, minor_segments=12)
    o = bpy.context.active_object; o.name = name; o.data.materials.append(m); bpy.ops.object.shade_smooth()
    return o

def groove(target, cutters):
    """cut panel seams/vents with boolean difference"""
    for c in cutters:
        b = target.modifiers.new('g', 'BOOLEAN'); b.object = c; b.operation = 'DIFFERENCE'; b.solver = 'EXACT'
        _apply(target, 'g'); bpy.data.objects.remove(c)
    return target

def cutter(size, loc, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = bpy.context.active_object; o.scale = size
    bpy.ops.object.transform_apply(scale=True, rotation=True, location=False); return o

def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); objs[0].name = name
    return objs[0]

def empty(name, loc):
    e = bpy.data.objects.new(name, None); e.location = loc; bpy.context.collection.objects.link(e); return e

def icon_render(path, target, dist, azim=-35, elev=18, size=512, lens=60):
    """512 px transparent icon with the shared studio light rig (consistent look for every item)"""
    from common import preview
    preview(path, target=target, dist=dist, azim=azim, elev=elev, size=size, lens=lens)
