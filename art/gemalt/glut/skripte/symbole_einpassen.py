"""Schneidet Symbole auf das Motiv zu, setzt sie gleich gross in 512x512 und baut eine Pruefansicht."""
from PIL import Image
import numpy as np
N=['a','b','c','d','e','wi','sc']
def passe(n,w=512,h=512,f=.95):
    a=np.asarray(Image.open(f'cut/{n}.png').convert('RGBA')).astype(np.float32)
    al=((a[...,3]-10)/235).clip(0,1);a[...,3]=al*255;im=Image.fromarray(a.astype(np.uint8))
    im=im.crop(im.getchannel('A').point(lambda v:255*(v>40)).getbbox());k=min(w*f/im.width,h*f/im.height)
    im=im.resize((round(im.width*k),round(im.height*k)),3);o=Image.new('RGBA',(w,h));o.paste(im,((w-im.width)//2,(h-im.height)//2));return o
for n in N: passe(n).save(f'fertig/{n}.png')
passe('logo',1024,640).save('fertig/logo.png')
Image.open('roh/glut-kachel-4400.webp').convert('RGB').save('fertig/kachel.webp',quality=88)
o=Image.new('RGB',(1680,760),(14,9,8));o.paste((25,40,110),(0,245,1680,490))
for i,n in enumerate(N):
    s=Image.open(f'fertig/{n}.png');g=s.resize((236,236),3)
    for y in(2,248):o.paste(g,(i*240+2,y),g)
    q=s.resize((70,70),3);o.paste(q,(i*80+10,540),q)
l=Image.open('fertig/logo.png').resize((416,260));o.paste(l,(700,495),l);o.paste(Image.open('fertig/kachel.webp').resize((260,260)),(1150,495));o.save('cut/p4.png')
from scipy import ndimage as nd
from PIL import ImageFilter
def arr(n): return np.asarray(Image.open(f'fertig/{n}.png')).astype(np.float32).copy()
def sp(a,n): Image.fromarray(a.clip(0,255).round().astype(np.uint8),'RGBA').save(f'fertig/{n}.png')
# Kohle: warmes Kantenlicht nach innen und ein schmaler Schein nach aussen, damit sie auf dunklen Walzen steht
a=arr('a');m=a[...,3]/255;d=nd.distance_transform_edt(m>.5);yy,xx=np.mgrid[:512,:512]
li=.65+.35*np.clip((256-xx+256-yy)/360,-1,1);r=(np.exp(-(d/6)**2)*li*(m>.3))[...,None]
a[...,:3]=255-(255-a[...,:3])*(1-r*np.array([1,.62,.25]));a[...,:3]=np.minimum(a[...,:3]*1.12,255)
g=nd.gaussian_filter(m,7)*.75;A=m+g*(1-m);a[...,:3]=(a[...,:3]*m[...,None]+np.array([255,120,30])*(g*(1-m))[...,None])/np.maximum(A,1e-3)[...,None];a[...,3]=A*255;sp(a,'a')
# Glocke: grauer Grund in der Oese
c=arr('c');q=c[...,:3];gr=(q.max(2)-q.min(2)<16)&(q.mean(2)>80)&(yy<110)&(abs(xx-230)<70);l,k=nd.label(gr)
if k:
    s=nd.sum(gr,l,range(1,k+1));h=l==1+int(np.argmax(s));print('Oese',s.max(),nd.center_of_mass(h));h=nd.binary_dilation(h,iterations=2);c[...,3]*=1-nd.gaussian_filter(h.astype(np.float32),.8);sp(c,'c')
# Logo: abgetrennte Flamme weg
l0=arr('logo');lab,k=nd.label(l0[...,3]>30);s=nd.sum(l0[...,3]>30,lab,range(1,k+1));keep=nd.binary_dilation(lab==1+int(np.argmax(s)),iterations=3);l0[...,3]*=keep;sp(l0,'logo')
# Kachel mit derselben Schmiedin wie im Spiel
b=Image.open('roh/hintergrund-frei-4100.webp').convert('RGB').resize((1150,1150),3).crop((63,60,1087,1084)).filter(ImageFilter.GaussianBlur(4))
F=Image.open('cut/figur-sauber.png').convert('RGBA').resize((1060,1590),3);al=F.getchannel('A').filter(ImageFilter.GaussianBlur(40)).point(lambda v:v*.55)
b=b.convert('RGBA');b.paste(Image.new('RGBA',F.size,(255,120,30,255)),(-20,-110),al);b.paste(F,(-20,-110),F)
v=np.asarray(b.convert('RGB')).astype(np.float32);t=np.clip((np.arange(1024)-680)/344,0,1)[:,None,None];v*=1-.8*t**1.2;Image.fromarray(v.astype(np.uint8)).save('fertig/kachel.webp',quality=88)
o=Image.new('RGB',(1500,560),(14,9,8))
for i,n in enumerate(['a','c']): s=Image.open(f'fertig/{n}.png').resize((300,300),3);o.paste(s,(i*310,0),s);s=s.resize((70,70),3);o.paste(s,(i*80,400),s)
s=Image.open('fertig/logo.png').resize((320,200));o.paste(s,(300,340),s);o.paste(Image.open('fertig/kachel.webp').resize((560,560)),(900,0));o.save('cut/p5.png')
