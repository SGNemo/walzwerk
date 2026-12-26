import { applyChoice, FEATURES, newMachine, rng32, Slot } from '../src/core/index.ts';
import type { RigId } from '../src/core/index.ts';

export interface Job { mi: number; rig: RigId | null; spins: number; seed: number }
export interface Result { perSpin: number; error: number; freeShare: number; freeEvery: number }

const RUNS = 4, BLOCKS = 10;

/** Plays the fully built machine. Free spins belong to the paid spin that won them. */
export function measure({ mi, rig, spins, seed }: Job): Result {
  const perBlock = Math.max(1, Math.round(spins / RUNS / BLOCKS));
  const means: number[] = [];
  let total = 0, free = 0, played = 0, triggers = 0;
  for (let run = 1; run <= RUNS; run++) {
    const M = newMachine(mi);
    for (const f of FEATURES) applyChoice(M, f.id);
    if (rig) applyChoice(M, rig);
    let block = 0, n = 0;
    const slot = new Slot(M, rng32(seed * run), {
      spin(hot) {
        if (hot) return;
        if (n > 0 && n % perBlock === 0) { means.push(block / perBlock); block = 0; }
        n++;
      },
      win(_wins, amount, _mult, _step, hot) {
        const value = amount / M.unit;
        block += value;
        total += value;
        if (hot) free += value;
      },
    });
    while (means.length < run * BLOCKS) slot.tick(0.5);
    played += n - 1; // the last one only closed the block
    triggers += slot.rages;
  }
  const perSpin = total / played;
  const variance = means.reduce((s, x) => s + (x - perSpin) ** 2, 0) / (means.length - 1);
  return { perSpin, error: Math.sqrt(variance / means.length), freeShare: free / total, freeEvery: played / Math.max(1, triggers) };
}
