// Small statistics helpers for charts that show a spread of values.
export type Box = { label: string; min: number; q1: number; median: number; q3: number; max: number; n: number };

/** Five numbers from a list of values, for a box plot: the 5th, 25th, 50th, 75th and 95th percentiles. Null for an empty list. */
export function boxOf(label: string, values: number[]): Box | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b), q = (p: number) => { const i = (s.length - 1) * p, f = Math.floor(i); return s[f] + (s[Math.min(s.length - 1, f + 1)] - s[f]) * (i - f); };
  return { label, min: q(0.05), q1: q(0.25), median: q(0.5), q3: q(0.75), max: q(0.95), n: s.length };
}
