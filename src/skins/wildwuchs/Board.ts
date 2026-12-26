import { Container, Graphics, Sprite } from 'pixi.js';
import type { Cell, Grid, Move, SymbolId } from '../../core/index.ts';
import type { Clock } from '../kit/clock.ts';
import { ease } from '../kit/clock.ts';
import type { WildArt } from './art.ts';
import { SYMBOL_SIZE } from './paint.ts';

interface Face { s: Sprite; id: SymbolId; c: number; /** Height above the ground in rows, so nothing moves when a row opens on top. */ b: number; sx: number; sy: number; turn: number; k: number; hit: number }

/** The symbols. (0, 0) is the lower left corner of the window. */
export class Board {
  readonly root = new Container();
  /** Trails of the ways lie between plates and symbols. */
  readonly under = new Graphics();
  private readonly plates = new Graphics();
  private readonly symbols = new Container();
  private readonly mask = new Graphics();
  private faces: Face[] = [];
  private rows: number;
  private readonly cols: number;
  private readonly art: WildArt;
  private readonly clock: Clock;
  cw = 1; ch = 1;
  /** Height that is open right now, in rows. */
  open: number;
  /** A symbol reached its place: column, and how many landed in this column before. */
  onLand: (c: number, last: boolean) => void = () => {};

  constructor(art: WildArt, clock: Clock, grid: Grid) {
    this.art = art; this.clock = clock; this.cols = grid.length; this.rows = this.open = grid[0]!.length;
    this.root.addChild(this.plates, this.under, this.symbols, this.mask);
    this.root.mask = this.mask;
    grid.forEach((reel, c) => reel.forEach((id, r) => this.add(id, c, this.rows - 1 - r)));
  }
  layout(cw: number, ch: number, open: number): void {
    if (cw === this.cw && ch === this.ch && open === this.open) return;
    this.cw = cw; this.ch = ch; this.open = open;
    const w = cw * this.cols, h = ch * open, g = this.plates.clear();
    g.rect(0, -h, w, h).fill(0x0b1830);
    for (let c = 0; c < this.cols; c++) for (let b = 0; b < Math.ceil(open - 0.02); b++) g.roundRect(c * cw + 1.5, -(b + 1) * ch + 1.5, cw - 3, ch - 3, Math.min(cw, ch) * 0.16).fill((c + b) % 2 ? 0x15325a : 0x1b3d6b);
    this.mask.clear().rect(0, -h, w, h).fill(0xffffff);
  }
  /** Middle of a cell. */
  at(x: Cell): { x: number; y: number } { return { x: (x.c + 0.5) * this.cw, y: -(this.rows - 1 - x.r + 0.5) * this.ch }; }
  private add(id: SymbolId, c: number, b: number): Face {
    const s = this.symbols.addChild(new Sprite(this.art.symbols[id])); s.anchor.set(0.5);
    const f: Face = { s, id, c, b, sx: 1, sy: 1, turn: 0, k: 1, hit: 0 };
    this.faces.push(f);
    return f;
  }
  private remove(f: Face): void { f.s.destroy(); this.faces.splice(this.faces.indexOf(f), 1); }
  private face(x: Cell): Face | undefined { const b = this.rows - 1 - x.r; return this.faces.find((f) => f.c === x.c && Math.abs(f.b - b) < 0.01); }
  idAt(x: Cell): SymbolId | undefined { return this.face(x)?.id; }

  tick(t: number, calm: boolean): void {
    const size = Math.min(this.cw * 0.98, this.ch * 1.04) / SYMBOL_SIZE;
    for (const f of this.faces) {
      const beat = f.hit ? 1.08 + 0.09 * Math.sin(t * 13) : 1, live = f.id === 'sc' ? 1 + 0.05 * Math.sin(t * 5 + f.c) : 1;
      f.s.position.set((f.c + 0.5) * this.cw, -(f.b + 0.5) * this.ch + (1 - f.sy) * this.ch * 0.42);
      f.s.scale.set(size * f.k * f.sx * beat * live, size * f.k * f.sy * beat * live);
      f.s.rotation = f.turn + (f.hit && !calm ? 0.1 * Math.sin(t * 19 + f.c) : 0);
    }
  }
  /** Falls to `to` and lands like rubber. */
  private async fall(f: Face, to: number, delay: number, slow = 1): Promise<void> {
    const from = f.b, d = (0.1 + 0.115 * Math.sqrt(Math.max(0.2, from - to))) * slow;
    await this.clock.run(d, (x) => { f.b = from + (to - from) * x * x; f.sx = 1 - 0.13 * x; f.sy = 1 + 0.2 * x; }, ease.linear, delay);
    f.b = to;
  }
  private async land(f: Face): Promise<void> { await this.clock.run(0.24, (x) => { const k = Math.sin(x * Math.PI * 1.5) * (1 - x); f.sx = 1 + 0.26 * k; f.sy = 1 - 0.3 * k; }); f.sx = f.sy = 1; }

  /** Old symbols drop out below, new ones fall in. `wait` holds columns back, in seconds, and those in `slowly` take their time. */
  async spin(grid: Grid, wait: readonly number[], slowly: readonly number[], landed: (c: number) => void): Promise<void> {
    this.calmDown();
    const old = [...this.faces];
    await Promise.all(grid.map(async (reel, c) => {
      const mine = old.filter((f) => f.c === c).sort((a, b) => a.b - b.b);
      await Promise.all(mine.map(async (f, i) => { const from = f.b; await this.clock.run(0.2 + 0.02 * i, (x) => { f.b = from - (this.rows + 1.4) * x * x; f.sy = 1 + 0.25 * x; f.sx = 1 - 0.15 * x; }, ease.linear, c * 0.045 + i * 0.018); this.remove(f); }));
      this.rows = reel.length;
      const slow = slowly.includes(c);
      if (wait[c]) await this.clock.wait(wait[c]!);
      const soft: Promise<void>[] = [];
      await Promise.all(reel.map(async (id, r) => {
        const b = reel.length - 1 - r, f = this.add(id, c, reel.length + 0.8 + b * 0.35);
        await this.fall(f, b, b * 0.045, slow ? 1.5 : 1);
        this.onLand(c, r === 0); soft.push(this.land(f));
      }));
      landed(c);
      await Promise.all(soft);
    }));
  }
  /** Light and beat for the winning cells of one reel, the rest goes dark. */
  hit(cells: readonly Cell[]): void { for (const x of cells) { const f = this.face(x); if (f) { f.hit = 1; f.s.tint = 0xffffff; this.symbols.addChild(f.s); } } }
  dim(): void { for (const f of this.faces) if (!f.hit) f.s.tint = 0x5c6a94; }
  calmDown(): void { for (const f of this.faces) { f.hit = 0; f.s.tint = 0xffffff; } this.under.clear(); }
  /** Takes one symbol off the board, for the tongue. */
  take(x: Cell): SymbolId | null { const f = this.face(x); if (!f) return null; const { id } = f; this.remove(f); return id; }
  async pop(cells: readonly Cell[], bang: (x: Cell, id: SymbolId) => void): Promise<void> {
    await Promise.all(cells.map(async (x) => {
      const f = this.face(x); if (!f) return;
      const turn = (Math.random() - 0.5) * 0.6;
      await this.clock.run(0.15, (k) => { f.k = 1 + 0.42 * k; f.turn = turn * k; }, ease.out, x.c * 0.035);
      bang(x, f.id); this.remove(f);
    }));
  }
  /** Rows were added on top. The heights stay, only the counting changes. */
  resize(rows: number): void { this.rows = rows; for (const f of [...this.faces]) if (f.b >= rows) this.remove(f); }
  async drop(moves: readonly Move[], grid: Grid): Promise<void> {
    this.calmDown();
    // Whoever comes back to the slot in the middle of a win has not seen the symbols burst.
    for (const m of moves) if (!moves.some((q) => q.c === m.c && q.from === m.r)) { const f = this.face(m); if (f) this.remove(f); }
    const was = [...this.faces], h = this.rows - 1;
    await Promise.all(moves.map(async (m) => {
      const id = grid[m.c]![m.r]!, b = h - m.r;
      const f = m.from >= 0 ? was.find((q) => q.c === m.c && Math.abs(q.b - (h - m.from)) < 0.01) : this.add(id, m.c, Math.max(this.open, this.rows) - 1 - m.from + 0.3);
      if (!f) return;
      await this.fall(f, b, m.c * 0.03 + b * 0.022);
      this.onLand(m.c, m.r === 0);
      await this.land(f);
    }));
    this.check(grid);
  }
  /** The rules are right in any case. */
  private check(grid: Grid): void {
    const ok = this.faces.length === grid.length * grid[0]!.length && grid.every((reel, c) => reel.every((id, r) => this.face({ c, r })?.id === id));
    if (ok) return;
    console.warn('Wildwuchs: board drawn again');
    for (const f of [...this.faces]) this.remove(f);
    grid.forEach((reel, c) => reel.forEach((id, r) => this.add(id, c, reel.length - 1 - r)));
  }
}
