import sys,time,numpy as np,onnxruntime as ort
from PIL import Image
o=ort.SessionOptions();o.intra_op_num_threads=4;o.enable_cpu_mem_arena=False;o.enable_mem_pattern=False
s=ort.InferenceSession('m/birefnet.onnx',o,providers=['CPUExecutionProvider']);i=s.get_inputs()[0]
for a in sys.argv[1:]:
    t=time.time();src,dst=a.split('=');im=Image.open(src).convert('RGB')
    x=np.asarray(im.resize((1024,1024),3),np.float32)/255;x=((x-[.485,.456,.406])/[.229,.224,.225]).astype(np.float32).transpose(2,0,1)[None]
    y=s.run(None,{i.name:x})[-1].squeeze()
    if y.min()<0 or y.max()>1: y=1/(1+np.exp(-y))
    m=np.asarray(Image.fromarray(y.astype(np.float32)).resize(im.size,3)).clip(0,1);r=np.asarray(im,np.float32)
    # Grundfarbe aus dem Rand schaetzen und aus halbdurchsichtigen Kanten herausrechnen
    bg=np.median(np.concatenate([r[:20].reshape(-1,3),r[:,:20].reshape(-1,3)]),0)
    A=np.maximum(m,.05)[...,None];f=((r-(1-A)*bg)/A).clip(0,255)
    Image.fromarray(np.dstack([f,m*255]).round().astype(np.uint8),'RGBA').save(dst);print(dst,round(time.time()-t),'s',flush=True)
