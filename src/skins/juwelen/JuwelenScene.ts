import { Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import type { Cell, Grid, JuwelenSlot, Move, SlotLike, Win } from '../../core/index.ts';
import { CHAIN_MAX } from '../../core/index.ts';
import type { SlotScene } from '../../view/Show.ts';
import { Clock, ease } from '../kit/clock.ts';
import { Digits } from '../kit/Digits.ts';
import { Figure } from '../kit/Figure.ts';
import type { Mixer } from '../kit/Mixer.ts';
import { Particles } from '../kit/Particles.ts';
import { Shards } from '../kit/Shards.ts';
import { light } from '../kit/textures.ts';
import { TIERS } from './art.ts';
import type { JuwelenArt, JuwelenSound } from './art.ts';
import { Board, heat, STONE } from './Board.ts';
import type { Stone } from './Board.ts';

const ICE = [0xffffff, 0xbfd8ff, 0x8fb8ff, 0xd9c2ff], ROSE = [0xffffff, 0xffd6ea, 0xffb0d0, 0xffe0a8];
/** Colours of split light. */
const PRISM = [0xff5a6e, 0xffb04a, 0xfff08a, 0x6affa8, 0x5ab4ff, 0xb078ff];
/** D minor pentatonic, for sounds that climb. */
const STEPS = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];
const pitch = (n: number) => 2 ** (STEPS[Math.max(0, Math.min(STEPS.length - 1, n))]! / 12);
const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)]!;
const between = (a: number, b: number) => a + Math.random() * (b - a);
export interface Texts { money(cents: number): string }
interface Payout { bet: number; /** Multiplier of the chain reaction, for all wins. */ mult: number }
/** What the scene has to know of the slot: added to a field per burst, added to the chain per cascade. */
export interface Rules { mark: number; chain: number }

/** Everything that Juwelen shows. It gets results and plays them, it never decides anything. */
export class JuwelenScene implements SlotScene {
  readonly root = new Container();
  readonly clock = new Clock();
  private readonly art: JuwelenArt; private readonly mix: Mixer; private readonly money: Texts['money'];
  /** Less movement and no flashes. */
  calm = false;

  private readonly back: Sprite; private readonly backFree: Sprite;
  private readonly beams = new Container(); private readonly dust = new Particles(50, true);
  private readonly figure: Figure | null; private readonly gemGlow = new Sprite(light.glow); private readonly held: Sprite;
  private readonly table = new Container(); readonly board: Board;
  private readonly bar = new Graphics(); private readonly display: Digits; private readonly label: Text;
  private readonly chain: Digits; private readonly chainLabel: Text; private chainKick = 0;
  private readonly lasers = new Container(); private laser = 0; private wantLaser = 0;
  private readonly dark = new Sprite(light.shade); private readonly cones = new Container(); private readonly prism = new Container();
  private readonly shards: Shards; private readonly wordShards: Shards[]; private readonly splinters = new Particles(170, true); private readonly gems = new Particles(70);
  private readonly labels = new Container(); private readonly word = new Sprite(); private readonly sum: Digits;
  private readonly door = new Container(); private readonly wheel: Sprite; private readonly doorLight = new Sprite(light.glow);
  private readonly flash = new Graphics();

  private w = 1; private h = 1; private tall = false;
  private shake = 0; private free = 0; private rain = 0; private party = 0; private partyOn = false; private dustDue = 0; private glintDue = 1;
  private skip: (() => void) | null = null;
  /** What the display counts from. */
  private shown = 0;
  private readonly rules: Rules;

  constructor(art: JuwelenArt, mix: Mixer, texts: Texts, grid: Grid, rules: Rules) {
    this.art = art; this.rules = rules; this.mix = mix; this.money = texts.money;
    this.back = new Sprite(art.back); this.backFree = new Sprite(art.backFree);
    this.board = new Board(art, grid);
    this.display = new Digits(art.digits.platinum); this.sum = new Digits(art.digits.gold); this.chain = new Digits(art.digits.gold);
    const text = (size: number) => new Text({ text: '', style: { fontFamily: "'Josefin Sans', sans-serif", fontWeight: '600', fontSize: size, fill: '#c9d8ff', letterSpacing: 1 } });
    this.held = new Sprite(art.symbols.a);
    this.label = text(20); this.chainLabel = text(14); this.chainLabel.text = 'Kette';
    this.figure = art.figure && new Figure(art.figure, art.cheer);
    for (const s of [this.back, this.backFree, this.gemGlow, this.held, this.dark, this.word, this.doorLight, this.label, this.chainLabel]) s.anchor.set(0.5);
    for (let i = 0; i < 5; i++) { const s = this.beams.addChild(new Sprite(art.cone)); s.anchor.set(0.5, 0.02); }
    for (let i = 0; i < 4; i++) { const s = this.cones.addChild(new Sprite(art.cone)); s.anchor.set(0.5, 0.02); }
    for (let i = 0; i < 18; i++) { const s = this.prism.addChild(new Sprite(art.cone)); s.anchor.set(0.5, 0.02); s.tint = PRISM[i % 6]!; s.rotation = (i / 18) * Math.PI * 2; }
    for (let i = 0; i < 7; i++) for (const core of [false, true]) { const s = this.lasers.addChild(new Sprite(core ? Texture.WHITE : light.streak)); s.anchor.set(0.5); s.tint = core ? 0xffb0b0 : 0xff1636; }
    for (const c of [this.beams, this.cones, this.prism, this.lasers, this.gemGlow, this.doorLight, this.flash]) c.blendMode = 'add';
    this.shards = new Shards(art.symbols.a, 1100); this.wordShards = art.words.map((t) => new Shards(t, 260));
    this.table.addChild(this.bar, this.label, this.display, this.chainLabel, this.chain, this.board.root);
    const doorSprite = this.door.addChild(new Sprite(art.door)); doorSprite.anchor.set(0.5);
    const [share, dx, dy] = art.wheelAt; this.wheel = this.door.addChild(new Sprite(art.wheel)); this.wheel.anchor.set(0.5); this.wheel.scale.set((art.door.width * share) / art.wheel.width); this.wheel.position.set(art.door.width * dx, art.door.width * dy);
    this.door.visible = this.doorLight.visible = false; this.word.visible = this.sum.visible = false; this.lasers.visible = false; this.lightUp = 0;
    this.root.addChild(this.back, this.backFree, this.beams, this.dust.root, ...(this.figure ? [this.figure] : []), this.gemGlow, this.held, this.table, this.lasers, this.dark, this.cones, this.prism, this.shards.mesh, this.gems.root, this.splinters.root, this.labels, this.word, ...this.wordShards.map((s) => s.mesh), this.sum, this.doorLight, this.door, this.flash);
    this.idle();
  }
  private play(name: JuwelenSound, o?: Parameters<Mixer['play']>[1]): void { this.mix.play(name, o); }

  // --- layout ---

  resize(w: number, h: number): void {
    this.w = w; this.h = h;
    const { cols, rows } = this.board, tall = (this.tall = w / h < 1.15);
    for (const s of [this.back, this.backFree]) s.scale.set(Math.max(w / s.texture.width, h / s.texture.height) * 1.08);
    const cw = Math.min((w - (tall ? 18 : 40)) / (cols + 0.3), (h * (tall ? 0.75 : 1) - 18) / (rows + 1.35), 104), bw = cw * cols, bh = cw * rows;
    // Tall: she stands behind the table. Wide: beside it.
    const x = tall || !this.figure ? (w - bw) / 2 : Math.min(w - bw - cw * 0.45, Math.max(w * 0.62 - bw / 2, h * 0.66)), y = tall ? h - bh - cw * 0.35 : (h - bh + cw * 0.85) / 2;
    this.table.position.set(x, y); this.board.size(cw, this.free > 0.5);
    this.drawBar();
    if (this.figure) {
      const top = y - cw * 1.05;
      this.figure.tall = tall ? Math.max(top * 2.1, 200) : h * 1.02;
      this.figure.position.set(tall ? w * 0.5 : Math.max(x * 0.5, this.figure.wide * 0.46), tall ? top * 0.03 + this.figure.tall : h * 1.04);
    }
    this.beams.children.forEach((s, i) => { s.scale.set((Math.max(w, h) * between(0.16, 0.3)) / 256, (h * 1.45) / 512); s.position.set(w * (0.32 + i * 0.09), -h * 0.12); });
    this.dark.position.set(w / 2, h / 2); this.dark.width = w * 1.7; this.dark.height = h * 1.7;
    const m = this.centre;
    this.cones.children.forEach((s, i) => { const left = i % 2 === 0; s.position.set(left ? -w * 0.06 : w * 1.06, h * (i < 2 ? -0.05 : 0.16)); s.scale.set((Math.min(w, h) * 0.6) / 256, (Math.hypot(w, h) * 1.05) / 512); });
    this.prism.position.set(m.x, m.y); for (const s of this.prism.children) s.scale.set((Math.min(w, h) * 0.3) / 256, (Math.max(w, h) * 0.85) / 512);
    this.word.position.set(m.x, m.y - this.wordSize * 0.1); this.sum.position.set(m.x, m.y + this.wordSize * 0.36); this.sum.size = Math.min(130, this.wordSize * 0.25); this.sum.room = Math.min(w * 0.96, this.wordSize * 1.2);
    this.lasers.children.forEach((s, i) => { const long = Math.hypot(w, h) * 1.6; s.width = long; s.height = i % 2 ? 1.6 : 26; });
    this.flash.clear().rect(-40, -40, w + 80, h + 80).fill(0xdde8ff); this.flash.alpha = 0;
    this.doorLight.position.set(w / 2, h / 2);
    this.door.scale.set(this.radius / (this.art.door.width * 0.494));
  }
  private get radius(): number { return Math.hypot(this.w, this.h) * 0.54; }
  private get wordSize(): number { return Math.min(this.w * 0.98, this.h * 1.05, 860); }
  private get centre(): { x: number; y: number } { return { x: this.middle, y: this.tall ? this.h * 0.42 : this.h * 0.4 }; }
  /** Middle of the table from the left, so screens can stand over it and not over her. */
  get middle(): number { return this.table.x + this.board.w / 2; }
  private drawBar(): void {
    const cw = Math.min(this.board.cw, this.board.w / 5.2), w = this.board.w, gold = this.free > 0.5, y = -cw * 0.62, hh = cw * 0.36, edge = gold ? 0xffd9a0 : 0xc6d8ff;
    const plate = (a: number, b: number) => [a, y, a + hh * 0.7, y - hh, b - hh * 0.7, y - hh, b, y, b - hh * 0.7, y + hh, a + hh * 0.7, y + hh], split = w * (cw < 46 ? 0.66 : 0.72), whole = !gold && !this.rules.chain;
    this.bar.clear();
    for (const p of whole ? [plate(0, w)] : [plate(0, split - cw * 0.06), plate(split + cw * 0.06, w)]) this.bar.poly(p).fill({ color: gold ? 0x3a1434 : 0x0c1334, alpha: 0.94 }).stroke({ color: edge, width: cw * 0.035 });
    const mid = whole ? w / 2 : split / 2;
    this.display.position.set(mid, y); this.display.size = cw * 0.66; this.display.room = (whole ? w : split) - cw * 0.7;
    this.label.position.set(mid, y + cw * 0.03); this.label.style.fontSize = Math.max(15, cw * 0.34); this.label.style.fill = gold ? '#ffe2c4' : '#c9d8ff';
    this.chainLabel.position.set(split + (w - split) * 0.35, y + cw * 0.02); this.chainLabel.style.fontSize = Math.max(11, cw * 0.2); this.chain.position.set(split + (w - split) * 0.74, y); this.chain.size = cw * 0.52; this.chain.room = (w - split) * 0.33;
    this.chainLabel.visible = this.chain.visible = !whole; this.chainLabel.text = gold ? 'Noch' : 'Kette';
  }
  /** From a point on the table to a point in the scene. */
  private out(p: { x: number; y: number }): { x: number; y: number } { return { x: this.table.x + p.x, y: this.table.y + p.y }; }
  private at(x: Cell): { x: number; y: number } { return this.out(this.board.at(x)); }

  // --- every frame ---

  tick(dt: number): void {
    dt = Math.min(dt, 0.05);
    this.clock.tick(dt);
    const t = this.clock.now, { w, h } = this, k = this.calm ? 0 : 1;
    this.backFree.alpha = this.free;
    for (const s of [this.back, this.backFree]) s.position.set(w / 2 + Math.sin(t * 0.11) * w * 0.012 * k, h / 2 + Math.sin(t * 0.15 + 1) * h * 0.01 * k);
    this.beams.children.forEach((s, i) => { s.rotation = (i - 2) * 0.24 + 0.05 * Math.sin(t * 0.21 + i * 2) * k; s.alpha = (0.1 + 0.07 * Math.sin(t * 0.5 + i * 1.7)) * (1 + this.free * 1.2) * (1 - this.laser * 0.8); s.tint = this.free ? (i % 2 ? 0xffc890 : 0xff8cc8) : 0x9cc0ff; });
    if ((this.dustDue -= dt) < 0) { this.dustDue = 0.16; this.dust.add({ tex: light.spark, x: between(0, w), y: between(0, h * 0.8), vx: between(-6, 6), vy: between(2, 12), life: between(3, 6), size: between(2, 5), sway: 8, tint: pick(this.free ? ROSE : ICE), alpha: between(0.2, 0.6) }); }
    if ((this.glintDue -= dt) < 0) { this.glintDue = between(0.12, 0.5); this.glint(); }
    if (this.rain > 0) for (let n = Math.floor(this.rain * dt + Math.random()); n > 0; n--) this.dropGem(between(0, w), -50, between(-40, 40), between(60, 240));
    this.dust.tick(dt); this.splinters.tick(dt); this.gems.tick(dt); this.shards.tick(dt); this.wordShards.forEach((s) => s.tick(dt)); this.board.tick(t, dt);
    // The alarm: red beams search the room.
    this.laser += (this.wantLaser - this.laser) * Math.min(1, dt * 7); this.lasers.visible = this.laser > 0.02;
    if (this.lasers.visible) this.lasers.children.forEach((s, n) => {
      const i = n >> 1, a = (i % 2 ? 1 : -1) * (0.5 + 0.36 * Math.sin(t * (0.7 + i * 0.13) + i * 1.9)); s.rotation = a;
      s.position.set(w * (0.1 + 0.8 * (0.5 + 0.5 * Math.sin(t * (0.5 + i * 0.09) + i * 2.4))), this.table.y + this.board.h * ((i + 0.5) / 7)); s.alpha = this.laser * (n % 2 ? 0.85 : 0.6) * (0.8 + 0.2 * Math.sin(t * 40 + i));
    });
    this.party += ((this.partyOn ? 1 : 0) - this.party) * Math.min(1, dt * 6); if (!this.partyOn && this.party < 0.01) this.party = 0;
    this.dark.alpha = Math.max(this.party * 0.92, this.laser * 0.5); this.cones.visible = this.party > 0;
    this.cones.children.forEach((s, i) => { const m = this.centre, aim = Math.atan2(m.y - s.y, m.x - s.x) - Math.PI / 2; s.rotation = aim + Math.sin(t * (0.9 + i * 0.2) + i * 2) * (0.1 + 0.5 * (1 - this.party)) * k; s.alpha = this.party * 0.3; s.tint = this.free ? 0xffc6a0 : 0xa8c6ff; });
    this.prism.rotation = t * 0.09 * k;
    if (this.flash.alpha > 0) this.flash.alpha = Math.max(0, this.flash.alpha - dt * 2.8);
    this.shake *= Math.exp(-dt * 7); const j = Math.min(this.shake, w * 0.02) * k; this.root.position.set(Math.sin(t * 73) * j, Math.cos(t * 59) * j);
    this.chainKick = Math.max(0, this.chainKick - dt * 2.6); this.chain.scale.set(1 + 0.8 * this.chainKick ** 2);
    if (this.figure) {
      this.figure.calm = this.calm; this.figure.tick(dt);
      const g = this.figure.gem(); this.gemGlow.visible = !!g; this.held.visible = !!g && this.art.float; if (g) { if (this.art.float) g.y += Math.sin(t * 1.7) * this.figure.tall * 0.008 * k; this.held.position.set(g.x, g.y); this.held.scale.set((this.figure.tall * 0.115) / 256); this.held.rotation = Math.sin(t * 0.9) * 0.12 * k; this.gemGlow.position.set(g.x, g.y); this.gemGlow.scale.set((this.figure.tall * (0.24 + 0.03 * Math.sin(t * 2.3))) / 128); this.gemGlow.tint = this.free ? 0xffc0dc : 0x9cc8ff; this.gemGlow.alpha = 0.7 + 0.2 * Math.sin(t * 5.1) * Math.sin(t * 1.3); }
    }
    if (this.word.visible) this.word.rotation = Math.sin(t * 1.4) * 0.012 * k;
  }
  /** A stone flashes for a moment. */
  private glint(): void {
    const c = Math.floor(Math.random() * this.board.cols), r = Math.floor(Math.random() * this.board.rows), s = this.board.stones[c]?.[r]; if (!s || s.id === 'st' || this.partyOn) return;
    const p = this.at({ c, r }), { cw } = this.board; this.splinters.add({ tex: this.art.glint, x: p.x + between(-0.24, 0.24) * cw, y: p.y + between(-0.3, 0.1) * cw, vx: 0, vy: 0, life: 0.55, size: cw * 0.75, end: cw * 0.2, spin: 1.2 });
  }
  private dropGem(x: number, y: number, vx: number, vy: number, gravity = 560): void {
    this.gems.add({ tex: this.art.symbols[pick(['a', 'b', 'c', 'd', 'e'] as const)], x, y, vx, vy, gravity, life: 2.8, size: between(0.42, 0.8) * this.board.cw, spin: between(-6, 6), floor: this.h + 70 });
  }
  /** White splinters and split light. */
  private spray(x: number, y: number, n: number, power: number, tint?: number): void {
    for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = between(90, 430) * power, long = i % 3 === 0; this.splinters.add({ tex: long ? light.streak : i % 3 === 1 ? this.art.splinter : this.art.glint, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, gravity: long ? 200 : 900, drag: 1.2, life: between(0.35, 0.9), size: long ? between(26, 60) : between(7, 20), end: 3, spin: between(-9, 9), tint: tint !== undefined && Math.random() < 0.6 ? tint : pick(PRISM), aim: long }); }
  }

  // --- stones ---

  /** The old stones fall out at the bottom, new ones drop in. From column `tense` on they come one by one, because one star is missing. */
  async spin(grid: Grid, { time, tense }: { time: number; tense: number }): Promise<void> {
    const { board } = this, { rows, cols } = board, enter = 0.2, quick = time / (enter + 0.055 * (cols - 1) + 0.035 * (rows - 1) + 0.3); this.clearWins(); if (!this.free) { this.setChain(1); this.shown = 0; this.idle(); }
    this.play('spin');
    const leaving = Promise.all(board.stones.flatMap((reel, c) => reel.map((_, r) => {
      const s = board.take({ c, r }); if (!s) return null;
      const from = s.s.y, turn = between(-1.4, 1.4);
      return this.clock.run(0.34 * quick, (x) => { s.s.y = from + x * x * board.h * 1.15; s.s.rotation = turn * x; }, ease.linear, (c * 0.035 + (rows - 1 - r) * 0.022) * quick).then(() => board.free(s));
    })));
    await this.clock.wait(enter * quick);
    let seen = 0, held = false;
    const column = async (c: number, gap: number, d: number) => { await Promise.all(grid[c]!.map(async (id, r) => {
      const s = board.make(id); await this.fall(s, { c, r }, -(rows - r) - 0.6, (rows - 1 - r) * gap, d);
      board.stones[c]![r] = s;
      if (id === 'sc') { void this.star({ c, r }, seen++); }
    })); };
    const slow = Math.min(tense, board.cols);
    await Promise.all(Array.from({ length: slow }, async (_, c) => { await this.clock.wait(c * 0.055 * quick); await column(c, 0.035 * quick, 0.3 * quick); }));
    for (let c = slow; c < board.cols; c++) {
      if (seen >= 3) { if (this.wantLaser) { this.wantLaser = 0; } await column(c, 0.035, 0.3); continue; }
      if (!held) { held = true; this.wantLaser = 1; this.mix.duck(0.3); await this.clock.wait(0.25); }
      this.play('tension', { gap: 0 }); const lane = board.glow({ c, r: 0 }, 0xff2a48, this.art.pillar); lane.height = board.h * 1.1; lane.width = board.cw * 1.7; lane.y = board.h / 2;
      await Promise.all([column(c, 0.24, 0.34), this.clock.run(1.6, (x) => { lane.alpha = Math.min(1, x * 5) * (0.45 + 0.3 * Math.sin(x * 34)); this.shake = Math.max(this.shake, x * 2.4); })]); lane.destroy();
    }
    if (held) { this.wantLaser = 0; this.mix.duck(1); }
    await leaving;
  }
  /** Drops a stone from row `from` to its cell. */
  private async fall(s: Stone, to: Cell, from: number, delay: number, d: number): Promise<void> {
    const { board } = this, { cw } = board, p = board.at(to), y0 = (from + 0.5) * cw; s.s.position.set(p.x, y0); s.s.scale.set(board.scale);
    await this.clock.run(d, (x) => { s.s.y = y0 + (p.y - y0) * x * x; }, ease.linear, delay);
    this.play('land', { gap: 0.022, rate: pitch(to.c) * between(0.985, 1.015) * (s.id === 'st' ? 0.6 : 1), pan: (to.c / board.cols - 0.4) * 0.8, volume: s.id === 'st' ? 0.8 : 0.55 });
    void this.clock.run(0.2, (x) => { if (s.s.destroyed) return; const q = Math.sin(x * Math.PI) * 0.13 * (1 - x * 0.5); s.s.scale.set(board.scale * (1 + q * 0.7), board.scale * (1 - q)); s.s.y = p.y + q * cw * 0.35; });
  }
  /** After a burst the stones above fall and new ones follow. */
  async drop(moves: readonly Move[], grid: Grid, { time }: { time: number }): Promise<void> {
    const { board } = this, k = time / 0.45, old = moves.map((m) => (m.from >= 0 ? board.take({ c: m.c, r: m.from }) : null));
    await Promise.all(moves.map(async (m, i) => {
      const s = old[i] ?? board.make(grid[m.c]![m.r]!), far = m.r - m.from;
      await this.fall(s, m, m.from, ((board.rows - 1 - m.r) * 0.018 + m.c * 0.01) * k, (0.1 + 0.075 * Math.sqrt(far)) * k); board.stones[m.c]![m.r] = s;
      if (s.id === 'sc' && m.from < 0) void this.star(m, grid.flat().filter((x) => x === 'sc').length - 1);
    }));
    await this.clock.wait(0.04 * k);
  }
  private async star(x: Cell, n: number): Promise<void> {
    this.play((['star1', 'star2', 'star3'] as const)[Math.min(2, n)]!, { gap: 0 }); const p = this.at(x); this.spray(p.x, p.y, 14, 0.8, 0xffd166); this.figure?.jump();
    const ring = this.board.glow(x, 0xffd98a, light.ring), post = this.board.glow(x, 0xffcf6a, this.art.pillar); post.height = this.board.h * 1.4; post.width = this.board.cw * 1.4; post.anchor.y = 1;
    await this.clock.run(0.75, (k) => { ring.scale.set((this.board.cw * (0.6 + k * 2)) / 256); ring.alpha = 1 - k; post.alpha = 0.9 * (1 - k); }, ease.out); ring.destroy(); post.destroy();
  }

  // --- wins ---

  /** One step of a chain: the groups glow, burst like glass and pay. The fields under them take their share, and the strongest one strikes the amount. */
  async wins(wins: readonly Win[], amount: number, bet: number, { time, mult }: { time: number; mult: number }): Promise<void> {
    const pay: Payout = { bet, mult }, k = time / 0.42, { board } = this, { cw } = board, groups = wins.map((w) => ({ w, stones: w.cells.flatMap((x) => { const s = board.stones[x.c]![x.r]; return s ? [{ s, x }] : []; }) })), lit = new Set(groups.flatMap((g) => g.stones.map((q) => q.s)));
    const most = Math.max(...wins.map((w) => w.n)), size = most >= 12 ? 3 : most >= 8 ? 2 : 1;
    board.dim(lit); this.play('charge', { rate: pitch(Math.min(4, pay.mult - 1)) });
    await this.clock.run(0.26 * k, (x) => { board.mark(wins, Math.min(1, x * 2.2)); for (const s of lit) { s.s.scale.set(board.scale * (1 + 0.09 * x)); s.s.rotation = this.calm ? 0 : Math.sin(x * 60 + s.s.x) * 0.045 * x; } });
    // The strike: from the middle of the group outwards.
    this.play((['shatter1', 'shatter2', 'shatter3'] as const)[size - 1]!, { gap: 0, rate: between(0.96, 1.05) }); this.shake = Math.max(this.shake, 2 + most * 0.7); if (!this.calm && size > 1) this.flash.alpha = 0.1 * size;
    const gone = new Set<Stone>(), blows: Promise<void>[] = [];
    let climbing = 0;
    for (const { w, stones } of groups) {
      const mid = this.middleOf(w), o = this.out(mid);
      for (const { s, x } of [...stones].sort((a, b) => Math.hypot(a.s.s.x - mid.x, a.s.s.y - mid.y) - Math.hypot(b.s.s.x - mid.x, b.s.s.y - mid.y))) {
        if (gone.has(s)) continue; gone.add(s);
        const p = this.at(x);
        blows.push(this.clock.run(0.01, () => {}, ease.linear, (Math.hypot(s.s.x - mid.x, s.s.y - mid.y) / cw) * 0.026 * k).then(() => {
          board.take(x); board.free(s); this.shards.burst(this.art.symbols[s.id], { x: p.x, y: p.y, size: cw, cut: gone.size > 22 ? 2 : 3, from: o, power: (0.75 + size * 0.2) * (cw / 62), gravity: 1500 * (cw / 62) }); this.spray(p.x, p.y, gone.size > 14 ? 2 : 4, 0.8, STONE[w.t]);
          if (this.free) void this.clock.wait(0.12 + climbing * 0.035).then(() => { const f = { x: (board.value(x) || 1) + this.rules.mark }; board.setField(x, f.x); this.play('field', { rate: pitch(Math.min(10, 1 + climbing++)), gap: 0.03, pan: (x.c / board.cols - 0.4) * 0.8 }); this.spray(p.x, p.y, 3, 0.45, heat(f.x)); });
        }));
      }
    }
    void this.clock.run(0.3, (x) => board.mark(wins, 1 - x));
    this.figure?.jump();
    // Only a field that strikes holds up the game, everything else is shown while the next stones fall.
    const paid = groups.map(({ w }, i) => this.payGroup(w, pay, i * 0.22));
    await Promise.all([...blows, this.clock.wait(0.16 * k), ...paid.filter((_, i) => (wins[i]!.mult ?? 1) > 1)]); board.dim(null);
    this.count(amount); if (!this.free && this.rules.chain) this.setChain(Math.min(CHAIN_MAX, mult + this.rules.chain));
  }
  private middleOf(w: Win): { x: number; y: number } { const p = w.cells.map((x) => this.board.at(x)); return { x: p.reduce((s, q) => s + q.x, 0) / p.length, y: p.reduce((s, q) => s + q.y, 0) / p.length }; }
  /** Ends when the last multiplier has struck, the amount stays a little longer. */
  private async payGroup(w: Win, pay: Payout, delay: number): Promise<void> {
    const { board } = this, { cw } = board, own = w.mult ?? 1, mid = this.out(this.middleOf(w)), base = (w.pay / own) * pay.bet;
    // Where the multipliers come from: the strongest field under the group, and the chain above the table.
    const strikes = [...(own > 1 ? [{ by: own, from: this.at([...w.cells].sort((a, b) => board.value(b) - board.value(a))[0]!), field: true }] : []), ...(pay.mult > 1 ? [{ by: pay.mult, from: this.out({ x: this.chain.x, y: this.chain.y }), field: false }] : [])];
    const tag = this.labels.addChild(new Digits(this.art.digits.platinum)), half = cw * 1.5, left = this.table.x; tag.size = cw * (0.72 + Math.min(0.5, w.n * 0.03)); tag.room = Math.min(board.w, this.w * 0.94) / 1.2;
    tag.position.set(Math.max(left + half, Math.min(left + board.w - half, mid.x)), Math.max(this.table.y + cw * 0.6, mid.y)); tag.scale.set(0); tag.write(this.money(Math.round(base)));
    // A dark cloud keeps the amount readable over stones and fields.
    const cloud = tag.addChildAt(new Sprite(light.glow), 0); cloud.anchor.set(0.5); cloud.tint = 0x04061a; cloud.alpha = 0.95; cloud.width = cw * 6; cloud.height = cw * 2.5;
    await this.clock.wait(delay + 0.04); this.play((['pay1', 'pay2', 'pay3'] as const)[w.n >= 12 ? 2 : w.n >= 8 ? 1 : 0]!, { gap: 0.05 });
    await this.clock.run(0.2, (x) => tag.scale.set(x), ease.back);
    let now = base;
    for (const s of strikes) { await this.strike(tag, s.by, s.from, s.field); const to = now * s.by, from = now; now = to; void this.clock.run(0.26, (x) => { if (!tag.destroyed) tag.write(this.money(Math.round(from + (to - from) * x))); }); await this.clock.wait(0.16); }
    void this.clock.run(0.35, (x) => { tag.alpha = 1 - x; tag.y -= cw * 0.02; }, ease.in, 0.4).then(() => tag.destroy({ children: true }));
  }
  /** A multiplier rises out of its field, swings back and hits the amount. */
  private async strike(tag: Digits, by: number, from: { x: number; y: number }, field: boolean): Promise<void> {
    const { cw } = this.board, power = Math.min(1, by / 15), color = field ? heat(by) : 0xffd98a, size = 1 + power * 0.6;
    const post = this.labels.addChild(new Sprite(this.art.pillar)), halo = this.labels.addChild(new Sprite(light.glow)), n = this.labels.addChild(new Digits(this.art.digits.gold));
    for (const s of [post, halo]) { s.blendMode = 'add'; s.tint = color; s.position.set(from.x, from.y); } post.anchor.set(0.5, 1); halo.anchor.set(0.5); post.width = cw * 1.6; post.height = this.h * 0.7;
    n.size = cw * 0.8; n.room = cw * 3; n.write(`×${by}`); n.position.set(from.x, from.y); this.labels.addChild(tag, n);
    this.play('fly', { gap: 0, rate: 1 + power * 0.25 }); if (!field) this.chainKick = 1;
    await this.clock.run(0.27, (x) => { n.scale.set(0.8 + x * size); n.y = from.y - Math.sin(x * Math.PI * 0.5) * cw * 0.7; post.alpha = Math.sin(Math.min(1, x * 1.4) * Math.PI) * (0.5 + power * 0.5); halo.position.copyFrom(n.position); halo.scale.set((cw * (1.5 + x * 2.4)) / 128); }, ease.out);
    const a = { x: n.x, y: n.y };
    await this.clock.run(0.14, (x) => { n.position.set(a.x + (tag.x - a.x) * x, a.y + (tag.y - a.y) * x); n.scale.set((0.8 + size) * (1 - x * 0.35)); halo.position.copyFrom(n.position); this.splinters.add({ tex: light.glow, x: n.x, y: n.y, vx: 0, vy: 0, life: 0.3, size: cw * 1.1, end: 4, tint: color, alpha: 0.6 }); }, ease.in);
    n.destroy({ children: true }); post.destroy(); this.play('slam', { gap: 0, rate: 1.12 - power * 0.24 }); this.shake = Math.max(this.shake, 7 + power * 12); if (!this.calm) this.flash.alpha = 0.16 + power * 0.3;
    this.spray(tag.x, tag.y, 16 + Math.round(power * 26), 1 + power * 0.7, color); if (by >= 5) this.figure?.cheer(1.1);
    const ring = this.labels.addChild(new Sprite(light.ring)); ring.anchor.set(0.5); ring.blendMode = 'add'; ring.tint = color; ring.position.set(tag.x, tag.y);
    void this.clock.run(0.45, (x) => { ring.scale.set((cw * (1.5 + x * (4 + power * 4))) / 256); ring.alpha = halo.alpha = 1 - x; }, ease.out).then(() => { ring.destroy(); halo.destroy(); });
    void this.clock.run(0.32, (x) => { if (tag.destroyed) return; const s = Math.min(1 + (0.55 + power * 0.4) * Math.sin(x * Math.PI), (this.w * 0.97) / tag.span), half = (tag.span * s) / 2 + this.w * 0.01; tag.scale.set(s); tag.x = Math.max(half, Math.min(this.w - half, tag.x)); });
  }
  /** Multiplier of the chain reaction for the next burst. */
  private setChain(x: number): void { this.chain.write(`×${x}`); const up = x > 1; this.chain.tint = up ? 0xffffff : 0x8290c0; if (up) { this.chainKick = 1; this.play('chain', { rate: pitch(x - 2), gap: 0 }); } }
  private clearWins(): void { this.board.mark([], 0); this.board.dim(null); }
  private count(amount: number): void {
    const from = this.shown; this.shown += amount;
    void this.clock.run(0.35, (x) => { const now = Math.round(from + amount * x); if (!now) return; this.label.visible = false; this.display.visible = true; this.display.write(this.money(now)); this.display.scale.set(1 + 0.2 * Math.sin(x * Math.PI)); });
  }
  private idle(): void { this.label.text = this.free ? 'Freispiele' : 'Viel Glück'; this.label.visible = true; this.display.visible = false; }

  /** The big moment: lights out, spotlights, and the word forms from splinters. It bursts again for the next step. A tap goes to the end. */
  async bigWin(amount: number, bet: number, count: number = TIERS.filter((s) => amount / bet >= s.from).length): Promise<void> {
    const steps = TIERS.slice(0, count); if (!steps.length) return;
    let hurry = false; this.skip = () => { hurry = true; };
    this.partyOn = true; this.mix.duck(0.2); this.sum.visible = true; this.sum.alpha = 1; this.sum.scale.set(1); this.sum.write(this.money(0)); this.figure?.cheer(60);
    await this.clock.wait(0.25);
    let from = 0;
    for (const [i, s] of steps.entries()) {
      const last = i === steps.length - 1, to = last ? amount : Math.min(amount, steps[i + 1]!.from * bet);
      if (hurry && !last) { from = to; continue; }
      if (this.word.visible) this.breakWord();
      const tex = this.art.words[i]!, { x, y } = this.word, size = this.wordSize; this.word.visible = false;
      this.play((['tier1', 'tier2', 'tier3'] as const)[i]!, { gap: 0 }); this.wordShards[i]!.burst(tex, { x, y, size, cut: 11, gather: true, life: 0.5, power: 2.6 });
      await this.clock.wait(0.47); this.word.texture = tex; this.word.scale.set(size / tex.width); this.word.visible = true; this.wordShards[i]!.clear(); this.shake = 12 + i * 6; if (!this.calm) this.flash.alpha = 0.35 + i * 0.15; this.spray(x, y, 30 + i * 14, 1.7); this.fountain(8 + i * 7);
      const full = size / tex.width; void this.clock.run(0.35, (k) => this.word.scale.set(full * (1 + 0.16 * Math.sin(k * Math.PI)))); void this.clock.run(0.5, (k) => { this.lightUp = Math.max(this.lightUp, (0.14 + i * 0.12) * k); });
      this.rain = 5 + i * 9;
      const base = from; let due = 0, t = 0;
      while (t < s.time && !hurry) { await this.clock.wait(0.033); t += 0.033; const x = Math.min(1, t / s.time); this.sum.write(this.money(Math.round(base + (to - base) * x))); this.play('tick', { gap: 0.055, rate: pitch(i * 2) * (1 + x * 0.12) }); if ((due -= 0.033) < 0) { due = 0.34 - i * 0.08; this.fountain(2 + i * 2); this.play('gem', { rate: pitch(Math.floor(between(0, 6))), volume: 0.45, pan: between(-0.6, 0.6), gap: 0.05 }); } }
      this.sum.write(this.money(to)); from = to;
    }
    this.play('total'); this.shake = 14; this.spray(this.sum.x, this.sum.y, 44, 1.6, 0xffd98a); this.fountain(18); if (!this.calm) this.flash.alpha = 0.3;
    await this.clock.run(0.5, (x) => this.sum.scale.set(1 + 0.32 * Math.sin(x * Math.PI)), ease.out);
    this.skip = null; this.rain *= 0.4; await this.clock.wait(1.4); this.rain = 0;
    this.breakWord(); this.play('shatter2'); this.partyOn = false; this.figure?.rest(); this.mix.duck(1); const lit = this.lightUp;
    await this.clock.run(0.5, (x) => { this.lightUp = lit * (1 - x); this.sum.alpha = 1 - x; }); this.sum.visible = false;
  }
  private set lightUp(a: number) { this.prism.alpha = a; this.prism.visible = a > 0.01; }
  private get lightUp(): number { return this.prism.visible ? this.prism.alpha : 0; }
  private breakWord(): void { const i = this.art.words.indexOf(this.word.texture); this.word.visible = false; if (i >= 0) this.wordShards[i]!.burst(this.word.texture, { x: this.word.x, y: this.word.y, size: this.wordSize, cut: 11, power: 1.5, life: 0.9 }); }
  /** Ends the counting early. Returns false if nothing is counting. */
  hurry(): boolean { if (!this.skip) return false; this.skip(); return true; }
  private fountain(n: number): void {
    const p = { x: this.middle, y: this.table.y + this.board.h * 0.85 };
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + between(-0.6, 0.6), v = between(0.7, 1.2) * Math.sqrt(2 * 900 * Math.max(200, this.h * 0.6)); this.dropGem(p.x + between(-0.3, 0.3) * this.board.w, p.y, Math.cos(a) * v * 0.9, Math.sin(a) * v, 900); }
  }

  // --- free spins ---

  /** Three stars crack the safe: beams tie them together before the start screen comes. */
  async starsWon(cells: readonly Cell[], added: number, again: boolean): Promise<void> {
    const { board } = this, pts = cells.map((x) => this.at(x)), web = this.labels.addChild(new Graphics()); web.blendMode = 'add';
    this.wantLaser = 0; this.mix.duck(0.12); this.play('free'); this.figure?.cheer(3); board.dim(new Set(cells.flatMap((x) => board.stones[x.c]![x.r] ?? [])));
    for (const x of cells) board.glow(x, 0xffc45a, light.glow, 2.4);
    const mid = { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length };
    await this.clock.run(0.9, (x) => {
      web.clear(); for (const p of pts) for (const [width, alpha, color] of [[18, 0.25, 0xffb03a], [6, 0.6, 0xffd98a], [2, 1, 0xffffff]] as const) web.moveTo(p.x, p.y).lineTo(p.x + (mid.x - p.x) * x, p.y + (mid.y - p.y) * x).stroke({ color, width, alpha, cap: 'round' });
      cells.forEach((c) => { const s = board.stones[c.c]![c.r]; if (s) { s.s.rotation = x * x * Math.PI * 2; s.s.scale.set(board.scale * (1 + 0.25 * x)); } }); this.shake = x * 6;
    }, ease.inOut);
    this.play('slam'); this.shake = 18; if (!this.calm) this.flash.alpha = 0.6; this.spray(mid.x, mid.y, 60, 1.9, 0xffd98a); web.clear(); this.fountain(14); await this.clock.wait(again ? 0.3 : 0.9); web.destroy();
    if (!again) return;
    // In the middle of free spins the game goes on.
    this.left(this.spins + added); this.chainKick = 1; for (const c of board.glows.removeChildren()) c.destroy(); board.dim(null); this.figure?.rest(); this.mix.duck(1);
    cells.forEach((c) => { const s = board.stones[c.c]![c.r]; if (s) board.place(s, c); }); await this.toast(`+${added} Freispiele`);
  }
  private spins = 0;
  left(n: number): void { this.spins = n; if (this.free) { this.chain.write(String(n)); this.chain.tint = 0xffffff; } }
  /** Dims the stage for a screen in front of it. */
  async curtain(on: boolean): Promise<void> { this.partyOn = on; await this.clock.run(0.4, (x) => { this.lightUp = 0.16 * (on ? x : 1 - x); }); }
  /** The vault door rolls in front of everything, its wheel turns, and behind it the room has changed. */
  async change(toFree: boolean, behind: () => void): Promise<void> {
    const { door, wheel } = this, { w, h, radius: r } = this, full = r / (this.art.door.width * 0.494), start = w / 2 + (w / 2 + r) * 1.02; door.visible = true; door.scale.set(full); door.position.set(start, h / 2); door.alpha = 1;
    this.play('door', { gap: 0 });
    await this.clock.run(0.85, (x) => { door.x = start + (w / 2 - start) * x; door.rotation = (door.x - w / 2) / r; this.shake = Math.max(this.shake, 3 * x); }, ease.inOut);
    this.shake = 12; this.free = toFree ? 1 : 0; this.partyOn = false; this.party = 0; this.lightUp = 0; this.clearWins(); this.board.clearFields(); for (const c of this.board.glows.removeChildren()) c.destroy(); this.shown = 0; this.idle(); this.figure?.rest(); if (!toFree) this.setChain(1); this.resize(w, h); behind();
    await this.clock.run(0.75, (x) => { const a = x * Math.PI * 2.2; wheel.rotation = a; }, ease.inOut);
    this.play('open', { gap: 0 }); this.mix.duck(1); if (!this.calm) this.flash.alpha = 0.55; this.doorLight.visible = true; this.doorLight.tint = toFree ? 0xffc6a0 : 0xa8c8ff; this.shake = 10;
    // It swings open around its left edge.
    await this.clock.run(0.7, (x) => { door.scale.x = full * Math.cos(x * Math.PI * 0.5); door.x = w / 2 - r * (1 - Math.cos(x * Math.PI * 0.5)) - r * 0.35 * x; door.skew.y = -0.16 * Math.sin(x * Math.PI * 0.5); this.doorLight.alpha = 0.9 * (1 - x); this.doorLight.scale.set((Math.max(w, h) * 2.4) / 128); }, ease.in);
    door.visible = this.doorLight.visible = false; door.skew.y = 0; door.rotation = 0;
  }
  /** Fields that have a multiplier from the start. */
  async mark(cells: readonly (Cell & { x: number })[]): Promise<void> {
    for (const [i, x] of cells.entries()) { this.board.setField(x, x.x); const p = this.at(x); this.spray(p.x, p.y, 12, 0.8, heat(x.x)); this.play('field', { rate: pitch(i * 2), gap: 0 }); this.shake = 4; await this.clock.wait(0.16); }
  }
  /** The fields as the slot has them. Those that the scene knows already stay as they are. */
  async marks(slot: SlotLike): Promise<void> {
    const { fields } = slot as unknown as JuwelenSlot; await this.mark(fields.flatMap((reel, c) => reel.flatMap((x, r) => (x && x !== this.board.value({ c, r }) ? [{ c, r, x }] : []))));
  }
  coinsBurst(): void { this.fountain(26); }
  enter(free: boolean, slot?: SlotLike): void {
    this.free = free ? 1 : 0; this.idle(); this.setChain(1); if (free && slot) { this.left(slot.left); (slot as unknown as JuwelenSlot).fields.forEach((reel, c) => reel.forEach((x, r) => { if (x) this.board.setField({ c, r }, x); })); if (slot.freeSum) this.count(slot.freeSum); }
    this.resize(this.w, this.h);
  }
  /** Large words on a plate of dark glass that breaks at the end. */
  async toast(text: string, big = false): Promise<void> {
    const { cw } = this.board, room = this.board.w * 0.96, box = this.labels.addChild(new Container()), plate = new Graphics(), size = cw * (big ? 0.66 : 0.46);
    const t = new Text({ text, style: { fontFamily: "'Cinzel', serif", fontWeight: '900', fontSize: size, lineHeight: size * 1.25, fill: '#f4f8ff', align: 'center', stroke: { color: '#0a0f2c', width: size * 0.16, join: 'round' }, wordWrap: true, wordWrapWidth: room } });
    t.anchor.set(0.5); t.scale.set(Math.min(1, room / t.width)); const a = room / 2 + cw * 0.15, b = t.height / 2 + cw * 0.25, q = Math.min(b, cw * 0.4);
    plate.poly([-a, 0, -a + q, -b, a - q, -b, a, 0, a - q, b, -a + q, b]).fill({ color: 0x0b1236, alpha: 0.94 }).stroke({ color: 0xc6d8ff, width: 2.5 }); box.addChild(plate, t); box.position.set(this.middle, this.table.y + this.board.h * 0.45);
    this.shake = Math.max(this.shake, big ? 12 : 5); this.figure?.cheer(big ? 2.6 : 1); if (big) this.fountain(30); this.spray(box.x, box.y, big ? 50 : 22, big ? 1.8 : 1.1);
    await this.clock.run(0.24, (x) => { box.scale.set(1.5 - 0.5 * x); box.alpha = Math.min(1, x * 3); }, ease.back); await this.clock.wait(big ? 1.5 : 0.65);
    await this.clock.run(0.18, (x) => { box.alpha = 1 - x; }); box.destroy({ children: true });
  }
  destroy(): void { this.clock.stop(); this.mix.endAll(); this.root.destroy({ children: true }); }
}
