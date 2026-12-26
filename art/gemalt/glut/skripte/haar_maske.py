import numpy as np
from PIL import Image,ImageDraw,ImageFilter
def maske(n,poly,kopf,r0,r1,gesicht):
    a=np.asarray(Image.open(f'cut/{n}.png')).astype(np.float32);h,w=a.shape[:2]
    m=Image.new('L',(w,h),0);d=ImageDraw.Draw(m);d.polygon(poly,fill=255);d.ellipse(gesicht,fill=0)
    p=np.asarray(m)/255.;mx=a[...,:3].max(2);mn=a[...,:3].min(2);s=(mx-mn)/np.maximum(mx,1)
    k=((s>.6)&(a[...,0]>50)&(a[...,3]>20)).astype(np.float32)*p
    k=np.asarray(Image.fromarray((k*255).astype(np.uint8)).filter(ImageFilter.MedianFilter(7)).filter(ImageFilter.GaussianBlur(5))).astype(np.float32)/255
    y,x=np.mgrid[:h,:w];t=((np.hypot(x-kopf[0],y-kopf[1])-r0)/(r1-r0)).clip(0,1);g=k*t*t*(3-2*t)
    Image.fromarray((g*255).astype(np.uint8)).save(f'cut/{n}-haar.png');return g
maske('figur-sauber',[(345,150),(1010,150),(1010,820),(835,810),(815,640),(720,590),(660,540),(640,330),(470,330),(455,560),(420,600),(345,600)],(550,340),110,420,(455,310,645,560))
maske('figur-jubel-sauber',[(190,765),(375,745),(385,600),(400,520),(520,470),(820,470),(820,820),(690,790),(620,740),(625,560),(500,560),(500,735),(430,740),(395,1050),(190,1000)],(560,600),90,380,(480,535,640,745))
o=Image.new('RGB',(1400,700),(25,40,110))
for i,n in enumerate(('figur-sauber','figur-jubel-sauber')):
    f=Image.open(f'cut/{n}.png').resize((466,700));o.paste(f,(i*700,0),f);g=Image.open(f'cut/{n}-haar.png').resize((466,700));o.paste(Image.new('RGB',(466,700),(0,255,120)),(i*700,0),g)
o.save('cut/p3.png')
