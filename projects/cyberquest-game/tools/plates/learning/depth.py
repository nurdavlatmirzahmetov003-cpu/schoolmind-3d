# Hand-built depth for the learning courtyard plate (0 = far city, 1 = nearest foreground).
# Shapes are measured on the 1376x768 preview; output is a smooth 688x384 greyscale map.
import cv2, numpy as np
W,H=1376,768
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
d=np.zeros((H,W),np.float32)                    # sky + city
def rect(x0,y0,x1,y1,v):
  d[int(y0):int(y1),int(x0):int(x1)]=v if np.isscalar(v) else v[int(y0):int(y1),int(x0):int(x1)]
def ell(cx,cy,rx,ry,v):
  m=((xx-cx)/rx)**2+((yy-cy)/ry)**2<=1; d[m]=v if np.isscalar(v) else v[m]
rect(470,180,960,360,.28)                       # back terrace: scroll, banners, balustrade
stairs=np.clip(.30+(yy-350)/195*.22,.30,.52); rect(555,350,870,545,stairs)
rect(455,350,560,560,.48); rect(860,350,955,560,.48)   # flower pots by the stairs
rect(420,60,505,600,.46); rect(870,60,955,600,.46)      # arch columns
arch=np.zeros_like(d); cv2.ellipse(arch,(690,150),(290,170),0,180,360,1,60); d=np.where(arch>0,.46,d)
ell(690,95,70,95,.5)                            # hanging lantern
floor=np.clip(.52+(yy-540)/228*.48,.52,1.); rect(0,540,W,H,floor)
ell(700,560,175,95,.6); rect(612,440,790,600,.6)        # fountain
lw=.5+.24*np.clip(1-xx/430,0,1); rect(0,215,430,700,lw)  # library wall (oblique)
rect(115,455,370,680,.8)                        # folio on its stand
rect(0,500,150,725,.95)                         # left plant pot
rw=.5+.24*np.clip((xx-950)/426,0,1); rect(950,220,W,650,rw)   # cinema wall (oblique)
rect(915,495,1300,675,.8)                       # cinema stairs + railing
rect(1280,560,W,705,.95)                        # right flower pot
rect(0,0,110,140,.9); rect(0,140,470,260,np.maximum(lw,.62))  # top-left blossom + vines
rect(1235,195,W,330,.72)                        # top-right blossom
rect(370,0,600,110,.58); rect(780,0,1000,60,.58)        # flowers on the arch
d=cv2.GaussianBlur(d,(0,0),9)
out=cv2.resize(d,(688,384),interpolation=cv2.INTER_AREA)
cv2.imwrite('website/CyberQuest-v51/dist/client/academy/assets/v52/learning-depth.png',(out*255).astype(np.uint8))
plate=cv2.imread('tools/plates/out/learning.png'); plate=cv2.resize(plate,(W,H))
vis=cv2.applyColorMap((d*255).astype(np.uint8),cv2.COLORMAP_TURBO)
cv2.imwrite('tools/plates/learning/depth_vis.jpg',cv2.addWeighted(plate,.45,vis,.55,0))
print('ok')
