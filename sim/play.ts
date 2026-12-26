import { Game, rng32, SLOTS } from '../src/core/index.ts';

export interface PlayJob { kind: 'play'; seed: number; /** Stakes that the player keeps back when buying. */ reserve: number }
export interface SlotRun {
  /** Seconds in this slot until each purchase, in the order of buying. */
  bought: { id: string; level: number; at: number }[];
  /** Seconds in this slot until the goal. */
  goal: number;
  /** Cash on arrival and at the goal. */
  start: number; end: number;
  /** How often and how long there was not enough money for the lowest stake here. */
  broke: number; brokeTime: number; longest: number;
  /** Lowest number of spins the cash would have paid for. */
  low: number;
  frees: number; parties: [number, number];
}
export type Run = SlotRun[];

/** Seconds a player needs to notice that something can be bought. */
const REACTION = 1.5, STEP = 1 / 20;

/**
 * Plays the whole game. Buys the cheapest upgrade that can be paid, taps start screens after two seconds,
 * lowers the stake when money runs short and goes to the next slot right after a goal.
 */
export function play({ seed, reserve }: PlayJob): Run {
  const run: Run = [];
  let now = 1e6, tapped = 0, ready = 0, brokeFor = 0;
  const game: Game = new Game(rng32(seed), {
    offer() { run.at(-1)!.frees++; },
    round(_t, p) { if (p) run.at(-1)!.parties[p - 1]!++; },
  });
  game.settle(now);
  for (let i = 0; i < SLOTS.length; i++) {
    game.enter(i);
    const p = game.place!, r: SlotRun = { bought: [], goal: NaN, start: game.cash, end: 0, broke: 0, brokeTime: 0, longest: 0, low: 1e9, frees: 0, parties: [0, 0] };
    run.push(r);
    const cheapest = () => game.offers(p).filter((o) => o.state === 'open').sort((a, b) => a.cost - b.cost)[0];
    let best = cheapest(), seen = p.earned;
    while (!p.won && p.time < 3600) {
      game.tick(STEP);
      now += STEP * 1000;
      game.settle(now);
      if (p.earned !== seen) { best = cheapest(); seen = p.earned; } // winnings open more upgrades
      const { slot } = p, stakes = slot.B.stakes;
      if (slot.phase === 'offer' || slot.phase === 'summary') { if ((tapped += STEP) >= 2) { slot.start(); tapped = 0; } } else tapped = 0;
      // The highest stake that is good for ten more spins.
      if (slot.resting) p.stake = Math.max(0, stakes.findLastIndex((s) => game.cash >= s * 10));
      if (slot.resting) r.low = Math.min(r.low, game.cash / stakes[0]!);
      if (slot.broke && game.cash < stakes[0]!) { if (!brokeFor) r.broke++; brokeFor += STEP; r.brokeTime += STEP; r.longest = Math.max(r.longest, brokeFor); } else brokeFor = 0;
      if (!best || game.cash < best.cost + reserve * stakes[0]!) { ready = 0; continue; }
      if ((ready += STEP) >= REACTION && game.buy(best.up.id)) { r.bought.push({ id: best.up.id, level: best.level + 1, at: p.time }); ready = 0; best = cheapest(); }
    }
    r.goal = p.won ? p.goalTime : NaN;
    r.end = game.cash;
    game.resume();
    if (!p.won) break;
  }
  return run;
}

export const quantile = (list: number[], q: number) => {
  const s = list.filter((x) => !Number.isNaN(x)).sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))]! : NaN;
};
