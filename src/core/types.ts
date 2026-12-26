import type { Rng } from './rng.ts';
import type { Slot } from './slot.ts';

/** Five paying symbols per slot, a is the cheapest. */
export type PaySymbol = 'a' | 'b' | 'c' | 'd' | 'e';
/** wi = joker, sc = star, st = blank */
export type SymbolId = PaySymbol | 'wi' | 'sc' | 'st';
export const PAY: readonly PaySymbol[] = ['a', 'b', 'c', 'd', 'e'];
export const isPay = (s: SymbolId | undefined): s is PaySymbol => s !== undefined && PAY.includes(s as PaySymbol);

/** Reel and row, both from 0, row 0 on top. */
export interface Cell { c: number; r: number }
/** grid[reel][row] */
export type Grid = SymbolId[][];
/** A symbol that fell to (c, r). A negative `from` means it came in from above. */
export interface Move extends Cell { from: number }

/** One win of any kind. The slot says what `n` counts: reels in a row or stones in a group. */
export interface Win {
  t: PaySymbol;
  n: number;
  cells: Cell[];
  /** Multiple of the stake, before the multiplier of the spin. */
  pay: number;
  /** Glut: number of the line, from 0. */
  line?: number;
  /** Wildwuchs: number of ways. */
  ways?: number;
  /** Factor of this win alone, already part of `pay`. */
  mult?: number;
}

export type Levels = Readonly<Record<string, number>>;

/** What the upgrades make of a slot. Every slot adds its own numbers. */
export interface Build {
  cols: number;
  rows: number;
  /** Chance per drawn symbol. */
  joker: number;
  blank: number;
  /** Stars that lie on a freshly drawn grid on average. 0 until free spins are bought. */
  stars: number;
  /** Free spins for three stars. 0: not bought yet. */
  free: number;
  /** How often a paying symbol is drawn compared to the others. */
  weight: Record<PaySymbol, number>;
  value: Record<PaySymbol, number>;
  /** Win factor of the pay upgrade. */
  pay: number;
  /** Everything runs this much faster. */
  tempo: number;
  /** Stakes to choose from, in cents. */
  stakes: number[];
  /** Cents per second that this slot adds to the passive income. */
  passive: number;
}

export interface Upgrade {
  id: string;
  title: string;
  /** What the next level does. Gets the level that would be bought, from 1. */
  text: (next: number) => string;
  /** Cost of each level in cents. */
  costs: readonly number[];
  /** Needs this upgrade at this level first. */
  needs?: readonly [string, number];
  /** Symbol that the upgrade is about, for the view. */
  icon?: SymbolId;
}

export interface SlotDef<B extends Build = Build> {
  id: string;
  name: string;
  /** Name of the free spins. */
  freeName: string;
  /** One sentence for the start screen of the free spins. */
  freeText: string;
  /** How a win comes about, in one or two sentences. */
  rules: string;
  /** For the lobby. */
  tagline: string;
  symbols: Record<SymbolId, string>;
  /** Winnings that unlock the next slot, in cents. */
  goal: number;
  /** Cents per second that the reached goal adds to the passive income. */
  reward: number;
  upgrades: readonly Upgrade[];
  /**
   * Winnings in this slot from which a level can be bought, in cents, by upgrade and level. Not listed: at once.
   * Spreads the first purchases, because players bring money along that would pay for all of them at once.
   */
  opens: Readonly<Record<string, readonly number[]>>;
  build(levels: Levels): B;
  create(build: B, rng: Rng, host: SlotHost): SlotLike;
}

/** What a slot tells the outside. The game listens for money and passes everything on to the view. */
export interface SlotEvents {
  spin?(free: boolean): void;
  win?(wins: Win[], amount: number, mult: number): void;
  drop?(moves: Move[]): void;
  /** Number of rows changed. `full`: they cannot grow any further. */
  rows?(rows: number, full: boolean): void;
  /** A joker or something like it became part of the free spins at this cell. */
  mark?(cells: Cell[]): void;
  /** Stars won `added` free spins. `again`: during free spins. */
  stars?(added: number, again: boolean): void;
  /** The start screen waits for start(). */
  offer?(spins: number): void;
  /** The free spins begin. */
  free?(spins: number): void;
  /** The free spins are over, the summary waits for start(). */
  summary?(total: number, spins: number): void;
  /** A paid spin is over, together with the free spins it won. */
  round?(total: number, free: boolean): void;
}
export interface SlotHost extends SlotEvents {
  /** Takes the stake. False: not enough money. */
  bet(): boolean;
  /** Turns a multiple of the stake into cents and pays it out. */
  payOut(multiple: number): number;
}

/** Free spins that were won or are running, as stored. */
export interface FreeSave { left: number; played: number; sum: number; running: boolean; extra: unknown }

export type SlotLike = Slot<Build>;
