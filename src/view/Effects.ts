import { Container, Sprite, Text } from 'pixi.js';
import type { ColorSource } from 'pixi.js';
import { money } from './format.ts';
import { FONT } from './symbols.ts';
import type { EffectTextures } from './symbols.ts';

export interface Point { x: number; y: number }
interface Bit { s: Sprite; vx: number; vy: number; g: number; drag: number; t: number; life: number; size: number }
interface Coin { s: Sprite; from: Point; to: Point; bend: number; t: number; d: number; turn: number; done: () => void }
interface Float { text: Text; t: number; d: number }

const MAX_BITS = 520, MAX_COINS = 70, MAX_FLOATS = 14;

/** Everything that flies: sparks, coins, small numbers. */
export class Effects {
  readonly root = new Container();
  /** Below the reels. */
  readonly back = new Container();
  calm = false;
  private readonly tex: EffectTextures;
  private bits: Bit[] = [];
  private coins: Coin[] = [];
  private floats: Float[] = [];
  private pool: Sprite[] = [];
  private readonly light = new Container();
  private readonly solid = new Container();
  private readonly words = new Container();

  constructor(tex: EffectTextures) {
    this.tex = tex;
    this.light.blendMode = 'add';
    this.root.addChild(this.light, this.solid, this.words);
  }

  private sprite(): Sprite {
    const s = this.pool.pop() ?? new Sprite();
    s.anchor.set(0.5);
    s.alpha = 1;
    s.rotation = 0;
    s.tint = 0xffffff;
    s.scale.set(1);
    return s;
  }
  private bit(at: Point, color: ColorSource, o: { vx: number; vy: number; g?: number; drag?: number; life: number; size: number; coin?: boolean }): void {
    if (this.bits.length >= MAX_BITS) return;
    const s = this.sprite();
    s.texture = o.coin ? this.tex.coin : this.tex.spark;
    if (!o.coin) s.tint = color;
    s.position.set(at.x, at.y);
    (o.coin ? this.solid : this.light).addChild(s);
    this.bits.push({ s, vx: o.vx, vy: o.vy, g: o.g ?? 0, drag: o.drag ?? 0.05, t: 0, life: o.life, size: o.size });
  }

  burst(at: Point, color: ColorSource, n: number, power = 1): void {
    if (this.calm) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, v = (50 + Math.random() * 230) * power;
      this.bit(at, color, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 160, life: 0.35 + Math.random() * 0.5, size: 5 + Math.random() * 9 });
    }
  }

  /** Coins thrown up from below. */
  fountain(at: Point, width: number, height: number, n: number): void {
    if (this.calm) n = Math.ceil(n / 4);
    for (let i = 0; i < n; i++) {
      const up = Math.sqrt(2 * 900 * height) * (0.65 + Math.random() * 0.4);
      this.bit({ x: at.x + (Math.random() - 0.5) * width * 0.35, y: at.y + Math.random() * 60 }, 0, { vx: (Math.random() - 0.5) * width * 0.75, vy: -up, g: 900, drag: 0, life: 2.4, size: 15 + Math.random() * 14, coin: true });
    }
  }

  /** Glowing dust in the background, more of it when the machine runs hot. */
  dust(at: Point, color: ColorSource, up: number): void {
    if (this.calm) return;
    this.bit(at, color, { vx: (Math.random() - 0.5) * 24, vy: -up * (0.6 + Math.random()), g: 0, drag: 0, life: 1.6 + Math.random() * 1.8, size: 3 + Math.random() * 5 });
  }

  coin(from: Point, to: Point, delay: number, done: () => void): void {
    if (this.coins.length >= MAX_COINS) { done(); return; }
    const s = this.sprite();
    s.texture = this.tex.coin;
    s.visible = false;
    this.solid.addChild(s);
    this.coins.push({ s, from, to, bend: (Math.random() - 0.5) * 130, t: -delay, d: 0.42 + Math.random() * 0.12, turn: Math.random() * 6, done });
  }

  float(at: Point, text: string, color: ColorSource, size: number): void {
    if (this.floats.length >= MAX_FLOATS) return;
    const t = new Text({ text, style: { fontFamily: FONT, fontWeight: '700', fontSize: size, fill: color, stroke: { color: '#05070f', width: size * 0.2, join: 'round' } } });
    t.anchor.set(0.5);
    t.position.set(at.x, at.y);
    this.words.addChild(t);
    this.floats.push({ text: t, t: 0, d: 0.95 });
  }

  /** `dt` in seconds, `fast` is the chosen speed: whatever belongs to a spin keeps up with it. */
  update(dt: number, fast: number): void {
    this.bits = this.bits.filter((b) => {
      b.t += dt;
      if (b.t >= b.life) { this.drop(b.s); return false; }
      const k = b.t / b.life, slow = Math.pow(1 - b.drag, dt * 60);
      b.vx *= slow;
      b.vy = b.vy * slow + b.g * dt;
      b.s.x += b.vx * dt;
      b.s.y += b.vy * dt;
      const size = b.size / b.s.texture.width;
      if (b.s.texture === this.tex.coin) {
        b.s.scale.set(size * Math.cos(b.t * 9 + b.size), size);
        b.s.alpha = Math.min(1, (1 - k) * 5);
      } else {
        b.s.scale.set(size);
        b.s.alpha = Math.min(1, k * 8) * (1 - k);
      }
      return true;
    });
    this.coins = this.coins.filter((c) => {
      c.t += dt * Math.max(1, fast * 0.75);
      if (c.t < 0) return true;
      if (c.t >= c.d) { this.drop(c.s); c.done(); return false; }
      const k = c.t / c.d, e = k * k * (3 - 2 * k), arc = Math.sin(k * Math.PI), size = (0.34 + arc * 0.16);
      c.s.visible = true;
      c.s.position.set(c.from.x + (c.to.x - c.from.x) * e + arc * c.bend, c.from.y + (c.to.y - c.from.y) * e);
      c.s.scale.set(size * Math.cos(c.turn + c.t * 16), size);
      return true;
    });
    this.floats = this.floats.filter((f) => {
      f.t += dt * Math.max(1, fast * 0.75);
      if (f.t >= f.d) { f.text.destroy(); return false; }
      const k = f.t / f.d;
      f.text.y -= 34 * dt;
      f.text.alpha = k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35;
      f.text.scale.set(k < 0.14 ? 0.5 + (k / 0.14) * 0.65 : 1.15 - Math.min(0.15, k - 0.14));
      return true;
    });
  }

  private drop(s: Sprite): void {
    s.removeFromParent();
    s.visible = true;
    if (this.pool.length < MAX_BITS) this.pool.push(s); else s.destroy();
  }

  clear(): void {
    for (const b of this.bits) this.drop(b.s);
    for (const c of this.coins) { this.drop(c.s); c.done(); }
    for (const f of this.floats) f.text.destroy();
    this.bits = []; this.coins = []; this.floats = [];
  }
}

/** Large words in front of everything: turning rays, a title and an amount that counts up. */
export class Banner {
  readonly root = new Container();
  private readonly dim = new Sprite();
  private readonly rays = new Sprite();
  private readonly glow = new Sprite();
  private readonly title: Text;
  private readonly sum: Text;
  private t = 9;
  private d = 1;
  private amount = 0;
  private rank = 0;
  private width = 300;
  private height = 300;

  constructor(tex: EffectTextures) {
    const words = (size: number) => {
      const t = new Text({ text: '', style: { fontFamily: FONT, fontWeight: '700', fontSize: size, fill: '#ffffff', align: 'center', stroke: { color: '#05070f', width: size * 0.16, join: 'round' } } });
      t.anchor.set(0.5);
      return t;
    };
    this.title = words(44);
    this.sum = words(64);
    this.sum.style.fill = '#ffd35c';
    this.dim.texture = tex.glow;
    this.dim.tint = 0x000000;
    this.rays.texture = tex.rays;
    this.glow.texture = tex.glow;
    this.rays.blendMode = this.glow.blendMode = 'add';
    for (const s of [this.dim, this.rays, this.glow]) s.anchor.set(0.5);
    this.root.addChild(this.dim, this.glow, this.rays, this.title, this.sum);
    this.root.visible = false;
  }

  place(x: number, y: number, width: number, height: number): void {
    this.root.position.set(x, y);
    this.width = width;
    this.height = height;
  }

  show(title: string, color: string, o: { amount?: number; rank?: number; seconds?: number } = {}): void {
    const rank = o.rank ?? 0;
    if (this.t < this.d * 0.6 && this.rank > rank) return;
    this.title.text = title;
    this.title.style.fill = color;
    this.amount = o.amount ?? 0;
    this.sum.visible = this.amount > 0;
    this.sum.text = '+' + money(this.amount); // full length first, to fit it once
    const room = this.width * 0.94;
    this.title.scale.set(1);
    this.sum.scale.set(1);
    const scale = Math.min(1.7, this.height / 260, room / this.title.width, this.sum.visible ? room / this.sum.width : 9);
    this.fit = scale * (rank >= 3 ? 1 : rank ? 0.8 : 0.6);
    this.title.y = this.sum.visible ? -34 * this.fit : 0;
    this.sum.y = 32 * this.fit;
    this.rays.tint = this.glow.tint = color;
    this.rays.visible = rank >= 2;
    this.rank = rank;
    this.t = 0;
    this.d = o.seconds ?? 1.2;
    this.root.visible = true;
  }
  private fit = 1;

  update(dt: number, calm: boolean): void {
    if (!this.root.visible) return;
    this.t += dt;
    if (this.t >= this.d) { this.root.visible = false; return; }
    const k = this.t / this.d, out = k > 0.82 ? 1 - (k - 0.82) / 0.18 : 1;
    const pop = this.t < 0.12 ? 0.3 + (this.t / 0.12) * 0.9 : this.t < 0.24 ? 1.2 - ((this.t - 0.12) / 0.12) * 0.2 : 1;
    this.root.alpha = out;
    const beat = calm ? 1 : 1 + Math.sin(this.t * 14) * 0.02;
    this.title.scale.set(this.fit * pop * beat);
    if (this.sum.visible) {
      const c = Math.min(1, this.t / (this.d * 0.62));
      this.sum.text = '+' + money(this.amount * (1 - (1 - c) ** 3));
      this.sum.scale.set(this.fit * pop * (c < 1 || calm ? 1 : beat));
    }
    const size = Math.max(this.width, this.height);
    this.dim.setSize(size * 1.7, size * 1.1);
    this.dim.alpha = this.rank ? 0.85 : 0.4;
    this.glow.setSize(size * 1.1);
    this.glow.alpha = 0.3;
    this.rays.setSize(size * 1.25 * pop);
    this.rays.alpha = 0.5;
    if (!calm) this.rays.rotation += dt * 0.7;
  }

  get text(): string { return this.root.visible && this.t < this.d * 0.6 && this.t > 0.2 ? this.title.text : ''; }
  hide(): void { this.root.visible = false; this.t = 9; }
}
