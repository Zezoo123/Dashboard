import type { ModelFile, ModelSeries } from "./model";

// S21 Monte Carlo simulation. The forecasting model gives one figure per month and a tested range around it.
// A range per month does not say how the six-month TOTAL can turn out, because months go wrong together.
// The simulation answers that: it replays the next six months many times, each time drawing an error for every
// month the size the model's own test showed, and adds the months up. Nothing here is fitted on the website.

/** A repeatable random stream (mulberry32), so the screen shows the same figures on every load. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** A standard normal draw (Box-Muller). */
export const normal = (u: () => number) => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());

const erf = (x: number) => { const s = x < 0 ? -1 : 1, v = Math.abs(x), t = 1 / (1 + 0.3275911 * v); return s * (1 - (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) * Math.exp(-v * v)); };
export const normalCdf = (x: number) => 0.5 * (1 + erf(x / Math.SQRT2));
/** How many standard deviations either side of the middle hold `level` of a normal curve (0.8 -> 1.28). */
export function zFor(level: number) { let lo = 0, hi = 6; for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (normalCdf(mid) < 0.5 + level / 2) lo = mid; else hi = mid; } return (lo + hi) / 2; }

export type SimInputs = {
  /** Spread of each month's error on the log scale, taken from the model's tested range for that month. */
  sigma: number[];
  /** How strongly the months go wrong together: 0 = independently, 1 = all the same way. Measured from the replay. */
  rho: number;
  /** Replayed forecasts the measurement of `rho` rests on. */
  pairs: number;
  level: number; runs: number; seed: number;
};

/**
 * Reads everything the simulation needs from the model run.
 *   sigma: the range for month h holds `level` (80%) of outcomes, so its half-width on the log scale is z x sigma.
 *   rho:   in the replay, each past forecast has an error one month ahead and three months ahead. Their correlation
 *          says how far a forecast that starts off wrong stays wrong.
 */
export function simInputs(model: ModelFile, s: ModelSeries, runs = 10000): SimInputs | null {
  if (!s.score || s.forecast.some((p) => p.low == null || p.high == null)) return null;
  const level = model.run.rangeLevel, z = zFor(level);
  const sigma = s.forecast.map((p) => Math.log((p.high as number) / (p.low as number)) / (2 * z));
  const e1 = new Map<number, number>(), e3 = new Map<number, number>();
  for (const r of s.score.replay) { if (r.h1) e1.set(r.ym, Math.log(r.actual / r.h1)); if (r.h3) e3.set(r.ym, Math.log(r.actual / r.h3)); }
  // The forecast made at one origin lands one month later (h1) and three months later (h3): two months apart.
  const pairs = [...e1].filter(([ym]) => e3.has(ym + 2)).map(([ym, a]) => [a, e3.get(ym + 2) as number]);
  const mean = (xs: number[]) => xs.reduce((t, x) => t + x, 0) / Math.max(1, xs.length);
  const ma = mean(pairs.map((p) => p[0])), mb = mean(pairs.map((p) => p[1]));
  const cov = mean(pairs.map((p) => (p[0] - ma) * (p[1] - mb))), va = mean(pairs.map((p) => (p[0] - ma) ** 2)), vb = mean(pairs.map((p) => (p[1] - mb) ** 2));
  const rho = pairs.length > 5 && va > 0 && vb > 0 ? Math.min(0.95, Math.max(0, cov / Math.sqrt(va * vb))) : 0.5;
  return { sigma, rho, pairs: pairs.length, level, runs, seed: 20261 + [...s.key].reduce((t, c) => t + c.charCodeAt(0), 0) };
}

export type Sim = {
  /** The simulated totals, smallest first. */
  totals: number[];
  mean: number; sd: number;
  monthly: { ym: number; forecast: number; p10: number; p50: number; p90: number; lastYear: number | null }[];
  lastYear: number;
};

/**
 * Runs the simulation. In each run every month's outcome is
 *   forecast x scenario factor x exp(sigma x (sqrt(rho) x shared + sqrt(1 - rho) x own))
 * where `shared` is one draw for the whole run (the forecast being wrong in one direction) and `own` is a fresh
 * draw per month. The run's total is the sum of its months.
 */
export function simulate(s: ModelSeries, inp: SimInputs, factor: (h: number) => number = () => 1, rho = inp.rho): Sim {
  const u = rng(inp.seed), H = s.forecast.length, a = Math.sqrt(rho), b = Math.sqrt(1 - rho);
  const totals = new Array<number>(inp.runs), months = s.forecast.map(() => new Array<number>(inp.runs));
  for (let r = 0; r < inp.runs; r++) {
    const shared = normal(u); let total = 0;
    for (let h = 0; h < H; h++) { const v = s.forecast[h].value * factor(h) * Math.exp(inp.sigma[h] * (a * shared + b * normal(u))); months[h][r] = v; total += v; }
    totals[r] = total;
  }
  const up = (x: number, y: number) => x - y;
  totals.sort(up); months.forEach((m) => m.sort(up));
  const mean = totals.reduce((t, x) => t + x, 0) / inp.runs, sd = Math.sqrt(totals.reduce((t, x) => t + (x - mean) ** 2, 0) / inp.runs);
  return {
    totals, mean, sd, lastYear: s.forecast.reduce((t, p) => t + (p.lastYear ?? 0), 0),
    monthly: s.forecast.map((p, h) => ({ ym: p.ym, forecast: p.value * factor(h), p10: quantile(months[h], 0.1), p50: quantile(months[h], 0.5), p90: quantile(months[h], 0.9), lastYear: p.lastYear })),
  };
}

/** The value that a share `p` of the sorted outcomes fall at or below. */
export function quantile(sorted: number[], p: number) {
  const i = (sorted.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}
/** Share of the sorted outcomes at or above `x`. */
export function chanceAtLeast(sorted: number[], x: number) {
  let lo = 0, hi = sorted.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (sorted[mid] < x) lo = mid + 1; else hi = mid; }
  return (sorted.length - lo) / sorted.length;
}
/** Equal-width bins between the 0.5th and 99.5th percentile; the few outcomes beyond are counted in the end bins. */
export function histogram(sorted: number[], bins = 30) {
  const from = quantile(sorted, 0.005), to = quantile(sorted, 0.995), width = (to - from) / bins;
  const out = Array.from({ length: bins }, (_, i) => ({ from: from + i * width, to: from + (i + 1) * width, share: 0 }));
  for (const x of sorted) out[Math.min(bins - 1, Math.max(0, Math.floor((x - from) / width)))].share += 1 / sorted.length;
  return out;
}
