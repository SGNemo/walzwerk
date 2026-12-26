// Balance report: npm run sim -- --spins 1200000 --seed 11
import { availableParallelism } from 'node:os';
import { parseArgs } from 'node:util';
import { Worker } from 'node:worker_threads';
import { MACHINES, RIGS } from '../src/core/index.ts';
import type { RigId } from '../src/core/index.ts';
import type { Job, Result } from './measure.ts';

/** Tables from docs/KONZEPT.md. */
const CONCEPT = {
  freeShare: [0.71, 0.88],
  freeEvery: 10,
  rigs: [
    { wild: 36, stack: 26, pay: 25, stone: 24, star: 23, gold: 7 },
    { wild: 49, stack: 4, pay: 25, stone: 26, star: 7, gold: 20 },
  ] as Record<RigId, number>[],
};

const { values } = parseArgs({ options: { spins: { type: 'string', default: '1200000' }, seed: { type: 'string', default: '11' } } });
const spins = Number(values.spins), seed = Number(values.seed);
if (!Number.isInteger(spins) || spins < 1000) throw new Error('--spins muss eine ganze Zahl ab 1000 sein');
if (!Number.isInteger(seed) || seed < 1) throw new Error('--seed muss eine ganze Zahl ab 1 sein');

const jobs: Job[] = MACHINES.flatMap((_, mi) => [null, ...RIGS.map((r) => r.id)].map((rig) => ({ mi, rig, spins, seed })));
const results = await runAll(jobs);

/** Each worker takes the next job when it is done with one. */
async function runAll(list: Job[]): Promise<Result[]> {
  const out: Result[] = [];
  let next = 0;
  const work = () => new Promise<void>((resolve, reject) => {
    const worker = new Worker(new URL('./worker.ts', import.meta.url));
    let current = -1;
    const feed = () => {
      if (next >= list.length) { void worker.terminate(); resolve(); return; }
      current = next++;
      worker.postMessage(list[current]);
    };
    worker.on('message', (r: Result) => { out[current] = r; feed(); });
    worker.on('error', reject);
    feed();
  });
  await Promise.all(Array.from({ length: Math.min(list.length, availableParallelism()) }, work));
  return out;
}

const pct = (x: number) => (x * 100).toFixed(0) + ' %';
const notes: string[] = [];
console.log(`${spins.toLocaleString('de-DE')} Drehs je Messung, Seed ${seed}, alle Automaten voll ausgebaut`);
for (const [mi, m] of MACHINES.entries()) {
  const of = (rig: RigId | null) => results[jobs.findIndex((j) => j.mi === mi && j.rig === rig)]!;
  const base = of(null), label = `Automat ${mi + 1}`, share = CONCEPT.freeShare[mi];
  console.log(`\n${label} „${m.name}“ (${m.free})`);
  console.log(`  Gewinn pro Dreh        ${base.perSpin.toFixed(0)} ± ${(2 * base.error).toFixed(0)}  (ohne Automaten-Faktor ${m.scale})`);
  console.log(`  Anteil der Freispiele  ${pct(base.freeShare)}  (Konzept ${share === undefined ? '-' : pct(share)})`);
  console.log(`  Freispiele alle        ${base.freeEvery.toFixed(1)} Drehs  (Konzept etwa ${CONCEPT.freeEvery})`);
  if (share !== undefined && Math.abs(base.freeShare - share) > 0.02) notes.push(`${label}: Freispiel-Anteil ${pct(base.freeShare)} statt ${pct(share)}`);
  if (Math.abs(base.freeEvery - CONCEPT.freeEvery) > 1) notes.push(`${label}: Freispiele alle ${base.freeEvery.toFixed(1)} Drehs statt etwa ${CONCEPT.freeEvery}`);

  console.log('  Rig                    Plus            Konzept');
  const rows = RIGS.map((r) => {
    const x = of(r.id), ratio = x.perSpin / base.perSpin;
    return { r, plus: (ratio - 1) * 100, error: 200 * ratio * Math.hypot(x.error / x.perSpin, base.error / base.perSpin) };
  }).sort((x, y) => y.plus - x.plus);
  for (const { r, plus, error } of rows) {
    const want = CONCEPT.rigs[mi]?.[r.id];
    const sign = (x: number) => (x < 0 ? '' : '+') + x.toFixed(0);
    console.log(`  ${r.title(m.sym).padEnd(20)} ${(sign(plus) + ' %').padStart(6)} ± ${error.toFixed(1).padEnd(6)} ${want === undefined ? '-' : sign(want) + ' %'}`);
    // Concept values are rounded and carry the same measuring noise.
    if (want !== undefined && Math.abs(plus - want) > 0.5 + error * Math.SQRT2) notes.push(`${label}: ${r.title(m.sym)} ${sign(plus)} % statt ${sign(want)} %`);
  }
}
console.log(notes.length ? `\nAbweichungen vom Konzept:\n${notes.map((n) => '  - ' + n).join('\n')}` : '\nKeine Abweichung vom Konzept über die Messungenauigkeit hinaus.');
