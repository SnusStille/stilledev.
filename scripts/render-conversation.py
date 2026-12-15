# Blender 4.3 / Cycles. Stilledev's channels.
# From the repository root: blender --background --factory-startup --python scripts/render-conversation.py
import bpy,os
from math import sin,cos,pi
from mathutils import Vector
if not bpy.app.background:
 raise RuntimeError("Run as a background Blender process")
os.makedirs('assets/images/conversation',exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.render.engine="CYCLES"
sc.cycles.samples=10
sc.cycles.max_bounces=4
sc.cycles.use_denoising=False
sc.render.film_transparent=True
sc.render.resolution_x=sc.render.resolution_y=512
sc.render.resolution_percentage=100
sc.render.image_settings.file_format='WEBP'
sc.render.image_settings.color_mode='RGBA'
sc.render.image_settings.quality=94
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
sc.world=bpy.data.worlds.new("Overcast")
sc.world.color=(.055,.087,.13)
def material(label,col,metal,rough,emit=0):
 m=bpy.data.materials.new(label);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF')
 for name,v in [('Base Color',(*col,1)),('Metallic',metal),('Roughness',rough),('Emission Color',(*col,1)),('Emission Strength',emit)]:p.inputs[name].default_value=v
 return m
chrome=material('Silver',(.7,.82,.87),.97,.2)
gold=material('Champagne',(.81,.45,.17),.95,.22)
midnight=material('Dark nickel',(.055,.108,.142),.83,.24)
aqua=material('Cut beryl',(.008,.33,.31),.65,.15)
lit=material('Ice',(.12,.85,.77),.44,.2,2.4)
honey=material('Lux',(.92,.5,.18),.4,.18,2.2)
bpy.ops.object.camera_add(location=(0,-12,6.25))
cam=bpy.context.object
def look(o,at=(0,0,2.05)):o.rotation_euler=(Vector(at)-o.location).to_track_quat('-Z','Y').to_euler()
look(cam);cam.data.type="ORTHO";cam.data.ortho_scale=5.24;sc.camera=cam
for pos,c,p,w,h in [((-3,-4,6),(.9,.98,1),480,2,6),((3,-2,7),(1,.89,.76),530,1,6),((1,2,6),(.27,.93,1),800,4,1),((-5,0,2),(.14,.72,1),260,.4,5),((4,.3,1),(1,.43,.19),240,.45,3),((0,-5,-.4),(.45,.75,1),140,5,.25)]:
 bpy.ops.object.light_add(type='AREA',location=pos);o=bpy.context.object
 o.data.energy=p;o.data.color=c;o.data.shape='RECTANGLE';o.data.size=w;o.data.size_y=h;look(o)
def render(name):
 sc.render.filepath=os.path.abspath('assets/images/conversation/'+name+'.webp')
 bpy.ops.render.render(write_still=True)
 for o in list(sc.objects):
  if o.type in ('MESH','CURVE'): bpy.data.objects.remove(o,do_unlink=True)
def stroke(points,material,radius,loop=False):
 c=bpy.data.curves.new('Polished edge','CURVE');c.dimensions='3D'
 c.bevel_depth=radius;c.bevel_resolution=4
 path=c.splines.new('POLY');path.points.add(len(points)-1);path.use_cyclic_u=loop
 for v,p in zip(path.points,points):v.co=(*p,1)
 obj=bpy.data.objects.new('Thread',c);sc.collection.objects.link(obj)
 c.materials.append(material)
def bead(point,r,m):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=32,radius=r,location=point)
 o=bpy.context.object;o.data.materials.append(m)
 for f in o.data.polygons:f.use_smooth=True
def foil(vertices,m):
 mesh=bpy.data.meshes.new('Folded leaf')
 mesh.from_pydata(vertices,[],[list(range(len(vertices)))])
 obj=bpy.data.objects.new('Fold',mesh);sc.collection.objects.link(obj)
 obj.data.materials.append(m)
 obj.modifiers.new('Sheet','SOLIDIFY').thickness=.048
 mod=obj.modifiers.new('Fold radius','BEVEL');mod.width=.014;mod.segments=3
 stroke(vertices,gold,.021,True)
ivory=material('Warm pearl',(.94,.77,.52),.58,.23)
nose=(2.18,.15,3.54)
tail=(-1.05,-.28,.42)
for sign in [1,-1]:
 fold=(-.92,sign*.15,1.63)
 wing=(-2.1,sign*1.95,2.1+sign*.16)
 trim=Vector(fold).lerp(Vector(wing),.78)
 foil([tail,fold,nose],gold if sign>0 else midnight)
 foil([fold,trim,nose],ivory if sign>0 else chrome)
 foil([trim,wing,nose],gold)
 stroke([Vector(trim)+Vector((0,0,.03)),nose],honey,.012)
render('letter')
for off,width,paint in [(0,.25,chrome),(.29,.037,lit),(-.29,.041,gold)]:
 points=[]
 for i in range(400):
  t=2*pi*i/400
  r=1.38+.48*cos(3*t)+off
  points.append((r*cos(2*t+.45),.70*sin(3*t)+.18*cos(t),2.02+r*sin(2*t+.45)))
 stroke(points,paint,width,True)
bead((0,-.08,2.05),.37,lit)
for j in range(24):
 t=2*pi*j/24
 bead((2.26*cos(t),0,2.05+2.26*sin(t)),.048 if j%6==0 else .021,lit if j%6==0 else gold)
render('knot')
