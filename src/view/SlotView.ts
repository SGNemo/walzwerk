import { Container, Graphics, Sprite, Text } from 'pixi.js';
import type { Renderer, Texture } from 'pixi.js';
import type { Slot, SymbolId, Win } from '../core/index.ts';
import { FONT, lookOf, symbolTextures } from './symbols.ts';

interface CellView { sprite: Sprite; c: number; r: number; age: number }

const rgb = (list: string) => `rgb(${list})`;
const number = (n: number) => Math.round(n).toLocaleString('de-DE');

/** Draws one slot with its cash. Knows the core, the core does not know it. */
export class SlotView {
  readonly root = new Container();
  private readonly renderer: Renderer;
  private readonly slot: Slot;
  private readonly frame = new Graphics();
  private readonly reels = new Container();
  private readonly clip = new Graphics();
  private readonly title: Text;
  private readonly cash: Text;
  private readonly lastWin: Text;
  private textures: Record<SymbolId, Texture> | null = null;
  private cells: CellView[] = [];
  private winning = new Set<string>();
  private cell = 0;
  private shownCash = 0;

  constructor(renderer: Renderer, slot: Slot) {
    this.renderer = renderer;
    this.slot = slot;
    const text = (fill: string, letterSpacing = 0) => {
      const t = new Text({ text: '', style: { fontFamily: FONT, fontWeight: '600', fill, letterSpacing } });
      t.anchor.set(0.5);
      return t;
    };
    this.title = text('#8f99bd', 1);
    this.title.text = 'Kasse';
    this.cash = text('#ffd166');
    this.lastWin = text('#8f99bd');
    this.reels.mask = this.clip;
    this.root.addChild(this.frame, this.reels, this.clip, this.title, this.cash, this.lastWin);
  }

  resize(width: number, height: number): void {
    const { M, def } = this.slot;
    const cell = Math.floor(Math.min((width - 40) / M.cols, (height - 250) / M.rows, 170));
    this.cell = Math.max(40, cell);
    const w = this.cell * M.cols, h = this.cell * M.rows;
    // Head (cash), reels and last win are centred together.
    const left = (width - w) / 2, top = (height - h) / 2 + 28;

    this.frame.clear();
    for (const [grow, alpha] of [[14, 0.05], [9, 0.08], [5, 0.14]] as const) {
      this.frame.roundRect(left - 8, top - 8, w + 16, h + 16, 18).stroke({ color: rgb(def.ui.tint), width: grow, alpha });
    }
    this.frame.roundRect(left - 8, top - 8, w + 16, h + 16, 18).fill(def.ui.grid).stroke({ color: rgb(def.ui.tint), width: 2 });
    for (let c = 1; c < M.cols; c++) this.frame.rect(left + c * this.cell - 0.5, top + 4, 1, h - 8).fill(rgb(def.ui.line));
    this.clip.clear().roundRect(left - 6, top - 6, w + 12, h + 12, 16).fill('#ffffff');
    this.reels.position.set(left, top);

    this.title.position.set(width / 2, top - 98);
    this.title.style.fontSize = 16;
    this.cash.position.set(width / 2, top - 58);
    this.cash.style.fontSize = 48;
    this.lastWin.position.set(width / 2, top + h + 40);
    this.lastWin.style.fontSize = 20;

    const old = this.textures;
    this.textures = symbolTextures(this.renderer, def, this.cell);
    this.reels.removeChildren().forEach((x) => x.destroy());
    this.cells = [];
    for (let c = 0; c < M.cols; c++) for (let r = 0; r < M.rows; r++) {
      const sprite = this.reels.addChild(new Sprite());
      sprite.anchor.set(0.5);
      this.cells.push({ sprite, c, r, age: 9 });
    }
    this.paint();
    if (old) for (const t of Object.values(old)) t.destroy(true);
  }

  onSpin(): void {
    this.winning.clear();
    this.lastWin.text = '';
    for (const x of this.cells) x.age = 0;
    this.paint();
  }

  onWin(wins: readonly Win[], amount: number): void {
    for (const w of wins) for (const x of w.cells) this.winning.add(`${x.c},${x.r}`);
    const best = wins.reduce((a, b) => (b.amount > a.amount ? b : a));
    const look = lookOf(this.slot.def, best.t);
    this.lastWin.text = `+${number(amount)}  ${wins.map((w) => lookOf(this.slot.def, w.t).name).join(' und ')}`;
    this.lastWin.style.fill = look.color;
    for (const x of this.cells) x.age = 9;
  }

  update(dt: number, cash: number): void {
    this.shownCash += (cash - this.shownCash) * Math.min(1, dt * 9);
    if (cash - this.shownCash < 0.5) this.shownCash = cash;
    const text = number(this.shownCash);
    if (this.cash.text !== text) this.cash.text = text;

    for (const x of this.cells) {
      x.age += dt;
      const k = Math.min(1, x.age / (0.22 + x.c * 0.08)); // reels stop one after the other
      const fall = (1 - k) ** 2 * this.cell * (this.slot.M.rows + 0.5);
      x.sprite.position.set((x.c + 0.5) * this.cell, (x.r + 0.5) * this.cell - fall);
      const wins = this.winning.has(`${x.c},${x.r}`);
      x.sprite.scale.set(wins ? 1 + 0.16 * Math.abs(Math.sin((x.age - 9) * 9)) : 1);
      x.sprite.alpha = this.winning.size && !wins ? 0.28 : 1;
    }
  }

  private paint(): void {
    for (const x of this.cells) x.sprite.texture = this.textures![this.slot.grid[x.c]![x.r]!];
  }
}
