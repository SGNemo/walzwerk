import type { Rng } from '../rng.ts';
import { Slot } from '../slot.ts';
import { PAY } from '../types.ts';
import type { Build, Cell, Levels, SlotDef, SlotHost, Win } from '../types.ts';
import { at, common, times, upgrade, values } from './shared.ts';

/** Slot 3: ways from the left with falling symbols. In free spins every win makes the reels grow. */

const STAKES = [1000, 1500, 2000];
const PASSIVE = 10;
/** The growth never multiplies by more. */
const GROWTH_MAX = 10;
/** Factor by number of reels in a row. */
const TIER: Record<number, number> = { 3: 1, 4: 1.2, 5: 1.5 };
/** Ways explode with every row. On grown reels this many more blanks keep the cascades from never ending. */
const RUBBLE = 0.075;

export interface WildwuchsBuild extends Build {
  /** The multiplier rises by this much per cascade. */
  growth: number;
  /** Factor for wins over all five reels. */
  wide: number;
  /** Rows at the start of the free spins, and rows they can reach. */
  growFrom: number;
  growTo: number;
  /** Free spins for reaching the full height. */
  crown: number;
  /** Chance of additional blanks on grown reels. */
  rubble: number;
}

function build(l: Levels): WildwuchsBuild {
  const cheap = 1 + 0.2 * at(l, 'leaf'), dear = 1 + 0.5 * at(l, 'gold'), rows = 3 + at(l, 'row');
  return {
    ...common(l, STAKES, PASSIVE),
    cols: 3 + at(l, 'reel'), rows,
    growth: at(l, 'growth'), wide: 1 + 0.25 * at(l, 'wide'),
    growFrom: rows + at(l, 'high'), growTo: 6 + at(l, 'tower'), crown: 2 * at(l, 'crown'), rubble: RUBBLE - 0.01 * at(l, 'sweep'),
    joker: 0.007 * at(l, 'joker'), blank: 0.14 + 0.04 * at(l, 'row') - 0.025 * at(l, 'stone'),
    stars: at(l, 'free') ? 0.5 + 0.11 * at(l, 'stars') : 0,
    free: at(l, 'free') ? 5 + at(l, 'more') : 0,
    weight: values(4, 3.4, 2.8, 2, 1.3),
    value: times(times(values(0.5, 0.8, 1.4, 3, 8), ['a', 'b', 'c'], cheap), ['d', 'e'], dear),
  };
}

export class WildwuchsSlot extends Slot<WildwuchsBuild> {
  protected readonly cascades = true;
  /** A row is added as soon as the winning symbols are gone. */
  private growing = false;

  protected override jokerOn(c: number): number { return c === 0 ? 0 : this.B.joker; }
  protected override blankOn(): number { return this.hot && this.rows > this.B.growFrom ? this.B.blank + this.B.rubble * (this.rows - this.B.growFrom) : this.B.blank; }

  /** A symbol wins when it lies on reels 1, 2 and 3 in a row, on any row. Every combination is a way of its own. */
  override findWins(): Win[] {
    const { grid, B } = this, wins: Win[] = [];
    for (const t of PAY) {
      let n = 0, ways = 1;
      const cells: Cell[] = [];
      for (const [c, reel] of grid.entries()) {
        const hits = reel.flatMap((s, r) => (s === t || s === 'wi' ? [{ c, r }] : []));
        if (!hits.length) break;
        n++;
        ways *= hits.length;
        cells.push(...hits);
      }
      if (n >= 3) wins.push({ t, n, ways, cells, pay: B.value[t] * ways * TIER[n]! * (n === 5 ? B.wide : 1) * B.pay * UNIT });
    }
    return wins;
  }

  protected override afterWin(): void {
    if (!this.hot) this.mult = Math.min(GROWTH_MAX, this.mult + this.B.growth);
    else if (this.rows < this.B.growTo) this.growing = true;
  }
  protected override beforeDrop(): void {
    if (!this.growing) return;
    this.growing = false;
    this.grow(this.rows + 1);
  }
  private grow(rows: number): void {
    const full = rows >= this.B.growTo;
    if (full && this.B.crown && this.hot) this.left += this.B.crown;
    this.setRows(rows, full);
  }
  protected override beforeFree(): void { this.setRows(this.B.growFrom); }
  protected override saveFree(): number { return this.rows; }
  protected override loadFree(extra: unknown): void {
    if (Number.isInteger(extra)) this.rows = Math.min(this.B.growTo, Math.max(this.B.growFrom, extra as number));
    this.grid = this.freshGrid();
  }
}

const UNIT = 0.8;

export const WILDWUCHS: SlotDef<WildwuchsBuild> = {
  id: 'wildwuchs', name: 'Wildwuchs', tagline: 'Wege durch den Dschungel',
  rules: 'Ein Symbol zahlt, wenn es ab Walze 1 auf mindestens drei Walzen in Folge liegt, egal in welcher Reihe. Jeder mögliche Weg zahlt. Gewinne platzen, neue Symbole fallen nach.',
  freeName: 'Wachsende Walzen', freeText: 'Jeder Gewinn schiebt eine Reihe dazu. Je höher die Walzen, desto mehr Wege.',
  symbols: { a: 'Blatt', b: 'Tropfen', c: 'Beere', d: 'Blüte', e: 'Krone', wi: 'Joker', sc: 'Stern', st: 'Stein' },
  goal: 50000000, reward: 60,
  opens: { growth: [25000, 1500000], reel: [70000, 2400000], row: [130000], side: [230000], free: [350000], leaf: [480000], tempo: [630000], joker: [800000], stake: [1000000], pay: [1250000], more: [1700000], high: [1900000], gold: [2100000], tower: [2700000], sweep: [3000000], stars: [3300000], wide: [3600000], crown: [3900000] },
  upgrades: [
    { id: 'reel', title: 'Neue Walze', text: (n) => `Walze ${n + 3} kommt dazu. Mehr Wege, und lange Gewinne zahlen mehr.`, costs: [60000, 350000] },
    { id: 'row', title: 'Vierte Reihe', text: () => 'Ein Symbol mehr auf jeder Walze, viel mehr Wege.', costs: [60000] },
    { id: 'growth', title: 'Wuchskraft', text: (n) => `Jedes Nachfallen erhöht den Multiplikator um ${n}, höchstens auf ×${GROWTH_MAX}.`, costs: [35000, 200000, 1500000] },
    upgrade.stake([120000, 1800000], STAKES),
    { id: 'stone', title: 'Steine raus', text: () => 'Auf allen Walzen liegen weniger Steine.', costs: [30000, 900000], icon: 'st' },
    { id: 'leaf', title: 'Sattes Grün', text: () => 'Blatt, Tropfen und Beere zahlen 20\u00a0% vom Grundwert mehr.', costs: [120000, 700000], icon: 'a' },
    { id: 'gold', title: 'Goldene Krone', text: () => 'Blüte und Krone zahlen 50\u00a0% vom Grundwert mehr.', costs: [200000, 1200000], icon: 'e' },
    { id: 'joker', title: 'Joker', text: (n) => (n === 1 ? 'Joker kommen auf die Walzen, außer auf Walze 1.' : 'Noch mehr Joker auf den Walzen.'), costs: [150000, 1000000, 3000000], icon: 'wi' },
    { id: 'free', title: 'Freispiele', text: () => 'Drei Sterne geben fünf Freispiele, in denen die Walzen wachsen.', costs: [150000], needs: ['reel', 1], icon: 'sc' },
    { id: 'wide', title: 'Volle Breite', text: () => 'Gewinne über alle fünf Walzen zahlen 25\u00a0% vom Grundwert mehr.', costs: [500000, 2500000], needs: ['reel', 2] },
    { id: 'more', title: 'Mehr Freispiele', text: (n) => `${n + 5} statt ${n + 4} Freispiele.`, costs: [200000, 1500000, 4000000], needs: ['free', 1], icon: 'sc' },
    { id: 'stars', title: 'Mehr Sterne', text: () => 'Sterne kommen öfter, Freispiele damit auch.', costs: [350000, 1500000], needs: ['free', 1], icon: 'sc' },
    { id: 'high', title: 'Hoher Sockel', text: () => 'Freispiele beginnen eine Reihe höher.', costs: [200000], needs: ['free', 1] },
    { id: 'tower', title: 'Höhere Krone', text: (n) => `In Freispielen wachsen die Walzen bis auf ${n + 6} statt ${n + 5} Reihen.`, costs: [300000, 2500000], needs: ['free', 1] },
    { id: 'crown', title: 'Gipfelspiel', text: (n) => `Volle Höhe gibt ${n * 2} Freispiele dazu.`, costs: [600000, 3500000], needs: ['free', 1], icon: 'sc' },
    { id: 'sweep', title: 'Freie Bahn', text: () => 'In gewachsenen Walzen fallen weniger Steine.', costs: [300000, 1500000], needs: ['free', 1], icon: 'st' },
    upgrade.tempo([120000, 700000, 3500000]),
    upgrade.pay([180000, 1200000, 4000000]),
    upgrade.side([50000, 1200000], PASSIVE),
  ],
  build,
  create: (b: WildwuchsBuild, rng: Rng, host: SlotHost) => new WildwuchsSlot(b, rng, host),
};
