import { rng32, slotDef } from '../src/core/index.ts';
import type { Levels } from '../src/core/index.ts';

export interface Job { kind: 'measure'; slot: number; levels: Levels; seconds: number; seed: number }
export interface Result {
  /** Paid out per stake, without the permanent bonus, and its standard error. */
  back: number; error: number;
  /** Net winnings per second, in stakes of the lowest level. */
  perSecond: number;
  /** Paid spins with a win. */
  hits: number;
  freeShare: number;
  /** Paid spins from one free spin round to the next. */
  freeEvery: number;
  /** Average and highest payout of one free spin round, in stakes. */
  freePay: number; freeMax: number;
  spinSeconds: number;
  /** Highest payout of a round, in stakes. */
  max: number;
}

/** Plays a slot with a fixed build at its highest stake for so many seconds of game time. */
export function measure({ slot: index, levels, seconds, seed }: Job): Result {
  const def = slotDef(index), build = def.build(levels), stake = build.stakes.at(-1)!;
  let spins = 0, sum = 0, squares = 0, wins = 0, free = 0, frees = 0, freeMax = 0, max = 0, time = 0;
  const slot = def.create(build, rng32(seed), {
    bet: () => { spins++; return true; },
    payOut: (multiple) => Math.max(1, Math.round(multiple * stake)),
    summary: (total) => { free += total; frees++; freeMax = Math.max(freeMax, total / stake); },
    round: (total) => { const x = total / stake; sum += x; squares += x * x; if (x) wins++; max = Math.max(max, x); },
  });
  while (time < seconds) {
    const wait = Math.max(1e-6, slot.phase === 'offer' ? 2 : slot.phase === 'summary' ? 2 : slot.T / build.tempo + 1e-9); // a player taps after two seconds
    if (slot.phase === 'offer' || slot.phase === 'summary') slot.start(); else slot.tick(wait);
    time += wait;
  }
  const back = sum / spins;
  return {
    back, error: Math.sqrt(Math.max(0, squares / spins - back * back) / spins),
    perSecond: ((back - 1) * spins * stake) / build.stakes[0]! / time,
    hits: wins / spins, freeShare: free / stake / sum, freeEvery: spins / frees, freePay: free / stake / frees, freeMax, spinSeconds: time / spins, max,
  };
}
