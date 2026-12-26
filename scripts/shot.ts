// Screenshots of the built page into shots/: npm run shot
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';

const SIZES = [[390, 780], [1280, 800]] as const;
await mkdir('shots', { recursive: true });
const server = await preview({ preview: { host: '127.0.0.1', port: 4173 } });
const browser = await chromium.launch();
try {
  await Promise.all(SIZES.map(async ([width, height]) => {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(server.resolvedUrls!.local[0]! + '?seed=5');
    // Taken while a win is shown and some cash has come in.
    await page.waitForFunction(() => {
      const d = document.getElementById('app')!.dataset;
      return d.phase === 'show' && Number(d.cash) >= 20;
    }, undefined, { timeout: 60_000 });
    await page.waitForTimeout(150);
    const path = `shots/slot-${width}x${height}.png`;
    await page.screenshot({ path });
    if (errors.length) throw new Error(`${width}x${height}: ${errors.join('; ')}`);
    console.log(path);
  }));
} finally {
  await browser.close();
  await server.close();
}
