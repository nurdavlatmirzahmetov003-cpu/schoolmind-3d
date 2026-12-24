# Shared helpers for the CyberQuest Blender build scripts (Blender 4.5, run headless):
#   blender -b -P tools/blender/<asset>.py -- <out.glb> [preview.png]
# Conventions: metres, Blender Z up, characters face -Y (the glTF exporter turns that into +Z forward, +Y up).
import bpy, bmesh, math, sys, os
from mathutils import Vector, Euler

def args():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    return a

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.fps = 30
    return s

def mat(name, color, rough=0.4, metal=0.0, emit=None, emit_strength=0.0, clearcoat=0.0, alpha=1.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if clearcoat: b.inputs['Coat Weight'].default_value = clearcoat
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = emit_strength
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        m.blend_method = 'BLEND'
    return m

def hexc(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)  # sRGB → linear

def finish(obj, material=None, subdiv=0, smooth=True, bevel=0.0):
    bpy.context.view_layer.objects.active = obj
    if material: obj.data.materials.clear(); obj.data.materials.append(material)
    if bevel:
        m = obj.modifiers.new('bevel', 'BEVEL'); m.width = bevel; m.segments = 3; m.limit_method = 'ANGLE'
    if subdiv:
        m = obj.modifiers.new('subd', 'SUBSURF'); m.levels = subdiv; m.render_levels = subdiv
    for m in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    if smooth:
        bpy.ops.object.shade_smooth()
    return obj

def sphere(name, r, loc, scale=(1, 1, 1), seg=40, rings=20):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=r, location=loc)
    o = bpy.context.active_object; o.name = name; o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return o

def cube(name, size, loc, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_cube_add(size=size, location=loc)
    o = bpy.context.active_object; o.name = name; o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return o

def cyl(name, r, depth, loc, rot=(0, 0, 0), verts=32, r2=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object; o.name = name
    return o

def torus(name, R, r, loc, rot=(0, 0, 0), scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, location=loc, rotation=rot, major_segments=48, minor_segments=16)
    o = bpy.context.active_object; o.name = name; o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return o

def tube(name, pts, radius, res=12):
    """smooth tube along points (bezier curve converted to mesh)"""
    cd = bpy.data.curves.new(name, 'CURVE'); cd.dimensions = '3D'; cd.bevel_depth = radius; cd.bevel_resolution = 4; cd.use_fill_caps = True
    sp = cd.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for p, c in zip(sp.bezier_points, pts):
        p.co = c; p.handle_left_type = p.handle_right_type = 'AUTO'
    o = bpy.data.objects.new(name, cd); bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.convert(target='MESH')
    return bpy.context.active_object

def parent_to_bone(obj, arm, bone):
    """rigid attach: keeps the world transform"""
    mw = obj.matrix_world.copy()
    obj.parent = arm; obj.parent_type = 'BONE'; obj.parent_bone = bone
    obj.matrix_world = mw

def armature(name, bones):
    """bones: list of (name, head, tail, parent)"""
    ad = bpy.data.armatures.new(name); arm = bpy.data.objects.new(name, ad); bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
    eb = {}
    for n, h, t, p in bones:
        b = ad.edit_bones.new(n); b.head = h; b.tail = t
        if p: b.parent = eb[p]
        eb[n] = b
    bpy.ops.object.mode_set(mode='OBJECT')
    return arm

def action(arm, name, frames, keys, loop=True):
    """keys: {bone: [(frame, ('rot', (x,y,z)) | ('loc', (x,y,z)) | ('scale', (x,y,z)), ...]}; rotations in degrees (XYZ euler)"""
    act = bpy.data.actions.new(name); act.use_fake_user = True
    arm.animation_data_create(); arm.animation_data.action = act
    for bn, ks in keys.items():
        pb = arm.pose.bones[bn]; pb.rotation_mode = 'XYZ'
        for f, kind, v in ks:
            if kind == 'rot': pb.rotation_euler = Euler([math.radians(x) for x in v]); pb.keyframe_insert('rotation_euler', frame=f)
            elif kind == 'loc': pb.location = Vector(v); pb.keyframe_insert('location', frame=f)
            elif kind == 'scale': pb.scale = Vector(v); pb.keyframe_insert('scale', frame=f)
    for fc in act.fcurves:
        for kp in fc.keyframe_points: kp.interpolation = 'BEZIER'; kp.easing = 'AUTO'
    act.frame_range = (1, frames)
    # reset pose, push to NLA so the exporter writes every action
    for pb in arm.pose.bones: pb.location = (0, 0, 0); pb.rotation_euler = (0, 0, 0); pb.scale = (1, 1, 1)
    tr = arm.animation_data.nla_tracks.new(); tr.name = name; tr.strips.new(name, 1, act); tr.mute = True
    arm.animation_data.action = None
    return act

def export_glb(path):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=True,
                              export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=True,
                              export_materials='EXPORT', export_extras=False)

def preview(path, target=(0, 0, 0.3), dist=1.4, size=640, elev=12, azim=-35, lens=50):
    """quick Eevee render with a neutral studio light rig (also used for icons)"""
    s = bpy.context.scene
    s.render.engine = 'BLENDER_EEVEE_NEXT'; s.render.resolution_x = s.render.resolution_y = size; s.render.film_transparent = True
    s.view_settings.view_transform = 'AgX'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.05, 0.06, 0.1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.6
    t = Vector(target); a, e = math.radians(azim), math.radians(elev)
    cam_loc = t + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * dist
    cd = bpy.data.cameras.new('cam'); cd.lens = lens; cam = bpy.data.objects.new('cam', cd); bpy.context.collection.objects.link(cam)
    cam.location = cam_loc; cam.rotation_euler = (t - cam_loc).to_track_quat('-Z', 'Y').to_euler(); s.camera = cam
    for n, loc, en, col in [('key', (2, -2.5, 3), 600, (1, 0.95, 0.9)), ('fill', (-3, -1, 1.5), 250, (0.7, 0.8, 1)), ('rim', (0, 3, 2.5), 450, (0.8, 0.6, 1))]:
        ld = bpy.data.lights.new(n, 'AREA'); ld.energy = en; ld.size = 2; ld.color = col
        lo = bpy.data.objects.new(n, ld); bpy.context.collection.objects.link(lo); lo.location = loc; lo.rotation_euler = (t - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    s.render.filepath = os.path.abspath(path); bpy.ops.render.render(write_still=True)
