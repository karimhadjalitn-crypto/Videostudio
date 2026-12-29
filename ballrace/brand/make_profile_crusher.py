import math, sys, numpy as np
from PIL import Image, ImageDraw
S=3; W=1080*S; C=W//2
PAL=[(0,110,255),(255,225,0),(165,40,255),(0,225,70),(255,25,55),(0,225,255),(255,120,0),(255,30,190),(160,255,0)]
img=Image.new("RGB",(W,W),(8,6,16)); d=ImageDraw.Draw(img)
def circ(x,y,r,fill=None,outline=None,width=0):
    d.ellipse([C+(x-r)*S,C+(y-r)*S,C+(x+r)*S,C+(y+r)*S],fill=fill,outline=outline,width=int(width*S))
R=478
circ(0,0,R,fill=(14,11,26))
f1=math.radians(-80); f2=math.radians(20); A=190; TH=38
arms=[((A*math.cos(f1),A*math.sin(f1)),f1+math.pi),((A*math.cos(f2),A*math.sin(f2)),f2)]
def arc_pts(c,b0,rr,n=120):
    return [(c[0]+rr*math.cos(b0+math.pi*i/n),c[1]+rr*math.sin(b0+math.pi*i/n)) for i in range(n+1)]
def sector(c,b0,rin,rout,col):
    o=arc_pts(c,b0,rout); i=arc_pts(c,b0,rin)[::-1]
    d.polygon([(C+x*S,C+y*S) for x,y in o+i],fill=col)
    for p in (arc_pts(c,b0,A)[0],arc_pts(c,b0,A)[-1]):
        circ(p[0],p[1],TH/2,fill=col)
def dist_arm(x,y,c,b0):
    dx,dy=x-c[0],y-c[1]; rel=(math.atan2(dy,dx)-b0)%(2*math.pi)
    if rel<=math.pi: return abs(math.hypot(dx,dy)-A)
    e=[(c[0]+A*math.cos(b0+k),c[1]+A*math.sin(b0+k)) for k in (0,math.pi)]
    return min(math.hypot(x-p[0],y-p[1]) for p in e)
# ball placement: dense swirl via rejection sampling
rng=np.random.default_rng(11)
BR=46; placed=[]
def ok(x,y,r=BR,force=False):
    if math.hypot(x,y)>R-r-14: return False
    if math.hypot(x,y)<60+r and not force: return False
    for c,b0 in arms:
        if dist_arm(x,y,c,b0)<r+TH/2+10: return False
    return all(math.hypot(x-px,y-py)>=r+pr+4 for px,py,pr,_ in placed)
ax=(arms[0][0][0]+arms[1][0][0])/2; ay=(arms[0][0][1]+arms[1][0][1])/2; L=math.hypot(ax,ay); ux,uy=-ax/L,-ay/L
fresh=[]
for dd,off in ((120,0),(213,14),(306,-10)):
    x,y=ux*dd-uy*off,uy*dd+ux*off; fresh.append((x,y,BR,1)); placed.append((x,y,BR,1))
tries=0
while tries<150000:
    tries+=1
    a=rng.uniform(0,2*math.pi); rr=math.sqrt(rng.uniform(0.0,1))*(R-BR-14)
    x,y=rr*math.cos(a),rr*math.sin(a)
    if x>-40 and abs(y)<130 and x<330: pass
    if ok(x,y):
        ang=math.atan2(y,x); sw=(ang/(2*math.pi)*3.0+math.hypot(x,y)/330*1.7)
        ci=int(math.floor(sw*3.2))%len(PAL)
        placed.append((x,y,BR,ci))
sector(*arms[0],A-TH/2-7,A+TH/2+7,(26,22,40)); sector(*arms[1],A-TH/2-7,A+TH/2+7,(26,22,40))
sector(*arms[0],A-TH/2,A+TH/2,(186,186,196)); sector(*arms[1],A-TH/2,A+TH/2,(186,186,196))
sector(*arms[0],A-TH/2+8,A+TH/2-8,(212,212,222)); sector(*arms[1],A-TH/2+8,A+TH/2-8,(212,212,222))
# balls after arms (they never overlap arms anyway)
for x,y,r,ci in placed+fresh:
    col=PAL[ci]; circ(x,y,r,fill=tuple(int(c*0.62) for c in col)); circ(x,y,r-5,fill=col)
# gear
pts=[]
for i in range(48):
    a=2*math.pi*i/48; r=70*(1.0 if (i%4) in (1,2) else 0.8); pts.append((r*math.cos(a),r*math.sin(a)))
d.polygon([(C+x*S,C+y*S) for x,y in pts],fill=(250,250,252),outline=(26,22,40))
circ(0,0,27,fill=(26,22,40)); circ(0,0,14,fill=(250,250,252))
circ(0,0,R,outline=(245,245,250),width=9)
out=img.resize((1080,1080),Image.LANCZOS)
out.save(sys.argv[1]); out.resize((200,200),Image.LANCZOS).save(sys.argv[1].replace(".png","_200.png"))
print(len(placed),len(fresh))
