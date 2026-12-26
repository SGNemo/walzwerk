import type { Rng } from '../rng.ts';
import { Slot } from '../slot.ts';
import { isPay } from '../types.ts';
import type { Build, Cell, Levels, SlotDef, SlotHost, Win } from '../types.ts';
import { at, common, readCells, times, upgrade, values } from './shared.ts';

/** Slot 1: classic lines from the left, no falling symbols. In free spins jokers stick. */

/** Row per reel. All differ on the first three reels, so three reels already know every line. */
export const LINES: readonly (readonly number[])[] = [
  [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
  [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [0, 0, 1, 2, 2], [2, 2, 1, 0, 0],
  [1, 0, 1, 2, 1], [1, 2, 1, 0, 1], [0, 1, 1, 1, 0], [2, 1, 1, 1, 2], [0, 1, 0, 1, 0],
  [2, 1, 2, 1, 2], [1, 1, 0, 1, 1], [1, 1, 2, 1, 1], [0, 2, 0, 2, 0], [2, 0, 2, 0, 2], [0, 2, 2, 2, 0],
];
const LINE_COUNT = [5, 7, 9, 12];
const STAKES = [10, 15, 20];
const PASSIVE = 0.1;
/** Additional chance of a joker in free spins. */
const FREE_JOKER = 0.006;
/** Factor by number of reels in a row. */
const TIER: Record<number, number> = { 3: 1, 4: 1.5, 5: 2 };

export interface GlutBuild extends Build {
  lines: number;
  /** Lines pay from the right as well. */
  both: boolean;
  /** Factor for a line with at least one joker. */
  fire: number;
  /** Jokers that stick before the first free spin. */
  ahead: number;
}

function build(l: Levels): GlutBuild {
  const cheap = 1 + 0.2 * at(l, 'coal'), dear = 1 + 0.6 * at(l, 'seven');
  return {
    ...common(l, STAKES, PASSIVE),
    cols: 3 + at(l, 'reel'), rows: 3,
    lines: LINE_COUNT[at(l, 'lines')]!, both: at(l, 'both') > 0, fire: 1 + 0.2 * at(l, 'fire'), ahead: 1 + at(l, 'ahead'),
    joker: 0.009 * at(l, 'joker'), blank: 0.08 - 0.025 * at(l, 'ash'),
    stars: at(l, 'free') ? 0.55 + 0.11 * at(l, 'stars') : 0,
    free: at(l, 'free') ? 5 + at(l, 'more') : 0,
    weight: values(7, 3.2, 2, 1.2, 0.65),
    value: times(times(values(0.4, 1, 2, 5, 15), ['a', 'b', 'c'], cheap), ['d', 'e'], dear),
  };
}

export class GlutSlot extends Slot<GlutBuild> {
  protected readonly cascades = false;
  /** Longer on the reels, shorter in between: a spin takes as long as in the other slots. */
  protected override readonly pace = { turn: 0.75, gap: 0.3, freeGap: 0.05 };
  sticky: Cell[] = [];

  /** Only on the reels in the middle, so that a line always starts with a real symbol from both sides. */
  private inside(c: number): boolean { return c > 0 && c < this.B.cols - 1; }
  protected override jokerOn(c: number): number { return this.inside(c) ? this.B.joker + (this.hot ? FREE_JOKER : 0) : 0; }
  override fixed(c: number, r: number): boolean { return this.sticky.some((s) => s.c === c && s.r === r); }

  override findWins(): Win[] {
    const { B, grid } = this, wins: Win[] = [];
    for (let line = 0; line < B.lines; line++) {
      const cells = grid.map((_, c): Cell => ({ c, r: LINES[line]![c]! }));
      const left = this.readLine(cells, line);
      if (left) wins.push(left);
      if (!B.both || left?.n === B.cols) continue;
      const right = this.readLine([...cells].reverse(), line);
      if (right) wins.push(right);
    }
    return wins;
  }
  private readLine(cells: Cell[], line: number): Win | null {
    const { B, grid } = this, on = cells.map(({ c, r }) => grid[c]![r]!);
    const t = on.find((s) => s !== 'wi');
    if (!isPay(t)) return null;
    let n = 0;
    while (n < on.length && (on[n] === t || on[n] === 'wi')) n++;
    if (n < 3) return null;
    const mult = on.slice(0, n).includes('wi') ? B.fire : 1;
    return { t, n, line, mult, cells: cells.slice(0, n), pay: B.value[t] * TIER[n]! * mult * B.pay * UNIT };
  }

  /** One more joker on the reels in the middle. */
  private stick(): void {
    const free: Cell[] = [];
    for (let c = 1; this.inside(c); c++) for (let r = 0; r < this.rows; r++) if (!this.fixed(c, r)) free.push({ c, r });
    if (!free.length) return;
    const cell = free[Math.floor(this.rng() * free.length)]!;
    this.sticky.push(cell);
    this.host.mark?.([cell]);
  }
  protected override beforeFree(): void { for (let i = 0; i < this.B.ahead; i++) this.stick(); }
  protected override afterFreeSpin(): void {
    for (const { c, r } of this.sticky) this.grid[c]![r] = 'wi';
    this.grid.forEach((reel, c) => reel.forEach((s, r) => { if (s === 'wi' && !this.fixed(c, r)) this.sticky.push({ c, r }); }));
  }
  protected override endFree(): void { this.sticky = []; }
  protected override saveFree(): Cell[] { return this.sticky.map((x) => ({ ...x })); }
  protected override loadFree(extra: unknown): void {
    this.sticky = readCells(extra, this.B.cols, this.rows);
    for (const { c, r } of this.sticky) this.grid[c]![r] = 'wi';
  }
}

/** Brings the empty slot to a little more than the stake on average. Measured, see docs/KONZEPT.md. */
const UNIT = 4.1;

export const GLUT: SlotDef<GlutBuild> = {
  id: 'glut', name: 'Glut', tagline: 'Klassiker mit Gewinnlinien',
  rules: 'Drei gleiche Symbole von links auf einer Gewinnlinie zahlen. Der Joker ersetzt jedes Symbol.',
  freeName: 'Klebende Joker', freeText: 'Ein Joker klebt von Anfang an. Jeder weitere, der landet, bleibt bis zum Schluss kleben.',
  symbols: { a: 'Kohle', b: 'Funke', c: 'Glocke', d: 'Flamme', e: 'Sieben', wi: 'Joker', sc: 'Stern', st: 'Asche' },
  goal: 120000, reward: 1,
  opens: { ash: [300, 4500], reel: [600, 8000], coal: [900, 7300], joker: [1300], side: [1700], free: [2100], lines: [0, 2500], tempo: [3000, 6900], pay: [3500], seven: [4000], stake: [5000], more: [5500], fire: [6000], stars: [6500] },
  upgrades: [
    { id: 'lines', title: 'Mehr Linien', text: (n) => `${LINE_COUNT[n]} statt ${LINE_COUNT[n - 1]} Gewinnlinien.`, costs: [50, 200, 3000] },
    { id: 'reel', title: 'Neue Walze', text: (n) => `Walze ${n + 3} kommt dazu. ${n === 1 ? 'Vier in Folge zahlen eineinhalbmal' : 'Fünf in Folge zahlen doppelt'} so viel.`, costs: [120, 1000] },
    upgrade.stake([300, 5000], STAKES),
    { id: 'ash', title: 'Asche raus', text: () => 'Auf allen Walzen liegt weniger Asche.', costs: [80, 500], icon: 'st' },
    { id: 'coal', title: 'Kohle veredeln', text: () => 'Kohle, Funke und Glocke zahlen 20\u00a0% vom Grundwert mehr.', costs: [150, 800], icon: 'a' },
    { id: 'seven', title: 'Heiße Siebenen', text: () => 'Flamme und Sieben zahlen 60\u00a0% vom Grundwert mehr.', costs: [250, 3000], icon: 'e' },
    { id: 'joker', title: 'Joker', text: (n) => (n === 1 ? 'Joker kommen auf die Walzen, außer auf Walze 1.' : 'Noch mehr Joker auf den Walzen.'), costs: [200, 1200, 4000], icon: 'wi' },
    { id: 'free', title: 'Freispiele', text: () => 'Drei Sterne geben fünf Freispiele. Joker bleiben darin kleben.', costs: [200], needs: ['reel', 1], icon: 'sc' },
    { id: 'fire', title: 'Feuerjoker', text: () => 'Linien mit Joker zahlen 20\u00a0% vom Grundwert mehr.', costs: [500, 7000], needs: ['joker', 1], icon: 'wi' },
    { id: 'more', title: 'Mehr Freispiele', text: (n) => `${n + 5} statt ${n + 4} Freispiele.`, costs: [300, 10000], needs: ['free', 1], icon: 'sc' },
    { id: 'stars', title: 'Mehr Sterne', text: () => 'Sterne kommen öfter, Freispiele damit auch.', costs: [600, 7000], needs: ['free', 1], icon: 'sc' },
    { id: 'ahead', title: 'Vorgeglüht', text: () => 'Ein Joker mehr klebt schon vor dem ersten Freispiel.', costs: [1200], needs: ['free', 1], icon: 'wi' },
    { id: 'both', title: 'Beide Seiten', text: () => 'Linien zahlen auch von rechts.', costs: [1800], needs: ['reel', 2] },
    upgrade.tempo([200, 700, 8000]),
    upgrade.pay([200, 1500, 10000]),
    upgrade.side([100, 1500], PASSIVE),
  ],
  build,
  create: (b: GlutBuild, rng: Rng, host: SlotHost) => new GlutSlot(b, rng, host),
};
