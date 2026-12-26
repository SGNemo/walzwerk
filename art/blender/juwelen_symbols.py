from common import *

def setup():
    reset(160); camera(2.3)
    world('#141a3c', '#8fa4ff', '#e8efff', .9, '#ffffff', .04)
    light((-3, 4, 7), 520, '#ffffff', 1.6); light((3.5, 3, 5), 260, '#dfe6ff', .8, size_y=3); light((0, -5, 4), 200, '#ffd6f2', 2)
    light((0, 0, -6), 260, '#ffffff', 5)

poly = lambda n, turn=0, sx=1, sy=1: (lambda a: (sx * cos(a + turn) / 1, sy * sin(a + turn)), n)
def stone(outline, color, glow, tilt=(-.22, .16, 0), rim=None, **k):
    g = gem(gem_mat(color, glow, 1.62), cut(outline, **k), rot=tilt)
    return g

def sapphire():  # drop
    f = lambda a: (.78 * sin(a) * sin(a / 2) ** .85, .98 * cos(a) + .0)
    stone((f, 16), '#1f5bff', .22, table=.5)
def emerald():  # step cut
    c = .3; P = [(.72, .98 - c), (.72 - c, .98), (-.72 + c, .98), (-.72, .98 - c), (-.72, -.98 + c), (-.72 + c, -.98), (.72 - c, -.98), (.72, -.98 + c)]
    r = lambda s, z: [(x * s, y * (1 - (1 - s) * .74), z) for x, y in P]
    gem(gem_mat('#05c75a', .2, 1.6), r(.58, .34) + r(.8, .24) + r(1, .05) + r(1, -.05) + r(.66, -.4) + r(.25, -.62), rot=(-.22, .18, 0))
def amethyst(): stone(poly(6, pi / 6, .98, .98), '#a02cff', .25, table=.6)
def ruby():
    f = lambda a: tuple(.93 * math.copysign(abs(v) ** .62, v) for v in (cos(a), sin(a)))
    stone((f, 16), '#ff0f3f', .22, table=.56)
def diamond():
    setup_light = light((0, 3, 5), 300, '#bfe6ff', .5)
    stone(poly(16, 0, 1.06, 1.06), '#eef9ff', .05, ior=None) if 0 else gem(gem_mat('#f2fbff', .10, 2.1, deep='#9fdcff'), cut(poly(16, 0, 1.06, 1.06), table=.56), rot=(-.25, .18, 0))

PLAT = dict(color='#e9ecff', metal=1, rough=.12)
ROSE = dict(color='#ffd08a', metal=1, rough=.14)
def raw():
    rock(mat('#6d7196', rough=.55, color2='#474a70', mix_scale=3, bump=.35, bump_scale=5), .74, .45, 6, 4, 1.4, flat=True, rot=(.2, .5, .1))
    for x, y, r in ((.2, .2, -.4), (-.05, .3, .1), (.38, 0, -.9)):
        gem(gem_mat('#8f86d8', .15, 1.5), [(q * .13 * cos(k * pi / 3), h, q * .13 * sin(k * pi / 3)) for k in range(6) for q, h in ((1, 0), (1, .34), (.1, .52))], loc=(x, y, .5), rot=(.7, 0, r))

def joker():
    # opal-like disc in a platinum setting with the word across
    tor = [(1.0 + .09 * cos(a), .09 * sin(a)) for a in [k * pi / 8 for k in range(17)]]
    lathe(mat(**PLAT), tor, 128, rot=(pi / 2, 0, 0))
    for k in range(12):
        a = k * pi / 6; gem(gem_mat(['#ff3a7a', '#ffb52e', '#2fe08a', '#38a0ff'][k % 4], .5), cut(poly(8, 0, .13, .13)), loc=(cos(a), sin(a), .1), scale=1)
    m = mat('#ff5ad0', rough=.08, coat=1, metal=.45, glow_s=.18)
    n, l = m.node_tree.nodes, m.node_tree.links; tc = n.new('ShaderNodeTexCoord'); w = n.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = 1.6; w.inputs['Distortion'].default_value = 1.4
    r = n.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position, e[0].color = .3, rgb('#2a1a9c'); e[1].position, e[1].color = .72, rgb('#fff0b0')
    for p, c in ((.42, '#1fc7ff'), (.52, '#ff3fc0'), (.62, '#ff9a3a')): x = e.new(p); x.color = rgb(c)
    l.new(tc.outputs['Object'], w.inputs['Vector']); l.new(w.outputs[0], r.inputs[0]); b = next(x for x in n if x.type == 'BSDF_PRINCIPLED'); l.new(r.outputs[0], b.inputs['Base Color']); l.new(r.outputs[0], b.inputs['Emission Color'])
    ball(m, .94, scale=(1, 1, .32))
    text('JOKER', 'juwelen', mat('#1a1040', rough=.2, metal=.6), .5, .05, .045, .03, loc=(0, 0, .42)); text('JOKER', 'juwelen', mat('#ffffff', metal=.6, rough=.12, glow='#ffffff', glow_s=.3), .5, .1, .015, 0, loc=(0, 0, .46))

def star_():  # crown
    g = mat(**ROSE); n = 7
    vs, fs, N = [], [], 140
    for i in range(N):
        a = 2 * pi * i / N; pk = abs(((i * n / N) % 1) * 2 - 1) ** 1.3
        r0, r1 = .74, .74 + .24 * (.35 + pk * .75)
        for r, y in ((r0, -.42), (r1, -.05 + .72 * pk), (r1 - .05, -.05 + .72 * pk), (r0 - .06, -.42)): vs.append((r * sin(a), y, r * cos(a)))
    for i in range(N):
        a, b = i * 4, (i + 1) % N * 4
        for k in range(4): fs.append((a + k, b + k, b + (k + 1) % 4, a + (k + 1) % 4))
    o = [obj(vs, fs, g)]
    for y, r in ((-.44, .08), (-.2, .035)): o.append(lathe(g, [(.76 + (.06 if r < .05 else 0) + r * cos(t), y + r * sin(t)) for t in [k * pi / 6 for k in range(13)]], 96))
    for i in range(n):
        a = 2 * pi * i / n; rr = .74 + .24 * 1.1
        o.append(ball(mat('#fff4fb', rough=.08, coat=1), .085, (rr * sin(a), .72, rr * cos(a))))
        for d, c, s in ((0, '#ff1f5a', .17), (.5, '#2a7bff', .13)):
            q = 2 * pi * (i + d) / n; R = .86 + (.03 if d else .06); o.append(gem(gem_mat(c, .6), cut(poly(8, 0, s, s * 1.15)), loc=(R * sin(q), .06 if d == 0 else -.3, R * cos(q)), rot=(0, q, 0)))
    join_empty(o, (0, -.08, 0), (.42, .2, 0), 1.02)

if __name__ == '__main__':
    run(dict(sapphire=sapphire, emerald=emerald, amethyst=amethyst, ruby=ruby, diamond=diamond, joker=joker, star=star_, blank=raw), 'juwelen', setup)
