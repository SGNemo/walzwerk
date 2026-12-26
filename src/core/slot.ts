import type { Rng } from './rng.ts';
import { PAY } from './types.ts';
import type { Build, Cell, FreeSave, Grid, Move, SlotHost, SymbolId, Win } from './types.ts';

/** Durations in seconds at tempo 1, plus the limits all slots share. */
export const C = {
  GAP: 0.55, STOP: 0.5, CLEAR: 0.42, DROP: 0.3, SHOW: 0.75, FREE_GAP: 0.3,
  /** With auto on, start screen and summary go on by themselves after this. */
  OFFER: 5, SUMMARY: 4,
  /** From this cascade on more and more blanks fall, so that every spin comes to an end. */
  CALM_FROM: 7, CALM: 0.12, MAX_STEP: 40,
  MAX_FREE: 50,
  /** Three stars during free spins. */
  AGAIN: 2,
} as const;

/** offer and summary wait for start(). */
export type Phase = 'idle' | 'stop' | 'match' | 'show' | 'clear' | 'offer' | 'summary';

/**
 * The course of a spin, the same for all slots: stake, reels, wins, falling symbols, stars, free spins.
 * What wins and what happens in free spins is up to the slots, see slots/.
 * Time only passes through tick(), so it runs the same in the browser and in a simulation.
 */
export abstract class Slot<B extends Build = Build> {
  B: B;
  protected readonly rng: Rng;
  protected readonly host: SlotHost;
  grid: Grid;
  rows: number;
  phase: Phase = 'idle';
  /** Seconds until the next phase. */
  T = 0.5;
  /** Wins within this spin so far. */
  step = 0;
  mult = 1;
  auto = true;
  /** One spin requested by hand. */
  want = false;
  /** Auto is on, but there is not enough money. */
  broke = false;

  /** Free spins left, and whether the player has started them. */
  left = 0;
  running = false;
  played = 0;
  /** The current spin is a free one. */
  hot = false;
  /** Winnings of the free spins, and of the whole round with the paid spin. */
  freeSum = 0;
  roundSum = 0;
  /** Stars that already counted in this spin. */
  private counted = 0;
  protected cells: Cell[] = [];

  constructor(build: B, rng: Rng, host: SlotHost) {
    this.B = build;
    this.rng = rng;
    this.host = host;
    this.rows = build.rows;
    this.grid = [];
    this.grid = this.freshGrid();
  }

  // --- what makes a slot ---

  /** Do wins burst, so that symbols fall? */
  protected abstract readonly cascades: boolean;
  abstract findWins(): Win[];
  /** Chance of a joker on this reel. */
  protected jokerOn(_c: number): number { return this.B.joker; }
  protected blankOn(_c: number): number { return this.B.blank; }
  protected beforeFree(): void {}
  /** Before the reels of a free spin are drawn, and after that, before anyone sees them. */
  protected beforeFreeSpin(): void {}
  protected afterFreeSpin(): void {}
  /** A win was paid. */
  protected afterWin(_wins: Win[]): void {}
  /** The free spins are over. Clears everything they left behind. */
  protected endFree(): void {}
  protected beforeDrop(): void {}
  /** Cells that never fall. */
  fixed(_c: number, _r: number): boolean { return false; }
  /** What has to be stored of running free spins. */
  protected saveFree(): unknown { return null; }
  /** Puts it back. Must cope with any broken data. */
  protected loadFree(_extra: unknown): void {}

  /** How long the reels turn, and the breaks after a round and between free spins. The sum decides about the balance. */
  protected readonly pace: { turn: number; gap: number; freeGap: number } = { turn: C.STOP, gap: C.GAP, freeGap: C.FREE_GAP };
  /** Seconds that the reels turn, at tempo 1. */
  get turnTime(): number { return this.pace.turn; }

  // --- symbols ---

  protected draw(c: number): SymbolId {
    const { B } = this;
    const calm = Math.max(0, this.step - C.CALM_FROM) * C.CALM;
    let x = this.rng();
    if ((x -= this.starChance) < 0) return 'sc';
    if ((x -= this.jokerOn(c) * (calm ? 0 : 1)) < 0) return 'wi';
    if ((x -= Math.min(0.8, this.blankOn(c) + calm)) < 0) return 'st';
    let y = this.rng() * PAY.reduce((s, p) => s + B.weight[p], 0);
    for (const p of PAY) if ((y -= B.weight[p]) < 0) return p;
    return 'a';
  }
  private get starChance(): number { return this.B.stars / (this.B.cols * this.rows); }

  protected freshGrid(): Grid {
    return Array.from({ length: this.B.cols }, (_, c) => Array.from({ length: this.rows }, () => this.draw(c)));
  }

  /** Removes the cells, lets the rest fall and fills up from above. */
  collapse(cells: readonly Cell[]): Move[] {
    const moves: Move[] = [];
    this.grid.forEach((reel, c) => {
      const gone = new Set(cells.filter((x) => x.c === c && !this.fixed(c, x.r)).map((x) => x.r));
      if (!gone.size) return;
      const free = reel.map((_, r) => r).filter((r) => !this.fixed(c, r));
      const keep = free.filter((r) => !gone.has(r)).map((r) => ({ s: reel[r]!, from: r }));
      const fresh = Array.from({ length: gone.size }, (_, i) => ({ s: this.draw(c), from: i - gone.size }));
      [...fresh, ...keep].forEach(({ s, from }, i) => {
        const r = free[i]!;
        reel[r] = s;
        if (from !== r) moves.push({ c, r, from });
      });
    });
    return moves;
  }

  /** New rows open on top as empty cells, which the next drop fills. Fewer rows cut off the top. */
  protected setRows(rows: number, full = false): void {
    const more = rows - this.rows;
    if (!more) return;
    this.rows = rows;
    if (more > 0) {
      for (const reel of this.grid) reel.unshift(...Array.from({ length: more }, (): SymbolId => 'st'));
      this.cells = [...this.grid.flatMap((_, c) => Array.from({ length: more }, (_x, r) => ({ c, r }))), ...this.cells.map((x) => ({ c: x.c, r: x.r + more }))];
    } else this.grid = this.grid.map((reel) => reel.slice(-rows));
    this.host.rows?.(rows, full);
  }

  // --- course of a spin ---

  /** One call moves on by at most one phase. */
  tick(dt: number): void {
    this.T -= dt * (this.phase === 'offer' || this.phase === 'summary' ? 1 : this.B.tempo);
    if (this.T > 0) return;
    switch (this.phase) {
      case 'idle':
        if (this.left > 0) this.spinFree();
        else if (this.auto || this.want) this.spinPaid();
        break;
      case 'stop': this.enter('match', 0.05); this.countStars(); break;
      case 'match': this.match(); break;
      case 'show': this.finish(); break;
      case 'clear': {
        this.beforeDrop();
        const moves = this.collapse(this.cells);
        this.cells = [];
        this.host.drop?.(moves);
        this.enter('match', C.DROP);
        this.countStars();
        break;
      }
      case 'offer': case 'summary': if (this.auto) this.start(); break;
    }
  }

  /** Seconds until start screen or summary go on by themselves, null without auto. */
  get countdown(): number | null { return this.auto && (this.phase === 'offer' || this.phase === 'summary') ? Math.max(0, this.T) : null; }
  /** Between two rounds: nothing turns, nothing waits. */
  get resting(): boolean { return this.phase === 'idle' && this.left === 0; }

  /** The tap on "Freispiele starten" and on the summary. */
  start(): void {
    if (this.phase === 'offer') {
      this.running = true;
      this.beforeFree();
      this.host.free?.(this.left);
      this.enter('idle', 0.4);
    } else if (this.phase === 'summary') this.closeRound(true);
  }

  protected enter(phase: Phase, seconds: number): void {
    this.phase = phase;
    this.T = seconds;
  }

  private spinPaid(): void {
    this.broke = !this.host.bet();
    this.want = false;
    if (this.broke) return;
    this.roundSum = 0;
    this.hot = false;
    this.setRows(this.B.rows);
    this.turn();
  }
  private spinFree(): void {
    this.left--;
    this.played++;
    this.hot = true;
    this.beforeFreeSpin();
    this.turn();
  }
  private turn(): void {
    this.step = 0;
    this.mult = 1;
    this.counted = 0;
    this.cells = [];
    this.grid = this.freshGrid();
    if (this.hot) this.afterFreeSpin();
    this.host.spin?.(this.hot);
    this.enter('stop', this.pace.turn);
  }

  /** Runs after the reels stopped and again after every drop, so stars that fall later count as well. */
  private countStars(): void {
    if (!this.B.free) return;
    const n = this.grid.flat().filter((s) => s === 'sc').length;
    if (n < 3 || n <= this.counted) return;
    const wish = this.counted ? n - this.counted : (this.hot ? C.AGAIN : this.B.free) + n - 3;
    const add = Math.max(0, Math.min(wish, C.MAX_FREE - this.left - this.played));
    this.counted = n;
    this.left += add;
    if (add) this.host.stars?.(add, this.hot);
  }

  private match(): void {
    const wins = this.step < C.MAX_STEP ? this.findWins() : [];
    if (!wins.length) { this.finish(); return; }
    this.step++;
    const amount = this.host.payOut(wins.reduce((sum, w) => sum + w.pay, 0) * this.mult);
    this.roundSum += amount;
    if (this.hot) this.freeSum += amount;
    this.host.win?.(wins, amount, this.mult);
    this.cells = uniqueCells(wins);
    this.enter(this.cascades ? 'clear' : 'show', this.cascades ? C.CLEAR : C.SHOW);
    this.afterWin(wins);
  }

  private finish(): void {
    if (this.running && this.left > 0) { this.enter('idle', this.pace.freeGap); return; }
    if (this.running) {
      this.enter('summary', C.SUMMARY);
      this.host.summary?.(this.freeSum, this.played);
    } else if (this.left > 0) this.offer();
    else this.closeRound(false);
  }
  private offer(): void {
    this.played = 0;
    this.freeSum = 0;
    this.enter('offer', C.OFFER);
    this.host.offer?.(this.left);
  }
  private closeRound(free: boolean): void {
    if (free) {
      this.running = this.hot = false;
      this.played = this.freeSum = 0;
      this.mult = 1;
      this.endFree();
      this.setRows(this.B.rows);
    }
    this.enter('idle', this.pace.gap);
    this.host.round?.(this.roundSum, free);
  }

  // --- upgrades and storage ---

  /** Takes over a new build. Only while resting. Returns true if the grid changed its size. */
  rebuild(build: B): boolean {
    const grew = build.cols !== this.B.cols || build.rows !== this.B.rows;
    this.B = build;
    if (grew) {
      this.rows = build.rows;
      this.step = 0;
      this.grid = this.freshGrid();
    }
    return grew;
  }

  /** The reels are still turning: a stored game gives this spin back. */
  get turning(): boolean { return this.phase === 'stop'; }

  toSave(): FreeSave | null {
    const left = this.left + (this.hot && this.turning ? 1 : 0);
    if (!left && !this.running) return null;
    return { left, played: this.played - (left - this.left), sum: this.freeSum, running: this.running, extra: this.running ? this.saveFree() : null };
  }
  load(save: FreeSave): void {
    Object.assign(this, { left: save.left, played: save.played, freeSum: save.sum, roundSum: save.sum, running: save.running });
    if (!save.running) { this.enter('offer', C.OFFER); return; }
    this.loadFree(save.extra);
    if (!save.left) this.enter('summary', C.SUMMARY);
  }
}

/** All cells of all wins, each once. */
export function uniqueCells(wins: readonly Win[]): Cell[] {
  const seen = new Map<number, Cell>();
  for (const w of wins) for (const x of w.cells) if (!seen.has(x.c * 100 + x.r)) seen.set(x.c * 100 + x.r, x);
  return [...seen.values()];
}
