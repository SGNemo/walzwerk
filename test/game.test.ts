import { describe, expect, it } from 'vitest';
import { C, Game, MACHINES, parseSave, rng32, treeOf } from '../src/core/index.ts';
import type { GameEvents, UpgradeId } from '../src/core/index.ts';

const game = (seed = 1, fx?: GameEvents) => new Game(rng32(seed), fx);
const run = (g: Game, seconds: number) => { for (let t = 0; t < seconds; t += 0.05) g.tick(0.05); };
/** Plays on until the goal is reached, buying the left side of every fork. */
function finish(g: Game) {
  for (let i = 0; i < 200_000 && !g.won; i++) {
    g.tick(0.05);
    const n = g.tree.map((s) => s.nodes[0]!).find((x) => x.state === 'open');
    if (n) g.buy(n.id);
  }
  expect(g.won).toBe(true);
}

describe('Baum', () => {
  it('ist bei jedem Automaten sinnvoll aufgebaut', () => {
    for (const [mi, m] of MACHINES.entries()) {
      const ids = treeOf(mi, []).flatMap((s) => s.nodes.map((n) => n.id));
      expect(new Set(ids).size).toBe(ids.length);
      const costs = m.tree.map((s) => s.cost);
      expect(costs).toEqual([...costs].sort((a, b) => a - b));
      expect(m.goal).toBeGreaterThan(costs.reduce((a, b) => a + b, 0));
    }
    expect(MACHINES[1]!.tree.length).toBeGreaterThan(MACHINES[0]!.tree.length);
  });
  it('sperrt die andere Seite einer Gabelung, ohne den Stamm aufzuhalten', () => {
    const g = game();
    g.coins = 1e6;
    const [left, right] = (g.def.tree[1] as { fork: readonly [UpgradeId, UpgradeId] }).fork;
    expect(g.buy(left)).toBe(false); // the fourth reel comes first
    expect(g.buy('casc')).toBe(false);
    expect(g.buy('col4')).toBe(true);
    expect(g.buy('casc')).toBe(true); // forks can wait
    expect(g.buy(right)).toBe(true);
    expect(g.node(left)!.state).toBe('shut');
    expect(g.buy(left)).toBe(false);
    expect(g.buy(right)).toBe(false);
  });
  it('verkauft nichts auf Pump', () => {
    const g = game();
    g.coins = 34;
    expect(g.buy('col4')).toBe(false);
    expect(g.coins).toBe(34);
  });
  it('baut erst nach dem Dreh ein', () => {
    const built: UpgradeId[] = [];
    const g = game(3, { built: (id, _c, grew) => { built.push(id); expect(grew).toBe(true); } });
    while (g.slot.phase !== 'stop') g.tick(0.05);
    g.coins = 1000;
    g.buy('col4');
    g.tick(0.05);
    expect([built, g.M.cols]).toEqual([[], 3]);
    run(g, 5);
    expect([built, g.M.cols, g.slot.grid.length]).toEqual([['col4'], 4, 4]);
  });
});

describe('Geldziel', () => {
  it('zählt Verdientes, nicht den Kassenstand', () => {
    const g = game();
    run(g, 60);
    const { earned } = g;
    g.coins = 1000;
    g.buy('col4');
    expect(g.earned).toBe(earned);
  });
  it('führt zu Automat 2 mit 3x3, leerer Kasse, Bonus und Einkommen', () => {
    const g = game(5);
    expect(g.next()).toBe(false);
    finish(g);
    const { time, lastIncome } = g;
    run(g, 5);
    expect(g.time).toBe(time); // nothing goes on behind the celebration
    expect(g.next()).toBe(true);
    expect(g).toMatchObject({ mi: 1, coins: 0, earned: 0, bought: [], won: false, finished: [lastIncome] });
    expect(g.M).toMatchObject({ cols: 3, rows: 3, casc: false, unit: MACHINES[1]!.scale * C.TROPHY });
    expect(lastIncome).toBeGreaterThan(10);
    expect(g.sideIncome).toBeCloseTo(lastIncome * C.SIDE_SHARE);
    g.slot.auto = false;
    run(g, 10);
    expect(g.coins).toBeCloseTo(g.sideIncome * 10, 0);
  });
  it('lässt den letzten Automaten nach dem Ziel weiterlaufen', () => {
    const g = game(6);
    finish(g); g.next(); finish(g);
    expect(g.next()).toBe(false);
    expect(g.keepOn()).toBe(true);
    const { earned } = g;
    run(g, 30);
    expect(g.won).toBe(false);
    expect(g.earned).toBeGreaterThan(earned);
    expect(g.M.unit).toBeCloseTo(MACHINES[1]!.scale * C.TROPHY ** 2);
    expect(parseSave(JSON.stringify(g.toSave()))).not.toBeNull();
  });
});

describe('Freispiele', () => {
  it('melden ihre Summe zusammen mit dem auslösenden Dreh', () => {
    let won = 0, sum = 0, rounds = 0;
    const g = game(9, { win: (_w, a) => { won += a; }, round: (t, _p, free) => { sum += t; if (free) rounds++; } });
    finish(g);
    expect(rounds).toBeGreaterThan(0);
    expect(sum).toBe(won);
  });
});

describe('Speichern', () => {
  it('stellt den Stand wieder her, auch mitten in Freispielen', () => {
    const g = game(11);
    finish(g); g.next();
    while (!(g.slot.rage > 0 && g.slot.sticky.length)) {
      g.tick(0.05);
      const n = g.tree.map((s) => s.nodes[1] ?? s.nodes[0]!).find((x) => x.state === 'open');
      if (n) g.buy(n.id);
    }
    const save = parseSave(JSON.stringify(g.toSave()));
    expect(save).not.toBeNull();
    const b = new Game(rng32(1), {}, save);
    expect(b.toSave()).toEqual(g.toSave());
    expect(b.M.strips).toEqual(g.M.strips);
    expect(b.slot.rage).toBe(g.slot.rage);
    expect(b.slot.sticky).toEqual(g.slot.sticky);
    run(b, 30);
    expect(b.earned).toBeGreaterThan(g.earned);
  });
  it('fängt bei kaputten Daten neu an', () => {
    const ok = game().toSave();
    expect(parseSave(JSON.stringify(ok))).toEqual(ok);
    for (const bad of [null, '', '{', 'null', '[]', JSON.stringify({ ...ok, v: 2 }), JSON.stringify({ ...ok, mi: 9 }), JSON.stringify({ ...ok, coins: null }),
      JSON.stringify({ ...ok, bought: ['casc'] }), JSON.stringify({ ...ok, bought: ['col4', 'col4'] }), JSON.stringify({ ...ok, free: { left: -1 } })]) expect(parseSave(bad)).toBeNull();
  });
});
