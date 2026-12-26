import { Container, Graphics, Sprite } from 'pixi.js';
import type { Cell, Grid, SymbolId, Win } from '../../core/index.ts';
import { Digits } from '../kit/Digits.ts';
import { light } from '../kit/textures.ts';
import type { JuwelenArt } from './art.ts';

export const STONE: Record<SymbolId, number> = { a: 0x4d8dff, b: 0x3fe08a, c: 0xb57aff, d: 0xff4468, e: 0xdff2ff, wi: 0xffc4f2, sc: 0xffd166, st: 0x7f8cc0 };
/** Colour of a field by its multiplier: it heats up from ice to gold. */
const HEAT = [[0, 0x58c4ff], [5, 0x9d74ff], [9, 0xff52b4], [14, 0xff8a4a], [20, 0xffd04a]] as const;
export const heat = (x: number): number => HEAT.findLast(([from]) => x >= from)![1];

export interface Stone { s: Sprite; id: SymbolId }
interface Field { x: number; plate: Sprite; tile: Graphics; number: Digits; /** 1: the cell is empty and the number stands in the middle. */ open: number; kick: number }

/** The glass table: stones, and under them the fields that collect multipliers. Positions are seen from its upper left corner. */
export class Board {
  readonly root = new Container();
  readonly glows = new Container();
  private readonly art: JuwelenArt;
  private readonly glass = new Graphics(); private readonly mask = new Graphics();
  private readonly plates = new Container(); private readonly pile = new Container(); private readonly numbers = new Container();
  private readonly outline = new Graphics(); private readonly outlineGlow = new Graphics();
  /** stones[column][row] */
  stones: (Stone | null)[][];
  fields: (Field | null)[][];
  readonly cols: number; readonly rows: number;
  cw = 60;

  constructor(art: JuwelenArt, grid: Grid) {
    this.art = art; this.cols = grid.length; this.rows = grid[0]!.length;
    this.stones = grid.map((reel) => reel.map((id) => this.make(id)));
    this.fields = grid.map((reel) => reel.map(() => null));
    this.glows.blendMode = this.outlineGlow.blendMode = 'add';
    const inside = new Container(); inside.addChild(this.plates, this.outlineGlow, this.pile, this.outline, this.numbers, this.glows); inside.mask = this.mask;
    this.root.addChild(this.glass, this.mask, inside);
  }
  get w(): number { return this.cols * this.cw; }
  get h(): number { return this.rows * this.cw; }
  at(x: Cell): { x: number; y: number } { return { x: (x.c + 0.5) * this.cw, y: (x.r + 0.5) * this.cw }; }

  size(cw: number, gold: boolean): void {
    this.cw = cw;
    const { w, h, glass: g } = this, edge = gold ? 0xffd9a0 : 0xc6d8ff, dim = gold ? 0xb06a6a : 0x5a76c8, m = cw * 0.13;
    g.clear().roundRect(-m, -m, w + 2 * m, h + 2 * m, cw * 0.22).fill({ color: gold ? 0x2a0f2c : 0x090e2a, alpha: 0.8 }).stroke({ color: dim, width: cw * 0.09, alpha: 0.9 });
    g.roundRect(-m, -m, w + 2 * m, h + 2 * m, cw * 0.22).stroke({ color: edge, width: cw * 0.032 });
    for (let c = 0; c < this.cols; c++) for (let r = 0; r < this.rows; r++) g.roundRect((c + 0.03) * cw, (r + 0.03) * cw, cw * 0.94, cw * 0.94, cw * 0.13).fill({ color: gold ? 0xff9ec8 : 0x7f9dff, alpha: (c + r) % 2 ? 0.05 : 0.09 });
    // A clamp with a small stone holds every corner of the glass.
    for (const [x, y] of [[-m, -m], [w + m, -m], [-m, h + m], [w + m, h + m]] as const) {
      const s = cw * 0.2, d = (k: number) => [x, y - s * k, x + s * k, y, x, y + s * k, x - s * k, y];
      g.poly(d(1.25)).fill(0x141b40).stroke({ color: edge, width: cw * 0.03 }); g.poly(d(0.8)).fill(gold ? 0xff6aa0 : 0x3f86ff); g.poly([x, y - s * 0.8, x + s * 0.8, y, x, y]).fill({ color: 0xffffff, alpha: 0.6 });
    }
    this.mask.clear().roundRect(-2, -2, w + 4, h + 4, cw * 0.13).fill(0xffffff);
    this.stones.forEach((reel, c) => reel.forEach((s, r) => { if (s) this.place(s, { c, r }); }));
    this.fields.forEach((reel, c) => reel.forEach((f, r) => { if (f) this.drawField(f, { c, r }); }));
  }

  // --- stones ---

  make(id: SymbolId): Stone { const s = this.pileAdd(id); return { s, id }; }
  private pileAdd(id: SymbolId): Sprite { const s = this.pile.addChild(new Sprite(this.art.symbols[id])); s.anchor.set(0.5); s.scale.set(this.scale); return s; }
  get scale(): number { return (this.cw * 0.93) / 256; }
  place(s: Stone, x: Cell): void { const p = this.at(x); s.s.position.set(p.x, p.y); s.s.scale.set(this.scale); s.s.rotation = 0; s.s.tint = 0xffffff; s.s.alpha = 1; }
  /** Takes the stone out of its cell, its sprite stays until free(). */
  take(x: Cell): Stone | null { const s = this.stones[x.c]![x.r] ?? null; this.stones[x.c]![x.r] = null; return s; }
  free(s: Stone): void { s.s.destroy(); }
  show(grid: Grid): void { this.stones.flat().forEach((s) => s && this.free(s)); this.stones = grid.map((reel, c) => reel.map((id, r) => { const s = this.make(id); this.place(s, { c, r }); return s; })); }
  /** Darkens every stone that is not in `lit`. */
  dim(lit: ReadonlySet<Stone> | null): void { for (const s of this.stones.flat()) if (s) s.s.tint = !lit || lit.has(s) ? 0xffffff : 0x4a5690; }

  /** The groups light up as patches of coloured glass. */
  mark(wins: readonly Win[], alpha: number): void {
    const { cw } = this, { outline: g, outlineGlow: b } = this; g.clear(); b.clear();
    if (alpha <= 0) return;
    for (const w of wins) {
      const color = STONE[w.t], has = (c: number, r: number) => w.cells.some((x) => x.c === c && x.r === r);
      for (const { c, r } of w.cells) {
        b.rect(c * cw, r * cw, cw, cw).fill({ color, alpha: alpha * 0.34 });
        for (const [dc, dr, x1, y1, x2, y2] of [[0, -1, 0, 0, 1, 0], [0, 1, 0, 1, 1, 1], [-1, 0, 0, 0, 0, 1], [1, 0, 1, 0, 1, 1]] as const) {
          if (has(c + dc, r + dr)) continue;
          const line = (o: Graphics) => o.moveTo((c + x1) * cw, (r + y1) * cw).lineTo((c + x2) * cw, (r + y2) * cw);
          line(b).stroke({ color, width: cw * 0.16, alpha: alpha * 0.45, cap: 'round' }); line(g).stroke({ color, width: cw * 0.06, alpha, cap: 'round' }); line(g).stroke({ color: 0xffffff, width: cw * 0.022, alpha, cap: 'round' });
        }
      }
    }
  }
  glow(x: Cell, tint: number, tex = light.glow, size = 1.5): Sprite {
    const s = this.glows.addChild(new Sprite(tex)), p = this.at(x); s.anchor.set(0.5); s.position.set(p.x, p.y); s.tint = tint; s.scale.set((this.cw * size) / tex.width); return s;
  }

  // --- fields ---

  value(x: Cell): number { return this.fields[x.c]?.[x.r]?.x ?? 0; }
  setField(x: Cell, value: number): void {
    let f = this.fields[x.c]![x.r]!;
    if (!f) {
      const plate = this.plates.addChild(new Sprite(light.glow)), tile = this.plates.addChild(new Graphics()), number = this.numbers.addChild(new Digits(this.art.digits.platinum));
      plate.anchor.set(0.5); plate.blendMode = 'add';
      f = this.fields[x.c]![x.r] = { x: 0, plate, tile, number, open: this.stones[x.c]![x.r] ? 0 : 1, kick: 0 };
    }
    f.x = value; f.kick = 1; this.drawField(f, x);
  }
  private drawField(f: Field, x: Cell): void {
    const { cw } = this, p = this.at(x), color = heat(f.x), k = Math.min(1, f.x / 20);
    f.plate.position.set(p.x, p.y); f.plate.tint = color; f.plate.scale.set((cw * (1.5 + k * 0.5)) / 128);
    f.tile.clear().roundRect(p.x - cw * 0.46, p.y - cw * 0.46, cw * 0.92, cw * 0.92, cw * 0.13).fill({ color, alpha: 0.2 + 0.22 * k }).stroke({ color, width: cw * 0.05, alpha: 0.95 });
    f.tile.poly([p.x - cw * 0.46, p.y - cw * 0.1, p.x - cw * 0.1, p.y - cw * 0.46, p.x + cw * 0.2, p.y - cw * 0.46, p.x - cw * 0.46, p.y + cw * 0.2]).fill({ color: 0xffffff, alpha: 0.13 });
    f.number.size = cw * 0.62; f.number.room = cw * 0.98; f.number.write(`×${f.x}`); f.number.tint = f.x >= 14 ? 0xffe9b0 : 0xffffff;
  }
  clearFields(): void { this.fields = this.fields.map((reel) => reel.map((f) => { f?.plate.destroy(); f?.tile.destroy(); f?.number.destroy({ children: true }); return null; })); }
  tick(t: number, dt: number): void {
    const { cw } = this;
    this.fields.forEach((reel, c) => reel.forEach((f, r) => {
      if (!f) return;
      const p = this.at({ c, r }), want = this.stones[c]![r] ? 0 : 1; f.open += (want - f.open) * Math.min(1, dt * 14); f.kick = Math.max(0, f.kick - dt * 3.4);
      const o = f.open, s = (0.62 + 0.52 * o) * (1 + 0.75 * f.kick * f.kick);
      f.number.position.set(p.x + cw * 0.15 * (1 - o), p.y + cw * 0.27 * (1 - o)); f.number.scale.set(s);
      f.plate.alpha = 0.35 + 0.12 * Math.sin(t * 3 + c * 1.3 + r) + 0.6 * f.kick;
    }));
  }
}
