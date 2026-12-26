"""Asche: Schatten rechts und links weg, breiten hellen Rand auf eine schmale Kante stutzen."""
from PIL import Image
import numpy as np
from scipy import ndimage as nd
a=np.asarray(Image.open('cut/st.png')).astype(np.float32).copy();r=np.asarray(Image.open('roh/glut-sym-st-neu-3106.webp').convert('RGB')).astype(np.float32)
al=((a[...,3]-10)/235).clip(0,1);R,G,B=r[...,0],r[...,1],r[...,2]
yy,xx=np.mgrid[:1024,:1024]
orange=(R>165)&(R-B>60);kern=(al>.4)&~orange
schatten=(xx>np.interp(yy,[560,585,620,660,705,745,790],[835,862,872,890,898,880,850]))|(xx<100)&(yy<660)&(R>105)
kern&=~schatten;kern=nd.binary_opening(kern,iterations=3);l,k=nd.label(kern);s=nd.sum(kern,l,range(1,k+1));kern=nd.binary_fill_holes(nd.binary_closing(l==1+int(np.argmax(s)),iterations=8))
d=nd.distance_transform_edt(~kern);neu=nd.gaussian_filter((d<4).astype(np.float32),1.2)
i=nd.distance_transform_edt(kern);w=np.exp(-(i/3.)**2)[...,None]*.75;f=r*(1-w)+np.array([225,120,55])*w
o=Image.fromarray(np.dstack([f,neu*255]).clip(0,255).astype(np.uint8),'RGBA');o=o.crop(o.getchannel('A').point(lambda v:255*(v>40)).getbbox());k=480/o.width;o=o.resize((480,round(o.height*k)),3)
q=Image.new('RGBA',(512,512));q.paste(o,(16,(512-o.height)//2));q.save('fertig/st.png')
p=Image.new('RGB',(1000,420),(14,9,8));s=q.resize((400,400),3);p.paste(s,(0,0),s);p.paste((25,40,110),(410,0,820,420));p.paste(s,(415,0),s);s=q.resize((70,70),3);p.paste(s,(880,60),s);s=Image.open('fertig/a.png').resize((70,70),3);p.paste(s,(880,160),s);p.save('cut/p6.png')
