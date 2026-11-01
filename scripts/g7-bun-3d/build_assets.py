"""Build the G7 fermentation-lab model kit with Blender's glTF exporter.

Run from the repository root:
  blender --background --python scripts/g7-bun-3d/build_assets.py -- \
    --output src/submodules/g7-experiment/components/bun3d/assets/bun-fermentation-kit.glb

No external assets, fonts, textures or Blender add-ons are required.
"""

import argparse
import math
from pathlib import Path
import sys

import bpy


def linear_channel(value):
    return value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4


def color(hex_value, alpha=1.0):
    value = hex_value.lstrip("#")
    return tuple(linear_channel(int(value[i : i + 2], 16) / 255) for i in (0, 2, 4)) + (alpha,)


def material(name, hex_value, roughness=0.72, metallic=0.0, alpha=1.0, emission=False):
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
        modifier = obj.modifiers.new("Soft laboratory edges", "BEVEL")
        modifier.width = bevel
        modifier.segments = 3
        normals = obj.modifiers.new("Weighted face normals", "WEIGHTED_NORMAL")
        normals.keep_sharp = True
    return obj


def cube(name, size, location, mat, parent, bevel=0.025, rotation=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if rotation:
        obj.rotation_euler = rotation
    return finish(obj, name, mat, parent, bevel)


def cylinder(name, radius, depth, location, mat, parent, vertices=48, bevel=0.01):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=location)
    obj = bpy.context.object
    for polygon in obj.data.polygons:
        polygon.use_smooth = len(polygon.vertices) == 4
    return finish(obj, name, mat, parent, bevel)


def build_bench(mats):
    group = root("LabBench")
    cube("LabBench_top", (9.75, 2.75, 0.28), (0, 0, -0.14), mats["bench_top"], group, 0.09)
    cube("LabBench_front_trim", (9.50, 0.09, 0.24), (0, -1.34, -0.22), mats["trim"], group, 0.025)
    cube("LabBench_body", (9.25, 2.35, 0.88), (0, 0.05, -0.73), mats["bench_body"], group, 0.07)
    for x in (-4.25, 4.25):
        for y in (-0.93, 0.93):
            cube("LabBench_leg", (0.20, 0.20, 0.70), (x, y, -1.35), mats["metal"], group, 0.035)
    return group


def build_incubator(mats):
    group = root("Incubator")
    cube("Incubator_base", (1.48, 1.70, 0.34), (0, 0, 0.17), mats["housing"], group, 0.075)
    cube("Incubator_base_inset", (1.23, 0.035, 0.16), (0, -0.855, 0.18), mats["display"], group, 0.025)
    cube("Incubator_status_light", (0.25, 0.018, 0.035), (0.37, -0.878, 0.19), mats["indicator"], group, 0.008)
    cube("Incubator_back", (1.38, 0.10, 2.84), (0, 0.72, 1.78), mats["back_panel"], group, 0.045)
    cube("Incubator_back_inset", (1.15, 0.035, 2.45), (0, 0.655, 1.76), mats["inside"], group, 0.035)
    for x in (-0.67, 0.67):
        cube("Incubator_front_post", (0.085, 0.085, 2.91), (x, -0.70, 1.80), mats["housing"], group, 0.025)
        cube("Incubator_back_post", (0.085, 0.085, 2.91), (x, 0.69, 1.80), mats["housing"], group, 0.025)
        cube("Incubator_side_rail", (0.075, 1.39, 0.075), (x, 0, 0.43), mats["metal"], group, 0.018)
    cube("Incubator_canopy", (1.48, 1.70, 0.23), (0, 0, 3.30), mats["housing"], group, 0.07)
    cube("Incubator_canopy_trim", (1.23, 0.035, 0.055), (0, -0.855, 3.28), mats["trim"], group, 0.012)
    return group


def build_tray(mats):
    group = root("CylinderTray")
    cylinder("CylinderTray_plate", 0.57, 0.10, (0, 0, 0.05), mats["tray"], group, bevel=0.025)
    cylinder("CylinderTray_insert", 0.47, 0.025, (0, 0, 0.11), mats["display"], group, bevel=0.008)
    return group


def build_glass(mats):
    group = root("CylinderGlass")
    segments = 64
    height = 2.28
    outer = 0.45
    inner = 0.421
    vertices = []
    for radius, z in ((outer, 0), (outer, height), (inner, 0.035), (inner, height)):
        for index in range(segments):
            angle = 2 * math.pi * index / segments
            vertices.append((radius * math.cos(angle), radius * math.sin(angle), z))
    faces = []
    for index in range(segments):
        nxt = (index + 1) % segments
        faces.append((index, nxt, segments + nxt, segments + index))
        faces.append((2 * segments + nxt, 2 * segments + index, 3 * segments + index, 3 * segments + nxt))
        faces.append((segments + index, segments + nxt, 3 * segments + nxt, 3 * segments + index))
        faces.append((nxt, index, 2 * segments + index, 2 * segments + nxt))
    mesh = bpy.data.meshes.new("CylinderGlass_tube_mesh")
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new("CylinderGlass_tube", mesh)
    bpy.context.collection.objects.link(obj)
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    finish(obj, "CylinderGlass_tube", mats["glass"], group)
    cylinder("CylinderGlass_bottom", 0.445, 0.045, (0, 0, 0.025), mats["glass"], group, bevel=0.008)
    return group


def build_scale(mats):
    group = root("CylinderScale")
    # 150 ml visual range: 10 ml minor ticks, 50/100/150 ml major ticks.
    for index in range(1, 16):
        z = index * (2.23 / 15)
        major = index % 5 == 0
        width = 0.27 if major else 0.12
        cube(
            "CylinderScale_major" if major else "CylinderScale_minor",
            (width, 0.018, 0.020 if major else 0.010),
            (-0.29 + width / 2, -0.458, z),
            mats["scale"],
            group,
            0.003,
        )
    return group


def build_dough(mats):
    group = root("Dough")
    profile = [
        (0.00, 0.31),
        (0.035, 0.375),
        (0.11, 0.395),
        (1.46, 0.395),
        (1.61, 0.375),
        (1.74, 0.31),
        (1.84, 0.20),
        (1.90, 0.075),
    ]
    segments = 64
    vertices = []
    for ring, (z, radius) in enumerate(profile):
        for index in range(segments):
            angle = 2 * math.pi * index / segments
            variation = 1 + 0.012 * math.sin(angle * 5 + ring * 0.7) + 0.006 * math.cos(angle * 9)
            vertices.append((radius * variation * math.cos(angle), radius * variation * math.sin(angle), z))
    faces = []
    faces.append(tuple(reversed(range(segments))))
    for ring in range(len(profile) - 1):
        for index in range(segments):
            nxt = (index + 1) % segments
            a = ring * segments + index
            b = ring * segments + nxt
            c = (ring + 1) * segments + nxt
            d = (ring + 1) * segments + index
            faces.append((a, b, c, d))
    faces.append(tuple((len(profile) - 1) * segments + index for index in range(segments)))
    mesh = bpy.data.meshes.new("Dough_soft_surface_mesh")
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new("Dough_soft_surface", mesh)
    bpy.context.collection.objects.link(obj)
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    finish(obj, "Dough_soft_surface", mats["dough"], group)
    return group


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", required=True)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])

    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for data in list(bpy.data.materials):
        bpy.data.materials.remove(data)

    mats = {
        "bench_top": material("Bench · warm solid surface", "#E3E7D7", 0.52),
        "bench_body": material("Bench · sage cabinetry", "#8FA58B", 0.72),
        "housing": material("Incubator · powder coated metal", "#EDF0E5", 0.42, 0.12),
        "back_panel": material("Incubator · rear shell", "#557665", 0.55, 0.08),
        "inside": material("Incubator · contrast back panel", "#274A43", 0.82),
        "trim": material("Trim · brushed aluminium", "#829B8C", 0.32, 0.55),
        "metal": material("Metal · satin steel", "#9EADA8", 0.3, 0.65),
        "display": material("Display · dark glass", "#203D38", 0.24, 0.15),
        "indicator": material("Indicator · warm LED", "#E9B85D", 0.35, emission=True),
        "tray": material("Tray · ceramic", "#CBD7C2", 0.46),
        "glass": material("Glass · pale borosilicate", "#B9DDD2", 0.10, alpha=0.15),
        "scale": material("Scale · luminous ceramic ink", "#E2EFC0", 0.7),
        "dough": material("Dough · warm golden ivory", "#E5B96F", 0.88),
    }

    build_bench(mats)
    build_incubator(mats)
    build_tray(mats)
    build_glass(mats)
    build_scale(mats)
    build_dough(mats)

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
    print(f"Exported fermentation lab kit: {output}")


if __name__ == "__main__":
    main()
