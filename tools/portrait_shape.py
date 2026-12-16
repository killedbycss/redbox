"""Refit each neutral sculpt in head coordinates, before normals and AO.

Distances are measured in the original MakeHuman cage. The same continuous
field is applied to every surface so the eyes, frames and hair stay seated.
"""
import numpy as np

# y section through chin, jaw, mouth, cheek, pupils, temples, forehead, crown.
levels=[6.7,7.03,7.25,7.55,7.93,8.205,8.51,8.94,9.5]
# Transverse scale, sagittal scale, vertical shift. Each row is a separate
# head study, not a global rescaling of the bust or its mounting point.
sections={
    'musk':(
        [1,.932,.945,.981,.956,.957,.981,.985,1.005],
        [1,1.01,.986,.976,.987,.99,1.024,1.044,1.012],
        [0,-.041,-.046,-.034,-.009,0,.012,.042,.002]),
    'dostoevsky':(
        [1,1,1.038,1.012,1.039,1.083,1.132,1.114,1.04],
        [1,1,.984,.99,1.01,1.03,1.023,1.012,1],
        [0,-.034,-.02,-.006,.007,0,.046,.074,.048]),
    'aster':(
        [1,.914,.84,.866,.898,.921,.915,.932,.942],
        [1,1.045,1.012,.986,.98,.969,.99,1.016,1],
        [0,-.069,-.059,-.047,-.025,0,.02,.07,.075]),
    'tsoi':(
        [1,.925,.914,.967,1.034,1.028,.989,.972,1],
        [1,1,1.013,1.002,.994,.982,.975,.962,1],
        [0,-.019,-.017,-.035,-.023,0,.011,.043,.009]),
    'pasternak':(
        [1,1.023,.943,.914,1.011,1.019,.983,.984,.95],
        [1,1.035,1.037,.977,.969,1.028,1.021,.958,.945],
        [0,-.053,-.064,-.082,-.055,0,-.022,-.04,-.065]),
    'kojima':(
        [1,1.047,1.043,1.017,1.055,1.028,1.04,1.044,1.019],
        [1,1.019,1.02,.977,.96,.952,.955,.987,1],
        [0,.075,.092,.059,.04,0,.013,.022,.062]),
    'socrates':(
        [1,.937,.945,.941,.906,.916,.928,.958,.99],
        [1,1.058,1.026,1.036,1,1.011,1.072,1.086,1],
        [0,.012,.016,.018,.041,0,.046,.15,.18]),
}

def spline(keys, values, t):
    """Hermite interpolation avoids creases between adjacent cross-sections."""
    v=np.asarray(values)
    i=np.clip(np.searchsorted(keys,t)-1,0,len(keys)-2)
    knots=np.asarray(keys)
    h=knots[i+1]-knots[i]
    slope=np.gradient(v,knots)
    u=np.clip((t-knots[i])/h,0,1)
    return v[i]+(v[i+1]-v[i])*u*u*(3-2*u)+h*u*(1-u)*(slope[i]*(1-u)-slope[i+1]*u)

def refit(name,pos,role):
    x,y,z=pos.T
    a=np.abs(x)
    sign=np.sign(x)
    sx,sz,dy=(spline(levels,values,y) for values in sections[name])
    X=x*sx
    Y=y+dy
    Z=.55+(z-.55)*sz
    face=np.clip((z-.79)/.51,0,1)
    face=face*face*(3-2*face)
    def at(cx,cy,w,h):
        return face*np.exp(-((a-cx)/w)**2-((y-cy)/h)**2)
    def move(cx,cy,w,h,dx=0,dy=0,dz=0):
        f=at(cx,cy,w,h)
        X[:]+=sign*dx*f
        Y[:]+=dy*f
        Z[:]+=dz*f
    # Set the width of the sternomastoid behind the mandible without
    # changing the mount or the anterior surface of the chin.
    neck=np.exp(-((y-6.984)/.5)**2)*(1-face)
    X*=1-neck*dict(musk=.066,aster=.172,tsoi=.139,pasternak=.155,kojima=.132,dostoevsky=.091,socrates=.08)[name]
    if name=='musk':
        # Narrow the eye spacing and taper the jaw into a projecting, rounded
        # chin. Lift the outer cheek and move the smile past the nasolabial fold.
        move(.34,8.205,.235,.165,-.022,.004,.012)
        move(.322,8.28,.2,.095,0,.012,-.014)
        move(.44,7.94,.274,.255,.004,.014,.013)
        move(.52,7.48,.23,.25,.013,-.019,.029)
        move(.12,7.855,.12,.13,-.009,-.022,-.018)
        move(0,8.12,.102,.26,0,0,.037)
        move(0,7.25,.258,.184,0,-.038,.049)
        move(.26,7.58,.152,.118,.018,.017,-.019)
        Y+=.012*np.tanh((y-7.536)/.016)*at(.066,7.54,.185,.073)
    elif name=='aster':
        move(.305,8.204,.235,.12,.014,-.008,.011)
        move(.415,7.925,.25,.23,.008,.012,-.047)
        move(.086,7.86,.17,.25,.012,-.045,.078)
        move(.24,7.49,.18,.12,.031,.031,.028)
        move(.29,7.58,.15,.12,.026,.048,-.02)
        move(0,7.19,.26,.2,0,0,.072)
        if role=='Hair':
            Z-=.044*at(.19,7.27,.52,.29)
    elif name=='tsoi':
        move(.505,7.968,.25,.198,.006,.001,-.051)
        move(.40,7.686,.185,.175,-.012,.005,.041)
        move(.20,7.53,.184,.107,.01,.021,-.021)
        move(.05,7.243,.212,.158,-.007,.026,.043)
        move(.13,7.85,.106,.099,.019,.008,-.023)
        move(.305,8.208,.171,.081,.014,0,.016)
        Y-=.061*(a-.29)*at(.319,8.208,.278,.118)
    elif name=='dostoevsky':
        move(.36,7.72,.169,.163,-.012,-.008,-.041)
        move(.265,8.321,.19,.094,-.02,.016,.039)
        move(.066,8.426,.047,.139,-.015,0,-.031)
        move(.148,7.84,.104,.087,.035,-.032,.027)
        move(.446,8.21,.108,.059,0,-.019,0)
        if role=='Hair':
            t=np.clip((7.55-y)/1.42,0,1)
            X*=1+.42*t
            Y+=.072*t*np.sin(11*x+5*z)
            Z+=.105*t
    elif name=='kojima':
        move(.183,7.846,.123,.098,.018,-.011,.038)
        move(.392,7.95,.25,.19,.011,.01,-.017)
        move(.397,7.577,.144,.15,.007,.024,.031)
        move(.161,7.205,.164,.142,.024,.003,.062)
        move(.32,8.218,.23,.092,-.012,.007,.022)
        if role=='Frames':
            X*=1.09
            Y+=.036*x+.22*(y-8.2)
    elif name=='pasternak':
        move(.42,7.987,.231,.21,.011,.012,.039)
        move(.45,7.718,.186,.164,-.015,.004,.032)
        move(.25,8.327,.26,.083,-.004,.012,.074)
        move(.08,7.851,.157,.155,.011,-.021,.015)
        move(.213,7.54,.18,.09,-.013,-.019,.028)
        move(.12,7.206,.16,.163,.01,.018,.052)
        Y+=.115*(a-.221)*at(.294,8.37,.271,.126)
    elif name=='socrates':
        move(.18,7.904,.158,.142,-.025,.024,.006)
        # Carry the glabella into the bridge instead of recessing the
        # nasion behind the medial corners of both eyes.
        move(0,8.218,.166,.164,0,0,.111)
        move(.117,8.153,.112,.124,0,0,.033)
        move(.253,8.342,.22,.103,-.009,.009,.009)
        move(.352,8.207,.192,.118,.007,.01,.041)
        move(.31,7.928,.163,.172,.021,.006,.054)
        if role=='Hair':
            t=np.clip((7.56-y)/1.15,0,1)
            X+=t*(.019*np.sin(9*y+z*6)+x*.27)
            Z+=.025*t*np.cos(12*x+6*y)
            Y-=.184*t
    if name!='socrates':
        # Soften the occipital transition, taper the nape, round the cranium.
        rear=np.clip((.56-z)/.72,0,1)
        Z-=rear*np.exp(-((y-8.55)/.56)**2)*.061
        Z+=rear*np.exp(-((y-7.2)/.46)**2)*.089
        X*=1-.052*np.exp(-((y-7.16)/.42)**2)*(1-face)
        X*=1+.032*np.exp(-((y-8.73)/.41)**2)*(1-face)
        Y-=.06*np.exp(-((y-9.42)/.37)**2)
    return np.column_stack((X,Y,Z))
