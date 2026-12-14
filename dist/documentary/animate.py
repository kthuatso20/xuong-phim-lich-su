"""Reusable cargo diorama. Run in Blender background mode."""
import bpy, math, os
from math import sin,cos,pi
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.engine='BLENDER_WORKBENCH'
sh=s.display.shading
sh.light='STUDIO'
sh.color_type='MATERIAL'
sh.show_cavity=True
sh.show_shadows=True
sh.background_type='WORLD'
s.world=bpy.data.worlds.new('Day')
s.world.color=(.42,.69,.88)
s.render.resolution_percentage=100
s.render.resolution_x=int(os.environ.get('FILM_WIDTH','1280'))
s.render.resolution_y=s.render.resolution_x*9//16
s.render.image_settings.file_format='JPEG'
s.render.image_settings.quality=91
mats={}
def piece(loc,size,color,parent=None,round=False):
 if round:bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=.5, depth=1)
 else:bpy.ops.mesh.primitive_cube_add(size=1)
 a=bpy.context.object;a.parent=parent;a.location=loc;a.scale=size
 if color not in mats:
  m=bpy.data.materials.new(str(color));m.diffuse_color=(*color,1);mats[color]=m
 a.data.materials.append(mats[color])
 return a
def group(loc):
 a=bpy.data.objects.new('Pivot',None);s.collection.objects.link(a);a.location=loc;return a
navy=(.035,.11,.19);gold=(1,.55,.03);red=(.84,.08,.03);tan=(.52,.28,.12);cream=(.89,.76,.56)
piece((0,0,-.18),(90,90,.35),cream)
piece((0,3,.01),(70,3,.03),(.2,.25,.3))
for i in range(-10,11):
 x=i*3.5
 piece((x,9,2),(3.4,4,4+cos(i)),(tan,cream,red)[i%3])
 for j in range(3):
  for z in (1,2.5):piece((x+j-1,6.97,z),(.55,.08,.8),navy)
 piece((x,3,.04),(1.5,.12,.02),cream)
for i in range(12):piece((i%6*1.1-3,5,i//6+.51),(1,1,1),tan)
actors=[]
for i in range(3):
 body=group((0,0,0));coat=[red,navy,(.06,.44,.35)][i]
 piece((0,0,1.2),(.6,.85,.86),coat,body)
 piece((0,0,2),(.79,.79,.72),gold,body,True)
 piece((0,0,2.38),(.88,.88,.19),coat,body,True)
 piece((.25,0,2.32),(.72,.7,.08),coat,body)
 piece((.73,0,1.25),(.75,.87,.71),tan,body)
 piece((.74,0,1.25),(.78,.16,.75),cream,body)
 for k in (-1,1):
  piece((.36,k*.14,2.06),(.06,.07,.11),navy,body)
  piece((.27,k*.53,1.37),(.76,.24,.29),coat,body)
  piece((.71,k*.53,1.37),(.21,.22,.25),gold,body,True)
  pivot=group((0,k*.215,.8));pivot.parent=body
  piece((0,0,-.38),(.49,.4,.75),navy,pivot)
  piece((.06,0,-.72),(.61,.4,.16),navy,pivot)
  actors.append((i,k,body,pivot))
bpy.ops.object.camera_add()
cam=bpy.context.object;s.camera=cam;cam.data.lens=40
from mathutils import Vector
for frame in range(1,91):
 t=(frame-1)/90
 for i,k,body,pivot in actors:
  body.location=(10*t-5+(i-1)*3.2,i*.58,.025*abs(sin(t*12*pi)))
  body.keyframe_insert('location',frame=frame)
  pivot.rotation_euler.y=k*.48*sin(t*12*pi+i);pivot.keyframe_insert('rotation_euler',frame=frame)
 cam.location=(10*t-5+4, -7-3*t,2.4+2*t)
 cam.rotation_euler=(Vector((10*t-5,.5,1.25))-cam.location).to_track_quat('-Z','Y').to_euler()
 cam.keyframe_insert('location',frame=frame);cam.keyframe_insert('rotation_euler',frame=frame)
s.render.filepath=os.path.abspath('frames')+os.sep
s.frame_start=1;s.frame_end=90;s.render.fps=12
s.render.use_overwrite=False
bpy.ops.render.render(animation=True)
