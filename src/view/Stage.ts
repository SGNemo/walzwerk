import { Container, Graphics, Sprite, Text } from 'pixi.js';
import type { Application } from 'pixi.js';
import { C, MONEY, uniqueCells } from '../core/index.ts';
import type { Cell, Game, Move, Party, Place, SymbolId, Win } from '../core/index.ts';
import { Banner, Effects } from './Effects.ts';
import type { Point } from './Effects.ts';
import { money } from './format.ts';
import { skinOf } from './skins/index.ts';
import type { Skin } from './skins/index.ts';
import type { Show } from './Show.ts';
import type { Sound } from './sound.ts';
import { effectTextures, FONT, symbolTextures, SYMBOLS } from './symbols.ts';
import type { SymbolTextures } from './symbols.ts';

interface CellView {
  sprite: Sprite; glow: Sprite; id: SymbolId;
  /** Falling in from this many rows above, over `d` seconds after `wait`. */
  from: number; t: number; d: number; wait: number;
  /** Seconds left: popping, and pulsing as part of a win. */
  gone: number; pulse: number;
}
/** One turning reel: old symbols and random ones run out below while the new ones come in. */
interface Turn { strip: Sprite[]; length: number; t: number; d: number; stopped: boolean }

const rgb = (list: string) => `rgb(${list})`;
const number = (list: string) => list.split(',').reduce((n, x) => n * 256 + Number(x), 0);
const smooth = (k: number) => k * k * (3 - 2 * k);
/** Runs a little past the end and settles. */
const overshoot = (k: number) => { const c = 1.25, x = k - 1; return 1 + (c + 1) * x ** 3 + c * x ** 2; };
const mix = (a: number, b: number, k: number) => {
  let out = 0;
  for (const s of [16, 8, 0]) { const p = (a >> s) & 255, q = (b >> s) & 255; out |= Math.round(p + (q - p) * k) << s; }
  return out;
};

const BULBS = 44;
const STILL = { from: 0, t: 1, d: 1, wait: 0, gone: 0, pulse: 0 };

/** Draws the running machine with cash and celebrations. Reads the game, never changes it. */
export class Stage implements Show {
  private readonly app: Application;
  private readonly sound: Sound;
  private game: Game;
  /** The slot on stage, and how it looks. */
  private p: Place;
  private skin: Skin;
  private readonly tex = effectTextures();
  private symbols: SymbolTextures | null = null;

  private readonly world = new Container();
  private readonly lights: Sprite[] = [];
  private readonly frame = new Graphics();
  private readonly reels = new Container();
  private readonly glows = new Container();
  private readonly strips = new Container();
  private readonly faces = new Container();
  private readonly plates = new Container();
  private readonly labels = new Container();
  /** What plates and labels show right now. */
  private marked = '';
  private readonly clip = new Graphics();
  private readonly lines = new Graphics();
  private readonly bulbs: Sprite[] = [];
  private readonly flash = new Graphics();
  private readonly fx = new Effects(this.tex);
  private readonly banner = new Banner(this.tex);
  private readonly cash = this.words(50, '#ffd35c');
  private readonly side = this.words(15, '#a9b2d3');
  private readonly mult = this.words(38, '#ffffff');
  private readonly sum = this.words(32, '#ffffff');
  /** Lines, size of the field or ways. */
  private readonly info = this.words(16, '#ffffff');

  private cells: CellView[][] = [];
  private turns: (Turn | null)[] = [];
  private cell = 80;
  /** Where the reels are, and where the frame is on its way there. */
  private box = { x: 0, y: 0, w: 0, h: 0 };
  private shown = { x: 0, y: 0, w: 0, h: 0 };
  /** The reels follow the frame. Off while the frame gets more reels, because they start at their final place then. */
  private tied = true;
  /** 1 to 0: light on the newest row. */
  private rowGlow = 0;
  private fresh = 0;
  /** How far the leaf beside each row has come out, 0 to 1. */
  private leaves: number[] = [];
  private wins: Win[] = [];
  private winTime = 0;
  private now = 0;
  /** 0 to 1: how hot the machine looks, from multiplier and free spins. */
  private heat = 0;
  private freeLook = 0;
  private shake = 0;
  private flashA = 0;
  private bump = 0;
  private multBump = 0;
  private shownCash = 0;
  private shownSum = 0;
  private roundSum = 0;
  private lastMult = 1;
  private stars = 0;
  private sumRoom = 200;
  calm = false;

  constructor(app: Application, sound: Sound, game: Game) {
    this.app = app;
    this.sound = sound;
    this.game = game;
    this.p = game.places[game.current ?? 0]!;
    this.skin = skinOf(this.p.def);
    for (let i = 0; i < 3; i++) {
      const s = new Sprite(this.tex.glow);
      s.anchor.set(0.5);
      s.blendMode = 'add';
      this.lights.push(s);
    }
    this.glows.blendMode = 'add';
    this.reels.addChild(this.plates, this.glows, this.strips, this.faces, this.labels, this.lines);
    this.reels.mask = this.clip;
    const chain = new Container();
    chain.blendMode = 'add';
    for (let i = 0; i < BULBS; i++) {
      const s = new Sprite(this.tex.spark);
      s.anchor.set(0.5);
      this.bulbs.push(s);
      chain.addChild(s);
    }
    this.world.addChild(...this.lights, this.frame, this.clip, this.reels, chain, this.side, this.cash, this.mult, this.sum, this.info, this.fx.root, this.banner.root);
    this.flash.blendMode = 'add';
    this.world.addChildAt(this.flash, this.world.children.indexOf(this.fx.root));
    app.stage.addChild(this.world);
  }

  private words(size: number, fill: string): Text {
    const t = new Text({ text: '', style: { fontFamily: FONT, fontWeight: '700', fontSize: size, fill } });
    t.anchor.set(0.5);
    return t;
  }

  /** Everything here fits into the time of the game. */
  readonly waiting = false;
  hurry(): boolean { return false; }
  leave(): void { this.world.visible = false; }

  /** Another game or another slot. */
  setGame(game: Game): void {
    this.world.visible = true;
    this.game = game;
    this.p = game.places[game.current ?? 0]!;
    this.skin = skinOf(this.p.def);
    this.cells = []; // nothing moves over from another slot
    this.fx.clear();
    this.banner.hide();
    this.shownCash = game.cash;
    this.roundSum = this.shownSum = this.p.slot.running ? this.p.slot.freeSum : 0;
    this.lastMult = this.p.slot.mult;
    this.wins = [];
    this.fx.calm = this.calm;
    this.shown.w = 0;
    this.layout();
    this.fillIn();
  }

  layout(): void {
    const { width, height } = this.app.screen, { skin } = this, { slot } = this.p, { rows, B } = slot;
    // On short screens the numbers around the reels make room.
    const small = Math.min(1, Math.max(0.62, height / 380)), head = 84 * small, foot = 62 * small;
    const cell = Math.max(22, Math.floor(Math.min((width - (skin.grows ? 66 : 36)) / B.cols, (height - head - foot - 18) / rows, 150)));
    const w = cell * B.cols, h = cell * rows;
    this.cell = cell;
    this.box = { x: (width - w) / 2, y: head + 6 + Math.max(0, (height - head - foot - 12 - h) / 2), w, h };
    if (!this.shown.w) this.shown = { ...this.box };
    this.tied = this.cells.length === B.cols || !this.cells.length;
    this.placeReels();

    const mid = width / 2;
    this.cash.position.set(mid, this.box.y - 60 * small);
    this.cash.style.fontSize = Math.round(50 * small);
    this.side.position.set(mid, this.box.y - 26 * Math.max(0.85, small));
    this.mult.style.fontSize = 38 * small;
    this.sum.style.fontSize = 32 * small;
    const line = this.box.y + h + 12 + 26 * small, half = Math.min(width / 2 - 14, Math.max(w / 2, 170));
    this.mult.anchor.set(0, 0.5);
    this.mult.position.set(mid - half, line);
    this.sum.position.set(mid, line);
    this.info.anchor.set(1, 0.5);
    this.info.style.fontSize = 16 * Math.max(0.85, small);
    this.info.style.align = 'right';
    this.info.position.set(mid + half, line);
    this.sumRoom = half * 2 - 212;
    this.banner.place(mid, this.box.y + h / 2, width, h);

    const old = this.symbols;
    this.symbols = symbolTextures(skin, cell, this.app.renderer.resolution);
    this.clearTurns();
    const before = this.cells;
    for (const c of [this.glows, this.faces]) c.removeChildren().forEach((x) => x.destroy());
    this.cells = Array.from({ length: B.cols }, (_, c) => Array.from({ length: rows }, (_, r): CellView => {
      const glow = this.glows.addChild(new Sprite(this.tex.glow)), sprite = this.faces.addChild(new Sprite());
      glow.anchor.set(0.5);
      sprite.anchor.set(0.5);
      // Rows come and go on top, so whatever moves is found again counted from below.
      const { from, t, d, wait, gone, pulse } = before.length === B.cols ? before[c]!.at(r - rows) ?? STILL : STILL;
      return { sprite, glow, id: slot.grid[c]?.[r] ?? 'st', from, t, d, wait, gone, pulse };
    }));
    this.paint();
    this.marked = '';
    if (old) for (const t of Object.values(old)) t.destroy(true);
  }

  /** Puts the reels into the frame as it is right now, standing on its lower edge. */
  private placeReels(): void {
    const b = this.box, s = this.tied ? this.shown : b, zoom = s.w / b.w;
    this.reels.scale.set(zoom);
    this.reels.position.set(s.x, s.y + s.h - b.h * zoom);
    this.clip.clear().roundRect(s.x - 6, s.y - 6, s.w + 12, s.h + 12, 14).fill('#ffffff');
  }

  private clearTurns(): void {
    this.strips.removeChildren().forEach((x) => x.destroy());
    this.turns = [];
  }
  private paint(): void {
    for (const reel of this.cells) for (const x of reel) x.sprite.texture = this.symbols![x.id];
  }
  private readGrid(): void {
    this.cells.forEach((reel, c) => reel.forEach((x, r) => {
      x.id = this.p.slot.grid[c]?.[r] ?? 'st';
      x.gone = x.pulse = 0;
    }));
    this.paint();
  }
  /** Plates and labels of the free spins, only painted again when something changed. */
  private paintMarks(): void {
    const marks = this.skin.marks?.(this.p.slot) ?? [], key = marks.map((m) => `${m.c},${m.r},${m.text ?? ''}`).join(';') + this.cell;
    if (key === this.marked) return;
    this.marked = key;
    for (const layer of [this.plates, this.labels]) layer.removeChildren().forEach((x) => x.destroy());
    const s = this.cell - 5;
    for (const m of marks) {
      const p = this.local(m.c, m.r);
      const plate = this.plates.addChild(new Graphics().roundRect(-s / 2, -s / 2, s, s, 10).fill({ color: m.plate, alpha: 0.14 + m.power * 0.3 }).stroke({ color: m.plate, width: 2.5 }));
      plate.position.set(p.x, p.y);
      if (!m.text) continue;
      const label = this.labels.addChild(this.words(Math.max(13, Math.round(this.cell * 0.27)), '#ffffff'));
      label.style.stroke = { color: '#14061d', width: 5, join: 'round' };
      label.text = m.text;
      label.anchor.set(1, 1);
      label.position.set(p.x + s / 2 - 2, p.y + s / 2);
    }
  }

  private local(c: number, r: number): Point { return { x: (c + 0.5) * this.cell, y: (r + 0.5) * this.cell }; }
  private at(c: number, r: number): Point { return { x: this.box.x + (c + 0.5) * this.cell, y: this.box.y + (r + 0.5) * this.cell }; }
  private get middle(): Point { return { x: this.box.x + this.box.w / 2, y: this.box.y + this.box.h / 2 }; }
  private get tint(): string { return rgb(this.skin.colors.tint); }
  private get hot(): string { return rgb(this.skin.colors.hot); }

  /** All symbols drop in from above, after the machine has grown. */
  private fillIn(): void {
    this.readGrid();
    this.cells.forEach((reel, c) => reel.forEach((x, r) => { x.from = reel.length + 1; x.t = 0; x.wait = c * 0.06 + (reel.length - r) * 0.03; x.d = 0.4; }));
  }

  // --- what the game reports ---

  onSpin(hot: boolean): void {
    const { rows, B: { cols } } = this.p.slot;
    this.wins = [];
    if (!hot) this.roundSum = this.shownSum = 0;
    this.stars = 0;
    const before = this.cells.map((reel) => reel.map((x) => x.id));
    this.clearTurns();
    this.readGrid();
    for (let c = 0; c < cols; c++) {
      const extra = 3 + c * 2, length = rows + extra, strip: Sprite[] = [];
      for (let i = 0; i < extra + rows; i++) {
        // Below the new symbols: random ones, then the old ones.
        const id = i < extra ? SYMBOLS[Math.floor(Math.random() * 5)]! : before[c]![i - extra]!;
        const s = this.strips.addChild(new Sprite(this.symbols![id]));
        s.anchor.set(0.5);
        strip.push(s);
      }
      this.turns.push({ strip, length, t: 0, d: C.STOP * (0.5 + (0.46 * (c + 1)) / cols), stopped: false });
      for (const x of this.cells[c]!) { x.t = x.d = 1; x.wait = 0; }
    }
    this.sound.spin(hot);
  }

  onWin(wins: Win[], amount: number, mult: number): void {
    const { skin, p: { slot, bet } } = this, bursts = slot.phase === 'clear';
    this.wins = wins;
    this.winTime = bursts ? C.CLEAR : C.SHOW;
    for (const w of wins) for (const { c, r } of w.cells) {
      const x = this.cells[c]?.[r];
      if (!x) continue;
      if (bursts) x.gone = C.CLEAR; else x.pulse = this.winTime;
      this.fx.burst(this.at(c, r), skin.symbols[w.t], 3 + Math.min(6, mult), 0.7 + Math.min(1, mult * 0.08));
    }
    const cells = uniqueCells(wins), top = wins.reduce((a, b) => (b.pay > a.pay ? b : a)), size = Math.log2(1 + (amount / bet) * 4);
    this.roundSum += amount;
    const middle = cells.reduce((p, { c, r }) => { const q = this.at(c, r); return { x: p.x + q.x / cells.length, y: p.y + q.y / cells.length }; }, { x: 0, y: 0 });
    this.fx.float(middle, '+' + money(amount), skin.symbols[top.t], Math.min(46, 22 + size * 2.4));
    // In free spins of the jewels the cells multiply, so that is what to show.
    const field = Math.max(...wins.map((w) => w.mult ?? 1));
    if (slot.hot && field >= 2) this.fx.float({ x: middle.x, y: middle.y + 34 }, `×${field.toLocaleString('de-DE', { maximumFractionDigits: 1 })}`, this.hot, 30);
    const n = Math.min(16, cells.length + Math.floor(size));
    for (let i = 0; i < n; i++) {
      const { c, r } = cells[i % cells.length]!;
      this.fx.coin(this.at(c, r), { x: this.cash.x + (Math.random() - 0.5) * 60, y: this.cash.y }, 0.08 + i * 0.025, () => { this.bump = 1; this.sound.coin(); });
    }
    this.multBump = 1;
    this.lastMult = mult;
    if (mult >= 3) this.kick(1 + mult * 0.7);
    const word = skin.shout?.(wins, slot);
    if (word) this.banner.show(word, '#ffffff', { rank: 0, seconds: 0.75 });
    this.sound.win(Math.max(mult, Math.min(7, field)), slot.hot);
  }

  /** Something of the free spins came to lie on these cells. */
  onMark(cells: Cell[]): void {
    this.paintMarks();
    for (const { c, r } of cells) this.fx.burst(this.at(c, r), '#ffd35c', 26);
    this.sound.sticky();
  }

  onDrop(moves: Move[]): void {
    this.readGrid();
    this.wins = [];
    for (const m of moves) {
      const x = this.cells[m.c]![m.r]!;
      x.from = m.r - m.from;
      x.t = 0;
      x.wait = this.fresh ? 0.14 : 0; // the new row opens first
      x.d = C.DROP;
    }
    this.fresh = 0;
  }

  /** The reels are now this high. New rows are on top. */
  onRows(rows: number, full: boolean): void {
    const more = rows - (this.cells[0]?.length ?? rows);
    this.layout();
    this.wins = [];
    if (more <= 0) { this.sound.shrink(); return; }
    this.fresh = more;
    this.rowGlow = 1;
    this.sound.grow(rows - 4, full);
    this.kick(full ? 17 : 8 + rows - 4);
    this.light(full ? 0.6 : 0.28);
    const { x, y, w, h } = this.shown, { hot, tint } = this;
    for (let i = 0; i <= 10; i++) this.fx.burst({ x: x + (w * i) / 10, y }, i % 2 ? hot : tint, full ? 9 : 5, full ? 1.5 : 0.9);
    for (const side of [x - 8, x + w + 8]) for (let i = 0; i < 5; i++) this.fx.burst({ x: side, y: y + (h * i) / 5 }, tint, 3, 0.7);
    if (full) {
      this.banner.show('Volle Höhe!', hot, { rank: 3, seconds: MONEY.HOLD_FULL + 0.15 });
      this.fx.burst(this.middle, hot, 80, 2.2);
    } else this.fx.float({ x: this.middle.x, y: this.box.y + this.cell * 0.5 + 26 }, `${rows} Reihen!`, '#ffffff', 34);
  }

  /** Three or more stars. The start screen follows once the spin is over. */
  onStars(added: number, again: boolean): void {
    this.banner.show(again ? `+${added} Freispiele!` : 'Freispiele!', this.hot, { rank: 4, seconds: 1.1 });
    this.light(0.5);
    this.kick(12);
    this.fx.burst(this.middle, this.hot, 90, 2);
    this.cells.forEach((reel, c) => reel.forEach((x, r) => { if (x.id === 'sc') { x.pulse = 1; this.fx.burst(this.at(c, r), '#ffd35c', 24); } }));
    this.sound.free();
  }
  onFree(): void {
    this.roundSum = this.shownSum = 0;
    this.light(0.6);
    this.kick(10);
    this.sound.free();
  }
  onSummary(total: number): void {
    if (total > 0) this.fx.fountain({ x: this.app.screen.width / 2, y: this.app.screen.height + 10 }, this.app.screen.width, this.app.screen.height, 60);
    this.light(0.5);
    this.sound.party(1);
  }

  /** Rounds with free spins have had their summary already. */
  onRound(total: number, party: Party, free: boolean): void {
    if (!party || free) return;
    this.banner.show(party === 2 ? 'Mega-Gewinn!' : 'Großer Gewinn!', party === 2 ? '#ff7ad9' : '#ffd35c', { amount: total, rank: 2 + party, seconds: MONEY.HOLD_BIG * party + 0.5 });
    this.fx.fountain({ x: this.app.screen.width / 2, y: this.app.screen.height + 10 }, this.app.screen.width, this.app.screen.height, party === 2 ? 110 : 45);
    this.fx.burst(this.middle, '#ffd35c', party === 2 ? 120 : 60, 2.2);
    this.light(party === 2 ? 0.7 : 0.45);
    this.kick(party === 2 ? 18 : 10);
    this.sound.party(party);
  }

  onBuilt(titles: string[], grew: boolean): void {
    this.layout();
    if (grew) this.fillIn();
    this.banner.show(titles.length > 2 ? `${titles.length} Upgrades eingebaut` : titles.join('\n'), this.tint, { rank: 5, seconds: 1.1 });
    this.light(0.4);
    this.kick(7);
    this.sound.built();
    const { x, y, w, h } = this.box;
    for (let i = 0; i < 12; i++) for (const at of [{ x: x + (w * i) / 12, y }, { x: x + (w * i) / 12, y: y + h }]) this.fx.burst(at, this.tint, 5);
  }

  onGoal(): void {
    const { width, height } = this.app.screen;
    this.banner.show('Geldziel geschafft!', '#ffd35c', { rank: 9, seconds: 2.4 });
    // The very last goal gets twice the coins.
    for (let i = 0; i < (this.game.goals < this.game.places.length ? 3 : 6); i++) setTimeout(() => this.fx.fountain({ x: width / 2, y: height + 10 }, width, height, 70), i * 380);
    this.light(0.8);
    this.kick(16);
    this.sound.goal();
  }

  /** The large words on screen right now, for the playthrough script. */
  get shouting(): string { return this.banner.text; }
  private kick(n: number): void { if (!this.calm) this.shake = Math.min(20, Math.max(this.shake, n)); }
  private light(a: number): void { this.flashA = Math.max(this.flashA, this.calm ? a * 0.3 : a); }

  // --- every frame ---

  /** `dt` real seconds, `step` game seconds at the tempo of the slot, or 0 while the game stands still. */
  update(dt: number, step: number): void {
    const { slot } = this.p, ui = this.skin.colors, speed = slot.B.tempo;
    this.now += dt;
    const isFree = slot.running;
    this.freeLook += ((isFree ? 1 : 0) - this.freeLook) * Math.min(1, dt * 6);
    const goal = Math.min(1, (slot.mult - 1) / 9) * 0.7 + (isFree ? 0.35 : 0);
    this.heat += (Math.min(1, goal) - this.heat) * Math.min(1, dt * 4);
    const tone = mix(number(ui.tint), number(ui.hot), this.freeLook);

    this.drawBack(dt, tone);
    this.paintMarks();
    this.moveReels(step);
    this.drawFrame(dt, tone, speed);
    this.drawWins(step);
    this.drawNumbers(dt);
    this.fx.update(dt, speed);
    this.banner.update(dt * Math.max(1, speed * 0.8), this.calm);

    this.shake *= Math.pow(0.0015, dt);
    if (this.shake < 0.2) this.shake = 0;
    this.world.position.set((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    this.flashA = Math.max(0, this.flashA - dt * 1.6);
    this.flash.clear();
    if (this.flashA > 0) this.flash.rect(0, 0, this.app.screen.width, this.app.screen.height).fill({ color: tone, alpha: this.flashA * 0.38 });
  }

  private drawBack(dt: number, tone: number): void {
    const { width, height } = this.app.screen, size = Math.max(width, height);
    this.lights.forEach((s, i) => {
      const a = this.now * (0.11 + i * 0.05) + i * 2.1;
      s.position.set(width / 2 + Math.cos(a) * width * 0.34, height * (0.3 + i * 0.25) + Math.sin(a * 1.3) * height * 0.12);
      s.setSize(size * (0.95 + i * 0.15));
      s.tint = tone;
      s.alpha = 0.09 + this.heat * 0.13 + this.freeLook * 0.05;
    });
    const rate = 12 + this.heat * 60;
    if (Math.random() < rate * dt) this.fx.dust({ x: Math.random() * width, y: height * (0.35 + Math.random() * 0.7) }, tone, 40 + this.heat * 130);
  }

  private moveReels(step: number): void {
    const { slot } = this.p, size = this.cell;
    const winning = new Set(this.wins.flatMap((w) => w.cells.map(({ c, r }) => c * 100 + r)));
    const resting = slot.phase !== 'stop';
    this.cells.forEach((reel, c) => {
      const turn = this.turns[c] ?? null;
      let shift = 0, speed = 0;
      if (turn && !turn.stopped) {
        const k0 = Math.min(1, turn.t / turn.d);
        turn.t += step;
        const k = Math.min(1, turn.t / turn.d), e = overshoot(k);
        shift = -turn.length * (1 - e);
        speed = 1 - k;
        turn.strip.forEach((s, i) => {
          s.position.set((c + 0.5) * size, (reel.length + i + shift + 0.5) * size);
          s.visible = s.y < this.box.h + size;
          s.scale.set(1 - speed * 0.12, 1 + speed * 0.3);
          s.alpha = 1 - speed * 0.35;
        });
        // Lands where the curve first reaches the end.
        if (k0 < 0.72 && k >= 0.72) this.landed(c);
        if (k >= 1) { turn.stopped = true; for (const s of turn.strip) s.visible = false; }
      }
      reel.forEach((x, r) => {
        if (step > 0) {
          if (x.wait > 0) x.wait -= step; else if (x.t < x.d) x.t = Math.min(x.d, x.t + step);
          x.gone = x.gone > 0 ? Math.max(0.0001, x.gone - step) : 0;
          x.pulse = Math.max(0, x.pulse - step);
        }
        const k = x.d ? x.t / x.d : 1, off = x.t < x.d ? -x.from * (1 - overshoot(k)) : 0;
        const p = this.local(c, r), y = p.y + (slot.fixed(c, r) ? 0 : off + shift) * size;
        x.sprite.position.set(p.x, y);
        x.glow.position.set(p.x, y);
        let scale = 1, alpha = 1, light = 0;
        if (x.gone > 0) {
          const q = 1 - x.gone / C.CLEAR;
          scale = q < 0.4 ? 1 + q * 0.6 : 1.24 * (1 - (q - 0.4) / 0.6);
          light = 1 - q * 0.6;
        } else if (x.pulse > 0) {
          scale = 1 + 0.18 * Math.abs(Math.sin(x.pulse * 11));
          light = 0.9;
        } else if (winning.size && !winning.has(c * 100 + r)) alpha = 0.32;
        if (!light && (x.id === 'sc' || x.id === 'wi')) light = 0.3 + 0.15 * Math.sin(this.now * 5 + c);
        x.sprite.scale.set(scale * (1 - speed * 0.12), scale * (1 + speed * 0.3));
        x.sprite.alpha = alpha;
        x.glow.tint = x.id === 'st' ? 0x222a44 : this.skin.symbols[x.id];
        x.glow.alpha = light * (resting || x.id === 'sc' || x.id === 'wi' ? 1 : 0.5);
        x.glow.setSize(size * 1.9);
        x.glow.visible = light > 0;
      });
    });
  }

  private landed(c: number): void {
    this.sound.reel(c);
    this.cells[c]!.forEach((x, r) => {
      if (x.id !== 'sc') return;
      this.stars++;
      x.pulse = 0.35;
      this.fx.burst(this.at(c, r), '#ffd35c', 12);
      this.sound.star(this.stars);
    });
  }

  private drawFrame(dt: number, tone: number, speed: number): void {
    const s = this.shown, b = this.box, k = Math.min(1, dt * 11 * Math.max(1, speed * 0.8)), ui = this.skin.colors;
    for (const key of ['x', 'y', 'w', 'h'] as const) s[key] = Math.abs(b[key] - s[key]) < 0.5 ? b[key] : s[key] + (b[key] - s[key]) * k;
    this.placeReels();
    const beat = 1 + this.heat * 0.9 + (this.wins.length ? 0.5 : 0), g = this.frame.clear();
    const rect = (grow: number, radius: number) => g.roundRect(s.x - 8 - grow, s.y - 8 - grow, s.w + 16 + grow * 2, s.h + 16 + grow * 2, radius);
    for (const [width, alpha] of [[34, 0.035], [22, 0.05], [12, 0.09]] as const) rect(4, 22).stroke({ color: tone, width, alpha: Math.min(0.5, alpha * beat) });
    rect(0, 18).fill(ui.grid).stroke({ color: tone, width: 3 });
    const cols = this.p.slot.B.cols, w = s.w / cols;
    for (let c = 0; c < cols; c++) {
      g.roundRect(s.x + c * w + 2, s.y - 2, w - 4, s.h + 4, 8).fill({ color: rgb(ui.line), alpha: 0.32 });
    }
    // Reel 1 decides about every win, so it carries the light.
    g.roundRect(s.x + 2, s.y - 2, w - 4, s.h + 4, 8).fill({ color: tone, alpha: 0.07 + this.heat * 0.06 });

    this.rowGlow = Math.max(0, this.rowGlow - dt * 1.7 * speed);
    const row = s.h / this.p.slot.rows;
    if (this.rowGlow > 0) g.roundRect(s.x, s.y - 2, s.w, row, 8).fill({ color: '#ffffff', alpha: this.rowGlow * 0.55 });
    if (this.skin.grows) this.drawLeaves(dt * speed, row);

    // Running lights on the frame.
    const x = s.x - 8, y = s.y - 8, W = s.w + 16, H = s.h + 16, around = 2 * (W + H), run = this.now * (3 + this.heat * 10 + this.freeLook * 8);
    this.bulbs.forEach((bulb, i) => {
      let d = (i / BULBS) * around;
      if (d < W) bulb.position.set(x + d, y);
      else if ((d -= W) < H) bulb.position.set(x + W, y + d);
      else if ((d -= H) < W) bulb.position.set(x + W - d, y + H);
      else bulb.position.set(x, y + H - (d - W));
      const on = this.wins.length ? (Math.floor(this.now * 12) + i) % 2 : Math.max(0, Math.sin(i * 0.857 - run)) ** 3;
      bulb.tint = this.wins.length ? 0xffe08a : tone;
      bulb.alpha = 0.25 + on * 0.75;
      bulb.setSize(9 + on * 9);
    });
  }

  /** One pair of leaves per row beside the frame, so the height shows from afar. */
  private drawLeaves(dt: number, row: number): void {
    const s = this.shown, g = this.frame, { rows } = this.p.slot, ui = this.skin.colors, room = Math.min(30, row * 0.6, s.x - 16);
    while (this.leaves.length < rows) this.leaves.push(0);
    this.leaves = this.leaves.map((x, i) => Math.min(1, Math.max(0, x + (i < rows ? 3 : -5) * dt)));
    this.leaves.forEach((open, i) => {
      const long = room * overshoot(open), y = s.y + s.h - (i + 0.35) * row, extra = i >= this.p.slot.B.rows;
      if (long < 2) return;
      for (const side of [-1, 1]) {
        const x = side < 0 ? s.x - 9 : s.x + s.w + 9, sway = Math.sin(this.now * 1.7 + i * 1.3) * 2, tip = { x: x + side * long, y: y - long * 0.55 + sway };
        g.moveTo(x, y).quadraticCurveTo(x + side * long * 0.25, y - long * 0.75, tip.x, tip.y).quadraticCurveTo(x + side * long * 0.85, y + long * 0.2, x, y)
          .fill({ color: rgb(extra ? ui.hot : ui.tint), alpha: 0.85 });
        g.moveTo(x, y).lineTo(tip.x, tip.y).stroke({ color: '#ffffff', width: 1, alpha: 0.4 });
      }
    });
  }

  private drawWins(step: number): void {
    const g = this.lines.clear();
    if (!this.wins.length) return;
    this.winTime -= step;
    const alpha = Math.max(0, Math.min(1, this.winTime / 0.25));
    this.skin.drawWins(g, this.wins, (x) => this.local(x.c, x.r), this.cell, alpha);
    if (this.winTime <= 0 && this.p.slot.phase === 'idle') this.wins = [];
  }

  private drawNumbers(dt: number): void {
    const { game, skin, p: { slot, def } } = this;
    const set = (t: Text, s: string) => { if (t.text !== s) t.text = s; };
    const go = (from: number, to: number, rate: number) => (Math.abs(to - from) < 1 || to < from ? to : from + (to - from) * Math.min(1, dt * rate));
    const room = this.app.screen.width - 24;
    this.shownCash = go(this.shownCash, game.cash, 6);
    set(this.cash, money(this.shownCash));
    this.bump = Math.max(0, this.bump - dt * 7);
    this.cash.scale.set(1);
    this.cash.scale.set(Math.min(1, room / this.cash.width) * (1 + this.bump * 0.12));
    // This line belongs to the free spins while they run.
    const { left, running } = slot;
    this.side.style.fill = running ? this.hot : '#a9b2d3';
    if (running) set(this.side, left ? `${def.freeName}: noch ${left} ${left === 1 ? 'Freispiel' : 'Freispiele'}` : `${def.freeName}: letztes Freispiel`);
    else set(this.side, `Kasse, nebenher ${money(game.passive * 3600)} pro Stunde`);
    this.side.scale.set(1);
    this.side.scale.set(Math.min(running ? 1.25 : 1, room / this.side.width));

    this.shownSum = go(this.shownSum, this.roundSum, 9);
    this.sum.visible = this.shownSum >= 1;
    set(this.sum, '+' + money(this.shownSum));
    this.sum.style.fill = slot.hot ? this.hot : '#ffffff';
    this.sum.scale.set(1);
    this.sum.scale.set(Math.min(1, this.sumRoom / this.sum.width));
    set(this.info, skin.info(slot));
    this.info.style.fill = running ? this.hot : '#a9b2d3';
    this.info.scale.set(1 + this.rowGlow * 0.12);

    this.multBump = Math.max(0, this.multBump - dt * 4);
    if (slot.phase === 'idle' || slot.phase === 'stop') this.lastMult = slot.mult;
    this.mult.visible = skin.showsMult(slot);
    set(this.mult, `×${this.lastMult}`);
    const hot = Math.min(1, (this.lastMult - 1) / 8);
    this.mult.style.fill = mix(0xb8c4ea, 0xff4d3c, smooth(hot));
    this.mult.scale.set(1 + smooth(this.multBump) * 0.35 + hot * 0.15);
  }
}
