import type { Application } from 'pixi.js';
import { C } from '../core/index.ts';
import type { Cell, Game, Grid, Move, Party, Place, Win } from '../core/index.ts';
import type { Mixer } from '../skins/kit/Mixer.ts';
import { money } from './format.ts';
import type { Show, SlotLook, SlotScene } from './Show.ts';

/** Seconds of game time left in a phase below which the game waits for the scene. */
const NEARLY = 0.04;

/** First reel after two stars, 99 if there is none. */
export function tense(grid: Grid): number {
  let n = 0;
  for (const [c, reel] of grid.entries()) { if (n >= 2) return c; n += reel.filter((s) => s === 'sc').length; }
  return 99;
}

/** Plays what the game reports on the scene of a slot, one thing after another. Reads the game, never changes it. */
export class SceneShow implements Show {
  private readonly app: Application;
  private readonly mix: Mixer;
  private readonly look: SlotLook;
  private p!: Place;
  private scene: SlotScene | null = null;
  /** Things still to be shown. A new scene starts a new list. */
  private open = 0;
  /** Reels that the loaded pictures are made for. */
  private cols = 0;
  private tail: Promise<void> = Promise.resolve();
  private round = 0;
  private quiet = false;
  private phase = '';
  shouting = '';

  constructor(app: Application, mix: Mixer, look: SlotLook) { this.app = app; this.mix = mix; this.look = look; }

  get calm(): boolean { return this.quiet; }
  set calm(on: boolean) { this.quiet = on; if (this.scene) this.scene.calm = on; }
  private get tempo(): number { return this.p.slot.B.tempo; }
  /** The game runs on while something is shown, and stops just before the next phase would begin. */
  get waiting(): boolean { return this.open > 0 && this.p.slot.T <= NEARLY * this.tempo; }

  /** The pictures for the current size of the slot must be loaded. */
  setGame(game: Game): void {
    this.p = game.places[game.current ?? 0]!;
    this.cols = this.p.slot.B.cols;
    this.mix.load(this.look.sounds);
    this.rebuild();
  }
  leave(): void {
    this.round++;
    this.scene?.destroy();
    this.scene = null;
    this.open = 0;
    void this.mix.music(null);
  }

  /** A fresh scene that shows the slot as it is right now. */
  private rebuild(): void {
    const { slot } = this.p;
    this.round++;
    this.open = 0;
    this.tail = Promise.resolve();
    this.shouting = '';
    this.phase = '';
    if (this.cols !== slot.B.cols) { this.fetch(() => {}); return; }
    this.scene?.destroy();
    const s = (this.scene = this.look.scene(slot, this.mix, money));
    s.calm = this.quiet;
    this.app.stage.addChild(s.root);
    this.layout();
    s.enter(slot.running, slot);
    void this.mix.music(slot.running ? 'musik-frei' : 'musik');
  }
  /** More reels are a new cabinet, whose pictures may still be on their way. Until then the old one stays. */
  private fetch(then: () => void): void {
    const { slot } = this.p, { cols } = slot.B, round = ++this.round;
    this.open = 1;
    void this.look.load(slot).then(() => { if (round === this.round) { this.cols = cols; this.rebuild(); then(); } }, (e: unknown) => {
      console.warn('Pictures not loaded, trying again', e);
      setTimeout(() => { if (round === this.round) this.fetch(then); }, 2000);
    });
  }
  layout(): void {
    const { scene, app: { screen: { width, height } } } = this;
    if (!scene) return;
    scene.resize(width, height);
    // Screens stand over the reels and not over a figure beside them.
    document.getElementById('stage')!.style.setProperty('--shift', `${Math.max(0, 2 * scene.middle - width)}px`);
  }
  /** Shows something after everything that came before. */
  private then(job: (s: SlotScene) => Promise<void> | void): void {
    const { round, scene } = this;
    if (!scene) return;
    this.open++;
    const go = this.tail.then(() => (round === this.round ? job(scene) : undefined));
    this.tail = go.catch((e: unknown) => { console.error(e); }).then(() => { if (round === this.round) this.open--; });
  }

  hurry(): boolean { return this.scene?.hurry() ?? false; }

  update(dt: number, _step: number): void {
    const { slot } = this.p, phase = slot.phase === 'offer' || slot.phase === 'summary' ? slot.phase : '';
    if (phase !== this.phase) {
      this.phase = phase;
      if (phase) this.then((s) => { void this.mix.music(phase === 'offer' ? null : 'fanfare'); if (phase === 'summary' && slot.freeSum) s.coinsBurst(); return s.curtain(true); });
    }
    this.scene?.tick(dt);
  }

  // --- what the game reports ---

  onSpin(free: boolean): void {
    // The game only gets here with something left to show when time was skipped.
    if (this.open > 0) this.rebuild();
    const { slot } = this.p, grid = slot.grid.map((reel) => [...reel]), left = slot.left, time = slot.turnTime / this.tempo;
    this.then(async (s) => {
      if (free) s.left?.(left);
      await s.spin(grid, { time, tense: slot.B.free ? tense(grid) : 99 });
      if (free) await s.marks?.(slot);
    });
  }
  onWin(wins: Win[], amount: number, mult: number): void {
    const { slot, bet } = this.p, time = (slot.phase === 'clear' ? C.CLEAR : C.SHOW) / this.tempo;
    this.then((s) => s.wins(wins, amount, bet, { time, mult }));
  }
  onDrop(moves: Move[]): void {
    const grid = this.p.slot.grid.map((reel) => [...reel]);
    this.then((s) => s.drop?.(moves, grid, { time: C.DROP / this.tempo }));
  }
  onRows(rows: number, full: boolean): void { this.then((s) => s.grow?.(rows, full)); }
  /** Shown by marks(), once the free spins are on stage. */
  onMark(_cells: Cell[]): void {}
  onStars(added: number, again: boolean): void {
    const cells = this.p.slot.grid.flatMap((reel, c) => reel.flatMap((id, r): Cell[] => (id === 'sc' ? [{ c, r }] : [])));
    this.shout(`${added} Freispiele`, (s) => s.starsWon(cells, added, again));
  }
  onFree(): void {
    const { slot } = this.p;
    this.then(async (s) => {
      await s.change(true, () => { void this.mix.music('musik-frei'); s.left?.(slot.left); });
      await s.marks?.(slot);
    });
  }
  onSummary(_total: number): void {}
  onRound(total: number, party: Party, free: boolean): void {
    if (free) { this.then((s) => s.change(false, () => { void this.mix.music('musik'); })); return; }
    if (party) this.shout(party === 2 ? 'Mega-Gewinn' : 'Großer Gewinn', (s) => s.bigWin(total, this.p.bet, party === 1 ? 1 : total >= 60 * this.p.bet ? 3 : 2));
  }
  onBuilt(titles: string[], grew: boolean): void {
    const text = titles.length > 2 ? `${titles.length} Upgrades eingebaut` : titles.join('\n');
    const say = () => { this.mix.play(this.look.effects.built); this.shout(text, (s) => s.toast(text)); };
    if (!grew) { say(); return; }
    this.then(() => this.fetch(say));
  }
  onGoal(): void {
    void this.mix.music('fanfare');
    this.then((s) => { s.coinsBurst(); });
    this.shout('Geldziel geschafft!', (s) => s.toast('Geldziel geschafft!', true));
  }
  private shout(text: string, job: (s: SlotScene) => Promise<void>): void {
    this.then(async (s) => { this.shouting = text; await job(s); this.shouting = ''; });
  }
}
