import '@fontsource/chakra-petch/latin-500.css';
import '@fontsource/chakra-petch/latin-600.css';
import '@fontsource/chakra-petch/latin-700.css';
import './ui/style.css';
import 'pixi.js/unsafe-eval'; // pages with a strict security policy forbid generated code
import { Application } from 'pixi.js';
import { Game, MONEY, rng32, SLOTS } from './core/index.ts';
import type { GameEvents, Save } from './core/index.ts';
import { loadGame, loadSettings, saveGame, saveSettings } from './store.ts';
import { dialogOpen, goalReached, intro, menu, welcomeBack } from './ui/dialogs.ts';
import { $, setText } from './ui/dom.ts';
import { Lobby } from './ui/Lobby.ts';
import { Overlay } from './ui/Overlay.ts';
import { Panel } from './ui/Panel.ts';
import { price, span } from './view/format.ts';
import { skinOf } from './view/skins/index.ts';
import { Sound } from './view/sound.ts';
import { Stage } from './view/Stage.ts';

const host = $('stage');
const app = new Application();
await Promise.all([
  app.init({ backgroundAlpha: 0, resizeTo: host, antialias: true, autoDensity: true, resolution: Math.min(2, window.devicePixelRatio || 1), preference: 'webgl' }),
  ...[500, 600, 700].map((w) => document.fonts.load(`${w} 48px 'Chakra Petch'`).catch(() => [])),
]);
host.prepend(app.canvas);

// ?seed=5 replays the same spins and ?test opens the game to the playthrough script. Both start afresh and store nothing.
// ?test&slot=3 starts at slot 3 with the money that a player brings along.
const query = new URLSearchParams(location.search), seed = Number(query.get('seed')), testing = query.has('test') || seed > 0;
const rng = rng32(seed || crypto.getRandomValues(new Uint32Array(1))[0]!);

const settings = testing ? { sound: false, auto: true } : loadSettings();
const sound = new Sound();
sound.on = settings.sound;
let stored = true, unsaved = 0;
/** Milliseconds that the playthrough script has skipped. */
let skipped = 0;

const events: GameEvents = {
  spin: (free) => stage.onSpin(free),
  win: (wins, amount, mult) => stage.onWin(wins, amount, mult),
  drop: (moves) => stage.onDrop(moves),
  rows: (rows, full) => stage.onRows(rows, full),
  mark: (cells) => stage.onMark(cells),
  stars: (added, again) => stage.onStars(added, again),
  offer: () => save(),
  free: () => stage.onFree(),
  summary: (total) => stage.onSummary(total),
  round: (total, party, free) => { stage.onRound(total, party, free); save(); },
  built: (titles, grew) => stage.onBuilt(titles, grew),
  goal: () => { stage.onGoal(); save(); setTimeout(celebrate, 2300); },
};
function create(from: Save | null): Game {
  const g = new Game(rng, events, from);
  for (const p of g.places) p.slot.auto = settings.auto;
  return g;
}
function jumpTo(slot: number): Save {
  const s = new Game(rng).toSave();
  s.slots.forEach((x, i) => { x.won = i < slot; });
  return { ...s, cash: [MONEY.START, 45000, 550000][slot]!, current: slot };
}

const loaded = testing ? { save: null, outdated: false } : loadGame();
const jump = testing ? Math.min(SLOTS.length, Number(query.get('slot')) || 1) - 1 : 0;
let game = create(jump ? jumpTo(jump) : loaded.save);
const stage = new Stage(app, sound, game);
const panel = new Panel(game, (id) => {
  if (!game.buy(id)) return;
  sound.buy();
  panel.update();
  save();
});
panel.onReady = () => sound.ready();
const overlay = new Overlay(() => game.place?.slot.start());
const lobby = new Lobby((index) => { sound.unlock(); if (game.enter(index)) { show(); save(); } }, openMenu);

function save(): void {
  unsaved = 0;
  if (!testing) stored = saveGame(game.toSave());
}
/** Lobby or the current slot. */
function show(): void {
  const inside = game.current !== null;
  $('lobby').hidden = inside;
  $('game').hidden = !inside;
  if (!inside) { lobby.show(game); return; }
  game.place!.slot.auto = settings.auto;
  panel.setGame(game);
  app.resize();
  stage.setGame(game);
}
function toLobby(): void {
  game.leave();
  show();
  save();
}
function celebrate(): void {
  const { place } = game;
  if (!game.paused || !place) return; // left or started over in the meantime
  goalReached(game, place, (next) => {
    game.resume();
    if (next) { game.enter(place.index + 1); show(); }
    save();
  });
}
function openMenu(): void {
  menu(game, { stored, sound: settings.sound, toggleSound, restart: () => { game = create(null); game.settle(Date.now()); game.enter(0); show(); save(); } });
}

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const still = () => { stage.calm = motion.matches; };
motion.addEventListener('change', still);
still();
app.renderer.on('resize', () => stage.layout());

// --- controls ---
function controls(): void {
  $('auto').setAttribute('aria-pressed', String(settings.auto));
  $('sound').setAttribute('aria-pressed', String(settings.sound));
  $('spin').hidden = settings.auto;
  if (!testing) saveSettings(settings);
}
function toggleSound(): void { sound.on = settings.sound = !settings.sound; sound.unlock(); controls(); }
/** The big button and the space bar: start free spins, close the summary, or spin. */
function act(): void {
  const slot = game.place?.slot;
  if (!slot) return;
  if (slot.phase === 'offer' || slot.phase === 'summary') slot.start();
  else if (!slot.auto && slot.resting) slot.want = true;
}
function changeStake(by: -1 | 1): void { if (game.changeStake(by)) { game.place!.slot.broke = false; panel.update(); save(); } }
$('spin').addEventListener('click', act);
$('auto').addEventListener('click', () => { settings.auto = !settings.auto; if (game.place) game.place.slot.auto = settings.auto; controls(); });
$('less').addEventListener('click', () => changeStake(-1));
$('more').addEventListener('click', () => changeStake(1));
$('sound').addEventListener('click', toggleSound);
$('menu').addEventListener('click', openMenu);
$('back').addEventListener('click', () => { if (!game.paused) toLobby(); });
$('note').querySelector('button')!.addEventListener('click', () => { if (game.place!.stake > 0) changeStake(-1); else toLobby(); });
addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || dialogOpen() || !game.place) return;
  const { phase } = game.place.slot;
  if (settings.auto && phase !== 'offer' && phase !== 'summary') return;
  e.preventDefault(); // otherwise it also presses the focused button
  if (!e.repeat) act();
});
for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, () => sound.unlock());
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
controls();
if (!loaded.save && !jump) game.enter(0);
show();
if (!loaded.save && !jump) intro(game, loaded.outdated, () => { sound.unlock(); save(); });

/** Friendly words when the money does not reach for the next spin. */
function note(): void {
  const { place } = game, box = $('note'), stake = place ? game.stakeOf(place) : 0;
  const short = !!place && place.slot.resting && game.cash < stake;
  if (box.hidden === short) box.hidden = !short;
  if (!short) return;
  const seconds = Math.ceil(game.waiting), when = seconds > 90 ? span(seconds) : `${seconds}\u00a0s`;
  setText(box.querySelector('span')!, `Für ${price(stake)} reicht die Kasse gerade nicht. In ${when} ist genug da${settings.auto ? ', dann geht es von allein weiter' : ''}.`);
  const button = box.querySelector('button')!, lower = place.stake > 0, other = !lower && place.index > 0;
  button.hidden = !lower && !other;
  setText(button, lower ? 'Einsatz senken' : 'Zu einem billigeren Slot');
}

/** Small steps keep the timing the same on slow and fast screens. */
const STEP = 1 / 60;
let wasTall = false;
app.ticker.add(({ deltaMS }) => {
  const dt = Math.min(0.05, deltaMS / 1000);
  const gain = game.settle(Date.now() + skipped);
  if (gain.seconds >= MONEY.AWAY && gain.cents > 0) { save(); if (!dialogOpen() && !game.paused) welcomeBack(game, gain); }
  if ((unsaved += dt) > 5) save();
  const { place } = game;
  if (!place) { lobby.update(game); return; }
  let step = 0;
  if (!dialogOpen() && !game.paused) {
    for (let left = dt; left > 1e-6 && !game.paused; left -= STEP) {
      const s = Math.min(STEP, left);
      game.tick(s);
      step += s;
    }
  }
  // Growing reels need the height of the screen, so on a phone the upgrades step aside for them.
  const { slot } = place, tall = !!skinOf(place.def).grows && slot.running;
  if ($('game').classList.toggle('tall', tall) !== wasTall) { wasTall = tall; app.resize(); }
  stage.update(dt, step * slot.B.tempo);
  panel.update();
  overlay.update(place);
  note();
  $<HTMLButtonElement>('spin').disabled = !slot.resting || game.cash < game.stakeOf(place);
});

if (testing) {
  Object.assign(window, { walzwerk: {
    game: () => game,
    skip: (seconds: number) => { skipped += seconds * 1000; for (let t = 0; t < seconds && !game.paused; t += STEP) game.tick(STEP); },
    banner: () => stage.shouting,
  } });
}
