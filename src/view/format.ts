const short = (n: number, digits: number) => n.toLocaleString('de-DE', { maximumFractionDigits: digits, minimumFractionDigits: digits });

export function money(n: number): string {
  n = Math.floor(n + 1e-6);
  if (n >= 1e9) return short(n / 1e9, 2) + ' Mrd.';
  if (n >= 1e7) return short(n / 1e6, 1) + ' Mio.';
  return n.toLocaleString('de-DE');
}

export function clock(seconds: number): string {
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} Minuten`;
}
