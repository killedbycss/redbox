"""Static clay studies. Run blender -b --factory-startup -P tools/gallery.py.
Uses the same CC0 MakeHuman control cage as sculpt.py, without a rig.
"""
from pathlib import Path
import math, random
from math import sin, cos, pi
import bpy
import numpy as np
from mathutils import Vector

project = Path(__file__).resolve().parents[1]
out = project/'assets'/'gallery'
out.mkdir(exist_ok=True)
cage = np.load(project/'tools'/'figure-cage.npz')
# Skull width, jaw, nose projection, brow, eye tilt, chin length, view angle
studies = {
    'tsoi': (.99,.94,-.054,.035,.135,.01,-.33),
    'aster': (1.04,1.08,.089,.073,-.055,.04,.30),
    'socrates': (1.13,1.09,-.055,.13,-.085,-.14,-.40),
    'musk': (1.035,1.205,-.035,.058,.04,-.045,.36),
    'dostoevsky': (.976,.965,.079,.108,-.14,.005,-.22),
    'pasternak': (.967,.924,.132,.095,-.055,.089,.48),
    'kojima': (.97,.955,-.013,.045,.065,.025,-.35),
}

def coord(p):
    x,y,z=p
    return Vector((x,-z,y))

def mat(name,value):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    node=m.node_tree.nodes.get('Principled BSDF')
    node.inputs['Base Color'].default_value=(value,value,value,1)
    node.inputs['Roughness'].default_value=.83
    return m

def surface(name,verts,faces,m):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=bool))
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(m)
    return obj

def oval(p,r,m,rot=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,location=coord(p))
    o=bpy.context.object
    o.scale=r[0],r[2],r[1]
    o.rotation_euler.y=rot
    o.data.materials.append(m)
    for f in o.data.polygons:f.use_smooth=True

def strand(points,r,m,tip=.07,grooves=.04):
    # Sweep a fluted, tapered cross section along a cubic spline.
    p=list(map(coord,points))
    line=[]
    for i in range(len(p)-1):
        a,b,c,d=p[max(i-1,0)],p[i],p[i+1],p[min(i+2,len(p)-1)]
        for j in range(4):
            t=j/4
            line.append(b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a))))
    line.append(p[-1])
    faces,verts=[],[]
    k=12
    for i,q in enumerate(line):
        t=i/(len(line)-1)
        axis=(line[min(i+1,len(line)-1)]-line[max(i-1,0)]).normalized()
        u=axis.orthogonal().normalized() if not i else (u-axis*u.dot(axis)).normalized()
        v=axis.cross(u)
        w=r*(tip+(1-tip)*sin(pi*(.18+.82*t))**.67)
        for j in range(k):
            angle=j*2*pi/k
            verts.append(q+(u*cos(angle)+v*sin(angle))*w*(1+grooves*cos(5*angle+t)))
            if i:
                a=(i-1)*k+j
                b=(i-1)*k+(j+1)%k
                faces.append((a,b,b+k,a+k))
    surface('Carving',verts,faces,m)

for idx,(name,(width,jaw,nose,brow,tilt,chin,angle)) in enumerate(studies.items()):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rng=random.Random(52+idx)
    jitter=rng.uniform
    clay=mat('Limestone',.45)
    hair=mat('Patina',[.11,.145,.33,.192,.24,.145,.09][idx])
    ink=mat('Graphite',.044)
    iris=mat('Eyes',.154)
    p=cage['points'].copy()
    x,y,z=p.T.copy()
    a=abs(x)
    bell=lambda v:np.exp(-v*v)
    front=np.clip((z-.76)/.55,0,1)
    eye=bell((a-.296)/.21)*bell((y-8.21)/.124)*front
    p[:,0]*=1+(width-1)*bell((y-8.35)/1.3)+(jaw-1)*bell((y-7.5)/.46)
    p[:,0]+=(.105 if idx==2 else -.023)*np.sign(x)*front*bell((y-7.91)/.155)*bell((a-.14)/.10)
    p[:,1]+=eye*(tilt*(a-.29)-(y-8.215)*[.46,.19,.14,.38,.26,.24,.37][idx])
    p[:,1]-=chin*front*bell((y-7.16)/.54)
    p[:,1]+=(.066 if idx==3 else -.027)*front*bell((a-.31)/.14)*bell((y-7.56)/.16)
    p[:,2]+=front*(nose*bell(x/.187)*bell((y-8.04)/.38)+brow*bell((a-.34)/.31)*bell((y-8.37+.08*a)/.106)
        +(.094 if idx in (0,3,6) else .032)*bell((y-8.01)/.16)*bell((a-.44)/.26)
        +(.068 if idx in (0,5) else .008)*bell((y-7.55)/.13)*bell(x/.29)
        -.046*bell((a-.226-.31*(7.95-y))/.056)*bell((y-7.74)/.225))
    if idx in (2,4,5):
        for level in (8.58,8.68,8.77):
            p[:,2]-=.014*front*bell((y-level-.028*np.cos(x*9))/.024)*bell(x/.51)
    p[:,1]=np.maximum(5.91,p[:,1])
    quads=cage['quads']
    faces=quads[(y[quads].max(axis=1)>5.91)]
    used,indices=np.unique(faces,return_inverse=True)
    obj=surface('Portrait '+name,[coord(p[i]) for i in used],indices.reshape(-1,4).tolist(),clay)
    mod=obj.modifiers.new('Clay finish','SUBSURF')
    mod.levels=mod.render_levels=2
    for s in (-1,1):
        xx=.294*width*s
        oval((xx,8.216,1.305),(.15,.146,.158),clay)
        oval((xx,8.216,1.455),(.056,.058,.009),iris)
        oval((xx,8.216,1.463),(.026,.026,.006),ink)
        strand([(s*.112,8.35,1.543+brow),(s*.265,8.378,1.511+brow),(s*.45,8.39+tilt*.26,1.448+brow),(s*.585,8.32,1.325+brow)],.038 if idx!=2 else .062,hair)
        if idx in (1,6):
            # Rounded wire rims and the heavier rectangular acetate frames.
            ring=[]
            for i in range(33):
                t=i*pi/16
                sq=lambda v:math.copysign(abs(v)**(.59 if idx==6 else .85),v)
                u=.35+.284*sq(cos(t))
                ring.append((s*u,8.20+(.185 if idx==6 else .224)*sq(sin(t)),1.68-.16*u))
            strand(ring,.033 if idx==6 else .018,ink,1,0)
            strand([(s*.632,8.27,1.574),(s*.76,8.25,1.19),(s*.805,8.26,.49),(s*.8,8.135,.35)],.029,ink,1,0)
    if idx in (1,6):strand([(-.087,8.267,1.668),(0,8.292,1.69),(.087,8.267,1.668)],.023,ink,1,0)
    if idx not in (2,4):
        oval((0,8.84,.52),(.78*width,.612,1.055),hair)
        for j in range(46):
            a=j*2*pi/46
            s=sin(a)
            length=.62+.71*(1-cos(a))+jitter(-.1,.1)
            if idx==0:length+=.39
            if idx==6:length+=.19
            if idx in (3,5):length-=.15
            curve=[]
            for t in np.linspace(0,1,7):
                u=.07+length*t
                az=a+(.4 if idx in (0,6) else .63)*(1-t)+.072*sin(8*t+a)
                curve.append((.86*width*sin(u)*sin(az),8.36+1.10*cos(u),.54+1.104*sin(u)*cos(az)))
            strand(curve,.126 if idx in (0,1,6) else .088,hair,.12,.096)
    if idx in (0,6,5):
        for j in range(17):
            x=(j-8)/11
            fall=(.32 if idx==0 else .09 if idx==6 else -.16)+jitter(-.09,.12)
            xt=x-.18 if idx!=6 else x+.29
            strand([(xt*.54,9.32,.73),(xt,9.27-.51*x*x,1.245-.5*x*x),
                    (x-.11,8.93-.41*x*x,1.533-.46*x*x),(x,8.68-fall*.42,1.614-.53*x*x),
                    (x+jitter(-.14,.12),8.575-fall,1.674-.61*x*x)],jitter(.06,.135),hair,.01,.10)
    if idx in (2,4,1):
        for s in (-1,1):
            for j in range(16):
                a=1.03+j*.129
                x=s*.785*width*sin(a)
                z=.54+.98*cos(a)
                top=8.55+jitter(-.096,.138)
                strand([(x*.84,top,z),(x,top-.15,z+.086),(x*1.04,top-.32,z),(x*.97,top-.43,z-.072),
                        (x*1.025,top-.655,z+.009),(x,top-.945,z-.13)],.125,hair,.33,.09)
    if idx in (2,4,1,6):
        length={1:.25,2:.74,4:1.05,6:.105}[idx]
        for j in range(35):
            t=(j-17)/17
            x=.61*t*width
            z=1.56-.62*t*t
            end=7.045-length*(1-.69*abs(t)**1.5)+jitter(-.052,.052)
            wave=.069 if idx==2 else .032
            top=7.4+.58*abs(t)**1.9
            strand([(x+.019*sin(j+k*1.4),top+(end-top)*k/8,
                     z+.127*sin(k*.36)+wave*cos(k*1.84+j*.39)) for k in range(9)],
                   jitter(.078,.133) if idx in (2,4) else .068,hair,.08,.093)
        for s in (-1,1):
            for j in range(6):
                strand([(s*.018,7.746,1.625),(s*.145,7.69+j*.012,1.673),
                        (s*.308,7.585+j*.02,1.579),(s*.426,7.43+j*.021,1.413)],.043,hair)
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=8
    scene.cycles.use_denoising=True
    scene.render.film_transparent=True
    scene.world=bpy.data.worlds.new('Fill')
    scene.world.color=(.24,)*3
    focus=coord((0,7.865,.56))
    for loc,power,size in [((-4,12,6),690,4),((4,9,4),145,4),((2,10,-3),520,3)]:
        bpy.ops.object.light_add(type='AREA',location=coord(loc))
        o=bpy.context.object
        o.data.energy=power
        o.data.size=size
        o.rotation_euler=(focus-o.location).to_track_quat('-Z','Y').to_euler()
    bpy.ops.object.camera_add(location=focus+coord((sin(angle)*11,.73,cos(angle)*11)))
    cam=scene.camera=bpy.context.object
    cam.rotation_euler=(focus-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.type='ORTHO'
    cam.data.ortho_scale=3.92
    scene.render.resolution_x=480
    scene.render.resolution_y=512
    scene.render.resolution_percentage=100
    scene.render.filepath=str(out/(name+'.png'))
    bpy.ops.render.render(write_still=True)
    bpy.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),export_format='GLB',export_apply=True,export_texcoords=False,export_animations=False)
