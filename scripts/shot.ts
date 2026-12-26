// Plays the built page through all machines by clicking, and takes pictures into shots/: npm run shot
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import type { Page } from 'playwright';
import { preview } from 'vite';

const SIZES = [['handy', 390, 780], ['desktop', 1280, 800]] as const;
const [wanted, scale = '1', first = '1'] = process.argv.slice(2); // npm run shot -- handy 2 3: only one size, twice as sharp and much slower, from machine 3 on
await mkdir('shots', { recursive: true });
const server = await preview({ preview: { host: '127.0.0.1', port: 4173 } });
const browser = await chromium.launch();

/** Clicks the first node that can be paid, on alternating sides of the forks. */
const buy = (page: Page) => page.evaluate(() => {
  const ready = [...document.querySelectorAll<HTMLButtonElement>('.step')].map((s) => [...s.querySelectorAll<HTMLButtonElement>('.node.ready')]).filter((l) => l.length);
  const pick = ready[0]?.[document.querySelectorAll('.node.shut').length % ready[0].length];
  pick?.click();
  return pick?.dataset.id ?? null;
});
const state = (page: Page) => page.evaluate(() => {
  const g = (window as any).walzwerk.game();
  return { mi: g.mi, won: g.won, cols: g.M.cols, rows: g.slot.rows, normal: g.M.rows, full: g.M.growTo, hot: g.slot.hot, mult: g.slot.mult, phase: g.slot.phase, time: g.time, bought: g.bought.length, sticky: g.slot.sticky.length };
});
/** Lets game time pass without drawing it. */
const skip = (page: Page, seconds: number) => page.evaluate((x) => (window as any).walzwerk.skip(x), seconds);

try {
  await Promise.all(SIZES.filter(([name]) => !wanted || name === wanted).map(async ([name, width, height]) => {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(scale) });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    const taken = new Set<string>();
    const shot = async (what: string) => {
      if (taken.has(what)) return;
      taken.add(what);
      await page.screenshot({ path: `shots/${name}-${String(taken.size).padStart(2, '0')}-${what}.png` });
    };
    await page.goto(server.resolvedUrls!.local[0]! + `?test&seed=5&machine=${first}`);
    await page.waitForFunction(() => 'walzwerk' in window);
    if (first === '1') {
      await page.waitForSelector('dialog[open]');
      await shot('start');
      await page.click('dialog button.main');
    }
    for (const machine of [1, 2, 3].slice(Number(first) - 1)) {
      const begin = Date.now();
      while (Date.now() - begin < 240_000) {
        const s = await state(page);
        const m = `automat${machine}`;
        const missing = (what: string) => !taken.has(`${m}-${what}`);
        if (s.won) break;
        if (await page.evaluate(() => !!document.querySelector('.node.ready')) && missing('kaufen')) await shot(`${m}-kaufen`);
        if (s.phase === 'match' || s.phase === 'clear' || s.phase === 'show') {
          if (s.bought < 2) await shot(`${m}-gewinn-klein`);
          if (s.cols === 5 && s.mult >= 3) await shot(`${m}-kaskade`);
          if (s.rows > s.normal) await shot(`${m}-reihen-${s.rows}`);
          if (s.hot && s.mult >= 3) await shot(`${m}-freispiel`);
        }
        const word = await page.evaluate(() => (window as any).walzwerk.banner());
        if (word && s.cols > 3) await shot(`${m}-${word.toLowerCase().replace(/[^a-zäöü]+/g, '-')}`);
        const bought = await buy(page);
        if (bought || word) await page.waitForTimeout(300); // let it show
        else if (!(s.hot && missing('freispiel')) && !(s.rows > s.normal && missing(`reihen-${s.rows}`))) await skip(page, 5);
      }
      const s = await state(page);
      if (!s.won) throw new Error(`${name}: Automat ${machine} nicht geschafft`);
      await page.waitForTimeout(700);
      await shot(`automat${machine}-ziel`);
      await page.waitForSelector('dialog[open]');
      await shot(`automat${machine}-geschafft`);
      console.log(`${name}: Automat ${machine} geschafft nach ${(s.time / 60).toFixed(1)} Spielminuten`);
      await page.click('dialog button.main');
    }
    await page.waitForTimeout(1500);
    await page.click('#menu');
    await shot('menue');
    if (errors.length) throw new Error(`${name}: ${errors.join('; ')}`);
  }));
} finally {
  await browser.close();
  await server.close();
}
