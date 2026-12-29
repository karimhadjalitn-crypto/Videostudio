import numpy as np, math
from PIL import Image, ImageDraw, ImageFilter
N=1080; BG=(8,6,16)
yy,xx=np.mgrid[0:N,0:N].astype(np.float32); cx=cy=N/2; X=xx-cx; Y=yy-cy; Rr=np.hypot(X,Y); Ang=np.arctan2(Y,X)
PAL=np.array([(255,25,55),(255,120,0),(255,225,0),(160,255,0),(0,225,70),(0,225,255),(0,110,255),(165,40,255),(255,30,190)],np.float32)
def pal(t):                       # t in [0,1) cyclic
    t=(t%1.0)*len(PAL); i=np.floor(t).astype(int)%len(PAL); f=(t-np.floor(t))[...,None]
    return PAL[i]*(1-f)+PAL[(i+1)%len(PAL)]*f
def aa(mask_r,R,soft=1.5): return np.clip((R-mask_r)/soft+0.5,0,1)[...,None]
def comp(layer,alpha,base=None):
    base=np.zeros((N,N,3),np.float32)+np.array(BG,np.float32) if base is None else base
    return base*(1-alpha)+layer*alpha
def save(a,name): Image.fromarray(np.clip(a,0,255).astype("uint8")).save(name)
# A: soft multicolour orb
col=pal((Ang/(2*math.pi))+Rr/900); shade=1-0.35*np.clip(Rr/470,0,1)**2
save(comp(col*shade[...,None],aa(Rr,470)),"oA.png")
# B: bold rainbow ring on dark
ring=aa(np.abs(Rr-360),95)
save(comp(pal(Ang/(2*math.pi)+0.1),ring),"oB.png")
# C: split circle - two sides (pink | lime) cut at an angle, flat
side=(X*math.cos(0.5)+Y*math.sin(0.5))>0
c=np.where(side[...,None],np.array((255,30,190),np.float32),np.array((160,255,0),np.float32))
save(comp(c,aa(Rr,470)),"oC.png")
# D: full-bleed gradient, no shape (colour only)
d=pal(Ang/(2*math.pi)+Rr/1100+0.55)
d=d*(1-0.55*np.clip(Rr/760,0,1)**2)[...,None]
save(d,"oD.png")
ims=[Image.open(f"o{k}.png").resize((520,520)) for k in "ABCD"]
s=Image.new("RGB",(1060,1060),(30,30,30))
for i,im in enumerate(ims): s.paste(im,((i%2)*540,(i//2)*540))
s.save("opts_sheet.png")
