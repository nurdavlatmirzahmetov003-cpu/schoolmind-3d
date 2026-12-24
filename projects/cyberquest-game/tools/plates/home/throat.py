# Builds the portal FX atlas: clean throat colour (characters filled from the same radius) + animate weight.
import cv2, numpy as np, json
im=cv2.imread('tools/plates/out/home.png'); H,W=im.shape[:2]
m=cv2.imread('tools/plates/home/out/matte.png',0)
TC=(1777,742); R=372          # throat circle (full-res px)
SC=(1781,648)                 # bright spiral centre
FLOOR=1052                    # throat is cut by the platform below this y
bx0,by0,bx1,by1=TC[0]-R-8,TC[1]-R-8,TC[0]+R+8,FLOOR+8
yy,xx=np.mgrid[0:H,0:W]
d=np.hypot(xx-TC[0],yy-TC[1])/R
inside=(d<1.0)&(yy<FLOOR)
char=m>0
# the orrery's gold arc crosses the upper-left throat: keep it static like a character
bb,gg,rr0=[im[...,i].astype(int) for i in range(3)]
arc=(d>0.62)&(yy<480)&(xx<1590)&((rr0-bb)>55)&(gg>110)
arc=cv2.dilate(arc.astype(np.uint8)*255,np.ones((7,7),np.uint8))>0
m=np.where(arc,255,m).astype(np.uint8); char=m>0
# soft animate weight: fades at the rim and the floor, zero on characters (dilated a little)
charD=cv2.dilate(m,np.ones((5,5),np.uint8))>0
wr=np.clip((0.975-d)/0.09,0,1)*np.clip((FLOOR-yy)/40.0,0,1)
b,g,rr=[im[...,i].astype(np.float32) for i in range(3)]
bronze=np.clip(((rr-b)-40)/50,0,1)*np.clip((d-0.82)/0.08,0,1)*(b<170)   # the metal ring, not the swirl
wr*=1-bronze
w=(wr*(~charD)).astype(np.float32)
w=cv2.GaussianBlur(w,(0,0),1.6)*(~char)
# clean throat: fill character pixels from the same radius at other angles around the spiral centre
clean=im.copy().astype(np.float32)
charW=cv2.dilate(m,np.ones((13,13),np.uint8))>0
hole=inside&charW
ys,xs=np.nonzero(hole)
r=np.hypot(xs-SC[0],ys-SC[1]); th=np.arctan2(ys-SC[1],xs-SC[0])
done=np.zeros(len(xs),bool)
for k in [1,-1,2,-2,3,-3,4,-4,5,-5,6,-6,8,-8,10,-10,12]:
  a=th+k*np.pi/14
  sx=np.clip((SC[0]+r*np.cos(a)).round().astype(int),0,W-1); sy=np.clip((SC[1]+r*np.sin(a)).round().astype(int),0,H-1)
  ok=(~done)&inside[sy,sx]&(~charW[sy,sx])
  clean[ys[ok],xs[ok]]=im[sy[ok],sx[ok]]; done|=ok
print('filled',done.mean())
clean[ys[~done],xs[~done]]=cv2.blur(im,(31,31))[ys[~done],xs[~done]]
clean=clean.astype(np.uint8)
soft=cv2.GaussianBlur(clean,(0,0),1.2); clean[hole]=soft[hole]
# outside the throat (ring, platform) extrapolate the swirl so a rotated lookup never drags bronze inward
outside=((~inside)|charW&(~hole)).astype(np.uint8)*255
sub=clean[by0-40:by1+40,bx0-40:bx1+40].copy(); om=outside[by0-40:by1+40,bx0-40:bx1+40]
small=cv2.resize(sub,None,fx=.25,fy=.25,interpolation=cv2.INTER_AREA); sm=cv2.resize(om,None,fx=.25,fy=.25,interpolation=cv2.INTER_NEAREST)
fill=cv2.inpaint(small,sm,9,cv2.INPAINT_TELEA); fill=cv2.resize(fill,(sub.shape[1],sub.shape[0]),interpolation=cv2.INTER_CUBIC)
sub[om>0]=fill[om>0]; clean[by0-40:by1+40,bx0-40:bx1+40]=sub
crop=lambda a:a[by0:by1,bx0:bx1]
rgba=np.dstack([crop(clean),(crop(w)*255).astype(np.uint8)])
cv2.imwrite('tools/plates/home/out/fx.png',rgba)
vis=crop(im).copy(); g=crop(w); vis=(vis*0.35+crop(clean)*0.65*g[...,None]).astype(np.uint8)
cv2.circle(vis,(TC[0]-bx0,TC[1]-by0),R,(0,255,255),2); cv2.circle(vis,(SC[0]-bx0,SC[1]-by0),6,(0,255,0),-1)
cv2.imwrite('tools/plates/home/out/fx_vis.jpg',cv2.resize(vis,None,fx=.8,fy=.8),[cv2.IMWRITE_JPEG_QUALITY,85])
cv2.imwrite('tools/plates/home/out/clean_vis.jpg',cv2.resize(crop(clean),None,fx=.8,fy=.8),[cv2.IMWRITE_JPEG_QUALITY,85])
json.dump({'W':W,'H':H,'box':[bx0,by0,bx1,by1],'throat':[TC[0],TC[1],R],'spiral':list(SC),'floor':FLOOR},open('tools/plates/home/out/fx.json','w'))
