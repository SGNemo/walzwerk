import { SLOTS } from './slots/index.ts';
import type { FreeSave } from './types.ts';

export interface SlotSave {
  levels: Record<string, number>;
  earned: number;
  won: boolean;
  time: number;
  goalTime: number;
  stake: number;
  bet: number;
  free: FreeSave | null;
}
export interface Save {
  v: 2;
  /** Cents. */
  cash: number;
  /** Time up to which the passive income is paid, in milliseconds. */
  at: number;
  current: number | null;
  slots: SlotSave[];
}

const amount = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0;
const whole = (x: unknown): x is number => amount(x) && Number.isInteger(x);

function goodSlot(s: SlotSave, index: number): boolean {
  const def = SLOTS[index]!;
  if (!s || typeof s.levels !== 'object' || !s.levels || ![s.time, s.goalTime].every(amount) || ![s.earned, s.stake, s.bet].every(whole) || typeof s.won !== 'boolean') return false;
  for (const [id, level] of Object.entries(s.levels)) {
    const up = def.upgrades.find((u) => u.id === id);
    if (!up || !whole(level) || level > up.costs.length) return false;
    if (level && up.needs && (s.levels[up.needs[0]] ?? 0) < up.needs[1]) return false;
  }
  const f = s.free;
  return f === null || (!!f && [f.left, f.played, f.sum].every(whole) && f.left + f.played <= 99 && typeof f.running === 'boolean' && (f.running || f.left > 0));
}

/** Reads a stored game. Anything broken or from an older version gives null, which means a new game. */
export function parseSave(text: string | null): Save | null {
  if (!text) return null;
  try {
    const s = JSON.parse(text) as Save;
    if (s?.v !== 2 || !whole(s.cash) || !amount(s.at) || !Array.isArray(s.slots) || s.slots.length > SLOTS.length) return null;
    if (s.current !== null && !(whole(s.current) && s.current < SLOTS.length)) return null;
    return s.slots.every(goodSlot) ? s : null;
  } catch {
    return null;
  }
}
