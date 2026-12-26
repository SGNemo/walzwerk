import type { Graphics } from 'pixi.js';
import type { Cell, SlotLike, SymbolId, Win } from '../../core/index.ts';

/** Lists are r,g,b. */
export interface Colors {
  /** Main light, light during free spins, reel lines. */
  tint: string; hot: string; line: string;
  /** Page, reels, panels. */
  back: string; grid: string; panel: string;
}
/** Something that lies on a cell during free spins. `plate`: colour of the cell, `text`: label in the corner. */
export interface Mark extends Cell { plate: string; text?: string; power: number }

/** Everything that makes a slot look its own way. The stage asks, the skin never changes the game. */
export interface Skin {
  colors: Colors;
  symbols: Record<SymbolId, string>;
  /** Painted symbols side by side in the order of `ids`, for buttons and lists. If they do not load, draw() fills in. */
  sheet?: { url: string; cell: number; ids: readonly string[] };
  /** Painted picture for the tile in the lobby. The face belongs in the upper half. */
  tile?: string;
  /** Draws one symbol around (0, 0) into a square of `size`. */
  draw(g: CanvasRenderingContext2D, id: SymbolId, size: number): void;
  /** Shows how the wins came about. `at` gives the middle of a cell, `cell` its size, `alpha` fades out. */
  drawWins(g: Graphics, wins: readonly Win[], at: (x: Cell) => { x: number; y: number }, cell: number, alpha: number): void;
  marks?(slot: SlotLike): Mark[];
  /** Small text beside the win, such as the number of lines. */
  info(slot: SlotLike): string;
  /** Does this slot use the multiplier of the spin right now? */
  showsMult(slot: SlotLike): boolean;
  /** The reels grow during free spins and need the whole height of a phone. */
  grows?: boolean;
  /** Word for a win that is special in this slot, or null. */
  shout?(wins: readonly Win[], slot: SlotLike): string | null;
}
