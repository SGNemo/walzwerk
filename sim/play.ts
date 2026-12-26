import { Game, idsOf, machineDef, rng32 } from '../src/core/index.ts';
import type { Save, UpgradeId } from '../src/core/index.ts';

/** `sides`: which rig is taken at each fork of the tree, 0 or 1. */
export interface PlayJob { mi: number; sides: number[]; runs: number; seed: number; finished: number[] }
export interface Run {
  /** Seconds at speed 1 when each step of the tree was bought, NaN if never. */
  at: number[];
  goal: number;
  /** Own income per second at the end. */
  income: number;
  parties: [big: number, mega: number];
  frees: number;
}

/** Seconds a player needs to notice that something can be bought. */
const REACTION = 2;

export const forksOf = (mi: number) => machineDef(mi).tree.filter((s) => 'fork' in s).length;

/** Plays one machine from the start to its goal. Buys whatever is cheapest as soon as it can be paid. */
function run(mi: number, sides: number[], seed: number, finished: number[]): Run {
  const start: Save = { v: 1, mi, coins: 0, earned: 0, bought: [], finished, won: false, endless: false, time: 0, income: [0], free: null };
  const parties: [number, number] = [0, 0];
  let frees = 0;
  const game = new Game(rng32(seed), { rage() { frees++; }, round(_t, p) { if (p) parties[p - 1]!++; } }, start);
  let fork = 0;
  const plan: { id: UpgradeId; cost: number; step: number }[] = machineDef(mi).tree.map((step, i) => {
    const ids = idsOf(step);
    return { id: ids.length > 1 ? ids[sides[fork++]!]! : ids[0]!, cost: step.cost * machineDef(mi).scale, step: i };
  }).sort((a, b) => a.cost - b.cost);
  const at = plan.map(() => NaN);
  let seen = -1;
  while (!game.won && game.time < 7200) {
    game.tick(1 / 20);
    const want = plan[0];
    if (!want || game.coins < want.cost) { seen = -1; continue; }
    if (seen < 0) seen = game.time;
    if (game.time - seen >= REACTION && game.buy(want.id)) { at[want.step] = game.time; plan.shift(); seen = -1; }
  }
  return { at, goal: game.time, income: game.lastIncome, parties, frees };
}

export const play = ({ mi, sides, runs, seed, finished }: PlayJob): Run[] =>
  Array.from({ length: runs }, (_, i) => run(mi, sides, seed * 1000 + i, finished));

export const quantile = (list: number[], q: number) => {
  const s = list.filter((x) => !Number.isNaN(x)).sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))]! : NaN;
};
export const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
