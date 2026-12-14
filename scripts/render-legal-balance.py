# Blender 4.3 / Cycles. Stilledev's counterweighted archive.
# From the repository root: blender --background --factory-startup --python scripts/render-legal-balance.py
import bpy,os
from math import sin,cos,pi
from mathutils import Vector
if not bpy.app.background:
 raise RuntimeError("Run as a background Blender process")
os.makedirs('assets/images/legal',exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.render.engine="CYCLES"
sc.cycles.samples=16
sc.cycles.max_bounces=4
sc.cycles.use_denoising=False
sc.render.film_transparent=True
sc.render.resolution_x=sc.render.resolution_y=720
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
bpy.ops.object.camera_add(location=(0,-12,4.35))
cam=bpy.context.object
def look(o,at=(0,0,2.05)):o.rotation_euler=(Vector(at)-o.location).to_track_quat('-Z','Y').to_euler()
look(cam);cam.data.type="ORTHO";cam.data.ortho_scale=5.56;sc.camera=cam
for pos,c,p,w,h in [((-3,-4,6),(.9,.98,1),480,2,6),((3,-2,7),(1,.89,.76),530,1,6),((1,2,6),(.27,.93,1),800,4,1),((-5,0,2),(.14,.72,1),260,.4,5),((4,.3,1),(1,.43,.19),240,.45,3),((0,-5,-.4),(.45,.75,1),140,5,.25)]:
 bpy.ops.object.light_add(type='AREA',location=pos);o=bpy.context.object
 o.data.energy=p;o.data.color=c;o.data.shape='RECTANGLE';o.data.size=w;o.data.size_y=h;look(o)
sets={}
def coat(m,bev=0,smooth=True):
 o=bpy.context.object;o.data.materials.append(m)
 if bev:
  mod=o.modifiers.new('Machined edge','BEVEL');mod.width=bev;mod.segments=3
  o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
 if smooth:
  for f in o.data.polygons:f.use_smooth=True
 sets.setdefault(group,[]).append(o);return o
def rod(a,b,r,m,rb=None,bev=0):
 a,b=Vector(a),Vector(b)
 bpy.ops.mesh.primitive_cone_add(vertices=64,radius1=r,radius2=r if rb==None else rb,depth=(b-a).length,location=(a+b)*.5)
 o=coat(m,bev);o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler();return o
def stack(z,h,r,m,r2=None):
 rod((0,0,z),(0,0,z+h),r,m,r2,min(h*.21,.04))
def hoop(x,y,z,r,w,m,v=0,t=0):
 bpy.ops.mesh.primitive_torus_add(location=(x,y,z),major_radius=r,minor_radius=w,major_segments=112,minor_segments=12,rotation=(v,t,0));coat(m)
def bead(x,y,z,r,m):
 bpy.ops.mesh.primitive_uv_sphere_add(radius=r,segments=32,ring_count=14,location=(x,y,z));coat(m)
group="stand"
for z,h,r,m,r2 in [(.15,.16,1.15,midnight,1.11),(.31,.075,1.11,gold,1.09),(.385,.14,1.06,chrome,.84),(.525,.08,.8,midnight,.8),(.61,.07,.63,gold,.56),(.68,.27,.54,midnight,.28),(.95,.12,.32,chrome,.3),(1.07,1.73,.222,midnight,.15),(2.8,.22,.21,gold,.31),(3.04,.26,.23,chrome,.14),(3.27,.45,.14,chrome,.018)]:
 stack(z,h,r,m,r2)
for z,r in [(.2,1.15),(.56,.8),(.97,.32),(2.81,.21)]:hoop(0,0,z,r,.016,lit)
for i in range(12):
 a=2*pi*i/12
 rod((.208*cos(a),.208*sin(a),1.08),(.153*cos(a),.153*sin(a),2.8),.025,gold if i%2 else chrome,.017)
for r,w,m in [(1.89,.036,chrome),(1.81,.012,lit),(1.68,.016,gold)]:hoop(0,.58,2.23,r,w,m,pi/2)
for i in range(72):
 a=pi*i/36
 def d(r):return(r*cos(a),.58,2.23+r*sin(a))
 rod(d(1.71 if i%6==0 else 1.777),d(1.858),.014 if i%6==0 else .008, gold if i%6 else lit)
bead(0,0,3.8,.085,lit)
group='beam'
Z=3.12
for sign in [1,-1]:
 x=sign*1.78
 rod((0,-.17,Z),(x,-.17,Z),.115,chrome,.057,.012)
 rod((0,-.17,Z-.32),(x,-.17,Z),.041,gold,.022)
 rod((0,-.17,Z+.25),(x,-.17,Z),.035,chrome,.018)
 bead(x,-.17,Z,.103,gold)
 hoop(x,-.25,Z,.072,.022,lit,pi/2)
for y,r,m in [(-.25,.408,midnight),(-.32,.37,gold),(-.39,.31,aqua),(-.46,.294,midnight)]:
 rod((0,y,Z),(0,y-.08,Z),r,m,bev=.019)
hoop(0,-.54,Z,.29,.012,lit,pi/2)
# Each pan is suspended independently at the pivot, on a three-point bridle.
for sign in [-1,1]:
 group='west' if sign==-1 else 'east'
 x=sign*1.78
 for i in [0,1,2]:
  a=2*pi*i/3+.21
  q=(x+.72*cos(a),-.17+.72*sin(a),1.47)
  rod((x,-.17,Z-.065),q,.016,chrome)
  bead(*q,.046,gold)
 for r,h,m in [(.72,1.45,gold),(.711,1.402,lit),(.606,1.296,gold),(.41,1.18,chrome)]:hoop(x,-.17,h,r,.03,m)
 rod((x,-.17,1.165),(x,-.17,1.42),.36,midnight,.73,.027)
 rod((x,-.17,1.402),(x,-.17,1.45),.71,aqua,.72,.01)
 bead(x,-.17,1.1,.105,gold)
for name in sets:
 for g,objects in sets.items():
  for o in objects:o.hide_render=g!=name
 sc.render.filepath=os.path.abspath('assets/images/legal/'+name+'.webp')
 bpy.ops.render.render(write_still=True)
