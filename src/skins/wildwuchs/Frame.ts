import { Container, Sprite, TilingSprite } from 'pixi.js';
import { rng32 } from '../../core/index.ts';
import type { WildArt } from './art.ts';
import type { PlantKind } from './paint.ts';

interface Plant { s: Sprite; day: Sprite['texture']; night: Sprite['texture']; side: number; /** Height in rows. */ y: number; out: number; turn: number; size: number; /** How overgrown it has to be. */ need: number; k: number; v: number; seed: number }

/** Two trunks, a log and a plank. The more it grows, the more it is overgrown. (0, 0) is the lower left corner of the window. */
export class Frame {
  readonly back = new Container();
  readonly root = new Container();
  readonly sign: Sprite; readonly log: Sprite;
  private readonly posts: TilingSprite[] = [];
  private readonly plants: Plant[] = [];
  /** 0: tidy, 1: jungle. */
  wild = 0;
  night = false;
  private w = 1; private h = 1; private cw = 1; private rows = 1; private kick = 0;

  constructor(art: WildArt) {
    const rnd = rng32(23), r = (a: number, b: number) => a + rnd() * (b - a);
    for (let i = 0; i < 2; i++) { const p = new TilingSprite({ texture: art.trunk, width: 10, height: 10 }); p.anchor.set(0.5, 1); this.posts.push(p); }
    const front = new Container();
    const add = (kind: PlantKind, side: number, y: number, need: number, size: number, turn: number, out: number) => {
      const i = Math.floor(rnd() * 3), s = new Sprite(art.plants[kind][i]!); s.anchor.set(0.5, 0.97);
      (kind === 'flower' || kind === 'bud' || rnd() < 0.35 ? front : this.back).addChild(s);
      this.plants.push({ s, day: art.plants[kind][i]!, night: art.plants[kind][i + 3]!, side, y, out, turn, size, need, k: 0, v: 0, seed: rnd() * 9 });
    };
    // Every new row brings its own leaves, and what is there already gets thicker.
    for (let row = 0; row < 8; row++) for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
      const kind = (['leaf', 'monstera', 'fern', 'flower', 'curl'] as const)[(i + row) % 5]!;
      add(kind, side, row + r(0.1, 0.9), i < 2 ? 0 : r(0.08, 0.95), kind === 'flower' ? r(0.62, 0.95) : r(0.8, 1.3), side * r(0.5, 1.5), r(-0.05, 0.2));
    }
    // y above 90 sits on the plank, x as share of the width
    for (let i = 0; i < 12; i++) add(i % 3 === 1 ? 'flower' : i % 2 ? 'fern' : 'leaf', i < 6 ? -0.06 + i * 0.035 : 1.06 - (i - 6) * 0.035, 99, i % 4 === 0 ? 0 : r(0.1, 0.9), r(0.6, 0.95), (i < 6 ? -1 : 1) * r(-0.2, 0.9), 0);
    this.sign = new Sprite(art.sign); this.sign.anchor.set(0.5, 0);
    this.log = new Sprite(art.log); this.log.anchor.set(0.5, 1);
    this.root.addChild(...this.posts, this.log, this.sign, front);
  }
  get post(): number { return this.cw * 0.4; }
  layout(w: number, h: number, cw: number, rows: number, signH: number): void {
    this.w = w; this.h = h; this.cw = cw; this.rows = rows;
    this.posts.forEach((p, i) => { p.position.set(i ? w + this.post / 2 : -this.post / 2, 6); p.width = this.post; p.height = h + 12; p.tileScale.set(this.post / 96); p.tilePosition.y = p.height; });
    this.log.width = w + cw * 1.25; this.log.scale.y = (cw * 0.42) / this.log.texture.height;
    this.sign.position.set(w / 2, -cw * 0.05); this.sign.width = w + cw * 0.96; this.sign.scale.y = signH / this.sign.texture.height;
  }
  /** A stick hit the log. */
  bang(power: number): void { this.kick = Math.max(this.kick, power); }
  /** Upper side of the log. */
  get top(): number { return -this.h - this.cw * 0.34 + this.kick * 5; }

  tick(dt: number, t: number, calm: boolean): void {
    this.kick *= Math.exp(-dt * 14);
    this.log.position.set(this.w / 2, -this.h + this.cw * 0.06 + this.kick * 5);
    for (const p of this.plants) {
      const ground = p.y > 90, on = this.wild >= p.need && (ground || p.y < this.rows - 0.25);
      // a spring, so that new leaves shoot out too far and swing back
      p.v += ((on ? 1 : 0) - p.k) * 190 * dt - p.v * 11 * dt; p.k = Math.max(0, p.k + p.v * dt);
      p.s.visible = p.k > 0.02;
      if (!p.s.visible) continue;
      p.s.texture = this.night ? p.night : p.day;
      const size = ((this.cw * 0.92) / 200) * p.size * (0.72 + this.wild * 0.5);
      p.s.scale.set(size * p.k);
      p.s.rotation = p.turn + Math.sin(t * (1.3 + this.wild * 3) + p.seed) * (calm ? 0.02 : 0.05 + this.wild * 0.06) + p.v * 0.02;
      if (ground) p.s.position.set(this.w * p.side, this.sign.y + this.sign.height * 0.98); else p.s.position.set(p.side < 0 ? -this.post * (0.5 + p.out) : this.w + this.post * (0.5 + p.out), (-p.y * this.h) / Math.max(1, this.rows));
    }
  }
}
