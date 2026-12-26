// Balance report: npm run sim -- --spins 600000 --runs 6400 --seed 11
// --spins 0 leaves out the rigs one by one, --runs 0 leaves out the playthroughs.
import { availableParallelism } from 'node:os';
import { parseArgs } from 'node:util';
import { Worker } from 'node:worker_threads';
import { C, describe, idsOf, MACHINES, RIGS } from '../src/core/index.ts';
import type { RigId } from '../src/core/index.ts';
import type { Job, Result } from './measure.ts';
import { forksOf, mean, quantile } from './play.ts';
import type { PlayJob, Run } from './play.ts';

/** Tables from docs/KONZEPT.md. */
const CONCEPT = {
  freeShare: [0.71, 0.88],
  freeEvery: 10,
  rigs: [
    { wild: 36, stack: 26, pay: 25, stone: 24, star: 23, gold: 7 },
    { wild: 49, stack: 4, pay: 25, stone: 26, star: 7, gold: 20 },
  ] as Partial<Record<RigId, number>>[],
};

const { values } = parseArgs({ options: { runs: { type: 'string', default: '6400' }, spins: { type: 'string', default: '600000' }, seed: { type: 'string', default: '11' } } });
const spins = Number(values.spins), runs = Number(values.runs), seed = Number(values.seed);
if (!Number.isInteger(spins) || (spins !== 0 && spins < 1000)) throw new Error('--spins muss 0 oder eine ganze Zahl ab 1000 sein');
if (!Number.isInteger(runs) || runs < 0) throw new Error('--runs muss eine ganze Zahl ab 0 sein');
if (!Number.isInteger(seed) || seed < 1) throw new Error('--seed muss eine ganze Zahl ab 1 sein');

/** Rigs that only do something on growing reels. */
const GROW_ONLY: readonly RigId[] = ['high', 'crown', 'sweep'];

/** Each worker takes the next job when it is done with one. */
async function runAll<R>(list: (Job | PlayJob)[]): Promise<R[]> {
  const out: R[] = [];
  let next = 0;
  const work = () => new Promise<void>((resolve, reject) => {
    const worker = new Worker(new URL('./worker.ts', import.meta.url));
    let current = -1;
    const feed = () => {
      if (next >= list.length) { void worker.terminate(); resolve(); return; }
      current = next++;
      worker.postMessage(list[current]);
    };
    worker.on('message', (r: R) => { out[current] = r; feed(); });
    worker.on('error', reject);
    feed();
  });
  await Promise.all(Array.from({ length: Math.min(list.length, availableParallelism()) }, work));
  return out;
}

const pct = (x: number) => (x * 100).toFixed(0) + ' %';
if (spins) await rigReport();
if (runs) await playReport();

/** Every rig alone on the fully built machine, against the prototype. */
async function rigReport() {
  const rigsOf = (mi: number) => RIGS.filter((r) => MACHINES[mi]!.mode === 'grow' || !GROW_ONLY.includes(r.id));
  const jobs: Job[] = MACHINES.flatMap((_, mi) => [null, ...rigsOf(mi).map((r) => r.id)].map((rig) => ({ mi, rig, spins, seed })));
  const results = await runAll<Result>(jobs);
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
    const rows = rigsOf(mi).map((r) => {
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
}

/** Plays every machine to its goal with every combination of rigs: time per purchase, and what each side of a fork is worth. */
async function playReport() {
  const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.round(t) % 60).padStart(2, '0')}`;
  const finished: number[] = [];
  for (const [mi, m] of MACHINES.entries()) {
    const forks = forksOf(mi), builds = 1 << forks;
    const job = (build: number, done: number[]): PlayJob => ({ mi, sides: Array.from({ length: forks }, (_, i) => (build >> i) & 1), runs: Math.ceil(runs / builds), seed: seed + build, finished: done });
    const all = Array.from({ length: builds }, (_, b) => b);
    const perBuild = await runAll<Run[]>(all.map((b) => job(b, finished)));
    const list = perBuild.flat(), at = (i: number) => quantile(list.map((r) => r.at[i]!), 0.5), goals = list.map((r) => r.goal);
    console.log(`\nDurchlauf Automat ${mi + 1} „${m.name}“, Tempo x1, ${list.length} Spiele, alle ${builds} Rig-Kombinationen`);
    console.log('  Kauf                                  Preis     bei   Abstand');
    let before = 0;
    m.tree.forEach((step, i) => {
      const t = at(i);
      console.log(`  ${idsOf(step).map((id) => describe(mi, id).title).join(' oder ').padEnd(34)} ${(step.cost * m.scale).toLocaleString('de-DE').padStart(8)} ${clock(t).padStart(7)} ${((t - before).toFixed(0) + ' s').padStart(9)}`);
      before = t;
    });
    const mid = quantile(goals, 0.5);
    console.log(`  ${'Ziel'.padEnd(34)} ${(m.goal * m.scale).toLocaleString('de-DE').padStart(8)} ${clock(mid).padStart(7)} ${((mid - before).toFixed(0) + ' s').padStart(9)}`);
    console.log(`  Zeit bis zum Ziel: ${clock(quantile(goals, 0.1))} bis ${clock(quantile(goals, 0.9))} (8 von 10 Spielen)`);
    console.log(`  Große Gewinne ${mean(list.map((r) => r.parties[0])).toFixed(1)}, Mega ${mean(list.map((r) => r.parties[1])).toFixed(1)}, Freispiel-Runden ${mean(list.map((r) => r.frees)).toFixed(1)} pro Spiel`);
    if (finished.length) {
      const alone = (await runAll<Run[]>(all.map((b) => job(b, finished.map(() => 0))))).flat();
      const side = finished.reduce((a, b) => a + b, 0) * C.SIDE_SHARE;
      console.log(`  Fertige Automaten zahlen ${side.toFixed(1)} pro Sekunde. Erster Kauf nach ${at(0).toFixed(0)} statt ${quantile(alone.map((r) => r.at[0]!), 0.5).toFixed(0)} s, Ziel nach ${clock(mid)} statt ${clock(quantile(alone.map((r) => r.goal), 0.5))}`);
    }
    console.log('  Gabelung: Zeitvorteil der linken Seite, im Schnitt und je nach den übrigen Rigs');
    const time = perBuild.map((l) => mean(l.map((r) => r.goal)));
    let f = 0;
    for (const step of m.tree) {
      if (!('fork' in step)) continue;
      const bit = 1 << f++;
      const plus = all.filter((b) => !(b & bit)).map((b) => (time[b | bit]! / time[b]! - 1) * 100);
      const s = (x: number) => (x < 0 ? '' : '+') + x.toFixed(1);
      const [l, r] = step.fork.map((id) => describe(mi, id).title);
      console.log(`    ${`${l} / ${r}`.padEnd(34)} ${s(mean(plus)).padStart(5)} %   (${s(Math.min(...plus))} bis ${s(Math.max(...plus))})`);
    }
    finished.push(quantile(list.map((r) => r.income), 0.5));
  }
}
