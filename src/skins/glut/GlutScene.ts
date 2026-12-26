import { Container, Graphics, MeshPlane, Sprite, Text } from 'pixi.js';
import type { Cell, GlutSlot, Grid, SlotLike, Win } from '../../core/index.ts';
import type { SlotScene } from '../../view/Show.ts';
import { Clock, ease } from '../kit/clock.ts';
import { Digits } from '../kit/Digits.ts';
import type { Mixer } from '../kit/Mixer.ts';
import { Particles } from '../kit/Particles.ts';
import { light } from '../kit/textures.ts';
import { sounds } from './art.ts';
import type { GlutArt, GlutSound } from './art.ts';
import { Fire } from './Fire.ts';
import { Reel } from './Reel.ts';

/** Net over the figure that bends her. */
const NX = 17, NY = 25;
const EMBER = [0xff5a10, 0xff8a1e, 0xffb93a, 0xffe08a];
const LINE = [0xffd04a, 0xff7a2e, 0xffa53a, 0xff4d3a, 0xffe9a0, 0xff9a6a];
const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)]!;
const between = (a: number, b: number) => a + Math.random() * (b - a);
/** Steps of a big win, as multiples of the stake. */
export const TIERS = [{ from: 10, word: 'gross', time: 2.6 }, { from: 25, word: 'mega', time: 3.4 }, { from: 60, word: 'giga', time: 4.4 }] as const;
export interface Texts { money(cents: number): string }

/** Everything that Glut shows. It gets results and plays them, it never decides anything. */
export class GlutScene implements SlotScene {
  readonly root = new Container();
  readonly clock = new Clock();
  private readonly art: GlutArt;
  private readonly mix: Mixer;
  private readonly money: (cents: number) => string;
  /** Less movement and no flashes. */
  calm = false;

  private readonly back: Sprite; private readonly backFree: Sprite;
  private readonly backGlow = new Sprite(light.glow);
  private readonly haze = new Particles(60, true);
  private readonly wall = new Fire(0, 3.2);
  private readonly figure = new Container();
  private readonly body: MeshPlane | null = null; private readonly cheer: MeshPlane | null = null;
  private readonly machine = new Container();
  private readonly drums = new Container();
  private readonly drumBack = new Graphics(); private readonly drumMask = new Graphics();
  private readonly plates = new Container();
  private readonly shades = new Container();
  private readonly reels: Reel[] = [];
  private readonly lines = new Graphics(); private readonly lineGlow = new Graphics();
  private readonly stuck = new Container();
  private readonly glows = new Container();
  private readonly bulbs: Sprite[] = [];
  private readonly frame: Sprite;
  private readonly display: Digits; private readonly label: Text;
  private readonly sparks = new Particles(150, true);
  private readonly coins = new Particles(90);
  /** Behind and in front of figure and machine. */
  private readonly party = new Container(); private readonly front = new Container();
  private readonly dark = new Sprite(light.shade); private readonly rays = new Sprite(light.rays); private readonly rays2 = new Sprite(light.rays);
  private readonly word = new Sprite(); private readonly sum: Digits; private readonly bigGlow = new Sprite(light.glow);
  private readonly wipeFire = new Fire(1, 2.4);
  private readonly flash = new Graphics();

  private w = 1; private h = 1; private unit = 60;
  /** Window with the reels, in pixels of the scene. */
  private box = { x: 0, y: 0, w: 1, h: 1, cw: 1, ch: 1 };
  private shake = 0; private heat = 0.25; private wantHeat = 0.25; private free = 0; private bulbMode: 'idle' | 'run' | 'win' = 'idle';
  private emberDue = 0; private rain = 0; private figureBase = { x: 0, y: 0, s: 1 }; private hop = 0; private cheering = 0; private wasCheering = false; private pop = 0; private tall = false; private skip: (() => void) | null = null;

  sticky: Cell[] = [];
  private pulsing: { sprite: Sprite; s: number; sy: number }[] = [];

  constructor(art: GlutArt, mix: Mixer, texts: Texts, grid: Grid) {
    this.art = art; this.mix = mix; this.money = texts.money;
    this.back = new Sprite(art.back); this.backFree = new Sprite(art.backFree); this.frame = new Sprite(art.frame);
    this.display = new Digits(art.digits); this.sum = new Digits(art.digits);
    this.label = new Text({ text: '', style: { fontFamily: "'Barlow Condensed', sans-serif", fontWeight: '600', fontSize: 20, fill: '#ffcf8a', letterSpacing: 0.5 } });
    for (const s of [this.back, this.backFree, this.backGlow, this.dark, this.rays, this.rays2, this.word, this.bigGlow, this.label]) s.anchor.set(0.5);
    this.backGlow.blendMode = 'add'; this.backGlow.tint = 0xff5a14; this.wall.mesh.blendMode = 'add';
    if (art.figure) { this.body = this.figure.addChild(new MeshPlane({ texture: art.figure, verticesX: NX, verticesY: NY })); }
    if (art.cheer) { this.cheer = this.figure.addChild(new MeshPlane({ texture: art.cheer, verticesX: NX, verticesY: NY })); this.cheer.visible = false; }

    grid.forEach((ids) => {
      const plate = this.plates.addChild(new Sprite(light.glow)); plate.anchor.set(0.5); plate.alpha = 0; plate.tint = 0xff5a10;
      const reel = new Reel(art); reel.show(ids); this.reels.push(reel);
      this.shades.addChild(new Sprite(light.drum));
    });
    this.plates.blendMode = this.glows.blendMode = this.lineGlow.blendMode = 'add';
    this.drums.addChild(this.drumBack, this.plates, ...this.reels.map((r) => r.root), this.stuck, this.shades, this.glows, this.lineGlow, this.lines);
    this.drums.mask = this.drumMask;
    const chain = new Container(); chain.blendMode = 'add';
    for (const _ of art.frameInfo.bulbs) { const s = chain.addChild(new Sprite(light.glow)); s.anchor.set(0.5); s.tint = 0xffc060; this.bulbs.push(s); }
    this.machine.addChild(this.drumMask, this.drums, this.frame, chain, this.label, this.display);
    this.rays.blendMode = this.rays2.blendMode = this.bigGlow.blendMode = this.flash.blendMode = 'add';
    this.rays.tint = 0xff4a0e; this.rays2.tint = 0xff8a24; this.bigGlow.tint = 0xb02408;
    this.party.addChild(this.dark, this.rays); this.front.addChild(this.rays2, this.bigGlow); this.front.visible = false;
    this.partying(false); this.word.visible = this.sum.visible = false;
    this.root.addChild(this.back, this.backFree, this.backGlow, this.wall.mesh, this.party, this.haze.root, this.figure, this.machine, this.front, this.coins.root, this.word, this.sum, this.sparks.root, this.wipeFire.mesh, this.flash);
    this.wipeFire.height = 0; this.wall.height = 0.3;
    this.setDisplay('Viel Glück', null);
  }

  private play(name: GlutSound, o?: Parameters<Mixer['play']>[1]): void { this.mix.play(name, o); }

  // --- layout ---

  resize(w: number, h: number): void {
    this.w = w; this.h = h;
    const f = this.art.frameInfo, tall = (this.tall = w / h < 0.95), hasFigure = !!this.body;
    for (const s of [this.back, this.backFree]) { s.scale.set(Math.max(w / s.texture.width, h / s.texture.height) * 1.1); s.position.set(w / 2, h / 2); }
    this.unit = Math.min((w - (tall ? 4 : 32)) / f.w, (tall && hasFigure ? h * 0.72 : h - 8) / f.h, 150);
    // Beside the machine she needs room for her face.
    if (!tall && hasFigure) this.unit = Math.min(this.unit, w / (f.w + f.h * 0.5));
    const mw = f.w * this.unit, mh = f.h * this.unit;
    // Tall: she looks over the machine. Wide: she stands beside it.
    const room = w - mw, mx = tall ? (w - mw) / 2 : hasFigure ? Math.min(room - 16, room * 0.5 + Math.min(room, mh * 0.62) * 0.34) : room / 2;
    const my = tall ? Math.min(h - mh - 4, h * (hasFigure ? 0.34 : 0.2) + 40) : (h - mh) / 2;
    this.machine.position.set(mx, Math.max(4, my));
    this.frame.scale.set((f.w * this.unit) / this.frame.texture.width);
    const cw = this.unit, ch = this.unit * f.cellH, bw = f.cols * cw, bh = f.rows * ch;
    this.box = { x: mx + f.x * cw, y: this.machine.y + f.y * cw, w: bw, h: bh, cw, ch };
    this.drums.position.set(f.x * cw, f.y * cw); this.drumMask.position.copyFrom(this.drums.position);
    this.drumMask.clear().roundRect(-2, -2, bw + 4, bh + 4, cw * 0.07).fill(0xffffff);
    this.drumBack.clear().rect(0, 0, bw, bh).fill(0x140706);
    this.reels.forEach((r, c) => {
      r.root.position.set(c * cw, 0); r.size(cw, ch);
      this.drumBack.rect(c * cw + cw * 0.04, 0, cw * 0.92, bh).fill({ color: 0x3a1610, alpha: 0.85 });
      const p = this.plates.children[c]!; p.position.set((c + 0.5) * cw, bh / 2); p.width = cw * 2; p.height = bh * 1.5;
      const s = this.shades.children[c]!; s.position.set(c * cw, 0); s.width = cw; s.height = bh;
    });
    f.bulbs.forEach(([x, y], i) => { const b = this.bulbs[i]!; b.position.set(x! * cw, y! * cw); b.scale.set((cw * 0.55) / 128); });
    const [dx, dy, dw, dh] = f.display as [number, number, number, number];
    this.display.position.set(dx * cw, dy * cw); this.display.size = dh * cw * 0.86; this.display.room = dw * cw * 0.94;
    this.label.position.set(dx * cw, dy * cw); this.label.style.fontSize = dh * cw * 0.5;
    this.wall.place(-24, h * 0.25, w + 48, h * 0.75 + 24);
    this.wipeFire.place(-24, -24, w + 48, h + 48);
    this.backGlow.position.set(w / 2, h); this.backGlow.scale.set((Math.max(w, h) * 1.7) / 128);
    this.flash.clear().rect(-30, -30, w + 60, h + 60).fill(0xff9238); this.flash.alpha = 0;
    const cx = tall ? w / 2 : this.box.x + bw / 2, cy = this.box.y + bh * 0.42;
    this.dark.position.set(w / 2, h / 2); this.dark.width = w * 1.6; this.dark.height = h * 1.6;
    for (const s of [this.rays, this.rays2, this.bigGlow]) s.position.set(cx, cy);
    this.word.position.set(cx, cy); this.sum.position.set(cx, cy + this.wordHeight * 0.5 + this.unit * 0.55);
    this.sum.size = this.unit * 0.95; this.sum.room = Math.min(w * 0.94, bw * 1.25);
    if (this.body) {
      const fh = tall ? Math.min(h * 0.62, w * 1.35) : h * 1.04, s = fh / this.body.texture.height, fw = this.body.texture.width * s;
      this.figureBase = tall ? { x: w / 2, y: this.machine.y + this.unit * 1.0 + fh * 0.46, s } : { x: Math.max(fw * 0.42, mx - fw * 0.3), y: h * 1.03, s };
    }
    this.placeStuck();
  }
  /** Middle of the reels from the left, so screens can stand over them and not over her. */
  get middle(): number { return this.box.x + this.box.w / 2; }
  private get wordHeight(): number { const t = this.word.texture; return Math.min(this.w * 0.92, this.box.w * 1.15, 760) * (t.height / t.width || 0.4); }
  private wordScale(): number { return Math.min(this.w * 0.92, this.box.w * 1.15, 760) / this.word.texture.width; }
  private at(x: Cell): { x: number; y: number } { return { x: this.box.x + (x.c + 0.5) * this.box.cw, y: this.box.y + this.local(x).y }; }
  /** Middle of a cell inside the drums, where the symbol really lies. */
  private local(x: Cell): { x: number; y: number } { const s = this.reels[x.c]!.face(x.r); return { x: (x.c + 0.5) * this.box.cw, y: s.y }; }

  // --- every frame ---

  tick(dt: number): void {
    dt = Math.min(dt, 0.05);
    this.clock.tick(dt);
    const t = this.clock.now, { w, h } = this;
    this.heat += (this.wantHeat - this.heat) * Math.min(1, dt * 2.5);
    this.wall.height = 0.06 + this.heat * 0.5; this.wall.mesh.alpha = (0.25 + this.heat * 0.4) * (this.dimmed ? 0.3 : 1); this.wall.tick(dt * (0.7 + this.heat * 0.6)); this.wipeFire.tick(dt);
    const flicker = 0.85 + 0.1 * Math.sin(t * 7.3) * Math.sin(t * 3.1) + 0.05 * Math.sin(t * 17);
    this.backGlow.alpha = (0.08 + this.heat * 0.28) * flicker;
    this.backFree.alpha = this.free;
    const drift = this.calm ? 0 : 1;
    for (const s of [this.back, this.backFree]) s.position.set(w / 2 + Math.sin(t * 0.13) * w * 0.012 * drift, h / 2 + Math.sin(t * 0.17 + 1) * h * 0.01 * drift);
    if ((this.emberDue -= dt) < 0) {
      this.emberDue = 0.16 - this.heat * 0.11;
      this.haze.add({ tex: light.spark, x: between(0, w), y: h + 8, vx: between(-12, 12), vy: -between(40, 130) * (0.7 + this.heat), life: between(3, 6), size: between(3, 9), end: 1, sway: 26, tint: pick(EMBER), alpha: between(0.4, 1) });
    }
    if (this.rain > 0) {
      const n = Math.floor(this.rain * dt + Math.random());
      for (let i = 0; i < n; i++) this.coins.add({ tex: this.art.coins, x: between(0, w), y: -40, vx: between(-30, 30), vy: between(80, 260), gravity: 520, life: 2.2, size: between(0.34, 0.62) * this.unit, fps: between(10, 18), spin: between(-2, 2) });
    }
    this.haze.tick(dt); this.sparks.tick(dt); this.coins.tick(dt);
    // light bulbs: a slow pair, a running light, or everything at once
    this.bulbs.forEach((b, i) => {
      const a = this.bulbMode === 'idle' ? 0.35 + 0.35 * (Math.sin(t * 2.2 + i * Math.PI) > 0 ? 1 : 0) : this.bulbMode === 'run' ? Math.max(0, Math.cos(t * 9 - i * 1.25)) ** 2 : Math.sin(t * 24) > 0 || this.calm ? 1 : 0.35;
      b.alpha += (a - b.alpha) * Math.min(1, dt * 16);
    });
    this.shake *= Math.exp(-dt * 6);
    const j = this.calm ? 0 : Math.min(this.shake, w * 0.022);
    this.root.position.set(Math.sin(t * 71) * j, Math.cos(t * 57) * j);
    if (this.flash.alpha > 0) this.flash.alpha = Math.max(0, this.flash.alpha - dt * 2.4);
    if (this.party.visible) {
      this.rays.rotation = t * 0.16; this.rays2.rotation = -t * 0.11; this.bigGlow.alpha = 0.5 + 0.12 * Math.sin(t * 6);
      this.word.rotation = this.calm ? 0 : Math.sin(t * 1.7) * 0.015;
    }
    for (const p of this.pulsing) { const k = 1 + 0.09 * (0.5 + 0.5 * Math.sin(t * 7)); p.sprite.scale.set(p.s * k, p.sy * k); }
    this.stuck.children.forEach((c, i) => { const glow = c.children[0]!; glow.alpha = 0.5 + 0.22 * Math.sin(t * 5 + i * 1.7); });
    this.moveFigure(t, dt);
  }
  private moveFigure(t: number, dt: number): void {
    if (!this.body) return;
    this.hop = Math.max(0, this.hop - dt * 1.6); const was = this.cheering > 0; this.cheering = Math.max(0, this.cheering - dt); if (was !== this.wasCheering) { this.wasCheering = was; this.pop = 1; } this.pop = Math.max(0, this.pop - dt * 3.2);
    const cheer = this.cheering > 0 && this.cheer ? this.cheer : null;
    this.body.visible = !cheer; if (this.cheer) this.cheer.visible = !!cheer;
    const m = cheer ?? this.body, g = m.geometry, p = g.positions, nx = NX, ny = NY, hair = cheer ? this.art.cheerHair : this.art.hair, tw = m.texture.width, th = m.texture.height, k = this.calm ? 0 : 1;
    // Breathing lifts the chest, the hair at the top sways later and wider than the rest.
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const u = i / (nx - 1), v = j / (ny - 1), up = (1 - v) ** 1.5, breath = Math.sin(t * 1.55), h = hair[j * nx + i] ?? 0;
      const lean = 0.012 * up * Math.sin(t * 0.9), chest = (u - 0.5) * 0.011 * breath * Math.exp(-(((v - 0.42) / 0.16) ** 2));
      const wind = h * (0.02 * Math.sin(t * 2.3 - u * 7 + v * 4) + 0.011 * Math.sin(t * 4.1 - u * 12));
      p[(j * nx + i) * 2] = u * tw + k * tw * (lean + chest + wind);
      p[(j * nx + i) * 2 + 1] = v * th + k * tw * h * 0.02 * Math.sin(t * 2.7 - u * 9 + v * 3) - k * th * 0.0065 * breath * (1 - v);
    }
    g.getBuffer('aPosition').update();
    const b = this.figureBase, hop = Math.sin(Math.min(1, this.hop) * Math.PI) * 0.035 * k, s = (b.s * this.body.texture.height) / th * (cheer && !this.tall ? 1.06 : 1) * (1 + 0.07 * Math.sin(this.pop * Math.PI) * k), low = cheer && this.tall ? th * s * 0.13 : 0;
    m.scale.set(s * (1 - hop * 0.4), s * (1 + hop)); m.position.set(b.x - (tw * m.scale.x) / 2, b.y - low - th * m.scale.y);
    // The hammer burns.
    if (Math.random() < dt * 34) { const [hu, hv] = cheer ? [0.45, 0.07] : [0.17, 0.19]; this.sparks.add({ tex: light.glow, x: m.x + (hu + between(-0.08, 0.08)) * tw * m.scale.x, y: m.y + (hv + between(-0.03, 0.01)) * th * m.scale.y, vx: between(-10, 10), vy: -between(30, 90), life: between(0.3, 0.75), size: between(10, 30) * (this.unit / 65), end: 3, tint: pick(EMBER), alpha: 0.5, sway: 14 }); }
  }

  // --- reels ---

  /** Spins to `grid` in `time` seconds, or at its own pace. From reel `tense` on the drums turn longer and burn, because one star is missing. */
  async spin(grid: Grid, { tense = 99, time = 0, stars = true } = {}): Promise<void> {
    this.clearWins(); this.setDisplay(this.free ? null : 'Viel Glück', null); this.bulbMode = 'run';
    this.play('spin'); void this.mix.hold('roll', 0.8);
    // The last drum stops a little early, so that it can bounce.
    const quick = time ? (time * 0.88) / (0.62 + (this.reels.length - 1) * 0.2) : 1;
    let seen = 0;
    await Promise.all(this.reels.map(async (reel, c) => {
      const slow = c >= tense ? c - tense + 1 : 0, long = 1.75 * Math.max(0.6, Math.min(1, quick * 1.6)), d = (0.62 + c * 0.2) * quick + (slow ? long * slow : 0);
      reel.load(grid[c]!, Math.round((0.62 + c * 0.2) * quick * 21 + slow * long * 24));
      const n = reel.distance; let last = 0;
      const turn = this.clock.run(d, (x) => {
        // Winds up a little, then runs evenly.
        const go = x * d, up = 0.16, s = go < up ? -0.35 * Math.sin((go / up) * Math.PI * 0.5) : -0.35 + ((go - up) / (d - up)) * (n + 0.35);
        reel.move(n - s, Math.max(0.004, go - last)); last = go;
      });
      if (slow) void this.tension(c, d - long, long);
      await turn;
      this.play('stop', { rate: 1 - c * 0.02, pan: (c / (this.reels.length - 1) - 0.5) * 0.7, gap: 0 });
      this.shake = Math.max(this.shake, 1.6);
      if (c === this.reels.length - 1) this.mix.end('roll');
      if (stars) grid[c]!.forEach((id, r) => { if (id === 'sc') void this.star({ c, r }, seen++); });
      await this.clock.run(0.24 * Math.max(0.4, Math.min(1, quick * 1.5)), (x) => reel.move(-0.16 * Math.sin(x * Math.PI) * (1 - x * 0.4), 1), ease.out);
      reel.show(grid[c]!);
    }));

    this.bulbMode = 'idle';
  }
  /** Fire climbs up behind a reel that may bring the last star. */
  private async tension(c: number, after: number, long: number): Promise<void> {
    const plate = this.plates.children[c]!, b = this.box, heat = this.wantHeat;
    await this.clock.wait(after);
    this.play('tension', { gap: 0 }); this.wantHeat = 0.9; this.mix.duck(0.35);
    this.reels.forEach((r, i) => { r.root.tint = i === c ? 0xffffff : 0x8a7068; });
    await this.clock.run(long, (x) => {
      plate.alpha = 0.35 + x * 0.65 * (0.8 + 0.2 * Math.sin(x * 60)); this.shake = Math.max(this.shake, x * 2.2);
      for (const side of [0, 1]) if (Math.random() < 0.6) this.sparks.add({ tex: light.spark, x: b.x + (c + side) * b.cw, y: b.y + b.h, vx: between(-20, 20), vy: -between(200, 480), life: between(0.5, 1), size: between(6, 15), end: 2, tint: pick(EMBER), sway: 40 });
    });
    plate.alpha = 0; this.wantHeat = heat; this.reels.forEach((r) => { r.root.tint = 0xffffff; }); this.mix.duck(1);
  }
  private async star(x: Cell, n: number): Promise<void> {
    this.play((['star1', 'star2', 'star3'] as const)[Math.min(2, n)]!, { gap: 0 });
    const p = this.at(x); this.burst(p.x, p.y, 16, 0.8); this.hop = 1;
    const ring = this.glow(x, 0xffc23a, light.ring);
    await this.clock.run(0.6, (k) => { if (ring.destroyed) return; ring.scale.set((this.box.cw * (0.6 + k * 1.3)) / 256); ring.alpha = 1 - k; }, ease.out);
    if (!ring.destroyed) ring.destroy();
  }
  private glow(x: Cell, tint: number, tex = light.glow): Sprite {
    const s = this.glows.addChild(new Sprite(tex)), p = this.local(x); s.anchor.set(0.5); s.position.set(p.x, p.y); s.tint = tint; s.scale.set((this.box.cw * 1.5) / tex.width); return s;
  }
  private burst(x: number, y: number, n: number, power = 1): void {
    for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = between(80, 340) * power; this.sparks.add({ tex: i % 3 ? light.spark : light.streak, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, gravity: 420, drag: 1.4, life: between(0.4, 1), size: i % 3 ? between(5, 13) : between(24, 48), end: 2, tint: pick(EMBER), aim: i % 3 === 0 }); }
  }

  // --- wins ---

  /** Shows the winning lines, all at first and then one after another. With `time` they all stay until the next spin. */
  async wins(wins: readonly Win[], amount: number, bet: number, { time = 0 } = {}): Promise<void> {
    if (!wins.length) return;
    const lit = new Map<string, Cell>(); for (const w of wins) for (const x of w.cells) lit.set(`${x.c},${x.r}`, x);
    this.reels.forEach((reel, c) => { for (let r = 0; r < 3; r++) reel.face(r).tint = lit.has(`${c},${r}`) ? 0xffffff : 0x6a4a44; });
    for (const x of lit.values()) { this.glow(x, 0xff7a1e).alpha = 0.32; const s = this.reels[x.c]!.face(x.r); this.pulsing.push({ sprite: s, s: s.scale.x, sy: s.scale.y }); const p = this.at(x); this.burst(p.x, p.y, 5, 0.6); }
    const size = amount / bet;
    this.bulbMode = 'win'; this.hop = 1; this.wantHeat = Math.max(this.wantHeat, Math.min(0.9, 0.35 + size * 0.03));
    this.play(size < 2 ? 'win1' : size < 6 ? 'win2' : 'win3');

    void this.count(amount, Math.min(time || 1.1, 0.35 + size * 0.06));
    if (time) { await this.clock.run(time * 0.45, (x) => this.drawLines(wins, x), ease.inOut); return; }
    await this.clock.run(0.42, (x) => this.drawLines(wins, x), ease.inOut);

    await this.clock.wait(0.5);
    if (wins.length > 1) for (const w of wins.slice(0, 4)) { this.drawLines([w], 1); await this.clock.wait(0.34); }
    this.drawLines(wins, 1);
  }
  /** Molten metal that runs from reel to reel. */
  private drawLines(wins: readonly Win[], x: number): void {
    const { lines, lineGlow: glow } = this, { cw } = this.box; lines.clear(); glow.clear();
    wins.forEach((w, i) => {
      const color = LINE[(w.line ?? i) % LINE.length]!, shift = ((i % 5) - 2) * cw * 0.045, pts = w.cells.map((q) => { const p = this.local(q); return { x: p.x, y: p.y + shift }; });
      const right = pts[0]!.x < pts.at(-1)!.x ? 1 : -1; pts.unshift({ x: pts[0]!.x - right * cw * 0.5, y: pts[0]!.y }); pts.push({ x: pts.at(-1)!.x + right * cw * 0.5, y: pts.at(-1)!.y });
      const path: { x: number; y: number }[] = [pts[0]!]; let left = x * (pts.length - 1);
      for (let k = 1; k < pts.length && left > 0; k++, left--) { const f = Math.min(1, left), a = pts[k - 1]!, b = pts[k]!; path.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }); }
      const trace = (g: Graphics) => { path.forEach((p, k) => (k ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); return g; };
      const join = { join: 'round', cap: 'round' } as const;
      trace(glow).stroke({ color, width: cw * 0.24, alpha: 0.16, ...join }); trace(glow).stroke({ color, width: cw * 0.13, alpha: 0.35, ...join });
      trace(lines).stroke({ color: 0x5a0d00, width: cw * 0.085, alpha: 0.8, ...join }); trace(lines).stroke({ color, width: cw * 0.06, ...join }); trace(lines).stroke({ color: 0xfffbe0, width: cw * 0.022, ...join });
      if (x < 1) { const p = path.at(-1)!; glow.circle(p.x, p.y, cw * 0.16).fill({ color: 0xfff3c0, alpha: 0.9 }); this.sparks.add({ tex: light.spark, x: this.box.x + p.x, y: this.box.y + p.y, vx: between(-90, 90), vy: between(-140, 40), gravity: 500, life: 0.5, size: between(5, 12), end: 1, tint: pick(EMBER) }); }
    });
  }
  clearWins(): void {
    this.lines.clear(); this.lineGlow.clear(); this.pulsing = [];
    for (const c of this.glows.removeChildren()) c.destroy();
    this.reels.forEach((r) => { for (let i = 0; i < 3; i++) r.face(i).tint = 0xffffff; });
    this.wantHeat = this.free ? 0.6 : 0.25; this.bulbMode = 'idle';
  }
  private setDisplay(text: string | null, cents: number | null): void {
    this.label.text = cents === null ? text ?? this.label.text : ''; this.label.visible = cents === null; this.display.visible = cents !== null;
    if (cents !== null) this.display.write(this.money(cents));
  }
  /** What the display counts from during free spins. */
  carried = 0;
  private async count(amount: number, d: number): Promise<void> {
    const from = this.carried;
    if (this.free) this.carried += amount;
    await this.clock.run(d, (x) => { this.setDisplay(null, Math.round(from + amount * x)); if (x < 1) this.play('tick', { gap: 0.055, rate: 1 + x * 0.12 }); }, ease.out);
    const y = this.display.scale; void this.clock.run(0.3, (x) => y.set(1 + 0.18 * Math.sin(x * Math.PI)));
  }

  /** The big moment: the word slams in, the amount counts up and climbs through the steps. A tap goes to the end. */
  async bigWin(amount: number, bet: number, level?: number): Promise<void> {
    const steps = level ? TIERS.slice(0, level) : TIERS.filter((s) => amount / bet >= s.from), brisk = level ? 0.55 : 1;
    if (!steps.length) return;
    this.partying(true); this.mix.duck(0.22); this.bulbMode = 'win'; this.word.visible = this.sum.visible = true;
    void this.clock.run(0.3, (x) => { this.dark.alpha = x * 0.92; this.rays.alpha = x * 0.55; this.rays2.alpha = x * 0.35; });
    let from = 0, hurry = false; this.skip = () => { hurry = true; };
    for (const [i, s] of steps.entries()) {
      const to = i === steps.length - 1 ? amount : Math.min(steps[i + 1]!.from * bet, (amount * (i + 1)) / steps.length), power = i + 1;
      this.play((['tier1', 'tier2', 'tier3'] as const)[i]!, { gap: 0 });
      this.word.texture = this.art.words[s.word]; const k = this.wordScale();
      this.sum.y = this.word.y + this.wordHeight * 0.5 + this.unit * 0.55;
      void this.clock.run(0.42, (x) => { this.word.scale.set(k * (2.6 - 1.6 * x)); this.word.alpha = Math.min(1, x * 3); }, ease.back);
      this.shake = 9 + power * 5; if (!this.calm) this.flash.alpha = 0.35 + power * 0.12; this.wantHeat = 0.5 + power * 0.2; this.cheering = 99; this.hop = 1;
      const big = Math.max(this.w, this.h) * (0.9 + power * 0.25); this.rays.scale.set(big / 640); this.rays2.scale.set(big / 760); this.bigGlow.scale.set((this.unit * (5 + power * 1.6)) / 128);
      this.burst(this.word.x, this.word.y, 26 + power * 16, 1.1 + power * 0.35); this.fountain(10 + power * 9); this.rain = [0, 9, 26][i]!;
      const start = from; let t = 0, due = 0;
      await new Promise<void>((done) => { const step = () => { void this.clock.run(0.03, () => {}).then(() => { t += 0.03; const x = Math.min(1, hurry ? 1 : t / (s.time * brisk)); const v = start + (to - start) * x; this.sum.write(this.money(Math.round(v))); this.play('tick', { gap: 0.06, rate: 1 + i * 0.12 + x * 0.1 });
        if ((due -= 0.03) < 0) { due = 0.32 - i * 0.07; this.fountain(3 + i * 2); this.play('coin', { rate: between(0.92, 1.1), volume: 0.45, pan: between(-0.6, 0.6), gap: 0.05 }); } if (x < 1) step(); else done(); }); }; step(); });
      from = to;
    }
    this.play('total'); this.shake = 14; this.burst(this.sum.x, this.sum.y, 40, 1.5); this.fountain(24);
    await this.clock.run(0.5, (x) => this.sum.scale.set(1 + 0.35 * Math.sin(x * Math.PI)), ease.out);
    this.rain *= 0.4; this.skip = null;
    await this.clock.wait(1.5 * brisk);
    this.rain = 0;
    await this.clock.run(0.4, (x) => { this.party.alpha = this.front.alpha = 1 - x; this.word.alpha = 1 - x; this.sum.alpha = 1 - x; });
    this.partying(false); this.word.visible = this.sum.visible = false; this.party.alpha = this.front.alpha = this.sum.alpha = 1; this.cheering = 0; this.mix.duck(1); this.clearHeat();
  }
  private partying(on: boolean): void {
    this.party.visible = this.front.visible = on; this.display.alpha = this.label.alpha = on ? 0 : 1;
    this.machine.tint = on ? 0x6a4038 : 0xffffff; this.dimmed = on;
  }
  private dimmed = false;
  private clearHeat(): void { this.wantHeat = this.free ? 0.6 : 0.25; this.bulbMode = 'idle'; }
  /** Ends the counting early. Returns false if nothing is counting. */
  hurry(): boolean { if (!this.skip) return false; this.skip(); return true; }
  private fountain(n: number): void {
    const y = this.box.y + this.box.h, x = this.box.x + this.box.w / 2;
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + between(-0.62, 0.62), v = between(0.75, 1.25) * Math.sqrt(2 * 900 * Math.max(200, this.h * 0.62)); this.coins.add({ tex: this.art.coins, x: x + between(-0.3, 0.3) * this.box.w, y, vx: Math.cos(a) * v * 0.8, vy: Math.sin(a) * v, gravity: 900, life: 3, size: between(0.36, 0.72) * this.unit, fps: between(9, 20), spin: between(-3, 3), floor: this.h + 60 }); }
  }

  // --- free spins ---

  /** The three stars celebrate before the start screen comes. */
  async starsWon(cells: readonly Cell[], added = 0, again = false): Promise<void> {
    if (again) this.setDisplay(`+${added} Freispiele`, null);
    this.mix.duck(0.15); this.play('free'); this.bulbMode = 'win'; this.wantHeat = 1; this.cheering = 2.4; this.hop = 1;
    this.reels.forEach((reel, c) => { for (let r = 0; r < 3; r++) reel.face(r).tint = cells.some((x) => x.c === c && x.r === r) ? 0xffffff : 0x4a302c; });
    for (const x of cells) { this.glow(x, 0xffa01e); const s = this.reels[x.c]!.face(x.r); this.pulsing.push({ sprite: s, s: s.scale.x * 1.08, sy: s.scale.y * 1.08 }); }
    for (let k = 0; k < 3; k++) { this.shake = 7 + k * 3; for (const x of cells) { const p = this.at(x); this.burst(p.x, p.y, 14, 1 + k * 0.3); } await this.clock.wait(0.3); }
    if (!this.calm) this.flash.alpha = 0.5; this.shake = 16;
    await this.clock.wait(again ? 0.4 : 0.9);
    if (again) this.mix.duck(1);
  }
  /** Dims the stage for a screen in front of it. */
  async curtain(on: boolean): Promise<void> {
    this.partying(true); this.rays.scale.set(Math.max(this.w, this.h) / 600); this.rays2.scale.set(Math.max(this.w, this.h) / 700); this.bigGlow.scale.set((this.unit * 6) / 128);
    await this.clock.run(0.35, (x) => { const a = on ? x : 1 - x; this.dark.alpha = a * 0.9; this.rays.alpha = a * 0.45; this.rays2.alpha = a * 0.3; this.bigGlow.visible = on; });
    this.bigGlow.visible = true; if (!on) this.partying(false);
  }
  /** A wall of fire covers everything, and behind it the scene changes. */
  async change(toFree: boolean, behind: () => void): Promise<void> {
    this.play('wipe');
    await this.clock.run(0.75, (x) => { this.wipeFire.height = x * 3.4; }, ease.in);
    this.free = toFree ? 1 : 0; this.partying(false); this.clearWins(); this.wantHeat = toFree ? 0.6 : 0.25; this.heat = this.wantHeat;
    this.frame.tint = toFree ? 0xffd9c0 : 0xffffff; this.sticky = []; this.carried = 0; this.placeStuck(); this.setDisplay(toFree ? 'Freispiele' : 'Viel Glück', null);
    behind();
    this.mix.duck(1);
    await this.clock.run(0.85, (x) => { this.wipeFire.height = 3.4 * (1 - x); }, ease.out);
    this.wipeFire.height = 0;
  }
  /** Puts jokers on the reels that stay until the end. */
  async stick(cells: readonly Cell[]): Promise<void> {
    for (const x of cells) {
      if (this.sticky.some((s) => s.c === x.c && s.r === x.r)) continue;
      this.sticky.push({ ...x }); this.placeStuck();
      const box = this.stuck.children.at(-1)!, p = this.at(x); this.play('stick', { gap: 0 }); this.shake = 8; this.burst(p.x, p.y, 26, 1.1); this.hop = 1;
      await this.clock.run(0.4, (k) => { box.scale.set(1.9 - 0.9 * k); box.alpha = Math.min(1, k * 4); }, ease.back);
      await this.clock.wait(0.12);
    }
  }
  private placeStuck(): void {
    for (const c of this.stuck.removeChildren()) c.destroy({ children: true });
    const { cw, ch } = this.box;
    for (const x of this.sticky) {
      const box = this.stuck.addChild(new Container()), p = this.local(x), s = new Sprite(this.art.symbols.wi), g = new Sprite(light.glow), rim = new Graphics();
      g.anchor.set(0.5); s.anchor.set(0.5); g.blendMode = 'add'; g.tint = 0xff6a10; g.width = cw * 2; g.height = ch * 1.9; s.scale.set((cw * 0.97) / s.texture.width);
      rim.roundRect(-cw * 0.46, -ch * 0.45, cw * 0.92, ch * 0.9, cw * 0.1).fill({ color: 0x5a1206 }).stroke({ color: 0xffb02e, width: cw * 0.045 }); rim.roundRect(-cw * 0.41, -ch * 0.4, cw * 0.82, ch * 0.8, cw * 0.07).stroke({ color: 0xff5a10, width: cw * 0.03, alpha: 0.8 });
      box.addChild(g, rim, s); box.position.set(p.x, p.y);
    }
  }
  async marks(slot: SlotLike): Promise<void> { await this.stick((slot as unknown as GlutSlot).sticky); }
  enter(free: boolean, slot?: SlotLike): void {
    this.free = free ? 1 : 0; this.clearWins(); this.heat = this.wantHeat; this.frame.tint = free ? 0xffd9c0 : 0xffffff;
    if (!free || !slot) return;
    this.carried = slot.freeSum; this.sticky = (slot as unknown as GlutSlot).sticky.map((x) => ({ ...x })); this.placeStuck();
    if (this.carried) this.setDisplay(null, this.carried); else this.setDisplay('Freispiele', null);
  }
  /** Words on a red-hot plate over the reels. */
  async toast(text: string, big = false): Promise<void> {
    const room = this.box.w * 0.98, box = this.root.addChild(new Container()), plate = new Graphics(), glow = new Sprite(light.glow);
    const t = new Text({ text, style: { fontFamily: "'Alfa Slab One', serif", fontSize: this.unit * (big ? 0.62 : 0.46), fill: '#ffe08a', align: 'center', lineHeight: this.unit * (big ? 0.78 : 0.6), stroke: { color: '#4a0c04', width: this.unit * 0.09, join: 'round' }, wordWrap: true, wordWrapWidth: room } });
    t.anchor.set(0.5); t.scale.set(Math.min(1, room / t.width)); glow.anchor.set(0.5); glow.blendMode = 'add'; glow.tint = 0xff5a14; glow.alpha = 0.7; glow.width = room * 1.7; glow.height = t.height * 3.4;
    plate.roundRect(-room / 2 - 10, -t.height / 2 - 14, room + 20, t.height + 28, this.unit * 0.16).fill({ color: 0x2a0905, alpha: 0.9 }).stroke({ color: 0xffb02e, width: 3 });
    box.addChild(glow, plate, t); box.position.set(this.middle, this.box.y + this.box.h * 0.45);
    this.hop = 1; this.shake = Math.max(this.shake, big ? 14 : 7); if (big) { this.cheering = 2.6; this.fountain(40); } this.burst(box.x, box.y, big ? 60 : 26, big ? 1.8 : 1.1);
    await this.clock.run(0.28, (x) => { box.scale.set(1.7 - 0.7 * x); box.alpha = Math.min(1, x * 3); }, ease.back);
    await this.clock.wait(big ? 1.5 : 0.65);
    await this.clock.run(0.2, (x) => { box.alpha = 1 - x; });
    box.destroy({ children: true });
  }
  coinsBurst(): void { this.fountain(30); }
  destroy(): void { this.clock.stop(); this.mix.endAll(); this.root.destroy({ children: true }); }
}
export { sounds };
