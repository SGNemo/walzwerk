import { Container, Sprite, Texture } from 'pixi.js';

/** Pictures of characters, all of one height, with the space each one takes as a share of that height. */
export interface DigitSet { tex: Record<string, Texture>; width: Record<string, number>; /** How far characters move together. */ tight: number }

/** Amounts written with pictures. Centred on its position. */
export class Digits extends Container {
  private readonly set: DigitSet;
  private readonly pool: Sprite[] = [];
  private text = '';
  /** Height of a character and the most width it may take. */
  size = 40;
  room = Infinity;
  /** Width of what is written, before scaling. */
  span = 0;
  constructor(set: DigitSet) { super(); this.set = set; }

  write(text: string): void {
    this.text = text.replaceAll('\u00a0', ' ');
    const { set } = this, wide = (ch: string) => (ch === ' ' ? 0.22 : (set.width[ch] ?? 0) - set.tight);
    const total = [...this.text].reduce((s, ch) => s + wide(ch), 0) + set.tight;
    const h = Math.min(this.size, this.room / total); this.span = total * h;
    let x = (-total * h) / 2, i = 0;
    for (const ch of this.text) {
      const t = set.tex[ch];
      if (t) {
        const s = this.pool[i] ?? (this.pool[i] = this.addChild(new Sprite()));
        s.anchor.set(0, 0.5);
        s.texture = t; s.visible = true;
        s.scale.set(h / t.height);
        s.position.set(x, 0);
        i++;
      }
      x += wide(ch) * h;
    }
    for (; i < this.pool.length; i++) this.pool[i]!.visible = false;
  }
}
