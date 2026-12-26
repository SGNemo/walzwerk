import '@fontsource/chakra-petch/600.css';
import { Application } from 'pixi.js';
import { newMachine, rng32, Slot } from './core/index.ts';
import { SlotView } from './view/SlotView.ts';

const host = document.getElementById('app')!;
const app = new Application();
await Promise.all([
  app.init({ background: '#070a14', resizeTo: host, antialias: true, autoDensity: true, resolution: Math.min(2, window.devicePixelRatio || 1) }),
  document.fonts.load("600 48px 'Chakra Petch'"),
]);
host.append(app.canvas);

// ?seed=5 replays the same spins, used for the screenshots.
const wanted = Number(new URLSearchParams(location.search).get('seed'));
const seed = wanted || crypto.getRandomValues(new Uint32Array(1))[0]!;

let cash = 0;
const slot: Slot = new Slot(newMachine(0), rng32(seed), {
  spin: () => view.onSpin(),
  win: (wins, amount) => { cash += amount; view.onWin(wins, amount); },
});
const view = new SlotView(app.renderer, slot);
app.stage.addChild(view.root);

const resize = () => view.resize(app.screen.width, app.screen.height);
resize();
app.renderer.on('resize', resize);
app.ticker.add(({ deltaMS }) => {
  const dt = Math.min(0.05, deltaMS / 1000);
  slot.tick(dt);
  view.update(dt, cash);
  host.dataset.phase = slot.phase; // lets the screenshot script wait for a win
  host.dataset.cash = String(cash);
});
