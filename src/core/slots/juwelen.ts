import type { Rng } from '../rng.ts';
import { Slot } from '../slot.ts';
import { PAY } from '../types.ts';
import type { Build, Cell, Levels, SlotDef, SlotHost, Win } from '../types.ts';
import { at, common, readCells, times, upgrade, values } from './shared.ts';

/** Slot 2: groups of touching stones burst. In free spins the cells they burst on collect multipliers. */

/** Stones a group needs. On the smallest field one less is enough. */
export const groupOn = (cols: number): number => (cols < 5 ? 4 : 5);
/** Pay factor by size of the group: from this size on, this much. */
export const SIZES: readonly (readonly [size: number, pay: number])[] = [[4, 0.45], [5, 1], [6, 1.3], [7, 1.6], [8, 1.9], [10, 2.5], [12, 3], [15, 4], [20, 6], [30, 9]];
export const sizePay = (n: number): number => SIZES.findLast(([size]) => n >= size)?.[1] ?? 0;
const STAKES = [100, 150, 200];
const PASSIVE = 1;
/** The chain reaction never multiplies by more. */
export const CHAIN_MAX = 10;

export interface JuwelenBuild extends Build {
  /** The multiplier rises by this much per cascade. */
  chain: number;
  /** Factor for groups of eight and more. */
  big: number;
  /** What a burst adds to a cell in free spins. */
  mark: number;
  /** Cells that start the free spins with a multiplier. */
  ahead: number;
}

function build(l: Levels): JuwelenBuild {
  const size = 4 + at(l, 'field'), cheap = 1 + 0.2 * at(l, 'cut'), dear = 1 + 0.5 * at(l, 'diamond');
  return {
    ...common(l, STAKES, PASSIVE),
    cols: size, rows: size,
    chain: at(l, 'chain'), big: 1 + 0.3 * at(l, 'big'), mark: 2 + at(l, 'mark'), ahead: 4 * at(l, 'ahead'),
    joker: 0.006 * at(l, 'joker'), blank: 0.08 - 0.02 * at(l, 'rubble'),
    stars: at(l, 'free') ? 0.55 + 0.11 * at(l, 'stars') : 0,
    free: at(l, 'free') ? 5 + at(l, 'more') : 0,
    weight: values(5, 4, 3, 2.4, 1.8),
    value: times(times(values(0.6, 0.9, 1.5, 3, 7), ['a', 'b', 'c'], cheap), ['d', 'e'], dear),
  };
}

export class JuwelenSlot extends Slot<JuwelenBuild> {
  protected readonly cascades = true;
  /** The same length of a round as the usual pace, so the balance stays the same: the stones get more time to fall. */
  protected override readonly pace = { turn: 0.75, gap: 0.3, freeGap: 0.05 };
  /** Multipliers in free spins, fields[reel][row]. 0: nothing burst here yet. */
  fields: number[][] = [];

  /** Touching stones of one kind, jokers join in. A joker can be part of several groups. */
  override findWins(): Win[] {
    const { grid, B } = this, wins: Win[] = [];
    for (const t of PAY) {
      const seen = grid.map((reel) => reel.map(() => false));
      grid.forEach((reel, c0) => reel.forEach((s0, r0) => {
        if (s0 !== t || seen[c0]![r0]) return;
        const cells: Cell[] = [], open: Cell[] = [{ c: c0, r: r0 }];
        seen[c0]![r0] = true;
        while (open.length) {
          const at = open.pop()!;
          cells.push(at);
          for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
            const c = at.c + dc, r = at.r + dr, s = grid[c]?.[r];
            if ((s !== t && s !== 'wi') || seen[c]![r]) continue;
            seen[c]![r] = true;
            open.push({ c, r });
          }
        }
        const n = cells.length;
        if (n < groupOn(B.cols)) return;
        const mult = Math.max(1, ...cells.map((x) => this.fields[x.c]?.[x.r] ?? 0));
        wins.push({ t, n, cells, mult, pay: B.value[t] * sizePay(n) * (n >= 8 ? B.big : 1) * mult * B.pay * UNIT });
      }));
    }
    return wins;
  }

  protected override afterWin(): void {
    if (this.hot) for (const { c, r } of this.cells) this.raise(c, r);
    else this.mult = Math.min(CHAIN_MAX, this.mult + this.B.chain);
  }
  /** The first burst on a cell makes it ×3. */
  private raise(c: number, r: number): void { this.fields[c]![r] = (this.fields[c]![r] || 1) + this.B.mark; }

  protected override beforeFree(): void {
    this.clearFields();
    const marked: Cell[] = [];
    while (marked.length < this.B.ahead) {
      const c = Math.floor(this.rng() * this.B.cols), r = Math.floor(this.rng() * this.rows);
      if (this.fields[c]![r]) continue;
      this.raise(c, r);
      marked.push({ c, r });
    }
    if (marked.length) this.host.mark?.(marked);
  }
  protected override endFree(): void { this.fields = []; }
  private clearFields(): void { this.fields = this.grid.map((reel) => reel.map(() => 0)); }
  protected override saveFree(): (Cell & { x: number })[] {
    return this.fields.flatMap((reel, c) => reel.map((x, r) => ({ c, r, x }))).filter((f) => f.x > 0);
  }
  protected override loadFree(extra: unknown): void {
    this.clearFields();
    for (const { c, r, x } of readCells<Cell & { x: number }>(extra, this.B.cols, this.rows)) if (Number.isInteger(x) && x > 0 && x < 1e4) this.fields[c]![r] = x;
  }
}

const UNIT = 2.33;

export const JUWELEN: SlotDef<JuwelenBuild> = {
  id: 'juwelen', name: 'Juwelen', tagline: 'Gruppen platzen lassen',
  rules: 'Fünf oder mehr gleiche Steine, die sich berühren, platzen und zahlen. Neue fallen nach. Der Joker passt zu jedem Stein.',
  freeName: 'Glühende Felder', freeText: 'Wo Steine platzen, bleibt ein Multiplikator liegen und wächst bis zum Schluss. Für eine Gruppe zählt das stärkste Feld, auf dem sie liegt.',
  symbols: { a: 'Saphir', b: 'Smaragd', c: 'Amethyst', d: 'Rubin', e: 'Diamant', wi: 'Joker', sc: 'Stern', st: 'Rohstein' },
  goal: 2500000, reward: 10,
  opens: { field: [2500, 13000], rubble: [6000, 120000], cut: [9000, 150000], free: [20000], side: [28000], joker: [37000], tempo: [47000], stake: [58000], pay: [70000], diamond: [83000], more: [95000], chain: [0, 105000], big: [135000], mark: [165000], stars: [180000], ahead: [195000] },
  upgrades: [
    { id: 'field', title: 'Größeres Feld', text: (n) => `${n + 4} mal ${n + 4} Steine. Mehr Platz für große Gruppen.`, costs: [5000, 10000, 60000] },
    { id: 'chain', title: 'Kettenreaktion', text: (n) => `Jedes Nachfallen erhöht den Multiplikator um ${n}, höchstens auf ×${CHAIN_MAX}.`, costs: [3500, 12000, 200000] },
    upgrade.stake([9000, 120000], STAKES),
    { id: 'rubble', title: 'Rohsteine raus', text: () => 'Es fallen weniger Rohsteine.', costs: [6000, 20000], icon: 'st' },
    { id: 'cut', title: 'Feinschliff', text: () => 'Saphir, Smaragd und Amethyst zahlen 20\u00a0% vom Grundwert mehr.', costs: [7000, 25000], icon: 'a' },
    { id: 'diamond', title: 'Reiner Diamant', text: () => 'Rubin und Diamant zahlen 50\u00a0% vom Grundwert mehr.', costs: [10000, 50000], icon: 'e' },
    { id: 'joker', title: 'Joker', text: (n) => (n === 1 ? 'Joker fallen und passen zu jedem Stein.' : 'Noch mehr Joker fallen.'), costs: [10000, 40000, 150000], icon: 'wi' },
    { id: 'big', title: 'Große Gruppen', text: () => 'Gruppen ab acht Steinen zahlen 30\u00a0% vom Grundwert mehr.', costs: [15000, 150000] },
    { id: 'free', title: 'Freispiele', text: () => 'Drei Sterne geben fünf Freispiele, in denen Felder Multiplikatoren sammeln.', costs: [10000], needs: ['field', 1], icon: 'sc' },
    { id: 'more', title: 'Mehr Freispiele', text: (n) => `${n + 5} statt ${n + 4} Freispiele.`, costs: [10000, 200000], needs: ['free', 1], icon: 'sc' },
    { id: 'stars', title: 'Mehr Sterne', text: () => 'Sterne kommen öfter, Freispiele damit auch.', costs: [20000, 100000], needs: ['free', 1], icon: 'sc' },
    { id: 'mark', title: 'Heißere Felder', text: (n) => `Jedes Platzen legt ${n + 2} statt ${n + 1} auf den Multiplikator des Feldes.`, costs: [18000], needs: ['free', 1] },
    { id: 'ahead', title: 'Vorgewärmt', text: (n) => `${n * 4} Felder haben schon zu Beginn der Freispiele einen Multiplikator.`, costs: [30000, 150000], needs: ['free', 1] },
    upgrade.tempo([10000, 35000, 180000]),
    upgrade.pay([10000, 50000, 250000]),
    upgrade.side([7000, 50000], PASSIVE),
  ],
  build,
  create: (b: JuwelenBuild, rng: Rng, host: SlotHost) => new JuwelenSlot(b, rng, host),
};
