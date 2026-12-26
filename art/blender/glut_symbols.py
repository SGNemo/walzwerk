from common import *

GOLD = dict(color='#ffc640', metal=1, rough=.17)
def setup():
    reset(); bpy.context.scene.view_settings.view_transform = 'Standard'; camera(2.36)
    world('#5a2410', '#ffd9a6', '#fff4e6', .8, '#ffffff', .2)
    light((0, 1, 11), 200, '#ffe6c8', 6).visible_glossy = False; light((-3.5, 4.5, 6), 330, '#fff3e0', 3)
    light((4, 1, 4), 160, '#ffb070', 1.2, size_y=4)
    light((0, -5, 3), 120, '#ff5a20', 3)

def stem(pts, r=.05): return tube(mat('#5b7d1c', rough=.4, color2='#8a5a1c', grad=(-.2, 1)), pts, r, radii=[1.1] + [.8] * (len(pts) - 2) + [1.5])
def leafy(**k): return leaf(mat('#3fa326', rough=.3, coat=.6, color2='#1c6b17', mix_scale=2), **k)

def cherry():
    m = mat('#d4061c', rough=.12, coat=1, sss=.15, color2='#8c0014', grad=(.5, -.8))
    def dent(p):
        d = math.hypot(p.x, p.z); k = math.exp(-(d / .28) ** 2) if p.y > 0 else 0
        return (p.x * 1.04, p.y * .96 - k * .22, p.z)
    ball(m, .54, (-.44, -.42, 0), rot=(.25, 0, .15), deform=dent); ball(m, .54, (.46, -.52, .12), rot=(.25, 0, -.15), deform=dent)
    stem([(-.42, -.02, .05), (-.3, .45, .1), (.18, .92, 0)]); stem([(.46, -.12, .17), (.42, .4, .15), (.18, .92, 0)])
    leafy(length=.85, width=.3, loc=(.16, .88, .02), rot=(.2, .3, 1.75), curl=.12)

def lemon():
    m = mat('#ffd60f', rough=.28, coat=.6, sss=.2, bump=.12, bump_scale=14, color2='#ffb000', grad=(.5, -.8))
    f = lambda p: (p.x * (1.18 + .28 * abs(p.x / .78) ** 7), p.y * (1 - .35 * abs(p.x / .78) ** 6), p.z)
    ball(m, .72, (0, -.1, 0), rot=(.2, -.15, .5), deform=f)
    leafy(length=.85, width=.3, loc=(.62, .42, .1), rot=(.1, .2, 1.1), curl=.15)

def plum():
    m = mat('#7a1fb0', rough=.2, coat=.8, sss=.12, color2='#2e0a63', grad=(.6, -.8))
    def f(p):
        a = math.atan2(p.x, p.z); c = math.exp(-(a / .16) ** 2) * (1 if p.z > 0 else 0)
        s = 1 - .07 * c * (1 - abs(p.y / .8) ** 4); d = math.hypot(p.x, p.z); k = math.exp(-(d / .22) ** 2) if p.y > 0 else 0
        return (p.x * s * .95, p.y * 1.07 - k * .2, p.z * s)
    ball(m, .8, (0, -.16, 0), rot=(.35, .45, -.15), deform=f)
    stem([(.08, .55, .2), (.1, .8, .2), (.22, 1.02, .1)], .055)
    leafy(length=.8, width=.3, loc=(.16, .78, .15), rot=(.2, .2, 1.8), curl=.15); 

def melon():
    R, t, a = 1.12, .44, (-pi, 0)
    o = [ring(mat('#ff2337', rough=.25, coat=.6, sss=.2, color2='#ff5a5f', mix_scale=5, bump=.05, bump_scale=20), 0, R * .84, *a, t),
         ring(mat('#f4ffd6', rough=.35), R * .84, R * .91, *a, t), ring(mat('#23962f', rough=.2, coat=.8, color2='#0b4d14', mix_scale=6), R * .91, R, *a, t)]
    seed = mat('#1a0b06', rough=.15, coat=1)
    for r, k, g in ((.7, 5, .42), (.38, 3, .6)):
        for i in range(k):
            q = -pi + g + (pi - 2 * g) * i / (k - 1); o.append(ball(seed, .06, (r * cos(q), r * sin(q), t / 2), scale=(1, 1.7, .6), rot=(0, 0, q + pi / 2)))
    join_empty(o, (.05, .42, 0), (-.25, .3, .3))

def coal():
    rock(mat('#2b2624', rough=.5, color2='#4b423c', mix_scale=4, bump=.5, bump_scale=6), .72, .5, 4, 4, 1.5, flat=True, scale=(1.1, .85, .8), rot=(.3, .4, .2))
    rock(mat('#231f1e', rough=.5, color2='#403833', bump=.5, bump_scale=6), .36, .5, 9, 3, 1.5, flat=True, loc=(.62, -.45, .3))
    rock(mat('#ff5a10', glow='#ff3a00', glow_s=.7), .5, .4, 2, 3, loc=(.12, -.3, .1))

def bell():
    g = mat(**GOLD)
    prof = smooth_curve([(0, .78), (.2, .76), (.38, .6), (.46, .3), (.5, 0), (.6, -.3), (.8, -.5), (.86, -.58), (.82, -.64), (.7, -.62), (.5, -.55)])
    o = [lathe(g, prof, 128), lathe(mat('#d8252b', rough=.2, coat=1), smooth_curve([(.505, .02), (.535, .0), (.56, -.1), (.545, -.14)]), 128),
         ball(g, .2, (0, -.72, 0)), tube(g, [(.15 * cos(a), .9 + .15 * sin(a), 0) for a in [i * pi / 4 for i in range(8)]], .055, cyclic=True)]
    join_empty(o, (0, -.04, 0), (.3, 0, -.2), 1.03)

def seven():
    f1, f2 = mat('#ff5a00', glow='#ff4a00', glow_s=.8, rough=.5), mat('#ffc020', glow='#ffb000', glow_s=.8, rough=.5)
    for x, h, w, r in ((-.72, 1.25, .26, .2), (-.42, 1.7, .3, .08), (0, 1.95, .34, 0), (.42, 1.75, .3, -.06), (.74, 1.3, .26, -.2)):
        flame(f1, h, w, (x, -.95, -.5), .16 if x < .1 else -.16, r); flame(f2, h * .66, w * .62, (x, -.93, -.3), .14 if x < .1 else -.14, r)
    k = dict(align='CENTER', scale=(1.12, 1, 1))
    text('7', 'glut', mat(**GOLD), 2.75, .16, .05, .085, loc=(0, 0, .1), **k)
    text('7', 'glut', mat('#fff2d8', rough=.2, coat=1), 2.75, .2, .03, .03, loc=(0, 0, .18), **k)
    text('7', 'glut', mat('#f0121d', rough=.13, coat=1, color2='#a80010', grad=(.8, -.9)), 2.75, .24, .05, -.03, loc=(0, 0, .26), **k)

def banner(s, y=-.72, size=.62, col='#b3101c', w=1.08):
    prism(mat(**GOLD), [(-w, -.24), (w, -.24), (w + .02, .24), (-w - .02, .24)], .2, .06, loc=(0, y, .45))
    prism(mat(col, rough=.18, coat=1), [(-w + .06, -.18), (w - .06, -.18), (w - .05, .18), (-w + .05, .18)], .24, .04, loc=(0, y, .46))
    text(s, 'glut', mat('#fff3cf', rough=.2, metal=.3, glow='#ffdf9a', glow_s=.25), size, .03, .012, loc=(0, y, .62), scale=(1, .8, 1))

def joker():
    red, blk, g = mat('#e0101f', rough=.25, coat=.8), mat('#ffc21c', rough=.25, coat=.8, color2='#ff8a00', grad=(.6, -.6)), mat(**GOLD)
    def horn(m, pts, rad, z): tube(m, [(x, y, z) for x, y in pts], .4, radii=rad, res=10); x, y = pts[-1]; ball(g, .15, (x, y - .02, z))
    horn(red, [(-.38, -.3), (-.5, .25), (-.78, .5), (-.98, .1)], [1.05, .85, .5, .2], 0)
    horn(red, [(.38, -.3), (.5, .25), (.78, .5), (.98, .1)], [1.05, .85, .5, .2], 0)
    horn(blk, [(0, -.3), (0, .3), (.05, .7), (.02, .98)], [1.2, 1.0, .6, .25], .18)
    banner('JOKER', -.6, .5)

def star_():
    lava = mat('#ff7a00', glow='#ff5200', glow_s=.9, rough=.4)
    prism(mat(**GOLD), star(5, 1.12, .52), .26, .09, loc=(0, .1, 0))
    prism(lava, star(5, .84, .5), .36, .05, loc=(0, .1, 0))
    # raised facets
    pts = star(5, .74, .47); vs = [(x, y + .1, .19) for x, y in pts] + [(0, .1, .52)]
    obj(vs, [(i, (i + 1) % 10, 10) for i in range(10)], mat('#ffd23a', metal=.7, rough=.18, glow='#ff8a10', glow_s=.55), smooth=False)
    banner('BONUS', -.62, .47, '#2a0d08')

if __name__ == '__main__':
    run(dict(cherry=cherry, lemon=lemon, plum=plum, bell=bell, seven=seven, joker=joker, star=star_, blank=coal, melon=melon), 'glut', setup)
