"""Generate static portrait GLBs from the project cage with NumPy."""
from pathlib import Path
import math, random
from math import sin, cos, pi
import json, struct
import numpy as np


project = Path(__file__).resolve().parents[1]
out = project/'assets'/'gallery'
out.mkdir(exist_ok=True)
cage = np.load(project/'tools'/'figure-cage.npz')
# Skull width, jaw, nose projection, brow, eye tilt, chin length
studies = {
    'tsoi': (1.06,.954,-.048,.003,.17,.026),
    'aster': (1.11,1.188,.081,.038,-.085,-.03),
    'socrates': (1.133,1.09,-.067,.079,-.085,-.14),
    'musk': (1.116,1.235,.005,.039,.012,-.075),
    'dostoevsky': (.976,.965,.079,.108,-.14,.005),
    'pasternak': (.968,.958,.139,.09,-.13,.093),
    'kojima': (.987,1.014,.04,.034,.086,.013),
}

def coord(p): return np.array(p)
def mat(name,value): return value

def surface(name,verts,faces,m):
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
    parts.append((vertices,faces[:,[0,1,2,0,2,3]].reshape(-1,3),m))

def oval(p,r,m):
    a,b=np.meshgrid(np.arange(24)*pi/12,np.linspace(-pi/2,pi/2,17))
    v=np.stack((np.sin(a)*np.cos(b),np.sin(b),np.cos(a)*np.cos(b)),axis=-1)*r+p
    i=np.arange(384)
    j=i//24*24+(i+1)%24
    surface('Oval',v.reshape(-1,3),np.stack((i,j,j+24,i+24),axis=1),m)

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
        if kind=='indices':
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
        tone=tone[:,None].repeat(3,axis=1)
        attributes=dict(POSITION=write(pos,'position'),NORMAL=write(normal,'normal'),COLOR_0=write(tone,'color'))
        doc['meshes'][0]['primitives'].append(dict(attributes=attributes,indices=write(faces.ravel(),'indices'),material=len(doc['materials'])))
        skin=m==clay
        # Linear albedo and roughness of the original sculpture's Portrait clay.
        color=[.322,.279,.263] if skin else [m*.81,m*.71,m*.673]
        doc['materials'].append(dict(name='Portrait clay' if skin else 'Carving',
            doubleSided=True,pbrMetallicRoughness=dict(baseColorFactor=color+[1],
            metallicFactor=0,roughnessFactor=.81 if skin else .88)))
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
    k=10
    for i,q in enumerate(line):
        t=i/(len(line)-1)
        axis=line[min(i+1,len(line)-1)]-line[max(i-1,0)]
        axis/=np.linalg.norm(axis)
        u=np.cross(axis,np.eye(3)[np.argmin(abs(axis))]) if not i else u-axis*u.dot(axis)
        u/=np.linalg.norm(u)
        v=np.cross(axis,u)
        w=r*(tip+(1-tip)*sin(pi*(.18+.82*t))**.67)
        for j in range(k):
            angle=j*2*pi/k
            verts.append(q+(u*cos(angle)+v*sin(angle))*w*(1+grooves*cos(4*angle+t)))
            if i:
                a=(i-1)*k+j
                b=(i-1)*k+(j+1)%k
                faces.append((a,b,b+k,a+k))
    surface('Carving',verts,faces,m)

for idx,(name,(width,jaw,nose,brow,tilt,chin)) in enumerate(studies.items()):
    parts=[]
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
    p[:,1]+=eye*(tilt*(a-.29)-(y-8.215)*[.37,.14,.10,.31,.17,.13,.18][idx])
    p[:,1]-=chin*front*bell((y-7.16)/.54)
    p[:,1]+=(.041 if idx==3 else -.027)*front*bell((a-.31)/.14)*bell((y-7.56)/.16)
    p[:,2]+=front*(nose*bell(x/.187)*bell((y-8.04)/.38)+brow*bell((a-.34)/.31)*bell((y-8.37+.08*a)/.106)
        +(.094 if idx in (0,3,6) else .032)*bell((y-8.01)/.16)*bell((a-.44)/.26)
        +(.068 if idx in (0,5) else .008)*bell((y-7.55)/.13)*bell(x/.29)
        -.046*bell((a-.226-.31*(7.95-y))/.056)*bell((y-7.74)/.225))
    # Model the individual planes of the temples, orbit, mouth and jowl.
    temple=bell((y-8.42)/.32)*bell((a-.675)/.225)
    cheek=bell((y-7.89)/.32)*bell((a-.456)/.25)*front
    lip=bell((y-7.55)/.176)*bell(x/.426)*front
    p[:,0]+=np.sign(x)*(temple*[-.012,.018,-.01,.016,-.045,-.038,.02][idx]
        +cheek*[.042,.065,.038,.048,-.025,-.014,.035][idx])
    p[:,2]+=cheek*[.078,.152,.109,.084,.024,-.015,.084][idx]
    p[:,2]+=lip*[.064,.039,.068,.038,-.07,.02,.036][idx]
    p[:,1]+=lip*(y-7.55)*[.27,.08,.06,-.12,-.16,.34,-.09][idx]
    p[:,0]+=lip*x*[.17,-.06,.09,-.035,-.12,.19,.10][idx]
    p[:,1]+=front*bell((a-.29)/.13)*bell((y-7.585)/.14)*[-.015,.036,-.019,.03,-.052,-.009,.041][idx]
    # Supraorbital ridge, under-eye crease, and a deeper cheek fold with age.
    age=[.18,.46,1.,.63,.98,.72,.6][idx]
    p[:,2]+=front*age*(.046*bell((y-8.077)/.056)-.042*bell((y-8.014+.1*(a-.35))/.032))*bell((a-.316)/.206)
    p[:,2]-=.052*age*front*bell((a-.068)/.029)*bell((y-8.46)/.18)
    p[:,2]-=.054*age*front*bell((a-.23-.36*(7.93-y))/.045)*bell((y-7.69)/.25)
    if idx==4:
        p[:,1]+=.124*bell((y-9.35)/.45)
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
        p[:,1]+=.048*front*bell((x-.312)/.132)*bell((y-7.57)/.136)
        p[:,0]+=.052*np.sign(x)*bell((y-7.41)/.212)*bell((a-.54)/.186)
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
        p[:,1]-=.039*front*bell((a-.508)/.16)*bell((y-8.23)/.157)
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
    obj=surface('Portrait '+name,[coord(p[i]) for i in used],indices.reshape(-1,4).tolist(),clay)

    # Interpolate the actual sculpt to anchor brow, moustache and beard roots.
    skin=parts[0][0]
    skin=skin[(skin[:,2]>.65)&(skin[:,1]<8.66)&(skin[:,1]>6.98)]
    def depth(x,y):
        d=(skin[:,0]-x)**2+(skin[:,1]-y)**2
        near=np.argpartition(d,6)[:6]
        return np.average(skin[near,2],weights=1/(d[near]+.00002))

    for s in (-1,1):
        xx=.302*width*s
        ez=[1.498,1.518,1.5,1.502,1.436,1.46,1.494][idx]
        oval((xx,8.213,ez-.175),(.185,.168,.175),clay)
        oval((xx,8.217,ez-.004),(.054,.056,.009),iris)
        oval((xx,8.217,ez+.004),(.024,.024,.005),ink)
        arch=[.018,.062,-.008,.024,.054,.045,.016][idx]
        for j in range(3):
            line=[]
            for t in np.linspace(0,1,8):
                u=s*(.104+.483*t)*width
                v=8.334+.04*sin(t*pi)+arch*sin(t*2.38)+tilt*(t-.5)*.26-.04*t*t+.012*(j-1)+.009*sin(4*t+idx)*s
                line.append((u,v,depth(u,v)+.004))
            strand(line,[.022,.014,.029,.013,.022,.026,.021][idx],hair)
        if idx in (1,6):
            # Rounded wire rims and the heavier rectangular acetate frames.
            ring=[]
            for i in range(33):
                t=i*pi/16
                sq=lambda v:math.copysign(abs(v)**(.59 if idx==6 else .85),v)
                u=.35+.284*sq(cos(t))
                ring.append((s*u,8.20+(.172 if idx==6 else .238)*sq(sin(t)),1.68-.16*u))
            strand(ring,.033 if idx==6 else .012,ink,1,0)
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
            edge-=.177*bell((temple-.51)/.54)
        if idx in (2,4):
            start=1.02+.27*sin(2*a)**2+.055*sin(8*a)
            edge+=.17
        wave=[.108,.077,.056,.019,.043,.097,.058][idx]
        u=start+(edge-start)*t
        part=[.16,-.35,.0,-.48,0,-.69,.64][idx]
        b=a+part*(1-t)**2+wave*sin(8*t+3*a)*sin(t*pi)
        loft=[.147,.085,.023,.055,.035,.096,.084][idx]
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
    surface('Hair',haircap,faces,hair)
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
        strand(line,jitter(.053,.098),hair,.035,.095)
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
            wave=-.096*cos(6*x)+jitter(-.02,.024)
            strand([(x,8.99-.48*x*x+wave,1.298-.56*x*x),
                    (x-.045,9.158-.48*x*x+wave,1.258-.55*x*x),
                    (x-.135,9.342-.51*x*x+wave*.56,1.015-.31*x*x),
                    (x*.76-.163,9.406-.56*x*x,.67),
                    (x*.8-.164,9.312-.47*x*x,.22)],jitter(.048,.084),hair,.045,.088)
    if idx==6:
        for j in range(23):
            x=j/17-.652
            h=jitter(-.044,.084)
            strand([(x*.5+.18,9.27,.626),
                    (x*.8+.243,9.42-.48*x*x+h,1.06-.44*x*x),
                    (x+.179,9.17-.46*x*x+h,1.36-.51*x*x),
                    (x-.056,8.874-.38*x*x+h,1.551-.52*x*x),
                    (x-.184,8.654-.174*x*x+h,1.602-.61*(x-.184)**2)],jitter(.04,.086),hair)
    if idx in (2,4,1):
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
    if idx in (2,4,1,6):
        long=idx in (2,4)
        # Continuous horseshoe around the mandible, with the lower layers
        # curling under it. Fluting follows the profile, including at the ears.
        if idx==6:
            # Close-cropped hair follows the protruding chin pad.
            grid_x=np.linspace(-.38,.38,25)
            grid_y=np.linspace(7.06,7.48,22)
            def chin_depth(x,y):
                d2=(skin[:,0]-x)**2+(skin[:,1]-y)**2
                return np.max(skin[:,2]-40*d2)
            chin_surface=np.array([[chin_depth(x,y) for x in grid_x] for y in grid_y])
        def beard(t,k):
            side=abs(t)
            arc=t*(.89 if idx==6 else 1.61)
            span={1:.841,2:.736,4:.681,6:.438}[idx]
            bottom={1:6.892,2:6.345,4:6.065,6:7.083}[idx]
            fall={1:.45,2:.83,4:1.11,6:.058}[idx]
            top=7.429+(.017 if idx==6 else .66)*side**1.86
            top-=.048*math.exp(-((side-.23)/.16)**2)
            top+=.023*sin(27*t)+.012*sin(53*t)
            end=bottom+fall*side**1.54+.045*sin(17*t)
            curl={1:.016,2:.059,4:.024,6:.011}[idx]
            phase=12*k+9*t+1.1*sin(12*t)
            u=arc*(1-(.42 if long else .29)*k*k)+curl*sin(phase)*sin(k*pi)
            volume=.048*sin(pi*k)+curl*cos(phase)+.012*sin(42*t+5*k)
            volume-=.083*(1-k)**10+.153*k**7
            x=(span+volume)*sin(u)
            y=top+(end-top)*k
            z=.817+(.749+volume)*cos(u)-.31*k*side**2
            if idx==6:
                ix=np.interp(x,grid_x,np.arange(len(grid_x)))
                iy=np.interp(y,grid_y,np.arange(len(grid_y)))
                j=min(int(iy),len(grid_y)-2)
                col=np.arange(len(grid_x))
                z=np.interp(ix,col,chin_surface[j])*(1+j-iy)+np.interp(ix,col,chin_surface[j+1])*(iy-j)
                z+=.028+.008*cos(33*t)-.091*(k**9+(1-k)**12+side**10)
            return np.array([x,y,z])

        rows=24
        arcs=np.linspace(-1,1,128)
        shell=[beard(t,k) for t in arcs for k in np.linspace(0,1,rows)]
        quads=[(j,j+1,j+rows+1,j+rows) for j in range(len(shell)-rows) if (j+1)%rows]
        surface('Beard',shell,quads,hair)
        for j in range(62):
            t=(j-30.5)/31
            line=[]
            for k in np.linspace(.013,1,10):
                q=beard(t,k)
                q[1]+=k*k*(.056*sin(31*t)+.023*cos(56*t))
                q[2]-=(.018 if idx==6 else .028)*cos(t*pi*.5)
                q[0]-=.032*t
                line.append(q)
            strand(line,jitter(.048,.086) if long else .034 if idx==6 else jitter(.042,.071),hair,.06,.08)
        for side in (-1,1):
            for j in range(7):
                line=[]
                for t in np.linspace(0,1,9):
                    x=side*(.012+.36*t+.007*j)
                    y=7.665+.008*j-.197*t**2+.025*sin(t*pi)
                    z=depth(x,y)+.037*sin(t*pi)
                    if long:y-=.167*t**2
                    line.append((x,y,z))
                strand(line,.016 if idx==6 else .028 if idx==1 else .05,hair,.15)
    export(name)
