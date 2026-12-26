import { describe, expect, it } from 'vitest';
import { C, LINES, SLOTS, sizePay } from '../src/core/index.ts';
import type { GlutSlot, JuwelenSlot, WildwuchsSlot } from '../src/core/index.ts';
import { grid, slot, until } from './help.ts';

const wins = (s: { grid: unknown; findWins(): { t: string; n: number }[] }, g: unknown) => { s.grid = g; return s.findWins(); };

describe('Glut: Gewinnlinien', () => {
  it('hat lauter verschiedene Linien, schon auf drei Walzen', () => {
    expect(new Set(LINES.map((l) => l.slice(0, 3).join())).size).toBe(LINES.length);
  });
  it('zahlt drei gleiche auf einer Linie und sagt, auf welcher', () => {
    const s = slot<GlutSlot>(0);
    expect(wins(s, grid('. . .', 'a a a', '. . .'))).toMatchObject([{ t: 'a', n: 3, line: 0, cells: [{ c: 0, r: 1 }, { c: 1, r: 1 }, { c: 2, r: 1 }] }]);
    expect(wins(s, grid('b . .', '. b .', '. . b'))).toMatchObject([{ t: 'b', line: 3 }]);
  });
  it('zahlt nicht, was auf keiner Linie liegt, wo Wege längst zahlen würden', () => {
    expect(wins(slot<GlutSlot>(0), grid('a . a', '. . .', '. a .'))).toEqual([]);
  });
  it('Joker ersetzt, und der Feuerjoker zahlt mehr', () => {
    const g = grid('. . .', 'c wi c', '. . .');
    const plain = wins(slot<GlutSlot>(0), g) as unknown as { pay: number }[], fire = wins(slot<GlutSlot>(0, { fire: 2 }), g) as unknown as { pay: number }[];
    expect(plain).toMatchObject([{ t: 'c', n: 3 }]);
    expect(fire[0]!.pay / plain[0]!.pay).toBeCloseTo(1.4);
  });
  it('Beide Seiten zahlt von rechts, aber eine volle Linie nur einmal', () => {
    const s = slot<GlutSlot>(0, { reel: 2, both: 1 });
    expect(wins(s, grid('. . . . .', '. . d d d', '. . . . .'))).toMatchObject([{ t: 'd', n: 3 }]);
    expect(wins(s, grid('. . . . .', 'd d d d d', '. . . . .'))).toHaveLength(1);
  });
  it('Freispiele: Joker bleiben kleben und sind danach weg', () => {
    const s = slot<GlutSlot>(0, { reel: 2, free: 1 }, {}, {}, [
      grid('sc sc sc . .', '. . . . .', '. . . . .'),
      grid('. . . . .', '. wi . . .', '. . . . .'),
    ]);
    until(s, () => s.phase === 'offer');
    s.start();
    expect(s.sticky).toHaveLength(1);
    until(s, () => s.hot && s.phase === 'match');
    const first = s.sticky.length;
    expect(s.sticky).toContainEqual({ c: 1, r: 1 });
    until(s, () => s.played === 2 && s.phase === 'match');
    expect(s.sticky).toHaveLength(first);
    expect(s.sticky.every(({ c, r }) => s.grid[c]![r] === 'wi')).toBe(true);
    until(s, () => s.phase === 'summary');
    s.start();
    expect(s.sticky).toEqual([]);
  });
});

describe('Juwelen: Gruppen', () => {
  it('zahlt fünf, die sich berühren, um die Ecke, aber nicht über Eck', () => {
    const s = slot<JuwelenSlot>(1, { field: 1 });
    expect(wins(s, grid('a a . . .', '. a . . .', '. a a . .', '. . . . .', '. . . . .'))).toMatchObject([{ t: 'a', n: 5 }]);
    expect(wins(s, grid('a a . . .', '. . a . .', '. . a a .', '. . . . .', '. . . . .'))).toEqual([]);
  });
  it('auf dem kleinsten Feld reichen vier', () => {
    expect(wins(slot<JuwelenSlot>(1), grid('a a . .', 'a a . .', '. . . .', '. . . .'))).toMatchObject([{ n: 4 }]);
  });
  it('ein Joker hilft zwei Gruppen zugleich', () => {
    expect(wins(slot<JuwelenSlot>(1), grid('a a a .', '. . wi .', 'b b b .', '. . . .')).map((w) => w.t)).toEqual(['a', 'b']);
  });
  it('größere Gruppen zahlen nie weniger', () => {
    const list = Array.from({ length: 46 }, (_, i) => sizePay(i + 4));
    expect(list).toEqual([...list].sort((a, b) => a - b));
  });
  it('Freispiele: geplatzte Felder sammeln, das stärkste zählt, danach sind sie leer', () => {
    const g = () => grid('a a . . .', 'a a . . .', 'a . . . .', '. . . . .', '. . . . .');
    const mults: number[] = [];
    const s = slot<JuwelenSlot>(1, { field: 1, free: 1 }, { win: (w) => { mults.push(w[0]!.mult!); } }, {}, [
      grid('sc sc sc . .', '. . . . .', '. . . . .', '. . . . .', '. . . . .'), g(), g(), g()]);
    until(s, () => s.phase === 'offer');
    s.start();
    until(s, () => s.phase === 'summary');
    expect(mults).toEqual([1, 3, 5]);
    expect(s.fields[0]![0]).toBe(7);
    s.start();
    expect(s.fields).toEqual([]);
  });
});

describe('Wildwuchs: Wege', () => {
  it('zählt jeden Weg ab Walze 1, egal in welcher Reihe', () => {
    const s = slot<WildwuchsSlot>(2);
    expect(wins(s, grid('a . a', '. a a', '. a .'))).toMatchObject([{ t: 'a', n: 3, ways: 4 }]);
    expect(wins(s, grid('. a a', '. a a', '. a .'))).toEqual([]);
  });
  it('Freispiele: jeder Gewinn schiebt eine Reihe dazu, bis zur vollen Höhe, danach zurück', () => {
    const rows: [number, boolean][] = [];
    const s = slot<WildwuchsSlot>(2, { reel: 1, free: 1 }, { rows: (n, full) => rows.push([n, full]) }, {}, [
      grid('sc sc sc .', '. . . .', '. . . .'),
      grid('a a a .', '. . . .', '. . . .'), grid('a a a .', '. . . .', '. . . .', '. . . .'), grid('a a a .', '. . . .', '. . . .', '. . . .', '. . . .')]);
    until(s, () => s.phase === 'offer');
    s.start();
    until(s, () => s.phase === 'summary');
    expect(rows).toEqual([[4, false], [5, false], [6, true]]);
    s.start();
    expect(s.rows).toBe(3);
  });
});

describe('Kaskaden', () => {
  it('lassen nachfallen, was über dem Gewinn lag', () => {
    const s = slot<WildwuchsSlot>(2, {}, {}, {}, []);
    s.grid = grid('b c d', 'a a a', '. . e');
    expect(s.collapse([{ c: 0, r: 1 }, { c: 1, r: 1 }, { c: 2, r: 1 }])).toHaveLength(6);
    expect(s.grid).toEqual(grid('. . .', 'b c d', '. . e'));
  });
  it('enden immer', () => {
    for (const [i, def] of SLOTS.entries()) {
      const full = Object.fromEntries(def.upgrades.map((u) => [u.id, u.costs.length]));
      let most = 0;
      const s = slot(i, full, { win: () => { most = Math.max(most, s.step); } }, { joker: 0.3, blank: 0 });
      for (let n = 0; n < 30000; n++) { if (s.phase === 'offer') s.start(); s.tick(0.5); }
      expect(most).toBeLessThan(C.MAX_STEP);
    }
  });
});

describe('Freispiele lösen aus', () => {
  const three = grid('sc sc sc .', '. . . .', '. . . .');
  it('mit drei Sternen, jeder weitere gibt eins mehr, ohne den Ausbau nie', () => {
    const s = slot(2, { reel: 1, free: 1 }, {}, {}, [grid('sc sc sc sc', '. . . .', '. . . .')]);
    until(s, () => s.phase === 'offer');
    expect(s.left).toBe(6);
    const without = slot(2, { reel: 1 }, {}, {}, [three]);
    until(without, () => without.phase === 'match');
    without.tick(1);
    expect(without.left).toBe(0);
  });
  it('auch wenn der dritte Stern erst nachfällt', () => {
    let before = -1;
    const s = slot(2, { reel: 1, free: 1 }, { win: () => { before = s.left; } }, {}, [grid('sc sc . .', 'a a a .', '. . . .')]);
    const open = s as unknown as { draw(c: number): string };
    open.draw = (c) => (c === 2 ? 'sc' : 'st');
    until(s, () => s.phase === 'offer');
    expect([before, s.left]).toEqual([0, 5]);
  });
  it('auch mitten in Freispielen, mit zwei dazu', () => {
    const s = slot(2, { reel: 1, free: 1 }, {}, {}, [three, three]);
    until(s, () => s.phase === 'offer');
    s.start();
    until(s, () => s.phase === 'summary');
    expect(s.played).toBe(7);
  });
  it('warten ohne Auto auf den Tipp und starten mit Auto von selbst', () => {
    const s = slot(2, { reel: 1, free: 1 }, {}, {}, [three]);
    until(s, () => s.phase === 'offer');
    s.auto = false;
    for (let i = 0; i < 1000; i++) s.tick(0.05);
    expect([s.phase, s.countdown]).toEqual(['offer', null]);
    s.auto = true;
    until(s, () => s.running);
  });
});

describe('Upgrades', () => {
  it('jede Stufe ändert den Slot, und alles ist erreichbar', () => {
    for (const def of SLOTS) {
      expect(new Set(def.upgrades.map((u) => u.id)).size).toBe(def.upgrades.length);
      const levels: Record<string, number> = {};
      for (let round = 0; round < 60; round++) {
        const u = def.upgrades.find((x) => (levels[x.id] ?? 0) < x.costs.length && (!x.needs || (levels[x.needs[0]] ?? 0) >= x.needs[1]));
        if (!u) break;
        const before = def.build(levels);
        levels[u.id] = (levels[u.id] ?? 0) + 1;
        expect(def.build(levels), `${def.id} ${u.id}`).not.toEqual(before);
        expect(u.text(levels[u.id]!)).not.toMatch(/undefined|NaN/);
      }
      expect(levels).toEqual(Object.fromEntries(def.upgrades.map((u) => [u.id, u.costs.length])));
      for (const u of def.upgrades) expect(u.costs).toEqual([...u.costs].sort((a, b) => a - b));
    }
  });
});
