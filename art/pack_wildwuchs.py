"""Cuts the painted symbols of Wildwuchs out and packs them with the backgrounds: pack_wildwuchs.py art/gemalt/wildwuchs/roh src/skins/wildwuchs/img

Comic art has closed ink outlines. So everything that can be reached from a seed without crossing ink is ground, and that takes
care of soft shadows and glows as well. Black ground shadows are separate shapes and fall away, because only the largest one stays."""
import json, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

SRC, OUT = sys.argv[1:3]
CELL, INSIDE = 224, 212
IDS = ['a', 'b', 'c', 'd', 'e', 'wi', 'sc', 'st']
# symbol: painting, part of it to look at (left, top, right, bottom as shares), and whether all colourless areas are ground too (a box behind it)
ALL = (0, 0, 1, 1)
PICK = {
    'a': ('sym-a-5400', ALL, False), 'b': ('sym-b-5401', (.292, .30, .705, .775), False), 'c': ('sym-c-5502', ALL, False), 'd': ('sym-d-5403', ALL, True),
    'e': ('sym-e-5304', ALL, False), 'wi': ('sym-wi-5506', (0, 0, 1, .815), False), 'sc': ('sym-sc-5407', ALL, False), 'st': ('sym-st-5505', (.295, .295, .70, .70), False),
}

def load(name): return Image.open(f'{SRC}/wildwuchs-{name}.webp').convert('RGB')
def disk(r): y, x = np.ogrid[-r:r + 1, -r:r + 1]; return x * x + y * y <= r * r
def largest(m):
    lab, n = nd.label(m)
    return lab == 1 + np.argmax(nd.sum(m, lab, range(1, n + 1)))

def cut(im, box):
    px = np.asarray(im, 'float32'); h, w = px.shape[:2]
    light = px.max(2); ink = light < 70
    lab, _ = nd.label(~ink)
    ground = {lab[2, 2], lab[2, w - 3], lab[h - 3, 2], lab[h - 3, w - 3]}
    if box:
        flat = (px.max(2) - px.min(2)) / np.maximum(light, 1)
        for i in range(1, lab.max() + 1):
            m = lab == i
            if m.sum() > 150 and np.median(flat[m]) < .14 and m.sum() > 900: ground.add(i)
    solid = ~np.isin(lab, [g for g in ground if g])
    solid = largest(nd.binary_opening(solid, disk(13 if box else 7)))
    solid = nd.binary_fill_holes(solid)
    # half a pixel of blur makes the edge smooth; the ink there is painted black, so nothing of the ground shines through
    al = np.clip(nd.gaussian_filter(solid.astype('float32'), 1.6) * 2 - .75, 0, 1)
    rim = (al > 0) & ~nd.binary_erosion(solid, disk(3))
    px[rim] = np.minimum(px[rim], 30)
    return Image.fromarray(np.dstack([px, al * 255]).astype('uint8'), 'RGBA')

def slit(im):
    """The painted eye is round, a chameleon wants a slit."""
    d = ImageDraw.Draw(im); x, y = .553 * 1024, .485 * 1024
    d.ellipse([x - 88, y - 88, x + 88, y + 88], fill=(226, 142, 20)); d.ellipse([x - 88, y - 88, x + 60, y + 60], fill=(247, 178, 38))
    d.polygon([(x + 42 * np.sin(t) * abs(np.sin(t)) ** .3, y - 150 * np.cos(t)) for t in np.linspace(0, 2 * np.pi, 80)], fill=(16, 6, 22))
    return im

def quiet(im):
    """The stone pays nothing and should not call for attention."""
    a = np.asarray(im, 'float32').copy(); a[..., :3] *= (.68, .72, .86)
    return Image.fromarray(a.astype('uint8'), 'RGBA')

sheet = Image.new('RGBA', (CELL * len(IDS), CELL))
for i, id in enumerate(IDS):
    name, part, box = PICK[id]
    im = load(name)
    if id == 'wi': im = slit(im)
    im = im.crop([round(x * im.width) for x in part])
    c = cut(im, box); c = c.crop(c.getbbox()); k = INSIDE / max(c.size) * (.8 if id == 'st' else 1)
    c = c.resize((round(c.width * k), round(c.height * k)), Image.LANCZOS)
    if id == 'st': c = quiet(c)
    sheet.alpha_composite(c, (i * CELL + (CELL - c.width) // 2, (CELL - c.height) // 2))
sheet.save(f'{OUT}/symbols.webp', quality=90, method=6)
json.dump({'cell': CELL, 'ids': IDS}, open(f'{OUT}/pack.json', 'w'))
for name, seed in (('hintergrund', 5100), ('hintergrund-frei', 5200)):
    load(f'{name}-{seed}').resize((1400, 1400), Image.LANCZOS).save(f'{OUT}/{name}.webp', quality=82, method=6)

# lobby tile: him in front of his jungle, face in the upper half
tile = load('hintergrund-5100').crop((130, 60, 1406, 1017)).resize((960, 720), Image.LANCZOS).convert('RGBA')
him = cut(load('figur-a-5002'), False); him = him.crop(him.getbbox()); him = him.resize((round(him.width * 690 / him.height), 690), Image.LANCZOS)
tile.alpha_composite(him, ((960 - him.width) // 2, 24))
tile.convert('RGB').save(f'{OUT}/kachel.webp', quality=82, method=6)
