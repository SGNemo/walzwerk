"""Collects the pictures of Glut into the game: python pack_glut.py. A painted file in $PAINTED replaces the rendered one."""
import json, os
from PIL import Image, ImageFilter
import numpy as np
RAW = os.environ.get('RAW', '/tmp/walzwerk-raw') + '/glut'
PAINTED = os.environ.get('PAINTED', '/mnt/project-files/look/glut')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'skins', 'glut', 'img')
os.makedirs(OUT, exist_ok=True)
CELL = 256
RENDERED = dict(a='blank', b='b', c='bell', d='d', e='seven', wi='joker', sc='star', st='st')
used = {}

def painted(n):
    for e in ('png', 'webp'):
        p = f'{PAINTED}/{n}.{e}'
        if os.path.exists(p): used[n] = 'gemalt'; return Image.open(p).convert('RGBA')
def save(im, n, q=88): im.save(f'{OUT}/{n}.webp', quality=q, method=6)
def fit(im, size, fill=.96):
    """Crops to what is visible and centres it, so that all symbols are equally large."""
    a = im.getchannel('A').point(lambda v: 255 if v > 12 else 0); im = im.crop(a.getbbox()); k = size * fill / max(im.size)
    im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    c = Image.new('RGBA', (size, size)); c.alpha_composite(im, ((size - im.width) // 2, (size - im.height) // 2)); return c
def streak(im, n=61):
    """Vertical motion blur, on premultiplied colour."""
    a = np.asarray(im).astype(float); a[..., :3] *= a[..., 3:] / 255
    pad = np.pad(a, ((n, n), (0, 0), (0, 0))); w = np.hanning(n + 2)[1:-1]; w /= w.sum()
    out = sum(w[i] * pad[i + n // 2:i + n // 2 + a.shape[0]] for i in range(n)); al = np.maximum(out[..., 3:], 1e-3); out[..., :3] = out[..., :3] / al * 255
    return Image.fromarray(np.clip(out, 0, 255).astype('uint8'))

ids = list(RENDERED); sheet = Image.new('RGBA', (CELL * len(ids), CELL * 2))
for i, s in enumerate(ids):
    im = fit(painted(s) or Image.open(f'{RAW}/{RENDERED[s]}.png').convert('RGBA'), CELL, .9 if s == 'st' else .97)
    sheet.paste(im, (i * CELL, 0)); sheet.paste(streak(im), (i * CELL, CELL))
save(sheet, 'symbols', 90)

frames = json.load(open(f'{RAW}/frame.json'))
for c in ('3', '4', '5'):
    if os.path.exists(f'{RAW}/frame{c}.png'): save(Image.open(f'{RAW}/frame{c}.png'), f'frame{c}', 88)
for w in ('gross', 'mega', 'giga', 'frei'):
    im = Image.open(f'{RAW}/word_{w}.png').convert('RGBA'); im.thumbnail((900, 700), Image.LANCZOS); save(im, 'word_' + w)
for b in ('button', 'button_down'): save(Image.open(f'{RAW}/{b}.png').resize((256, 256), Image.LANCZOS), b)
coins = Image.new('RGBA', (96 * 8, 96))
for k in range(8): coins.paste(Image.open(f'{RAW}/coin_{k}.png').resize((96, 96), Image.LANCZOS), (96 * k, 0))
save(coins, 'coins')
adv = json.load(open(f'{RAW}/digits.json')); chars, x = list(adv), 0
ims = [Image.open(f'{RAW}/digit_{ord(c)}.png').convert('RGBA') for c in chars]; h = max(i.height for i in ims)
strip, digits = Image.new('RGBA', (sum(i.width + 4 for i in ims), h)), {}
for c, i in zip(chars, ims): strip.paste(i, (x, 0)); digits[c] = [x, i.width]; x += i.width + 4
save(strip, 'digits')

hair = {}
for n, w in (('figur', 900), ('figur-jubel', 900)):
    im = painted(n)
    if not im: continue
    box = im.getchannel('A').point(lambda v: 255 if v > 12 else 0).getbbox(); mask = painted(n + '-haar')
    if mask: hair[n] = [round(v / 255, 2) for v in np.asarray(mask.convert('RGB').convert('L').resize(im.size).crop(box).filter(ImageFilter.GaussianBlur(24)).resize((17, 25), Image.BOX)).ravel().tolist()]
    im = im.crop(box); im.thumbnail((w, 1400), Image.LANCZOS); save(im, n)
for n in ('hintergrund', 'hintergrund-frei'):
    im = painted(n)
    if not im:  # quiet stand-in until the painting is there
        g = np.zeros((256, 256, 3)); yy, xx = np.mgrid[0:256, 0:256] / 255; d = np.exp(-(((xx - .5) / .45) ** 2 + ((yy - 1.0) / .5) ** 2)); hot = n.endswith('frei')
        for k, (lo, hi) in enumerate(((22, 255), (8, 120 if hot else 84), (8, 20))): g[..., k] = lo + (hi - lo) * d * (.95 if hot else .55)
        im = Image.fromarray(g.astype('uint8')).resize((1024, 1024), Image.BICUBIC)
    im = im.convert('RGB'); im.thumbnail((1536, 1536), Image.LANCZOS); save(im, n, 80)
tile = painted('kachel')
if tile: tile = tile.convert('RGB'); tile.thumbnail((800, 800), Image.LANCZOS); save(tile, 'kachel', 82)
json.dump(dict(cell=CELL, ids=ids, digits=digits, frames=frames, figure=os.path.exists(f'{OUT}/figur.webp'), hair=hair.get('figur', []), cheerHair=hair.get('figur-jubel', []), cheer=os.path.exists(f'{OUT}/figur-jubel.webp')), open(f'{OUT}/pack.json', 'w'), separators=(',', ':'))
print('gemalt:', ', '.join(used) or 'noch nichts'); print({f: os.path.getsize(f'{OUT}/{f}') // 1024 for f in sorted(os.listdir(OUT))})
