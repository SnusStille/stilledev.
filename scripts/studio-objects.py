"""Optional art source. Run after forge-s with Blender 4.3 --background --python scripts/studio-objects.py."""
import bpy, math, json
from math import sin,cos,pi
from mathutils import Vector
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.render.engine="CYCLES"
sc.cycles.samples=24
sc.cycles.max_bounces=5
sc.cycles.use_denoising=False
sc.render.film_transparent=True
sc.world=bpy.data.worlds.new("Softbox")
sc.world.color=(.075,.115,.18)
sc.render.image_settings.file_format='WEBP'
sc.render.image_settings.quality=93
sc.render.image_settings.color_mode='RGBA'
sc.view_settings.view_transform="AgX"
sc.view_settings.look="AgX - Medium High Contrast"
def mat(name,c,metal=.72,rough=.19,light=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    v=m.node_tree.nodes.get('Principled BSDF').inputs
    v['Base Color'].default_value=(*c,1)
    v['Metallic'].default_value=metal
    v['Roughness'].default_value=rough
    v['Coat Weight'].default_value=.38
    v['Emission Color'].default_value=(*c,1)
    v['Emission Strength'].default_value=light
    return m
chrome=mat('Platinum',(.66,.8,.93),.94,.18)
mint=mat('Jade',(.035,.68,.57))
white=mat('Pearl',(.9,.985,1),.3,.25,.16)
beam=mat('LED',(.25,.95,1),.2,.26,3)
blue=mat('Ice',(.085,.29,.88))
gold=mat('Amber',(1,.395,.035),.7,.215)
purple=mat('Iris',(.436,.14,.94))
pink=mat('Rose',(1,.265,.17),.64)
black=mat('Onyx',(.016,.038,.076))
def point(obj):
    obj.rotation_euler=(-obj.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(0,-8,2.4))
cam=sc.camera=bpy.context.object
cam.data.type="ORTHO"
point(cam)
def panel(p,w,h,energy,c):
    bpy.ops.object.light_add(type='AREA',location=p)
    l=bpy.context.object
    point(l)
    l.data.shape="RECTANGLE"
    l.data.size=w
    l.data.size_y=h
    l.data.energy=energy
    l.data.color=c
panel((-3,-3,4),2.1,5,430,(.84,1,1))
panel((4,1,3),1,6,470,(.68,.78,1))
panel((1,-4,-1.45),5,.58,205,(.63,.88,1))
panel((-3,2,-1),1.2,4,270,(.21,1,.98))
panel((.7,1,4),3,.62,290,(1,.86,.75))
def finish(m,b=0):
    o=bpy.context.object
    o.data.materials.append(m)
    if b:
        bevel=o.modifiers.new('Radius','BEVEL')
        bevel.width=b
        bevel.segments=6
        bevel.harden_normals=True
        o.modifiers.new('Faces','WEIGHTED_NORMAL')
    return o
def cube(pos,dims,m,edge=.04,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pos)
    bpy.context.object.dimensions=dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bpy.context.object.rotation_euler=rot
    return finish(m,edge)
def orb(p,r,m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=36,radius=r,location=p)
    bpy.ops.object.shade_smooth()
    return finish(m)
def torus(r,w,m,angles,at=(0,0,0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=w,major_segments=128,minor_segments=20,rotation=angles,location=at)
    bpy.ops.object.shade_smooth()
    return finish(m)
def polygon(xz,t,m):
    mesh=bpy.data.meshes.new("Profile")
    n=len(xz)
    verts=[(x,y,z) for y in [-t,t] for x,z in xz]
    mesh.from_pydata(verts,[],[list(range(n)),list(reversed(range(n,2*n)))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)])
    o=bpy.data.objects.new("Prism",mesh)
    sc.collection.objects.link(o)
    bpy.context.view_layer.objects.active=o
    finish(m,.055)
def render(slug,scale=3.12,eye=(0,-8,2.6),size=360):
    cam.location=eye
    point(cam)
    cam.data.ortho_scale=scale
    sc.render.resolution_x=sc.render.resolution_y=size
    sc.render.filepath=str(Path.cwd()/'assets/meta/objects'/(slug+'.webp'))
    bpy.ops.render.render(write_still=True)
    for o in list(sc.objects):
        if o.type in ['MESH','CURVE']: bpy.data.objects.remove(o,do_unlink=True)
# Use the actual WebGL silhouette, including its bevel normals.
geo=json.loads(Path("dist/assets/geometry/home/orbit-s.json").read_text())
mesh=bpy.data.meshes.new("Seal")
xyz=geo["position"]
vertices=[(x,-z,y) for x,y,z in zip(*[iter(xyz)]*3)]
limit=next(i for i,(x,y,z) in enumerate(vertices) if x*x+z*z>.365**2)
mesh.from_pydata(vertices[:limit],[],[(i,i+1,i+2) for i in range(0,limit,3)])
seal=bpy.data.objects.new('Seal',mesh)
sc.collection.objects.link(seal)
mesh.materials.append(chrome)
for face in mesh.polygons: face.use_smooth=True
mesh.normals_split_custom_set_from_vertices([(x,-z,y) for x,y,z in zip(*[iter(geo['normal'])]*3)][:limit])
seal.scale=(3.1,4.35,3.1)
for r,w,m,y in [(1.135,.011,beam,.02),(1.17,.029,black,.03),(1.2,.009,chrome,.03)]:
    torus(r,w,m,(pi/2,0,0),(0,y,0))
for i in range(72):
    a=2*pi*i/72
    cube((1.157*sin(a),-.004,1.157*cos(a)),(.012,.012,.042 if i%6==0 else .015),white,.002,(0,a,0))
render('seal',2.52,(-2.35,-8,1.27),660)
# Continuous trefoil surrounding a pearl.
path=bpy.data.curves.new("Intelligence","CURVE")
path.dimensions="3D"
path.bevel_depth=.173
path.bevel_resolution=6
sp=path.splines.new('POLY')
sp.points.add(359)
for i,p in enumerate(sp.points):
    t=i*pi/180
    p.co=(.425*(sin(t)+2*sin(2*t)),.47*sin(3*t),.425*(cos(t)-2*cos(2*t))-.095,1)
sp.use_cyclic_u=True
ob=bpy.data.objects.new('Knot',path)
sc.collection.objects.link(ob)
ob.data.materials.append(mint)
orb((0,0,0),.418,white)
render("budai",3.05,(1,-8,1.75))
# Slabs of fired enamel with a glowing interlayer.
for i,m in enumerate([blue,chrome,blue]):
    z=(i-1)*.52
    cube((0,0,z),(1.85,1.54,.22),m,.102)
    cube((0,0,z-.107),(1.72,1.42,.045),beam,.02)
for d in (-1,1):
    for j in (-1,1):
        cube((d*.406,j*.309,.646),(.748,.555,.057),blue if d==j else chrome,.027)
render("custom-websites",3.23,(5,-7,4.95))
polygon([(-.09,1.18),(-.93,-.1),(-.16,-.1),(-.4,-1.24),(.89,.22),(.165,.22),(.57,1.18)],.235,gold)
torus(1.13,.027,chrome,(.76,-.55,0))
orb((-1.02,-.102,-.67),.076,gold)
render("quick-fixes",3.04,(2,-8,2.6))
orb((0,0,0),.864,purple)
torus(1.225,.09,chrome,(.14,-.38,0))
torus(1.43,.014,purple,(.14,-.38,0))
orb((1.306,-.26,.49),.116,white)
for x,z,n,a in [(-.274,.077,.5,.75),(.165,.185,.865,-.792)]:
    cube((x,-.877,z), (n,.18,.183),white,.087,(0,a,0))
render("launch-check",3.24,(1.15,-8,2.1))
for y,m in [(.57,pink),(.24,chrome),(-.1,pink)]:
    polygon([(-.98,-.935),(.98,-.935),(.98,.295),(0,1.17),(-.98,.295)],.14,m)
    bpy.context.object.location.y=y
cube((0,-.309,-.419),(.64,.19,1.044),black,.05)
cube((0,-.418,-.451),(.49,.04,.961),chrome,.02)
cube((.145,-.452,-.453),(.032,.036,.23),beam,.014)
for x in (-.637,.637):
    cube((x,-.27,-.206),(.279,.11,.512),chrome,.055)
render("stillemaklarna",3.12,(4.68,-8,3.09))
