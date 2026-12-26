"""Cuts a painting out of its plain grey ground: cutout.py model.onnx in out. Model: BiRefNet (MIT)."""
import sys, numpy as np, onnxruntime as ort
from PIL import Image
m, src, out = sys.argv[1:]
im = Image.open(src).convert('RGB'); a = np.asarray(im.resize((1024, 1024), Image.LANCZOS), 'float32') / 255
s = ort.InferenceSession(m, providers=['CPUExecutionProvider']); y = s.run(None, {s.get_inputs()[0].name: ((a - [.485, .456, .406]) / [.229, .224, .225]).transpose(2, 0, 1)[None].astype('float32')})[-1]
y = 1 / (1 + np.exp(-y)) if y.min() < 0 or y.max() > 1 else y
al = np.asarray(Image.fromarray((np.clip(y.squeeze(), 0, 1) * 255).astype('uint8')).resize(im.size, Image.LANCZOS), 'float32') / 255
px = np.asarray(im, 'float32'); bg = np.median(np.concatenate([px[:12].reshape(-1, 3), px[:, :12].reshape(-1, 3)]), 0)
# light that spills over the ground, such as fire: keep what is brighter than the ground
glow = np.clip((px[..., 0] - bg[0] - 14) / 110, 0, 1) * np.clip((px[..., 0] - px[..., 2] - 45) / 70, 0, 1); al = np.maximum(al, glow)
fg = np.where(al[..., None] > .02, (px - bg * (1 - al[..., None])) / np.maximum(al[..., None], .02), 0)  # takes the grey out of soft edges
Image.fromarray(np.dstack([np.clip(fg, 0, 255), al * 255]).astype('uint8')).save(out)
