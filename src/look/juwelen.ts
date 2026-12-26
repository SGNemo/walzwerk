import '@fontsource/cinzel/latin-800.css';
import '@fontsource/cinzel/latin-900.css';
import '@fontsource/josefin-sans/latin-600.css';
import './juwelen.css';
import 'pixi.js/unsafe-eval'; // pages with a strict security policy forbid generated code
import { JUWELEN, JuwelenSlot, rng32 } from '../core/index.ts';
import type { Cell, Grid, Move, SymbolId, Win } from '../core/index.ts';
import { loadArt, sounds, wordCanvas } from '../skins/juwelen/art.ts';
import { JuwelenScene } from '../skins/juwelen/JuwelenScene.ts';
import { $, line, money, Shell } from './shell.ts';

const BET = 100, FREE = 5;
// The rules are the real ones, only some of the grids are prepared.
const build = JUWELEN.build({ field: 2, chain: 1, joker: 2, free: 1, ahead: 1, big: 1 });
const query = new URLSearchParams(location.search), rng = rng32(Number(query.get('seed')) || crypto.getRandomValues(new Uint32Array(1))[0]!);
const host = { bet: () => true, payOut: (x: number) => Math.round(x * BET) };
interface Step { wins: Win[]; amount: number; mult: number; fields: (Cell & { x: number })[]; moves: Move[] }

/** The real slot, moved on by hand instead of by its clock. */
class Demo extends JuwelenSlot {
  random(): Grid { return this.freshGrid(); }
  begin(grid: Grid): void { this.grid = grid.map((r) => [...r]); this.step = 0; this.mult = 1; }
  next(): Step | null {
    const wins = this.findWins(); if (!wins.length || this.step >= 12) return null;
    this.step++;
    const { mult } = this, amount = Math.round(wins.reduce((s, w) => s + w.pay, 0) * mult * BET);
    this.cells = [...new Map(wins.flatMap((w) => w.cells).map((x) => [`${x.c},${x.r}`, x])).values()]; this.afterWin();
    const fields = this.hot ? this.cells.map((x) => ({ ...x, x: this.fields[x.c]![x.r]! })) : [], moves = this.collapse(this.cells);
    return { wins, amount, mult, fields, moves };
  }
  open(): (Cell & { x: number })[] { this.hot = true; this.beforeFree(); return this.saveFree(); }
  close(): void { this.hot = false; this.endFree(); }
  /** What the grid pays at once, and whether a strong field takes part. */
  weigh(grid: Grid): number { const was = this.grid; this.grid = grid; const wins = this.findWins(); this.grid = was; return wins.reduce((s, w) => s + w.pay, 0) * (Math.max(1, ...wins.map((w) => w.mult ?? 1)) > 1 ? 1 : 0.4); }
}
const demo = new Demo(build, rng, host);
/** Six rows as written, left to right. */
const table = (...rows: string[]): Grid => rows[0]!.split(' ').map((_, c) => rows.map((r) => r.split(' ')[c] as SymbolId));
const PREPARED = {
  small: table('a d b c a b', 'c b d a c d', 'd b b st a c', 'a c b b d a', 'c a d c b e', 'b d a e c a'),
  gross: table('a b c a d b', 'c d d d b c', 'b d wi d d a', 'a c d a b c', 'c b a st c a', 'b a c b a d'),
  mega: table('a b c a b d', 'c e e e a c', 'b a e wi e b', 'd c a e e a', 'a b st c a d', 'c a d b c b'),
  giga: table('e e e a b c', 'e e wi e a d', 'b e e e e a', 'c a e e e b', 'a d b e c a', 'd c a b d c'),
  stars: table('a b a c d a', 'b sc c a b c', 'd a b d a b', 'c d st sc c d', 'a c d b a sc', 'b a b a d c'),
};

const shell = new Shell<JuwelenScene>(), { mixer } = shell;
const [art] = await Promise.all([loadArt(), shell.start(sounds, 0x05071a)]);
$('wait').remove();
const still = matchMedia('(prefers-reduced-motion: reduce)');
let busy = false, cash = 24800, last: Grid = PREPARED.small;

function hud(label = 'Einsatz', value = money(BET)): void { $('cash').textContent = money(cash); $('stakeLabel').textContent = label; $('stake').textContent = value; }
function fresh(free = false): JuwelenScene {
  const s = shell.use(new JuwelenScene(art, mixer, { money }, last)); s.calm = still.matches; s.enter(free); demo.close(); busy = false; hud(); void mixer.music(free ? 'musik-frei' : 'musik'); return s;
}
/** First column after two stars, if any is left. */
function tense(grid: Grid): number { let n = 0; for (const [c, reel] of grid.entries()) { if (n >= 2) return c; n += reel.filter((s) => s === 'sc').length; } return 99; }

/** A spin with everything that falls after it. Returns the winnings. */
async function turn(s: JuwelenScene, grid: Grid, quick = 1): Promise<number> {
  await s.spin(grid, { tense: demo.hot ? 99 : tense(grid), quick });
  demo.begin(grid); let sum = 0;
  for (let step = demo.next(); step; step = demo.next()) {
    await s.wins(step.wins, { bet: BET, mult: step.mult, amount: step.amount, fields: step.fields }); sum += step.amount;
    await s.drop(step.moves, demo.grid); if (!demo.hot) s.setChain(demo.mult);
  }
  last = demo.grid.map((r) => [...r]);
  await s.bigWin(sum, BET);
  return sum;
}
async function play(grid: Grid): Promise<void> {
  if (busy) return;
  busy = true; const s = shell.scene; cash -= BET; hud();
  cash += await turn(s, grid); hud();
  const stars = last.flatMap((reel, c) => reel.flatMap((id, r) => (id === 'sc' ? [{ c, r }] : [])));
  if (stars.length >= 3) { await s.starsWon(stars); offer(); return; }
  busy = false;
}
const title = () => { const c = wordCanvas(['Freispiele']); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Freispiele'); return c; };

function offer(): void {
  busy = true; void shell.scene.curtain(true); void mixer.music(null);
  shell.screen('Freispiele starten', line('big', String(FREE)), title(), 'Wo Steine zersplittern, bleibt ein Multiplikator liegen und wächst bis zum Schluss.').addEventListener('click', () => void freeSpins());
}
/** Of some random grids the one that shows the fields best. The rules stay the real ones. */
function freeGrid(): Grid {
  const all = Array.from({ length: 60 }, () => demo.random().map((reel) => reel.map((s): SymbolId => (s === 'sc' ? 'a' : s)))), rated = all.map((g) => ({ g, v: demo.weigh(g) })).sort((a, b) => a.v - b.v);
  return rated[Math.floor(rated.length * 0.85)]!.g;
}
async function freeSpins(): Promise<void> {
  const s = shell.scene; busy = true;
  await s.change(true, () => { void mixer.music('musik-frei'); hud('Freispiele', String(FREE)); });
  await s.mark(demo.open());
  let sum = 0;
  for (let i = 0; i < FREE; i++) { hud('Freispiel', `${i + 1} von ${FREE}`); sum += await turn(s, freeGrid(), 0.85); await s.clock.wait(0.35); }
  await s.clock.wait(0.5); summary(sum);
}
function summary(sum: number): void {
  const s = shell.scene; busy = true; void s.curtain(true); void mixer.music('fanfare'); s.gemsBurst();
  const total = line('big sum', money(0)), go = shell.screen('Weiter', title(), `Beute aus ${FREE} Freispielen`, total, `Das ${Math.round(sum / BET).toLocaleString('de-DE')}-Fache deines Einsatzes.`);
  void s.clock.run(2.2, (x) => { total.textContent = money(Math.round(sum * (1 - (1 - x) ** 3))); if (x < 1) mixer.play('tick', { gap: 0.06, rate: 1 + x * 0.2 }); }).then(() => { mixer.play('total'); s.gemsBurst(); });
  go.addEventListener('click', () => { cash += sum; demo.close(); void s.change(false, () => { busy = false; void mixer.music('musik'); hud(); }); });
}
/** Straight into the free spins, with fields that are already hot. */
async function strike(): Promise<void> {
  const s = fresh(true); busy = true; demo.open(); hud('Freispiel', `3 von ${FREE}`);
  for (const [c, r, x] of [[1, 1, 5], [2, 1, 9], [2, 2, 15], [3, 2, 7], [1, 3, 3], [4, 4, 5], [0, 5, 3]] as const) demo.fields[c]![r] = x;
  demo.fields.forEach((reel, c) => reel.forEach((x, r) => { if (x) s.board.setField({ c, r }, x); }));
  await turn(s, PREPARED.gross); busy = false;
}

shell.setMoments([
  ['dreh', 'Normaler Dreh', () => { fresh(); void play(demo.random()); }],
  ['klein', 'Kleiner Gewinn', () => { fresh(); void play(PREPARED.small); }],
  ['gross', 'Fette Beute', () => { fresh(); void play(PREPARED.gross); }],
  ['mega', 'Meisterstück', () => { fresh(); void play(PREPARED.mega); }],
  ['giga', 'Jahrhundertcoup', () => { fresh(); void play(PREPARED.giga); }],
  ['spannung', 'Spannung', () => { fresh(); void play(PREPARED.stars); }],
  ['start', 'Freispiele starten', () => { fresh(); offer(); }],
  ['frei', 'Freispiele', () => { fresh(); void freeSpins(); }],
  ['feld', 'Feld schlägt zu', () => void strike()],
  ['summe', 'Abrechnung', () => { fresh(true); summary(18640); }],
]);
shell.onSpin(() => { if (busy) return; shell.free(); void play(demo.random()); });
fresh();
