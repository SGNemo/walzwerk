import { Container, Sprite, Text } from 'pixi.js';
import type { Clock } from '../kit/clock.ts';
import { ease } from '../kit/clock.ts';
import { FONT } from './art.ts';
import type { WildArt } from './art.ts';
import { INK_N } from './paint.ts';

/** A shouted word in a jagged bubble. The letters jump in one after another and never stand straight. */
export class Shout extends Container {
  private readonly bubble: Sprite;
  private readonly letters: { t: Text; x: number; y: number; r: number }[] = [];
  private readonly clock: Clock;
  constructor(art: WildArt, clock: Clock, lines: readonly string[], look: number, width: number, bubble = true) {
    super();
    this.clock = clock;
    this.bubble = this.addChild(new Sprite(art.bursts[look]!)); this.bubble.anchor.set(0.5); this.bubble.scale.set((width * 1.25) / 900); this.bubble.visible = bubble;
    const size = 120, rows = lines.map((line) => { const list = [...line].map((ch) => { const t = new Text({ text: ch, style: { fontFamily: FONT, fontSize: size, fill: look === 0 ? 0xff3d2a : 0xfff04a, stroke: { color: INK_N, width: 20, join: 'round' }, padding: 12 } }); t.anchor.set(0.5); return { t, w: ch === ' ' ? 40 : t.width - 26 }; }); return { list, w: list.reduce((s, l) => s + l.w, 0) }; });
    const widest = Math.max(...rows.map((r) => r.w)), k = Math.min((width * 0.82) / widest, (width * 0.46) / (rows.length * size));
    rows.forEach(({ list, w }, j) => {
      let x = -w / 2;
      list.forEach(({ t, w: lw }, i) => {
        const u = list.length > 1 ? i / (list.length - 1) - 0.5 : 0;
        const l = { t, x: (x + lw / 2) * k, y: ((j - (rows.length - 1) / 2) * size * 0.98 + u * u * 46 + (i % 2 ? 6 : -6)) * k, r: u * 0.22 + (i % 2 ? 0.05 : -0.05) };
        x += lw; t.scale.set(0); t.position.set(l.x, l.y); this.letters.push(l); this.addChild(t);
        (t as Text & { k: number }).k = k * (1 + 0.16 * Math.abs(u) * 2);
      });
    });
  }
  async enter(step = 0.035): Promise<void> {
    const b = this.bubble.scale.x;
    void this.clock.run(0.3, (x) => { this.bubble.scale.set(b * x); this.bubble.rotation = (1 - x) * -0.5; }, ease.back);
    await Promise.all(this.letters.map((l, i) => this.clock.run(0.26, (x) => { l.t.scale.set((l.t as Text & { k: number }).k * (x < 0.01 ? 0.01 : x)); l.t.rotation = l.r + (1 - x) * 0.8; }, ease.back, 0.06 + i * step)));
  }
  tick(t: number, calm: boolean): void {
    if (calm) return;
    this.letters.forEach((l, i) => { l.t.y = l.y + Math.sin(t * 9 + i * 0.7) * 3; });
    this.bubble.rotation = Math.sin(t * 3) * 0.02;
  }
  async leave(): Promise<void> { const s = this.scale.x; await this.clock.run(0.2, (x) => { this.scale.set(s * (1 + 0.2 * x)); this.alpha = 1 - x; }, ease.in); this.destroy({ children: true }); }
}
