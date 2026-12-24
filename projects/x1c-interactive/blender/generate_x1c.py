"""
Bambu Lab X1-Carbon — Educational Reconstruction Generator for Blender 3.6+ / 4.x
=================================================================================
Creates an original, simplified educational 3D reconstruction of the X1-Carbon
with clean semantic object names, proper hinge/motion pivots, Principled BSDF
PBR materials, applied scale transforms, and exports a web-ready `.glb` file.

NOTE: This is an educational visual approximation based on external reference
photographs and published outer dimensions (389 x 389 x 457 mm). It is NOT
official CAD and is NOT mechanically exact.

Usage (headless CLI):
  blender --background --python blender/generate_x1c.py -- public/models/x1c.glb

Scene scale matches the web app: 1 unit = 100 mm (Y-up on glTF export, Z-up in Blender).
"""

import math
import os
import sys
import bpy
import bmesh


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for block in list(bpy.data.meshes):
        bpy.data.meshes.remove(block)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat)


def make_material(name, color, metallic=0.0, roughness=0.45, alpha=1.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if alpha < 1.0:
        if "Alpha" in bsdf.inputs:
            bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = "BLEND"
    return mat


def add_box(name, size, loc, mat, bevel=0.0, pivot_offset=(0.0, 0.0, 0.0)):
    """Creates an efficient box mesh in Blender Z-up coordinates (X, Y_depth, Z_up)."""
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x = v.co.x * size[0] + pivot_offset[0]
        v.co.y = v.co.y * size[1] + pivot_offset[1]
        v.co.z = v.co.z * size[2] + pivot_offset[2]
    if bevel > 0.0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect="EDGES")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.data.materials.append(mat)
    bpy.context.collection.objects.link(obj)
    return obj


def add_cyl(name, radius, depth, loc, rot_euler, mat, vertices=20):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=vertices,
        radius=radius,
        depth=depth,
        location=loc,
        rotation=rot_euler,
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.data.name = name + "_mesh"
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    obj.data.materials.append(mat)
    return obj


def join_objects(target_name, objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    merged = bpy.context.active_object
    merged.name = target_name
    merged.data.name = target_name + "_mesh"
    return merged


def build_x1c():
    clear_scene()

    # PBR Materials
    m_alu = make_material("brushed_aluminum", (0.81, 0.84, 0.88), metallic=0.76, roughness=0.28)
    m_steel = make_material("dark_steel", (0.14, 0.16, 0.20), metallic=0.55, roughness=0.48)
    m_carbon = make_material("carbon_rod", (0.10, 0.11, 0.13), metallic=0.18, roughness=0.62)
    m_glass = make_material("smoked_glass", (0.08, 0.11, 0.14), metallic=0.15, roughness=0.08, alpha=0.28)
    m_pei = make_material("pei_gold_plate", (0.56, 0.44, 0.26), metallic=0.32, roughness=0.48)
    m_black = make_material("matte_polymer", (0.09, 0.10, 0.12), metallic=0.15, roughness=0.55)
    m_ptfe = make_material("ptfe_translucent", (0.93, 0.96, 0.98), metallic=0.05, roughness=0.22, alpha=0.55)
    m_screen = make_material("screen_face", (0.03, 0.05, 0.07), metallic=0.20, roughness=0.12)
    m_filament = make_material("filament_blue", (0.18, 0.49, 0.88), metallic=0.05, roughness=0.42)

    # Blender Z-up coordinates: X in [-1.945..1.945], Y in [-1.945..1.945] (-Y is front in glTF Y-up), Z in [0..4.57]
    W, D, H = 3.89, 3.89, 4.57
    hw, hd = W / 2.0, D / 2.0

    # 1. frame
    frame_parts = [
        add_box("f_base", (3.56, 3.56, 0.34), (0, 0, 0.23), m_steel),
        add_box("f_u1", (0.12, 0.12, 3.92), (-1.66, -1.62, 2.38), m_steel),
        add_box("f_u2", (0.12, 0.12, 3.92), (1.66, -1.62, 2.38), m_steel),
        add_box("f_u3", (0.12, 0.12, 3.92), (-1.66, 1.66, 2.38), m_steel),
        add_box("f_u4", (0.12, 0.12, 3.92), (1.66, 1.66, 2.38), m_steel),
    ]
    join_objects("frame", frame_parts)

    # 2. body_shell
    shell_parts = [
        add_box("s_left", (0.08, D - 0.12, 4.36), (-hw + 0.04, 0, 2.24), m_alu, bevel=0.02),
        add_box("s_right", (0.08, D - 0.12, 4.36), (hw - 0.04, 0, 2.24), m_alu, bevel=0.02),
        add_box("s_rear", (W - 0.14, 0.07, 4.36), (0, hd - 0.035, 2.24), m_steel),
        add_box("s_header", (W - 0.14, 0.10, 0.84), (0, -hd + 0.05, 4.00), m_alu, bevel=0.02),
        add_box("s_sill", (W - 0.14, 0.10, 0.36), (0, -hd + 0.05, 0.24), m_alu, bevel=0.02),
    ]
    join_objects("body_shell", shell_parts)

    # 3. glass_front_door (pivot placed cleanly at left hinge: x = -1.62, y = -hd, z = 2.0)
    door_pane = add_box(
        "d_pane",
        (3.24, 0.04, 3.08),
        (-1.62, -hd + 0.01, 2.00),
        m_glass,
        pivot_offset=(1.62, 0.0, 0.0),
    )
    door_handle = add_box(
        "d_handle",
        (0.42, 0.09, 0.14),
        (-1.62, -hd + 0.01, 2.00),
        m_alu,
        bevel=0.03,
        pivot_offset=(3.10, -0.06, -0.10),
    )
    join_objects("glass_front_door", [door_pane, door_handle])

    # 4. glass_top (pivot at rear-top edge for realistic lift)
    top_pane = add_box("t_pane", (3.42, 3.22, 0.05), (0, 0, 4.47), m_glass)
    top_handle = add_box("t_handle", (0.56, 0.18, 0.06), (0, -1.46, 4.53), m_alu, bevel=0.015)
    join_objects("glass_top", [top_pane, top_handle])

    # 5. touchscreen & control_panel
    add_box("control_panel", (0.92, 0.24, 0.24), (-0.95, -1.98, 4.06), m_alu, bevel=0.04)
    ts_bezel = add_box("ts_bezel", (1.48, 0.08, 0.92), (-0.95, -2.10, 4.02), m_alu, bevel=0.03)
    ts_face = add_box("ts_face", (1.36, 0.02, 0.78), (-0.95, -2.145, 4.02), m_screen)
    join_objects("touchscreen", [ts_bezel, ts_face])

    # 6. z_axis (3 lead screws)
    z_objs = [
        add_cyl("z_fl", 0.04, 3.35, (-1.44, -1.18, 2.12), (0, 0, 0), m_alu, 12),
        add_cyl("z_fr", 0.04, 3.35, (1.44, -1.18, 2.12), (0, 0, 0), m_alu, 12),
        add_cyl("z_rc", 0.04, 3.35, (0.0, 1.36, 2.12), (0, 0, 0), m_alu, 12),
    ]
    join_objects("z_axis", z_objs)

    # 7. build_plate
    bp_carrier = add_box("bp_carrier", (2.68, 2.68, 0.07), (0, 0, 2.15), m_steel)
    bp_pei = add_box("bp_pei", (2.56, 2.56, 0.015), (0, 0, 2.20), m_pei)
    join_objects("build_plate", [bp_carrier, bp_pei])

    # 8. y_motion & x_rail (CoreXY carbon rods)
    y_objs = [
        add_cyl("y_left", 0.035, 3.16, (-1.56, 0, 3.42), (math.pi / 2, 0, 0), m_alu, 12),
        add_cyl("y_right", 0.035, 3.16, (1.56, 0, 3.42), (math.pi / 2, 0, 0), m_alu, 12),
    ]
    join_objects("y_motion", y_objs)

    x_objs = [
        add_cyl("x_rod1", 0.042, 3.06, (0, -0.10, 3.46), (0, math.pi / 2, 0), m_carbon, 14),
        add_cyl("x_rod2", 0.042, 3.06, (0, 0.10, 3.38), (0, math.pi / 2, 0), m_carbon, 14),
    ]
    join_objects("x_rail", x_objs)

    # 9. print_head & nozzle
    ph_body = add_box("ph_body", (0.42, 0.44, 0.52), (0, 0, 3.42), m_black, bevel=0.03)
    ph_cover = add_box("ph_cover", (0.40, 0.14, 0.50), (0, -0.22, 3.40), m_alu, bevel=0.03)
    join_objects("print_head", [ph_body, ph_cover])

    add_cyl("nozzle", 0.042, 0.14, (0, 0, 2.98), (0, 0, 0), m_steel, 14)

    # 10. fan_left & chamber_fan
    add_box("fan_left", (0.18, 0.92, 0.85), (-1.72, 0.05, 2.42), m_steel, bevel=0.02)
    add_box("chamber_fan", (0.62, 0.14, 0.62), (0.88, 1.84, 3.25), m_steel)

    # 11. spool (pivot at axle center so rotation around X spins the spool cleanly)
    sp_flange1 = add_cyl("sp_f1", 0.92, 0.035, (-0.70, 2.26, 2.95), (0, math.pi / 2, 0), m_black, 28)
    sp_flange2 = add_cyl("sp_f2", 0.92, 0.035, (-0.26, 2.26, 2.95), (0, math.pi / 2, 0), m_black, 28)
    sp_core = add_cyl("sp_core", 0.78, 0.40, (-0.48, 2.26, 2.95), (0, math.pi / 2, 0), m_filament, 24)
    spool = join_objects("spool", [sp_core, sp_flange1, sp_flange2])
    bpy.context.scene.cursor.location = (-0.48, 2.26, 2.95)
    bpy.ops.object.select_all(action="DESELECT")
    spool.select_set(True)
    bpy.context.view_layer.objects.active = spool
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")

    # 12. ptfe_tube (curved NURBS/Bezier beveled tube)
    curve_data = bpy.data.curves.new("ptfe_curve", type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = 0.026
    curve_data.bevel_resolution = 3
    spline = curve_data.splines.new("NURBS")
    pts = [
        (-0.68, 2.06, 3.86),
        (-0.52, 1.78, 4.02),
        (-0.22, 0.85, 4.18),
        (0.0, 0.25, 4.08),
        (0.0, 0.0, 3.72),
    ]
    spline.points.add(len(pts) - 1)
    for i, (px, py, pz) in enumerate(pts):
        spline.points[i].co = (px, py, pz, 1.0)
    spline.use_endpoint_u = True
    curve_obj = bpy.data.objects.new("ptfe_tube_curve", curve_data)
    bpy.context.collection.objects.link(curve_obj)
    bpy.ops.object.select_all(action="DESELECT")
    curve_obj.select_set(True)
    bpy.context.view_layer.objects.active = curve_obj
    bpy.ops.object.convert(target="MESH")
    ptfe = bpy.context.active_object
    ptfe.name = "ptfe_tube"
    ptfe.data.materials.append(m_ptfe)


def export_glb(out_path):
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    kwargs = dict(
        filepath=out_path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
    )
    # Enable Draco compression if supported by this Blender build
    try:
        bpy.ops.export_scene.gltf(**kwargs, export_draco_mesh_compression_enable=True)
    except Exception:
        bpy.ops.export_scene.gltf(**kwargs)
    print(f"[generate_x1c] Exported GLB to: {out_path}")


if __name__ == "__main__":
    argv = sys.argv
    out = "public/models/x1c.glb"
    if "--" in argv:
        extra = argv[argv.index("--") + 1 :]
        if extra:
            out = extra[0]
    build_x1c()
    export_glb(out)
