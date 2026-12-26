import { C, machineDef, MACHINES } from './data.ts';
import type { MachineDef, UpgradeId } from './data.ts';
import { applyChoice, newMachine } from './machine.ts';
import type { Machine, StripChange } from './machine.ts';
import { spinGrid } from './reels.ts';
import type { Cell } from './reels.ts';
import type { Rng } from './rng.ts';
import { Slot } from './slot.ts';
import type { SlotEvents } from './slot.ts';
import { treeOf } from './tree.ts';
import type { TreeNode, TreeStep } from './tree.ts';

/** 1 = big win, 2 = mega win */
export type Party = 0 | 1 | 2;

export interface GameEvents extends SlotEvents {
  /** A bought upgrade is now part of the machine. `grew`: it has more reels or rows and new symbols. */
  built?(id: UpgradeId, changes: StripChange[], grew: boolean): void;
  /** A paid spin is over, together with the free spins it won. */
  round?(total: number, party: Party, free: boolean): void;
  goal?(): void;
}

export interface Save {
  v: 1;
  mi: number;
  coins: number;
  earned: number;
  /** In the order they were bought, because some rigs pick their reel by what is there already. */
  bought: UpgradeId[];
  /** Last income per second of every finished machine. */
  finished: number[];
  won: boolean;
  endless: boolean;
  /** Seconds played on this machine, at speed 1. */
  time: number;
  income: number[];
  free: { left: number; mult: number; sticky: Cell[]; sum: number; /** Only when the reels have grown. */ rows?: number } | null;
}

const BUCKET = 10;

/** The whole game without graphics: one machine at a time with cash, goal and tree. */
export class Game {
  M!: Machine;
  slot!: Slot;
  mi = 0;
  coins = 0;
  /** Everything earned on this machine. The goal counts this, so buying never sets you back. */
  earned = 0;
  bought: UpgradeId[] = [];
  finished: number[] = [];
  /** Goal reached, waiting for next() or keepOn(). */
  won = false;
  /** The last machine is done and just keeps running. */
  endless = false;
  /** The next machine only came with an update, long after the goal. */
  late = false;
  time = 0;
  private readonly rng: Rng;
  private readonly fx: GameEvents;
  private pending: UpgradeId[] = [];
  private hold = 0;
  /** Own wins in blocks of BUCKET seconds, newest last. */
  private income: number[] = [0];
  private roundSum = 0;
  private average = 0;
  private rounds = 0;

  constructor(rng: Rng, fx: GameEvents = {}, save?: Save | null) {
    this.rng = rng;
    this.fx = fx;
    if (save) {
      Object.assign(this, { mi: save.mi, coins: save.coins, earned: save.earned, bought: [...save.bought], finished: [...save.finished], won: save.won, endless: save.endless, time: save.time });
      this.income = save.income.length ? [...save.income] : [0];
      // A machine was added since this was saved: go on from here.
      if (this.endless && this.hasNext) { this.endless = false; this.won = this.late = true; }
    }
    this.build();
    if (save?.free) {
      const { left, mult, sticky, sum, rows = 0 } = save.free;
      if (rows > this.M.rows) { this.slot.rows = Math.min(rows, this.M.growTo); this.slot.grid = spinGrid(this.M, rng, false, this.slot.rows); }
      Object.assign(this.slot, { rage: left, mult, sticky: sticky.filter((x) => x.c < this.M.cols && x.r < this.M.rows) });
      this.roundSum = sum;
    }
  }

  get def(): MachineDef { return machineDef(this.mi); }
  get goal(): number { return this.def.goal * this.def.scale; }
  get hasNext(): boolean { return this.mi < MACHINES.length - 1; }
  get trophies(): number { return this.finished.length + (this.endless ? 1 : 0); }
  /** What the finished machines pay per second. */
  get sideIncome(): number { return this.finished.reduce((a, b) => a + b, 0) * C.SIDE_SHARE; }
  get tree(): TreeStep[] { return treeOf(this.mi, this.bought); }

  /** Average own income per second over the last INCOME_WINDOW seconds. */
  get lastIncome(): number {
    const seconds = Math.min(this.time, (this.income.length - 1) * BUCKET + (this.time % BUCKET));
    return this.income.reduce((a, b) => a + b, 0) / Math.max(1, seconds);
  }

  private build(): void {
    this.M = newMachine(this.mi, this.trophies);
    for (const id of this.bought) applyChoice(this.M, id);
    this.pending = [];
    this.hold = 0;
    this.roundSum = 0;
    this.average = 0;
    this.rounds = 0;
    const { fx } = this;
    this.slot = new Slot(this.M, this.rng, {
      ...fx,
      rage: (left) => { this.hold = C.HOLD_FREE; fx.rage?.(left); },
      rows: (rows, full) => { if (this.slot.hot) this.hold = full ? C.HOLD_FULL : C.HOLD_GROW; fx.rows?.(rows, full); },
      win: (wins, amount, ...rest) => {
        this.coins += amount;
        this.earned += amount;
        this.income[this.income.length - 1]! += amount;
        this.roundSum += amount;
        fx.win?.(wins, amount, ...rest);
      },
      end: (total) => { fx.end?.(total); if (this.slot.rage === 0) this.closeRound(); },
    });
  }

  private closeRound(): void {
    const total = this.roundSum, free = this.slot.hot;
    this.roundSum = 0;
    let party: Party = 0;
    if (this.rounds >= 8 && total >= C.BIG_FROM * this.M.unit) party = total >= this.average * C.MEGA ? 2 : total >= this.average * C.BIG ? 1 : 0;
    this.rounds++;
    // A plain mean at first, later a slow moving one.
    this.average += (total - this.average) / Math.min(this.rounds, 25);
    if (free) this.hold = C.HOLD_SUM;
    if (party) this.hold = Math.max(this.hold, C.HOLD_BIG * party);
    this.fx.round?.(total, party, free);
  }

  node(id: UpgradeId): TreeNode | undefined {
    return this.tree.flatMap((s) => s.nodes).find((n) => n.id === id);
  }

  /** Pays at once. The upgrade is built in as soon as the current spin is over. */
  buy(id: UpgradeId): boolean {
    const n = this.node(id);
    if (this.won || !n || n.state !== 'open' || this.coins < n.cost) return false;
    this.coins -= n.cost;
    this.bought.push(id);
    this.pending.push(id);
    return true;
  }

  private install(id: UpgradeId): void {
    const { M, slot } = this, { cols, rows } = M;
    if (slot.rage === 0) slot.setRows(rows);
    const changes = applyChoice(M, id);
    const grew = M.cols !== cols || M.rows !== rows;
    if (grew) {
      slot.rows = Math.max(slot.rows, M.rows);
      slot.grid = spinGrid(M, this.rng, false, slot.rows);
      for (const s of slot.sticky) slot.grid[s.c]![s.r] = 'wi';
    }
    if (slot.rage === 0) slot.mult = M.base;
    slot.T = Math.max(slot.T, 0.7);
    this.average = 0;
    this.rounds = 0;
    this.fx.built?.(id, changes, grew);
  }

  tick(dt: number): void {
    if (this.won) return;
    const before = this.time;
    this.time += dt;
    if (Math.floor(this.time / BUCKET) !== Math.floor(before / BUCKET)) {
      this.income.push(0);
      if (this.income.length > C.INCOME_WINDOW / BUCKET + 1) this.income.shift();
    }
    const side = this.sideIncome * dt;
    this.coins += side;
    this.earned += side;
    if (this.hold > 0) { this.hold -= dt; return; }
    if (this.slot.phase === 'idle') {
      const id = this.pending.shift();
      if (id) this.install(id);
      if (!this.endless && this.slot.rage === 0 && this.earned >= this.goal) {
        this.won = true;
        this.fx.goal?.();
        return;
      }
    }
    this.slot.tick(dt);
  }

  /** On to the next machine: 3x3 again, empty cash, one more permanent bonus. */
  next(): boolean {
    if (!this.won || !this.hasNext) return false;
    this.finished.push(this.lastIncome);
    this.mi++;
    this.won = this.late = false;
    this.coins = 0;
    this.earned = 0;
    this.bought = [];
    this.time = 0;
    this.income = [0];
    const { auto } = this.slot;
    this.build();
    this.slot.auto = auto;
    return true;
  }

  /** The last machine is done: play on without a goal. */
  keepOn(): boolean {
    if (!this.won || this.hasNext) return false;
    this.won = false;
    this.endless = true;
    this.M.unit = newMachine(this.mi, this.trophies).unit;
    return true;
  }

  toSave(): Save {
    const { slot } = this;
    return {
      v: 1, mi: this.mi, coins: this.coins, earned: this.earned, bought: [...this.bought], finished: [...this.finished],
      won: this.won, endless: this.endless, time: this.time, income: [...this.income],
      free: slot.rage > 0 ? { left: slot.rage, mult: slot.hot ? slot.mult : this.M.base, sticky: slot.sticky.map((x) => ({ ...x })), sum: this.roundSum, ...(slot.rows > this.M.rows && { rows: slot.rows }) } : null,
    };
  }
}

const amount = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0;

/** Reads a stored game. Anything broken or from another version gives null, which means a new game. */
export function parseSave(text: string | null): Save | null {
  if (!text) return null;
  try {
    const s = JSON.parse(text) as Save;
    if (s?.v !== 1 || !Number.isInteger(s.mi) || !MACHINES[s.mi]) return null;
    if (![s.coins, s.earned, s.time].every(amount) || ![s.finished, s.income].every((l) => Array.isArray(l) && l.every(amount))) return null;
    if (s.finished.length !== s.mi || typeof s.won !== 'boolean' || typeof s.endless !== 'boolean' || !Array.isArray(s.bought)) return null;
    // Every purchase must have been possible at its time.
    const bought: UpgradeId[] = [];
    for (const id of s.bought) {
      if (!treeOf(s.mi, bought).some((step) => step.nodes.some((n) => n.id === id && n.state === 'open'))) return null;
      bought.push(id);
    }
    if (s.free && !(Number.isInteger(s.free.left) && s.free.left > 0 && s.free.left <= 99 && amount(s.free.mult) && amount(s.free.sum)
      && (s.free.rows === undefined || (Number.isInteger(s.free.rows) && s.free.rows > 0 && s.free.rows <= 9)) && Array.isArray(s.free.sticky)
      && s.free.sticky.every((x) => Number.isInteger(x?.c) && Number.isInteger(x?.r) && x.c >= 0 && x.r >= 0))) return null;
    return s;
  } catch {
    return null;
  }
}
