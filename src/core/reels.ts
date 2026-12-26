import { PAY, TIER, VAL } from './data.ts';
import type { PaySymbol, SymbolId } from './data.ts';
import type { Machine } from './machine.ts';
import type { Rng } from './rng.ts';

/** grid[reel][row], row 0 on top */
export type Grid = SymbolId[][];
export interface Cell { c: number; r: number }
export interface Win {
  t: PaySymbol;
  /** Reels in a row. */
  n: number;
  ways: number;
  cells: Cell[];
  amount: number;
}
/** A symbol that fell to (c, r). A negative `from` means it came in from above. */
export interface Move extends Cell { from: number }

/** In free spins a stone is drawn a second time, so stones are rarer there. Growing reels use `rubble` instead, the chance that a stone falls instead of anything else. */
function drawSymbol(M: Machine, c: number, rng: Rng, hot: boolean, rubble: number): SymbolId {
  if (rubble > 0 && rng() < rubble) return 'st';
  const strip = M.strips[c]!;
  const draw = () => strip[Math.floor(rng() * strip.length)]!;
  const s = draw();
  return hot && s === 'st' ? draw() : s;
}

export function spinGrid(M: Machine, rng: Rng, hot: boolean, rows = M.rows, rubble = 0): Grid {
  const grid: Grid = [];
  for (let c = 0; c < M.cols; c++) {
    const reel: SymbolId[] = [];
    for (let r = 0; r < rows; r++) reel.push(drawSymbol(M, c, rng, hot, rubble));
    grid.push(reel);
  }
  return grid;
}

/** Ways from the left: a symbol wins when it lies on reels 1, 2 and 3 in a row, on any row. */
export function findWins(grid: Grid, M: Pick<Machine, 'cols'> & Partial<Pick<Machine, 'val' | 'tier'>>): Win[] {
  const wins: Win[] = [];
  const val = M.val ?? VAL, tier = M.tier ?? TIER;
  for (const t of PAY) {
    let n = 0, ways = 1, real = 0;
    const cells: Cell[] = [];
    for (let c = 0; c < M.cols; c++) {
      let hits = 0;
      for (let r = 0; r < grid[c]!.length; r++) {
        const s = grid[c]![r];
        if (s !== t && s !== 'wi') continue;
        hits++;
        if (s === t) real++;
        cells.push({ c, r });
      }
      if (!hits) break;
      n++;
      ways *= hits;
    }
    // Jokers alone do not win.
    if (n >= 3 && real > 0) wins.push({ t, n, ways, cells, amount: val[t] * ways * tier[n]! });
  }
  return wins;
}

/** All cells of all wins, each once. */
export function winCells(wins: readonly Win[]): Cell[] {
  const seen = new Map<number, Cell>();
  for (const w of wins) for (const x of w.cells) if (!seen.has(x.c * 10 + x.r)) seen.set(x.c * 10 + x.r, x);
  return [...seen.values()];
}

/** Removes the cells, lets the rest fall and fills up from above. Changes `grid`. Fixed cells stay. */
export function collapse(grid: Grid, cells: readonly Cell[], M: Machine, rng: Rng, hot: boolean, fixed: (c: number, r: number) => boolean = () => false, rubble = 0): Move[] {
  const moves: Move[] = [];
  for (let c = 0; c < M.cols; c++) {
    const gone = new Set(cells.filter((x) => x.c === c && !fixed(c, x.r)).map((x) => x.r));
    if (!gone.size) continue;
    const reel = grid[c]!;
    const rows: number[] = [];
    for (let r = 0; r < reel.length; r++) if (!fixed(c, r)) rows.push(r);
    const keep = rows.filter((r) => !gone.has(r)).map((r) => ({ s: reel[r]!, from: r }));
    const missing = rows.length - keep.length;
    const fresh = Array.from({ length: missing }, (_, i) => ({ s: drawSymbol(M, c, rng, hot, rubble), from: i - missing }));
    [...fresh, ...keep].forEach(({ s, from }, i) => {
      const r = rows[i]!;
      reel[r] = s;
      if (from !== r) moves.push({ c, r, from });
    });
  }
  return moves;
}
