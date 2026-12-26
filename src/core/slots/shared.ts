import type { Build, Cell, Levels, PaySymbol, Upgrade } from '../types.ts';

/** Bought level of an upgrade, 0 if none. */
export const at = (levels: Levels, id: string): number => levels[id] ?? 0;
export const values = (a: number, b: number, c: number, d: number, e: number): Record<PaySymbol, number> => ({ a, b, c, d, e });
export const times = (value: Record<PaySymbol, number>, on: readonly PaySymbol[], k: number): Record<PaySymbol, number> => {
  const out = { ...value };
  for (const p of on) out[p] *= k;
  return out;
};

const TEMPO = [1, 1.2, 1.45, 1.75];
/** Upgrades with the same effect in every slot. The names and costs are up to the slot. */
export function common(levels: Levels, stakes: readonly number[], passive: number): Pick<Build, 'pay' | 'tempo' | 'stakes' | 'passive'> {
  return {
    pay: 1 + 0.1 * at(levels, 'pay'),
    tempo: TEMPO[at(levels, 'tempo')]!,
    stakes: stakes.slice(0, 1 + at(levels, 'stake')),
    passive: passive * at(levels, 'side'),
  };
}

const euro = (cents: number) => (cents / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '\u00a0€';
export const upgrade = {
  stake: (costs: number[], stakes: readonly number[]): Upgrade => ({ id: 'stake', title: 'Höherer Einsatz', text: (n) => `Einsatz bis ${euro(stakes[n]!)}. Alle Gewinne wachsen mit.`, costs }),
  tempo: (costs: number[]): Upgrade => ({ id: 'tempo', title: 'Tempo', text: (n) => `Alles läuft ${Math.round((TEMPO[n]! / TEMPO[n - 1]! - 1) * 100)}\u00a0% schneller.`, costs }),
  pay: (costs: number[]): Upgrade => ({ id: 'pay', title: 'Auszahlung', text: () => 'Jeder Gewinn zahlt 10\u00a0% vom Grundwert mehr.', costs }),
  side: (costs: number[], passive: number): Upgrade => ({ id: 'side', title: 'Nebenverdienst', text: () => `${euro(passive * 3600)} mehr pro Stunde, auch wenn das Spiel zu ist. Dazu eine Stunde mehr Obergrenze.`, costs }),
};

/** Keeps the cells that exist and drops everything else. */
export function readCells<T extends Cell>(list: unknown, cols: number, rows: number): T[] {
  const ok = (n: unknown, to: number) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < to;
  return Array.isArray(list) ? (list as T[]).filter((x) => ok(x?.c, cols) && ok(x?.r, rows)) : [];
}
