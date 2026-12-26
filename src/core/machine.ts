import { BASE, C, FEATURES, MAX_REELS, machineDef } from './data.ts';
import type { FeatureId, RigId, SymbolId } from './data.ts';

/** Build state of one machine: what has been bought and what is on the reels. */
export interface Machine {
  /** Index into MACHINES. */
  mi: number;
  cols: number;
  rows: number;
  casc: boolean;
  mult: boolean;
  rage: boolean;
  /** Win factor from the pay rig. */
  pay: number;
  /** Win factor from machine scale and permanent bonus. */
  unit: number;
  /** Always MAX_REELS strips, also for reels not bought yet. */
  strips: SymbolId[][];
  got: FeatureId[];
}

/** A symbol that went onto or off a reel strip, for the view. */
export interface StripChange { c: number; s: SymbolId; dir: 'in' | 'out' }

export function newMachine(mi: number, trophies = 0): Machine {
  return {
    mi, cols: 3, rows: 3, casc: false, mult: false, rage: false, pay: 1,
    unit: machineDef(mi).scale * Math.pow(C.TROPHY, trophies),
    strips: Array.from({ length: MAX_REELS }, () => BASE.slice()),
    got: [],
  };
}

/** Applies an upgrade or a rig to the machine. */
export function applyChoice(M: Machine, id: FeatureId | RigId): StripChange[] {
  const changes: StripChange[] = [];
  const amount = (c: number, s: SymbolId) => M.strips[c]!.filter((x) => x === s).length;
  const add = (c: number, s: SymbolId, times = 1) => {
    for (let i = 0; i < times; i++) M.strips[c]!.push(s);
    changes.push({ c, s, dir: 'in' });
  };
  const reels = M.strips.map((_, c) => c);

  switch (id) {
    case 'col4': M.cols = Math.max(M.cols, 4); break;
    case 'col5': M.cols = 5; break;
    case 'row4': M.rows = 4; break;
    case 'casc': M.casc = true; break;
    case 'mult': M.mult = true; break;
    case 'rage':
      M.rage = true;
      for (const c of machineDef(M.mi).starReels) add(c, 'sc');
      break;
    case 'stone': // the two reels with the most stones lose one each
      for (const c of reels.filter((r) => amount(r, 'st') > 0).sort((x, y) => amount(y, 'st') - amount(x, 'st') || x - y).slice(0, 2)) {
        M.strips[c]!.splice(M.strips[c]!.indexOf('st'), 1);
        changes.push({ c, s: 'st', dir: 'out' });
      }
      break;
    case 'wild': { // reel 2, 3 or 4, whichever has the fewest jokers
      let best = 1;
      for (const c of [2, 3]) if (amount(c, 'wi') < amount(best, 'wi')) best = c;
      add(best, 'wi');
      break;
    }
    case 'gold': for (const c of [0, 1, 2]) add(c, 'e'); break;
    case 'stack': for (const c of [0, 1, 2]) add(c, 'a', 2); break;
    case 'star': // the two reels with the fewest stars get one each
      for (const c of reels.sort((x, y) => amount(x, 'sc') - amount(y, 'sc') || x - y).slice(0, 2)) add(c, 'sc');
      break;
    case 'pay': M.pay *= 1.25; break;
  }

  const feature = FEATURES.find((f) => f.id === id);
  if (feature && !M.got.includes(feature.id)) M.got.push(feature.id);
  return changes;
}
