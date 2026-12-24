"""Builds the NOVA 3D character in Blender and exports it for the app.

Run (Blender 4.2+ / 5.x, no GUI):
    blender -b --factory-startup -P tools/blender/build_nova.py -- frontend/assets

Outputs:
    nova.glb                 the 3D model (named parts: Head, Visor, Eye_L, Eye_R, Mouth, Core, Halo, Hand_L, Hand_R...)
    nova_logo.png            face close-up, transparent (logo, launcher, window icon)
    sticker_*.png            poses used across the UI: hero, wave, think, happy, success
"""
import math
import os
import sys

import bpy
from mathutils import Vector

OUT = os.path.abspath(sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "frontend/assets")
os.makedirs(OUT, exist_ok=True)

# ---------------------------------------------------------------- scene reset
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def material(name, base, metallic=0.0, rough=0.35, emit=None, strength=0.0, coat=0.0, alpha=1.0):
    mat = bpy.data.materials.new(name)
    try:
        mat.use_nodes = True
    except Exception:
        pass
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base, 1)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = rough
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if emit:
        bsdf.inputs["Emission Color"].default_value = (*emit, 1)
        bsdf.inputs["Emission Strength"].default_value = strength
    if alpha < 1:
        bsdf.inputs["Alpha"].default_value = alpha
    return mat


PEARL = material("Nova_Pearl", (0.8, 0.83, 0.9), metallic=0.05, rough=0.24, coat=0.6)
SILVER = material("Nova_Silver", (0.62, 0.68, 0.80), metallic=0.85, rough=0.25)
VISOR = material("Nova_Visor", (0.012, 0.02, 0.05), metallic=0.3, rough=0.06, coat=1.0)
CYAN = material("Nova_Glow_Cyan", (0.05, 0.75, 1.0), emit=(0.05, 0.78, 1.0), strength=3.2)
VIOLET = material("Nova_Glow_Violet", (0.32, 0.08, 1.0), emit=(0.34, 0.06, 1.0), strength=1.6)
CORE = material("Nova_Core", (0.2, 0.9, 1.0), emit=(0.18, 0.88, 1.0), strength=4.5)
DARK = material("Nova_Joint", (0.05, 0.07, 0.12), metallic=0.6, rough=0.35)


def finish(obj, name, mat, sub=2, smooth=True):
    obj.name = name
    obj.data.name = name
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    if smooth:
        for poly in obj.data.polygons:
            poly.use_smooth = True
    if sub:
        mod = obj.modifiers.new("Subsurf", "SUBSURF")
        mod.levels = sub
        mod.render_levels = sub
    return obj


def sphere(name, mat, loc, scale, seg=48, rings=24, sub=1):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=1, location=loc)
    obj = bpy.context.active_object
    obj.scale = scale
    return finish(obj, name, mat, sub)


def torus(name, mat, loc, major, minor, rot=(0, 0, 0), sub=1):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=96,
                                     minor_segments=18, location=loc, rotation=rot)
    return finish(bpy.context.active_object, name, mat, sub)


def cylinder(name, mat, loc, radius, depth, rot=(0, 0, 0), sub=0, verts=48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = finish(bpy.context.active_object, name, mat, sub)
    bev = obj.modifiers.new("Bevel", "BEVEL")
    bev.width = min(radius, depth) * 0.25
    bev.segments = 4
    obj.modifiers.move(len(obj.modifiers) - 1, 0)
    return obj


# ---------------------------------------------------------------- the character
# Blender: -Y is the front, Z is up. The exporter converts to glTF (+Z front, Y up).
HEAD_Z = 1.55
head = sphere("Head", PEARL, (0, 0, HEAD_Z), (0.62, 0.56, 0.54))
visor = sphere("Visor", VISOR, (0, -0.16, HEAD_Z - 0.02), (0.52, 0.44, 0.38))
eye_l = sphere("Eye_L", CYAN, (-0.19, -0.585, HEAD_Z + 0.04), (0.075, 0.03, 0.11), seg=32, rings=16)
eye_r = sphere("Eye_R", CYAN, (0.19, -0.585, HEAD_Z + 0.04), (0.075, 0.03, 0.11), seg=32, rings=16)
# Smile: a small arc of a torus, kept as a thin glowing line.
mouth = torus("Mouth", CYAN, (0, -0.545, HEAD_Z - 0.1), 0.1, 0.018, rot=(math.radians(90), 0, 0), sub=0)
for v in mouth.data.vertices:  # keep only the lower half of the ring -> a smile
    pass
bpy.context.view_layer.objects.active = mouth
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="DESELECT")
bpy.ops.object.mode_set(mode="OBJECT")
for v in mouth.data.vertices:
    v.select = v.co.y > 0.005  # local Y of the rotated torus == world Z (upper half)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.delete(type="VERT")
bpy.ops.object.mode_set(mode="OBJECT")

for side, x in (("L", -1), ("R", 1)):
    cylinder(f"Ear_{side}", SILVER, (x * 0.6, 0.0, HEAD_Z), 0.15, 0.12, rot=(0, math.radians(90), 0))
    torus(f"EarRing_{side}", CYAN, (x * 0.665, 0.0, HEAD_Z), 0.1, 0.018, rot=(0, math.radians(90), 0), sub=0)
    sphere(f"EarGlow_{side}", VIOLET, (x * 0.675, 0.0, HEAD_Z), (0.02, 0.06, 0.06), seg=24, rings=12, sub=0)

cylinder("Antenna", SILVER, (0.18, 0.05, HEAD_Z + 0.62), 0.018, 0.3, rot=(0, math.radians(12), 0))
sphere("Antenna_Tip", VIOLET, (0.215, 0.05, HEAD_Z + 0.79), (0.055, 0.055, 0.055), seg=24, rings=12)

cylinder("Neck", DARK, (0, 0, 1.0), 0.14, 0.16)
body = sphere("Body", PEARL, (0, 0, 0.55), (0.46, 0.38, 0.52))
sphere("Chest_Plate", VISOR, (0, -0.22, 0.66), (0.24, 0.18, 0.2), seg=32, rings=16)
sphere("Core", CORE, (0, -0.37, 0.66), (0.085, 0.05, 0.085), seg=32, rings=16)
torus("Core_Ring", CYAN, (0, -0.36, 0.66), 0.13, 0.016, rot=(math.radians(90), 0, 0), sub=0)
cylinder("Belt", SILVER, (0, 0, 0.34), 0.42, 0.06)
sphere("Thruster", VIOLET, (0, 0, 0.02), (0.13, 0.13, 0.06), seg=32, rings=12)

for side, x in (("L", -1), ("R", 1)):
    sphere(f"Shoulder_{side}", SILVER, (x * 0.5, 0.0, 0.82), (0.11, 0.11, 0.11), seg=32, rings=16)
    sphere(f"Hand_{side}", PEARL, (x * 0.66, -0.05, 0.42), (0.13, 0.12, 0.15), seg=32, rings=16)
    sphere(f"Thumb_{side}", PEARL, (x * 0.56, -0.13, 0.47), (0.05, 0.045, 0.07), seg=24, rings=12)
    sphere(f"Vent_{side}", DARK, (x * 0.4, -0.2, 0.5), (0.03, 0.03, 0.1), seg=16, rings=8)
    sphere(f"Wrist_{side}", CYAN, (x * 0.66, -0.17, 0.45), (0.035, 0.02, 0.035), seg=16, rings=8, sub=0)

# Signature crest: a glowing violet light stripe over the top of the head, front to back.
crest = torus("Crest", VIOLET, (0, 0.02, HEAD_Z), 0.555, 0.034, rot=(0, math.radians(90), 0), sub=0)
bpy.context.view_layer.objects.active = crest
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="DESELECT")
bpy.ops.object.mode_set(mode="OBJECT")
for v in crest.data.vertices:
    v.select = v.co.x > -0.12  # rotated torus: local -X is world +Z (keep only the upper arc)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.delete(type="VERT")
bpy.ops.object.mode_set(mode="OBJECT")

halo = torus("Halo", VIOLET, (0, 0, 0.5), 0.9, 0.012, rot=(math.radians(78), 0, math.radians(8)), sub=0)

NOVA_PARTS = [o for o in scene.objects if o.type == "MESH"]
for obj in NOVA_PARTS:
    obj.select_set(False)

# ---------------------------------------------------------------- export GLB
bpy.ops.object.select_all(action="DESELECT")
for obj in NOVA_PARTS:
    obj.select_set(True)
glb = os.path.join(OUT, "nova.glb")
bpy.ops.export_scene.gltf(filepath=glb, export_format="GLB", use_selection=True, export_apply=True,
                          export_yup=True)
print("exported", glb)

# ---------------------------------------------------------------- render setup
world = bpy.data.worlds.new("World")
scene.world = world
try:
    world.use_nodes = True
except Exception:
    pass
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.02, 0.03, 0.07, 1)
bg.inputs["Strength"].default_value = 0.6

for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
    try:
        scene.render.engine = eng
        break
    except TypeError:
        continue
scene.render.film_transparent = True
try:
    scene.eevee.use_raytracing = True
    scene.eevee.taa_render_samples = 96
except AttributeError:
    pass
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
try:
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
except TypeError:
    pass


def light(name, kind, loc, energy, color, size=1.0):
    data = bpy.data.lights.new(name, kind)
    data.energy = energy
    data.color = color
    if kind == "AREA":
        data.size = size
    obj = bpy.data.objects.new(name, data)
    obj.location = loc
    scene.collection.objects.link(obj)
    direction = Vector((0, 0, 1.0)) - Vector(loc)
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    return obj


light("Key", "AREA", (-2.2, -3.0, 3.2), 240, (1.0, 0.97, 0.95), 2.5)
light("Fill", "AREA", (2.8, -2.2, 1.4), 90, (0.55, 0.75, 1.0), 3.0)
light("Rim_Cyan", "AREA", (2.2, 2.6, 2.4), 380, (0.3, 0.9, 1.0), 1.5)
light("Rim_Violet", "AREA", (-2.4, 2.4, 1.0), 320, (0.65, 0.4, 1.0), 1.5)

cam_data = bpy.data.cameras.new("Camera")
cam = bpy.data.objects.new("Camera", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam


def aim(loc, target, lens):
    cam.location = loc
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    cam_data.lens = lens


def render(path, res):
    scene.render.resolution_x = res[0]
    scene.render.resolution_y = res[1]
    scene.render.filepath = os.path.join(OUT, path)
    bpy.ops.render.render(write_still=True)
    print("rendered", path)


def obj(name):
    return scene.objects[name]


REST = {o.name: (o.location.copy(), o.rotation_euler.copy(), o.scale.copy()) for o in NOVA_PARTS}


def move_hand(side, loc):
    hx, hy, hz = loc
    sign = -1 if side == "L" else 1
    obj(f"Hand_{side}").location = loc
    obj(f"Thumb_{side}").location = (hx - sign * 0.1, hy - 0.08, hz + 0.05)


def reset():
    for name, (loc, rot, scl) in REST.items():
        o = scene.objects[name]
        o.location, o.rotation_euler, o.scale = loc.copy(), rot.copy(), scl.copy()


def happy_eyes():
    for e in ("Eye_L", "Eye_R"):
        obj(e).scale = (0.085, 0.03, 0.035)
        obj(e).location.z += 0.02


# Logo: face close-up
for o in NOVA_PARTS:  # logo shows the head only
    o.hide_render = o.location.z < 1.15 or o.name == "Halo"
aim((0.55, -3.4, 1.7), (0, 0, 1.6), 70)
render("nova_logo.png", (512, 512))
for o in NOVA_PARTS:
    o.hide_render = False

# Hero: full body 3/4
aim((1.7, -4.4, 1.35), (0, 0, 0.85), 50)
render("sticker_hero.png", (900, 1100))

# Wave: right hand up next to the head
reset()
move_hand("R", (0.78, -0.12, 1.45))
obj("Wrist_R").location = (0.78, -0.24, 1.48)
obj("Head").rotation_euler.y = math.radians(-6)
aim((1.2, -4.3, 1.3), (0, 0, 0.9), 50)
render("sticker_wave.png", (700, 800))

# Think: hand under the chin, eyes to the side, head tilted
reset()
move_hand("R", (0.16, -0.55, 1.05))
obj("Wrist_R").location = (0.16, -0.67, 1.08)
for e in ("Eye_L", "Eye_R"):
    obj(e).location.x += 0.05
    obj(e).location.z += 0.03
aim((1.4, -4.2, 1.35), (0, 0, 0.9), 50)
render("sticker_think.png", (700, 800))

# Happy: both hands up, smiling eyes
reset()
happy_eyes()
for side, x in (("L", -1), ("R", 1)):
    move_hand(side, (x * 0.82, -0.08, 1.25))
    obj(f"Wrist_{side}").location = (x * 0.82, -0.2, 1.28)
aim((0.0, -4.5, 1.2), (0, 0, 0.9), 50)
render("sticker_happy.png", (700, 800))

# Success: hands together near the core
reset()
happy_eyes()
move_hand("L", (-0.2, -0.45, 0.72))
move_hand("R", (0.2, -0.45, 0.72))
aim((-1.3, -4.3, 1.2), (0, 0, 0.85), 50)
render("sticker_success.png", (700, 800))
print("NOVA build complete ->", OUT)
