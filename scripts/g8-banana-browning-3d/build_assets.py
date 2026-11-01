"""Build the standalone G8 banana-browning 3D prototype kit.

Run from the repository root:
  blender --background --python scripts/g8-banana-browning-3d/build_assets.py -- \
    --output src/submodules/g8-banana-browning-experiment/dev/assets/banana-browning-kit.glb

No external models, textures, fonts, or Blender add-ons are required.
"""

import argparse
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector


def linear_channel(value):
    return value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4


def color(hex_value, alpha=1.0):
    value = hex_value.lstrip("#")
    return tuple(linear_channel(int(value[i : i + 2], 16) / 255) for i in (0, 2, 4)) + (alpha,)


def material(name, hex_value, roughness=0.65, metallic=0.0, alpha=1.0, emission=False):
    result = bpy.data.materials.new(name)
    result.diffuse_color = color(hex_value, alpha)
    result.use_nodes = True
    shader = result.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = color(hex_value, alpha)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Alpha"].default_value = alpha
    if emission:
        shader.inputs["Emission Color"].default_value = color(hex_value)
        shader.inputs["Emission Strength"].default_value = 0.8
    return result


def root(name):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    return obj


def finish(obj, name, mat, parent, bevel=0.0):
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    if bevel:
        modifier = obj.modifiers.new("Soft manufactured edges", "BEVEL")
        modifier.width = bevel
        modifier.segments = 3
        normals = obj.modifiers.new("Weighted face normals", "WEIGHTED_NORMAL")
        normals.keep_sharp = True
    return obj


def cube(name, size, location, mat, parent, bevel=0.02):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(obj, name, mat, parent, bevel)


def cylinder(name, radius, depth, location, mat, parent, vertices=32, bevel=0.006):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=location)
    obj = bpy.context.object
    for polygon in obj.data.polygons:
        polygon.use_smooth = len(polygon.vertices) == 4
    return finish(obj, name, mat, parent, bevel)


def cylinder_between(name, start, end, radius, mat, parent, end_radius=None):
    start = Vector(start)
    end = Vector(end)
    direction = end - start
    midpoint = (start + end) * 0.5
    if end_radius is None:
        obj = cylinder(name, radius, direction.length, midpoint, mat, parent)
    else:
        bpy.ops.mesh.primitive_cone_add(
            vertices=32,
            radius1=radius,
            radius2=end_radius,
            depth=direction.length,
            location=midpoint,
        )
        obj = bpy.context.object
        for polygon in obj.data.polygons:
            polygon.use_smooth = len(polygon.vertices) == 4
        finish(obj, name, mat, parent, 0.004)
    obj.rotation_euler = direction.to_track_quat("Z", "Y").to_euler()
    return obj


def build_bench(mats):
    group = root("LabBench")
    cube("LabBench_top", (6.95, 2.20, 0.24), (0, 0, -0.12), mats["bench_top"], group, 0.075)
    cube("LabBench_front_trim", (6.75, 0.08, 0.20), (0, -1.07, -0.21), mats["metal"], group, 0.022)
    cube("LabBench_body", (6.62, 1.92, 0.72), (0, 0.04, -0.64), mats["bench_body"], group, 0.06)
    for x in (-3.02, 3.02):
        for y in (-0.78, 0.78):
            cube("LabBench_leg", (0.18, 0.18, 0.68), (x, y, -1.27), mats["metal"], group, 0.025)
    return group


def build_incubator(mats):
    housing = root("IncubatorHousing")
    cube("Incubator_base", (1.86, 1.46, 0.18), (0, 0, 0.09), mats["housing"], housing, 0.045)
    cube("Incubator_back", (1.86, 0.12, 1.76), (0, 0.67, 0.88), mats["housing"], housing, 0.04)
    cube("Incubator_inner_back", (1.58, 0.035, 1.38), (0, 0.595, 0.89), mats["inside"], housing, 0.018)
    for x in (-0.86, 0.86):
        cube("Incubator_side", (0.14, 1.40, 1.76), (x, 0, 0.88), mats["housing"], housing, 0.035)
        cube("Incubator_front_post", (0.075, 0.075, 1.68), (x * 0.96, -0.69, 0.89), mats["trim"], housing, 0.018)
    cube("Incubator_top", (1.86, 1.46, 0.18), (0, 0, 1.70), mats["housing"], housing, 0.045)
    cube("Incubator_inner_ceiling", (1.58, 1.18, 0.035), (0, 0, 1.57), mats["inside"], housing, 0.012)
    cube("Incubator_shelf_frame", (1.58, 1.16, 0.055), (0, 0.01, 0.40), mats["metal"], housing, 0.018)
    for index in range(9):
        x = -0.64 + index * 0.16
        cube("Incubator_shelf_wire", (0.022, 1.10, 0.028), (x, 0.01, 0.445), mats["wire"], housing, 0.006)
    cube("Incubator_front_display_trim", (1.55, 0.04, 0.27), (0, -0.727, 1.54), mats["trim"], housing, 0.018)
    for index in range(4):
        cube("Incubator_vent", (0.016, 0.40, 0.025), (0.937, 0.18, 0.34 + index * 0.09), mats["inside"], housing, 0.004)

    door = root("IncubatorDoor")
    cube("IncubatorDoor_glass", (1.58, 0.022, 1.26), (0, -0.705, 0.94), mats["glass"], door, 0.018)
    cube("IncubatorDoor_handle", (0.055, 0.09, 0.42), (0.68, -0.77, 0.95), mats["handle"], door, 0.022)

    display = root("IncubatorDisplay")
    cube("IncubatorDisplay_screen", (0.68, 0.025, 0.19), (0, -0.756, 1.55), mats["display"], display, 0.016)
    cube("IncubatorDisplay_status", (0.13, 0.018, 0.025), (-0.57, -0.758, 1.55), mats["indicator"], display, 0.006)

    light = root("IncubatorLight")
    cube("IncubatorLight_bar", (1.30, 0.11, 0.035), (0, -0.08, 1.535), mats["light"], light, 0.012)


def build_banana(mats):
    group = root("Banana")
    segments = 48
    sides = 20
    vertices = []
    faces = []
    uv_by_vertex = []

    for index in range(segments + 1):
        t = index / segments
        x = -0.64 + 1.28 * t
        y = 0.025 * math.sin(math.pi * t)
        z = 0.19 * (2 * t - 1) ** 2 - 0.035
        center = Vector((x, y, z))
        tangent = Vector((1.28, 0.025 * math.pi * math.cos(math.pi * t), 0.76 * (2 * t - 1))).normalized()
        across = Vector((0, 1, 0))
        across = (across - tangent * across.dot(tangent)).normalized()
        normal = tangent.cross(across).normalized()
        radius = 0.026 + 0.132 * max(0.0, math.sin(math.pi * t)) ** 0.56
        for side in range(sides + 1):
            angle = 2 * math.pi * side / sides
            ridge = 1 + 0.045 * math.cos(5 * angle)
            point = (
                center
                + across * (math.cos(angle) * radius * ridge * 0.88)
                + normal * (math.sin(angle) * radius * ridge)
            )
            vertices.append(tuple(point))
            uv_by_vertex.append((t, side / sides))

    ring_size = sides + 1
    for index in range(segments):
        for side in range(sides):
            a = index * ring_size + side
            b = a + ring_size
            faces.append((a, a + 1, b + 1, b))

    left_center = len(vertices)
    vertices.append((-0.64, 0, 0.155))
    uv_by_vertex.append((0, 0.5))
    right_center = len(vertices)
    vertices.append((0.64, 0, 0.155))
    uv_by_vertex.append((1, 0.5))
    for side in range(sides):
        faces.append((left_center, side + 1, side))
        a = segments * ring_size + side
        faces.append((right_center, a, a + 1))

    mesh = bpy.data.meshes.new("BananaPeel_curved_mesh")
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new("BananaPeel", mesh)
    bpy.context.collection.objects.link(obj)
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    uv_layer = mesh.uv_layers.new(name="PeelUV")
    for polygon in mesh.polygons:
        for loop_index in polygon.loop_indices:
            vertex_index = mesh.loops[loop_index].vertex_index
            uv_layer.data[loop_index].uv = uv_by_vertex[vertex_index]
    finish(obj, "BananaPeel", mats["peel"], group)

    cylinder_between(
        "BananaStem",
        (0.60, 0, 0.18),
        (0.74, 0, 0.34),
        0.046,
        mats["stem"],
        group,
        end_radius=0.033,
    )
    cylinder_between(
        "BananaStemCut",
        (0.735, 0, 0.335),
        (0.755, 0, 0.36),
        0.035,
        mats["tip"],
        group,
    )
    cylinder_between(
        "BananaTip",
        (-0.61, 0, 0.17),
        (-0.72, 0, 0.23),
        0.036,
        mats["tip"],
        group,
        end_radius=0.018,
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", required=True)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])

    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for data in list(bpy.data.materials):
        bpy.data.materials.remove(data)

    mats = {
        "bench_top": material("Bench · warm solid surface", "#E2E5DE", 0.52),
        "bench_body": material("Bench · sage grey cabinetry", "#98A59D", 0.74),
        "housing": material("Incubator · powder coated shell", "#E7EBE6", 0.43, 0.10),
        "inside": material("Incubator · blue grey interior", "#344B4B", 0.78),
        "trim": material("Incubator · satin aluminium trim", "#91A49F", 0.30, 0.60),
        "metal": material("Metal · brushed steel", "#9DADA7", 0.30, 0.68),
        "wire": material("Shelf · stainless wire", "#C3CEC8", 0.24, 0.78),
        "handle": material("Door · dark handle", "#405854", 0.32, 0.45),
        "display": material("Display · dark glass", "#1E3332", 0.22, 0.18),
        "indicator": material("Display · amber status", "#F2BE52", 0.32, emission=True),
        "light": material("Interior · neutral light bar", "#FFF1C9", 0.30, emission=True),
        "glass": material("Door · clear laboratory glass", "#D5E8E4", 0.10, alpha=0.12),
        "peel": material("Banana · peel UV base", "#F2C94C", 0.48),
        "stem": material("Banana · green stem", "#7D943D", 0.68),
        "tip": material("Banana · dark cut ends", "#493426", 0.80),
    }

    build_bench(mats)
    build_incubator(mats)
    build_banana(mats)

    output = Path(args.output).resolve()
    output.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(output),
        export_format="GLB",
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
        export_cameras=False,
        export_lights=False,
    )
    print(f"Exported banana browning lab kit: {output}")


if __name__ == "__main__":
    main()
