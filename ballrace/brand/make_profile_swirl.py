import math, sys, numpy as np
from PIL import Image, ImageDraw
S=3; W=1080*S; C=W//2
PAL=[(0,110,255),(255,225,0),(165,40,255),(0,225,70),(255,25,55),(0,225,255),(255,120,0),(255,30,190),(160,255,0)]
img=Image.new("RGB",(W,W),(8,6,16)); d=ImageDraw.Draw(img)
def circ(x,y,r,fill=None,outline=None,width=0):
    d.ellipse([C+(x-r)*S,C+(y-r)*S,C+(x+r)*S,C+(y+r)*S],fill=fill,outline=outline,width=int(width*S))
R=478; BR=40; gap=5
circ(0,0,R,fill=(14,11,26))
step=2*BR+gap
balls=[(0.0,0.0)]
K=int((R-BR-14)//step)
rmax=R-BR-14
for k in range(1,K+2):
    rk=min(k*step, rmax) if k<=K else rmax
    if k==K+1 and rmax-K*step<step*0.6: break
    n=int(2*math.pi*rk//step)
    ph=0.5*k
    for i in range(n):
        a=2*math.pi*i/n+ph; balls.append((rk*math.cos(a),rk*math.sin(a)))
rng=np.random.default_rng(3)
for x,y in balls:
    a=math.atan2(y,x); r=math.hypot(x,y)
    sw=a/(2*math.pi)*2+r/R*1.3                     # swirl colour fields
    ci=int(math.floor(sw*2.6+0.25*math.sin(r/45)))%len(PAL)
    col=PAL[ci]
    circ(x,y,BR,fill=tuple(int(c*0.62) for c in col)); circ(x,y,BR-4,fill=col)
circ(0,0,R,outline=(245,245,250),width=9)
out=img.resize((1080,1080),Image.LANCZOS)
out.save(sys.argv[1]); out.resize((200,200),Image.LANCZOS).save(sys.argv[1].replace(".png","_200.png"))
print(len(balls))
