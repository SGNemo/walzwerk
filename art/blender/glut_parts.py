"""Words, digits, button, coin and the symbols that glut_symbols.py does not have."""
from common import *
import json

def lit():
    bpy.context.scene.view_settings.view_transform = 'Standard'; light((0, 2, 11), 230, '#ffe6c0', 6).visible_glossy = False
    world('#4a1c0c', '#ffc88a', '#fff4e6', .8, '#ffffff', .16)
    light((-3.5, 5, 6), 520, '#fff3e0', 3); light((5, 1, 4), 220, '#ffb070', 1.2, size_y=4); light((0, -5, 3), 200, '#ff5a20', 3)

def word(name, lines, size=1, faces=None):
    reset(32); lit(); h = len(lines) * .98 * size
    gold, face, ember = mat('#ffc64a', metal=1, rough=.17), faces or mat('#fff2b0', rough=.2, coat=1, color2='#ff9a14', grad=(.3, -.32)), mat('#7a0a08', rough=.25, coat=1)
    W = 0
    for i, s in enumerate(lines):
        y = h / 2 - (i + .5) * .98 * size
        a = text(s, 'glut', ember, size, .2, .05, .03, (0, y - .03, -.25), spacing=1.09); text(s, 'glut', gold, size, .14, .05, .008, (0, y, 0), spacing=1.09); text(s, 'glut', face, size, .19, .02, -.03, (0, y, .08), spacing=1.09)
        W = max(W, size_of(a).x)
    camera(max(W, h) + .16); render('glut/' + name, 1200 if W > h else round(1200 * W / h), round(1200 * (h + .16) / (W + .16)))

def digits():
    chars, px, adv = '0123456789.,€×+', 150, {}
    for ch in chars:
        reset(80); lit()
        gold = mat('#ffc64a', metal=1, rough=.17)
        a = text(ch, 'glut', mat('#7a0a08', rough=.25, coat=1), 1, .15, .05, .012, (0, 0, -.2)); text(ch, 'glut', gold, 1, .12, .035, .02, (0, 0, 0)); text(ch, 'glut', mat('#fff2b0', rough=.2, coat=1, color2='#ff9a14', grad=(.35, -.35)), 1, .16, .02, -.022, (0, 0, .06))
        for o in bpy.data.objects:
            if o.type == 'FONT': o.data.align_y = 'TOP_BASELINE'; o.location.y -= .36
        w = size_of(a).x + .04; adv[ch] = round(w, 3)
        camera(1.1); s = bpy.context.scene; bpy.context.scene.camera.data.sensor_fit = 'VERTICAL'
        render(f'glut/digit_{ord(ch)}', round(w * px), round(1.1 * px))
    json.dump(adv, open(os.path.join(RAW, 'glut', 'digits.json'), 'w'))

def button():
    for name, z in (('button', 0), ('button_down', -.14)):
        reset(64); lit(); camera(2.3)
        g = mat('#ffc64a', metal=1, rough=.2); ir = mat('#2b2422', metal=.9, rough=.4)
        lathe(ir, smooth_curve([(.86, -.1), (1.1, -.05), (1.12, .06), (1.0, .16), (.9, .1)]), 96, rot=(pi / 2, 0, 0)); lathe(g, smooth_curve([(.84, .0), (.9, .16), (.96, .18), (.98, .1)]), 96, rot=(pi / 2, 0, 0))
        lathe(mat('#e0121c', rough=.16, coat=1, sss=.1), smooth_curve([(0, .34 + z), (.35, .32 + z), (.66, .24 + z), (.8, .1 + z), (.82, -.1)]), 96, rot=(pi / 2, 0, 0))
        # round arrow
        pts = [(.4 * cos(a), .4 * sin(a), .38 + z) for a in [pi * (.5 - 1.55 * k / 14) for k in range(15)]]
        w = mat('#fff3d6', rough=.25, coat=1, glow='#ffe0a0', glow_s=.3); tube(w, pts, .075)
        e = pts[0]; prism(w, [(e[0] - .3, e[1]), (e[0] + .04, e[1] + .24), (e[0] + .04, e[1] - .24)], .1, .03, (0, 0, .4 + z))
        render('glut/' + name, 320)

def coin():
    for k in range(8):
        reset(48); lit(); camera(2.2); g = mat('#ffc23a', metal=1, rough=.22); d = mat('#c9781a', metal=1, rough=.35)
        o = [lathe(g, [(0, -.07), (.98, -.07), (1, -.05), (1, .05), (.98, .07), (.84, .07), (.82, .04), (0, .04)], 72, rot=(pi / 2, 0, 0))]
        for s in (0, pi):
            e = join_empty([flame(g, 1.15, .34, (0, -.55, .07), .15), flame(d, .6, .18, (0, -.5, .13), .1)], rot=(0, s, 0)); o.append(e)
        o.append(lathe(g, [(.82, -.04), (.84, -.07), (0, -.04)], 72, rot=(pi / 2, 0, 0)))
        join_empty(o, rot=(.15, pi * k / 8, .1)); render(f'glut/coin_{k}', 112)

GOLD = dict(color='#ffc640', metal=1, rough=.17)
def sym(build):
    def f(name): reset(); lit(); camera(2.3); build(); render('glut/' + name, 288)
    return f
def spark():
    c = mat('#ffe9a0', glow='#ffb020', glow_s=.6, rough=.3); m = mat('#ff8a10', glow='#ff5a00', glow_s=.8, rough=.3, metal=.3)
    def bolt(mm, R, r, z, turn=0): vs = [(x, y, z) for x, y in star(4, R, r, turn)] + [(0, 0, z + .4)]; obj(vs, [((i + 1) % 8, i, 8) for i in range(8)], mm, smooth=False)
    bolt(m, .7, .4, -.1, pi / 4); bolt(mat(**GOLD), 1.08, .24, 0); bolt(c, .8, .2, .12)
def fire():
    for m, s, z in ((mat('#e01508', rough=.2, coat=1, glow='#ff2000', glow_s=.35), 1, 0), (mat('#ff7a08', rough=.25, coat=.8, glow='#ff6a00', glow_s=.7), .7, .16), (mat('#ffdf50', rough=.3, glow='#ffc020', glow_s=.5), .42, .3)):
        y = -1.0 + (1 - s) * .12
        flame(m, 2.0 * s, .52 * s, (0, y, z), .16, 0, .2); flame(m, 1.35 * s, .36 * s, (-.42 * s, y + .02, z - .05), -.2, .2, .2); flame(m, 1.3 * s, .36 * s, (.44 * s, y + .02, z - .05), .2, -.2, .2)
def ash():
    for x, y, r, q in ((-.3, -.3, .5, 1), (.38, -.36, .46, 2), (.02, .06, .42, 3), (.62, -.6, .22, 4), (-.7, -.6, .22, 5)):
        rock(mat('#6a625e', rough=.95, color2='#3a3432', mix_scale=5, bump=.6, bump_scale=9), r, .35, q, 5, 1.8, (x, y, -.1 * q))

if __name__ == '__main__':
    w = only(); jobs = dict(gross=lambda: word('word_gross', ['GROSSER', 'GEWINN']), mega=lambda: word('word_mega', ['MEGA', 'GEWINN']), giga=lambda: word('word_giga', ['GIGANTISCH']), frei=lambda: word('word_frei', ['FREISPIELE']),
        digits=digits, button=button, coin=coin, b=lambda: sym(spark)('b'), d=lambda: sym(fire)('d'), st=lambda: sym(ash)('st'))
    for k, f in jobs.items():
        if not w or k in w: f()
