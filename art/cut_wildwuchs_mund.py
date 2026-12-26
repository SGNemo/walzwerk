"""Cuts the painted mouths out of the poses and wipes the grin off the figure: cut_wildwuchs_mund.py
Run it after cut_wildwuchs.py. The poses are edits of the same picture, so all places are its pixels (1024 x 1536)."""
import json, numpy as np
from pathlib import Path
from PIL import Image, ImageFilter
from scipy import ndimage as nd
ROH, OUT, SCALE = Path('art/gemalt/wildwuchs/roh'), Path('src/skins/wildwuchs/img'), 0.625
info = json.loads((OUT / 'figur.json').read_text())
def mouth(name, seed, box):
    px = np.asarray(Image.open(ROH / f'wildwuchs-{name}.webp').convert('RGB')).astype(int); r, g, b = px.transpose(2, 0, 1)
    skin = (g > 80) & (g > r * 1.03) & (g - b > 45)
    m = ~skin; keep = np.zeros_like(m); l, t, R, B = box; keep[t:B, l:R] = True
    m = nd.binary_opening(m & keep, iterations=3); lab, _ = nd.label(m); m = nd.binary_fill_holes(lab == lab[seed[1], seed[0]])
    return px, m
def save(key, px, m):
    a = Image.fromarray((m * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(0.9)); box = a.getbbox(); info[key] = list(box)
    # the soft rim must be ink, not green
    ink = np.where(nd.binary_erosion(m, iterations=3)[..., None], px, np.minimum(px, 12))
    im = Image.fromarray(np.dstack([ink, np.asarray(a)]).astype('uint8'), 'RGBA').crop(box)
    im.resize((round(im.width * SCALE), round(im.height * SCALE)), Image.LANCZOS).save(OUT / f'{key}.webp', quality=88, method=6)
for key, name, seed, box in (('mund-zu', 'figur-a-5002', (460, 690), (300, 634, 640, 730)), ('mund-auf', 'pose-wild-6001', (460, 690), (320, 634, 620, 800)), ('mund-schrei', 'pose-schrei-6001', (440, 680), (320, 595, 620, 803))):
    px, m = mouth(name, seed, box); save(key, px, m); print(key, info[key])
    if key == 'mund-zu':
        # skin where the grin was: spread the colours around it inwards
        f = Image.open(OUT / 'figur.webp').convert('RGBA'); fb = info['figur']; k = f.width / (fb[2] - fb[0]); arr = np.asarray(f).astype(float).copy(); r, g, b = px.transpose(2, 0, 1)
        dark = (px.max(2) < 110) & (np.indices(m.shape)[0] > 632) & (np.indices(m.shape)[0] < 700); lab, _ = nd.label(dark | m); near = np.zeros_like(m); near[625:735, 295:645] = True
        hole = nd.binary_dilation((lab == lab[690, 460]) & near | m, iterations=5) & near
        h = np.asarray(Image.fromarray((hole * 255).astype('uint8')).crop(fb).resize(f.size, Image.BILINEAR)) > 20
        idx = nd.distance_transform_edt(h, return_distances=False, return_indices=True); c = arr[..., :3]; c = np.where(h[..., None], c[idx[0], idx[1]], c)
        for _ in range(3000):
            s = (np.roll(c, 1, 0) + np.roll(c, -1, 0) + np.roll(c, 1, 1) + np.roll(c, -1, 1)) / 4; c = np.where(h[..., None], s, c)
        arr[..., :3] = c; Image.fromarray(arr.round().astype('uint8'), 'RGBA').save(OUT / 'figur.webp', quality=88, method=6)
(OUT / 'figur.json').write_text(json.dumps(info))
