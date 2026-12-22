"""Generate periodic scalar fields for the DF-01 sky shader.
Optional offline build step, requires numpy and opencv-python.
All coordinates and radiance distributions are synthetic.
"""
from pathlib import Path
import cv2
import numpy as np

OUT = Path(__file__).resolve().parents[1] / "src" / "cosmos"
OUT.mkdir(exist_ok=True,parents=True)
rng = np.random.default_rng(15711)

def store(name, pixels, quality=94):
    a = np.uint8(np.clip(pixels * 255, 0., 255.))
    if a.ndim == 3:
        a = a[..., ::-1]
    if not cv2.imwrite(str(OUT / (name + '.webp')), a, [cv2.IMWRITE_WEBP_QUALITY,quality]):
        raise ValueError(name)

def grid(w, h):
    global X, Y
    Y, X = np.indices((h,w), np.float32)
    X /= w
    Y /= h

def noise(w,h,x,y):
    n = rng.standard_normal((round(h),round(w)),np.float32)
    return cv2.remap(n,x*round(w),y*round(h),cv2.INTER_CUBIC,borderMode=cv2.BORDER_WRAP)

def fb(w,h,n=6,p=.65,x=None,y=None):
    x = X if x is None else x
    y = Y if y is None else y
    total = 0.
    for i in range(n):
        total += noise(w*2**i,h*2**i,x,y)*p**i
    return total / np.std(total)

def gas():
    grid(2048,1024)
    m = Y[::-1]
    # Turbulent shear with radial filaments and dense optical depth striations.
    warp = fb(9,14,7)
    radial = m + .005*warp + .001*fb(35,64,6) + .0007*fb(64,150)
    angle = X + .003*fb(12,25,6) + .13*m
    rock = fb(14,8,8,.64)
    filaments = fb(12,82,5,.77,x=angle,y=radial)
    lanes = fb(5,20,6,.67,x=angle,y=radial)
    ripples = fb(20,350,3,.72,x=angle,y=radial)
    emission = .5 + .122*filaments+.080*lanes+.093*ripples+.04*warp
    # One scalar texture per file to avoid chroma downsampling.
    store('plasma',emission,98)
    store('turbulence',.5+.184*rock,95)
    # Swirl belts and bleached ovals for the gas giant.
    laminar = fb(3,128,4,.54)
    u = X + .025*laminar
    v = Y + .007*fb(12,25,7,.55)
    for x,y,r in [(0.54,.45,.031),(.44,.65,.011),(.492,.21,.025),(.38,.4,.009),(.57,.7,.009)]:
        dx,dy = X-x,Y-y
        t = 4.3*np.exp(-(dx*dx*.52+dy*dy)/(r*r))
        u += dx*(np.cos(t)-1)-dy*np.sin(t)
        v += .55*dx*np.sin(t)+dy*(np.cos(t)-1)
    cloud = .35*fb(5,120,4,.58,u,v) + .7*fb(4,36,5,.5,u,v) + .24*laminar
    store('belts',.51 + .165*cloud)

def galaxy():
    grid(4096,2048)
    w,h = 4096,2048
    lon = (X-.5)*np.float32(2*np.pi)
    lat = (.5-Y)*np.float32(np.pi)
    diffuse = fb(14,9,8,.74)
    # Sky coordinates bent by dusty clouds at successively smaller scales.
    a = X+.016*fb(15,10,7,.54)
    b = Y+.018*fb(15,10,7,.54)
    n = fb(29,22,8,.67,a,b)
    u = a+.003*fb(42,16,6,.68,a,b)
    v = b+.006*fb(35,22,6,.63,a,b)
    detail = fb(63,95,6,.8,u,v)
    turbulence = fb(50,34,7,.68,X+.004*detail,Y+.004*n)
    d = lat - .32*np.cos(lon*.0+lon) + .26*np.sin(lon) + .029*n
    plane = np.exp(-d*d*4.)
    band = np.exp(-d*d*36.)
    lane = np.exp(-np.abs(d)*13.)
    fine = fb(6,4,9,.69)
    stars = np.clip(1.+.16*diffuse+.26*n+.25*fine+.15*detail,0,3)
    extinction = np.exp(-((.23*plane+1.6*lane)*np.clip(1.+.6*turbulence+.49*n+.13*detail,0,3)))
    blue = (.13*plane + band*.27 + .41*lane) * extinction * (.35+.65*stars)
    gold = blue*(.68+.37*diffuse-.30*turbulence)
    dust = np.clip(.63+.14*detail+.34*n-.24*diffuse,0,3)**1.4
    ir = np.exp(-np.abs(d+.13)*3)*dust*(.07+.035*fine)*extinction
    glow = np.clip((diffuse+.69*turbulence+.36*detail-1.3)*.09,0,1)**1.4
    cold = glow*(.8+.55*fine)
    sky = np.stack([.017+.37*blue+.55*gold+.93*ir+.35*cold,
                    .025+.59*blue+.31*gold+.62*ir+.64*cold,
                    .046+.92*blue+.09*gold+.44*ir+.95*cold],axis=-1)
    sky *= np.clip(np.cos(lat)*2,0,1)[:,:,None]
    # Variable density of distant stars, clusters and nearby stellar glare.
    for count,amp,maxSize in [(330000,.22,.0),(70000,.48,.0),(9300,.83,1.2),(1050,1.36,2.4),(102,2.18,6.)]:
        x = rng.integers(0,w,count)
        y = rng.integers(0,h,count)
        prob = (0.19+.78*(.27*plane[y,x]+.4*band[y,x]+.4*lane[y,x])*stars[y,x]**1.8*extinction[y,x])*np.cos(lat[y,x])
        mask = rng.uniform(size=count)<prob
        x,y = x[mask],y[mask]
        c = rng.uniform(0,1,len(x))[:,None]
        rgb = (c*np.array([1.15,1.,.83])+(1-c)*np.array([.65,.83,1.22]))*rng.uniform(.38,1,len(x))[:,None]*amp
        sky[y,x,:]+=rgb
        if maxSize:
            for i,(xx,yy) in enumerate(zip(x,y)):
                s = maxSize*rng.uniform(.55,1.)
                r = int(s*8)
                if min(xx,w-xx,yy,h-yy)<=r: continue
                dy,dx = np.mgrid[-r:r+1,-r:r+1]
                dist = np.sqrt(dx*dx+dy*dy)
                halo = .45*np.exp(-(dist/(s*.35))**2)+.2*np.exp(-dist/s)
                if s>2.5:
                    halo += .1*np.exp(-np.minimum(np.abs(dx),np.abs(dy))*.96-dist/(s*2.5))
                sky[yy-r:yy+r+1,xx-r:xx+r+1] += halo[:,:,None]*rgb[i,:]
    store('galaxy',sky,95)

if __name__ == '__main__':
    gas()
    galaxy()
