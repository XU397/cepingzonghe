"""Build the detailed cartoon G4 campus kit with Blender's glTF exporter.

Run from the repository root:
  blender --background --python scripts/g4-campus-3d/build_assets.py -- \
    --output src/submodules/g4-campus-experiment/scenes/campus/assets/campus-kit.glb

Reference images are visual guides only; every model is procedural geometry.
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


def root(name, parent=None, location=(0, 0, 0), rotation=None):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = location
    if rotation:
        obj.rotation_euler = rotation
    return obj


def finish(obj, name, mat, parent, bevel=0.0):
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    if bevel:
        modifier = obj.modifiers.new("Soft cartoon edges", "BEVEL")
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
    for polygon in obj.data.polygons:
        polygon.use_smooth = len(polygon.vertices) == 4
    return finish(obj, name, mat, parent, 0.012)


def ico(name, radius, location, scale, mat, parent, subdivisions=2):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdivisions, radius=radius, location=location)
    obj = bpy.context.object
    obj.scale = scale
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    return finish(obj, name, mat, parent)


def cone(name, radius, depth, location, mat, parent):
    bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=radius, radius2=0.035, depth=depth, location=location)
    return finish(bpy.context.object, name, mat, parent, 0.015)


def torus(name, radius, tube, location, mat, parent, rotation=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=radius, minor_radius=tube, major_segments=32, minor_segments=8, location=location)
    obj = bpy.context.object
    if rotation:
        obj.rotation_euler = rotation
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    return finish(obj, name, mat, parent)


def mesh_object(name, vertices, faces, mat, parent, bevel=0.02, smooth=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    for polygon in mesh.polygons:
        polygon.use_smooth = smooth
    return finish(obj, name, mat, parent, bevel)


def pitched_roof(name, width, depth, eave, ridge, mat, parent):
    x, y = width / 2, depth / 2
    vertices = [(-x,-y,eave),(x,-y,eave),(0,-y,ridge),(-x,y,eave),(x,y,eave),(0,y,ridge)]
    faces = [(0,1,2),(3,5,4),(0,3,4,1),(0,2,5,3),(1,4,5,2)]
    return mesh_object(name, vertices, faces, mat, parent)


def hipped_roof(name, width, depth, eave, ridge, mat, parent):
    x, y = width / 2, depth / 2
    ridge_half = max(0.12, x - y * 0.70)
    vertices = [(-x,-y,eave),(x,-y,eave),(x,y,eave),(-x,y,eave),(-ridge_half,0,ridge),(ridge_half,0,ridge)]
    faces = [(0,1,5,4),(1,2,5),(2,3,4,5),(3,0,4)]
    roof = mesh_object(name, vertices, faces, mat, parent, 0.035)
    cube(f"{name}_front_fascia", (width,0.07,0.09), (0,-y,eave-0.01), mat, parent, 0.025)
    cube(f"{name}_back_fascia", (width,0.07,0.09), (0,y,eave-0.01), mat, parent, 0.025)
    for x_pos in (-0.8, -0.4, 0, 0.4, 0.8):
        cube(f"{name}_tile_seam", (0.016,depth*0.78,0.018), (x_pos*x,0,eave+0.10), mat, parent, 0.004)
    return roof


def barrel_roof(name, width, depth, eave, rise, mat, parent):
    segments = 24
    vertices = []
    for y in (-depth/2, depth/2):
        for index in range(segments+1):
            angle = math.pi * index / segments
            vertices.append((width/2*math.cos(angle),y,eave+rise*math.sin(angle)))
    faces = []
    for index in range(segments):
        faces.append((index,index+1,segments+2+index,segments+1+index))
    faces.append(tuple(reversed(range(segments+1))))
    faces.append(tuple(segments+1+index for index in range(segments+1)))
    roof = mesh_object(name, vertices, faces, mat, parent, 0.018, True)
    for y in (-depth/2-0.02, depth/2+0.02):
        points = []
        for index in range(segments+1):
            angle = math.pi*index/segments
            points.append((width/2*math.cos(angle),y,eave+rise*math.sin(angle)))
        for index in range(segments):
            a, b = points[index], points[index+1]
            mid = tuple((a[i]+b[i])/2 for i in range(3))
            length = math.dist(a,b)
            cube(f"{name}_arch_trim", (0.055,0.055,length), mid, mat, parent, 0.012, (0,0,0))
    for y in (-0.55,-0.25,0.05,0.35):
        cube(f"{name}_standing_seam", (width*0.84,0.016,0.025), (0,y,eave+rise*0.88), mat, parent, 0.006)
    return roof


def extruded_shape(name, points, depth, location, mat, parent):
    vertices = []
    for y in (-depth/2, depth/2):
        vertices.extend((x,y,z) for x,z in points)
    count = len(points)
    faces = [tuple(reversed(range(count))), tuple(range(count,count*2))]
    for index in range(count):
        nxt = (index+1)%count
        faces.append((index,nxt,count+nxt,count+index))
    obj = mesh_object(name,vertices,faces,mat,parent,0.014)
    obj.location = location
    return obj


def window_panel(name, width, height, location, rotation_z, mats, parent):
    group = root(name,parent,location,(0,0,rotation_z))
    cube(f"{name}_frame",(width+0.07,0.055,height+0.07),(0,0,0),mats["window_frame"],group,0.025)
    cube(f"{name}_glass",(width,0.035,height),(0,-0.038,0),mats["glass"],group,0.018)
    cube(f"{name}_mullion_v",(0.025,0.025,height),(0,-0.060,0),mats["trim"],group,0.004)
    cube(f"{name}_mullion_h",(width,0.025,0.025),(0,-0.060,0),mats["trim"],group,0.004)
    return group


def double_door(name, width, height, location, rotation_z, mats, parent):
    group = root(name,parent,location,(0,0,rotation_z))
    cube(f"{name}_frame",(width+0.10,0.07,height+0.09),(0,0,0),mats["trim"],group,0.025)
    for x in (-width/4,width/4):
        cube(f"{name}_leaf",(width/2-0.015,0.045,height),(x,-0.045,0),mats["door_green"],group,0.018)
        cube(f"{name}_handle",(0.025,0.025,0.16),(x*0.30,-0.075,0),mats["badge"],group,0.006)
    return group


def vent(name, location, mats, parent):
    group = root(name,parent,location)
    cube(f"{name}_body",(0.36,0.32,0.20),(0,0,0.10),mats["vent"],group,0.035)
    cube(f"{name}_cap",(0.40,0.36,0.055),(0,0,0.23),mats["vent_cap"],group,0.025)
    for z in (0.05,0.10,0.15):
        cube(f"{name}_louver",(0.25,0.022,0.018),(0,-0.171,z),mats["metal"],group,0.004)


def school_gate(mats):
    group = root("SchoolGate")
    for x in (-0.80,0.80):
        cube("Gate_base",(0.46,0.50,0.20),(x,0,0.10),mats["ochre"],group,0.045)
        cube("Gate_pillar",(0.36,0.40,1.22),(x,0,0.76),mats["wall"],group,0.045)
        cube("Gate_neck",(0.42,0.46,0.18),(x,0,1.40),mats["wall"],group,0.03)
        cube("Gate_cap_lower",(0.52,0.56,0.14),(x,0,1.54),mats["roof_coral"],group,0.04)
        cube("Gate_cap_top",(0.42,0.46,0.10),(x,0,1.65),mats["roof_coral"],group,0.035)
    cube("Gate_lintel",(1.75,0.25,0.24),(0,0,1.45),mats["roof_yellow"],group,0.035)
    cube("Gate_sign_frame",(0.76,0.06,0.34),(0,-0.16,1.45),mats["window_frame"],group,0.055)
    cube("Gate_sign_face",(0.66,0.035,0.25),(0,-0.20,1.45),mats["trim"],group,0.04)
    for x in (-0.12,0.12):
        cube("Gate_sign_symbol",(0.10,0.022,0.14),(x,-0.225,1.45),mats["window_frame"],group,0.012)
    for side in (-1,1):
        hinge = root("Gate_left_hinge" if side<0 else "Gate_right_hinge",group,(side*0.64,0,0.18),(0,0,side*-math.pi/2))
        center = -side*0.27
        cube("Gate_leaf_top",(0.58,0.055,0.055),(center,0,0.66),mats["gate_metal"],hinge,0.012)
        cube("Gate_leaf_bottom",(0.58,0.055,0.055),(center,0,0.04),mats["gate_metal"],hinge,0.012)
        for x in (center-0.27,center+0.27):
            cube("Gate_leaf_side",(0.05,0.055,0.66),(x,0,0.35),mats["gate_metal"],hinge,0.012)
        for offset in (-0.15,0,0.15):
            cube("Gate_leaf_bar",(0.028,0.035,0.58),(center+offset,0,0.35),mats["gate_metal"],hinge,0.008)
        for z in (0.12,0.58):
            cylinder("Gate_hinge_pin",0.035,0.09,(0,0,z),mats["gate_metal"],hinge,vertices=16)
    return group


def teaching_building(mats):
    group = root("TeachingBuilding")
    cube("Teaching_plinth",(2.62,1.62,0.18),(0,0,0.09),mats["ochre"],group,0.055)
    cube("Teaching_walls",(2.42,1.42,1.75),(0,0,1.02),mats["wall"],group,0.055)
    for z in (0.63,1.16,1.88):
        cube("Teaching_front_band",(2.50,0.08,0.075),(0,-0.735,z),mats["trim"],group,0.02)
        cube("Teaching_back_band",(2.50,0.08,0.075),(0,0.735,z),mats["trim"],group,0.02)
    hipped_roof("Teaching_hipped_roof",2.70,1.72,1.94,2.42,mats["roof_coral"],group)
    for z in (0.43,0.94,1.47):
        for x in (-0.94,-0.62,0.62,0.94):
            window_panel("Teaching_front_window",0.25,0.28,(x,-0.735,z),0,mats,group)
        for x in (-0.90,-0.60,-0.30,0,0.30,0.60,0.90):
            window_panel("Teaching_back_window",0.22,0.27,(x,0.735,z),math.pi,mats,group)
        for y in (-0.42,0,0.42):
            window_panel("Teaching_side_window",0.25,0.27,(1.235,y,z),math.pi/2,mats,group)
    double_door("Teaching_double_door",0.48,0.58,(0,-0.77,0.40),0,mats,group)
    cube("Teaching_portico_wall",(0.68,0.24,0.66),(0,-0.83,0.62),mats["trim"],group,0.035)
    for x in (-0.37,0.37):
        cube("Teaching_portico_pillar",(0.12,0.16,0.74),(x,-1.00,0.46),mats["trim"],group,0.025)
        cube("Teaching_portico_foot",(0.18,0.22,0.10),(x,-1.00,0.10),mats["trim"],group,0.02)
    pitched_roof("Teaching_portico_roof",0.96,0.64,0.87,1.18,mats["roof_coral"],group).location.y=-0.84
    pitched_roof("Teaching_center_gable",0.78,0.36,1.89,2.20,mats["roof_coral"],group).location.y=-0.77
    cylinder("Teaching_flagpole",0.025,0.82,(0.78,0,2.62),mats["metal"],group,vertices=16)
    cube("Teaching_red_flag",(0.46,0.035,0.28),(1.02,0,2.88),mats["flag"],group,0.015)
    ico("Teaching_flag_finial",0.05,(0.78,0,3.05),(1,1,1),mats["badge"],group)
    return group


def gymnasium(mats):
    group = root("Gymnasium")
    cube("Gym_plinth",(2.55,1.90,0.18),(0,0,0.09),mats["ochre"],group,0.05)
    cube("Gym_walls",(2.20,1.58,0.92),(0,0,0.59),mats["wall"],group,0.05)
    for x in (-1.08,1.08):
        for y in (-0.77,0.77):
            cube("Gym_corner_pillar",(0.16,0.18,0.94),(x,y,0.61),mats["roof_orange"],group,0.025)
    barrel_roof("Gym_barrel_roof",2.38,1.82,1.02,0.58,mats["roof_mint"],group)
    for x in (-0.83,-0.52,0.52,0.83):
        window_panel("Gym_front_tall_window",0.20,0.57,(x,-0.815,0.68),0,mats,group)
        window_panel("Gym_back_tall_window",0.20,0.57,(x,0.815,0.68),math.pi,mats,group)
    for y in (-0.60,-0.36,-0.12,0.12,0.36,0.60):
        window_panel("Gym_side_tall_window",0.16,0.58,(1.12,y,0.67),math.pi/2,mats,group)
    double_door("Gym_door",0.46,0.58,(0,-0.84,0.43),0,mats,group)
    cube("Gym_canopy",(0.86,0.52,0.12),(0,-0.96,0.84),mats["roof_teal"],group,0.035)
    for x in (-0.35,0.35):
        cube("Gym_canopy_pillar",(0.10,0.12,0.63),(x,-1.12,0.42),mats["trim"],group,0.022)
    cylinder("Gym_basketball",0.17,0.055,(0,-0.84,1.25),mats["basketball"],group,(math.pi/2,0,0))
    cube("Gym_basketball_line_v",(0.022,0.022,0.29),(0,-0.875,1.25),mats["window_frame"],group,0.005)
    cube("Gym_basketball_line_h",(0.29,0.022,0.022),(0,-0.875,1.25),mats["window_frame"],group,0.005)
    double_door("Gym_service_door",0.30,0.48,(0,0.84,0.37),math.pi,mats,group)
    return group


def capsule_points(width, depth, segments=20):
    radius = depth/2
    straight = max(0,(width-depth)/2)
    points = []
    for index in range(segments+1):
        angle = -math.pi/2 + math.pi*index/segments
        points.append((straight+radius*math.cos(angle),radius*math.sin(angle)))
    for index in range(segments+1):
        angle = math.pi/2 + math.pi*index/segments
        points.append((-straight+radius*math.cos(angle),radius*math.sin(angle)))
    return points


def capsule_surface(name,width,depth,z,mat,parent):
    points = capsule_points(width,depth)
    return mesh_object(name,[(x,y,z) for x,y in points],[tuple(range(len(points)))],mat,parent,0.008)


def capsule_ring(name,width,depth,inset,thickness,z,mat,parent):
    outer = capsule_points(width,depth)
    inner = capsule_points(width-2*inset,depth-2*inset)
    count = len(outer)
    vertices = [(x,y,z) for x,y in outer]+[(x,y,z) for x,y in inner]
    faces = []
    for index in range(count-1):
        faces.append((index,index+1,count+index+1,count+index))
    return mesh_object(name,vertices,faces,mat,parent,0.003)


def playground(mats):
    group = root("Playground")
    capsule_surface("Playground_apron",3.10,2.18,0.03,mats["paving"],group)
    capsule_surface("Playground_track",2.92,1.96,0.07,mats["track"],group)
    capsule_surface("Playground_field",2.20,1.24,0.10,mats["field"],group)
    for inset in (0.08,0.24,0.40,0.56):
        capsule_ring("Playground_lane_line",2.90,1.94,inset,0.016,0.095,mats["line"],group)
    for x in (-0.72,0.72):
        cube("Playground_field_sideline",(0.025,1.02,0.018),(x,0,0.13),mats["line"],group,0.003)
    for y in (-0.51,0.51):
        cube("Playground_field_outline",(1.46,0.025,0.018),(0,y,0.13),mats["line"],group,0.003)
    cube("Playground_center_line",(0.025,1.02,0.018),(0,0,0.13),mats["line"],group,0.003)
    torus("Playground_center_circle",0.23,0.012,(0,0,0.14),mats["line"],group)
    for side in (-1,1):
        x = side*0.92
        for y in (-0.25,0.25):
            cube("Playground_goal_post",(0.035,0.035,0.36),(x,y,0.30),mats["line"],group,0.008)
        cube("Playground_goal_bar",(0.035,0.54,0.035),(x,0,0.48),mats["line"],group,0.008)
        cube("Playground_goal_back",(0.035,0.54,0.32),(x+side*0.16,0,0.29),mats["line"],group,0.008)
        for y in (-0.18,-0.06,0.06,0.18):
            cube("Playground_goal_net",(0.02,0.015,0.28),(x+side*0.18,y,0.29),mats["line"],group,0.003)
    cube("Playground_bench_seat",(0.62,0.20,0.08),(0,-1.03,0.20),mats["roof_orange"],group,0.025)
    cube("Playground_bench_back",(0.62,0.06,0.22),(0,-1.12,0.34),mats["roof_orange"],group,0.02)
    for x in (-0.23,0.23):
        cube("Playground_bench_leg",(0.05,0.14,0.18),(x,-1.03,0.10),mats["metal"],group,0.012)
    for x in (-0.62,0.62):
        cylinder("Playground_lamp_base",0.08,0.10,(x,1.00,0.10),mats["metal"],group)
        cylinder("Playground_lamp_pole",0.028,0.88,(x,1.00,0.56),mats["metal"],group,vertices=16)
        ico("Playground_lamp_shade",0.12,(x,1.00,1.04),(1,1,0.55),mats["light"],group)
    return group


def cafeteria(mats):
    group = root("Cafeteria")
    cube("Cafeteria_plinth",(2.48,1.62,0.17),(0,0,0.085),mats["ochre"],group,0.05)
    cube("Cafeteria_walls",(2.20,1.38,1.04),(0,0,0.66),mats["wall"],group,0.05)
    pitched_roof("Cafeteria_main_roof",2.48,1.66,1.18,1.72,mats["roof_yellow"],group)
    pitched_roof("Cafeteria_front_gable",0.86,0.44,1.15,1.51,mats["roof_yellow"],group).location.y=-0.79
    for x in (-0.69,0.69):
        window_panel("Cafeteria_front_window",0.64,0.43,(x,-0.715,0.68),0,mats,group)
        window_panel("Cafeteria_back_window",0.60,0.40,(x,0.715,0.68),math.pi,mats,group)
    for y in (-0.35,0.35):
        window_panel("Cafeteria_side_window",0.48,0.40,(1.12,y,0.69),math.pi/2,mats,group)
    double_door("Cafeteria_door",0.46,0.60,(0,-0.75,0.43),0,mats,group)
    for index in range(7):
        x = -0.42+index*0.14
        cube("Cafeteria_awning",(0.135,0.50,0.075),(x,-0.92,0.88),mats["awning_green"] if index%2==0 else mats["trim"],group,0.025)
        ico("Cafeteria_awning_drop",0.075,(x,-1.16,0.82),(1,0.40,0.65),mats["awning_green"] if index%2==0 else mats["trim"],group)
    for x in (-0.48,0.48):
        cube("Cafeteria_awning_post",(0.09,0.10,0.65),(x,-1.05,0.40),mats["trim"],group,0.02)
    cylinder("Cafeteria_plate_icon",0.17,0.04,(0,-0.76,1.27),mats["roof_orange"],group,(math.pi/2,0,0))
    cylinder("Cafeteria_plate_inner",0.11,0.045,(0,-0.79,1.27),mats["badge"],group,(math.pi/2,0,0))
    cube("Cafeteria_spoon",(0.035,0.025,0.22),(0.24,-0.78,1.27),mats["roof_orange"],group,0.01)
    for x in (0.38,0.72):
        vent("Cafeteria_roof_vent",(x,0.30,1.50),mats,group)
    double_door("Cafeteria_service_door",0.32,0.52,(0,0.75,0.39),math.pi,mats,group)
    return group


def library(mats):
    group = root("Library")
    cube("Library_plinth",(2.52,1.64,0.18),(0,0,0.09),mats["ochre"],group,0.05)
    cube("Library_walls",(2.26,1.40,1.46),(0,0,0.86),mats["wall"],group,0.05)
    cube("Library_floor_band",(2.34,1.48,0.08),(0,0,0.90),mats["trim"],group,0.02)
    hipped_roof("Library_hipped_roof",2.54,1.70,1.65,2.15,mats["roof_teal"],group)
    for z in (0.47,1.20):
        for x in (-0.83,0.83):
            window_panel("Library_front_window",0.40,0.38,(x,-0.725,z),0,mats,group)
        for x in (-0.72,0,0.72):
            window_panel("Library_back_window",0.38,0.36,(x,0.725,z),math.pi,mats,group)
        for y in (-0.36,0.36):
            window_panel("Library_side_window",0.40,0.36,(1.155,y,z),math.pi/2,mats,group)
    outer = [(-0.59,0),(0.59,0),(0.59,0.93)]
    outer += [(0.59*math.cos(math.pi*i/20),0.93+0.59*math.sin(math.pi*i/20)) for i in range(1,21)]
    extruded_shape("Library_arch_frame",outer,0.16,(0,-0.79,0.17),mats["trim"],group)
    inner = [(-0.45,0),(0.45,0),(0.45,0.88)]
    inner += [(0.45*math.cos(math.pi*i/20),0.88+0.45*math.sin(math.pi*i/20)) for i in range(1,21)]
    extruded_shape("Library_arch_glass",inner,0.06,(0,-0.89,0.43),mats["glass"],group)
    for x in (-0.22,0,0.22):
        cube("Library_arch_mullion",(0.025,0.035,0.86),(x,-0.935,0.92),mats["trim"],group,0.004)
    for z in (0.80,1.08,1.34):
        cube("Library_arch_crossbar",(0.82,0.035,0.025),(0,-0.935,z),mats["trim"],group,0.004)
    double_door("Library_door",0.48,0.62,(0,-0.93,0.47),0,mats,group)
    cube("Library_book_left",(0.22,0.05,0.24),(-0.10,-0.98,0.91),mats["book"],group,0.018,(0,-0.18,0))
    cube("Library_book_right",(0.22,0.05,0.24),(0.10,-0.98,0.91),mats["book"],group,0.018,(0,0.18,0))
    return group


def science_lab(mats):
    group = root("ScienceLab")
    cube("Lab_plinth",(2.48,1.62,0.18),(0,0,0.09),mats["ochre"],group,0.05)
    cube("Lab_walls",(2.22,1.38,1.45),(0,0,0.87),mats["wall"],group,0.05)
    cube("Lab_floor_band",(2.26,1.42,0.06),(0,0,0.86),mats["trim"],group,0.015)
    for x in (-1.09,1.09):
        for y in (-0.67,0.67):
            cube("Lab_blue_corner",(0.16,0.16,1.45),(x,y,0.87),mats["corner_blue"],group,0.025)
    cube("Lab_flat_roof",(2.32,1.50,0.10),(0,0,1.63),mats["trim"],group,0.025)
    for y in (-0.72,0.72):
        cube("Lab_parapet",(2.40,0.12,0.20),(0,y,1.72),mats["roof_teal"],group,0.025)
    for x in (-1.14,1.14):
        cube("Lab_parapet",(0.12,1.36,0.20),(x,0,1.72),mats["roof_teal"],group,0.025)
    for z in (0.47,1.19):
        for x in (-0.70,0.70):
            window_panel("Lab_front_window",0.58,0.36,(x,-0.715,z),0,mats,group)
        for y in (-0.34,0.34):
            window_panel("Lab_side_window",0.44,0.36,(1.13,y,z),math.pi/2,mats,group)
    for x in (-0.72,0,0.72):
        window_panel("Lab_back_window",0.48,0.35,(x,0.715,1.19),math.pi,mats,group)
    for x in (-0.70,0.70):
        window_panel("Lab_back_lower_window",0.48,0.35,(x,0.715,0.47),math.pi,mats,group)
    double_door("Lab_door",0.48,0.60,(0,-0.76,0.43),0,mats,group)
    cube("Lab_canopy",(0.90,0.52,0.12),(0,-0.92,0.84),mats["roof_teal"],group,0.03)
    flask = [(-0.19,0),(0.19,0),(0.10,0.18),(0.055,0.36),(-0.055,0.36),(-0.10,0.18)]
    extruded_shape("Lab_flask_icon",flask,0.06,(0,-0.77,1.10),mats["roof_teal"],group)
    cube("Lab_flask_liquid",(0.22,0.025,0.07),(0,-0.81,1.18),mats["glass"],group,0.012)
    for x in (-0.62,0.62):
        vent("Lab_roof_vent",(x,0.28,1.67),mats,group)
    double_door("Lab_service_door",0.32,0.52,(0,0.76,0.39),math.pi,mats,group)
    return group


def star_marker(mats):
    group = root("StarMarker")
    cylinder("StarMarker_pole",0.027,0.74,(0,0,0.42),mats["metal"],group,vertices=16)
    vertices = []
    for y in (-0.045,0.045):
        for index in range(10):
            angle = math.pi/2+index*math.pi/5
            radius = 0.34 if index%2==0 else 0.16
            vertices.append((radius*math.cos(angle),y,1.02+radius*math.sin(angle)))
    faces = [tuple(reversed(range(10))),tuple(range(10,20))]
    for index in range(10):
        nxt=(index+1)%10
        faces.append((index,nxt,10+nxt,10+index))
    mesh_object("StarMarker_star",vertices,faces,mats["star"],group,0.018)
    return group


def trees_and_flowers(mats):
    broadleaf = root("TreeRound")
    cylinder("TreeRound_trunk",0.085,0.58,(0,0,0.29),mats["trunk"],broadleaf,vertices=12)
    ico("TreeRound_crown_a",0.48,(-0.15,0,0.80),(1,0.9,1.1),mats["leaf"],broadleaf)
    ico("TreeRound_crown_b",0.40,(0.25,0.04,0.83),(1,0.9,1),mats["leaf_light"],broadleaf)
    ico("TreeRound_crown_c",0.35,(0.03,-0.18,1.10),(1,1,0.9),mats["leaf"],broadleaf)
    pine = root("TreePine")
    cylinder("TreePine_trunk",0.07,0.46,(0,0,0.23),mats["trunk"],pine,vertices=12)
    cone("TreePine_lower",0.46,0.75,(0,0,0.65),mats["pine"],pine)
    cone("TreePine_upper",0.35,0.67,(0,0,1.02),mats["pine_light"],pine)
    flowers = root("FlowerPatch")
    cube("FlowerPatch_grass",(0.75,0.42,0.07),(0,0,0.035),mats["leaf_light"],flowers,0.12)
    for index,x in enumerate((-0.25,0,0.25)):
        cylinder("FlowerPatch_stem",0.015,0.20,(x,0,0.16),mats["leaf"],flowers,vertices=10)
        ico("FlowerPatch_bloom",0.10,(x,0,0.29),(1,1,0.55),mats["flower_pink"] if index%2 else mats["flower_yellow"],flowers,subdivisions=1)


def lamp(mats):
    group=root("Lamp")
    cylinder("Lamp_base",0.10,0.10,(0,0,0.05),mats["metal"],group)
    cylinder("Lamp_pole",0.032,1.12,(0,0,0.61),mats["metal"],group,vertices=12)
    cube("Lamp_arm",(0.32,0.045,0.045),(0.13,0,1.15),mats["metal"],group,0.015)
    cube("Lamp_shade",(0.24,0.18,0.08),(0.26,0,1.10),mats["roof_yellow"],group,0.025)
    cube("Lamp_light",(0.18,0.13,0.025),(0.26,0,1.05),mats["light"],group,0.01)


def runner(name, shirt, mats):
    group = root(name)
    cube(f"{name}_body",(0.28,0.20,0.36),(0,0,0.49),shirt,group,0.065)
    cube(f"{name}_backpack",(0.24,0.12,0.27),(0,0.14,0.49),mats["roof_orange"],group,0.045)
    ico(f"{name}_head",0.17,(0,0,0.79),(1,1,1),mats["skin"],group)
    ico(f"{name}_hair",0.15,(0,0.035,0.86),(1,1,0.60),mats["hair"],group)
    cylinder(f"{name}_cap",0.18,0.08,(0,0,0.93),mats["roof_yellow"],group,vertices=20)
    cube(f"{name}_cap_brim",(0.20,0.15,0.035),(0,-0.12,0.91),mats["roof_yellow"],group,0.025)
    for side,label in ((-1,"Left"),(1,"Right")):
        cube(f"{name}_Arm{label}",(0.075,0.09,0.30),(side*0.19,0,0.49),shirt,group,0.03)
        cube(f"{name}_Leg{label}",(0.085,0.11,0.29),(side*0.08,0,0.18),mats["door"],group,0.025)
        cube(f"{name}_Shoe{label}",(0.10,0.18,0.07),(side*0.08,-0.04,0.035),mats["trim"],group,0.025)
    return group


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--output",required=True)
    args=parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for data in list(bpy.data.materials):
        bpy.data.materials.remove(data)
    mats={
        "wall":material("Warm ivory walls","F8E9C6"),
        "trim":material("Cream trim","FFF7DF"),
        "paving":material("Warm playground apron","E8D4A9"),
        "glass":material("Turquoise glazing","65BFC4",0.28,0.05),
        "window_frame":material("Warm window frames","B47A3E"),
        "door":material("Deep trousers","355B62"),
        "door_green":material("Green double doors","659D55"),
        "metal":material("Satin blue metal","65767B",0.42,0.30),
        "badge":material("Golden details","FFD45E"),
        "ochre":material("Warm ochre plinth","EAB44F"),
        "roof_coral":material("Orange coral roof","E98B55"),
        "roof_yellow":material("Golden yellow roof","F4C64E"),
        "roof_teal":material("Teal roof","59A99A"),
        "roof_mint":material("Mint barrel roof","8FD4AF"),
        "roof_orange":material("Orange details","E99B4F"),
        "awning_green":material("Green awning","7CA963"),
        "flag":material("Teaching red flag","E64343"),
        "track":material("Playground coral track","E98461"),
        "field":material("Playground green field","7DBA55"),
        "line":material("Sports field white lines","FFF9E9"),
        "book":material("Library golden book","F4C66B"),
        "star":material("Checkpoint golden star","FFC942",0.45),
        "trunk":material("Tree bark","8B694C"),
        "leaf":material("Broadleaf green","65A75F"),
        "leaf_light":material("Broadleaf light green","8BC774"),
        "pine":material("Pine green","4C8B69"),
        "pine_light":material("Pine tips","70AC7B"),
        "flower_pink":material("Pink flowers","F193A8"),
        "flower_yellow":material("Yellow flowers","FFD66B"),
        "light":material("Warm lamp glass","FFF1B8",0.25),
        "skin":material("Runner warm skin","F2C79D"),
        "hair":material("Runner hair","675047"),
        "runner_blue":material("Runner blue shirt","5A9FD2"),
        "runner_orange":material("Runner orange shirt","ED9659"),
        "runner_purple":material("Runner purple shirt","A48AC4"),
        "gate_metal":material("Gate teal metal","4F9E92",0.40,0.20),
        "vent":material("Vent boxes","B7B5A8"),
        "vent_cap":material("Vent caps","D4D0C0"),
        "basketball":material("Basketball orange","E9A13E"),
        "corner_blue":material("Lab blue corners","8BBBD3"),
    }
    school_gate(mats)
    teaching_building(mats)
    gymnasium(mats)
    playground(mats)
    cafeteria(mats)
    library(mats)
    science_lab(mats)
    star_marker(mats)
    trees_and_flowers(mats)
    lamp(mats)
    runner("RunnerBlue",mats["runner_blue"],mats)
    runner("RunnerOrange",mats["runner_orange"],mats)
    runner("RunnerPurple",mats["runner_purple"],mats)
    output=Path(args.output).resolve()
    output.parent.mkdir(parents=True,exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(output),export_format="GLB",export_apply=True,export_yup=True,export_materials="EXPORT",export_cameras=False,export_lights=False)
    print(f"Detailed G4 campus kit exported: {output}")


if __name__=="__main__":
    main()
