// Plays the built page through all slots by clicking, and takes pictures into shots/: npm run shot
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import type { Page } from 'playwright';
import { preview } from 'vite';

const SIZES = [['handy', 390, 780], ['desktop', 1280, 800]] as const;
const [wanted, scale = '1', first = '1'] = process.argv.slice(2); // npm run shot -- handy 2 3: only one size, twice as sharp and much slower, from slot 3 on
await mkdir('shots', { recursive: true });
const port = 4173 + Math.floor(Math.random() * 500);
const server = await preview({ preview: { host: '127.0.0.1', port } });
const browser = await chromium.launch();

/** Clicks the first card that glows. */
const buy = (page: Page) => page.evaluate(() => { const b = document.querySelector<HTMLButtonElement>('.card.ready'); b?.click(); return !!b; });
/** Not page.click, because the window may close by itself in that moment. */
const tap = (page: Page) => page.evaluate(() => document.querySelector<HTMLButtonElement>('#overlay:not([hidden]) button')?.click());
const state = (page: Page) => page.evaluate(() => {
  const g = (window as any).walzwerk.game(), p = g.places[g.current ?? 0], s = p.slot;
  return { won: p.won, paused: g.paused, phase: s.phase, hot: s.hot, step: s.step, rows: s.rows, normal: s.B.rows, cols: s.B.cols, full: s.B.growTo, played: s.played, bought: Object.keys(p.levels).length, time: p.time, broke: s.broke, note: !document.getElementById('note')!.hidden };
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
      await page.screenshot({ path: `shots/${name}-ab${first}-${String(taken.size).padStart(2, '0')}-${what}.png` });
    };
    await page.goto(`http://127.0.0.1:${port}/?test&seed=5&slot=${first}`);
    await page.waitForFunction(() => 'walzwerk' in window);
    if (first === '1') {
      await page.waitForSelector('dialog[open]');
      await shot('start');
      await page.click('dialog button.main');
    }
    for (const slot of [1, 2, 3].slice(Number(first) - 1)) {
      const begin = Date.now(), m = `slot${slot}`, missing = (what: string) => !taken.has(`${m}-${what}`);
      while (Date.now() - begin < 200_000) {
        const s = await state(page);
        if (s.paused) break;
        if (s.phase === 'offer') { await page.waitForTimeout(450); await shot(`${m}-freispiele-starten`); await tap(page); continue; }
        if (s.phase === 'summary') { await page.waitForTimeout(450); await shot(`${m}-abrechnung`); await tap(page); continue; }
        if (s.note) await shot(`${m}-pleite`);
        if (s.phase === 'clear' || s.phase === 'show') {
          if (s.bought < 2) await shot(`${m}-gewinn-klein`);
          if (s.bought > 9 && !s.hot) await shot(`${m}-gewinn-gross`);
          if (s.hot && s.played >= 3) await shot(`${m}-freispiel`);
          if (s.rows > s.normal && s.rows >= s.full) await shot(`${m}-volle-hoehe`);
        }
        const word = await page.evaluate(() => (window as any).walzwerk.banner());
        if (word && /gewinn|einmal|höhe/i.test(word)) await shot(`${m}-${word.toLowerCase().replace(/[^a-zäöü]+/g, '-')}`);
        if (await buy(page)) await page.waitForTimeout(150);
        else if (!(s.hot && missing('freispiel')) && !(s.rows > s.normal && missing('volle-hoehe')) && !(s.bought > 9 && missing('gewinn-gross'))) await skip(page, 4);
      }
      const s = await state(page);
      if (!s.won) throw new Error(`${name}: Slot ${slot} nicht geschafft`);
      await page.waitForSelector('dialog[open]');
      await shot(`${m}-geschafft`);
      console.log(`${name}: Slot ${slot} geschafft nach ${(s.time / 60).toFixed(1)} Spielminuten, ${s.bought} Upgrade-Arten`);
      await page.click('dialog button.main');
      if (slot === 1) { await page.click('#back'); await shot('lobby'); await page.click('.tile:nth-child(2)'); }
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
