// Balance check: npm run sim, or npm run sim -- --games 100 --seconds 5000 for a quick look.
import { MONEY, SLOTS } from '../src/core/index.ts';
import { quantile } from './play.ts';
import type { PlayJob, SlotRun } from './play.ts';
import { runAll, stop } from './pool.ts';

const option = (name: string, or: number) => { const i = process.argv.indexOf('--' + name); return i < 0 ? or : Number(process.argv[i + 1]); };
const seconds = option('seconds', 60000), games = option('games', 400);
const num = (x: number, digits = 2, width = 9) => (Number.isFinite(x) ? x.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits }) : '-').padStart(width);
const clock = (s: number) => (Number.isNaN(s) ? '-' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`);
const euro = (cents: number) => num(cents / 100, 2, 0) + ' €';

for (const [slot, def] of SLOTS.entries()) {
  if (!seconds) break;
  type Levels = Record<string, number>;
  const full: Levels = Object.fromEntries(def.upgrades.map((u) => [u.id, u.costs.length]));
  /** About half of everything, with free spins and all reels, so that every upgrade can work. */
  const half: Levels = Object.fromEntries(def.upgrades.map((u) => [u.id, def.upgrades.some((x) => x.needs?.[0] === u.id) ? Math.min(u.costs.length, Math.max(1, ...def.upgrades.map((x) => (x.needs?.[0] === u.id ? x.needs[1] : 0)))) : Math.floor(u.costs.length / 2)]));
  const base: [string, Levels][] = [['ohne Upgrades', {}], ['halb ausgebaut', half], ['voll ohne Freispiele', { ...full, free: 0 }], ['voll ausgebaut', full]];
  const steps = def.upgrades.flatMap((u) => u.costs.map((_, i) => ({ u, i })));
  const jobs = [
    ...base.map(([, levels]) => levels),
    ...steps.flatMap(({ u, i }) => [{ ...half, [u.id]: i }, { ...half, [u.id]: i + 1 }]),
  ];
  const res = await runAll(jobs.map((levels, i) => ({ kind: 'measure' as const, slot, levels, seconds: i < base.length ? seconds * 4 : seconds, seed: 7 })));
  console.log(`\n=== ${def.name}, Einsatz ab ${euro(def.build({}).stakes[0]!)}, ohne den dauerhaften Bonus ===`);
  console.log(''.padEnd(24) + ' zahlt je 1 €   ± Fehler  Treffer  Freispiel-Anteil  Freispiele alle  Runde zahlt  höchste  s/Spin');
  base.forEach(([name], i) => {
    const r = res[i]!;
    console.log(name.padEnd(24) + num(r.back, 2, 13) + num(r.error, 2, 11) + num(r.hits * 100, 0, 7) + ' %' + num(r.freeShare * 100, 0, 16) + ' %' + num(r.freeEvery, 0, 17) + num(r.freePay, 0, 13) + num(r.freeMax, 0, 9) + num(r.spinSeconds, 2, 8));
  });
  console.log('Wirkung jeder Stufe auf den Gewinn pro Sekunde (nach Abzug des Einsatzes), auf halbem Ausbau:');
  steps.forEach(({ u, i }, k) => {
    const a = res[base.length + k * 2]!, b = res[base.length + k * 2 + 1]!;
    const what = u.id === 'side' ? `+ ${euro((def.build({ side: i + 1 }).passive - def.build({ side: i }).passive) * 3600)} pro Stunde nebenher` : num((b.perSecond / a.perSecond - 1) * 100, 0, 5) + ' %';
    console.log(`  ${`${u.title} ${i + 1}`.padEnd(22)} ${euro(u.costs[i]!).padStart(14)}  ${what}`);
  });
}

if (games) {
  for (const reserve of [0, 5]) {
    const runs = await runAll(Array.from({ length: games }, (_, i): PlayJob => ({ kind: 'play', seed: 1000 + i, reserve })));
    console.log(`\n=== ${games} ganze Spiele, Spieler behält beim Kaufen ${reserve ? `${reserve} Einsätze zurück` : 'nichts zurück'} ===`);
    SLOTS.forEach((def, i) => {
      const list = runs.map((r) => r[i]).filter((x): x is SlotRun => !!x), q = (f: (x: SlotRun) => number, p = 0.5) => quantile(list.map(f), p), mean = (f: (x: SlotRun) => number) => list.reduce((s, x) => s + f(x), 0) / list.length;
      console.log(`${def.name}: Ziel ${euro(def.goal)} nach ${clock(q((x) => x.goal))} (8 von 10: ${clock(q((x) => x.goal, 0.1))} bis ${clock(q((x) => x.goal, 0.9))}), nie erreicht ${list.filter((x) => Number.isNaN(x.goal)).length}`);
      console.log(`  Kasse bei Ankunft ${euro(q((x) => x.start))}, am Ziel ${euro(q((x) => x.end))}. Freispiel-Runden ${q((x) => x.frees)}, große Gewinne ${num(mean((x) => x.parties[0]), 1, 0)}, Mega ${num(mean((x) => x.parties[1]), 1, 0)}`);
      console.log(`  Pleite in ${num((100 * list.filter((x) => x.broke).length) / list.length, 0, 0)} % der Spiele, im Schnitt ${num(mean((x) => x.broke), 1, 0)}-mal und zusammen ${num(mean((x) => x.brokeTime), 0, 0)} s, längste Pause ${num(q((x) => x.longest, 0.9), 0, 0)} s (9 von 10 Spielen darunter)`);
      const at = list.map((r) => r.bought.map((b) => b.at)), n = Math.max(...at.map((l) => l.length));
      const gaps = list.flatMap((r) => r.bought.slice(1, 13).map((b, k) => b.at - r.bought[k]!.at));
      console.log(`  Abstand der ersten 12 Käufe: Mitte ${num(quantile(gaps, 0.5), 0, 0)} s, 8 von 10 zwischen ${num(quantile(gaps, 0.1), 0, 0)} und ${num(quantile(gaps, 0.9), 0, 0)} s, längster ${num(quantile(gaps, 1), 0, 0)} s, unter 10 s ${num((100 * gaps.filter((x) => x < 10).length) / gaps.length, 0, 0)} %`);
      if (!reserve) console.log(`  Käufe nach ${Array.from({ length: n }, (_, k) => clock(quantile(at.map((l) => l[k] ?? NaN), 0.5))).join(' ')}`);
    });
  }
  let passive: number = MONEY.PASSIVE;
  console.log('\n=== Nebenbei verdientes Geld ===');
  console.log(`Am Anfang ${euro(passive * 3600)} pro Stunde, höchstens ${MONEY.HOURS} Stunden am Stück.`);
  for (const def of SLOTS) { passive += def.reward + def.build(Object.fromEntries(def.upgrades.map((u) => [u.id, u.costs.length]))).passive; console.log(`„${def.name}“ geschafft und voll ausgebaut: ${euro(passive * 3600)} pro Stunde`); }
}
await stop();
