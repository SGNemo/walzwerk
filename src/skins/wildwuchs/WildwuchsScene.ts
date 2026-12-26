import { BitmapText, Container, Graphics, Sprite } from 'pixi.js';
import type { Cell, Grid, Move, SlotLike, SymbolId, Win } from '../../core/index.ts';
import type { WildwuchsBuild } from '../../core/index.ts';
import type { SlotScene } from '../../view/Show.ts';
import { Clock, ease } from '../kit/clock.ts';
import type { Mixer } from '../kit/Mixer.ts';
import { Particles } from '../kit/Particles.ts';
import { light } from '../kit/textures.ts';
import { FONT, JUICE } from './art.ts';
import type { WildArt, WildSound } from './art.ts';
import { Board } from './Board.ts';
import { Chameleon } from './Chameleon.ts';
import { Frame } from './Frame.ts';
import { INK_N, SYMBOL_SIZE } from './paint.ts';
import { Shout } from './Shout.ts';

const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)]!;
const between = (a: number, b: number) => a + Math.random() * (b - a);
const LEAVES = [0x8df22c, 0x22c46a, 0xb4ee2e], NEON = [0xff4fd0, 0x25e6d8, 0xfff04a, 0xa86bff];
/** Steps of a big win, as multiples of the stake. */
export const TIERS = [{ from: 10, word: ['Wild!'], time: 2 }, { from: 25, word: ['Irre!'], time: 2.8 }, { from: 60, word: ['Völlig', 'irre!'], time: 3.8 }] as const;
export const NAMES: Record<SymbolId, string> = { a: 'Blatt', b: 'Tropfen', c: 'Beere', d: 'Blüte', e: 'Krone', wi: 'Joker', sc: 'Stern', st: 'Stein' };
/** The reels never get higher than this. */
const TOP = 8;
/** Seconds that a phase takes by itself. A shorter wish from the game makes it run faster, up to a limit. */
const NATURAL = { spin: 1.05, wins: 1.05, drop: 0.55 }, FASTEST = 1.9;
interface Timed { time?: number }

/** Everything that Wildwuchs shows. It gets results and plays them, it never decides anything. */
export class WildwuchsScene implements SlotScene {
  readonly root = new Container();
  readonly clock = new Clock();
  /** Less movement and no flashes. */
  calm = false;
  private readonly art: WildArt; private readonly mix: Mixer; private readonly money: (cents: number) => string; private readonly cols: number;
  private readonly back: Sprite; private readonly backFree: Sprite;
  private readonly machine = new Container(); private readonly board: Board; private readonly frame: Frame;
  private readonly hero: Chameleon; private readonly stump: Sprite;
  private readonly column = new Sprite(light.glow);
  private readonly line: BitmapText; private readonly info: BitmapText;
  private readonly bits = new Particles(190); private readonly clouds = new Particles(60); private readonly coins = new Particles(90); private readonly flies = new Particles(40, true);
  private readonly tongue = new Graphics(); private readonly catchBox = new Container();
  private readonly dark = new Graphics(); private readonly speed: Sprite; private readonly words = new Container(); private readonly sum: BitmapText;
  private readonly flash = new Graphics(); private readonly wipe = new Container(); private readonly wipeSides = [new Container(), new Container()] as const;
  private readonly shouts = new Set<Shout>();

  private w = 1; private h = 1; private rows: number; private open: number; private startRows: number; /** Rows he needs to be completely out of his mind. */ private top = TOP; private spins = -1; private tall = true; private cw = 60; private ch = 60; private baseMad = 0; private step = 0;
  private free = false; private night = 0; private shake = 0; private flyDue = 0; private rain = 0; private sumSize = 60; private skip: (() => void) | null = null; private heroScale = 1; private party = false; private later = 0; private licking = false;

  constructor(art: WildArt, mix: Mixer, texts: { money(cents: number): string }, grid: Grid) {
    this.art = art; this.mix = mix; this.money = texts.money; this.cols = grid.length; this.rows = this.open = this.startRows = grid[0]!.length;
    this.back = new Sprite(art.back); this.backFree = new Sprite(art.backFree); for (const s of [this.back, this.backFree]) s.anchor.set(0.5);
    this.board = new Board(art, this.clock, grid); this.frame = new Frame(art); this.hero = new Chameleon(art);
    this.stump = new Sprite(art.log); this.stump.anchor.set(0.5, 0.16);
    const text = (size: number, fill: number) => { const t = new BitmapText({ text: '', style: { fontFamily: FONT, fontSize: size, fill, stroke: { color: INK_N, width: size * 0.17, join: 'round' } } }); t.anchor.set(0.5); return t; };
    this.line = text(60, 0xfff04a); this.info = text(60, 0xffffff); this.sum = text(110, 0xfff04a); this.sum.visible = false;
    this.column.anchor.set(0.5); this.column.blendMode = 'add'; this.column.alpha = 0; this.column.tint = 0xfff04a;
    this.machine.addChild(this.frame.back, this.board.root, this.column, this.frame.root, this.line, this.info);
    this.speed = new Sprite(art.speed); this.speed.anchor.set(0.5); this.speed.alpha = 0;
    for (const [i, s] of this.wipeSides.entries()) { this.wipe.addChild(s); const g = s.addChild(new Graphics()); g.rect(i ? 0 : -1000, -500, 1000, 1000).fill(0x0f3d2e); for (let k = 0; k < 45; k++) { const row = k % 15, col = 2 - Math.floor(k / 15), l = s.addChild(new Sprite(art.plants[pick(['leaf', 'monstera', 'fern'] as const)][(k * 5 + col) % 6]!)); l.anchor.set(0.5, 0.9); l.position.set((i ? 1 : -1) * (col * 150 + between(20, 110)), -480 + row * 68 + col * 22); l.rotation = (i ? -1 : 1) * between(1.1, 2); l.scale.set(between(1, 1.45)); } }
    this.wipe.visible = false;
    this.root.addChild(this.back, this.backFree, this.flies.root, this.stump, this.machine, this.dark, this.speed, this.hero.root, this.clouds.root, this.bits.root, this.tongue, this.catchBox, this.coins.root, this.words, this.sum, this.flash, this.wipe);
    this.dark.alpha = this.flash.alpha = 0;
    this.board.onLand = (c, last) => { this.play('land', { rate: 0.92 + c * 0.07, pan: this.pan(c), gap: 0.028, volume: last ? 0.9 : 0.6 }); if (last) this.shake = Math.max(this.shake, 1.2); };
    this.hero.onHit = (x, power) => { if (this.tall) this.frame.bang(power); if (power > 0.42) { const p = this.root.toLocal({ x, y: -4 }, this.hero.root); this.play('hit', { rate: between(0.88, 1.12) * (x > 0 ? 1.12 : 1), volume: Math.min(0.5, power * 0.4), pan: x > 0 ? 0.25 : -0.25, gap: 0.05 }); this.spray(p.x, p.y, 2, 0.45); this.shake = Math.max(this.shake, power * 1.1); } };
    this.idleText();
  }
  private play(name: WildSound, o?: Parameters<Mixer['play']>[1]): void { this.mix.play(name, o); }
  private pan(c: number): number { return (c / Math.max(1, this.cols - 1) - 0.5) * 0.7; }
  private pace(kind: keyof typeof NATURAL, time?: number): void { this.clock.speed = time ? Math.min(FASTEST, Math.max(1, NATURAL[kind] / time)) : 1; }

  // --- layout ---

  resize(w: number, h: number): void {
    this.w = w; this.h = h; this.tall = w / h < 0.95 || (w < 480 && w / h < 1.3);
    for (const s of [this.back, this.backFree]) { s.scale.set((Math.max(w, h) / 1400) * 1.08); s.position.set(w / 2, h / 2); }
    this.dark.clear().rect(-50, -50, w + 100, h + 100).fill(0x12042a); this.flash.clear().rect(-50, -50, w + 100, h + 100).fill(0xffffff);
    this.wipe.position.set(w / 2, h / 2); for (const s of this.wipeSides) s.scale.set(Math.max(w / 900, h / 900));
    this.stump.visible = !this.tall;
    this.place();
  }
  /** Runs in every frame, because the rows grow smoothly. The lower edge never moves. */
  private place(): void {
    const { w, h, tall, cols } = this, signH = Math.min(62, Math.max(34, h * 0.075)), top = tall ? Math.max(Math.min(150, h * 0.3), h * 0.265) : 8;
    const cw = tall ? Math.min((w - 4) / (cols + 0.9), 110) : Math.min((w * 0.5) / (cols + 1), ((h - signH - 30) / TOP) * 1.45);
    const avail = h - signH - 8 - cw * 0.42 - top, ch = Math.min(cw, avail / this.open, tall ? Infinity : avail / 4.6), bw = cols * cw, bh = ch * this.open;
    this.cw = cw; this.ch = ch;
    const mx = tall ? (w - bw) / 2 : w * 0.66 - bw / 2, my = h - signH - 5;
    this.machine.position.set(mx, my);
    this.board.layout(cw, ch, this.open); this.frame.layout(bw, bh, cw, this.open, signH);
    this.column.width = cw * 2.2; this.column.height = bh * 1.5; this.column.y = -bh / 2;
    const signY = signH * 0.47 - cw * 0.05;
    // Reihen und Wege links und rechts, der Gewinn in der Mitte
    const big = signH * 0.56; this.line.scale.set(Math.min(big / 60, (bw * 0.97) / Math.max(1, this.line.width / this.line.scale.x))); this.line.position.set(bw / 2, signY + signH * (this.info.text ? -0.13 : 0.03));
    this.info.scale.set(Math.min((signH * 0.31) / 60, (bw * 0.95) / Math.max(1, this.info.width / this.info.scale.x))); this.info.position.set(bw / 2, signY + signH * 0.27);
    if (tall) { const room = my - bh - cw * 0.34; this.heroScale = Math.min(room / 455, (w * 0.98) / 480, 1); this.hero.root.position.set(w / 2 - 22 * this.heroScale, my + this.frame.top); }
    else { const room = mx - cw * 0.7; this.heroScale = Math.min((h * (0.66 + 0.16 * this.hero.mad)) / 455, room / 480); const y = h * 0.93 - 10; this.hero.root.position.set(room / 2 - 22 * this.heroScale + 6, y); this.stump.position.set(room / 2 + 6, y); this.stump.width = Math.min(room, 420 * this.heroScale); this.stump.scale.y = this.stump.scale.x; }
    this.hero.root.scale.set(this.heroScale);
    const cx = tall ? w / 2 : mx + bw / 2;
    this.words.position.set(cx, tall ? h * 0.5 : h * 0.4); this.speed.position.copyFrom(this.words.position); this.speed.scale.set(Math.hypot(w, h) / 900);
    this.sumSize = Math.min(tall ? w * 0.17 : h * 0.17, 120); this.sum.position.set(cx, tall ? h * 0.71 : h * 0.72);
  }
  /** Middle of the machine, for screens in front of it. */
  get middle(): number { return this.tall ? this.w / 2 : this.words.x; }
  private at(x: Cell): { x: number; y: number } { const p = this.board.at(x); return { x: this.machine.x + p.x, y: this.machine.y + p.y }; }
  private say(text: string, info = this.ways()): void { this.line.text = text; this.info.text = info; }
  private ways(): string { return this.free ? `${this.rows} Reihen · ${(this.rows ** this.cols).toLocaleString('de-DE')} Wege` : ''; }
  private idleText(): void { if (this.free) this.say(this.spins < 0 ? 'Jeder Gewinn wächst!' : this.spins ? `Noch ${this.spins} ${this.spins === 1 ? 'Freispiel' : 'Freispiele'}` : 'Letztes Freispiel!'); else this.say(`${(this.rows ** this.cols).toLocaleString('de-DE')} Wege`, ''); }

  tick(dt: number): void {
    dt = Math.min(dt, 0.05);
    this.clock.tick(dt);
    const t = this.clock.now, { w, h, calm } = this;
    const grown = this.free ? Math.max(0, (this.open - this.startRows) / Math.max(1, this.top - this.startRows)) : 0;
    this.hero.mad += (Math.min(1, Math.max(this.free ? 0.12 + grown * 0.88 : 0, this.baseMad)) - this.hero.mad) * Math.min(1, dt * 4);
    if (this.hero.mad > 0.985) this.hero.mad = 1;
    this.frame.wild += ((this.free ? 0.3 + grown * 0.7 : 0.1) - this.frame.wild) * Math.min(1, dt * 3.5);
    this.night += ((this.free ? 1 : 0) - this.night) * Math.min(1, dt * 20); this.backFree.alpha = this.night;
    const k = calm ? 0 : 1, zoom = 1.08 + 0.025 * Math.sin(t * 0.3) + grown * 0.05 * Math.sin(t * 7) * k * 0.3;
    for (const s of [this.back, this.backFree]) { s.scale.set((Math.max(w, h) / 1400) * zoom); s.rotation = Math.sin(t * 0.21) * 0.008 * k; }
    if ((this.flyDue -= dt) < 0) { this.flyDue = this.free ? 0.09 : 0.3; this.flies.add({ tex: light.spark, x: between(0, w), y: between(h * 0.1, h), vx: between(-14, 14), vy: -between(5, 34), life: between(2, 4), size: between(5, 13), end: 2, sway: 40, tint: this.free ? pick(NEON) : 0xf6ff9a, alpha: 0.9 }); }
    if (this.rain > 0) for (let i = Math.floor(this.rain * dt + Math.random()); i > 0; i--) { this.coin(between(0, w), -30, between(-40, 40), between(60, 240)); if (i % 2) this.bits.add({ tex: this.art.confetti, x: between(0, w), y: -20, vx: between(-60, 60), vy: between(60, 200), gravity: 160, drag: 0.5, life: 3, size: between(14, 30), spin: between(-6, 6), sway: 60, tint: pick(NEON) }); }
    // steam from his ears
    if (this.hero.mad > 0.62 && Math.random() < dt * 14 * this.hero.mad) { const side = Math.random() < 0.5 ? -1 : 1, p = this.root.toLocal({ x: side * 140, y: -300 }, this.hero.root); this.clouds.add({ tex: this.art.puff, x: p.x, y: p.y, vx: side * between(60, 150) * this.heroScale, vy: -between(50, 130) * this.heroScale, drag: 1.6, life: 0.65, size: 16 * this.heroScale, end: 62 * this.heroScale, spin: side * 2 }); }
    this.place();
    this.frame.night = this.night > 0.5; this.frame.tick(dt, t, calm); this.hero.calm = calm; this.hero.tick(dt, t); this.board.tick(t, calm);
    for (const p of [this.flies, this.clouds, this.bits, this.coins]) p.tick(dt);
    for (const s of this.shouts) s.tick(t, calm);
    this.shake *= Math.exp(-dt * 7);
    const j = calm ? 0 : Math.min(this.shake, w * 0.022); this.root.position.set(Math.sin(t * 73) * j, Math.cos(t * 59) * j);
    this.flash.alpha = Math.max(0, this.flash.alpha - dt * 3);
    if (this.speed.alpha > 0) this.speed.rotation = calm ? 0 : Math.floor(t * 14) * 0.7;
    const s = this.sumSize / 110; this.sum.scale.set(s * (1 + 0.03 * Math.sin(t * 9)));
  }

  // --- bits ---

  private spray(x: number, y: number, n: number, power = 1, colors: readonly number[] = this.free ? NEON : LEAVES): void {
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + between(-1.4, 1.4), v = between(140, 420) * power; this.bits.add({ tex: this.art.confetti, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, gravity: 760, drag: 0.8, life: between(0.5, 1), size: between(12, 26) * (0.6 + power * 0.5), spin: between(-12, 12), turn: between(0, 6), tint: pick(colors) }); }
  }
  private splash(x: number, y: number, id: SymbolId): void {
    const s = Math.min(this.cw, this.ch);
    this.clouds.add({ tex: this.art.puff, x, y, vx: 0, vy: -20, life: 0.34, size: s * 0.5, end: s * 1.25, spin: between(-2, 2) });
    for (let i = 0; i < 5; i++) { const a = between(0, 6.3), v = between(110, 330); this.bits.add({ tex: this.art.splat, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, gravity: 900, life: between(0.35, 0.7), size: s * between(0.16, 0.34), end: 3, tint: JUICE[id], aim: false, spin: between(-9, 9) }); }
  }
  private coin(x: number, y: number, vx: number, vy: number): void { this.coins.add({ tex: this.art.coins, x, y, vx, vy, gravity: 760, life: 2.6, size: between(0.4, 0.75) * Math.min(80, this.cw), fps: between(10, 20), spin: between(-3, 3) }); }
  private fountain(n: number): void { for (let i = 0; i < n; i++) { const v = between(0.75, 1.2) * Math.sqrt(2 * 760 * Math.max(200, this.h * 0.66)); this.coin(this.words.x + between(-0.3, 0.3) * this.cw * this.cols, this.h - 20, between(-0.45, 0.45) * v, -v); } }
  private async shout(lines: readonly string[], look: number, hold: number, size = 0.8, y = 0, x = 0): Promise<void> {
    const s = this.words.addChild(new Shout(this.art, this.clock, lines, look, Math.min(this.tall ? this.w : this.w * 0.5, 620) * size)); s.position.set(x, y); this.shouts.add(s);
    void s.enter(); await this.clock.wait(hold); this.shouts.delete(s); await s.leave();
  }
  /** A short word over the machine. */
  toast(text: string, big = false): Promise<void> {
    if (big) { this.hero.cheer(1.4); this.play('yell', { gap: 0 }); }
    // long names of upgrades go on two lines
    const words = text.split(' '), lines = text.includes('\n') ? text.split('\n') : text.length > 13 && words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [text];
    return this.shout(lines, big ? 1 : 0, big ? 1.4 : 0.8, big ? 0.92 : 0.72);
  }
  left(n: number): void { this.spins = n; if (this.free) this.idleText(); }
  note(text: string): void { this.say(text); }

  // --- course of a spin ---

  async spin(grid: Grid, { time, tense = 99, look = true }: Timed & { tense?: number; look?: boolean } = {}): Promise<void> {
    this.pace('spin', time); this.step = 0; this.baseMad = 0; this.idleText(); this.play('spin'); this.hero.hop(0.5);
    let stars = 0; const slowed = 1.35;
    if (tense < 99) this.clock.speed = Math.min(this.clock.speed, 1.2);
    // only while exactly one star is missing
    const before = (c: number) => grid.slice(0, c).flat().filter((s) => s === 'sc').length, held = grid.flatMap((_, c) => (c >= tense && before(c) < 3 ? [c] : []));
    const wait = grid.map((_, c) => c * 0.055 + held.filter((x) => x <= c).length * slowed);
    if (held.length) void this.tension(held, 0.26 + tense * 0.1 + 0.3, slowed);
    await this.board.spin(grid, wait, held, (c) => { grid[c]!.forEach((id, r) => { if (id === 'sc' && look) this.star({ c, r }, stars++); }); if (c >= tense) this.column.alpha = 0; });
    this.hero.tense = false; this.hero.look = null; this.mix.duck(1); this.clock.speed = 1;
  }
  private async tension(columns: readonly number[], after: number, each: number): Promise<void> {
    await this.clock.wait(after); this.mix.duck(0.25);
    for (const c of columns) {
      this.hero.tense = true; this.play('tension', { gap: 0 });
      const bw = this.cw; this.column.x = (c + 0.5) * bw;
      await this.clock.run(each, (x) => { const p = this.hero.root.toLocal(this.at({ c, r: Math.min(this.rows - 1, 1) }), this.root); this.hero.look = p; this.column.alpha = 0.2 + 0.42 * x * (0.75 + 0.25 * Math.sin(x * 50)); this.shake = Math.max(this.shake, x * 2.4); });
    }
    this.column.alpha = 0; this.hero.tense = false;
  }
  private star(x: Cell, n: number): void {
    this.play((['star1', 'star2', 'star3'] as const)[Math.min(2, n)]!, { gap: 0 }); const p = this.at(x);
    this.hero.hop(0.7 + n * 0.2); this.spray(p.x, p.y, 9, 0.8, [0xfff04a, 0xffbe0a]);
    this.clouds.add({ tex: light.ring, x: p.x, y: p.y, vx: 0, vy: 0, life: 0.5, size: this.cw * 0.5, end: this.cw * 2, tint: 0xfff04a });
  }

  /** The ways run from the left, the symbols dance, his tongue takes one and the others burst. */
  async wins(wins: readonly Win[], amount: number, bet: number, { time, mult = 1 }: Timed & { mult?: number } = {}): Promise<void> {
    if (!wins.length) return;
    this.pace('wins', time); this.step++;
    if (!this.free) this.baseMad = Math.min(0.7, this.step * 0.16);
    const size = amount / bet, best = wins.reduce((a, b) => (b.pay > a.pay ? b : a)), all = new Map<string, Cell>();
    for (const w of wins) for (const x of w.cells) all.set(`${x.c},${x.r}`, x);
    const cells = [...all.values()], reach = Math.max(...wins.map((w) => w.n)), ways = wins.reduce((s, w) => s + (w.ways ?? 1), 0);
    this.say(this.money(amount), `${wins.length > 1 ? '' : `${NAMES[best.t]} · `}${ways.toLocaleString('de-DE')} ${ways === 1 ? 'Weg' : 'Wege'}${mult > 1 ? ` · ×${mult}` : ''}`);
    this.play(size < 2 ? 'win1' : size < 8 ? 'win2' : 'win3', { rate: Math.min(1.5, 2 ** ((this.step - 1) / 12)), gap: 0 });
    this.hero.look = this.hero.root.toLocal(this.at(best.cells[0]!), this.root);
    for (let c = 0; c < reach; c++) {
      this.board.hit(cells.filter((x) => x.c === c)); this.board.dim(); this.drawWays(wins, c);
      await this.clock.wait(0.085);
    }
    if (size >= 4) this.shake = Math.max(this.shake, 4);
    await this.clock.wait(0.32);
    // the tongue goes for the dearest one, high up if possible
    const prey = best.cells.reduce((a, b) => (b.r < a.r || (b.r === a.r && b.c > a.c) ? b : a)), rest = cells.filter((x) => x !== all.get(`${prey.c},${prey.r}`));
    const lick = this.lick(prey);
    await this.board.pop(rest, (x, id) => { const p = this.at(x); this.splash(p.x, p.y, id); this.play('pop', { rate: 0.8 + x.c * 0.12 + Math.random() * 0.1, pan: this.pan(x.c), gap: 0.03, volume: 0.7 }); });
    await lick;
    this.board.under.clear(); this.hero.look = null; this.clock.speed = 1;
  }
  private drawWays(wins: readonly Win[], to: number): void {
    const g = this.board.under.clear();
    for (const [width, ink] of [[Math.max(9, this.ch * 0.2), true], [Math.max(5, this.ch * 0.11), false]] as const) for (const w of wins) for (let c = 0; c < Math.min(to, w.n - 1); c++) {
      const a = w.cells.filter((x) => x.c === c), b = w.cells.filter((x) => x.c === c + 1), many = a.length * b.length > 9;
      for (const p of a) for (const q of b) { if (many && Math.abs(p.r - q.r) > 1 && q !== b[0]) continue; const s = this.board.at(p), e = this.board.at(q), m = (s.x + e.x) / 2; g.moveTo(s.x, s.y).bezierCurveTo(m, s.y, m, e.y, e.x, e.y).stroke({ color: ink ? INK_N : JUICE[w.t], width, cap: 'round' }); }
    }
  }
  private async lick(x: Cell): Promise<void> {
    if (this.licking) return;
    this.licking = true; this.hero.tongue = true; this.play('lick', { gap: 0 });
    await this.clock.wait(0.05);
    const draw = (k: number) => {
      const m = this.hero.mouthIn(this.root), goal = this.at(x), tx = m.x + (goal.x - m.x) * k, ty = m.y + (goal.y - m.y) * k, bend = Math.sin(k * Math.PI) * 40 * (goal.x > m.x ? -1 : 1), w = Math.max(9, 30 * this.heroScale);
      this.tongue.clear(); for (const [width, color] of [[w + 9, INK_N], [w, 0xff5f8a]] as const) { this.tongue.moveTo(m.x, m.y).quadraticCurveTo((m.x + tx) / 2 + bend, (m.y + ty) / 2, tx, ty).stroke({ width, color, cap: 'round' }); this.tongue.circle(tx, ty, width * 0.8).fill(color); }
      this.catchBox.position.set(tx, ty);
    };
    await this.clock.run(0.13, draw, ease.out);
    const id = this.board.take(x);
    if (id) { const s = this.catchBox.addChild(new Sprite(this.art.symbols[id])); s.anchor.set(0.5); s.scale.set((Math.min(this.cw, this.ch) * 1.1) / SYMBOL_SIZE); const p = this.at(x); this.splash(p.x, p.y, id); }
    await this.clock.run(0.2, (k) => { draw(1 - k); this.catchBox.scale.set(1 - 0.35 * k); this.catchBox.rotation = k * 3; }, ease.in);
    for (const c of this.catchBox.removeChildren()) c.destroy();
    this.catchBox.scale.set(1); this.tongue.clear(); this.hero.tongue = false; this.licking = false;
    if (id) { this.hero.gulp(); this.play('gulp', { gap: 0 }); }
  }
  async drop(moves: readonly Move[], grid: Grid, { time }: Timed = {}): Promise<void> {
    this.pace('drop', time);
    const old = this.board, seen = moves.filter((m) => m.from < 0 && grid[m.c]![m.r] === 'sc'), before = grid.flat().filter((s) => s === 'sc').length - seen.length;
    await old.drop(moves, grid);
    seen.forEach((x, i) => this.star(x, before + i)); this.clock.speed = 1;
  }
  /** The heart of this slot: he smashes the log upwards and a new row opens. */
  async grow(rows: number, full = false): Promise<void> {
    // Before the free spins and after them the height changes behind the leaves.
    if (!this.free || rows < this.rows) { this.later = rows; return; }
    const from = this.open; this.rows = rows; this.board.resize(rows);
    this.hero.hop(1.3); this.play('yell', { rate: 0.85 + (rows - 4) * 0.09, gap: 0 }); this.play('grow', { rate: 0.8 + (rows - 4) * 0.1, gap: 0 });
    this.say(full ? 'Volle Höhe!' : `Reihe ${rows}!`);
    void this.shout(full ? ['Volle', 'Höhe!'] : [`Reihe ${rows}!`], full ? 2 : rows > 6 ? 1 : 0, full ? 1.15 : 0.55, full ? 0.95 : 0.5 + rows * 0.03, this.tall ? -this.h * 0.02 : 0);
    if (!this.calm) this.flash.alpha = full ? 0.75 : 0.28; this.shake = 6 + (rows - 4) * 2.5;
    const left = this.machine.x, right = left + this.cw * this.cols, y = () => this.machine.y - this.open * this.ch;
    for (const x of [left, right]) { this.spray(x, y(), 8 + rows, 0.9 + rows * 0.05); this.clouds.add({ tex: this.art.puff, x, y: y(), vx: 0, vy: 30, life: 0.45, size: 30, end: 110 }); }
    await this.clock.run(0.42, (x) => { this.open = from + (rows - from) * x; }, ease.back);
    this.open = rows;
    if (full) { this.play('top', { gap: 0 }); this.hero.cheer(1.6); this.fountain(16); this.rain = 26; for (let i = 0; i < 4; i++) { this.spray(between(left, right), between(y(), this.machine.y), 12, 1.2, NEON); await this.clock.wait(0.13); } void this.clock.wait(0.9).then(() => { if (!this.party) this.rain = 0; }); }
  }

  // --- big moments ---

  /** `steps`: how many tiers it reaches. */
  async bigWin(amount: number, bet: number, steps = TIERS.filter((s) => amount / bet >= s.from).length): Promise<void> {
    if (!steps) return;
    let hurry = false; this.skip = () => { hurry = true; };
    this.party = true; this.mix.duck(0.25); this.sum.visible = true; this.sum.alpha = 1; this.sum.text = this.money(0); this.hero.cheer(99); this.line.visible = this.info.visible = false;
    void this.clock.run(0.25, (x) => { this.dark.alpha = 0.62 * x; this.speed.alpha = 0.2 * x; });
    let from = 0, word: Shout | null = null;
    for (let i = 0; i < steps; i++) {
      const s = TIERS[i]!, to = i === steps - 1 ? amount : Math.round(Math.min(bet * TIERS[i + 1]!.from, (amount * (i + 1)) / steps)), start = from;
      if (word) { this.shouts.delete(word); void word.leave(); }
      word = this.words.addChild(new Shout(this.art, this.clock, s.word, i, Math.min(this.tall ? this.w : this.w * 0.52, 640) * (0.78 + i * 0.09))); word.y = this.tall ? -this.h * 0.02 : 0; this.shouts.add(word); void word.enter(0.05);
      this.play((['tier1', 'tier2', 'tier3'] as const)[i]!, { gap: 0 }); this.shake = 10 + i * 6; if (!this.calm) this.flash.alpha = 0.4 + i * 0.2;
      this.rain = 8 + i * 20; this.hero.hop(1.4); this.speed.tint = [0xfff04a, 0xff8a2a, 0xff5fc8][i]!;
      let due = 0, t0 = this.clock.now;
      await this.clock.run(s.time, (x) => {
        const v = hurry ? 1 : x, dt = this.clock.now - t0; t0 = this.clock.now;
        this.sum.text = this.money(Math.round(start + (to - start) * v)); if (hurry) { this.clock.speed = 8; return; }
        this.play('tick', { gap: 0.055, rate: 1 + i * 0.16 + v * 0.2 }); if ((due -= dt) < 0) { due = 0.3 - i * 0.07; this.fountain(3 + i * 2); this.play('coin', { rate: between(0.9, 1.15), volume: 0.5, pan: between(-0.6, 0.6), gap: 0.05 }); }
      });
      this.clock.speed = 1; from = to;
    }
    this.play('total', { gap: 0 }); this.shake = 15; this.fountain(24); this.skip = null; this.rain *= 0.4;
    await this.clock.run(0.45, (x) => { this.sumSize *= 1 + 0.02 * Math.sin(x * Math.PI); });
    await this.clock.wait(1.3);
    this.rain = 0;
    if (word) { this.shouts.delete(word); void word.leave(); }
    await this.clock.run(0.3, (x) => { this.dark.alpha = 0.62 * (1 - x); this.speed.alpha = 0.2 * (1 - x); this.sum.alpha = 1 - x; });
    this.sum.visible = false; this.party = false; this.line.visible = this.info.visible = true; this.hero.settle(); this.mix.duck(1);
  }
  /** Ends the counting early. Returns false if nothing is counting. */
  hurry(): boolean { if (!this.skip) return false; this.skip(); return true; }

  async starsWon(cells: readonly Cell[], added = 0, again = false): Promise<void> {
    this.mix.duck(0.15); this.play('free', { gap: 0 }); this.hero.cheer(again ? 1 : 2.2);
    this.board.hit(cells); this.board.dim();
    if (again) void this.shout([`+${added} Freispiele`], 2, 0.9, 0.9);
    for (let k = 0; k < (again ? 2 : 4); k++) { this.shake = 6 + k * 3; for (const x of cells) { const p = this.at(x); this.spray(p.x, p.y, 7, 0.8 + k * 0.15, [0xfff04a, 0xffbe0a, 0xff4fa6]); } await this.clock.wait(0.28); }
    if (!this.calm) this.flash.alpha = 0.7; await this.clock.wait(again ? 0.2 : 0.7); this.board.calmDown(); this.mix.duck(1);
  }
  /** Dims the stage for a screen in front of it. */
  async curtain(on: boolean): Promise<void> {
    this.speed.tint = 0xff5fc8; this.line.visible = this.info.visible = !on; this.hero.cheer(on ? 9999 : 0); if (!on) this.hero.settle();
    await this.clock.run(0.3, (x) => { const a = on ? x : 1 - x; this.dark.alpha = 0.55 * a; this.speed.alpha = 0.16 * a; });
  }
  /** The jungle slams shut, and behind it the scene changes. */
  async change(toFree: boolean, behind: () => void): Promise<void> {
    this.play('wipe', { gap: 0 }); this.wipe.visible = true;
    const move = (x: number) => { this.wipeSides[0].x = -(1 - x) * (this.w * 0.5 + 260 * this.wipeSides[0].scale.x) + x * 30; this.wipeSides[1].x = -this.wipeSides[0].x; };
    move(0); await this.clock.run(0.42, move, ease.in);
    this.shake = 12; this.enter(toFree); this.dark.alpha = this.speed.alpha = 0; this.line.visible = this.info.visible = true; this.hero.settle(); this.board.calmDown();
    behind(); this.mix.duck(1);
    await this.clock.wait(0.16); await this.clock.run(0.5, (x) => move(1 - x), ease.inOut);
    this.wipe.visible = false;
  }
  enter(free: boolean, slot?: SlotLike): void {
    if (slot) { const { growFrom, growTo } = slot.B as WildwuchsBuild; this.startRows = Math.min(growFrom, growTo - 1); this.top = growTo; if (free) this.spins = slot.left; }
    if (this.later) { this.rows = this.open = this.later; this.later = 0; this.board.resize(this.rows); }
    this.free = free; this.night = free ? 1 : 0; this.baseMad = 0; this.idleText();
  }
  coinsBurst(): void { this.fountain(26); }
  destroy(): void { this.clock.stop(); this.mix.endAll(); this.root.destroy({ children: true }); }
}
