import type { Container } from 'pixi.js';
import type { Cell, Game, Grid, Move, Party, Place, SlotDef, SlotLike, Win } from '../core/index.ts';
import type { Clock } from '../skins/kit/clock.ts';
import type { Mixer, SoundSet } from '../skins/kit/Mixer.ts';

/** What the page needs from whatever draws the running slot. Stage does it for slots without a look of their own, SceneShow for all others. */
export interface Show {
  calm: boolean;
  /** The game must not go on yet, because something is still being shown. */
  readonly waiting: boolean;
  /** Large words on screen, for the playthrough script. */
  readonly shouting: string;
  setGame(game: Game): void;
  layout(): void;
  /** `dt` real seconds, `step` game seconds at the tempo of the slot, 0 while the game stands still. */
  update(dt: number, step: number): void;
  /** A tap that cuts a celebration short. False: there was none. */
  hurry(): boolean;
  /** Off stage, because another slot or the lobby is shown. */
  leave(): void;
  onSpin(free: boolean): void;
  onWin(wins: Win[], amount: number, mult: number): void;
  onDrop(moves: Move[]): void;
  onRows(rows: number, full: boolean): void;
  onMark(cells: Cell[]): void;
  onStars(added: number, again: boolean): void;
  onFree(): void;
  onSummary(total: number): void;
  onRound(total: number, party: Party, free: boolean): void;
  onBuilt(titles: string[], grew: boolean): void;
  onGoal(): void;
}

/**
 * The stage of one slot with a look of its own. Everything that returns a promise is played one after another,
 * and the game waits for it, so `time` (seconds at the current tempo) is what the balance allows for and not a hard limit.
 * A scene can be destroyed at any moment, so nothing may go on after clock.stop().
 */
export interface SlotScene {
  readonly root: Container;
  readonly clock: Clock;
  calm: boolean;
  /** Middle of the reels from the left, for the screens in front of them. */
  readonly middle: number;
  resize(w: number, h: number): void;
  tick(dt: number): void;
  destroy(): void;
  /** Without any movement: this is how it looks right now. For a stored game in the middle of free spins as well. */
  enter(free: boolean, slot?: SlotLike): void;
  /** Turns the reels to `grid`. From reel `tense` on one star is missing for free spins, 99: never. */
  spin(grid: Grid, o: { time: number; tense: number }): Promise<void>;
  wins(wins: readonly Win[], amount: number, bet: number, o: { time: number; mult: number }): Promise<void>;
  /** `steps`: 1 big, 2 mega, 3 gigantic. */
  bigWin(amount: number, bet: number, steps?: number): Promise<void>;
  /** Ends a big win early. False: there was none. */
  hurry(): boolean;
  /** Slots with falling symbols: the winning cells of the last wins() are gone, `grid` is what lies there after the fall. */
  drop?(moves: readonly Move[], grid: Grid, o: { time: number }): Promise<void>;
  /** Slots with growing reels. New rows are on top and still empty, the next drop() fills them. */
  grow?(rows: number, full: boolean): Promise<void>;
  /** Shows what lies on the reels in free spins: sticky jokers, multiplier cells. Called after the start and after every free spin, must not repeat itself. */
  marks?(slot: SlotLike): Promise<void>;
  /** Three stars, before the start screen. `added`: free spins won. `again`: in the middle of free spins. */
  starsWon(cells: readonly Cell[], added: number, again: boolean): Promise<void>;
  /** Dims the stage for a screen in front of it. */
  curtain(on: boolean): Promise<void>;
  /** Way into the free spins and back. `behind` runs while nothing can be seen. */
  change(toFree: boolean, behind: () => void): Promise<void>;
  /** Free spins left, for the display. */
  left?(n: number): void;
  /** Large words for a moment: new upgrades, goal reached. */
  toast(text: string, big?: boolean): Promise<void>;
  coinsBurst(): void;
}

/** A slot with a look of its own: src/skins/<id>/index.ts exports it as `look`. It is only loaded when the slot is opened. */
export interface SlotLook {
  /** Music tracks are called musik, musik-frei and fanfare. */
  sounds: SoundSet<string>;
  /** Effects that the page around the reels plays. */
  effects: { buy: string; ready: string; built: string };
  /** Loads pictures and fonts for the current size of the slot. */
  load(slot: SlotLike): Promise<void>;
  /** Only after load(). */
  scene(slot: SlotLike, mix: Mixer, money: (cents: number) => string): SlotScene;
}
export type { Place, SlotDef };
