import { C, machineDef } from './data.ts';
import type { MachineDef, SymbolId } from './data.ts';
import { FREE_MODES } from './freeModes.ts';
import type { FreeMode } from './freeModes.ts';
import type { Machine } from './machine.ts';
import { collapse, findWins, spinGrid, winCells } from './reels.ts';
import type { Cell, Grid, Move, Win } from './reels.ts';
import type { Rng } from './rng.ts';

export type Phase = 'idle' | 'stop' | 'match' | 'show' | 'clear';

/** Callbacks for cash, view and simulation. */
export interface SlotEvents {
  spin?(hot: boolean, newSticky: Cell | null): void;
  /** Free spins were won; `left` is the number now waiting. */
  rage?(left: number): void;
  win?(wins: Win[], amount: number, mult: number, step: number, hot: boolean, cascades: boolean): void;
  drop?(moves: Move[]): void;
  /** The reels now have this many rows. New rows are on top. `full`: they cannot grow any further. */
  rows?(rows: number, full: boolean): void;
  end?(total: number): void;
  rageEnd?(): void;
}

/** One running slot. Time only passes through tick(), so it runs the same in the browser and in a simulation. */
export class Slot {
  readonly M: Machine;
  readonly def: MachineDef;
  readonly rng: Rng;
  private readonly fx: SlotEvents;
  private readonly mode: FreeMode;

  grid: Grid;
  /** Rows right now. More than M.rows only while the reels have grown in free spins. */
  rows: number;
  /** A row is added as soon as the winning symbols are gone. */
  growing = false;
  phase: Phase = 'idle';
  /** Seconds until the next phase. */
  T = 0.5;
  /** Cascade number within this spin. */
  step = 0;
  mult: number;
  /** Free spins left. */
  rage = 0;
  /** The current spin is a free spin. */
  hot = false;
  auto = true;
  /** One spin requested by hand. */
  want = false;
  spins = 0;
  spinWin = 0;
  /** Highest multiplier that paid. */
  best = 1;
  /** How often free spins were won. */
  rages = 0;
  /** Spins with a win. */
  hits = 0;
  /** Cells popping right now. */
  cells: Cell[] = [];
  sticky: Cell[] = [];

  constructor(M: Machine, rng: Rng, fx: SlotEvents = {}, mode?: FreeMode) {
    this.M = M;
    this.mult = M.base;
    this.def = machineDef(M.mi);
    this.rng = rng;
    this.fx = fx;
    this.mode = mode ?? FREE_MODES[this.def.mode];
    this.rows = M.rows;
    this.grid = spinGrid(M, rng, false);
  }

  isSticky(c: number, r: number): boolean {
    return this.sticky.some((s) => s.c === c && s.r === r);
  }

  /** Like in the prototype, one call moves on by at most one phase. */
  tick(dt: number): void {
    this.T -= dt;
    if (this.T > 0) return;
    switch (this.phase) {
      case 'idle': if (this.auto || this.want || this.rage > 0) this.startSpin(); break;
      case 'stop': this.countStars(); break;
      case 'match': this.payOut(); break;
      case 'show': this.finish(); break;
      case 'clear': {
        // Not inside the call below: without a listener its arguments would never be evaluated.
        if (this.growing) this.setRows(this.rows + 1);
        const moves = collapse(this.grid, this.cells, this.M, this.rng, this.fewStones, (c, r) => this.isSticky(c, r), this.rubble);
        this.fx.drop?.(moves);
        this.cells = [];
        this.enter('match', C.DROP_T);
        break;
      }
    }
  }

  private get fewStones(): boolean { return this.hot && !this.mode.rubble; }
  private get rubble(): number { return this.hot ? this.mode.rubble?.(this) ?? 0 : 0; }

  /** New rows open on top as empty cells, which the next drop fills. Fewer rows cut off the top. */
  setRows(rows: number): void {
    const more = rows - this.rows;
    this.growing = false;
    if (!more) return;
    this.rows = rows;
    if (more > 0) {
      for (const reel of this.grid) reel.unshift(...Array.from({ length: more }, (): SymbolId => 'st'));
      const fresh = this.grid.flatMap((_, c) => Array.from({ length: more }, (_x, r) => ({ c, r })));
      this.cells = [...fresh, ...this.cells.map((x) => ({ c: x.c, r: x.r + more }))];
    } else this.grid = this.grid.map((reel) => reel.slice(-rows));
    if (this.hot && more > 0 && rows >= this.M.growTo) this.rage += this.M.crown;
    this.fx.rows?.(rows, rows >= this.M.growTo);
  }

  private enter(phase: Phase, seconds: number): void {
    this.phase = phase;
    this.T = seconds;
  }

  private startSpin(): void {
    this.want = false;
    this.spins++;
    this.step = 0;
    this.spinWin = 0;
    this.hot = this.rage > 0;
    let newSticky: Cell | null = null;
    if (this.hot) {
      this.rage--;
      newSticky = this.mode.beforeSpin?.(this) ?? null;
    } else {
      this.mult = this.M.base;
      this.setRows(this.M.rows);
    }
    if (this.growing) this.setRows(this.rows + 1); // a win without cascades
    this.cells = [];
    this.grid = spinGrid(this.M, this.rng, this.fewStones, this.rows, this.rubble);
    for (const s of this.sticky) if (this.grid[s.c] && s.r < this.rows) this.grid[s.c]![s.r] = 'wi';
    if (this.hot) this.mode.afterSpin?.(this);
    this.fx.spin?.(this.hot, newSticky);
    this.enter('stop', C.STOP_T);
  }

  /** Only stars of the first drop count, and free spins cannot win further free spins. */
  private countStars(): void {
    if (this.M.rage && !this.hot && this.grid.flat().filter((s) => s === 'sc').length >= 3) {
      this.rage += this.def.freeSpins + this.M.extraFree;
      this.rages++;
      this.fx.rage?.(this.rage);
    }
    this.enter('match', 0.05);
  }

  private payOut(): void {
    const { M } = this;
    const wins = findWins(this.grid, M);
    if (!wins.length || this.step >= C.MAX_STEP) { this.finish(); return; }
    this.step++;
    const amount = Math.round(wins.reduce((sum, w) => sum + w.amount, 0) * this.mult * M.pay * M.unit);
    this.spinWin += amount;
    this.best = Math.max(this.best, this.mult);
    this.fx.win?.(wins, amount, this.mult, this.step, this.hot, M.casc);
    if (M.casc) {
      this.cells = winCells(wins);
      if (M.mult) this.mult = Math.min(C.MAX_MULT, this.mult + 1);
      this.enter('clear', C.CLEAR_T);
    } else this.enter('show', C.CLEAR_T + 0.2);
    if (this.hot) this.mode.afterWin?.(this);
  }

  private finish(): void {
    if (this.step > 0) this.hits++;
    this.fx.end?.(this.spinWin);
    this.enter('idle', this.rage > 0 ? C.RAGE_GAP : this.M.gap);
    if (this.hot && this.rage === 0) {
      this.mult = this.M.base;
      this.sticky = [];
      this.fx.rageEnd?.();
    }
  }
}
