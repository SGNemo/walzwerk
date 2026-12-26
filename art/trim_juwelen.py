"""Last touches on the cut-out pictures of Juwelen: python art/trim_juwelen.py <folder with cut-outs> <folder for pack_juwelen.py>
Takes the ring off the diamond and the long claws off the ruby, makes the door a clean circle and lifts the colours, because the table is dark."""
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import binary_fill_holes

SRC, OUT = sys.argv[1:3]
PICK = {'sym-a': 5101, 'sym-b': 5202, 'sym-c': 5103, 'sym-d': 5104, 'sym-e': 5105, 'sym-sc': 5207, 'sym-st': 5108, 'sym-wi': 5206, 'tresor': 6800}
LIFT = {'sym-a': (1.3, 1.6), 'sym-b': (1.2, 1.35), 'sym-c': (1.35, 1.6), 'sym-d': (1.25, 1.4), 'sym-e': (1.1, 1.1), 'sym-wi': (1.3, 1.5), 'sym-st': (.85, .7)}  # gamma, colour


def soft(mask, r=1.2): return np.asarray(Image.fromarray((mask * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)), float) / 255


for name, seed in PICK.items():
    im = Image.open(f'{SRC}/{name}-{seed}.png').convert('RGBA'); a = np.asarray(im).astype(float); h, w = a.shape[:2]; yy, xx = np.mgrid[0:h, 0:w]
    rgb, al = a[..., :3], a[..., 3] / 255
    if name == 'sym-e':
        # the stone is the tall part, the band only sticks out left and right
        rows = np.where((al > .5).sum(1) > 0)[0]; col = np.where((al > .5).sum(0) > (al > .5).sum(0).max() * .6)[0]; cx, cy, r = (col[0] + col[-1]) / 2, (rows[0] + rows[-1]) / 2, (rows[-1] - rows[0]) / 2
        d, ang = np.hypot(xx - cx, yy - cy), np.abs((yy - cy) / (np.abs(xx - cx) + 1)); al = al * soft((d < r * 1.0) | ((d < r * 1.2) & (ang > .55)))
    if name == 'sym-d':
        red = (rgb[..., 0] > rgb[..., 1] * 1.6) & (al > .5); m = Image.fromarray((red * 255).astype('uint8')).filter(ImageFilter.MedianFilter(9)); s = max(1, w // 90) * 2 + 1
        al = al * soft(binary_fill_holes(np.asarray(m.filter(ImageFilter.MaxFilter(s)).filter(ImageFilter.MaxFilter(s))) > 127))
    if name == 'tresor':
        ys = np.where((al > .5).sum(1) > w * .1)[0]; r = (ys[-1] - ys[0]) / 2 + w * .003; cy = (ys[0] + ys[-1]) / 2; mid = np.where(al[int(cy - r * .5)] > .5)[0]; cx = (mid[0] + mid[-1]) / 2
        al = al * soft(np.hypot(xx - cx, yy - cy) < r * .99); box = [round(v) for v in (cx - r, cy - r, cx + r, cy + r)]
    if name in LIFT:
        g, c = LIFT[name]; x = (rgb / 255) ** (1 / g); lum = x.mean(-1, keepdims=True); rgb = np.clip(lum + (x - lum) * c, 0, 1) * 255
    out = Image.fromarray(np.dstack([rgb, al * 255]).round().astype('uint8'))
    (out.crop(box) if name == 'tresor' else out).save(f'{OUT}/{name}.png')
