"""Blender 4.3: blender -b -t 2 -P scripts/art/signal.py -- assets/meta/signal.webp 896 80"""
import bpy
import sys
from math import cos, sin, tau
from mathutils import Vector, Matrix

output, size, samples = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = int(samples)
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 3
scene.render.resolution_x = scene.render.resolution_y = int(size)
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.filepath = output
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.quality = 83
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.world = bpy.data.worlds.new("Harbour")
scene.world.color = (.018, .046, .078)
bpy.ops.object.camera_add(location=(0, 0, 8))
camera = scene.camera = bpy.context.object
camera.data.type = 'ORTHO'
camera.data.ortho_scale = 2.58

def metal(name, rough, strength=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    s = m.node_tree.nodes.get('Principled BSDF')
    s.inputs['Base Color'].default_value = (.78, .87, .94, 1)
    s.inputs['Metallic'].default_value = .98
    s.inputs['Roughness'].default_value = rough
    s.inputs['Emission Color'].default_value = (.25,.94,1,1)
    s.inputs['Emission Strength'].default_value = strength
    return m

silver = metal("Rhodium", .117)
thread = metal("Luminous edge", .16, 1.8)
axis = Matrix.Rotation(.54, 3, 'Z') @ Matrix.Rotation(-.083, 3, 'X')
# Waves travel the two sides in counterphase. The ribbon changes from
# edge-on to broadside as it turns towards the lens.
def ring(i, line=False):
    verts, faces = [], []
    rows, sides = 256, 8 if line else 32
    u = i/5
    def path(t):
        r = (1.01-.53*u*u) * (1+.075*cos(3*t+u*2))
        return Vector((r*cos(t), .78*u+.065*sin(2*t+u*2.7)+(.11 if i>0 else -.11), r*sin(t)))
    for a in range(rows):
        t = a*tau/rows
        c = path(t)
        tangent = (path(t+.001)-path(t-.001)).normalized()
        radial = tangent.cross(Vector((0,1,0))).normalized()
        normal = radial.cross(tangent)
        twist = .51*sin(2*t+u*2)+u*.8
        wide = cos(twist)*radial+sin(twist)*normal
        thin = cos(twist)*normal-sin(twist)*radial
        for b in range(sides):
            p = b*tau/sides
            w = .075+.021*sin(t*3+u)
            if line:
                v = c+wide*(w+.012+.002*cos(p))+thin*.002*sin(p)
            else:
                v = c+wide*w*cos(p)+thin*.026*sin(p)
            verts.append(axis@v)
            x,y = a*sides, ((a+1)%rows)*sides
            j = (b+1)%sides
            faces.append((x+b,y+b,y+j,x+j))
    mesh=bpy.data.meshes.new("Pulse")
    mesh.from_pydata(verts,[],faces)
    mesh.materials.append(thread if line else silver)
    for f in mesh.polygons: f.use_smooth=True
    scene.collection.objects.link(bpy.data.objects.new("Echo",mesh))

for i in [-5,-4,-3,-2,-1,1,2,3,4,5]:
    ring(i)
    if abs(i) in (1,4): ring(i,True)
bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=48,radius=.158)
bpy.context.object.data.materials.append(metal('Source',.22,3))
bpy.ops.object.shade_smooth()
def softbox(pos, w, h, color, power):
    bpy.ops.object.light_add(type='AREA',location=pos)
    lamp=bpy.context.object
    lamp.rotation_euler=(-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    data=lamp.data
    data.shape='RECTANGLE'
    data.size,data.size_y=w,h
    data.color,data.energy=color,power*.46
softbox((-2,3,2),5,1.8,(.78,.93,1),220)
softbox((1,1,-2),5,2,(.65,.78,1),280)
softbox((2,.3,1),.45,3,(1,.94,.87),87)
softbox((0,-2,-1),4,1,(.12,1,.85),105)
softbox((-.7,-2,2),4,1,(.22,.47,.8),95)
softbox((-3,-.4,-1),.4,4,(.46,.75,1),88)
bpy.ops.render.render(write_still=True)
