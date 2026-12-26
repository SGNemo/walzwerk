import '@fontsource/barlow-condensed/latin-600.css';
import './wildwuchs.css';
import 'pixi.js/unsafe-eval'; // pages with a strict security policy forbid generated code
import { Application, Assets } from 'pixi.js';
import { rng32, SLOTS } from '../core/index.ts';
import type { Cell, Grid, Move, SlotEvents, Win } from '../core/index.ts';
import type { WildwuchsBuild, WildwuchsSlot } from '../core/index.ts';
import { Mixer } from '../skins/kit/Mixer.ts';
import { loadArt, sounds } from '../skins/wildwuchs/art.ts';
import { TIERS, WildwuchsScene } from '../skins/wildwuchs/WildwuchsScene.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const money = (cents: number) => (cents / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '\u00a0€';
const BET = 1000;

// --- the real rules, fully upgraded apart from the prices ---

const def = SLOTS[2]!, build = def.build({ reel: 2, row: 1, growth: 1, joker: 1, free: 1, tower: 2, high: 0, stars: 1, leaf: 1 }) as WildwuchsBuild;
type Step = { kind: 'spin'; free: boolean } | { kind: 'win'; wins: Win[]; amount: number; mult: number } | { kind: 'rows'; rows: number; full: boolean } | { kind: 'drop'; moves: Move[] } | { kind: 'stars'; added: number; again: boolean } | { kind: 'offer'; spins: number } | { kind: 'summary'; total: number; spins: number } | { kind: 'round'; total: number };
/** A slot of the game, moved on by hand: every call of next() gives what happened in one phase. */
class Run {
  readonly slot: WildwuchsSlot;
  private steps: Step[] = [];
  constructor(seed: number) {
    const on = (s: Step) => { this.steps.push(s); };
    const events: SlotEvents = { spin: (free) => on({ kind: 'spin', free }), win: (wins, amount, mult) => on({ kind: 'win', wins, amount, mult }), rows: (rows, full) => on({ kind: 'rows', rows, full }), drop: (moves) => on({ kind: 'drop', moves }), stars: (added, again) => on({ kind: 'stars', added, again }), offer: (spins) => on({ kind: 'offer', spins }), summary: (total, spins) => on({ kind: 'summary', total, spins }), round: (total) => on({ kind: 'round', total }) };
    this.slot = def.create(build, rng32(seed), { bet: () => true, payOut: (x) => Math.round(x * BET), ...events }) as unknown as WildwuchsSlot;
    this.slot.auto = false;
  }
  next(): Step[] { this.steps = []; this.slot.tick(99); return this.steps; }
  spin(): void { this.slot.want = true; }
  /** Straight into the free spins. */
  free(spins: number): void { this.slot.load({ left: spins, played: 0, sum: 0, running: false, extra: null }); this.steps = []; this.slot.start(); }
}
/** Plays rounds in advance until one fits. */
function find(fits: (steps: Step[], run: Run) => boolean, free = 0): number {
  for (let i = 0; i < 40000; i++) {
    const seed = Math.floor(rnd() * 2 ** 31), run = new Run(seed), steps: Step[] = [];
    if (free) run.free(free); else run.spin();
    while (steps.length < 400) { const s = run.next(); steps.push(...s); if (s.some((x) => x.kind === 'round' || x.kind === 'offer' || x.kind === 'summary')) break; }
    if (fits(steps, run)) return seed;
  }
  throw new Error('no fitting round');
}
const query = new URLSearchParams(location.search), rnd = rng32(Number(query.get('seed')) || crypto.getRandomValues(new Uint32Array(1))[0]!);
const paid = (steps: Step[]) => steps.reduce((s, x) => s + (x.kind === 'win' ? x.amount : 0), 0) / BET;
const falls = (steps: Step[]) => steps.filter((x) => x.kind === 'win').length;
const noFree = (steps: Step[]) => !steps.some((x) => x.kind === 'offer');

const app = new Application(), stage = $('stage'), mixer = new Mixer();
await app.init({ background: 0x12042a, resizeTo: stage, antialias: true, autoDensity: true, resolution: Math.min(2, devicePixelRatio || 1), preference: 'webgl' });
Assets.setPreferences({ preferWorkers: false });
const art = await loadArt(build.cols);
stage.prepend(app.canvas);
$('wait').remove();
mixer.load(sounds);

let scene: WildwuchsScene, run = new Run(1), busy = false, cash = 248000, inFree = false, last: Grid = run.slot.grid.map((r) => [...r]), highest = 0;
const still = matchMedia('(prefers-reduced-motion: reduce)');
function fresh(free = false): WildwuchsScene {
  scene?.destroy();
  scene = new WildwuchsScene(art, mixer, { money }, last.map((r) => r.slice(-build.rows)));
  scene.calm = still.matches;
  app.stage.addChild(scene.root);
  scene.enter(free);
  fit(app.screen.width, app.screen.height);
  inFree = free; busy = false;
  $('screen').hidden = true;
  void mixer.music(free ? 'musik-frei' : 'musik');
  hud();
  return scene;
}
function hud(label = 'Einsatz', value = money(BET)): void { $('cash').textContent = money(cash); $('stakeLabel').textContent = label; $('stake').textContent = value; }
function fit(w: number, h: number): void { scene.resize(w, h); $('screen').style.left = `${Math.max(0, 2 * scene.middle - w)}px`; }
app.renderer.on('resize', (w: number, h: number) => { if (scene) fit(w, h); });
new ResizeObserver(() => app.resize()).observe(stage);
app.ticker.add((t) => scene?.tick(t.deltaMS / 1000));

// --- shows what the slot does ---

/** First reel after two stars, if any is left. */
function tense(grid: Grid): number { let n = 0; for (const [c, reel] of grid.entries()) { if (n >= 2) return c; n += reel.filter((s) => s === 'sc').length; } return 99; }
const starsOn = (grid: Grid): Cell[] => grid.flatMap((reel, c) => reel.flatMap((s, r) => (s === 'sc' ? [{ c, r }] : [])));

/** Until the round is over or a screen waits. */
async function perform(): Promise<void> {
  const s = scene, { slot } = run;
  busy = true;
  let sum = 0, winSum = 0;
  const big = async () => { if (sum) await s.bigWin(sum, BET); if (sum && !inFree) { cash += sum; hud(); } winSum += sum; sum = 0; };
  for (;;) {
    const steps = run.next();
    if (s !== scene) return;
    for (const x of steps) {
      if (x.kind === 'spin') {
        await big();
        if (x.free) { hud('Freispiel', `${slot.played} von ${slot.played + slot.left}`); await s.clock.wait(0.25); }
        await s.spin(slot.grid.map((r) => [...r]), { tense: x.free ? 99 : tense(slot.grid) });
      }
      if (x.kind === 'win') { sum += x.amount; await s.wins(x.wins, x.amount, BET, { mult: x.mult }); }
      if (x.kind === 'rows' && slot.hot) { highest = Math.max(highest, x.rows); await s.grow(x.rows, x.full); }
      if (x.kind === 'drop') await s.drop(x.moves, slot.grid);
      if (x.kind === 'stars') { await s.starsWon(starsOn(slot.grid), x.added, x.again); if (x.again) hud('Freispiel', `${slot.played} von ${slot.played + slot.left}`); }
      if (x.kind === 'offer') { await big(); last = slot.grid.map((r) => [...r]); offer(x.spins); return; }
      if (x.kind === 'summary') { await big(); await s.clock.wait(0.5); last = slot.grid.map((r) => [...r]); summary(x.total, x.spins, highest); return; }
      if (x.kind === 'round') { await big(); last = slot.grid.map((r) => [...r]); busy = false; return; }
    }
  }
}
function play(seed: number): void { run = new Run(seed); run.spin(); cash -= BET; hud(); void perform(); }

function screen(...parts: HTMLElement[]): HTMLButtonElement {
  const box = $('screen'), go = document.createElement('button');
  go.type = 'button'; go.className = 'go';
  box.replaceChildren(...parts, go);
  box.hidden = false;
  go.addEventListener('click', () => { mixer.unlock(); mixer.play('tap'); box.hidden = true; }, { once: true });
  setTimeout(() => go.focus({ preventScroll: true }), 50);
  return go;
}
const p = (className: string, textContent: string) => Object.assign(document.createElement('p'), { className, textContent });

function offer(spins: number): void {
  busy = true;
  const s = scene;
  void s.curtain(true); void mixer.music(null);
  const go = screen(p('big', String(spins)), p('word', 'Freispiele'), p('note', `Jeder Gewinn schiebt eine Reihe dazu, bis ${build.growTo}. Und er dreht durch.`));
  go.textContent = 'Freispiele starten';
  go.addEventListener('click', () => { run.slot.start(); highest = run.slot.rows; void s.change(true, () => { inFree = true; void mixer.music('musik-frei'); hud('Freispiele', `${spins} übrig`); }).then(() => perform()); });
}
function summary(sum: number, spins: number, top: number): void {
  const s = scene;
  busy = true;
  void s.curtain(true); void mixer.music('fanfare'); s.coinsBurst();
  const total = p('big sum', money(0));
  const go = screen(p('word', 'Abrechnung'), total, p('note', `${spins} Freispiele, bis auf ${top} Reihen gewuchert. Das ${Math.round(sum / BET).toLocaleString('de-DE')}-Fache deines Einsatzes.`));
  go.textContent = 'Weiter';
  void s.clock.run(2, (x) => { total.textContent = money(Math.round(sum * (1 - (1 - x) ** 3))); if (x < 1) mixer.play('tick', { gap: 0.06, rate: 1 + x * 0.3 }); }).then(() => { mixer.play('total'); s.coinsBurst(); });
  go.addEventListener('click', () => { cash += sum; void s.change(false, () => { inFree = false; busy = false; void mixer.music('musik'); hud(); void s.grow(build.rows); }); });
}

const MOMENTS: [string, string, () => void][] = [
  ['dreh', 'Normaler Dreh', () => { fresh(); play(find((s) => !paid(s) && noFree(s))); }],
  ['klein', 'Kleiner Gewinn', () => { fresh(); play(find((s) => paid(s) > 0.8 && paid(s) < 5 && falls(s) === 1 && noFree(s))); }],
  ['kette', 'Kaskade', () => { fresh(); play(find((s) => falls(s) >= 4 && paid(s) < 10 && noFree(s))); }],
  ['wild', 'Wild!', () => { fresh(); play(find((s) => paid(s) > 13 && paid(s) < 24 && falls(s) < 4 && noFree(s))); }],
  ['irre', 'Irre!', () => { fresh(); play(find((s) => paid(s) > 28 && paid(s) < 55 && falls(s) < 5 && noFree(s))); }],
  ['voellig', 'Völlig irre!', () => { fresh(); play(find((s) => paid(s) > 65 && falls(s) < 6 && noFree(s))); }],
  ['spannung', 'Spannung', () => { fresh(); play(find((s, r) => s.at(-1)?.kind === 'offer' && !falls(s) && tense(r.slot.grid) === 3)); }],
  ['start', 'Freispiele starten', () => { fresh(); run = new Run(find(FREE, 5)); run.slot.load({ left: 5, played: 0, sum: 0, running: false, extra: null }); offer(5); }],
  ['frei', 'Freispiele', () => { fresh(true); run = new Run(find(FREE, 5)); run.free(5); highest = run.slot.rows; void perform(); }],
  ['hoch', 'Volle Höhe', () => { fresh(true); run = new Run(find((s) => s.findIndex((x) => x.kind === 'rows' && x.full) in FAST, 5)); run.free(5); highest = run.slot.rows; void perform(); }],
  ['summe', 'Abrechnung', () => { fresh(true); summary(128640, 7, 8); }],
];
/** Eight rows within the first few phases. */
const FAST = Array.from({ length: 16 });
function FREE(s: Step[]): boolean { return s.some((x) => x.kind === 'rows' && x.full) && s.length < 60 && paid(s) > 40; }
function show(id: string): void {
  for (const b of $('moments').children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.id === id));
  MOMENTS.find((m) => m[0] === id)?.[2]();
}
$('moments').append(...MOMENTS.map(([id, label]) => {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: label });
  b.dataset.id = id;
  b.addEventListener('click', () => { mixer.unlock(); show(id); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); });
  return b;
}));

// --- controls ---

$('spin').addEventListener('click', () => { mixer.unlock(); mixer.play('tap'); if (scene.hurry() || busy || inFree) return; for (const b of $('moments').children) b.setAttribute('aria-pressed', 'false'); play(Math.floor(rnd() * 2 ** 31)); });
app.canvas.addEventListener('pointerdown', () => { mixer.unlock(); scene.hurry(); });

const KEY = 'walzwerk-look-ton';
try { mixer.volume = { ...mixer.volume, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { /* starts with the usual volume */ }
for (const k of ['music', 'fx'] as const) {
  const input = $<HTMLInputElement>(k);
  input.value = String(Math.round(mixer.volume[k] * 100));
  input.addEventListener('input', () => { mixer.unlock(); mixer.setVolume({ [k]: Number(input.value) / 100 }); if (k === 'fx') mixer.play('star1', { gap: 0.25 }); try { localStorage.setItem(KEY, JSON.stringify(mixer.volume)); } catch { /* not stored */ } });
}
$('sound').addEventListener('click', () => { mixer.unlock(); const open = $('mixer').hidden; $('mixer').hidden = !open; $('sound').setAttribute('aria-expanded', String(open)); });
document.addEventListener('visibilitychange', () => mixer.pause(document.hidden));

fresh();
Object.assign(window, { look: { TIERS, show, app, get scene() { return scene; }, async skip(seconds: number) { app.ticker.stop(); for (let t = 0; t < seconds; t += 0.02) { scene.tick(0.02); for (let i = 0; i < 12; i++) await null; } app.render(); } } });
