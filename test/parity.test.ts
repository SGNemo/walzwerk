// Runs the prototype logic and the new module with the same seed and compares everything they report.
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { applyChoice, COST, FEATURES, MACHINES, newMachine, RIGS, rng32, Slot, VAL } from '../src/core/index.ts';
import type { FeatureId, RigId, SlotEvents } from '../src/core/index.ts';

const dummy = createRequire(import.meta.url)('../tools/load.js');

const TICKS = 12000;
const all = FEATURES.map((f) => f.id);
/** The rigs the dummy has too. */
const known = RIGS.filter((r) => dummy.RIGS.some((x: any) => x.id === r.id));
const builds: [string, (FeatureId | RigId)[]][] = [
  ['ohne Ausbau', []],
  ...FEATURES.map((f, i): [string, FeatureId[]] => [`bis ${f.title}`, all.slice(0, i + 1)]),
  ...known.map((r): [string, (FeatureId | RigId)[]] => [`voll + Rig ${r.id}`, [...all, r.id]]),
  ...known.map((r): [string, (FeatureId | RigId)[]] => [`nur Rig ${r.id}`, [r.id]]),
  ['voll + alle Rigs dreimal', [...all, ...[1, 2, 3].flatMap(() => known.map((r) => r.id))]],
];

function record(api: any, mi: number, build: string[], seed: number, trophies: number) {
  const M = api.newMachine(mi, trophies);
  const changes = build.map((id) => api.applyChoice(M, id));
  const log: string[] = [];
  const count = { spin: 0, win: 0, rage: 0, sticky: 0 };
  const note = (name: string, ...args: unknown[]) => log.push(name + JSON.stringify(args));
  const fx: SlotEvents = {
    spin(hot, cell) { count.spin++; if (cell) count.sticky++; note('spin', hot, cell, slot.grid, slot.mult); },
    rage(left) { count.rage++; note('rage', left); },
    win(...args) { count.win++; note('win', ...args); },
    drop(moves) { note('drop', moves, slot.grid); },
    end(total) { note('end', total); },
    rageEnd() { note('rageEnd'); },
  };
  const slot: Slot = new api.Slot(M, rng32(seed), fx);
  // Small steps, so that the timing is compared as well.
  for (let i = 0; i < TICKS; i++) {
    const before = slot.phase;
    slot.tick(0.1);
    if (slot.phase !== before) log.push(`${i} ${slot.phase} ${slot.T}`);
  }
  const { spins, rages, hits, best, mult, rage, sticky, grid } = slot;
  const machine = { cols: M.cols, rows: M.rows, pay: M.pay, unit: M.unit, strips: M.strips, got: M.got };
  return { log, count, state: { spins, rages, hits, best, mult, rage, sticky, grid }, machine, changes };
}

const core = { newMachine, applyChoice, Slot };

describe.each([0, 1])('Automat %# gleicht dem Dummy', (mi) => {
  it.each(builds)('%s', (_name, build) => {
    for (const [seed, trophies] of [[7, 0], [4711, 2]] as const) {
      const now = record(core, mi, build, seed, trophies);
      const ref = record(dummy, mi, build, seed, trophies);
      // Guards against comparing two empty runs.
      expect(now.count.spin).toBeGreaterThan(200);
      expect(now.count.win).toBeGreaterThan(20);
      if (build.includes('rage')) expect(now.count.rage).toBeGreaterThan(5);
      if (build.includes('rage') && mi === 1) expect(now.count.sticky).toBeGreaterThan(15);
      expect(now).toEqual(ref);
    }
  });
});

it.each([0, 1])('Automat %# läuft auch ohne Zuhörer gleich', (mi) => {
  const run = (api: any) => {
    const M = api.newMachine(mi, 0);
    for (const id of all) api.applyChoice(M, id);
    const slot: Slot = new api.Slot(M, rng32(11));
    let paid = 0;
    for (let i = 0; i < TICKS; i++) {
      slot.tick(0.5);
      if (slot.phase === 'idle') paid += slot.spinWin;
    }
    const { spins, rages, hits, best, grid } = slot;
    return { paid, spins, rages, hits, best, grid };
  };
  expect(run(core)).toEqual(run(dummy));
});

it('Zahlen, Texte und Farben gleichen dem Dummy', () => {
  expect(COST).toEqual(dummy.COST);
  expect(FEATURES).toEqual(dummy.FEATURES);
  for (const [i, m] of MACHINES.slice(0, 2).entries()) { // the dummy has no third machine
    const { boss: _boss, ui: _ui, ...ref } = dummy.MACHINES[i]; // the look has moved on
    expect(m).toMatchObject(ref);
    expect(RIGS.slice(0, dummy.RIGS.length).map((r) => [r.id, r.title(m.sym), r.text(m.sym)])).toEqual(dummy.RIGS.map((r: any) => [r.id, r.title(m.sym), r.text(m.sym)]));
  }
  expect(VAL).toEqual({ a: 1, b: 2, c: 4, d: 10, e: 30 });
});
