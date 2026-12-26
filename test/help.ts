import { rng32, slotDef } from '../src/core/index.ts';
import type { Build, Grid, Levels, SlotEvents, SlotLike, SymbolId } from '../src/core/index.ts';

/** Rows from top to bottom. A dot is a blank. */
export function grid(...rows: string[]): Grid {
  const cells = rows.map((row) => row.trim().split(/\s+/).map((s) => (s === '.' ? 'st' : s) as SymbolId));
  return cells[0]!.map((_, c) => cells.map((row) => row[c]!));
}

/** A slot with money without end. `grids` replaces the first spins, after that only blanks fall. */
export function slot<S>(index: number, levels: Levels = {}, fx: SlotEvents = {}, change: Partial<Build> = {}, grids?: Grid[]): S & SlotLike {
  const def = slotDef(index), build = { ...def.build(levels), ...change };
  const s = def.create(build, rng32(1), { ...fx, bet: () => true, payOut: (x) => Math.max(1, Math.round(x * 100)) }) as S & SlotLike;
  if (grids) {
    const open = s as unknown as { freshGrid(): Grid; draw(): SymbolId; rows: number };
    open.draw = () => 'st';
    open.freshGrid = () => { const next = grids.shift(); return next ? next.map((r) => [...r]) : Array.from({ length: s.B.cols }, () => Array.from({ length: s.rows }, (): SymbolId => 'st')); };
  }
  return s;
}
/** Runs until the condition holds. */
export function until(s: SlotLike, ok: () => boolean): void {
  for (let i = 0; i < 1e5; i++) { if (ok()) return; s.tick(0.05); }
  throw new Error('Nie eingetreten');
}
