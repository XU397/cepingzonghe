"""Build the G7 honey-viscosity experiment kit with Blender's glTF exporter.

Run from the repository root:
  blender --background --python scripts/g7-honey-viscosity-3d/build_assets.py -- \
    --output src/submodules/g7-honey-viscosity-experiment/components/honey3d/assets/honey-viscosity-kit.glb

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
        shader.inputs["Emission Strength"].default_value = 0.65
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


def torus(name, major_radius, minor_radius, location, mat, parent):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major_radius,
        minor_radius=minor_radius,
        major_segments=40,
        minor_segments=10,
        location=location,
    )
    obj = bpy.context.object
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    return finish(obj, name, mat, parent)


def build_bench(mats):
    group = root("LabBench")
    cube("LabBench_top", (8.35, 2.70, 0.28), (0, 0, -0.14), mats["bench_top"], group, 0.09)
    cube("LabBench_front_trim", (8.15, 0.09, 0.24), (0, -1.31, -0.22), mats["trim"], group, 0.025)
    cube("LabBench_body", (7.95, 2.30, 0.88), (0, 0.05, -0.73), mats["bench_body"], group, 0.07)
    for x in (-3.60, 3.60):
        for y in (-0.93, 0.93):
            cube("LabBench_leg", (0.20, 0.20, 0.70), (x, y, -1.35), mats["metal"], group, 0.035)
    return group


def build_temperature_rig(mats):
    group = root("ConstantTemperatureRig")
    cube("Rig_base", (7.55, 1.75, 0.32), (0, 0, 0.16), mats["housing"], group, 0.075)
    cube("Rig_base_inset", (7.18, 0.035, 0.14), (0, -0.885, 0.18), mats["display"], group, 0.018)
    cube("Rig_back", (7.46, 0.10, 3.48), (0, 0.72, 1.96), mats["back_panel"], group, 0.045)
    cube("Rig_back_inset", (7.14, 0.035, 3.16), (0, 0.655, 1.94), mats["inside"], group, 0.035)
    for x in (-3.70, 3.70):
        cube("Rig_front_post", (0.085, 0.085, 3.54), (x, -0.70, 1.94), mats["housing"], group, 0.025)
        cube("Rig_back_post", (0.085, 0.085, 3.54), (x, 0.69, 1.94), mats["housing"], group, 0.025)
    cube("Rig_canopy", (7.55, 1.75, 0.18), (0, 0, 3.77), mats["housing"], group, 0.065)
    cube("Rig_crossbar", (7.12, 0.12, 0.12), (0, 0.10, 3.30), mats["metal"], group, 0.035)
    cube("Rig_temperature_display", (1.65, 0.035, 0.34), (0, 0.60, 3.57), mats["display"], group, 0.025)
    for x in (-3.42, 3.42):
        cube("Rig_status_light", (0.22, 0.018, 0.035), (x, -0.907, 0.19), mats["indicator"], group, 0.008)
    return group


def build_tray(mats):
    group = root("CylinderTray")
    cylinder("CylinderTray_plate", 0.57, 0.12, (0, 0, 0.06), mats["tray"], group, bevel=0.025)
    cylinder("CylinderTray_insert", 0.48, 0.025, (0, 0, 0.125), mats["display"], group, bevel=0.008)
    return group


def build_glass(mats):
    group = root("CylinderGlass")
    segments = 64
    height = 2.55
    outer = 0.46
    inner = 0.433
    vertices = []
    for radius, z in ((outer, 0), (outer, height), (inner, 0.04), (inner, height)):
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
    cylinder("CylinderGlass_bottom", 0.455, 0.045, (0, 0, 0.025), mats["glass"], group, bevel=0.008)
    return group


def build_liquid(mats):
    group = root("HoneyLiquid")
    cylinder("HoneyLiquid_body", 0.423, 2.27, (0, 0, 1.175), mats["honey"], group, vertices=64, bevel=0.015)
    cylinder("HoneyLiquid_surface", 0.421, 0.025, (0, 0, 2.3025), mats["honey_surface"], group, vertices=64, bevel=0.008)
    torus("HoneyLiquid_meniscus", 0.405, 0.016, (0, 0, 2.315), mats["honey_surface"], group)
    return group


def build_scale(mats):
    group = root("CylinderScale")
    # 200 ml occupies 90% of the glass height, matching the formal 2D panel.
    for index in range(1, 9):
        z = index * (2.295 / 8)
        major = index % 2 == 0
        width = 0.28 if major else 0.13
        cube(
            "CylinderScale_major" if major else "CylinderScale_minor",
            (width, 0.018, 0.020 if major else 0.010),
            (-0.30 + width / 2, -0.468, z),
            mats["scale"],
            group,
            0.003,
        )
    return group


def build_clip(mats):
    group = root("ReleaseClip")
    torus("ReleaseClip_ring", 0.18, 0.024, (0, 0, 2.91), mats["metal"], group)
    cylinder("ReleaseClip_hook", 0.026, 0.34, (0, 0, 3.13), mats["metal"], group, vertices=24, bevel=0.006)
    for x in (-0.19, 0.19):
        cube("ReleaseClip_jaw", (0.055, 0.11, 0.15), (x, 0, 2.91), mats["clip"], group, 0.018)
    return group


def build_ball(mats):
    group = root("SteelBall")
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=0.13, location=(0, 0, 0))
    obj = bpy.context.object
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    finish(obj, "SteelBall_chrome", mats["ball"], group)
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
        "bench_top": material("Bench · warm solid surface", "#E4E7E2", 0.52),
        "bench_body": material("Bench · blue grey cabinetry", "#91A4A8", 0.72),
        "housing": material("Rig · powder coated metal", "#EDF0EE", 0.42, 0.12),
        "back_panel": material("Rig · rear shell", "#526D78", 0.55, 0.08),
        "inside": material("Rig · contrast back panel", "#263F49", 0.82),
        "trim": material("Trim · brushed aluminium", "#879DA5", 0.32, 0.55),
        "metal": material("Metal · satin steel", "#9EADB3", 0.28, 0.72),
        "clip": material("Clip · blue steel", "#526B78", 0.30, 0.62),
        "display": material("Display · dark glass", "#20363F", 0.24, 0.15),
        "indicator": material("Indicator · amber LED", "#E9B85D", 0.35, emission=True),
        "tray": material("Tray · ceramic", "#CBD5D2", 0.46),
        "glass": material("Glass · pale borosilicate", "#C7E0E1", 0.10, alpha=0.15),
        "honey": material("Honey · translucent amber", "#E5A839", 0.24, alpha=0.74),
        "honey_surface": material("Honey · golden meniscus", "#F0C05A", 0.18, alpha=0.78),
        "scale": material("Scale · warm ceramic ink", "#FFF0C2", 0.7),
        "ball": material("Ball · polished steel", "#D7E0E3", 0.16, 0.92),
    }

    build_bench(mats)
    build_temperature_rig(mats)
    build_tray(mats)
    build_glass(mats)
    build_liquid(mats)
    build_scale(mats)
    build_clip(mats)
    build_ball(mats)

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
    print(f"Exported honey viscosity lab kit: {output}")


if __name__ == "__main__":
    main()
