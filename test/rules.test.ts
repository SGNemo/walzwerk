import { describe, expect, it } from 'vitest';
import { applyChoice, collapse, findWins, newMachine, rng32, Slot } from '../src/core/index.ts';
import type { FreeMode, Grid, SlotEvents, SymbolId, UpgradeId } from '../src/core/index.ts';

/** Rows as seen on screen, e.g. 'a b c'. Dots are stones. */
function grid(...rows: string[]): Grid {
  const cells = rows.map((row) => row.split(/\s+/).map((s) => (s === '.' ? 'st' : s) as SymbolId));
  return cells[0]!.map((_, c) => cells.map((row) => row[c]!));
}
const wins = (g: Grid) => findWins(g, { cols: g.length });

function slotWith(features: UpgradeId[], opts: { mi?: number; fx?: SlotEvents; mode?: FreeMode; strips?: SymbolId[][] } = {}) {
  const M = newMachine(opts.mi ?? 0);
  for (const f of features) applyChoice(M, f);
  if (opts.strips) M.strips = opts.strips;
  return new Slot(M, rng32(1), opts.fx, opts.mode);
}
/** Puts a slot right before the check for wins. */
function show(slot: Slot, g: Grid) { slot.grid = g; slot.phase = 'match'; slot.T = 0; slot.step = 0; slot.spinWin = 0; }
const next = (slot: Slot) => slot.tick(10);
const reels = (...s: SymbolId[]): SymbolId[][] => s.map((x) => [x]);

describe('Wege', () => {
  it('zählt Wert mal Wege, egal in welcher Reihe', () => {
    const [w, ...rest] = wins(grid('b . b', 'b b .', '. . b'));
    expect(rest).toEqual([]);
    expect(w).toMatchObject({ t: 'b', n: 3, ways: 4, amount: 8 });
    expect(w!.cells).toHaveLength(5);
  });
  it('zahlt mehrere Symbole gleichzeitig', () => {
    expect(wins(grid('a a a', 'e e e', '. . .')).map((w) => [w.t, w.amount])).toEqual([['a', 1], ['e', 30]]);
  });
  it('gibt nichts ohne Walze 1', () => {
    expect(wins(grid('. a a a a', '. a a a a', '. a a a a'))).toEqual([]);
  });
  it('gibt nichts bei einer Lücke oder nur zwei Walzen', () => {
    expect(wins(grid('a a . a a', '. . . . .', '. . . . .'))).toEqual([]);
  });
  it('gibt nichts für Steine und Sterne', () => {
    expect(wins(grid('. . .', 'sc sc sc', '. . .'))).toEqual([]);
  });
  it('zählt vier Walzen dreifach und fünf zehnfach', () => {
    expect(wins(grid('c c c c', '. . . .', '. . . .'))[0]).toMatchObject({ n: 4, amount: 4 * 3 });
    expect(wins(grid('c c c c c', '. . . . .', '. . . . .'))[0]).toMatchObject({ n: 5, amount: 4 * 10 });
  });
});

describe('Joker', () => {
  it('zählt als jedes Symbol und als eigener Weg', () => {
    expect(wins(grid('a wi a', 'b a b', '. . .')).map((w) => [w.t, w.ways])).toEqual([['a', 2], ['b', 1]]);
  });
  it('gewinnt nicht allein', () => {
    expect(wins(grid('wi wi wi', '. . .', '. . .'))).toEqual([]);
  });
});

describe('Kaskaden', () => {
  it('lässt Symbole nachfallen und füllt von oben auf', () => {
    const M = newMachine(0);
    M.strips = reels('e', 'e', 'e', 'e', 'e');
    const g = grid('b c d', 'a a a', 'c d b');
    const moves = collapse(g, [0, 1, 2].map((c) => ({ c, r: 1 })), M, rng32(1), false);
    expect(g).toEqual(grid('e e e', 'b c d', 'c d b'));
    expect(moves.filter((m) => m.c === 0)).toEqual([{ c: 0, r: 0, from: -1 }, { c: 0, r: 1, from: 0 }]);
  });
  it('bewegt feste Felder nicht', () => {
    const M = newMachine(0);
    M.strips = reels('e', 'e', 'e', 'e', 'e');
    const g = grid('b . .', 'wi . .', 'a . .');
    collapse(g, [{ c: 0, r: 1 }, { c: 0, r: 2 }], M, rng32(1), false, (c, r) => c === 0 && r === 1);
    expect(g[0]).toEqual(['e', 'wi', 'b']);
  });
  it('zahlt ohne den Ausbau nur einmal, mit Ausbau weiter', () => {
    const run = (features: UpgradeId[]) => {
      let paid = 0;
      const slot = slotWith(features, { strips: reels('b', 'b', 'b', 'b', 'b'), fx: { win: () => paid++ } });
      show(slot, grid('a a a', '. . .', '. . .'));
      do next(slot); while (slot.phase !== 'idle');
      return paid;
    };
    expect(run([])).toBe(1);
    expect(run(['casc'])).toBe(12); // only b falls, so the cap of 12 ends it
  });
});

describe('Multiplikator', () => {
  const mults = (features: UpgradeId[]) => {
    const seen: number[] = [], paid: number[] = [];
    const slot = slotWith(features, { strips: reels('b', 'b', 'b', 'b', 'b'), fx: { win: (_w, amount, mult) => { paid.push(amount); seen.push(mult); } } });
    show(slot, grid('a a a', '. . .', '. . .'));
    do next(slot); while (slot.phase !== 'idle');
    return { seen: seen.slice(0, 3), paid: paid.slice(0, 2), slot };
  };
  it('steigt pro Kaskade um eins und vervielfacht den Gewinn', () => {
    expect(mults(['casc', 'mult'])).toMatchObject({ seen: [1, 2, 3], paid: [1, 2 * 2] });
  });
  it('bleibt ohne den Ausbau bei eins', () => {
    expect(mults(['casc']).seen).toEqual([1, 1, 1]);
  });
  it('fällt beim nächsten Dreh zurück', () => {
    const { slot } = mults(['casc', 'mult']);
    expect(slot.mult).toBeGreaterThan(1);
    next(slot);
    expect(slot.phase).toBe('stop');
    expect(slot.mult).toBe(1);
  });
});

describe('Freispiele', () => {
  const stop = (slot: Slot, g: Grid) => { slot.grid = g; slot.phase = 'stop'; slot.T = 0; next(slot); };
  const three = grid('sc . b', '. sc .', '. . sc'), two = grid('sc . b', '. sc .', '. . .');

  it('starten mit drei Sternen, nicht mit zwei', () => {
    const slot = slotWith(['rage']);
    stop(slot, two);
    expect(slot.rage).toBe(0);
    stop(slot, three);
    expect([slot.rage, slot.rages]).toEqual([3, 1]);
  });
  it('gibt es nicht ohne den Ausbau und nicht aus Freispielen heraus', () => {
    const plain = slotWith([]);
    stop(plain, three);
    expect(plain.rage).toBe(0);
    const hot = slotWith(['rage']);
    hot.hot = true;
    stop(hot, three);
    expect(hot.rage).toBe(0);
  });

  /** Plays three free spins without any win, starting at multiplier 5. */
  function freeSpins(mi: number, mode?: FreeMode) {
    const seen: { mult: number; sticky: number; onReels: boolean; firstReel: number }[] = [];
    const slot: Slot = slotWith(['col4', 'casc', 'mult', 'col5', 'rage'], {
      mi, mode, strips: reels('st', 'st', 'st', 'st', 'st'),
      fx: { spin: (hot) => { if (hot) seen.push({
        mult: slot.mult, sticky: slot.sticky.length,
        onReels: slot.sticky.every((s) => slot.grid[s.c]![s.r] === 'wi'),
        firstReel: Math.min(...slot.sticky.map((s) => s.c)),
      }); } },
    });
    slot.mult = 5;
    slot.rage = 3;
    do next(slot); while (slot.rage > 0 || slot.phase !== 'idle');
    return { seen, slot };
  }
  it('Raserei: der Multiplikator bleibt, danach ist er wieder eins', () => {
    const { seen, slot } = freeSpins(0);
    expect(seen.map((s) => s.mult)).toEqual([5, 5, 5]);
    expect(slot.mult).toBe(1);
  });
  it('Klebe-Joker: pro Freispiel einer mehr auf Walze 3 bis 5, danach sind sie weg', () => {
    const { seen, slot } = freeSpins(1);
    expect(seen.map((s) => s.sticky)).toEqual([1, 2, 3]);
    expect(seen.every((s) => s.onReels && s.firstReel >= 2)).toBe(true);
    expect(seen.map((s) => s.mult)).toEqual([1, 1, 1]);
    expect(slot.sticky).toEqual([]);
  });
  it('ein neuer Modus passt ohne Umbau hinein', () => {
    const { seen } = freeSpins(0, { beforeSpin: (slot) => { slot.mult *= 2; return null; } });
    expect(seen.map((s) => s.mult)).toEqual([10, 20, 40]);
  });
});

describe('Wachsende Walzen', () => {
  const all: UpgradeId[] = ['col4', 'casc', 'row4', 'mult', 'col5', 'rage'];
  /** Lets a round run and notes the rows. */
  function round(extra: UpgradeId[] = [], strips?: SymbolId[][]) {
    const heights: number[] = [], before: number[] = [];
    let wins = 0, spins = 0;
    const slot = slotWith([...all, ...extra], { mi: 2, ...(strips && { strips }), fx: {
      rows: (n) => heights.push(n),
      win(list, _a, _m, _s, hot) { if (hot) { wins++; before.push(slot.rows); expect(list[0]!.cells.every((x) => x.r < slot.rows)).toBe(true); } },
      drop(moves) { for (const m of moves) expect(m.r).toBeLessThan(slot.rows); for (const reel of slot.grid) expect(reel).toHaveLength(slot.rows); },
      spin(hot) { if (hot) spins++; },
    } });
    slot.rage = 3;
    slot.auto = false;
    for (let i = 0; i < 500; i++) next(slot);
    return { slot, heights, before, wins: () => wins, spins: () => spins };
  }
  it('jeder Gewinn schiebt eine Reihe dazu, bis zur vollen Höhe', () => {
    const { heights, before } = round([], reels('a', 'a', 'a', 'a', 'a'));
    expect(heights).toEqual([5, 6, 7]);
    expect(before.slice(0, 5)).toEqual([4, 5, 6, 7, 7]);
  });
  it('ohne Gewinn wächst nichts', () => {
    expect(round([], reels('st', 'st', 'st', 'st', 'st')).heights).toEqual([]);
  });
  it('geht vor dem nächsten normalen Dreh auf die normale Größe zurück', () => {
    const { slot } = round([], reels('a', 'a', 'a', 'a', 'a'));
    expect(slot.rows).toBe(7);
    slot.want = true;
    next(slot);
    expect([slot.rows, slot.grid[0]!.length, slot.hot]).toEqual([4, 4, false]);
  });
  it('Achte Reihe, Hoher Sockel und Gipfelspiel wirken', () => {
    const win = reels('a', 'a', 'a', 'a', 'a');
    expect(round(['tower'], win).heights).toEqual([5, 6, 7, 8]);
    expect(round(['high'], win).heights).toEqual([5, 6, 7]);
    expect(round(['high'], reels('st', 'st', 'st', 'st', 'st')).heights).toEqual([5]);
    expect(round([], win).spins()).toBe(3);
    expect(round(['crown'], win).spins()).toBe(4);
  });
  it('neue Reihen kommen oben dazu, der Rest bleibt liegen', () => {
    const slot = slotWith(all, { mi: 2 });
    slot.hot = true;
    show(slot, grid('. . . . .', 'a a a b c', 'b c d e st', 'c d e st b'));
    next(slot); // pays
    next(slot); // grows and drops
    expect(slot.rows).toBe(5);
    expect(slot.grid.map((reel) => reel.slice(-2))).toEqual([['b', 'c'], ['c', 'd'], ['d', 'e'], ['e', 'st'], ['st', 'b']]);
  });
});
