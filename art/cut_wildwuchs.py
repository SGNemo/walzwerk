"""Cuts the chosen chameleon into parts that can move: cut_wildwuchs.py figure.webp out_dir
Flat comic art on plain grey, so the ground can be found by flooding it. All places are pixels of the 1024 x 1536 picture."""
import sys, json, numpy as np
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
src, out = Path(sys.argv[1]), Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
SCALE = 0.625
im = Image.open(src).convert('RGB'); px = np.asarray(im).astype(int); H, W, _ = px.shape
hi, lo = px.max(2), px.min(2)
ground = (hi - lo < 16) & (hi > 170) & (hi < 235); lab, n = nd.label(ground)
edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])); size = nd.sum(ground, lab, range(n + 1))
grey = np.isin(lab, edge[edge > 0])
for i in range(1, n + 1):  # the hole in the curl of the tail and between the legs. Eyes lie higher up
    if size[i] > 60 and nd.center_of_mass(lab == i)[0] > 760: grey |= lab == i
# the shadow under the feet: black that is far away from any colour
yy, xx = np.mgrid[:H, :W]; colour = hi - lo > 24
shadow = (yy > 1325) & (nd.distance_transform_edt(~nd.binary_opening(colour, iterations=3)) > 15)
gone = grey | shadow; lab, n = nd.label(~gone); keep = np.argmax(np.bincount(lab.ravel())[1:]) + 1; solid = lab == keep
alpha = np.asarray(Image.fromarray((nd.binary_erosion(solid, iterations=1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(0.9)))
def poly(*pts): m = Image.new('L', (W, H)); ImageDraw.Draw(m).polygon(pts, fill=255); return np.asarray(m) > 0
def curve(pts, n=40):  # smooth line through the points
    p = np.array([pts[0], *pts, pts[-1]], float); r = []
    for i in range(1, len(p) - 2):
        for t in np.linspace(0, 1, n, endpoint=False): r.append(tuple(0.5 * (2 * p[i] + (p[i + 1] - p[i - 1]) * t + (2 * p[i - 1] - 5 * p[i] + 4 * p[i + 1] - p[i + 2]) * t ** 2 + (3 * p[i] - p[i - 1] - 3 * p[i + 1] + p[i + 2]) * t ** 3)))
    return r + [tuple(p[-1])]
left = poly((0, 400), (200, 400), (290, 720), (328, 742), (383, 788), (402, 797), (388, 832), (374, 862), (362, 892), (357, 925), (353, 960), (0, 980))
right = poly((770, 480), (930, 480), (930, 640), (752, 765), (727, 792), (782, 824), (815, 860), (822, 884), (816, 908), (796, 930), (762, 948), (700, 963), (682, 966), (640, 977), (617, 971), (600, 988), (580, 1002), (556, 997), (544, 975), (546, 952), (572, 930), (571, 900), (577, 868), (594, 845), (624, 830), (646, 836), (688, 774), (800, 610))
def save(name, rgb, a):
    lab, n = nd.label(a > 40); a = np.where(nd.binary_dilation(lab == np.argmax(np.bincount(lab.ravel())[1:]) + 1, iterations=2), a, 0)  # without crumbs
    im = Image.fromarray(np.dstack([rgb, a]).astype('uint8'), 'RGBA'); box = im.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox()
    im.crop(box).resize((round((box[2] - box[0]) * SCALE), round((box[3] - box[1]) * SCALE)), Image.LANCZOS).save(out / f'{name}.webp', quality=88, method=6); return list(box)
if __name__ == '__main__':
    info = {}
    stump = ((xx - 376) / 30) ** 2 + ((yy - 852) / 40) ** 2 < 1
    info['arm-l'] = save('arm-l', np.where((left | ~stump)[..., None], px, (94, 160, 78)), np.where(left, alpha, np.where(stump, 255, 0))); info['arm-r'] = save('arm-r', px, np.where(right, alpha, 0))
    # What the arms hid is painted by hand: side of the body, its outline, two spikes. The pupils go, the game moves its own.
    GREEN, SIDE, BELLY, PINK, BLACK = (184, 232, 46), (94, 160, 78), (205, 236, 110), (238, 20, 140), (0, 0, 0)
    arm, right = right, nd.binary_dilation(right, iterations=6) & ~poly((600, 760), (672, 762), (672, 792), (640, 838), (600, 826))
    k = 2; under = Image.fromarray(px.astype('uint8')).resize((W * k, H * k)); d = ImageDraw.Draw(under); P = lambda pts: [(x * k, y * k) for x, y in pts]
    for cy in (800, 868, 936): d.ellipse(P([(728, cy - 42), (786, cy + 42)]), fill=PINK, outline=BLACK, width=11 * k)
    trunk = curve([(690, 752), (728, 800), (748, 870), (757, 965)]); d.polygon(P([(560, 1024), (560, 800), (640, 790), *trunk]), fill=SIDE)
    d.polygon(P([(516, 1024), (516, 800), *curve([(610, 815), (640, 870), (640, 940), (618, 1024)])]), fill=BELLY); d.polygon(P([(700, 905), (752, 880), (754, 930)]), fill=(190, 14, 116))
    d.line(P(trunk), fill=BLACK, width=13 * k, joint='curve'); under = np.asarray(under.resize((W, H), Image.LANCZOS)); hidden = poly(*trunk, (518, 1022), (518, 800), (640, 760)); hidden |= sum(((xx - 757) / 29) ** 2 + ((yy - c) / 42) ** 2 < 1 for c in (800, 868, 936)) > 0
    hidden |= nd.binary_dilation(poly(*trunk, (700, 960)), iterations=6)
    rgb = np.where(right[..., None], under, px); solid_a = np.where(right, np.where(hidden, 255, 0), np.where(left, 0, alpha))
    solid_a = np.where(nd.binary_dilation(right, iterations=2), np.asarray(Image.fromarray(solid_a.astype('uint8')).filter(ImageFilter.GaussianBlur(0.8))), solid_a)
    body = Image.fromarray(rgb.astype('uint8')); d = ImageDraw.Draw(body)
    for x, y, r in ((329, 525, 26), (578, 537, 31)): d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255))
    A = Image.fromarray(solid_a.astype('uint8'))
    info['figur'] = save('figur', np.asarray(body), np.asarray(A))
    (out / 'figur.json').write_text(json.dumps(info))
    sheet = Image.new('RGB', (W * 3, H), (90, 60, 160))
    for i, f in enumerate(('figur', 'arm-l', 'arm-r')): p = Image.open(out / f'{f}.webp'); b = info[f]; p = p.resize((b[2] - b[0], b[3] - b[1])); sheet.paste(p, (i * W + b[0], b[1]), p); sheet.paste(p, (b[0], b[1]), p) if '--all' in sys.argv else 0
    sheet.resize((W * 3 // 2, H // 2)).save('/tmp/sheet.png'); print(info)
