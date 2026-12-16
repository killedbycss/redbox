"""Generate static portrait GLBs from the project cage with NumPy."""
from pathlib import Path
import math, random
from math import sin, cos, pi
import json, struct
import numpy as np
from portrait_shape import refit


project = Path(__file__).resolve().parents[1]
out = project/'assets'/'gallery'
out.mkdir(exist_ok=True)
cage = np.load(project/'tools'/'figure-cage.npz')
# Skull width, jaw, nose projection, brow, eye tilt, chin length
studies = {
    'tsoi': (1.06,.954,-.048,.003,.17,.026),
    'aster': (1.11,1.188,.081,.038,-.085,-.03),
    'socrates': (1.133,1.09,-.067,.079,-.085,-.14),
    'musk': (1.086,1.133,.016,.028,.012,-.04),
    'dostoevsky': (.986,.97,.071,.078,-.09,.005),
    'pasternak': (.985,.963,.091,.065,-.112,.083),
    'kojima': (.987,1.014,.04,.034,.086,.013),
}

def coord(p): return np.array(p)
def mat(name,value): return value

def surface(name,verts,faces,m,columns=None):
    vertices=np.array(verts)
    faces=np.array(faces)
    # Share edge points on the facial cage and round the contour.
    if name.startswith('Portrait'):
        for _ in range(2):
            edges=np.stack((faces,np.roll(faces,-1,axis=1)),axis=-1)
            pairs,ids=np.unique(np.sort(edges.reshape(-1,2)),axis=0,return_inverse=True)
            mid=vertices[pairs].mean(1)
            centers=vertices[faces].mean(1)
            # Catmull-Clark face and edge averages keep lids and lips smooth.
            ids=ids.ravel()
            e=ids.reshape(faces.shape)+len(vertices)
            c=np.arange(len(faces))[:,None]+len(vertices)+len(mid)
            adjacent=np.zeros_like(mid)
            np.add.at(adjacent,ids,centers.repeat(4,axis=0))
            shared=np.bincount(ids)==2
            edge=np.where(shared[:,None],.5*mid+.25*adjacent,mid)
            avg=np.zeros_like(vertices)
            np.add.at(avg,faces,centers[:,None,:]+2*mid[ids].reshape(-1,4,3))
            count=np.bincount(faces.ravel())[:,None]
            smooth=vertices+(avg/count-3*vertices)/count
            smooth[pairs[~shared].ravel()]=vertices[pairs[~shared].ravel()]
            vertices=np.vstack((smooth,edge,centers))
            faces=np.stack((faces,e,np.broadcast_to(c,faces.shape),np.roll(e,1,axis=1)),axis=-1).reshape(-1,4)
    if m==hair:
        # Cross-sections on locks and longitudinal grids on the scalp/beard
        # have their axes reversed. Carry the coordinates through batching.
        rows=len(vertices)//columns
        along,across=np.mgrid[0:rows,0:columns]
        if name=='Lock':
            u=.5+.48*np.sin(across*2*pi/columns+len(streams)*1.73)
            uv=np.stack((u,along/(rows-1)),axis=-1)
        elif name=='Fibre':
            uv=np.stack((across,along/(rows-1)),axis=-1)
        else:
            uv=np.stack((along/(rows-1),across/(columns-1)),axis=-1)
        streams.append(uv.reshape(-1,2))
    parts.append((vertices,faces[:,[0,1,2,0,2,3]].reshape(-1,3),m))

def occlusion(points):
    x,y,z=(points-[0,7.8,.55]).astype('f4').T
    visible=np.zeros_like(x)
    for i in range(36):
        a=i*2.399963
        h=(i+.5)/18-1
        r=math.sqrt(1-h*h)
        side=x*cos(a)-z*sin(a)
        front=x*sin(a)+z*cos(a)
        depth=r*front+h*y
        cells=(side*47+160).astype(int)+320*((r*y-h*front)*47+160).astype(int)
        buffer=np.full(320*320,-10,dtype='f4')
        np.maximum.at(buffer,cells,depth)
        depth_delta=buffer[cells]-depth
        visible+=np.clip((.04-depth_delta)*40,0,1)
    return np.clip(.36+visible/25,.36,1)

# Pigments are interpreted as sRGB swatches. GLTF stores linear reflectance.
# Use the existing vertex colour channel for both pigmentation and contact
# shading, leaving the portrait camera, anchors and pane mask unchanged.
palettes={
    # complexion, hair, iris
    'tsoi':       ('c99778','201919','493127'),
    'aster':      ('d2a085','503223','76523b'),
    'socrates':   ('b58568','aaa296','61442e'),
    'musk':       ('d6a78c','342822','57717d'),
    'dostoevsky': ('c99c7e','493428','657578'),
    'pasternak':  ('bf9073','7b7163','4f3428'),
    'kojima':     ('cd9778','281e1c','543624'),
}

def linear(hexcode):
    rgb=np.array(list(bytes.fromhex(hexcode)))/255
    return ((rgb+.055)/1.055)**2.4

def glaze(rgb,tint,weight):
    return rgb*(1+(np.array(tint)-1)*weight[:,None])

def complexion(pos,ao):
    x,y,z=pos.T
    a=np.abs(x)
    def patch(cx,cy,w,h):
        return np.exp(-((a-cx)/w)**2-((y-cy)/h)**2)
    forward=np.clip((z-.88)/.47,0,1)
    base=linear(palettes[name][0])
    # Desaturate the base of the neck into the unpainted sculpture.
    mix=np.clip((y-6.22)/.94,0,1)
    mix=mix*mix*(3-2*mix)
    rgb=np.array([.322,.279,.263])*(1-mix[:,None])+base*mix[:,None]
    blood=forward*(.62*patch(.454,7.963,.235,.16)+.76*patch(0,7.855,.174,.118))
    blood+=.55*patch(.838,8.03,.138,.34)
    rgb=glaze(rgb,[1.085,.765,.81],blood)
    orbit=patch(.31,8.216,.26,.122)*forward
    rgb=glaze(rgb,[.64,.55,.53],orbit)
    rgb=glaze(rgb,[.76,.64,.58],forward*patch(.332,8.357,.245,.061))
    rgb=glaze(rgb,[.64,.58,.59],forward*patch(.195,7.68,.2,.048)*float(idx in (1,2,4,6)))
    rgb=glaze(rgb,[.68,.63,.61],forward*patch(.234,7.283,.34,.19)*float(idx in (1,2,4,6)))
    rgb=glaze(rgb,[.81,.8,.92],patch(.343,8.092,.206,.093)*forward)
    rgb=glaze(rgb,[.73,.77,.86],forward*patch(.41,7.482,.33,.205)*(.2+.67*age))
    # Feather lip pigment over the curved vermilion boundary.
    bow=7.517+.017*np.exp(-((a-.079)/.057)**2)-.007*(a/.31)**2
    bow+=(-.02 if idx==4 else .015 if idx==3 else 0)
    bow+=[-.011,.008,-.006,.032,-.055,-.032,.055][idx]*np.exp(-((a-.27)/.137)**2)
    if idx==3:bow+=.018*np.exp(-((x-.31)/.12)**2)
    r=(y-bow)/(.083-.031*np.minimum(1,a/.3))
    shape=np.exp(-((a/[.337,.31,.31,.317,.279,.329,.309][idx])**6)-r**4)*forward
    rgb=glaze(rgb,[.89,.56,.66],shape)
    rgb=glaze(rgb,[.59,.47,.41],patch(.117,7.795,.065,.028)*forward)
    if idx==1:
        # Close-trimmed beard follows the jaw, with finer stubble over the lips.
        hairline=7.396+.537*np.clip(a/.72,0,1)**2
        beard=np.clip((hairline-y)/.09+.55,0,1)*np.clip((z-.62)/.26,0,1)*np.clip((y-6.88)/.17,0,1)
        beard*=.63+.23*np.sin(x*221+y*127+np.cos(x*109))
        rgb=rgb*(1-beard[:,None])+linear('4b3022')*beard[:,None]
    if idx in (1,6):
        stubble=patch(.083,7.24,.324,.157)*forward
        if idx==1:stubble+=.8*patch(.483,7.441,.261,.194)*forward
        rgb=glaze(rgb,[.37,.40,.42],np.clip(stubble,0,1))
    if idx in (1,2,4,6):
        # A continuous shadow and stubble at the roots prevents the short
        # moustache fibres separating into isolated clumps in the glass.
        long=idx in (2,4)
        u=np.clip(a/.38,0.,1.)
        centre=7.635-(.161 if long else .095)*u**2+.012*np.sin(pi*u)
        falloff=np.exp(-((y-centre)/(.084 if long else .058))**4)
        density=falloff*np.exp(-(a/.371)**8)*forward*(.77+.21*np.sin(32*x)**2)
        density*=.77+.23*np.clip(a/.066,0,1)
        if idx==6:density*=.64
        pigment=linear(palettes[name][1])
        rgb=rgb*(1-density[:,None])+pigment*density[:,None]*.89
    # Fine variation stays in object space, including when viewed from behind.
    variation=np.random.default_rng(42+idx).normal(0,.012,len(y))
    rgb*=1+variation[:,None]
    return rgb*(ao[:,None]**np.array([.73,.94,1.06]))

def eye_surface(xx,ez):
    # A continuous cornea with concentric pupil, iris, limbus and sclera.
    # Sample the rim densely so that the pupil stays round at oblique angles.
    radii=np.array([0,.008,.015,.020,.022,.024,.026,.03,.036,.041,.047,.05,.054,.056,.059,.062,.064,.071,.09,.12,.14])
    phi=np.r_[np.arcsin(radii/.185),np.linspace(1.01,pi,13)]
    n=48
    u,v=np.meshgrid(np.arange(n)*2*pi/n,phi)
    verts=np.stack((np.cos(u)*np.sin(v),np.sin(u)*np.sin(v),np.cos(v)),axis=-1)
    verts=verts*[.185,.173,.18]+[xx,pupil_height,ez-.18]
    verts[:,:,2]+=.006*np.exp(-(v/.28)**4)
    i=np.arange(n*(len(phi)-1))
    j=i//n*n+(i+1)%n
    surface('Eye',verts.reshape(-1,3),np.stack((i,i+n,j+n,j),axis=1),iris)

def eye_colour(pos):
    x,y,z=pos.T
    xx=.302*width
    dx=x-np.sign(x)*xx
    dy=(y-pupil_height)*.185/.173
    r=np.hypot(dx,dy)
    angle=np.arctan2(dy,dx)
    fibers=1+.23*np.cos(17*angle+r*18)+.14*np.sin(35*angle)
    iris_rgb=linear(palettes[name][2])*fibers[:,None]
    iris_rgb*=np.clip(1-abs(r-.036)*27,.16,1)[:,None]
    iris_rgb=glaze(iris_rgb,[1.44,.99,.62],np.exp(-((r-.029)/.007)**2))
    iris_rgb[r<=.024]=linear('160f10')
    white=np.clip((r-.060)/.008,0,1)[:,None]
    colour=iris_rgb*(1-white)+linear('a79687')*white
    colour*=np.clip(.82-6.8*dy,.41,1.)[:,None]
    return colour

def fibre_colour(pos,ao):
    x,y,z=pos.T
    # Individual greying fibres are more frequent at temples and chin.
    grey=[.003,.009,.42,.032,.087,.044,.048][idx]
    thread=np.cos(133*x+19*y+3*np.sin(z*16+y*6))*.5+.5
    fleck=(thread**9)*grey*(.63+.38*(y<7.8)+.55*(np.abs(x)>.6))
    pigment=linear(palettes[name][1])
    color=pigment*(1-fleck[:,None])+linear('b4a28d')*fleck[:,None]
    if idx==2:
        color=glaze(color,[.28,.25,.22],np.exp(-((y-8.36)/.105)**2-((abs(x)-.31)/.32)**2)*np.clip(z-1.,0,1)*1.4)
    color*=ao[:,None]*(.64+.41*thread[:,None])
    return color


def export(name):
    buf=bytearray()
    doc=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(mesh=0)],meshes=[dict(primitives=[])],bufferViews=[],accessors=[],materials=[])
    doc['extensionsRequired']=doc['extensionsUsed']=['KHR_mesh_quantization']
    origin=np.array([0,7.8,.55])
    doc['nodes'][0].update(translation=origin.tolist(),scale=[3]*3)
    def write(a,kind):
        i=len(doc['accessors'])
        view=dict(buffer=0,byteOffset=len(buf))
        record=dict(bufferView=i,count=len(a))
        if kind=='flow':
            record.update(componentType=5123,type='VEC2',normalized=True)
            data=np.rint(a*65535).astype('<u2').tobytes()
        elif kind=='indices':
            small=a.max()<65535
            record.update(componentType=5123 if small else 5125,type='SCALAR')
            data=a.astype('<u2' if small else '<u4').tobytes()
        else:
            record.update(type='VEC3',normalized=True)
            if kind=='position':
                assert abs(a-origin).max()<3
                values=np.rint((a-origin)*32767/3).astype('<i2')
                record.update(componentType=5122,min=values.min(0).tolist(),max=values.max(0).tolist())
            elif kind=='normal':
                values=np.rint(a*127).astype('i1')
                record.update(componentType=5120)
            else:
                values=np.rint(a*255).astype('u1')
                record.update(componentType=5121)
            view.update(byteStride=4*values.itemsize)
            data=np.pad(values,((0,0),(0,1))).tobytes()
        view.update(byteLength=len(data))
        doc['bufferViews'].append(view)
        buf.extend(data)
        buf.extend(bytes(-len(buf)%4))
        doc['accessors'].append(record)
        return i
    cloud=np.vstack([v for v,_,_ in parts]).astype('f4')
    # Bake soft contact shading where hair, spectacles and skin meet.
    visibility=occlusion(cloud)
    for m in sorted(set(p[2] for p in parts)):
        v,f,tones=[],[],[]
        start=0
        offset=0
        for pos,faces,color in parts:
            start+=len(pos)
            if color!=m:continue
            tones.append(visibility[start-len(pos):start])
            v.append(pos);f.append(faces+offset);offset+=len(pos)
        pos=np.vstack(v).astype('<f4')
        faces=np.vstack(f).astype('<u4')
        original=pos
        role={clay:'Skin',hair:'Hair',iris:'Eyes',ink:'Frames'}[m]
        pos=refit(name,original,role).astype('<f4')
        a,b,c=pos[faces].transpose(1,0,2)
        normal=np.zeros_like(pos)
        np.add.at(normal,faces,np.cross(b-a,c-a)[:,None,:])
        normal/=np.maximum(1e-10,np.linalg.norm(normal,axis=1,keepdims=True))
        tone=np.concatenate(tones)
        edges=np.stack((faces,np.roll(faces,1,axis=1)),axis=-1).reshape(-1,2)
        src,dst=edges.T
        counts=np.maximum(1,np.bincount(src,minlength=len(tone)))
        for _ in range(3):
            tone=.34*tone+.66*np.bincount(src,tone[dst],minlength=len(tone))/counts
        if m==clay:
            role,roughness='Skin',.56
            reflectance=complexion(original,tone)
        elif m==iris:
            role,roughness='Eyes',.22
            reflectance=eye_colour(original)
        elif m==hair:
            role,roughness='Hair',.65
            reflectance=fibre_colour(original,tone)
        else:
            role,roughness='Frames',.28
            reflectance=linear('292225')*tone[:,None]
        # Quantise relative to each channel's peak to preserve dark hair detail.
        scale=np.clip(reflectance.max(0),.001,1.)
        pigment=np.clip(reflectance/scale,0,1)
        attributes=dict(POSITION=write(pos,'position'),NORMAL=write(normal,'normal'),COLOR_0=write(pigment,'color'))
        if m==hair:
            attributes['TEXCOORD_0']=write(np.vstack(streams),'flow')
        doc['meshes'][0]['primitives'].append(dict(attributes=attributes,indices=write(faces.ravel(),'indices'),material=len(doc['materials'])))
        doc['materials'].append(dict(name=role,doubleSided=True,pbrMetallicRoughness=dict(
            baseColorFactor=scale.tolist()+[1],metallicFactor=.16 if m==ink else 0,roughnessFactor=roughness)))
    doc['buffers']=[dict(byteLength=len(buf))]
    data=json.dumps(doc).encode()
    data+=b' '*(-len(data)%4)
    (out/(name+'.glb')).write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(data)+len(buf),len(data),b'JSON')+data+struct.pack('<I4s',len(buf),b'BIN\0')+buf)

def strand(points,r,m,tip=.07,grooves=.04):
    # Sweep a fluted, tapered cross section along a cubic spline.
    p=list(map(coord,points))
    line=[]
    for i in range(len(p)-1):
        a,b,c,d=p[max(i-1,0)],p[i],p[i+1],p[min(i+2,len(p)-1)]
        for j in range(3):
            t=j/3
            line.append(b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a))))
    line.append(p[-1])
    faces,verts=[],[]
    k=8 if m==hair else 10
    for i,q in enumerate(line):
        t=i/(len(line)-1)
        axis=line[min(i+1,len(line)-1)]-line[max(i-1,0)]
        axis/=np.linalg.norm(axis)
        u=np.cross(axis,np.eye(3)[np.argmin(abs(axis))]) if not i else u-axis*u.dot(axis)
        u/=np.linalg.norm(u)
        v=np.cross(axis,u)
        w=r*(tip+(1-tip)*sin(pi*(.18+.82*t))**.67)
        if m==hair and r<.024:
            w*=.16+.84*min(1.,t*6.)
        for j in range(k):
            angle=j*2*pi/k
            verts.append(q+(u*cos(angle)+v*sin(angle))*w*(1+grooves*cos(4*angle+t)))
            if i:
                a=(i-1)*k+j
                b=(i-1)*k+(j+1)%k
                faces.append((a,b,b+k,a+k))
    surface('Lock',verts,faces,m,k)
    if m==hair and r>.033:
        # A fine tapered flyaway follows the lock but departs from its
        # silhouette. Share its material and draw call with the hair mass.
        phase=len(streams)*2.39996
        trace=np.array(verts).reshape(-1,k,3)[:,len(streams)%k]
        t=np.linspace(0.,1.,len(trace))[:,None]
        axis=trace-line
        axis/=np.maximum(1e-6,np.linalg.norm(axis,axis=1)[:,None])
        path=trace+axis*(.004+.021*np.sin(pi*t)**2+.016*np.sin(7*t+phase))
        path+=.036*t**3*np.array([cos(phase),-.56,sin(phase)])
        normal=np.cross(axis,np.gradient(path,axis=0))
        normal/=np.maximum(.001,np.linalg.norm(normal,axis=1)[:,None])
        ribbon=np.stack([path,path+normal*(.010*(1-t**3))],axis=1).reshape(-1,3)
        ii=np.arange(0,len(ribbon)-2,2)
        surface('Fibre',ribbon,np.stack([ii,ii+1,ii+3,ii+2],axis=1),hair,2)

for idx,(name,(width,jaw,nose,brow,tilt,chin)) in enumerate(studies.items()):
    parts=[]
    streams=[]
    rng=random.Random(52+idx)
    jitter=rng.uniform
    clay=mat('Limestone',.525)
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
    p[:,1]+=eye*(tilt*(a-.29)-(y-8.215)*[.21,.11,.09,.19,.14,.1,.12][idx])
    p[:,1]-=chin*front*bell((y-7.16)/.54)
    p[:,1]+=(.019 if idx==3 else -.019)*front*bell((a-.31)/.14)*bell((y-7.56)/.16)
    p[:,2]+=front*(nose*bell(x/.187)*bell((y-8.04)/.38)+brow*bell((a-.34)/.31)*bell((y-8.37+.08*a)/.106)
        +(.064 if idx in (0,3,6) else .027)*bell((y-8.01)/.16)*bell((a-.44)/.26)
        +(.068 if idx in (0,5) else .008)*bell((y-7.55)/.13)*bell(x/.29)
        -.025*bell((a-.226-.31*(7.95-y))/.056)*bell((y-7.74)/.225))
    # Model the individual planes of the temples, orbit, mouth and jowl.
    temple=bell((y-8.42)/.32)*bell((a-.675)/.225)
    cheek=bell((y-7.89)/.32)*bell((a-.456)/.25)*front
    lip=bell((y-7.55)/.176)*bell(x/.426)*front
    p[:,0]+=np.sign(x)*(temple*[-.012,.018,-.01,.016,-.045,-.038,.02][idx]
        +cheek*[.042,.065,.038,.048,-.025,-.014,.035][idx])
    p[:,2]+=cheek*[.059,.086,.079,.057,.024,-.015,.064][idx]
    p[:,2]+=lip*[.064,.039,.068,.038,-.07,.02,.036][idx]
    p[:,1]+=lip*(y-7.55)*[.27,.08,.06,-.12,-.16,.34,-.09][idx]
    p[:,0]+=lip*x*[.17,-.06,.09,-.035,-.12,.19,.10][idx]
    p[:,1]+=front*bell((a-.29)/.13)*bell((y-7.585)/.14)*[-.015,.026,-.019,.019,-.04,-.009,.029][idx]
    # Supraorbital ridge, under-eye crease, and a deeper cheek fold with age.
    age=[.18,.46,1.,.63,.98,.72,.6][idx]
    p[:,2]+=front*age*(.046*bell((y-8.077)/.056)-.020*bell((y-8.014+.1*(a-.35))/.032))*bell((a-.316)/.206)
    p[:,2]-=.022*age*front*bell((a-.068)/.029)*bell((y-8.46)/.18)
    p[:,2]-=.027*age*front*bell((a-.23-.36*(7.93-y))/.045)*bell((y-7.69)/.25)
    if idx==4:
        p[:,1]+=.067*bell((y-9.35)/.45)
        p[:,2]+=.082*front*bell((y-8.76)/.25)
    if idx in (2,4,5):
        for level in (8.58,8.68,8.77):
            p[:,2]-=.014*front*bell((y-level-.028*np.cos(x*9))/.024)*bell(x/.51)
    # Nose bridge, philtrum, chin pad and the underside of the jaw.
    p[:,2]+=front*(bell(x/.12)*bell((y-8.16)/.25)*[-.047,.03,-.11,.012,.06,.086,-.016][idx]
        +bell(x/.27)*bell((y-7.23)/.14)*[.016,-.027,.028,.066,-.02,.013,.054][idx]
        -bell((a-.43)/.165)*bell((y-7.66)/.18)*[.04,0,.024,0,.062,.09,.041][idx])
    p[:,1]+=front*bell(x/.175)*bell((y-7.82)/.19)*[.01,-.044,.09,.012,-.046,-.074,.018][idx]
    p[:,0]+=np.sign(x)*front*bell((a-.145)/.085)*bell((y-7.85)/.105)*[.038,.013,.03,.004,.014,-.012,.024][idx]
    if name=='musk':
        p[:,1]+=.019*front*bell((x-.312)/.132)*bell((y-7.57)/.136)
        p[:,0]+=.018*np.sign(x)*bell((y-7.41)/.212)*bell((a-.54)/.186)
        p[:,2]+=.039*front*bell(x/.32)*bell((y-7.29)/.163)
    elif name=='aster':
        p[:,0]+=.059*np.sign(x)*bell((y-7.67)/.44)*bell((a-.58)/.19)
        p[:,2]+=.036*front*bell((a-.39)/.25)*bell((y-7.85)/.33)
    elif name=='kojima':
        p[:,1]+=.026*front*bell((a-.285)/.143)*bell((y-7.53)/.122)
        p[:,0]-=.037*np.sign(x)*bell((y-7.37)/.25)*bell((a-.54)/.18)
    elif name=='tsoi':
        p[:,2]-=.069*front*bell((a-.32)/.165)*bell((y-7.96)/.13)
        p[:,2]-=.046*front*bell(x/.32)*bell((y-7.55)/.16)
        p[:,0]+=.046*np.sign(x)*bell((y-8.016)/.158)*bell((a-.56)/.19)
    elif name=='dostoevsky':
        p[:,2]-=.038*front*bell((a-.345)/.199)*bell((y-8.212)/.098)
        p[:,1]-=.025*front*bell((a-.508)/.16)*bell((y-8.23)/.157)
    # Match the original neck sections at the jaw and nape in head space.
    neck=np.clip((7.98-y)/.6,0,1)*np.clip((1.26-z)/.55,0,1)
    offset=np.interp(y,[6.7,7,7.3,7.7],[-.13,-.07,-.055,-.046])
    extent=np.interp(y,[6.7,6.9,7.15,7.5,7.8],[.76,.98,1.12,1.16,1.19])
    p[:,0]+=neck*(offset+x*(extent-1))
    p[:,2]-=neck*.181*np.clip((.84-z),0,1)
    p[:,1]=np.maximum(5.91,p[:,1])
    quads=cage['quads']
    faces=quads[(y[quads].max(axis=1)>5.91)]
    used,indices=np.unique(faces,return_inverse=True)
    surface('Portrait '+name,[coord(p[i]) for i in used],indices.reshape(-1,4).tolist(),clay)

    pupil_height=[8.202,8.204,8.206,8.204,8.187,8.184,8.208][idx]
    # Interpolate the actual sculpt to anchor brow, moustache and beard roots.
    skin=parts[0][0]
    skin=skin[(skin[:,2]>.65)&(skin[:,1]<8.66)&(skin[:,1]>6.98)]
    skin=skin[skin[:,1].argsort()]
    def depth(x,y):
        lo,hi=np.searchsorted(skin[:,1],[y-.09,y+.09])
        candidates=skin[lo:hi] if hi-lo>6 else skin
        d=(candidates[:,0]-x)**2+(candidates[:,1]-y)**2
        near=np.argpartition(d,6)[:6]
        return np.average(candidates[near,2],weights=1/(d[near]+.00002))

    for s in (-1,1):
        xx=.302*width*s
        ez=[1.474,1.486,1.465,1.485,1.431,1.445,1.48][idx]
        eye_surface(xx,ez)
        arch=[.018,.062,-.008,.024,.054,.045,.016][idx]
        for j in range(0 if idx in (3,4) else 8):
            line=[]
            for t in np.linspace(0,1,8):
                u=s*(.094+.479*t+.026*sin(j*3+t))*width
                v=8.327+.04*sin(t*pi)+arch*sin(t*2.38)+tilt*(t-.5)*.26-.04*t*t+.011*(j-3.5)*(1-t)+.006*sin(4*t+idx+j)*s
                line.append((u,v,depth(u,v)+.004+.006*sin(j*3+t*7)))
            strand(line,[.011,.008,.012,.007,.011,.012,.009][idx],hair,.02)
        if idx in (1,6):
            # Rounded wire rims and the heavier rectangular acetate frames.
            ring=[]
            for i in range(33):
                t=i*pi/16
                sq=lambda v:math.copysign(abs(v)**(.59 if idx==6 else .85),v)
                u=.35+.284*sq(cos(t))
                ring.append((s*u,8.20+(.203 if idx==6 else .196)*sq(sin(t)),1.68-.16*u))
            strand(ring,.029 if idx==6 else .019,ink,1,0)
            strand([(s*.632,8.27,1.574),(s*.76,8.25,1.19),(s*.805,8.26,.49),(s*.8,8.135,.35)],.029,ink,1,0)
    if idx in (1,6):strand([(-.087,8.267,1.668),(0,8.292,1.69),(.087,8.267,1.668)],.023,ink,1,0)
    # Continuous sculpted hair from crown to nape. The valleys bend across
    # the surface with the parting. A tucked edge seats it against the skull.
    def scalp(a,t):
        temple=abs(math.atan2(sin(a),cos(a)))
        edge=np.interp(temple,[0,.39,.78,1.14,1.32,1.56,1.91,2.38,pi],
                      [1.04,.96,.92,1.36,1.75,1.50,1.81,2.27,2.5])
        edge+=[.29,-.02,0,-.10,0,-.015,.14][idx]*max(0,cos(a))
        edge+=.03*sin(12*a)+.046*sin(5*a+.7)
        start=0
        if idx==3:
            edge-=.17*bell((temple-.72)/.25)
        if idx==1:
            edge-=.374*bell((temple-.50)/.86)
        if idx==6:
            edge+=.09*bell((temple-1.4)/.42)
        if idx in (2,4):
            start=1.02+.27*sin(2*a)**2+.055*sin(8*a)
            edge+=.17
        wave=[.158,.018,.056,.05,.022,.064,.044][idx]
        u=start+(edge-start)*t
        part=[.16,-.35,.0,-.48,0,-.69,.64][idx]
        b=a+part*(1-t)**2+wave*sin(8*t+3*a)*sin(t*pi)
        loft=[.139,-.024,.071,.025,.011,.027,.105][idx]
        ruffle=wave*(.5*sin(6*a+9*t)+.26*sin(11*a-6*t))
        ridge=.018*cos(29*a+2.4*sin(7*a+3*t))+.009*sin(61*a+.68*sin(16*t))
        vol=(loft+ridge+ruffle)*sin(t*pi)**.6
        vol+=.035*sin(t*pi)**.5
        vol-=.123*t**22
        if idx in (2,4):vol-=.106*(1-t)**10
        return np.array([(.762*width+vol)*sin(u)*sin(b),
                         8.346+(1.031+vol)*cos(u),
                         .57+(1.041+vol)*sin(u)*cos(b)])
    bald=idx in (2,4)
    angles=np.linspace(1.125,2*pi-1.125,126) if bald else np.linspace(0,2*pi,196)
    steps=34
    haircap=[scalp(a,t) for a in angles for t in np.linspace(0,1,steps)]
    faces=[(j,j+1,j+steps+1,j+steps) for j in range(len(haircap)-steps) if (j+1)%steps]
    surface('Hair',haircap,faces,hair,steps)
    # Asymmetrical overlapping lock ends at the temples and occiput.
    for j in range(54 if not bald else 35):
        a=angles[0]+(angles[-1]-angles[0])*(j+jitter(-.28,.28))/(54 if not bald else 35)
        start=jitter(.07,.49) if not bald else .02
        end=jitter(.89,.987)
        line=[]
        for t in np.linspace(start,end,9):
            q=scalp(a+.038*sin(11*t+4*a),t)
            n=q-[0,8.34,.57]
            q+=n*(.019*sin(13*a+4*t)-.031)
            line.append(q)
        strand(line,jitter(.017,.029) if idx in (1,4) else jitter(.043,.082),hair,.035,.095)
    if idx in (0,6):
        for j in range(25):
            x=(j-12)/16
            fall=(.18 if idx==0 else -.01)+jitter(-.15,.115)+.116*cos(10*x)
            dx=(-.24 if idx==0 else .32)*(.74+.37*sin(9*x))
            strand([(x*.54,9.33,.73),(x+dx*.72,9.26-.43*x*x,1.148-.5*x*x),
                    (x+dx*.5,9.01-.43*x*x,1.488-.51*x*x),(x,8.78-fall*.42,1.53-.44*x*x),
                    (x+jitter(-.14,.12),8.59-fall,1.611-.58*x*x)],jitter(.046,.092),hair,.01,.13)
    if idx==0:
        # Long uneven side locks past the ears, loose crown and broken fringe.
        for j in range(54):
            a=1.14+j*.074
            x,z=sin(a),cos(a)
            strand([(x*.63,9.07,.51+.72*z),(x*.856,8.74,.54+1.04*z),
                    (x*(.94+.05*sin(a*9)),8.21,.53+z*1.04),(x*.81-.075*cos(6*a),7.65+jitter(-.1,.13),.42+z*.84),
                    (x*jitter(.64,.94)+.087*sin(8*a),7.25+jitter(-.24,.34),.31+jitter(.62,.89)*z)],jitter(.059,.129),hair,.016,.12)
        for j in range(39):
            x=j/25-.76
            strand([(x*.45,9.24,.89),(x*.78-.094,9.52+jitter(-.11,.09)-.4*x*x,1.04),
                    (x-.18,9.24-.37*x*x,1.32-.36*x*x),
                    (x+.014,8.97-.3*x*x,1.463-.47*x*x),
                    (x+jitter(-.156,.134),8.59+jitter(-.24,.22)+.094*sin(8*x),1.635-.58*x*x)],jitter(.05,.093),hair,.01,.16)
    if idx==1:
        # Stubble breaks up the edge at the chin, no projecting beard shell.
        for j in range(78):
            u=jitter(-.59,.59)
            v=7.22+.317*abs(u)+jitter(-.073,.069)
            w=depth(u,v)
            strand([(u,v+.041,w-.025),(u,v,w+.016),(u*.98,v-.064,w-.007)],.011,hair)
    if idx==5:
        # Broad, wind-swept forelock breaking into waves behind the ear.
        for j in range(39):
            x=j/28-.67
            crest=.088*cos(5*x-.48)+jitter(-.06,.068)
            strand([(x,8.96-.295*x*x,1.35-.53*x*x),
                    (x-.152,9.15-.36*x*x+crest,1.344-.52*x*x),
                    (x-.253,9.31-.51*x*x+crest,1.14-.38*x*x),
                    (x*.84-.31,9.395-.54*x*x+crest,.83),
                    (x*.62-.38,9.29-.29*x*x,.39),
                    (x*.6-.42,9.08-.42*x*x,.124)],jitter(.06,.097),hair,.05,.121)
        for j in range(36):
            a=1.28+.107*j
            line=[]
            for t in np.linspace(.22,.96,11):
                q=scalp(a+.12*sin(10*t+3*a),t)
                line.append(q+.043*(q-[0,8.34,.57])*sin(13*t+a))
            strand(line,jitter(.056,.112),hair,.08,.088)
    if idx==3:
        for j in range(34):
            x=j/26-.63
            wave=-.065*cos(6*x)+jitter(-.058,.058)
            strand([(x,8.99-.48*x*x+wave,1.298-.56*x*x),
                    (x-.045,9.158-.48*x*x+wave,1.258-.55*x*x),
                    (x-.135,9.342-.51*x*x+wave*.56,1.015-.31*x*x),
                    (x*.76-.163,9.406-.56*x*x,.67),
                    (x*.8-.164,9.312-.47*x*x,.22)],jitter(.038,.072),hair,.045,.084)
        # Broken receding hairline, raised forelock and shorter side tufts.
        for j in range(39):
            x=jitter(-.79,.79)
            h=.074*cos(11*x)+jitter(-.058,.051)
            strand([(x,8.886-.18*x*x,1.443-.67*x*x),
                    (x+.063,9.038-.22*x*x+h,1.457-.63*x*x),
                    (x-.107,9.224-.118*x*x+h,1.269-.41*x*x),
                    (x-.18,9.29-.396*x*x,.87)],jitter(.016,.035),hair,.066)
    if idx==6:
        for j in range(23):
            x=j/17-.652
            h=jitter(-.044,.084)
            strand([(x*.5+.18,9.27,.626),
                    (x*.8+.243,9.42-.48*x*x+h,1.06-.44*x*x),
                    (x+.179,9.17-.46*x*x+h,1.36-.51*x*x),
                    (x-.056,8.874-.38*x*x+h,1.551-.52*x*x),
                    (x-.184,8.654-.174*x*x+h,1.602-.61*(x-.184)**2)],jitter(.04,.086),hair)
    if idx==2:
        # Short, interlocking curls. Offset each row and sink both ends.
        for row in range(3 if bald else 4):
            for j in range(22):
                a=1.19+(j+.53*(row%2))*.18+jitter(-.048,.048)
                t0=(.13+.255*row if bald else .14+.192*row)+jitter(-.072,.072)
                r=jitter(.045,.079) if idx in (1,2) else jitter(.029,.057)
                line=[]
                for t in np.linspace(0,1,10):
                    b=a+r*sin(9*t+row)
                    q=scalp(b,min(.995,t0+t*(.36 if bald else .244)))
                    d=q-[0,8.34,.57]
                    q+=d*(r*(sin(pi*t)*1.54-.45)+.025*cos(9*t))
                    if idx==4:q[1]-=.246*t*t
                    line.append(q)
                strand(line,r*1.16,hair,.24,.082)
    if idx==5:
        for j in range(17):
            x=jitter(-.59,.64)
            strand([(x,9.157,.997),(x+.14,9.128,1.355-.4*x*x),
                    (x-.01,8.987,1.474-.47*x*x),(x-.18,8.821+jitter(-.13,.04),1.559-.5*x*x)],jitter(.016,.038),hair,.016)
    if idx in (2,4):
        # Continuous horseshoe around the mandible, with the lower layers
        # curling under it. Fluting follows the profile, including at the ears.
        def beard(t,k):
            side=abs(t)
            arc=t*1.61
            span={2:.763,4:.694}[idx]
            bottom={2:6.304,4:6.168}[idx]
            fall={2:.79,4:.98}[idx]
            top=7.426+.59*side**1.66
            top-=.048*math.exp(-((side-.23)/.16)**2)
            top+=.023*sin(27*t)+.012*sin(53*t)
            end=bottom+fall*side**1.54+.045*sin(17*t)
            curl={2:.095,4:.045}[idx]
            phase=12*k+9*t+1.1*sin(12*t)
            u=arc*(1-.42*k*k)+curl*sin(phase)*sin(k*pi)
            volume=.048*sin(pi*k)+curl*cos(phase)+.012*sin(42*t+5*k)
            volume-=.083*(1-k)**10+.153*k**7
            x=(span+volume)*sin(u)
            y=top+(end-top)*k
            z=.817+(.749+volume)*cos(u)-.31*k*side**2
            return np.array([x,y,z])

        rows=24
        arcs=np.linspace(-1,1,128)
        shell=[beard(t,k) for t in arcs for k in np.linspace(0,1,rows)]
        quads=[(j,j+1,j+rows+1,j+rows) for j in range(len(shell)-rows) if (j+1)%rows]
        surface('Beard',shell,quads,hair,rows)
        for j in range(62):
            t=(j-30.5)/31
            line=[]
            for k in np.linspace(.013,1,10):
                q=beard(t,k)
                q[1]+=k*k*(.056*sin(31*t)+.023*cos(56*t))
                q[2]-=.028*cos(t*pi*.5)
                q[0]-=.032*t
                line.append(q)
            strand(line,jitter(.032,.057),hair,.06,.08)
        for side in (-1,1):
            for j in range(24):
                line=[]
                for t in np.linspace(0,1,7):
                    x=side*(.006+.184*j/24+t*(.26+.048*j/24)+.007*sin(6*t+j))
                    y=7.626+.089*j/24-.064*t+.018*sin(t*pi)
                    y-=.205*(x/.4)**2
                    z=depth(x,y)+.034+.068*sin(t*pi)
                    line.append((x,y,z))
                strand(line,.018 if idx==4 else .028,hair,.09)
    export(name)
    print(name,flush=True)
