import '@fontsource/chakra-petch/latin-500.css';
import '@fontsource/chakra-petch/latin-600.css';
import '@fontsource/chakra-petch/latin-700.css';
import './ui/style.css';
import 'pixi.js/unsafe-eval'; // pages with a strict security policy forbid generated code
import { Application } from 'pixi.js';
import { describe, Game, MACHINES, rng32 } from './core/index.ts';
import type { GameEvents, Save } from './core/index.ts';
import { loadGame, loadSettings, saveGame, saveSettings } from './store.ts';
import { dialogOpen, goalReached, intro, menu } from './ui/dialogs.ts';
import { $, Panel } from './ui/Panel.ts';
import { Sound } from './view/sound.ts';
import { Stage } from './view/Stage.ts';

const host = $('stage');
const app = new Application();
await Promise.all([
  app.init({ backgroundAlpha: 0, resizeTo: host, antialias: true, autoDensity: true, resolution: Math.min(2, window.devicePixelRatio || 1), preference: 'webgl' }),
  ...[500, 600, 700].map((w) => document.fonts.load(`${w} 48px 'Chakra Petch'`).catch(() => [])),
]);
host.append(app.canvas);

// ?seed=5 replays the same spins and ?test opens the game to the playthrough script. Both start afresh and store nothing. ?test&machine=3 starts at machine 3.
const query = new URLSearchParams(location.search), seed = Number(query.get('seed')), testing = query.has('test') || seed > 0;
const rng = rng32(seed || crypto.getRandomValues(new Uint32Array(1))[0]!);

const settings = testing ? { speed: 1 as const, sound: false, auto: true } : loadSettings();
const sound = new Sound();
sound.on = settings.sound;
let speed: number = settings.speed, stored = true, unsaved = 0;

const events: GameEvents = {
  spin: (hot, stuck) => stage.onSpin(hot, stuck),
  win: (wins, amount, mult, _step, hot, cascades) => stage.onWin(wins, amount, mult, hot, cascades),
  drop: (moves) => stage.onDrop(moves),
  rows: (rows, full) => stage.onRows(rows, full),
  rage: () => stage.onFree(),
  round: (total, party, free) => { stage.onRound(total, party, free); save(); },
  built: (id, changes, grew) => stage.onBuilt(describe(game.mi, id).title, changes, grew),
  goal: () => { stage.onGoal(); save(); setTimeout(celebrate, 2300); },
};
const create = (from: Save | null) => { const g = new Game(rng, events, from); g.slot.auto = settings.auto; return g; };

const jump = testing ? Math.min(MACHINES.length, Number(query.get('machine')) || 1) - 1 : 0;
const old = !testing ? loadGame() : jump ? { ...new Game(rng).toSave(), mi: jump, finished: [82, 21600].slice(0, jump) } : null;
let game = create(old);
const stage = new Stage(app, sound, game);
const panel = new Panel(game, (id) => {
  if (!game.buy(id)) return;
  sound.buy();
  panel.update();
  save();
});
panel.onReady = () => sound.ready();

function save(): void {
  unsaved = 0;
  if (!testing) stored = saveGame(game.toSave());
}
function show(): void {
  panel.setGame(game);
  stage.setGame(game);
}
function celebrate(): void {
  if (!game.won) return; // started over in the meantime
  goalReached(game, () => {
    if (game.hasNext) game.next(); else game.keepOn();
    show();
    save();
  });
}

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const still = () => { stage.calm = motion.matches; };
motion.addEventListener('change', still);
still();
show();
app.renderer.on('resize', () => stage.layout());

// --- controls ---
function controls(): void {
  $('auto').setAttribute('aria-pressed', String(settings.auto));
  $('sound').setAttribute('aria-pressed', String(settings.sound));
  $('speed').textContent = `Tempo ×${settings.speed}`;
  $('spin').hidden = settings.auto;
  if (!testing) saveSettings(settings);
}
const spin = () => { if (!game.slot.auto && game.slot.phase === 'idle') game.slot.want = true; };
$('spin').addEventListener('click', spin);
$('auto').addEventListener('click', () => { settings.auto = game.slot.auto = !settings.auto; controls(); });
$('speed').addEventListener('click', () => { speed = settings.speed = (settings.speed % 3 + 1) as 1 | 2 | 3; controls(); });
$('sound').addEventListener('click', () => { sound.on = settings.sound = !settings.sound; sound.unlock(); controls(); });
$('menu').addEventListener('click', () => menu(game, stored, () => { game = create(null); show(); save(); intro(game, () => {}); }));
addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || dialogOpen() || settings.auto) return;
  e.preventDefault(); // otherwise it also presses the focused button
  if (!e.repeat) spin();
});
for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, () => sound.unlock());
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
controls();

if (game.won) celebrate();
else if (!old) intro(game, () => sound.unlock());

/** Small steps keep the timing the same at every speed. */
const STEP = 1 / 60;
let wasTall = false;
app.ticker.add(({ deltaMS }) => {
  const dt = Math.min(0.05, deltaMS / 1000);
  const paused = dialogOpen();
  let step = 0;
  if (!paused && !game.won) {
    for (let left = dt * speed; left > 1e-6; left -= STEP) {
      const s = Math.min(STEP, left);
      game.tick(s);
      step += s;
    }
    if ((unsaved += dt) > 5) save();
  }
  // Growing reels need the height of the screen, so on a phone the tree steps aside for them.
  const { slot, def, M } = game, tall = def.mode === 'grow' && (slot.hot || slot.rage > 0 || slot.rows > M.rows);
  if ($('game').classList.toggle('tall', tall) !== wasTall) { wasTall = tall; app.resize(); }
  stage.update(dt, step, speed);
  panel.update();
  $<HTMLButtonElement>('spin').disabled = game.slot.phase !== 'idle' || game.slot.rage > 0;
});

if (testing) Object.assign(window, { walzwerk: { game: () => game, skip: (seconds: number) => { for (let t = 0; t < seconds && !game.won; t += STEP) game.tick(STEP); }, banner: () => stage.shouting } });
