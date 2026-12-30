# The start page scene: logos roll over a clear rail into the verifier. Own model, made for Hinoki Terminal. Run logo_shape.py first.
import bpy, math, sys
from mathutils import Vector, Matrix
A=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else sys.argv[1:]
mode=A[0]; W,H,S=int(A[1]),int(A[2]),int(A[3]); frames=[int(x) for x in A[4].split('-')]; out=A[5]; N=96
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; C=bpy.context.collection
def mat(name,color,rough=.3,metal=0,trans=0,ior=1.45,coat=0,emit=None,film=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; i=b.inputs
    i['Base Color'].default_value=(*color,1); i['Roughness'].default_value=rough; i['Metallic'].default_value=metal; i['Transmission Weight'].default_value=trans; i['IOR'].default_value=ior; i['Coat Weight'].default_value=coat; i['Coat Roughness'].default_value=.04
    if film: i['Thin Film Thickness'].default_value=film; i['Thin Film IOR'].default_value=1.6
    if emit: i['Emission Color'].default_value=(*emit[0],1); i['Emission Strength'].default_value=emit[1]
    return m
def hexc(h): return tuple(((int(h[i:i+2],16)/255)**2.2) for i in (0,2,4))
BG=mat('bg',hexc('dccdb8'),.8); WHITE=mat('white',hexc('f4f2ee'),.22,coat=.6); CLEAR=mat('clear',(1,1,1),.03,trans=1,ior=1.35); GLASS=mat('glass',(1,1,1),.0,trans=1,ior=1.12); METAL=mat('metal',hexc('d8d6d8'),.16,metal=1); LIP=mat('lip',hexc('7d3fea'),.18,coat=.8); GLOW=mat('glow',hexc('9a45ff'),.4,emit=(hexc('9a35ff'),1.5)); DARK=mat('dark',hexc('1f2230'),.35)
VIO=mat('violet',hexc('a765ff'),.08,trans=.62,ior=1.4,coat=.7); PRL=mat('pearl',hexc('efe6ff'),.1,trans=.7,ior=1.45,coat=1,film=520); GOLD=mat('gold',hexc('f0b03c'),.2,metal=1)
def add(me,name,m,smooth=True,bevel=0,seg=4):
    o=bpy.data.objects.new(name,me); C.objects.link(o); o.data.materials.append(m)
    if bevel: b=o.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=seg; b.limit_method='ANGLE'
    if smooth:
        for p in me.polygons: p.use_smooth=True
        me.set_sharp_from_angle(angle=math.radians(40)) if hasattr(me,'set_sharp_from_angle') else None
    return o
def box(name,size,loc,m,bevel=.05,seg=6):
    x,y,z=[s/2 for s in size]; v=[(a,b,c) for a in(-x,x) for b in(-y,y) for c in(-z,z)]; f=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); o=add(me,name,m,True,bevel,seg); o.location=loc; return o
def lathe(name,prof,m,n=96,axis='Z'):
    v=[];f=[]
    for r,z in prof:
        for k in range(n): a=2*math.pi*k/n; v.append((r*math.cos(a),r*math.sin(a),z))
    for i in range(len(prof)-1):
        for k in range(n): f.append((i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k))
    if prof[0][0]>1e-5: f.append(tuple(reversed(range(n))))
    if prof[-1][0]>1e-5: f.append(tuple((len(prof)-1)*n+k for k in range(n)))
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); return add(me,name,m)
# a coin: the logo itself, cut out along its outline, with a rounded edge (logo.py and logo_shape.py make the two files)
import os, numpy as np
RAD=np.load('logo-r.npy'); IMG=bpy.data.images.load(os.path.abspath('logo-tex.png'))
LOGO=mat('logo',(1,1,1),.2,coat=1); nt=LOGO.node_tree; tex=nt.nodes.new('ShaderNodeTexImage'); tex.image=IMG; tex.extension='EXTEND'; bs=nt.nodes['Principled BSDF']; nt.links.new(tex.outputs['Color'],bs.inputs['Base Color']); nt.links.new(tex.outputs['Color'],bs.inputs['Emission Color']); bs.inputs['Emission Strength'].default_value=.42
SHAPE=None
def coin(*_):
    global SHAPE
    if not SHAPE:
        S=.66; T=.12; n=len(RAD); prof=[(.0,1),(.5,1),(.86,.97),(.94,.84),(.98,.6),(1,.25),(1,-.25),(.98,-.6),(.94,-.84),(.86,-.97),(.5,-1),(.0,-1)]; v=[];f=[];uv=[]
        for q,h in prof:
            for k in range(n): a=2*math.pi*k/n; r=RAD[k]*max(q,1e-4); v.append((S*r*math.cos(a),S*r*math.sin(a),T*h)); r2=RAD[k]*min(max(q,1e-4),.985); uv.append((.5+r2*math.cos(a)/2,.5+r2*math.sin(a)/2,h))
        for i in range(len(prof)-1):
            for k in range(n): f.append((i*n+k,(i+1)*n+k,(i+1)*n+(k+1)%n,i*n+(k+1)%n))
        me=bpy.data.meshes.new('logo'); me.from_pydata(v,[],f); lay=me.uv_layers.new(); 
        for l in me.loops: lay.data[l.index].uv=uv[l.vertex_index][:2]
        for p in me.polygons: p.use_smooth=True
        me.materials.append(LOGO); SHAPE=me
    e=bpy.data.objects.new('coin',None); C.objects.link(e)
    o=bpy.data.objects.new('logo',SHAPE); C.objects.link(o); o.parent=e; return e
# light
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(*hexc('efe9e2'),1); w.node_tree.nodes['Background'].inputs[1].default_value=.55
def area(loc,to,size,power,col=(1,1,1)):
    l=bpy.data.lights.new('a','AREA'); l.size=size; l.energy=power; l.color=col; o=bpy.data.objects.new('a',l); C.objects.link(o); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
area((-5,-7,9),(0,0,1),5,900,(1,.97,.93)); area((9,-5,6),(3,0,2),3.5,420,(.9,.88,1)); area((1,1.5,11),(2,0,2),4,420,(.93,.88,1)); area((-9,-3,3),(-3,0,1),3,160,(1,.92,.96))

import random,os
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); C.objects.link(co); sc.camera=co; cam.lens=60
def look(loc,to): co.location=loc; co.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
def put(m,loc,rot,k=1): o=coin(); o.location=loc; o.rotation_euler=rot; o.scale=(k,)*3; return o
transparent=True
if mode=='coin-a': put(VIO,(0,0,0),(1.25,.28,.5)); look((0,-4.6,.5),(0,0,0))
if mode=='coin-b': put(PRL,(0,0,0),(1.05,-.35,-.45)); look((0,-4.6,.5),(0,0,0))
if mode=='stack':
    random.seed(7); z=.1
    for k in range(9): put([VIO,PRL,VIO,WHITE][k%4],(random.uniform(-.05,.05),random.uniform(-.05,.05),z),(0,0,random.uniform(0,6))); z+=.205
    put(VIO,(-.02,-.02,z+.52),(1.42,.0,.18)); z=.1
    for k in range(4): put([PRL,VIO][k%2],(1.34+random.uniform(-.05,.05),-.25,z),(0,0,random.uniform(0,6))); z+=.205
    put(PRL,(-1.12,-.62,.60),(1.2,.0,-.32)); look((.12,-7.4,2.5),(.12,0,1.28)); cam.lens=62
if mode=='room':
    transparent=False; BG2=mat('bg2',hexc('e2661c'),.7); v=[];f=[]; prof=[(-14,0),(4,0)]+[(4+3*math.sin(t*math.pi/24),3-3*math.cos(t*math.pi/24)) for t in range(1,13)]+[(7,22)]
    for y,z in prof: v+=[(-30,y,z),(30,y,z)]
    for i in range(len(prof)-1): f.append((2*i,2*i+1,2*i+3,2*i+2))
    me=bpy.data.meshes.new('sweep'); me.from_pydata(v,[],f); add(me,'sweep',BG2)
    random.seed(3)
    for x,y,z,k,m in [(-6.6,-1.5,1.05,1.7,VIO),(-5.2,1.2,3.9,1.25,PRL),(-7.6,1.6,5.6,.9,VIO),(-3.6,2.4,.62,1.0,PRL),(6.7,-1.2,3.2,1.75,PRL),(5.1,1.6,5.7,1.05,VIO),(7.4,1.8,6.6,.8,VIO),(4.6,.8,.66,1.05,VIO),(3.1,2.6,.5,.8,PRL),(-1.6,3.0,6.6,.8,VIO)]: put(m,(x,y,z),(1.3+random.uniform(-.35,.35),random.uniform(-.4,.4),random.uniform(-.6,.6)),k)
    look((0,-15,3.6),(0,0,3.3)); cam.lens=38; cam.dof.use_dof=True; cam.dof.focus_distance=13.5; cam.dof.aperture_fstop=1.6; w.node_tree.nodes['Background'].inputs[1].default_value=.7
sc.render.engine='CYCLES'; cy=sc.cycles; cy.device='CPU'; cy.samples=S; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.06; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.max_bounces=12; cy.transmission_bounces=10; cy.transparent_max_bounces=8; cy.diffuse_bounces=2; cy.glossy_bounces=4; cy.caustics_reflective=False; cy.caustics_refractive=False; cy.blur_glossy=1; cy.sample_clamp_indirect=4
sc.render.resolution_x=W; sc.render.resolution_y=H; sc.render.resolution_percentage=100; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.25; sc.render.image_settings.file_format='PNG'; sc.render.use_persistent_data=True

sc.render.film_transparent=transparent; sc.cycles.film_transparent_glass=False
if transparent: sc.render.image_settings.color_mode='RGBA'
sc.render.filepath=out; bpy.ops.render.render(write_still=True)
