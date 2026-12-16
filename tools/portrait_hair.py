"""Hair groom fitted to the subdivided cranial surface, in cage coordinates."""
import numpy as np
from numpy import sin, cos, pi

# Forehead, recession, temple, preauricular point, helix, mastoid, nape.
angles=[0,.36,.69,.93,1.13,1.25,1.36,1.56,1.82,2.02,2.27,2.65,pi]
# Polar angle from vertex of skull, top volume, lateral volume and sweep.
styles={
 'musk':([.95,.91,.855,1.005,1.25,1.63,1.59,1.47,1.50,1.72,2.12,2.28,2.32],.127,.045,-.41),
 'aster':([.73,.65,.59,.82,1.23,1.65,1.61,1.46,1.51,1.68,2.14,2.29,2.33],.045,.031,.06),
 'tsoi':([1.13,1.16,1.31,1.55,1.86,2.02,2.03,2.08,2.19,2.29,2.37,2.52,2.57],.215,.143,.23),
 'kojima':([1.12,1.13,1.26,1.44,1.64,1.82,1.75,1.53,1.51,1.84,2.24,2.36,2.41],.144,.095,.53),
 'pasternak':([.94,.91,.86,1.03,1.3,1.69,1.57,1.465,1.5,1.67,2.09,2.26,2.31],.119,.07,-.54),
 'dostoevsky':([0,0,0,0,1.23,1.69,1.62,1.47,1.50,1.73,2.19,2.33,2.42],.053,.063,.1)
}

def groom(name,width,skin,surface,hair,streams,idx):
    line,top,side,sweep=styles[name]
    line=np.array(line)
    if name not in ('tsoi','kojima'):
        line[3:11]+=[.061,.115,.159,.057,.036,.038,.07,.018]
    if name=='musk':line[:3]-=[.048,.04,.04]
    rng=np.random.default_rng(351+idx)
    bald=name=='dostoevsky'
    long=name=='tsoi'
    origin=np.array([0,8.34,.54])
    axes=np.array([.74*width,1.025,1.01])
    # Measure the actual radius in each direction. Exclude the pinna so the
    # hair follows the cranium behind it. Diffuse only across missing samples.
    v=(skin-origin)/axes
    x,y,z=v.T
    mask=(y>-.88)&~((abs(x)>.81)&(abs(z)<.32)&(y<.025))
    u=np.arctan2(x,z)
    h=np.arctan2(np.hypot(x,z),y)
    n,m=104,55
    r=np.zeros((n,m))
    np.maximum.at(r,(np.rint(u[mask]*n/(2*pi)).astype(int)%n,
                     np.minimum(m-1,np.rint(h[mask]*20).astype(int))),np.linalg.norm(v[mask],axis=1))
    r[0:,0]=np.max(r[:,:2])
    for _ in range(14):
        pad=np.pad(r,((0,0),(1,1)),mode='edge')
        near=[np.roll(r,1,0),np.roll(r,-1,0),pad[:,2:],pad[:,:-2]]
        avg=sum(near)/np.maximum(1,sum((a>0).astype(float) for a in near))
        r=np.where(r>0,.79*r+.21*avg,avg)
    r=np.clip(r,.88,1.10)

    def point(a,t,extra=0):
        b=abs(np.arctan2(sin(a),cos(a)))
        front=np.maximum(0,cos(a))
        edge=np.interp(b,angles,line)
        edge+=.023*sin(9*a)+.015*sin(21*a+2)+.013*sin(39*a)
        # A low patch at the sideburn flows into the arch above the ear.
        if not long:
            edge+=.108*np.exp(-((b-1.28)/.085)**2)
            edge-=.065*np.exp(-((b-1.69)/.195)**2)
            edge+=.035*sin(5*a+1.4)*np.maximum(-cos(a),0)
        start=0
        if bald:
            start=.976+.233*np.exp(-((b-1.07)/.42)**2)+.075*sin(5*a+.7)+.036*cos(11*a)
            start+=.018*cos(27*a)+.012*sin(73*a)
            edge=np.maximum(start+.02,edge)
        wave=.024 if not long else .098
        polar=start+(edge-start)*t
        az=a+sweep*(1-t**1.6)*front+.13*sin(2*a)*(1-t)+wave*sin(7*a+8*t)*sin(pi*t)
        i=az*n/(2*pi)
        j=np.clip(polar*20,0,m-1.001)
        f=i%1
        g=j%1
        i=np.floor(i).astype(int)%n
        j=j.astype(int)
        def radius(k):
            return r[k,j]*(1-g)+r[k,j+1]*g
        rad=radius(i)*(1-f)+radius((i+1)%n)*f
        swell=(side+(top-side)*np.clip(1.22-polar*.86,0,1))
        swell*=1+front*.45+.096*sin(11*a+3*t)+.07*sin(25*a+6*t)
        swell+=.008*sin(51*a+5*t)+.004*cos(89*a-3*t)
        if long:swell+=.038*sin(12*a+10*t)+.041
        if not bald:
            # Converge to a single vertex at the crown and soften the part.
            w=np.minimum(1,polar*2.8)
            swell=top*.81*(1-w)+swell*w
            rad=1*(1-w)+rad*w
        rad+=swell*(1-t**7)+.014-.086*t**32+extra
        if bald:
            rad-=.092*((1-t)**9+np.exp(-((b-1.08)/.09)**2))
            rad+=.027*sin(8*a+7*t)*sin(t*pi)
        return origin+np.stack([sin(polar)*sin(az),cos(polar),sin(polar)*cos(az)],-1)*axes*rad[...,None]

    a0=1.055 if bald else 0
    a=np.linspace(a0,2*pi-a0,208)
    steps=40
    def grid(rows,cols):
        i=np.arange((rows-1)*cols).reshape(-1,cols)[:,:-1].ravel()
        return np.stack([i,i+1,i+cols+1,i+cols],1)
    cap=point(a[:,None],np.linspace(0,1,steps)[None,:])
    surface('Hair',cap.reshape(-1,3),grid(len(a),steps),hair,steps)
    # Thin curved ribbons along the growth direction. Their roots and tips
    # overlap the cap. A second, fine layer breaks up the edge and the part.
    for fine,count in [(False,275),(True,420)]:
        if bald:count=count*2//3
        def rand(lo,hi):return rng.uniform(lo,hi,(count,1))
        start=rand(.04,.65)
        if bald:
            start[:count//2]=rand(-.018,.14)[:count//2]
        end=rand(.79,1.015)
        a=rand(a0+.045,2*pi-a0-.045)
        phase=rand(0,2*pi)
        rows=16 if not fine else 11
        cols=4 if not fine else 2
        t=np.linspace(0,1,rows)[None,:]
        path=start+(end-start)*t
        amp=(.067 if long else .024)*rand(.3,1.2)
        az=a+amp*sin(8*t+phase)+rand(-.08,.08)*t
        off=rand(.009,.041)*sin(pi*t)**.68-.022*(1-t)**6
        if bald:
            off+=(.071 if fine else .041)*(1-t)**6
            az+=.092*sin(8*t+phase)*t
        mid=point(az,np.maximum(path,0),off)
        if bald:
            mid[:,:,1]+=np.maximum(-path,0)*.4
            mid[:,:,0]+=.071*sin(6*a+phase+9*t)*t**2

        # Sweep the loose ends away from the temples and down the nape.
        forward=np.maximum(cos(a),0)
        lateral=np.abs(sin(a))
        fringe=forward**3
        length=rand(.025,.104)
        if long:length+=rand(.23,.69)*(1-fringe)+fringe*rand(.15,.43)
        if name=='kojima':length+=rand(.09,.37)*fringe+rand(.04,.22)*lateral
        if name in ('pasternak','musk','aster'):length*=.91-.78*fringe
        if bald:length=.61*length+rand(.045,.202)
        if fine:length+=rand(0,.075)
        tail=t**3
        mid[:,:,1]-=tail*length
        mid[:,:,0]+=tail*(sin(a)*(.105+length*.35)-sweep*fringe*length*1.4+amp*sin(phase+11*t))
        mid[:,:,2]+=tail*(cos(a)*(.112+length*.235)-lateral*.052)
        if long:
            mid[:,:,0]+=.067*sin(phase+8*t)*t*t+.079*sin(az*11+6*t)*t
            mid[:,:,1]+=.061*sin(phase+12*t)*t
        tangent=np.gradient(mid,axis=1)
        across=np.cross(tangent,mid-origin)
        across/=np.maximum(np.linalg.norm(across,axis=-1,keepdims=True),1e-6)
        w=rand(.002,.007) if fine else rand(.017,.046)
        if long:w*=1.29
        w=w*(.015+sin(pi*(.16+.84*t))**.76)
        q=np.linspace(-1,1,cols)
        verts=mid[:,:,None,:]+w[:,:,None,None]*(across[:,:,None,:]*q[:,None]
              +(mid-origin)[:,:,None,:]*(1-q[:,None]**2)*.43)
        faces=grid(rows,cols)[None,:,:]+np.arange(count)[:,None,None]*rows*cols
        surface('Fibre',verts.reshape(-1,3),faces.reshape(-1,4),hair,cols)
        streams[-1]=np.tile(np.stack(np.meshgrid((q+1)/2,t.ravel()),-1).reshape(-1,2),(count,1))

    # Feather the sideburns and nape. Short, thin hairs overlap the skin
    # along the boundary instead of ending at one constant polar angle.
    count=332
    rows,cols=9,2
    t=np.linspace(0,1,rows)[None,:]
    a=rand(1.12,2*pi-1.12) if bald else rand(0,2*pi)
    temple=np.exp(-((abs(np.arctan2(sin(a),cos(a)))-1.31)/.17)**2)
    drift=rand(.03,.145)*sin(a)
    az=a+drift*t+.018*sin(rand(0,2*pi)+6*t)*t
    flow=rand(.68,.88)*(1-t)+(.985+.012*rand(-1,1))*t
    roots=point(az,flow,.019*sin(pi*t))
    direction=roots-origin
    direction[:,:,1]=0
    direction/=np.maximum(.001,np.linalg.norm(direction,axis=-1,keepdims=True))
    roots+=direction*(.066*t**3)[...,None]
    fall=rand(.043,.168)*(.99-.72*np.maximum(0,cos(a)))+temple*rand(.025,.1)
    if long:fall+=rand(.13,.46)
    roots[:,:,1]-=fall*t*t
    across=np.cross(direction,np.gradient(roots,axis=1))
    across/=np.maximum(.0001,np.linalg.norm(across,axis=-1,keepdims=True))
    width=rand(.003,.012)*(1-.96*t**2)
    verts=np.stack([roots-width[...,None]*across,roots+width[...,None]*across],axis=2)
    faces=grid(rows,cols)[None,:,:]+np.arange(count)[:,None,None]*rows*cols
    surface('Fibre',verts.reshape(-1,3),faces.reshape(-1,4),hair,cols)
    streams[-1]=np.tile(np.stack(np.meshgrid([0.,1.],t.ravel()),-1).reshape(-1,2),(count,1))

    # Sweep the forelock back from the hairline. Different from the radial
    # part at the temples: the lifted root needs a tangent along the brow.
    if name not in ('musk','pasternak','tsoi','kojima'):return
    count=212
    rows,cols=18,4
    a=rand(-1.03,1.03)
    t=np.linspace(0,1,rows)[None,:]
    lift=rand(.066,.132)
    if long:lift*=.69
    if name=='kojima':lift*=.69
    phase=rand(0,2*pi)
    shift=rand(.18,.42)*(-1 if name=='pasternak' else 1)
    if long:shift=.36*sin(6*a+1)+rand(-.14,.14)
    s=rand(.93,1.008)-t*rand(.52,.94)
    arch=sin(pi*t)**.8
    az=a+shift*sin(pi*t*.89)+.074*sin(5*a+4*t)
    path=point(az,np.clip(s,.02,1),-.038+lift*arch)
    path[:,:,1]+=arch*(.052+.041*sin(6*a+.5)+.023*sin(phase+7*t))
    path[:,:,2]+=arch*(.069+.026*cos(phase+6*t))
    if long:
        path[:,:,0]+=.084*arch*sin(12*t+phase)
        path[:,:,1]+=.068*arch*cos(8*t+phase)-.085*arch
        path[:,:,2]+=.015*arch
    if name in ('pasternak','musk'):
        path[:,:,1]-=.04*arch
        path[:,:,0]+=arch*(.11 if name=='musk' else -.12)
    if name=='kojima':
        path[:,:,0]-=.23*(1-t)**2
        path[:,:,1]-=.16*(1-t)**3
    tangent=np.gradient(path,axis=1)
    across=np.cross(tangent,path-origin)
    across/=np.maximum(np.linalg.norm(across,axis=-1,keepdims=True),1e-6)
    q=np.linspace(-1,1,cols)
    w=rand(.009,.046)*(.037+arch)
    verts=path[:,:,None,:]+w[:,:,None,None]*(across[:,:,None,:]*q[:,None]
            +(path-origin)[:,:,None,:]*(1-q[:,None]**2)*.51)
    faces=grid(rows,cols)[None,:,:]+np.arange(count)[:,None,None]*rows*cols
    surface('Fibre',verts.reshape(-1,3),faces.reshape(-1,4),hair,cols)
    streams[-1]=np.tile(np.stack(np.meshgrid((q+1)/2,t.ravel()),-1).reshape(-1,2),(count,1))

def coat(shell,scalp,surface,hair,streams,idx):
    """Drape waves over the beard or temporal curls, tapering each free end."""
    rng=np.random.default_rng(826+idx+int(scalp))
    rows,cols=10,2
    count=231 if scalp else (354 if idx==4 else 429)
    def rand(low,high):
        return rng.uniform(low,high,(count,1))
    t=np.linspace(0,1,rows)[None,:]
    root=rand(.002,.73)
    end=np.minimum(root+rand(.276,.76),1.)
    along=root+(end-root)*t
    phase=rand(0,2*pi)
    u=rand(.005,.995)
    wave=sin(12*t+phase)+sin(8*t+u*45)
    w=.011 if idx==2 else .005
    x=np.clip(u+w*wave*t+.018*sin(4*t+phase),0,.9999)*(len(shell)-1)
    y=along*(shell.shape[1]-1.001)
    i,j=x.astype(int),y.astype(int)
    f,g=(x-i)[...,None],(y-j)[...,None]
    def at(k):return shell[k,j]*(1-g)+shell[k,j+1]*g
    path=at(i)*(1-f)+at(i+1)*f
    normal=path.copy()
    normal[:,:,1]=0
    normal[:,:,2]-=.54 if scalp else .74
    normal/=np.maximum(.01,np.linalg.norm(normal,axis=2,keepdims=True))
    lift=.019+.015*wave+.026*sin(pi*t)-.038*(1-t)**6
    path+=normal*lift[...,None]
    path[:,:,1]-=rand(.017,.112)*t**4
    tangent=np.gradient(path,axis=1)
    side=np.cross(tangent,normal)
    side/=np.maximum(.0001,np.linalg.norm(side,axis=2,keepdims=True))
    width=rand(.003,.017)*(.025+sin(pi*(.15+.85*t))**.63)
    q=np.linspace(-1,1,cols)[:,None]
    v=path[:,:,None,:]+width[...,None,None]*(q*side[:,:,None,:]+.52*(1-q*q)*normal[:,:,None,:])
    k=np.arange(len(v)*rows*cols).reshape(count,rows,cols)[:,:-1,:-1].ravel()
    faces=np.stack([k,k+1,k+cols+1,k+cols],1)
    surface('Fibre',v.reshape(-1,3),faces,hair,cols)
    streams[-1]=np.tile(np.stack(np.meshgrid((q.ravel()+1)/2,t.ravel()),-1).reshape(-1,2),(count,1))
