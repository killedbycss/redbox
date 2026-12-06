"""Fit the cage to the front and profile silhouettes, in a common upright frame."""
from pathlib import Path

import numpy as np
import OpenImageIO as oiio


def ramp(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1)
    return t*t*(3-2*t)


def photograph(name):
    image = oiio.ImageBuf(str(Path(__file__).parent/'reference'/name)).get_pixels()[..., :3]
    mask = image.max(axis=2) < .88
    y, x = np.where(mask)
    return image, mask, y.min(), y.max()-y.min()


class ReferenceFit:
    def __init__(self, cage, quads, arm_weight):
        self.front, front, fy, fh = photograph('front.png')
        self.back, _, by, bh = photograph('back.png')
        _, profile, sy, sh = photograph('profile.png')
        self.images = [(self.front,425,fy,fh), (self.back,425,by,bh)]
        self.top = cage[:,1].max()
        self.height = np.ptp(cage[:,1])
        self.rows = np.linspace(.009,.98,195)
        # Eye line, nose, mouth, chin, shoulder, crotch and knee in both views.
        self.source = [0,.061,.084,.098,.133,.208,.519,.713,.925,1]
        self.target = [0,.067,.091,.106,.135,.215,.551,.718,.925,1]
        edges = np.unique(np.sort(np.concatenate([quads[:,[j,(j+1)%4]] for j in range(4)]),axis=1),axis=0)
        a,b = cage[edges[:,0]],cage[edges[:,1]]
        body = arm_weight[edges].mean(axis=1)<.45
        records = []
        for t in self.rows:
            y = self.top-np.interp(t,self.target,self.source)*self.height
            hit = body & ((a[:,1]>y)!=(b[:,1]>y))
            v = a[hit]+(b[hit]-a[hit])*((y-a[hit,1])/(b[hit,1]-a[hit,1]))[:,None]
            positive = v[v[:,0]>=0]
            x = np.flatnonzero(front[round(fy+fh*t)])
            x = (x[x>=425]-425)/fh*self.height
            # Use the visible flank below the armpit. Where an arm overlaps
            # the ribs, interpolate between anatomical landmarks on the torso.
            chest_t = [.158,.175,.19,.215,.245,.27,.29,.32,.35,.37,.40,.42,.45,.48,.50,.52,.545,.56]
            chest_x = [.046,.070,.084,.093,.098,.098,.098,.094,.087,.084,.086,.087,.092,.096,.099,.102,.106,.107]
            if .158<t<.56:
                target_width = np.interp(t,chest_t,chest_x)*self.height
            else:
                if .56<=t<.60: x=x[x<self.height*.12]
                target_width = x.max()
            px = np.flatnonzero(profile[round(sy+sh*t)])
            zmin, zmax = (425-px[-1])/sh*self.height, (425-px[0])/sh*self.height
            src_outer = positive[:,0].max()
            src_inner = positive[:,0].min() if t>.55 else 0
            dst_inner = x.min() if t>.551 else 0
            records.append([src_outer,src_inner,target_width,dst_inner,v[:,2].min(),v[:,2].max(),zmin,zmax])
        data = np.array(records)
        # Smooth the sampled contours over adjacent scanlines, retaining the nose and chin.
        def blur(radius):
            offsets = np.arange(-radius,radius+1)
            kernel = np.exp(-.5*(offsets/(radius*.46))**2)
            padded = np.pad(data,((radius,radius),(0,0)),mode='edge')
            return sum(k*padded[i:i+len(data)] for i,k in enumerate(kernel/kernel.sum()))
        facial = blur(3)
        body_curves = blur(9)
        weight = ramp(.12,.19,self.rows)[:,None]
        self.curves = (1-weight)*facial + weight*body_curves

    def fit(self, p):
        p = np.asarray(p)
        src_t = (self.top-p[...,1])/self.height
        t = np.interp(src_t,self.source,self.target)
        x, z = np.abs(p[...,0]), p[...,2]
        outer,inner,to_outer,to_inner,near,far,to_near,to_far = (
            np.interp(t,self.rows,col) for col in self.curves.T)
        width = np.clip((to_outer-to_inner)/np.maximum(.05,outer-inner),.70,1.35)
        new_x = to_inner + width*(x-inner)
        # Let the deltoid follow the thorax. Preserve the individual fingers.
        trunk = 1-ramp(outer-.13,outer+.70,x)
        limb_shift = -.047*np.maximum(0,x-outer)
        # Preserve the ear rims and the flowing pectoral insertion at the axilla.
        fit_weight = .70+.26*ramp(.28,.40,t)-.23*ramp(.04,.07,t)*(1-ramp(.105,.13,t))
        dx = trunk*(new_x-x)*fit_weight+(1-trunk)*limb_shift
        depth = np.clip((to_far-to_near)/(far-near),.70,1.40)
        dz = ((z-(near+far)/2)*(depth-1) + (to_near+to_far-near-far)/2)
        depth_weight = (.76-.26*ramp(.14,.25,t))*(1-.82*ramp(.88,.96,t))
        dz *= depth_weight*trunk
        return np.stack((p[...,0]+np.sign(p[...,0])*dx,self.top-self.height*t,z+dz),axis=-1)

    def facing(self, p, inverse=False):
        # Turn from the base of the neck. All verts at one height share a pivot.
        t = (self.top-p[...,1])/self.height
        theta = np.deg2rad(8-21*(1-ramp(.123,.193,t)))
        if inverse: theta = -theta
        x, z = p[...,0], p[...,2]-.30
        c,s = np.cos(theta),np.sin(theta)
        return np.stack((c*x+s*z,p[...,1],c*z-s*x+.30),axis=-1)

    def pigment(self, pos, normals):
        """Transfer subdued tonal detail to the clay without painting the background."""
        t = (self.top-pos[:,1])/self.height
        x = pos[:,0]/self.height
        outer = np.interp(t,self.rows,self.curves[:,2])/self.height
        body = 1-ramp(outer-.006,outer+.006,np.abs(x))
        face = 1-ramp(.135,.17,t)
        amount = body*(1-ramp(.76,.97,np.abs(x)/np.maximum(outer,.001)))*(1-ramp(.91,.97,t))*(.74+.18*face)
        total = np.zeros(len(x))
        for sign,(photo,cx,top,height) in zip((1,-1),self.images):
            y = np.clip(np.rint(top+t*height).astype(int),0,photo.shape[0]-1)
            offset = x*height
            # Average both sides to remove the source's directional studio light.
            shade = np.zeros(len(x))
            for side in (-1,1):
                u = np.clip(np.rint(cx+side*offset).astype(int),1,photo.shape[1]-2)
                gray = photo[y,u].mean(axis=1)
                shade += .5*np.clip((gray-.53)/.28,-1.25,.78)*(1-ramp(.72,.90,gray))
            total += amount*shade*ramp(.13,.75,normals[:,2]*sign)
        return np.exp(.79*total)
