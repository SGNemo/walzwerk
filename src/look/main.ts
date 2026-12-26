import '@fontsource/alfa-slab-one/latin-400.css';
import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-600.css';
import './style.css';
import 'pixi.js/unsafe-eval'; // pages with a strict security policy forbid generated code
import { Application, Assets } from 'pixi.js';
import { rng32, SLOTS } from '../core/index.ts';
import type { Cell, GlutSlot, Grid, SymbolId } from '../core/index.ts';
import { Mixer } from '../skins/kit/Mixer.ts';
import { imageUrl, loadArt, sounds } from '../skins/glut/art.ts';
import { GlutScene } from '../skins/glut/GlutScene.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const money = (cents: number) => (cents / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '\u00a0€';
const BET = 20, FREE = 5;

// The rules are the real ones, only the reels are prepared.
const def = SLOTS[0]!, build = def.build({ reel: 2, lines: 3, joker: 1, free: 1, fire: 1 });
const host = { bet: () => true, payOut: (x: number) => Math.round(x * BET) };
const query = new URLSearchParams(location.search), rng = rng32(Number(query.get('seed')) || crypto.getRandomValues(new Uint32Array(1))[0]!);
const rules = def.create(build, rng, host) as unknown as GlutSlot;
function judge(grid: Grid) {
  rules.grid = grid;
  const wins = rules.findWins();
  return { wins, amount: Math.round(wins.reduce((s, w) => s + w.pay, 0) * BET) };
}
const random = (): Grid => def.create(build, rng, host).grid;
/** Three rows as written, left to right. */
const reels = (...rows: string[]): Grid => rows[0]!.split(' ').map((_, c) => rows.map((r) => r.split(' ')[c] as SymbolId));
const PREPARED = {
  small: reels('b a c st a', 'a a a b d', 'c d st e b'),
  gross: reels('a d b a st', 'c c wi c c', 'b a d st e'),
  mega: reels('b d a st b', 'd wi d d d', 'a c d b a'),
  giga: reels('a e d a c', 'e d e b e', 'c b e e a'),
  stars: reels('sc a b d a', 'b c sc a sc', 'a d c b st'),
};
PREPARED.giga = reels('a c b d a', 'e e wi e e', 'b d c a st');

const app = new Application(), stage = $('stage'), mixer = new Mixer();
await Promise.all([
  app.init({ background: 0x120605, resizeTo: stage, antialias: true, autoDensity: true, resolution: Math.min(2, devicePixelRatio || 1), preference: 'webgl' }),
  ...["400 40px 'Alfa Slab One'", "600 20px 'Barlow Condensed'"].map((f) => document.fonts.load(f).catch(() => [])),
]);
Assets.setPreferences({ preferWorkers: false });
const art = await loadArt(5);
stage.prepend(app.canvas);
$('wait').remove();
mixer.load(sounds);

let scene: GlutScene, busy = false, cash = 2480, inFree = false, last: Grid = reels('b e a d c', 'a wi sc b e', 'c a d e a'), run = 0;
const still = matchMedia('(prefers-reduced-motion: reduce)');
function fresh(free = false): GlutScene {
  scene?.destroy();
  run++;
  scene = new GlutScene(art, mixer, { money }, last);
  scene.calm = still.matches;
  app.stage.addChild(scene.root);
  fit(app.screen.width, app.screen.height);
  scene.enter(free);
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

// --- moments ---

/** First reel after two stars, if any is left. */
function tense(grid: Grid): number {
  let n = 0;
  for (const [c, reel] of grid.entries()) { if (n >= 2) return c; n += reel.filter((s) => s === 'sc').length; }
  return 99;
}
const starsOn = (grid: Grid): Cell[] => grid.flatMap((reel, c) => reel.flatMap((s, r) => (s === 'sc' ? [{ c, r }] : [])));

async function play(grid: Grid): Promise<void> {
  const s = scene;
  busy = true; cash -= BET; hud();
  await s.spin(grid, { tense: tense(grid) });
  last = grid;
  const { wins, amount } = judge(grid);
  if (wins.length) {
    await s.wins(wins, amount, BET);
    await s.bigWin(amount, BET);
    cash += amount; hud();
  }
  const stars = starsOn(grid);
  if (stars.length >= 3) { await s.starsWon(stars); offer(); return; }
  busy = false;
}
function screen(...parts: (HTMLElement | string)[]): HTMLButtonElement {
  const box = $('screen'), go = document.createElement('button');
  go.type = 'button'; go.className = 'go';
  box.replaceChildren(...parts.map((p) => (typeof p === 'string' ? Object.assign(document.createElement('p'), { textContent: p }) : p)), go);
  box.hidden = false;
  go.addEventListener('click', () => { mixer.unlock(); mixer.play('tap'); box.hidden = true; }, { once: true });
  setTimeout(() => go.focus({ preventScroll: true }), 50);
  return go;
}
const title = () => Object.assign(new Image(), { src: imageUrl('word_frei'), alt: 'Freispiele' });
const big = (text: string, extra = '') => Object.assign(document.createElement('p'), { className: `big ${extra}`, textContent: text });

function offer(): void {
  busy = true;
  void scene.curtain(true); void mixer.music(null);
  const go = screen(big(String(FREE)), title(), 'Jeder Joker, der landet, bleibt bis zum Schluss kleben.');
  go.textContent = 'Freispiele starten';
  go.addEventListener('click', () => void freeSpins());
}
/** Reels for the free spins. A new joker lands in every other one. */
function freeGrid(i: number): Grid {
  const g = random().map((reel) => reel.map((s): SymbolId => (s === 'sc' || s === 'wi' ? 'b' : s)));
  const land = [null, [3, 0], null, [1, 1], [2, 2]][i];
  if (land) g[land[0]!]![land[1]!] = 'wi';
  if (i === 3) g[0]![1] = 'd';
  if (i === 4) { g[0]![1] = 'e'; g[4]![1] = 'e'; }
  return g;
}
async function freeSpins(): Promise<void> {
  const s = scene;
  await s.change(true, () => { inFree = true; void mixer.music('musik-frei'); hud('Freispiele', `${FREE} übrig`); });
  await s.stick([{ c: 2, r: 1 }]);
  await s.clock.wait(0.3);
  let sum = 0;
  for (let i = 0; i < FREE; i++) {
    hud('Freispiel', `${i + 1} von ${FREE}`);
    const g = freeGrid(i);
    for (const x of s.sticky) g[x.c]![x.r] = 'wi';
    await s.spin(g, { quick: 0.8 });
    await s.stick(g.flatMap((reel, c) => reel.flatMap((id, r) => (id === 'wi' ? [{ c, r }] : []))));
    last = g;
    const { wins, amount } = judge(g);
    if (wins.length) { await s.wins(wins, amount, BET); await s.bigWin(amount, BET); }
    sum += amount;
    await s.clock.wait(0.25);
  }
  await s.clock.wait(0.5);
  summary(sum);
}
function summary(sum: number): void {
  const s = scene;
  busy = true;
  void s.curtain(true); void mixer.music(null); s.coinsBurst(); mixer.play('tier2');
  const total = big(money(0), 'sum');
  const go = screen(title(), `Gewonnen in ${FREE} Freispielen`, total, `Das ${Math.round(sum / BET).toLocaleString('de-DE')}-Fache deines Einsatzes.`);
  go.textContent = 'Weiter';
  const count = s.clock.run(2.2, (x) => { total.textContent = money(Math.round(sum * (1 - (1 - x) ** 3))); if (x < 1) mixer.play('tick', { gap: 0.06, rate: 1 + x * 0.2 }); });
  void count.then(() => { mixer.play('total'); s.coinsBurst(); });
  go.addEventListener('click', () => { cash += sum; void s.change(false, () => { inFree = false; busy = false; void mixer.music('musik'); hud(); }); });
}

const MOMENTS: [string, string, () => void][] = [
  ['dreh', 'Normaler Dreh', () => { fresh(); void play(random()); }],
  ['klein', 'Kleiner Gewinn', () => { fresh(); void play(PREPARED.small); }],
  ['gross', 'Großer Gewinn', () => { fresh(); void play(PREPARED.gross); }],
  ['mega', 'Mega-Gewinn', () => { fresh(); void play(PREPARED.mega); }],
  ['giga', 'Gigantisch', () => { fresh(); void play(PREPARED.giga); }],
  ['spannung', 'Spannung', () => { fresh(); void play(PREPARED.stars); }],
  ['start', 'Freispiele starten', () => { fresh(); offer(); }],
  ['frei', 'Freispiele', () => { fresh(); void freeSpins(); busy = true; }],
  ['summe', 'Abrechnung', () => { fresh(true); summary(4260); }],
];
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

const spin = $('spin'), skins = { up: `url(${imageUrl('button')})`, down: `url(${imageUrl('button_down')})` };
spin.style.backgroundImage = skins.up;
spin.addEventListener('pointerdown', () => { spin.style.backgroundImage = skins.down; });
for (const e of ['pointerup', 'pointerleave', 'pointercancel']) spin.addEventListener(e, () => { spin.style.backgroundImage = skins.up; });
spin.addEventListener('click', () => { mixer.unlock(); mixer.play('tap'); if (scene.hurry() || busy || inFree) return; for (const b of $('moments').children) b.setAttribute('aria-pressed', 'false'); void play(random()); });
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
Object.assign(window, { look: { show, app, get scene() { return scene; }, async skip(seconds: number) { app.ticker.stop(); for (let t = 0; t < seconds; t += 0.02) { scene.tick(0.02); await null; await null; await null; await null; } app.render(); } } });
