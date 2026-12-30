# The start page scene: proofs as glass coins roll over a clear rail into the verifier. Own model, made for Hinoki Client.
import bpy, math, sys
from mathutils import Vector, Matrix
A=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else sys.argv[1:]
mode=A[0]; W,H,S=int(A[1]),int(A[2]),int(A[3]); frames=[int(x) for x in A[4].split('-')]; out=A[5]; N=48
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; C=bpy.context.collection
def mat(name,color,rough=.3,metal=0,trans=0,ior=1.45,coat=0,emit=None,film=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; i=b.inputs
    i['Base Color'].default_value=(*color,1); i['Roughness'].default_value=rough; i['Metallic'].default_value=metal; i['Transmission Weight'].default_value=trans; i['IOR'].default_value=ior; i['Coat Weight'].default_value=coat; i['Coat Roughness'].default_value=.04
    if film: i['Thin Film Thickness'].default_value=film; i['Thin Film IOR'].default_value=1.6
    if emit: i['Emission Color'].default_value=(*emit[0],1); i['Emission Strength'].default_value=emit[1]
    return m
def hexc(h): return tuple(((int(h[i:i+2],16)/255)**2.2) for i in (0,2,4))
BG=mat('bg',hexc('dccdb8'),.8); WHITE=mat('white',hexc('f4f2ee'),.22,coat=.6); CLEAR=mat('clear',(1,1,1),.03,trans=1,ior=1.35); GLASS=mat('glass',(1,1,1),.0,trans=1,ior=1.12); METAL=mat('metal',hexc('d8d6d8'),.16,metal=1); LIP=mat('lip',hexc('ff7a1a'),.18,coat=.8); GLOW=mat('glow',hexc('ff8a2a'),.4,emit=(hexc('ff6a10'),1.5)); DARK=mat('dark',hexc('1f2230'),.35)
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
# floor and wall in one sweep
v=[];f=[]; prof=[(-14,0),(3.2,0)]+[(3.2+2.2*math.sin(t*math.pi/24),2.2-2.2*math.cos(t*math.pi/24)) for t in range(1,13)]+[(5.4,16)]
for y,z in prof: v+= [(-26,y,z),(26,y,z)]
for i in range(len(prof)-1): f.append((2*i,2*i+1,2*i+3,2*i+2))
me=bpy.data.meshes.new('sweep'); me.from_pydata(v,[],f); add(me,'sweep',BG)
# the path of the coins
def path(t): # t 0..1 from far left to the slot
    x=-9.2+t*12.2; z=.62+ .62*math.exp(-((x+2.0)/1.7)**2) + .95/(1+math.exp(-(x-1.0)*2.6)) + .55/(1+math.exp((x+6.4)*1.7)); y=-1.25+ .75/(1+math.exp(-(x+1.0)*1.1)) -.35*math.exp(-((x+5)/2)**2); return Vector((x,y,z))
P=[path(i/600) for i in range(601)]; L=[0]
for i in range(600): L.append(L[-1]+(P[i+1]-P[i]).length)
def at(s):
    import bisect
    i=min(599,max(0,bisect.bisect(L,s)-1)); k=(s-L[i])/(L[i+1]-L[i]); p=P[i].lerp(P[i+1],k); d=(P[min(600,i+3)]-P[max(0,i-2)]).normalized(); return p,d
def sweep(name,prof,m,s0=0,s1=None,n=260):
    s1=s1 or L[-1]; v=[];f=[];q=len(prof)
    for i in range(n+1):
        p,d=at(s0+(s1-s0)*i/n); side=d.cross(Vector((0,0,1))).normalized(); up=side.cross(d).normalized()
        for a,b in prof: v.append(p+side*a+up*b)
    for i in range(n):
        for k in range(q): f.append((i*q+k,i*q+(k+1)%q,(i+1)*q+(k+1)%q,(i+1)*q+k))
    f+= [tuple(range(q)),tuple(reversed([n*q+k for k in range(q)]))]
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.validate(); return add(me,name,m)
def rr(x0,z0,x1,z1,r=.04,n=5):
    c=[(x1-r,z1-r,0),(x0+r,z1-r,90),(x0+r,z0+r,180),(x1-r,z0+r,270)]; return [(cx+r*math.cos(math.radians(a+90*i/n)),cz+r*math.sin(math.radians(a+90*i/n))) for cx,cz,a in c for i in range(n+1)]
for s in(-1,1): sweep('wall',rr(s*.25-.11,-.17,s*.25+.11,.26,.09),CLEAR)
sweep('bed',rr(-.40,-.27,.40,-.13,.06),CLEAR); sweep('stripe',rr(-.105,-.125,.105,-.105,.008,2),GLOW)
for s in (1.4,4.1,6.9,9.6):
    p,_=at(s); lathe('leg',[(.0,0),(.30,0),(.30,.05),(.08,.1),(.06,.2),(.06,max(.25,p.z-.30)),(.12,p.z-.27),(0,p.z-.27)],WHITE,48).location=(p.x,p.y,0)
# the verifier
e,_=at(L[-1]); mx,my=e.x+.95,e.y
b=box('body',(2.5,2.3,3.1),(mx,my,1.58),WHITE,.34,14); hole=box('hole',(1.3,.50,1.62),(mx-1.0,my,e.z+.42),DARK,.12,6); bo=b.modifiers.new('h','BOOLEAN'); bo.object=hole; bo.operation='DIFFERENCE'; hole.hide_render=True; hole.hide_viewport=True
box('back',(.08,.5,1.6),(mx-.42,my,e.z+.42),GLOW,.02,2)
box('base',(2.95,2.75,.26),(mx,my,.13),WHITE,.12,8)
lathe('ring',[(.98,0),(1.12,.0),(1.16,.05),(1.16,.16),(1.1,.22),(.98,.22),(.95,.16),(.95,.05)],METAL,128).location=(mx,my,3.1)
def cap(r,h,t): # glass bell, with thickness
    o=[(r*math.cos(a),h+r*1.05*math.sin(a)) for a in [i*math.pi/2/28 for i in range(29)]]; i=[((r-t)*math.cos(a),h+(r-t)*1.05*math.sin(a)) for a in [k*math.pi/2/28 for k in range(29)]]; return [(r,0)]+o[:-1]+[(0,h+r*1.05)],[(r-t,0)]+i[:-1]+[(0,h+(r-t)*1.05)]
oo,ii=cap(.99,.62,.05); prof=ii[::1]; prof=[(max(a,1e-6),b) for a,b in ii[::-1]]+[(a if a else 1e-6,b) for a,b in oo]; lathe('bell',prof,GLASS,128).location=(mx,my,3.24)
kn=lathe('knob',[(0,0),(.30,0),(.33,.03),(.33,.15),(.29,.19),(0,.19)],LIP,96); kn.rotation_euler=(math.pi/2,0,0); kn.location=(mx+.42,my-1.14,2.35)
kr=lathe('kring',[(.35,0),(.41,0),(.41,.07),(.35,.07)],METAL,96); kr.rotation_euler=(math.pi/2,0,0); kr.location=(mx+.42,my-1.14,2.35)
for k in range(3): d=lathe('lamp',[(0,0),(.075,0),(.085,.03),(.06,.06),(0,.07)],GLOW if k==0 else METAL,48); d.rotation_euler=(math.pi/2,0,0); d.location=(mx+.16+k*.27,my-1.14,1.72)
box('tray',(1.35,.9,.10),(mx+.2,my-1.42,.36),WHITE,.05,6)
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
GAP=2.05; coins=[coin() for k in range(10)]; R=.60
def place(fr):
    base=(fr%N)/N*GAP
    for k,c in enumerate(coins):
        s=base+k*GAP-GAP*2.0
        if s>L[-1]+.9 or s<-1.5: c.hide_render=True; [setattr(o,'hide_render',True) for o in c.children]; continue
        for o in c.children: o.hide_render=False
        p,d=at(min(max(s,0),L[-1])); p=p+d*(s-min(max(s,0),L[-1])); side=d.cross(Vector((0,0,1))).normalized(); up=side.cross(d).normalized()
        m=Matrix((d,up,side)).transposed().to_4x4(); roll=Matrix.Rotation(-(s)/R,4,'Z') # rolls without slipping
        c.matrix_world=Matrix.Translation(p+up*(R-.10))@m@roll
# coins resting under the bell
import random; random.seed(4)
for k,(x,y,z,a,b) in enumerate([(-.55,.15,3.55,1.35,.35),(.55,-.05,3.55,1.25,-.4),(.0,-.35,3.45,1.0,.1)]):
    c=coin(); c.location=(mx+x*.72,my+y,z+.16); c.rotation_euler=(a,.3*(k-1),b); c.scale=(.7,)*3
# light
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(*hexc('efe9e2'),1); w.node_tree.nodes['Background'].inputs[1].default_value=.55
def area(loc,to,size,power,col=(1,1,1)):
    l=bpy.data.lights.new('a','AREA'); l.size=size; l.energy=power; l.color=col; o=bpy.data.objects.new('a',l); C.objects.link(o); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
area((-5,-7,9),(0,0,1),5,900,(1,.97,.93)); area((9,-5,6),(3,0,2),3.5,420,(.9,.88,1)); area((1,1.5,11),(2,0,2),4,420,(.93,.88,1)); area((-9,-3,3),(-3,0,1),3,160,(1,.92,.96))
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); C.objects.link(co); sc.camera=co; cam.lens=46; co.location=(-.1,-15.4,4.5); co.rotation_euler=(Vector((.12,0,2.72))-co.location).to_track_quat('-Z','Y').to_euler(); cam.dof.use_dof=True; cam.dof.focus_distance=14.8; cam.dof.aperture_fstop=3.2
sc.render.engine='CYCLES'; cy=sc.cycles; cy.device='CPU'; cy.samples=S; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.06; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.max_bounces=12; cy.transmission_bounces=10; cy.transparent_max_bounces=8; cy.diffuse_bounces=2; cy.glossy_bounces=4; cy.caustics_reflective=False; cy.caustics_refractive=False; cy.blur_glossy=1; cy.sample_clamp_indirect=4
sc.render.resolution_x=W; sc.render.resolution_y=H; sc.render.resolution_percentage=100; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.25; sc.render.image_settings.file_format='PNG'; sc.render.use_persistent_data=True
import os,time
if mode=='film': sc.render.use_border=True; sc.render.use_crop_to_border=True; sc.render.border_min_x,sc.render.border_max_x,sc.render.border_min_y,sc.render.border_max_y=[float(v) for v in A[6].split(',')]
for fr in range(frames[0],frames[-1]+1):
    f=f'{out}{fr:03d}.png'
    if mode=='film' and os.path.exists(f): continue
    place(fr); sc.render.filepath=f+'.tmp.png'; t=time.time(); bpy.ops.render.render(write_still=True); os.replace(f+'.tmp.png',f); print('frame',fr,round(time.time()-t,1),flush=True)
