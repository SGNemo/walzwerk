import { Container, Sprite } from 'pixi.js';
import type { SymbolId } from '../../core/index.ts';
import type { GlutArt } from './art.ts';

const ROWS = 3, POOL: SymbolId[] = ['a', 'a', 'b', 'c', 'a', 'b', 'st', 'd', 'c', 'a', 'e', 'b', 'st'];
export interface Face { sprite: Sprite; id: SymbolId }

/** One drum. Symbols lie on a round surface, so they get flatter towards the edges. */
export class Reel {
  readonly root = new Container();
  private readonly art: GlutArt;
  /** Symbols from top to bottom, the first ROWS are the ones that stay. */
  private strip: SymbolId[] = [];
  private readonly faces: Face[] = [];
  private offset = 0;
  private speed = 0;
  private w = 1; private h = 1;

  constructor(art: GlutArt) {
    this.art = art;
    for (let i = 0; i < ROWS + 2; i++) {
      const sprite = this.root.addChild(new Sprite());
      sprite.anchor.set(0.5);
      this.faces.push({ sprite, id: 'a' });
    }
  }
  size(w: number, h: number): void { this.w = w; this.h = h; this.draw(); }
  show(ids: readonly SymbolId[]): void { this.strip = [...ids]; this.offset = this.speed = 0; this.draw(); }
  /** Symbols now on the reel, as sprites of the three rows. */
  face(row: number): Sprite { return this.faces[row + 1]!.sprite; }

  /** Prepares a turn over `n` symbols that ends on `ids`. */
  load(ids: readonly SymbolId[], n: number): void {
    const now = this.strip.slice(0, ROWS), between = Array.from({ length: n }, () => POOL[Math.floor(Math.random() * POOL.length)]!);
    this.strip = [...ids, ...between, ...now];
    this.offset = n + ROWS;
  }
  get distance(): number { return this.strip.length - ROWS; }
  /** Symbols still to pass. Below 0 the drum has gone too far. */
  move(offset: number, dt: number): void {
    this.speed = Math.abs(this.offset - offset) / Math.max(dt, 1e-3);
    this.offset = offset;
    this.draw();
  }
  private draw(): void {
    const top = Math.floor(this.offset), part = this.offset - top, mid = (ROWS * this.h) / 2, fast = this.speed > 11;
    for (let i = 0; i < this.faces.length; i++) {
      const f = this.faces[i]!, row = i - 1, id = this.strip[top + row] ?? this.strip[(top + row + 99 * this.strip.length) % this.strip.length] ?? 'a';
      const y = (row - part + 0.5) * this.h, u = (y - mid) / mid;
      f.id = id;
      f.sprite.texture = (fast ? this.art.fast : this.art.symbols)[id];
      const edge = Math.sin(Math.max(-1.5, Math.min(1.5, u * 0.62))) / Math.sin(0.62), s = Math.min(this.w * 0.96, this.h * 0.93) / f.sprite.texture.width;
      f.sprite.position.set(this.w / 2, mid + edge * mid);
      f.sprite.scale.set(s, s * Math.cos(Math.min(1.3, Math.abs(u) * 0.6)) * 1.02);
      f.sprite.rotation = 0;
    }
  }
}
