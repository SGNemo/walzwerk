import type { FreeModeId } from './data.ts';
import type { Cell } from './reels.ts';
import type { Slot } from './slot.ts';

/**
 * What makes the free spins of a machine special. A new mode is one more entry
 * in FREE_MODES (and its id in FreeModeId); the Slot class stays as it is.
 * A mode may change slot.mult and slot.sticky; Slot resets both after the last free spin.
 */
export interface FreeMode {
  /** Before the reels of a free spin are drawn. Returns a cell that became sticky, for the view. */
  beforeSpin?(slot: Slot): Cell | null;
  /** After the reels are drawn, before anyone sees them. May change slot.grid. */
  afterSpin?(slot: Slot): void;
  /** After a win was paid during a free spin. */
  afterWin?(slot: Slot): void;
}

/** "Raserei": the multiplier is not reset between free spins. */
const keep: FreeMode = {};

/** "Klebe-Joker": every free spin one more joker sticks; the multiplier starts at one. */
const sticky: FreeMode = {
  beforeSpin(slot) {
    slot.mult = slot.M.base;
    const { M, def, rng } = slot;
    const free: Cell[] = [];
    for (let c = Math.min(def.stickyFrom, M.cols - 1); c < M.cols; c++) {
      for (let r = 0; r < M.rows; r++) if (!slot.isSticky(c, r)) free.push({ c, r });
    }
    if (!free.length) return null;
    const cell = free[Math.floor(rng() * free.length)]!;
    slot.sticky.push(cell);
    return cell;
  },
};

export const FREE_MODES: Record<FreeModeId, FreeMode> = { keep, sticky };
