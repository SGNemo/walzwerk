import { Container, defaultFilterVert, Filter, Graphics, MeshPlane, Point, Sprite } from 'pixi.js';
import type { WildArt } from './art.ts';
import { INK_N } from './paint.ts';

/** Turns the greens and pinks of the painting into other colours and leaves ink, teeth and wood alone. */
const fragment = `
in vec2 vTextureCoord; out vec4 finalColor;
uniform sampler2D uTexture; uniform float uSkin; uniform float uMark; uniform float uHot;
vec3 hsv(vec3 c) { vec4 p = mix(vec4(c.bg, -1.0, 2.0 / 3.0), vec4(c.gb, 0.0, -1.0 / 3.0), step(c.b, c.g)); vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r)); float d = q.x - min(q.w, q.y); return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-6)), d / (q.x + 1e-6), q.x); }
vec3 rgb(vec3 c) { vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0); return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y); }
void main() {
  vec4 t = texture(uTexture, vTextureCoord); vec3 c = hsv(t.rgb / max(t.a, 1e-4));
  float skin = smoothstep(0.13, 0.17, c.x) * (1.0 - smoothstep(0.42, 0.46, c.x)), mark = smoothstep(0.82, 0.86, c.x), v = c.z;
  vec3 s = vec3(fract(uSkin + (c.x - 0.222) * 0.45), min(1.0, c.y * (1.0 + 0.25 * uHot)), min(1.0, v * (1.0 + 0.25 * uHot)));
  vec3 m = vec3(fract(uMark + (c.x - 0.905) * 0.5), c.y, min(1.0, v * (1.0 + 0.1 * uHot)));
  vec3 o = mix(mix(c, s, skin), m, mark);
  finalColor = vec4(rgb(o) * t.a, t.a);
}`;
/** Hue of skin and marks from calm to completely gone. */
const SKIN = [0.222, 0.17, 0.115, 0.045, -0.08], MARK = [0.905, 0.94, 0.86, 0.76, 0.5];
const along = (list: readonly number[], x: number): number => { const p = Math.min(0.9999, Math.max(0, x)) * (list.length - 1), i = Math.floor(p); return list[i]! + (list[i + 1]! - list[i]!) * (p - i); };
const near = (from: number, to: number, dt: number, speed: number) => from + (to - from) * Math.min(1, dt * speed);
const smooth = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const INK = { color: INK_N, cap: 'round', join: 'round' } as const;

/** Places in the painting, in its pixels (1024 × 1536). */
const FEET = { x: 530, y: 1395 }, NECK = { x: 500, y: 800 }, TAIL = { x: 800, y: 1175 }, SHOULDER = [{ x: 378, y: 850 }, { x: 735, y: 850 }] as const, EYE = [{ x: 325, y: 525, rx: 43, ry: 62 }, { x: 577, y: 537, rx: 79, ry: 79 }] as const, MOUTH = { x: 468, y: 648 };
/** His pixels per pixel of the painting: he is about 430 high. */
const U = 0.328, NX = 21, NY = 31;

/**
 * The hero: the chosen painting, cut into body and arms. He stands on y = 0.
 * `mad` from 0 to 1 is how far he has lost it: colour, eyes, mouth, speed.
 */
export class Chameleon {
  readonly root = new Container();
  /** Called whenever he stamps or strikes, with the place in his own pixels. */
  onHit: (x: number, power: number) => void = () => {};
  mad = 0;
  calm = false;
  /** Holds his breath and stares. */
  tense = false;
  /** Where he looks, in his own pixels. */
  look: { x: number; y: number } | null = null;
  /** Mouth stays wide open for the tongue. */
  tongue = false;
  private shown = 0; private cheering = 0; private jump = 0; private gulping = 0; private beat = 0; private last = [0, 0]; private open = 0; private wide = 0; private fear = 0;
  private readonly pic = new Container(); private readonly behind = new Container(); private readonly face = new Container(); private readonly before = new Container();
  private readonly body: MeshPlane; private readonly rest: Float32Array; private readonly at: { x: number; y: number };
  private readonly arms: [Sprite, Sprite]; private readonly balls = [new Graphics(), new Graphics()] as const; private readonly mouth = new Graphics();
  private readonly paint: Filter; private readonly colours: { uSkin: number; uMark: number; uHot: number };
  private readonly pupil = [{ x: 0, y: 0 }, { x: 0, y: 0 }]; private glance = { x: 0, y: 0, t: 0 };

  constructor(art: WildArt) {
    const { figure, places } = art, box = places.figur!;
    this.pic.scale.set(U); this.pic.pivot.set(FEET.x, FEET.y);
    this.body = new MeshPlane({ texture: figure.figur, verticesX: NX, verticesY: NY });
    const k = (box[2]! - box[0]!) / figure.figur.width; this.at = { x: box[0]!, y: box[1]! };
    this.rest = this.body.geometry.positions.slice().map((v, i) => v * k + (i % 2 ? this.at.y : this.at.x));
    this.arms = [0, 1].map((s) => { const name = s ? 'arm-r' : 'arm-l', b = places[name]!, p = new Sprite(figure[name]), f = (b[2]! - b[0]!) / p.texture.width, o = SHOULDER[s]!; p.scale.set(f); p.pivot.set((o.x - b[0]!) / f, (o.y - b[1]!) / f); p.position.set(o.x, o.y); return p; }) as [Sprite, Sprite];
    this.behind.addChild(this.arms[0], this.body); this.before.addChild(this.arms[1]);
    this.face.pivot.set(NECK.x, NECK.y); this.balls.forEach((b, i) => { b.position.set(EYE[i]!.x, EYE[i]!.y); }); this.mouth.position.set(MOUTH.x, MOUTH.y);
    this.face.addChild(this.mouth, ...this.balls);
    this.pic.addChild(this.behind, this.face, this.before);
    this.root.addChild(this.pic);
    this.paint = Filter.from({ gl: { vertex: defaultFilterVert, fragment }, resources: { hues: { uSkin: { value: SKIN[0], type: 'f32' }, uMark: { value: MARK[0], type: 'f32' }, uHot: { value: 0, type: 'f32' } } } });
    this.paint.resolution = 'inherit'; this.paint.antialias = 'inherit'; this.paint.padding = 2;
    this.colours = (this.paint.resources as { hues: { uniforms: { uSkin: number; uMark: number; uHot: number } } }).hues.uniforms;
  }
  /** Middle of the mouth, seen from `to`. */
  mouthIn(to: Container): Point { return to.toLocal(new Point(MOUTH.x, MOUTH.y + 40), this.face); }
  hop(power = 1): void { this.jump = Math.max(this.jump, power); }
  cheer(seconds: number): void { this.cheering = Math.max(this.cheering, seconds); }
  settle(): void { this.cheering = 0; }
  gulp(): void { this.gulping = 1; }

  tick(dt: number, t: number): void {
    const still = this.calm ? 0.25 : 1, cheer = this.cheering > 0;
    this.cheering = Math.max(0, this.cheering - dt); this.jump = Math.max(0, this.jump - dt * 2.4); this.gulping = Math.max(0, this.gulping - dt * 2.6);
    this.shown = near(this.shown, cheer ? Math.max(0.6, this.mad) : this.mad, dt, 6); this.wide = near(this.wide, cheer ? 1 : 0, dt, 12); this.fear = near(this.fear, this.tense ? 1 : 0, dt, 9);
    const m = this.shown, { wide, fear } = this, gone = m > 0.96 && !this.calm;
    const c = this.colours; c.uSkin = gone ? (t * 0.7) % 1 : along(SKIN, m) + 1; c.uMark = gone ? (t * 0.7 + 0.45) % 1 : along(MARK, m); c.uHot = m;
    const on = m > 0.01; if (on !== !!this.behind.filters?.length) this.behind.filters = this.before.filters = on ? [this.paint] : [];

    // slow taps when calm, a storm when mad
    const rate = (2 + m * 12 + wide * 6) * (1 - fear), force = Math.min(1.25, 0.1 + m * 0.85 + wide * 0.45) * (1 - fear) * (this.calm ? 0.4 : 1);
    this.beat += dt * rate;
    const lift = [0, 1].map((s) => Math.abs(Math.sin(this.beat + s * Math.PI * 0.5)));
    for (const s of [0, 1]) { const n = Math.floor((this.beat + s * Math.PI * 0.5) / Math.PI); if (n !== this.last[s]) { this.last[s] = n; if (!this.tense && wide < 0.5) this.onHit(s ? 95 : -85, force); } }

    const leap = (Math.sin(Math.min(1, this.jump) * Math.PI) * 62 * Math.min(1.4, 0.5 + this.jump * 0.5) + wide * Math.abs(Math.sin(t * 9)) * 30 + (1 - lift[0]!) * m * 9) * still, shiver = (m ** 2 * 3 + fear * 2) * still;
    const squash = 1 + 0.012 * Math.sin(t * 2.4) + (0.045 * m * Math.sin(this.beat * 2) - 0.07 * Math.sin(Math.min(1, this.jump) * 6.28)) * still;
    this.pic.position.set(Math.sin(t * 61) * shiver, -leap); this.pic.scale.set(U * (2 - squash) * (1 + 0.05 * Math.sin(this.gulping * Math.PI)), U * squash);
    this.pic.rotation = Math.sin(this.beat * 0.5) * m * 0.05 * still;

    // arms swing outwards from the shoulder, so the sticks never cover the face
    const swing = 0.03 + force * 0.62;
    this.arms[0].rotation = 0.1 - lift[0]! * swing - fear * 0.05 + 0.03 * Math.sin(t * 1.7); this.arms[1].rotation = -0.06 + lift[1]! * swing + fear * 0.05 + 0.03 * Math.sin(t * 1.9 + 1);
    const nod = (Math.sin(t * 1.3) * 0.02 + Math.sin(this.beat) * (0.012 + m * 0.085)) * still * (1 - fear), dx = Math.sin(this.beat) * m * 14 * still, dy = (Math.sin(this.beat * 2) * (3 + m * 22) - fear * 20) * still;
    this.bend(t, m, nod, dx, dy, still);
    this.face.position.set(NECK.x + dx, NECK.y + dy); this.face.rotation = nod;
    this.drawEyes(t, dt, m); this.drawMouth(dt, m);
  }
  /** Head, leaves and tail of the painting move, the feet stay. */
  private bend(t: number, m: number, nod: number, dx: number, dy: number, still: number): void {
    const g = this.body.geometry, p = g.positions, r = this.rest, cos = Math.cos(nod), sin = Math.sin(nod), wag = (0.13 + m * 0.3) * Math.sin(t * (1.6 + m * 9)) * still;
    for (let i = 0; i < p.length; i += 2) {
      let x = r[i]!, y = r[i + 1]!;
      const h = 1 - smooth(735, 850, y), leaf = Math.max(0, (445 - y) / 330), tail = smooth(0, 260, Math.hypot(x - TAIL.x, y - TAIL.y)) * smooth(770, 860, x) * smooth(930, 980, y);
      if (h) {
        const X = x - NECK.x, Y = y - NECK.y; x += h * (NECK.x + X * cos - Y * sin + dx - x); y += h * (NECK.y + X * sin + Y * cos + dy - y);
        if (leaf) { x += leaf * (26 + m * 50) * Math.sin(t * (2 + m * 12) - leaf * 2.2 + r[i]! * 0.006) * still; y -= leaf * (m * 60 + this.fear * 45 + this.wide * 40); }
      }
      if (tail) { const a = wag * tail, X = x - TAIL.x, Y = y - TAIL.y; x = TAIL.x + X * Math.cos(a) - Y * Math.sin(a); y = TAIL.y + X * Math.sin(a) + Y * Math.cos(a); }
      p[i] = x; p[i + 1] = y;
    }
    g.getBuffer('aPosition').update();
  }
  private drawEyes(t: number, dt: number, m: number): void {
    // Every eye wanders on its own, unless there is something to see.
    if ((this.glance.t -= dt) < 0) this.glance = { x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, t: 0.3 + Math.random() * (1.8 - m) };
    const pop = Math.max(0, m - 0.2) * 0.42 + this.wide * 0.2 + this.fear * 0.28;
    for (const s of [0, 1]) {
      const g = this.balls[s]!.clear(), p = this.pupil[s]!, e = EYE[s]!, pulse = 1 + m * 0.05 * Math.sin(t * 23 + s * 2), rx = e.rx * (1 + pop) * pulse + (s ? 0 : pop * 34), ry = e.ry * (1 + pop) * pulse;
      let x = this.glance.x * (s ? 1 : -0.8), y = this.glance.y * (s ? 0.8 : -0.9);
      if (this.look) { const dx = this.look.x / U + FEET.x - e.x, dy = this.look.y / U + FEET.y - e.y, d = Math.hypot(dx, dy) || 1; x = dx / d; y = dy / d; }
      p.x = near(p.x, x, dt, 14); p.y = near(p.y, y, dt, 14);
      if (pop > 0.04) {
        g.ellipse(0, 0, rx, ry).fill(0xffffff).stroke({ ...INK, width: 13 });
        if (m > 0.5) for (let i = 0; i < 6; i++) { const a = i * 1.05 + s; g.moveTo(Math.cos(a) * rx * 0.9, Math.sin(a) * ry * 0.9).lineTo(Math.cos(a + 0.2) * rx * 0.62, Math.sin(a + 0.2) * ry * 0.62).stroke({ width: 6, color: 0xff3d5a, cap: 'round' }); }
      }
      if (this.wide > 0.5 || m > 0.97) { for (let i = 0; i < 32; i++) { const a = i * 0.5 - t * 13 * (s ? 1 : -1), k = (i / 32) * 0.8; if (i) g.lineTo(Math.cos(a) * k * rx, Math.sin(a) * k * ry); else g.moveTo(0, 0); } g.stroke({ ...INK, width: 11 }); }
      else { const r = (s ? 27 : 21) * (1 - m * 0.4 - this.fear * 0.5); g.circle(p.x * (rx - r - 12), p.y * (ry - r - 12), r).fill(INK_N).circle(p.x * (rx - r - 12) - r * 0.3, p.y * (ry - r - 12) - r * 0.35, r * 0.3).fill(0xffffff); }
    }
  }
  /** Closed, the painted grin shows. Open, the jaw drops over it. */
  private drawMouth(dt: number, m: number): void {
    const want = this.tongue ? 0.75 : Math.max(m > 0.3 ? (m - 0.2) * 0.75 + m * 0.16 * Math.sin(this.beat * 2) : 0, this.wide * 0.95) * (1 - this.fear);
    this.open = near(this.open, want, dt, 16);
    const g = this.mouth.clear(), o = this.open; g.visible = o > 0.07;
    if (!g.visible) return;
    const w = 163, low = 62 + o * 235, top = (u: number) => -14 + 26 * 4 * u * (1 - u) + u * 10;
    const lip = () => g.moveTo(-w, -14).quadraticCurveTo(0, 42, w, -4).bezierCurveTo(w * 0.94, low * 0.8, w * 0.5, low, 0, low).bezierCurveTo(-w * 0.5, low, -w * 0.94, low * 0.8, -w, -14).closePath();
    lip().fill(0x5c0c2a);
    g.ellipse(0, low - 14 - o * 24, w * 0.5, 12 + o * 44).fill(0xff5f8a); if (o > 0.4) g.moveTo(0, low - 20 - o * 50).lineTo(0, low - 26).stroke({ color: 0xc93366, width: 8, cap: 'round' });
    const n = 8;
    for (let i = 1; i < n - 1; i++) { const u = i / n, v = (i + 1) / n, l = 34 + o * 16 + (i === 5 ? 16 : 0), a = -w + 2 * w * u, b = -w + 2 * w * v; g.poly([a, top(u), b, top(v), b - (i === 5 ? 13 : 4), top(v) + l, a + (i === 5 ? 9 : 4), top(u) + l]).fill(0xffffff).stroke({ ...INK, width: 7 }); }
    if (o > 0.35) for (const i of [2, 3, 4, 5]) { const a = -w * 0.6 + (i - 1.5) * w * 0.3; g.poly([a - 20, low - 12, a + 20, low - 12, a + 15, low - 38, a - 15, low - 38]).fill(0xffffff).stroke({ ...INK, width: 7 }); }
    lip().stroke({ ...INK, width: 14 });
  }
}
