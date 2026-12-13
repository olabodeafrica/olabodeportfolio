/** "₦500,000", "7.4 km", "12 books". Symbol units go in front; word units go after. */
export function formatValue(n: number, unit: string): string {
  const v = Number(n).toLocaleString('en', { maximumFractionDigits: 2 });
  return /^[^\p{L}\p{N}\s]{1,3}$/u.test(unit) ? `${unit}${v}` : unit ? `${v} ${unit}` : v;
}

/** Parses what a person types into a number box: "1,200,000", " 85 kg " → 1200000, 85. NaN if it isn't a number. */
export function parseNumber(raw: string): number {
  const s = raw.replace(/[,\s]/g, '').replace(/^[^\d.\-]+/, '');
  return s === '' ? NaN : Number(s);
}
