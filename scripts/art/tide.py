"""Bake the Contact relief from the Stilledev outline. Run with
blender -b -t 2 -noaudio -P scripts/art/tide.py -- /tmp/tide.webp 768 16
"""
import bpy
import bmesh
import math
import re
import sys
from pathlib import Path
from mathutils import Vector

output, size, samples = sys.argv[sys.argv.index('--')+1:]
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
scene.render.image_settings.quality = 94
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.world = bpy.data.worlds.new("Blue hour")
scene.world.color = (.015, .034, .062)
bpy.ops.object.camera_add(location=(0, 0, 430))
camera = scene.camera = bpy.context.object
camera.data.type = 'ORTHO'
camera.data.ortho_scale = 246
camera.data.clip_end = 2000

def alloy(name, color, roughness):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*(c*.017 for c in color), 1)
    shader.inputs['Metallic'].default_value = 1
    shader.inputs['Roughness'].default_value = roughness
    # Long diffusers reflected in the bowed mirror. Reflection and position
    # together give the strip lighting a finite distance from the metal.
    tree=mat.node_tree
    def node(kind):
        return tree.nodes.new("ShaderNode"+kind)
    def dot(vector, xyz):
        d=node("VectorMath")
        d.operation="DOT_PRODUCT"
        tree.links.new(vector,d.inputs[0])
        d.inputs[1].default_value=xyz
        return d.outputs["Value"]
    def mathnode(op,x,y):
        m=node("Math")
        m.operation=op
        tree.links.new(x,m.inputs[0])
        if isinstance(y,float):
            m.inputs[1].default_value=y
        else:
            tree.links.new(y,m.inputs[1])
        return m.outputs[0]
    position=node("NewGeometry").outputs["Position"]
    reflected=node("TexCoord").outputs["Reflection"]
    angle=dot(reflected,(.09,.39,-.08))
    distance=dot(position,(-.0038,.0086,0))
    bend=mathnode("SINE",dot(position,(.043,.024,.01)),0.)
    field=mathnode("ADD",mathnode("ADD",angle,distance),mathnode("MULTIPLY",bend,.112))
    field=mathnode("FRACT",mathnode("ADD",field,2.42),0.)
    ramp=node("ValToRGB")
    tree.links.new(field,ramp.inputs[0])
    stops=[(0,(.014,.06,.105)),(.07,(.025,.11,.14)),(.138,(.28,.58,.62)),
           (.16,(2.4,4.,4.7)),(.163,(.025,.085,.12)),(.22,(.035,.105,.17)),
           (.34,(.22,.44,.74)),(.365,(.68,.9,1.3)),(.37,(.08,.14,.21)),
           (.44,(.011,.032,.06)),(.59,(.18,.36,.48)),(.70,(1.8,2.4,3.)),
           (.72,(4.5,5.,5.5)),(.731,(.32,.56,.67)),(.82,(.04,.16,.22)),
           (.94,(.035,.74,.63)),(.96,(.012,.05,.101)),(1.,(.014,.06,.105))]
    r=ramp.color_ramp
    r.elements.remove(r.elements[1])
    for n,(pos,rgb) in enumerate(stops):
        el=r.elements.new(pos) if n else r.elements[0]
        el.color=(*rgb,1)
    tree.links.new(ramp.outputs[0],shader.inputs["Emission Color"])
    shader.inputs["Emission Strength"].default_value=1 if name=="Palladium" else .13
    return mat

silver = alloy('Palladium', (.79,.89,.97), .09)
titanium = alloy('Titanium', (.28,.38,.53), .115)
source = Path('assets/meta/stilledev.svg').read_text()
xy = [(float(x)-128,128-float(y)) for x,y in re.findall(r'[ML]([.0-9]+) ([.0-9]+)',source)]
if xy[0] == xy[-1]:
    xy.pop()
# Each plane is parallel to the raster seams used in the seven-part animation.
cuts = [0,65,87,111,145,169,191,256]

def slices(top,bottom):
    # Reconnect intersections along each cut in pairs. A stroke can produce
    # multiple disjoint solids at the same height, especially near the caps.
    links={}
    def add(p,q):
        links.setdefault(p,[]).append(q)
        links.setdefault(q,[]).append(p)
    for (x,y),(u,v) in zip(xy,xy[1:]+xy[:1]):
        if y>v:
            x,y,u,v = u,v,x,y
        if y>=top or v<=bottom:
            continue
        p = (x,y) if y>=bottom else (x+(u-x)*(bottom-y)/(v-y),bottom)
        q = (u,v) if v<=top else (x+(u-x)*(top-y)/(v-y),top)
        add(p,q)
    for height in (top,bottom):
        ends=sorted(p for p in links if p[1]==height and len(links[p])==1)
        for p,q in zip(ends[::2],ends[1::2]):
            add(p,q)
    while links:
        p = next(iter(links))
        loop = []
        while p in links:
            loop.append(p)
            a,b=links.pop(p)
            p=a if a in links else b
        yield [a for j,a in enumerate(loop) if (Vector(a)-Vector(loop[j-1])).length>.45]

for i,(a,b) in enumerate(zip(cuts,cuts[1:])):
    bm = bmesh.new()
    for profile in slices((128-a)*246/256-.85,(128-b)*246/256+.85):
        rings=[[bm.verts.new((x,y,z)) for x,y in profile] for z in [-10,10]]
        for ring in rings:
            bm.faces.new(ring)
        for k in range(len(profile)):
            bm.faces.new([rings[0][k-1],rings[0][k],rings[1][k],rings[1][k-1]])
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    for f in bm.faces:
        f.material_index = int(abs(f.normal.z)<.5)
        f.smooth = True
    mesh = bpy.data.meshes.new("Cut")
    bm.to_mesh(mesh)
    bm.free()
    solid = bpy.data.objects.new("Section %d"%i,mesh)
    scene.collection.objects.link(solid)
    solid.data.materials.append(silver)
    solid.data.materials.append(titanium)
    bevel=solid.modifiers.new('Round shoulders','BEVEL')
    bevel.width=1.26 if i==3 else 2.45
    bevel.segments=7
    bevel.limit_method='ANGLE'
    bevel.angle_limit=.65
    bevel.use_clamp_overlap=True
    bevel.material=0
    bevel.harden_normals=True
    normal=solid.modifiers.new('Polished faces','WEIGHTED_NORMAL')
    normal.keep_sharp=True
    solid.rotation_euler.y=math.radians(-18)
    # A shallow arc locates the highlights differently on each plane.
    solid.rotation_euler.y+=.036*math.sin(1.7*i)

def softbox(pos,width,height,color,tilt=0):
    bpy.ops.mesh.primitive_plane_add(size=1,location=pos)
    panel=bpy.context.object
    panel.rotation_mode='QUATERNION'
    panel.rotation_quaternion=(-Vector(pos)).to_track_quat('Z','Y')
    panel.rotation_mode='XYZ'
    panel.rotation_euler.rotate_axis('Z',math.radians(tilt))
    panel.scale=(width,height,1)
    panel.visible_camera=False
    mat=bpy.data.materials.new('Silk')
    mat.use_nodes=True
    tree=mat.node_tree
    e=tree.nodes.new('ShaderNodeEmission')
    e.inputs[0].default_value=(*color,1)
    tree.links.new(e.outputs[0],tree.nodes['Material Output'].inputs['Surface'])
    panel.data.materials.append(mat)

softbox((-120,80,170),380,72,(3.4,4.7,6),-27)
softbox((-140,-56,180),370,54,(.95,1.8,2.2),-25)
softbox((-120,-108,180),380,8,(7,8,11),-25)
softbox((-230,0,27),90,360,(.26,1.9,3.8))
softbox((190,0,32),50,320,(7,10,12))
softbox((155,0,-66),35,340,(.16,4.2,3.3))
softbox((0,-178,-18),360,65,(.13,3.2,2.9))
softbox((0,160,50),420,80,(9,10,12))
softbox((-30,50,-155),340,130,(.44,.68,1.75),-12)
bpy.ops.render.render(write_still=True)
