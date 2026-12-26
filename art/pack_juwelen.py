"""Collects the pictures of Juwelen into the game: python pack_juwelen.py. A painted file in $PAINTED replaces the drawn stand-in."""
import json, os
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__))
PAINTED = os.environ.get('PAINTED', '/mnt/project-files/look/juwelen')
RENDERED = os.environ.get('RENDERED', '/mnt/project-files/look/vorlagen/juwelen')
OUT = os.path.join(HERE, '..', 'src', 'skins', 'juwelen', 'img'); os.makedirs(OUT, exist_ok=True)
CELL = 256
STONES = dict(a='sapphire', b='emerald', c='amethyst', d='ruby', e='diamond', wi='joker', sc='star', st='blank')
used, rng = [], np.random.default_rng(3)

def painted(n):
    for e in ('png', 'webp'):
        p = f'{PAINTED}/{n}.{e}'
        if os.path.exists(p): used.append(n); return Image.open(p).convert('RGBA')
def save(im, n, q=88): im.save(f'{OUT}/{n}.webp', quality=q, method=6)
def fit(im, size, fill=.96):
    im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 12 else 0).getbbox()); k = size * fill / max(im.size)
    im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    c = Image.new('RGBA', (size, size)); c.alpha_composite(im, ((size - im.width) // 2, (size - im.height) // 2)); return c

# --- stand-ins, drawn here until the paintings are there ---

def star():
    """Five gold arms with two facets each and a clear stone in the middle."""
    n = 1024; im = Image.new('RGBA', (n, n)); d = ImageDraw.Draw(im); m = n / 2; light = np.array([-.6, -.8])
    p = [(m + np.sin(k * np.pi / 5) * r, m - np.cos(k * np.pi / 5) * r) for k in range(10) for r in [(490 if k % 2 == 0 else 225)]]
    d.polygon(p, fill=(96, 52, 8)); q = [(m + (x - m) * .94, m + (y - m) * .94) for x, y in p]
    for k in range(10):
        a, b = q[k], q[(k + 1) % 10]; nx, ny = (a[0] + b[0]) / 2 - m, (a[1] + b[1]) / 2 - m; l = (np.array([nx, ny]) / np.hypot(nx, ny)) @ light
        side = 1 if k % 2 == 0 else -1; v = np.clip(.62 + .34 * l + .14 * side, .2, 1.1); d.polygon([a, b, (m, m)], fill=tuple(int(min(255, c * v)) for c in (255, 206, 92)))
    for k in range(10):
        a, b = k * 36, (k + 1) * 36; v = .8 + .35 * np.cos(np.radians(k * 36 + 130)); f = lambda r, t: (m + np.cos(np.radians(t)) * r, m + np.sin(np.radians(t)) * r)
        d.polygon([f(178, a), f(178, b), f(95, a + 18)], fill=tuple(int(min(255, c * v)) for c in (205, 232, 255))); d.polygon([f(95, a - 18), f(95, a + 18), f(178, a)], fill=tuple(int(min(255, c * v * .86)) for c in (190, 220, 255)))
    d.polygon([(m + np.cos(np.radians(k * 36 + 18)) * 95, m + np.sin(np.radians(k * 36 + 18)) * 95) for k in range(10)], fill=(240, 250, 255)); return im
def opal(im):
    """The rendered joker without its lettering: the middle is filled with the stone from above, turned over."""
    a = np.asarray(im).copy(); h, w = a.shape[:2]; y0, y1 = int(h * .37), int(h * .62); yy, xx = np.mgrid[0:h, 0:w]; inside = np.hypot(xx - w / 2, yy - h / 2) < w * .345
    src = a[np.clip(2 * y0 - np.arange(h), int(h * .17), h - 1)]; low = a[np.clip(2 * y1 - np.arange(h), 0, int(h * .83))]
    k = np.clip((yy - y0) / (y1 - y0), 0, 1)[..., None]; mix = src * (1 - k) + low * k; band = inside & (yy > y0) & (yy < y1); a[band] = mix[band].astype('uint8')
    ring = np.hypot(xx - w / 2, yy - h / 2); a[ring > w * .497] = 0; return Image.fromarray(a)
def vault(free):
    n = 1536; im = Image.new('RGB', (n, n), (6, 8, 22)); d = ImageDraw.Draw(im); hi, lo = ((150, 84, 120), (52, 20, 56)) if free else ((46, 66, 118), (14, 20, 48)); floor = int(n * .74)
    mixc = lambda t: tuple(int(lo[i] + (hi[i] - lo[i]) * t) for i in range(3))
    bw, bh = 96, 64
    for j in range(floor // bh + 1):
        for i in range(n // bw + 1):
            x, y = i * bw, j * bh; far = np.hypot((x - n / 2) / n, (y - n * .3) / n); t = np.clip(.8 - far * 1.25 + rng.normal(0, .05), .03, 1)
            d.rounded_rectangle([x + 4, y + 4, x + bw - 4, y + bh - 4], 6, fill=mixc(t * .75)); d.line([x + 8, y + 5, x + bw - 8, y + 5], fill=mixc(min(1, t * 1.7)), width=2); d.ellipse([x + bw - 28, y + bh / 2 - 6, x + bw - 16, y + bh / 2 + 6], fill=mixc(min(1, t * 1.5))); d.line([x + 16, y + bh / 2, x + 44, y + bh / 2], fill=mixc(t * .3), width=4)
    m, r = n / 2, 300; yy, xx = np.mgrid[0:n, 0:n]; rad, ang = np.hypot(xx - m, yy - n * .27), np.arctan2(yy - n * .27, xx - m); a = np.asarray(im, 'float32').copy()
    shine = (.55 + .45 * np.cos(ang * 2 + 1.3)) * (.75 + .25 * np.cos(ang * 7)); glow = np.array([255, 214, 190] if free else [186, 214, 255], 'float32')
    ringm = (rad > r) & (rad < r + 46); a[ringm] = (np.array(hi, 'float32') * 1.5 * shine[..., None])[ringm]
    inner = rad <= r; a[inner] = (glow * (.55 + .45 * np.exp(-(rad / 210) ** 2))[..., None])[inner]
    for k in range(4): bar = (np.abs(np.sin(ang - k * np.pi / 4)) * rad < 7) & inner; a[bar] = np.array(lo) * 1.2
    a += (glow * .42 * np.exp(-(np.maximum(0, rad - r) / 230) ** 1.1)[..., None]) * (rad > r)[..., None]
    im = Image.fromarray(np.clip(a, 0, 255).astype('uint8')); d = ImageDraw.Draw(im, 'RGBA')
    gems = [(80, 150, 255), (70, 230, 140), (180, 110, 255), (255, 70, 110), (220, 240, 255)]
    for x0 in (30, n - 290):
        d.rectangle([x0, n * .4, x0 + 260, floor + 90], fill=(120, 160, 230, 26), outline=(190, 215, 255, 120), width=4)
        for s in range(3):
            y = n * .4 + 120 + s * 150; d.line([x0, y, x0 + 260, y], fill=(190, 215, 255, 110), width=4)
            for g in range(3): cx, cy, c = x0 + 50 + g * 80, y - 32, gems[(s * 3 + g + (x0 > 99)) % 5]; d.polygon([(cx, cy - 26), (cx + 24, cy - 4), (cx, cy + 26), (cx - 24, cy - 4)], fill=c + (230,)); d.polygon([(cx, cy - 26), (cx + 24, cy - 4), (cx, cy)], fill=(255, 255, 255, 90))
    im = im.filter(ImageFilter.GaussianBlur(2.2)); a = np.asarray(im, 'float32').copy(); h = n - floor
    mirror = np.asarray(im.crop((0, floor - h, n, floor)).transpose(Image.FLIP_TOP_BOTTOM).filter(ImageFilter.GaussianBlur(9)), 'float32'); fade = np.linspace(.62, .16, h)[:, None, None]; a[floor:] = mirror * fade + np.array(lo) * .25
    v = np.clip(1.12 - .75 * np.hypot((xx - m) / m, (yy - m) / m) ** 2, .12, 1)[..., None]; quiet = 1 - .38 * np.exp(-(((xx - m) / 420) ** 2 + ((yy - n * .6) / 330) ** 2))[..., None]
    return Image.fromarray(np.clip(a * v * quiet, 0, 255).astype('uint8'))
def steel(rad, ang, n, seed):
    """Turned metal: light runs around the middle in rays."""
    g = np.random.default_rng(seed); rings = g.normal(0, 1, n); rings = np.convolve(rings, np.ones(3) / 3, 'same')[np.clip(rad, 0, n - 1).astype(int)]
    return .46 + .26 * np.cos(ang * 2 + 1.1) + .14 * np.cos(ang * 4 + .4) + .03 * rings
def door():
    n = 1400; m = n / 2; yy, xx = np.mgrid[0:n, 0:n] + .5; rad, ang = np.hypot(xx - m, yy - m), np.arctan2(yy - m, xx - m); v = steel(rad, ang, n, 1); out = np.zeros((n, n, 3), 'float32'); tint = np.array([200, 214, 244.])
    out[:] = tint * v[..., None]
    for r0, r1, k, off in ((640, 690, 1.15, 0), (590, 640, .5, 0), (430, 590, .82, .5), (412, 430, 1.5, 0), (250, 412, .62, .9), (232, 250, 1.5, 0), (0, 232, .8, .3)):
        w = (rad >= r0) & (rad < r1); out[w] = (tint * (steel(rad, ang + off, n, r1) * k)[..., None])[w]
        for e in (r0, r1): out *= (1 - .55 * np.exp(-((rad - e) / 4.) ** 2))[..., None]; out += tint * .35 * np.exp(-((rad - e - 6) / 3.) ** 2)[..., None]
    for k in range(24):
        t = k * np.pi / 12; cx, cy = m + np.cos(t) * 510, m + np.sin(t) * 510; q = np.hypot(xx - cx, yy - cy); lit = np.clip(.75 - ((xx - cx) + (yy - cy)) / 80, .2, 1.3)
        out = np.where((q < 40)[..., None], tint * .22, out); out = np.where((q < 32)[..., None], tint * lit[..., None], out)
    for k in range(8):
        t = (k + .5) * np.pi / 4; cx, cy = m + np.cos(t) * 331, m + np.sin(t) * 331; u, w = (xx - cx) * np.cos(t) + (yy - cy) * np.sin(t), -(xx - cx) * np.sin(t) + (yy - cy) * np.cos(t); g = np.abs(u) / 62 + np.abs(w) / 34
        out = np.where((g < 1.15)[..., None], tint * .2, out); out = np.where((g < 1)[..., None], np.array([70, 150, 255.]) * np.clip(.75 - (u * .4 + w) / 60 + (w < 0) * .3, .2, 1.7)[..., None], out)
    al = np.clip(692 - rad, 0, 1) * 255; return Image.fromarray(np.dstack([np.clip(out, 0, 255), al]).astype('uint8'))
def wheel():
    n = 640; m = n / 2; yy, xx = np.mgrid[0:n, 0:n] + .5; rad, ang = np.hypot(xx - m, yy - m), np.arctan2(yy - m, xx - m); mask = np.zeros((n, n)); lit = np.zeros((n, n))
    def add(s, w, l): a = np.clip(w - s, 0, 1); h = np.sqrt(np.clip(1 - (s / w) ** 2, 0, 1)); nonlocal_[0] = np.maximum(nonlocal_[0], a); nonlocal_[1] = np.where(a > 0, .28 + .85 * h * l, nonlocal_[1])
    nonlocal_ = [mask, lit]
    for k in range(5):
        t = k * np.pi * 2 / 5; u, w = (xx - m) * np.cos(t) + (yy - m) * np.sin(t), -(xx - m) * np.sin(t) + (yy - m) * np.cos(t); add(np.where((u > 0) & (u < 300), np.abs(w), 999), 17, 1); add(np.hypot(u - 292, w), 27, 1.15)
    add(np.abs(rad - 225), 24, .85 + .3 * np.cos(ang + 2.2)); add(rad, 74, 1.1); a, l = nonlocal_
    return Image.fromarray(np.dstack([np.clip(np.array([228, 236, 255.]) * l[..., None], 0, 255), a * 255]).astype('uint8'))
def thief():
    """Only her outline against the moon: bob, high collar, long coat, a stone between two fingers."""
    w, h, k = 1024, 1536, 2; im = Image.new('L', (w * k, h * k)); d = ImageDraw.Draw(im)
    def shape(*pts):
        p = np.array(pts, float); q = []; n = len(p)
        for i in range(n):
            a, b, c, e = p[i - 1], p[i], p[(i + 1) % n], p[(i + 2) % n]
            for t in np.linspace(0, 1, 14, endpoint=False): q.append(tuple(k * .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (3 * b - a - 3 * c + e) * t ** 3)))
        d.polygon(q, fill=255)
    shape((512, 205), (430, 222), (384, 290), (372, 380), (366, 452), (400, 470), (440, 455), (512, 470), (584, 455), (624, 470), (658, 452), (652, 380), (640, 290), (594, 222))  # hair
    shape((470, 430), (470, 520), (512, 560), (554, 520), (554, 430)); shape((420, 480), (392, 570), (512, 640), (632, 570), (604, 480), (560, 540), (512, 560), (464, 540))  # neck, collar
    shape((420, 545), (330, 590), (296, 700), (330, 900), (352, 1050), (300, 1300), (250, 1580), (780, 1580), (724, 1300), (672, 1050), (694, 900), (728, 700), (694, 590), (604, 545))  # coat
    shape((330, 590), (262, 640), (226, 800), (232, 960), (300, 1080), (372, 1130), (392, 1090), (320, 990), (310, 850), (352, 700))  # arm on the hip
    shape((620, 570), (720, 590), (786, 640), (812, 640), (806, 520), (876, 520), (886, 650), (884, 800), (838, 830), (760, 770), (680, 740))  # raised arm
    shape((818, 530), (806, 470), (822, 420), (838, 400), (846, 440), (866, 396), (878, 402), (872, 460), (866, 530))
    im = im.resize((w, h), Image.LANCZOS); m = np.asarray(im, 'float32') / 255; soft = np.asarray(im.filter(ImageFilter.GaussianBlur(7)), 'float32') / 255
    shift = lambda dx, dy: np.asarray(ImageChops.offset(im.filter(ImageFilter.GaussianBlur(5)), dx, dy), 'float32') / 255
    rim = np.clip(m - shift(13, 11), 0, 1); back = np.clip(m - shift(-9, 5), 0, 1); yy = np.mgrid[0:h, 0:w][0] / h
    c = np.array([15, 19, 44.]) * (1.15 - .4 * yy)[..., None] + np.array([168, 202, 255.]) * (rim ** 1.2)[..., None] + np.array([150, 90, 230.]) * .55 * (back ** 1.3)[..., None]
    out = Image.fromarray(np.dstack([np.clip(c, 0, 255), m * 255]).astype('uint8')); d = ImageDraw.Draw(out)
    d.polygon([(846, 318), (892, 350), (846, 412), (800, 350)], fill=(214, 236, 255)); d.polygon([(846, 318), (892, 350), (846, 356)], fill=(255, 255, 255)); d.polygon([(800, 350), (846, 356), (846, 412)], fill=(140, 180, 250)); return out

ids = list(STONES); sheet = Image.new('RGBA', (CELL * len(ids), CELL))
for i, s in enumerate(ids):
    im = painted('sym-' + s) or (star() if s == 'sc' else Image.open(f'{RENDERED}/{STONES[s]}.png').convert('RGBA'))
    if s == 'wi' and 'sym-wi' not in used: im = opal(im)
    sheet.paste(fit(im, CELL, dict(st=.82, e=.96, wi=.96, sc=.96).get(s, .88)), (i * CELL, 0))
save(sheet, 'symbols', 92)
for n, free in (('hintergrund', 0), ('hintergrund-frei', 1)):
    im = (painted(n) or vault(free)).convert('RGB'); im.thumbnail((1536, 1536), Image.LANCZOS); save(im, n, 80)
im = painted('tresor') or door(); im.thumbnail((1200, 1200), Image.LANCZOS); save(im, 'tresor', 84)
# The wheel in the middle turns by itself. Of a painted door it is cut out as a disc, `wheels` is its share of the width and how far it lies off the middle.
wheels = [.317, .0066, .0078] if 'tresor' in used else [.36, 0, 0]
if 'tresor' in used:
    n = round(im.width * wheels[0]); x, y = (round(im.width * (.5 + v)) - n // 2 for v in wheels[1:]); disc = im.crop((x, y, x + n, y + n)).convert('RGBA'); y, x = np.mgrid[0:disc.height, 0:disc.width] + .5
    disc.putalpha(Image.fromarray((np.clip((n / 2 - 1 - np.hypot(x - disc.width / 2, y - disc.height / 2)) / 3, 0, 1) * 255).astype('uint8'))); save(disc, 'rad', 88)
else: save(wheel(), 'rad', 88)
tile = painted('kachel')
if tile: tile = tile.convert('RGB'); tile.thumbnail((800, 800), Image.LANCZOS); save(tile, 'kachel', 82)
info = {}
for n in ('figur', 'figur-jubel'):
    im = painted(n) or (thief() if n == 'figur' else None)
    if not im:
        if os.path.exists(f'{OUT}/{n}.webp'): os.remove(f'{OUT}/{n}.webp')
        info[n] = None; continue
    box = im.getchannel('A').point(lambda v: 255 if v > 12 else 0).getbbox(); mask = painted(n + '-haar'); hair = []
    if mask: hair = [round(v / 255, 2) for v in np.asarray(mask.convert('L').resize(im.size).crop(box).filter(ImageFilter.GaussianBlur(24)).resize((17, 25), Image.BOX)).ravel().tolist()]
    # the stone in her hand, as a share of the picture. Set by hand for every painting.
    more = json.load(open(f'{PAINTED}/{n}.json')) if os.path.exists(f'{PAINTED}/{n}.json') else {}; gem = more['gem'] if more.get('gem') else [846, 362, 1024, 1536] if n not in used else None
    if gem: gem = [round((gem[0] / gem[2] * im.width - box[0]) / (box[2] - box[0]), 3), round((gem[1] / gem[3] * im.height - box[1]) / (box[3] - box[1]), 3)]
    im = im.crop(box); im.thumbnail((900, 1400), Image.LANCZOS); save(im, n); info[n] = dict(hair=hair, gem=gem, float=bool(more.get('float')))
json.dump(dict(cell=CELL, ids=ids, figure=info['figur'], cheer=info['figur-jubel'], wheel=wheels), open(f'{OUT}/pack.json', 'w'), separators=(',', ':'))
print('gemalt:', ', '.join(used) or 'noch nichts'); print({f: os.path.getsize(f'{OUT}/{f}') // 1024 for f in sorted(os.listdir(OUT))})
