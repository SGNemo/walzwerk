"""Helpers for building and rendering models with Blender's Python module (pip install bpy).
Everything faces +Z, the camera looks down on it, up is +Y. One symbol fills about -1..1."""
import math, os, random, sys, time
import bpy, bmesh
from mathutils import Vector, Matrix, Euler, noise

HERE = os.path.dirname(os.path.abspath(__file__))
SKINS = os.path.normpath(os.path.join(HERE, '..', '..', 'src', 'skins'))
RAW = os.environ.get('RAW', '/tmp/walzwerk-raw')
FONTS = os.environ.get('FONTS', os.path.join(RAW, 'fonts'))
pi, sin, cos = math.pi, math.sin, math.cos


def rgb(h):
    """#rrggbb to linear colour."""
    h = h.lstrip('#')
    f = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1,)


def reset(samples=96):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    c = s.cycles
    c.samples = int(os.environ.get('SAMPLES', samples)); c.use_denoising = True; c.use_adaptive_sampling = True
    c.max_bounces = 14; c.transmission_bounces = 12; c.sample_clamp_indirect = 8; c.caustics_refractive = True; c.seed = 3
    s.render.film_transparent = True
    s.view_settings.view_transform = 'Khronos PBR Neutral'
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    return s


def world(bottom, mid, top, strength=1.0, band=None, soft=.05):
    """Gradient surroundings, so that metal and glass have something to mirror. band: bright strip at the horizon."""
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w
    w.use_nodes = True
    n, l = w.node_tree.nodes, w.node_tree.links
    n.clear()
    tc, sep, mp, ramp = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeMapRange'), n.new('ShaderNodeValToRGB')
    bg, out = n.new('ShaderNodeBackground'), n.new('ShaderNodeOutputWorld')
    mp.inputs['From Min'].default_value = -1
    l.new(tc.outputs['Generated'], sep.inputs[0]); l.new(sep.outputs['Y'], mp.inputs['Value'])
    l.new(mp.outputs[0], ramp.inputs[0]); l.new(ramp.outputs[0], bg.inputs[0]); l.new(bg.outputs[0], out.inputs[0])
    bg.inputs[1].default_value = strength
    e = ramp.color_ramp.elements
    stops = [(0, bottom), (.5 - soft, bottom), (.5 + soft * .6, band or mid), (.5 + soft * 2, mid), (1, top)]
    e[0].position, e[0].color = 0, rgb(bottom); e[1].position, e[1].color = 1, rgb(top)
    for p, c in stops[1:-1]:
        x = e.new(p); x.color = rgb(c)


def light(loc, energy, color='#ffffff', size=3, target=(0, 0, 0), size_y=None, kind='AREA', camera=False):
    d = bpy.data.lights.new('l', kind); d.energy = energy; d.color = rgb(color)[:3]
    if kind == 'AREA':
        d.size = size
        if size_y: d.shape = 'RECTANGLE'; d.size_y = size_y
    elif kind == 'POINT': d.shadow_soft_size = size
    o = bpy.data.objects.new('l', d); bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = camera
    return o


def camera(scale=2.3, loc=(0, 0, 12), look=None, lens=None):
    d = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', d); bpy.context.collection.objects.link(o)
    if lens: d.lens = lens
    else: d.type = 'ORTHO'; d.ortho_scale = scale
    o.location = loc
    if look is not None: o.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = o
    return o


def render(path, w, h=None, samples=None):
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h or w, 100
    if samples: s.cycles.samples = int(os.environ.get('SAMPLES', samples))
    s.render.filepath = os.path.join(RAW, path + '.png')
    t = time.time(); bpy.ops.render.render(write_still=True)
    print(f'>> {path} {time.time() - t:.1f}s', flush=True)


# ---------- materials ----------
def mat(color='#ffffff', metal=0, rough=.35, glass=0, ior=1.5, coat=0, glow=None, glow_s=0, sss=0, bump=0, bump_scale=8, color2=None, mix_scale=3, stretch=None, mix_pos=(.35, .65), grad=None, alpha=1, voronoi=False):
    """color2: second colour mixed in by noise. grad: (y0, y1), blend color to color2 along the object's Y axis instead."""
    m = bpy.data.materials.new('m'); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = next(x for x in n if x.type == 'BSDF_PRINCIPLED'); i = b.inputs
    i['Base Color'].default_value = rgb(color); i['Metallic'].default_value = metal; i['Roughness'].default_value = rough
    i['Transmission Weight'].default_value = glass; i['IOR'].default_value = ior; i['Coat Weight'].default_value = coat; i['Coat Roughness'].default_value = .06
    i['Alpha'].default_value = alpha
    if sss: i['Subsurface Weight'].default_value = sss; i['Subsurface Radius'].default_value = (.3, .15, .1); i['Subsurface Scale'].default_value = .5
    if glow or glow_s: i['Emission Color'].default_value = rgb(glow or color); i['Emission Strength'].default_value = glow_s or 1
    tc = n.new('ShaderNodeTexCoord'); src = tc.outputs['Object']
    if stretch:
        mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; l.new(src, mp.inputs[0]); src = mp.outputs[0]
    def tex(scale, detail=6):
        if voronoi:
            t = n.new('ShaderNodeTexVoronoi'); t.inputs['Scale'].default_value = scale; l.new(src, t.inputs['Vector']); return t.outputs['Distance']
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = detail; l.new(src, t.inputs['Vector']); return t.outputs[0]
    if color2:
        r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = rgb(color); r.color_ramp.elements[1].color = rgb(color2)
        r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = (0, 1) if grad else mix_pos
        if grad:
            s, mr = n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeMapRange')
            l.new(tc.outputs['Object'], s.inputs[0]); l.new(s.outputs['Y'], mr.inputs['Value'])
            mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = grad; l.new(mr.outputs[0], r.inputs[0])
        else: l.new(tex(mix_scale), r.inputs[0])
        l.new(r.outputs[0], i['Base Color'])
        if glow_s and not glow: l.new(r.outputs[0], i['Emission Color'])
    if bump:
        bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .1
        l.new(tex(bump_scale), bp.inputs['Height']); l.new(bp.outputs[0], i['Normal'])
    return m


def gem_mat(color, glow=.25, ior=1.7, rough=0, deep=None):
    m = mat(color, glass=1, rough=rough, ior=ior, glow=deep or color, glow_s=glow)
    return m


# ---------- meshes ----------
def obj(verts, faces, material=None, smooth=True, sub=0, loc=(0, 0, 0), rot=(0, 0, 0), scale=1, bevel=0, solid=0):
    me = bpy.data.meshes.new('o'); me.from_pydata(verts, [], faces); me.validate(); me.update()
    return wrap(me, material, smooth, sub, loc, rot, scale, bevel, solid)


def wrap(me, material, smooth=True, sub=0, loc=(0, 0, 0), rot=(0, 0, 0), scale=1, bevel=0, solid=0):
    o = bpy.data.objects.new('o', me); bpy.context.collection.objects.link(o)
    if material: me.materials.append(material)
    o.location, o.rotation_euler = loc, rot
    o.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    if solid: x = o.modifiers.new('t', 'SOLIDIFY'); x.thickness = solid
    if bevel: x = o.modifiers.new('b', 'BEVEL'); x.width = bevel; x.segments = 4; x.limit_method = 'ANGLE'; x.angle_limit = .5
    if sub: x = o.modifiers.new('s', 'SUBSURF'); x.levels = x.render_levels = sub
    if smooth:
        for p in me.polygons: p.use_smooth = True
    return o


def from_bm(bm, material, **k):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('o'); bm.to_mesh(me); bm.free()
    return wrap(me, material, **k)


def ball(material, r=1, loc=(0, 0, 0), scale=1, rot=(0, 0, 0), deform=None, seg=64):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r)
    if deform:
        for v in bm.verts: v.co = Vector(deform(v.co))
    return from_bm(bm, material, loc=loc, scale=scale, rot=rot)


def lathe(material, profile, n=96, loc=(0, 0, 0), rot=(0, 0, 0), scale=1, sub=0, wave=None, smooth=True):
    """Turns (radius, height) points around the Y axis. wave(angle, y) scales the radius."""
    vs, fs = [], []
    for r, y in profile:
        for k in range(n):
            a = 2 * pi * k / n; q = r * (wave(a, y) if wave else 1)
            vs.append((q * cos(a), y, q * sin(a)))
    for j in range(len(profile) - 1):
        for k in range(n): fs.append((j * n + k, j * n + (k + 1) % n, (j + 1) * n + (k + 1) % n, (j + 1) * n + k))
    bm = bmesh.new(); me = bpy.data.meshes.new('t'); me.from_pydata(vs, [], fs); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    return from_bm(bm, material, loc=loc, rot=rot, scale=scale, sub=sub, smooth=smooth)


def smooth_curve(pts, n=8):
    """Catmull-Rom through the points, for lathe profiles."""
    out = []
    P = [pts[0]] + list(pts) + [pts[-1]]
    for i in range(1, len(P) - 2):
        a, b, c, d = (Vector(p) for p in P[i - 1:i + 3])
        for k in range(n):
            t = k / n
            out.append(tuple(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return out + [tuple(pts[-1])]


def tube(material, pts, r=.05, radii=None, res=6, cyclic=False, loc=(0, 0, 0), rot=(0, 0, 0), scale=1):
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = res; cu.use_fill_caps = True; cu.resolution_u = 10
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1); sp.use_cyclic_u = cyclic
    for i, (b, p) in enumerate(zip(sp.bezier_points, pts)):
        b.co = p; b.handle_left_type = b.handle_right_type = 'AUTO'; b.radius = radii[i] if radii else 1
    o = bpy.data.objects.new('c', cu); bpy.context.collection.objects.link(o); cu.materials.append(material)
    o.location, o.rotation_euler = loc, rot; o.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    return o


def leaf(material, length=1, width=.4, loc=(0, 0, 0), rot=(0, 0, 0), curl=.25, fold=.25, tip=1.0, wavy=0, seed=0, thick=.02, shape=None, scale=1):
    """A leaf from the origin along +Y."""
    nu, nv, vs, fs = 24, 10, [], []
    for i in range(nu + 1):
        t = i / nu
        w = width * (shape(t) if shape else (sin(pi * t ** .8) ** .9 * (1 - .25 * t * tip)))
        for j in range(nv + 1):
            s = j / nv * 2 - 1
            z = -abs(s) ** 1.5 * -fold * w + curl * sin(pi * t * .9) - curl * .8 * t * t + wavy * sin(t * 16 + seed + (1 if s > 0 else 0)) * abs(s) * width * .3
            z += .015 * math.cos((t * 9 - abs(s) * 2.2) * 2 * pi) * (1 - abs(s)) * width * 2
            vs.append((s * w, t * length, z))
    for i in range(nu):
        for j in range(nv):
            a = i * (nv + 1) + j; fs.append((a, a + 1, a + nv + 2, a + nv + 1))
    return obj(vs, fs, material, loc=loc, rot=rot, sub=1, solid=thick, scale=scale)


def prism(material, outline, depth=.3, bevel=.06, loc=(0, 0, 0), rot=(0, 0, 0), scale=1, smooth=False, sub=0):
    n = len(outline)
    vs = [(x, y, -depth / 2) for x, y in outline] + [(x, y, depth / 2) for x, y in outline]
    fs = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return obj(vs, fs, material, smooth=smooth, bevel=bevel, loc=loc, rot=rot, scale=scale, sub=sub)


def ring(material, r0, r1, a0, a1, depth=.3, n=48, bevel=.04, **k):
    """Part of a flat ring from angle a0 to a1; r0 = 0 gives a slice."""
    vs, fs = [], []
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n
        for r in (max(r0, 1e-3), r1):
            for z in (-depth / 2, depth / 2): vs.append((r * cos(a), r * sin(a), z))
    for i in range(n):
        a, b = i * 4, i * 4 + 4
        fs += [(a + 1, a + 3, b + 3, b + 1), (a, b, b + 2, a + 2), (a + 2, b + 2, b + 3, a + 3), (a, a + 1, b + 1, b)]
    fs += [(0, 2, 3, 1), (n * 4, n * 4 + 1, n * 4 + 3, n * 4 + 2)]
    return obj(vs, fs, material, smooth=False, bevel=bevel, **k)


def rock(material, r=1, rough=.35, seed=0, detail=5, freq=1.3, loc=(0, 0, 0), rot=(0, 0, 0), scale=1, flat=False):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=r)
    for v in bm.verts:
        q = v.co.normalized(); d = noise.noise(q * freq + Vector((seed, 3, 7))) + .4 * noise.noise(q * freq * 2.7 + Vector((seed, 9, 1)))
        if flat: d = round(d * 7) / 7 * .6 + d * .4
        v.co *= 1 + rough * d
    return from_bm(bm, material, loc=loc, rot=rot, scale=scale, smooth=not flat)


def flame(material, h=1, w=.4, loc=(0, 0, 0), lean=.2, rot=0, depth=.12):
    """One tongue of fire standing on loc."""
    n, L, R = 24, [], []
    for i in range(n + 1):
        t = i / n; half = w * (sin(pi * min(1, t * 1.15 + .12) ** .75) if t < .75 else sin(pi * (.75 * 1.15 + .12) ** .75) * ((1 - t) / .25) ** 1.2)
        x = lean * sin(t * pi * 1.4) * h * t
        L.append((x - half, t * h)); R.append((x + half, t * h))
    return prism(material, R + L[::-1][1:], depth, .03, loc=loc, rot=(0, 0, rot), smooth=True)


def star(n=5, r=1, inner=.45, turn=0):
    return [((r if i % 2 == 0 else r * inner) * sin(pi * i / n + turn), (r if i % 2 == 0 else r * inner) * cos(pi * i / n + turn)) for i in range(2 * n)]


def text(s, font, material, size=1, depth=.12, bevel=.03, grow=0, loc=(0, 0, 0), rot=(0, 0, 0), align='CENTER', res=5, spacing=1, scale=1):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.font = bpy.data.fonts.load(os.path.join(FONTS, font + '.ttf'), check_existing=True)
    cu.size = size; cu.extrude = depth; cu.bevel_depth = bevel; cu.bevel_resolution = res; cu.offset = grow; cu.align_x = align; cu.align_y = 'CENTER' if align == 'CENTER' else 'TOP_BASELINE'
    cu.space_character = spacing; cu.resolution_u = 12
    o = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(o); cu.materials.append(material); o.location, o.rotation_euler = loc, rot
    o.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    return o


def gem(material, rings, loc=(0, 0, 0), rot=(0, 0, 0), scale=1, bevel=.006, dissolve=.03):
    """Cut stone: the hull around rings of (x, y, z) points, neighbouring triangles in one plane become one facet."""
    bm = bmesh.new()
    for p in rings: bm.verts.new(p)
    r = bmesh.ops.convex_hull(bm, input=bm.verts)
    bmesh.ops.delete(bm, geom=list({g for g in r['geom_interior'] + r['geom_unused'] if isinstance(g, bmesh.types.BMVert)}), context='VERTS')
    bmesh.ops.dissolve_limit(bm, angle_limit=dissolve, verts=bm.verts, edges=bm.edges)
    return from_bm(bm, material, smooth=False, loc=loc, rot=rot, scale=scale, bevel=bevel)


def cut(outline, table=.55, crown=.32, pavilion=.75, mid=.82, girdle=.05, culet=.06):
    """Rings for gem() from an outline function angle -> (x, y), sampled at n facets: outline = (fn, n)."""
    f, n = outline
    ring = lambda s, z, o=0: [(f(2 * pi * (k + o) / n)[0] * s, f(2 * pi * (k + o) / n)[1] * s, z) for k in range(n)]
    return ring(table, crown) + ring(mid, crown * .62, .5) + ring(1, girdle) + ring(1, -girdle) + ring(.62, -pavilion * .45, .5) + ring(culet, -pavilion)


def join_empty(objs, loc=(0, 0, 0), rot=(0, 0, 0), scale=1):
    e = bpy.data.objects.new('e', None); bpy.context.collection.objects.link(e)
    for o in objs: o.parent = e
    e.location, e.rotation_euler = loc, rot; e.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    return e


def only():
    """Names given on the command line, or None for all."""
    a = [x for x in sys.argv[1:] if not x.startswith('-')]
    return a or None


def run(models, prefix, setup, size=288):
    want = only()
    for name, build in models.items():
        if want and name not in want: continue
        setup(); r = build() or {}
        render(f'{prefix}/{name}', r.get('w', size), r.get('h'))


def plate(material, outlines, depth=.2, bevel=.04, loc=(0, 0, 0), res=4):
    """Flat shape with holes: the first outline is the edge, all others are cut out."""
    cu = bpy.data.curves.new('p', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = depth / 2; cu.bevel_depth = bevel; cu.bevel_resolution = res; cu.offset = -bevel
    for pts in outlines:
        sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1); sp.use_cyclic_u = True
        for p, (x, y) in zip(sp.points, pts): p.co = (x, y, 0, 1)
    o = bpy.data.objects.new('p', cu); bpy.context.collection.objects.link(o); cu.materials.append(material); o.location = loc
    return o


def rrect(x0, y0, x1, y1, r=.1, n=8):
    out = []
    for cx, cy, a in ((x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180), (x1 - r, y0 + r, 270)):
        out += [(cx + r * cos(math.radians(a + 90 * k / n)), cy + r * sin(math.radians(a + 90 * k / n))) for k in range(n + 1)]
    return out


def loop(material, pts, r=.05, z=0):
    """Round bar along a closed outline."""
    cu = bpy.data.curves.new('l', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 5
    sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1); sp.use_cyclic_u = True
    for p, (x, y) in zip(sp.points, pts): p.co = (x, y, z, 1)
    o = bpy.data.objects.new('l', cu); bpy.context.collection.objects.link(o); cu.materials.append(material)
    return o


def size_of(o):
    bpy.context.view_layer.update(); return o.dimensions
