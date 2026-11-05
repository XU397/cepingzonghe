"""Build the G4 route-sandbox model kit with Blender's glTF exporter.

Run from the repository root:
  blender --background --python scripts/g4-route-sandbox/build_assets.py -- \
    --output src/submodules/g4-experiment/dev/assets/route-sandbox-kit.glb

No external assets, fonts, textures or Blender add-ons are required.
"""

import argparse
import math
from pathlib import Path
import sys

import bpy


def linear_channel(value):
    return value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4


def color(hex_value):
    value = hex_value.lstrip("#")
    return tuple(linear_channel(int(value[i : i + 2], 16) / 255) for i in (0, 2, 4)) + (1,)


def material(name, hex_value, roughness=0.72, metallic=0.0):
    result = bpy.data.materials.new(name)
    result.diffuse_color = color(hex_value)
    result.use_nodes = True
    shader = result.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = color(hex_value)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metallic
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
        modifier = obj.modifiers.new("Soft miniature edges", "BEVEL")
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


def cylinder(name, radius, depth, location, mat, parent, rotation=None, vertices=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=location)
    obj = bpy.context.object
    if rotation:
        obj.rotation_euler = rotation
    return finish(obj, name, mat, parent, 0.012)


def ico(name, radius, location, scale, mat, parent):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=radius, location=location)
    obj = bpy.context.object
    obj.scale = scale
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    return finish(obj, name, mat, parent)


def cone(name, radius, depth, location, mat, parent):
    bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=radius, radius2=0.035, depth=depth, location=location)
    return finish(bpy.context.object, name, mat, parent, 0.015)


def pitched_roof(name, width, depth, eave, ridge, mat, parent):
    x = width / 2
    y = depth / 2
    vertices = [
        (-x, -y, eave), (x, -y, eave), (0, -y, ridge),
        (-x, y, eave), (x, y, eave), (0, y, ridge),
    ]
    faces = [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (0, 2, 5, 3), (1, 4, 5, 2)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return finish(obj, name, mat, parent, 0.025)


def station(name, roof_mat, mats, south=False):
    group = root(name)
    cube(f"{name}_platform", (2.65, 1.65, 0.16), (0, 0, 0.08), mats["platform"], group, 0.07)
    cube(f"{name}_building", (1.95, 0.92, 0.86), (0, 0.08, 0.57), mats["wall"], group, 0.055)
    pitched_roof(f"{name}_roof", 2.28, 1.26, 1.0, 1.43, roof_mat, group)
    cube(f"{name}_canopy", (2.35, 0.56, 0.10), (0, -0.77, 0.70), roof_mat, group, 0.035)
    for x_pos in (-0.91, 0.91):
        cylinder(f"{name}_canopy_post", 0.035, 0.54, (x_pos, -0.88, 0.37), mats["metal"], group)
    for x_pos in (-0.63, 0.63):
        cube(f"{name}_window", (0.38, 0.035, 0.34), (x_pos, -0.397, 0.62), mats["glass"], group, 0.025)
        cube(f"{name}_window_bar", (0.025, 0.044, 0.34), (x_pos, -0.42, 0.62), mats["trim"], group, 0.005)
    cube(f"{name}_door", (0.38, 0.045, 0.58), (0, -0.41, 0.40), mats["door"], group, 0.025)
    cube(f"{name}_sign", (0.92, 0.055, 0.22), (0, -0.435, 0.91), mats["trim"], group, 0.025)
    for x_pos in (-0.25, 0.0, 0.25):
        cube(f"{name}_sign_mark", (0.14, 0.018, 0.055), (x_pos, -0.47, 0.91), roof_mat, group, 0.01)
    if south:
        for x_pos in (-1.03, 1.03):
            cube(f"{name}_side_window", (0.22, 0.035, 0.34), (x_pos, -0.397, 0.62), mats["glass"], group, 0.02)
    else:
        cylinder(f"{name}_clock", 0.12, 0.035, (0, -0.45, 1.16), mats["trim"], group, (math.pi / 2, 0, 0))
        cylinder(f"{name}_clock_face", 0.09, 0.04, (0, -0.47, 1.16), mats["clock"], group, (math.pi / 2, 0, 0))
    return group


def house(mats):
    group = root("House")
    cube("House_foundation", (1.64, 1.40, 0.14), (0, 0, 0.07), mats["platform"], group, 0.06)
    cube("House_walls", (1.38, 1.12, 0.91), (0, 0, 0.58), mats["house_wall"], group, 0.045)
    pitched_roof("House_roof", 1.70, 1.44, 1.03, 1.58, mats["house_roof"], group)
    cube("House_door", (0.34, 0.05, 0.62), (0, -0.585, 0.43), mats["door"], group, 0.025)
    for x_pos in (-0.44, 0.44):
        cube("House_window", (0.32, 0.045, 0.34), (x_pos, -0.585, 0.66), mats["glass"], group, 0.025)
        cube("House_window_bar", (0.025, 0.055, 0.34), (x_pos, -0.61, 0.66), mats["trim"], group, 0.005)
    cube("House_chimney", (0.24, 0.26, 0.55), (0.43, 0.24, 1.37), mats["chimney"], group, 0.025)
    cube("House_step", (0.55, 0.30, 0.10), (0, -0.75, 0.14), mats["platform"], group, 0.035)
    return group


def bus(mats):
    group = root("Bus")
    cube("Bus_body", (0.64, 1.38, 0.50), (0, 0, 0.43), mats["bus"], group, 0.10)
    cube("Bus_roof", (0.60, 1.20, 0.20), (0, 0.03, 0.73), mats["bus_roof"], group, 0.07)
    cube("Bus_windscreen", (0.48, 0.035, 0.27), (0, -0.695, 0.57), mats["glass"], group, 0.035)
    cube("Bus_rear_window", (0.44, 0.035, 0.23), (0, 0.695, 0.57), mats["glass"], group, 0.03)
    for x_pos in (-0.325, 0.325):
        for y_pos in (-0.36, 0.02, 0.40):
            cube("Bus_side_window", (0.025, 0.29, 0.24), (x_pos, y_pos, 0.58), mats["glass"], group, 0.025)
    for x_pos in (-0.35, 0.35):
        for y_pos in (-0.43, 0.43):
            cylinder("Bus_tyre", 0.17, 0.10, (x_pos, y_pos, 0.23), mats["tyre"], group, (0, math.pi / 2, 0), 20)
            cylinder("Bus_hub", 0.075, 0.112, (x_pos, y_pos, 0.23), mats["metal"], group, (0, math.pi / 2, 0), 16)
    for x_pos in (-0.20, 0.20):
        cube("Bus_headlight", (0.12, 0.035, 0.09), (x_pos, -0.71, 0.34), mats["light"], group, 0.025)
    cube("Bus_bumper", (0.51, 0.06, 0.07), (0, -0.72, 0.22), mats["metal"], group, 0.025)
    return group


def trees(mats):
    broadleaf = root("TreeRound")
    cylinder("TreeRound_trunk", 0.085, 0.58, (0, 0, 0.29), mats["trunk"], broadleaf, vertices=12)
    ico("TreeRound_crown_a", 0.48, (-0.15, 0, 0.80), (1, 0.9, 1.1), mats["leaf"], broadleaf)
    ico("TreeRound_crown_b", 0.40, (0.25, 0.04, 0.83), (1, 0.9, 1), mats["leaf_light"], broadleaf)
    ico("TreeRound_crown_c", 0.35, (0.03, -0.18, 1.10), (1, 1, 0.9), mats["leaf"], broadleaf)

    pine = root("TreePine")
    cylinder("TreePine_trunk", 0.07, 0.46, (0, 0, 0.23), mats["trunk"], pine, vertices=12)
    cone("TreePine_lower", 0.46, 0.75, (0, 0, 0.65), mats["pine"], pine)
    cone("TreePine_upper", 0.35, 0.67, (0, 0, 1.02), mats["pine_light"], pine)


def lamp(mats):
    group = root("Lamp")
    cylinder("Lamp_base", 0.10, 0.10, (0, 0, 0.05), mats["metal"], group)
    cylinder("Lamp_pole", 0.032, 1.12, (0, 0, 0.61), mats["metal"], group, vertices=12)
    cube("Lamp_arm", (0.32, 0.045, 0.045), (0.13, 0, 1.15), mats["metal"], group, 0.015)
    cube("Lamp_shade", (0.24, 0.18, 0.08), (0.26, 0, 1.10), mats["metal"], group, 0.025)
    cube("Lamp_light", (0.18, 0.13, 0.025), (0.26, 0, 1.05), mats["light"], group, 0.01)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", required=True)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])

    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat)

    mats = {
        "wall": material("Station · warm porcelain", "F4EBD8"),
        "north_roof": material("North station · glazed teal", "3B8D89", 0.48),
        "south_roof": material("South station · terracotta", "C86F4B", 0.58),
        "platform": material("Sandstone platforms", "C8BFA8"),
        "glass": material("Blue grey glazing", "527D8B", 0.24, 0.08),
        "trim": material("Warm white trim", "FFF8E9"),
        "door": material("Dark painted timber", "365854"),
        "metal": material("Satin dark metal", "52625E", 0.42, 0.35),
        "clock": material("Clock face", "F7F2DE"),
        "house_wall": material("House · butter plaster", "F3D8A7"),
        "house_roof": material("House · clay roof", "B95F46"),
        "chimney": material("Chimney brick", "9D6857"),
        "bus": material("Bus · warm yellow", "E6A93D", 0.48),
        "bus_roof": material("Bus · ivory roof", "F6E8C7"),
        "tyre": material("Rubber tyres", "28322F", 0.9),
        "light": material("Warm lamp glass", "FFF1B8", 0.25),
        "trunk": material("Tree bark", "806348"),
        "leaf": material("Broadleaf green", "5F8D56"),
        "leaf_light": material("Broadleaf sunlit green", "7EA865"),
        "pine": material("Pine green", "416F59"),
        "pine_light": material("Pine tips", "5B8970"),
    }

    station("NorthStation", mats["north_roof"], mats)
    station("SouthStation", mats["south_roof"], mats, south=True)
    house(mats)
    bus(mats)
    trees(mats)
    lamp(mats)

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
    print(f"G4 route-sandbox kit exported: {output}")


if __name__ == "__main__":
    main()
