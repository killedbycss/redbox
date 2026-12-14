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
# Skull width, jaw, nose projection, brow, eye tilt, chin length, view angle
studies = {
    'tsoi': (1.06,.954,-.048,.003,.17,.026,-.33),
    'aster': (1.069,1.12,.104,.038,-.085,-.03,.30),
    'socrates': (1.13,1.09,-.055,.13,-.085,-.14,-.40),
    'musk': (1.078,1.178,.012,.039,.012,-.075,.36),
    'dostoevsky': (.976,.965,.079,.108,-.14,.005,-.22),
    'pasternak': (.974,.976,.168,.09,-.13,.093,.48),
    'kojima': (.987,1.014,.04,.034,.086,.013,-.35),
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
            e=ids.reshape(faces.shape)+len(vertices)
            c=np.arange(len(faces))[:,None]+len(vertices)+len(mid)
            avg=np.zeros_like(vertices)
            np.add.at(avg,faces,centers[:,None,:])
            count=np.bincount(faces.ravel())[:,None]
            vertices=np.vstack((.52*vertices+.48*avg/count,mid,centers))
            faces=np.stack((faces,e,np.broadcast_to(c,faces.shape),np.roll(e,1,axis=1)),axis=-1).reshape(-1,4)
    parts.append((vertices,faces[:,[0,1,2,0,2,3]].reshape(-1,3),m))

def oval(p,r,m):
    a,b=np.meshgrid(np.arange(24)*pi/12,np.linspace(-pi/2,pi/2,17))
    v=np.stack((np.sin(a)*np.cos(b),np.sin(b),np.cos(a)*np.cos(b)),axis=-1)*r+p
    i=np.arange(384)
    j=i//24*24+(i+1)%24
    surface('Oval',v.reshape(-1,3),np.stack((i,j,j+24,i+24),axis=1),m)

def export(name):
    buf=bytearray()
    doc=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(mesh=0)],meshes=[dict(primitives=[])],bufferViews=[],accessors=[],materials=[])
    def write(a,kind):
        data=a.tobytes()
        i=len(doc['accessors'])
        doc['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=len(data)))
        buf.extend(data)
        record=dict(bufferView=i,componentType=5126 if kind=='VEC3' else 5125,count=len(a),type=kind)
        if kind=='VEC3':record.update(min=a.min(0).tolist(),max=a.max(0).tolist())
        doc['accessors'].append(record)
        return i
    for m in sorted(set(p[2] for p in parts)):
        v,f=[],[]
        offset=0
        for pos,faces,color in parts:
            if color!=m:continue
            v.append(pos);f.append(faces+offset);offset+=len(pos)
        pos=np.vstack(v).astype('<f4')
        faces=np.vstack(f).astype('<u4')
        a,b,c=pos[faces].transpose(1,0,2)
        normal=np.zeros_like(pos)
        np.add.at(normal,faces,np.cross(b-a,c-a)[:,None,:])
        normal/=np.maximum(1e-10,np.linalg.norm(normal,axis=1,keepdims=True))
        doc['meshes'][0]['primitives'].append(dict(attributes=dict(POSITION=write(pos,'VEC3'),NORMAL=write(normal,'VEC3')),indices=write(faces.ravel(),'SCALAR'),material=len(doc['materials'])))
        doc['materials'].append(dict(doubleSided=True,pbrMetallicRoughness=dict(baseColorFactor=[m,m,m,1],metallicFactor=0,roughnessFactor=.88)))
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
        for j in range(4):
            t=j/4
            line.append(b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a))))
    line.append(p[-1])
    faces,verts=[],[]
    k=12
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
            verts.append(q+(u*cos(angle)+v*sin(angle))*w*(1+grooves*cos(5*angle+t)))
            if i:
                a=(i-1)*k+j
                b=(i-1)*k+(j+1)%k
                faces.append((a,b,b+k,a+k))
    surface('Carving',verts,faces,m)

for idx,(name,(width,jaw,nose,brow,tilt,chin,angle)) in enumerate(studies.items()):
    parts=[]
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
    p[:,1]=np.maximum(5.91,p[:,1])
    quads=cage['quads']
    faces=quads[(y[quads].max(axis=1)>5.91)]
    used,indices=np.unique(faces,return_inverse=True)
    obj=surface('Portrait '+name,[coord(p[i]) for i in used],indices.reshape(-1,4).tolist(),clay)

    for s in (-1,1):
        xx=.294*width*s
        oval((xx,8.216,1.322),(.164,.148,.158),clay)
        oval((xx,8.216,1.477),(.052,.053,.009),iris)
        oval((xx,8.216,1.485),(.026,.026,.006),ink)
        strand([(s*.112,8.35,1.543+brow),(s*.265,8.378,1.511+brow),(s*.45,8.39+tilt*.26,1.448+brow),(s*.585,8.32,1.325+brow)],[.042,.029,.054,.022,.035,.044,.033][idx],hair)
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
    if idx not in (2,4):
        # Flow the locks back from a shaped hairline, leaving both temples visible.
        for j in range(86):
            a=2*pi*j/86
            hairline=1.03+.82*(1-cos(a))-.19*abs(sin(a*2))
            hairline+= [.31,-.035,0,-.113,0,-.08,.17][idx]+jitter(-.085,.083)
            if idx==0:hairline+=.22*(1-cos(a))
            if idx==3:hairline-=.14*bell((abs(sin(a))-.49)/.25)
            curve=[]
            for t in np.linspace(0,1,10):
                u=.055+hairline*t
                az=a+(.52 if idx==6 else -.76)*(1-t)+.049*sin(10*t+3*a)
                volume=([.134,.048,0,.077,0,.057,.07][idx]+.027*sin(11*a))*sin(t*pi)
                curl=.038*sin(19*t+7*a) if idx in (0,1) else .014*sin(12*t+4*a)
                curve.append(((.797*width+volume+curl)*sin(u)*sin(az),8.34+(1.036+volume)*cos(u)+curl,.53+(1.039+volume)*sin(u)*cos(az)))
            strand(curve,jitter(.059,.096),hair,.08,.13)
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
                    (x*.88,8.21,.53+z*1.04),(x*.81,7.65,.42+z*.84),
                    (x*(.69+jitter(.01,.22)),7.23+jitter(-.23,.32),.32+.71*z)],jitter(.059,.129),hair,.016,.12)
        for j in range(39):
            x=j/25-.76
            strand([(x*.45,9.24,.89),(x*.78-.094,9.52+jitter(-.11,.09)-.4*x*x,1.04),
                    (x-.18,9.24-.37*x*x,1.32-.36*x*x),
                    (x+.014,8.97-.3*x*x,1.463-.47*x*x),
                    (x+jitter(-.112,.12),8.61+jitter(-.28,.2),1.635-.58*x*x)],jitter(.05,.093),hair,.01,.16)
    if idx in (3,5):
        for j in range(33):
            x=j/23-.69
            wave=(.076*sin(5*x) if idx==5 else -.086*cos(6*x))+jitter(-.044,.04)
            strand([(x,8.965-.24*x*x+wave,1.279-.57*x*x),
                    (x-.127,9.14-.40*x*x+wave,1.264-.52*x*x),
                    (x-.2,9.342-.46*x*x+wave*.56,1.03-.3*x*x),
                    (x*.63-.29,9.399-.48*x*x,.57)],jitter(.042,.082),hair,.09,.19)
    if idx in (2,4,1):
        for s in (-1,1):
            for j in range(27):
                a=1.07+j*.075
                x=s*.76*width*sin(a)
                z=.55+.92*cos(a)
                top=8.634+jitter(-.095,.09)
                curl=.067 if idx==2 else .037
                length=[0,.58,.94,0,1.11][idx]*jitter(.75,1.25)
                strand([(x*(.9+.15*sin(pi*t))+s*curl*sin(13*t+j),top-length*t,
                         z+curl*cos(16*t+j)-.36*t) for t in np.linspace(0,1,12)],jitter(.043,.092),hair,.12,.12)
    if idx in (2,4,1,6):
        length={1:.175,2:.697,4:1.02,6:.035}[idx]
        for j in range(61):
            t=(j-30)/30
            x=(.445 if idx==6 else .625)*t*width
            z=1.51-(.27 if idx==6 else .57)*t*t
            end=7.045-length*(1-.69*abs(t)**1.5)+jitter(-.052,.052)
            wave=.072 if idx==2 else .024
            top=(7.31 if idx==6 else 7.431)+(.22 if idx==6 else .55)*abs(t)**1.9+jitter(-.053,.06)
            strand([(x+wave*.76*sin(j*.57+k*1.4),top+(end-top)*k/8,
                     z+.127*sin(k*.36)+wave*cos(k*1.84+j*.39)) for k in range(9)],
                   jitter(.052,.095) if idx in (2,4) else .023 if idx==6 else .053,hair,.08,.093)
        for s in (-1,1):
            for j in range(5 if idx==6 else 8):
                strand([(s*.018,7.681,1.61),(s*.145,7.644+j*.013,1.635),
                        (s*.308,7.585+j*.02,1.579),(s*.383,7.462+j*.016,1.387)],.012 if idx==6 else .029,hair)
    export(name)
