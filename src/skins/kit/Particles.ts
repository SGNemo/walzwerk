import { Container, Sprite, Texture } from 'pixi.js';

export interface Bit {
  tex: Texture | Texture[];
  x: number; y: number; vx: number; vy: number;
  life: number;
  /** Size in pixels at birth and at the end. */
  size: number; end?: number;
  gravity?: number; drag?: number; spin?: number; turn?: number;
  /** Pictures per second for a list of textures. */
  fps?: number;
  tint?: number; alpha?: number;
  /** Points along its way, for streaks. */
  aim?: boolean;
  /** Sideways drift, for embers. */
  sway?: number;
  /** Floor to bounce off. */
  floor?: number;
}
interface Live extends Bit { s: Sprite; age: number; seed: number }

/** A pool of sprites. When full, new ones are left out, so a phone never has to draw more than `max`. */
export class Particles {
  readonly root = new Container();
  private live: Live[] = [];
  private free: Sprite[] = [];
  private readonly max: number;
  constructor(max: number, add = false) { this.max = max; if (add) this.root.blendMode = 'add'; }

  add(b: Bit): void {
    if (this.live.length >= this.max) return;
    const s = this.free.pop() ?? this.root.addChild(new Sprite());
    s.anchor.set(0.5);
    s.visible = true;
    s.texture = Array.isArray(b.tex) ? b.tex[0]! : b.tex;
    s.tint = b.tint ?? 0xffffff;
    s.rotation = b.turn ?? 0;
    this.live.push({ ...b, s, age: 0, seed: Math.random() * 9 });
    this.place(this.live.at(-1)!);
  }
  get count(): number { return this.live.length; }
  tick(dt: number): void {
    this.live = this.live.filter((p) => {
      p.age += dt;
      if (p.age >= p.life) { p.s.visible = false; this.free.push(p.s); return false; }
      p.vy += (p.gravity ?? 0) * dt;
      const k = Math.exp(-(p.drag ?? 0) * dt);
      p.vx *= k; p.vy *= k;
      p.x += (p.vx + (p.sway ?? 0) * Math.sin(p.age * 2.3 + p.seed)) * dt;
      p.y += p.vy * dt;
      if (p.floor !== undefined && p.y > p.floor && p.vy > 0) { p.y = p.floor; p.vy *= -0.42; p.vx *= 0.7; }
      p.s.rotation += (p.spin ?? 0) * dt;
      this.place(p);
      return true;
    });
  }
  private place(p: Live): void {
    const x = p.age / p.life, { s } = p;
    if (Array.isArray(p.tex)) s.texture = p.tex[Math.floor(p.age * (p.fps ?? 12) + p.seed * 3) % p.tex.length]!;
    const size = p.size + ((p.end ?? p.size) - p.size) * x;
    s.position.set(p.x, p.y);
    s.scale.set(size / s.texture.width);
    s.alpha = (p.alpha ?? 1) * Math.min(1, (1 - x) * 3, p.age * 14 + 0.2);
    if (p.aim) s.rotation = Math.atan2(p.vy, p.vx);
  }
  clear(): void { for (const p of this.live) { p.s.visible = false; this.free.push(p.s); } this.live = []; }
}
