# Character matte + clean throat for the Home portal (plate tools/plates/out/home.png).
import cv2, numpy as np, sys, os
SRC='tools/plates/out/home.png'; OUT='tools/plates/home/out'; os.makedirs(OUT,exist_ok=True)
im=cv2.imread(SRC); H,W=im.shape[:2]
X0,Y0,S=1250,250,1.25                       # crop origin and crop->full scale used while measuring
P=lambda x,y:(int(X0+x*S),int(Y0+y*S))
boxes=[(0,372,198,835),(192,392,392,835),(382,370,645,835),(598,400,800,840)]
strokes=[[(130,418),(122,500),(112,600),(112,760)],[(300,435),(300,520),(300,620),(300,770)],
         [(500,415),(515,500),(520,620),(520,760)],[(688,448),(700,560),(700,650),(700,770)]]
mask=np.full((H,W),cv2.GC_BGD,np.uint8)
x0,y0=P(-20,300); x1,y1=P(850,900); mask[y0:y1,x0:x1]=cv2.GC_PR_BGD
for b in boxes:
  a=P(b[0],b[1]); c=P(b[2],b[3]); mask[a[1]:c[1],a[0]:c[0]]=cv2.GC_PR_FGD
# saturated violet / orange swirl inside the boxes -> probably background
hsv=cv2.cvtColor(im,cv2.COLOR_BGR2HSV); h,s,v=[hsv[...,i].astype(int) for i in range(3)]
swirl=((h>=125)&(h<=165)&(s>120)&(v>90))
mask[(mask==cv2.GC_PR_FGD)&swirl]=cv2.GC_PR_BGD
for st in strokes:
  for p,q in zip(st,st[1:]): cv2.line(mask,P(*p),P(*q),int(cv2.GC_FGD),26)
bgd=np.zeros((1,65),np.float64); fgd=np.zeros((1,65),np.float64)
rect_roi=(x0,y0,x1-x0,y1-y0)
cv2.grabCut(im,mask,None,bgd,fgd,6,cv2.GC_INIT_WITH_MASK)
m=np.where((mask==cv2.GC_FGD)|(mask==cv2.GC_PR_FGD),255,0).astype(np.uint8)
# keep the 4 biggest components, close holes, feather
n,lab,st,_=cv2.connectedComponentsWithStats(m)
keep=np.argsort(-st[1:,cv2.CC_STAT_AREA])[:4]+1
m=np.isin(lab,keep).astype(np.uint8)*255
m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((9,9),np.uint8))
cv2.imwrite(OUT+'/matte.png',m)
vis=im.copy(); vis[m==0]=(vis[m==0]*0.25).astype(np.uint8)
cv2.imwrite(OUT+'/matte_vis.jpg',cv2.resize(vis[y0:y1,x0:x1],None,fx=.75,fy=.75),[cv2.IMWRITE_JPEG_QUALITY,85])
print('fg px',int((m>0).sum()))
