"""Rebuild the low-poly desk can with Blender: blender -b -P scripts/build-redbull.py."""
from math import cos, pi, sin
from pathlib import Path

import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
SEGMENTS = 48
HEIGHT = .51
RADIUS = .121

def lathe(name, profile):
    vertices = []
    for y, radius in profile:
        for i in range(SEGMENTS + 1):
            angle = pi * (2 * i / SEGMENTS - 1)
            vertices.append((radius * sin(angle), -radius * cos(angle), y))
    stride = SEGMENTS + 1
    faces = [
        (row * stride + i, row * stride + i + 1, (row + 1) * stride + i + 1, (row + 1) * stride + i)
        for row in range(len(profile) - 1) for i in range(SEGMENTS)
    ]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    uv = mesh.uv_layers.new(name="Label")
    for polygon in mesh.polygons:
        polygon.use_smooth = True
        for loop_index in polygon.loop_indices:
            vertex = mesh.loops[loop_index].vertex_index
            row, i = divmod(vertex, stride)
            uv.data[loop_index].uv = (i / SEGMENTS, profile[row][0] / HEIGHT + .5)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def ring(name, radius, thickness, level):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=48, minor_segments=8, major_radius=radius,
        minor_radius=thickness, location=(0, 0, level),
    )
    obj = bpy.context.object
    obj.name = name
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    return obj


h = HEIGHT / 2
r = RADIUS
lathe("can-body", [
    (-h + .011, .001), (-h + .011, r * .78), (-h + .012, r * .87), (-h + .024, r * .95),
    (-h + .045, r), (h - .083, r), (h - .046, r * .96), (h - .027, r * .88),
    (h - .012, r * .84),
])
ring("can-bottom-rim", r * .86, .006, -h + .009)
ring("can-top-rim", r * .85, .006, h - .009)
lathe("can-lid", [(h - .020, r * .80), (h - .020, .001)])
tab = ring("can-tab", .024, .006, h - .013)
tab.scale.x = .58
tab.location.y = -.018
bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=1, location=(0, .04, h - .018))
opening = bpy.context.object
opening.name = "can-opening"
opening.scale = (.024, .019, .002)

output = Path(__file__).resolve().parents[1] / "src/assets/models/redbull-can.glb"
bpy.ops.export_scene.gltf(filepath=str(output), export_format="GLB", export_materials="NONE")
