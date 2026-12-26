const digits = (n: number, d: number) => n.toLocaleString('de-DE', { maximumFractionDigits: d, minimumFractionDigits: d });

/** Cents as 1.234,50 €. */
export function money(cents: number): string {
  const euro = Math.floor(cents + 1e-6) / 100;
  if (euro >= 1e9) return digits(euro / 1e9, 2) + '\u00a0Mrd.\u00a0€';
  if (euro >= 1e7) return digits(euro / 1e6, 2) + '\u00a0Mio.\u00a0€';
  return digits(euro, 2) + '\u00a0€';
}
/** For prices and goals: no cents on round amounts. */
export const price = (cents: number): string => (cents % 100 || cents >= 1e9 ? money(cents) : digits(cents / 100, 0) + '\u00a0€');

export function clock(seconds: number): string {
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} Minuten`;
}
/** Rough length of a break. */
export function span(seconds: number): string {
  const minutes = Math.round(seconds / 60), hours = Math.floor(minutes / 60), rest = minutes % 60;
  const m = `${rest} ${rest === 1 ? 'Minute' : 'Minuten'}`;
  if (!hours) return m;
  return `${hours} ${hours === 1 ? 'Stunde' : 'Stunden'}` + (rest ? ` und ${m}` : '');
}
