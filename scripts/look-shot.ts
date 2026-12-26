// Pictures of the look preview into shots/look/: node scripts/look-shot.ts handy|quer|desktop [scale] [moment:seconds ...]
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';

const [size = 'handy', scale = '1', ...picks] = process.argv.slice(2);
const [width, height] = size === 'handy' ? [390, 844] : size === 'quer' ? [844, 390] : [1280, 800];
const slot = process.env.LOOK, name = slot ? `${slot}-` : '';
const LIST = picks.length ? picks : ['dreh:0.4', 'klein:2.4', 'gross:4.6', 'mega:7', 'giga:12', 'spannung:3.6', 'start:1', 'frei:5.5', 'frei:12', 'summe:3'];
await mkdir('shots/look', { recursive: true });
const server = await preview({ configFile: 'vite.look.config.mts', preview: { host: '127.0.0.1', port: (slot ? 10 + slot.length : 0) + (size === 'handy' ? 4181 : size === 'quer' ? 4183 : 4182) } });
const browser = await chromium.launch(), errors: string[] = [];
try {
  await Promise.all([0, 1].map(async (half) => {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(scale) });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(server.resolvedUrls!.local[0]! + (slot ? `look-${slot}.html` : 'look.html') + '?seed=7');
    await page.waitForFunction(() => 'look' in window, null, { timeout: 60_000 });
    for (const [i, item] of LIST.entries()) {
      if (i % 2 !== half) continue;
      const [id, at] = item.split(':');
      await page.evaluate(async ([m, s]) => { const { look } = window as any; look.show(m); await look.skip(Number(s)); }, [id!, at!]);
      await page.waitForTimeout(600); // screens in front of the stage fade in
      await page.screenshot({ path: `shots/look/${name}${size}-${id}-${at}.png` });
    }
  }));
  if (errors.length) throw new Error([...new Set(errors)].join('; '));
} finally {
  await browser.close();
  await server.close();
}
