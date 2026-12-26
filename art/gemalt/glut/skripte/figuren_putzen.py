import numpy as np
from PIL import Image,ImageDraw,ImageFilter
def lade(n): return np.asarray(Image.open(f'cut/{n}.png').convert('RGBA')).astype(np.float32)
def sp(a,n): Image.fromarray(a.round().clip(0,255).astype(np.uint8)).save(n)
def poly(w,h,p,b=1.5):
    m=Image.new('L',(w,h),0);ImageDraw.Draw(m).polygon(p,fill=255);return np.asarray(m.filter(ImageFilter.GaussianBlur(b))).astype(np.float32)/255
# Reste der Flamme ueber dem Hammer entfernen, das Feuer setzt das Spiel selbst
f=lade('figur');h,w=f.shape[:2]
f[...,3]*=1-poly(w,h,[(0,0),(330,0),(330,268),(285,271),(215,293),(205,289),(150,303),(147,318),(62,342),(0,342)])
sp(f,'cut/figur-sauber.png')
j=lade('figur-jubel')
j[...,3]*=1-poly(w,h,[(0,380),(118,418),(172,490),(130,600),(0,600)],1)
j[...,3]*=1-poly(w,h,[(190,0),(275,0),(275,100),(190,100)],1)
sp(j,'cut/figur-jubel-sauber.png')
