"""Cabinet for 3, 4 and 5 reels. Units: one cell is 1 wide and CELL_H high, the window starts at (0, 0) at its lower left.
Writes the layout that the game needs next to the pictures."""
from common import *
import json
CELL_H, SIDE, TOP, BOTTOM, PX = 1.16, .32, 1.42, .92, 240
ROWS = 3

def cabinet(cols):
    s = reset(40); s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'AgX - Medium High Contrast' if 0 else 'None'
    W, H = cols, ROWS * CELL_H; mid0 = W / 2
    x0, x1, y0, y1 = -SIDE, W + SIDE, -BOTTOM, H + TOP
    w, h = x1 - x0 + .12, y1 - y0 + .12
    camera(max(w, h), ((x0 + x1) / 2, (y0 + y1) / 2, 14))
    world('#1d0a05', '#ffb070', '#fff0dc', .55, '#ffffff', .12)
    light((-2, H + 5, 7), 900, '#fff0dc', 4, (W / 2, H / 2, 0)); light((W + 5, H, 4), 420, '#ff9a50', 2, (W / 2, H / 2, 0), 5); light((-5, 0, 4), 260, '#ff6a28', 2, (W / 2, H / 2, 0), 5)
    light((mid0, H + 1, 13), 190, '#ffe2b8', 7, (mid0, H, 0)).visible_glossy = False; light((W / 2, -5, 4), 260, '#ff4a10', 4, (W / 2, 0, 0))
    red = mat('#8e0a12', rough=.22, coat=1, bump=.03, bump_scale=30); iron = mat('#2b2422', metal=.9, rough=.42, bump=.15, bump_scale=9)
    gold = mat('#ffc24a', metal=1, rough=.2); dark = mat('#120807', rough=.3, coat=.6); hot = mat('#ff7a1a', glow='#ff5a08', glow_s=1.3)
    # body with arched top
    sh = H + .5; mid = W / 2; arch = [(x1, y0 + .25), (x1, sh)]
    n = 40; half = (x1 - x0) / 2; rise = TOP - .5
    arch += [(mid + half * cos(pi * k / n), sh + rise * sin(pi * k / n) ** .62) for k in range(1, n)] + [(x0, sh), (x0, y0 + .25), (x0 + .2, y0), (x1 - .2, y0)]
    win = rrect(0, 0, W, H, .07); disp = rrect(mid - min(1.25, W * .33), -.74, mid + min(1.25, W * .33), -.24, .1)
    plate(red, [arch, win, disp], .5, .05); loop(gold, arch, .055, .2)
    loop(gold, rrect(-.05, -.05, W + .05, H + .05, .1), .055, .3); loop(iron, rrect(-.13, -.13, W + .13, H + .13, .14), .045, .27)
    loop(gold, rrect(disp[18][0] - .03, -.77, disp[0][0] + .03, -.21, .12), .035, .28)
    prism(dark, rrect(mid - 1.4, -.8, mid + 1.4, -.2, .1), .05, .0, (0, 0, -.3))
    # glowing glass columns on both sides
    for x in (-.225, W + .225):
        tube(mat('#ff6a10', glow='#ff6a10', glow_s=1.15), [(x, .28, .3), (x, H / 2, .3), (x, H - .28, .3)], .045)
        for y in (.2, H / 2, H - .2): prism(gold, rrect(x - .08, y - .07, x + .08, y + .07, .03), .25, .02, (0, 0, .3))
    # dividers between the reels
    for c in range(1, cols): prism(iron, [(c - .018, -.02), (c + .018, -.02), (c + .018, H + .02), (c - .018, H + .02)], .3, .01, (0, 0, 0))
    # sign
    sw = min(W * .44, 1.75); sign = rrect(mid - sw, H + .24, mid + sw, H + 1.14, .16)
    plate(iron, [sign], .25, .05, (0, 0, .28)); loop(gold, sign, .05, .42); plate(dark, [rrect(mid - sw + .08, H + .32, mid + sw - .08, H + 1.06, .12)], .1, .02, (0, 0, .4))
    size = .98 if cols > 3 else .82
    text('GLUT', 'glut', mat('#ff6a00', glow='#ff5208', glow_s=1.25), size, .02, .02, .06, (mid, H + .68, .5), spacing=1.12)
    text('GLUT', 'glut', mat('#ffe48a', metal=.35, rough=.2, coat=1, color2='#ff9d1e', grad=(.32, -.32), glow='#ffb030', glow_s=.12), size, .1, .03, -.012, (mid, H + .68, .6), spacing=1.12)
    # vents with the furnace behind
    for sx in (-1, 1):
        cx = mid + sx * (min(1.25, W * .33) + (W / 2 + SIDE - min(1.25, W * .33)) / 2)
        r = min(.36, (W / 2 + SIDE - min(1.25, W * .33)) / 2 - .1)
        if r > .1:
            for k in range(4): prism(hot, rrect(cx - r, -.72 + k * .145, cx + r, -.65 + k * .145, .03), .1, .01, (0, 0, .28))
            loop(gold, rrect(cx - r - .07, -.79, cx + r + .07, -.18, .08), .025, .32)
    # rivets
    for x in (x0 + .13, x1 - .13):
        for y in (H + .32, -.42): ball(gold, .055, (x, y, .3), (1, 1, .6))
    # bulbs along the arch
    bulbs, m = [], 11 if cols == 5 else 9 if cols == 4 else 7
    for k in range(m):
        a = pi * (k + .5) / m; hx, hy = half - .17, rise - .15
        x, y = mid + hx * cos(a), sh + hy * sin(a) ** .62 + .02
        lathe(gold, [(.085, 0), (.085, .05), (.06, .06)], 24, (x, y, .24), (pi / 2, 0, 0)); ball(mat('#ffdf9a', rough=.08, coat=1, glow='#ffb040', glow_s=.6), .062, (x, y, .3)); bulbs.append([round(x - x0 + .06, 3), round(y1 + .06 - y, 3)])
    render(f'glut/frame{cols}', round(w * PX), round(h * PX))
    return dict(w=round(w, 3), h=round(h, 3), x=round(-x0 + .06, 3), y=round(y1 + .06 - H, 3), cols=cols, rows=ROWS, cellH=CELL_H, display=[round(mid - x0 + .06, 3), round(y1 + .06 + .49, 3), round(2 * min(1.25, W * .33), 3), .5], bulbs=bulbs)

if __name__ == '__main__':
    want = only() or ['3', '4', '5']; f = os.path.join(RAW, 'glut', 'frame.json')
    data = json.load(open(f)) if os.path.exists(f) else {}
    for c in want: data[c] = cabinet(int(c))
    json.dump(data, open(f, 'w'))
