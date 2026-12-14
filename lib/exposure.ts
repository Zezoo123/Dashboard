import { impact, impactEvents, measures, measuresFor, type Impact, type ImpactEvent, type Measure } from "./impact";
import { sum, type ModelFile } from "./model";
import type { Real } from "./real";

// S17 Business Exposure. Exposure here means two things that can be measured: how hard each measure was hit by each
// past event (taken from the same test as Event Impact, S18), and how much of the next six months' forecast would be
// lost if an event of that size came again. Nothing is rated by hand.

export type Cell = { measure: Measure; event: ImpactEvent; result: Impact | null };
/** Every measure against every past event. Null where the data does not reach the event or the test does not apply. */
export function matrix(model: ModelFile, real: Real): { measures: Measure[]; events: ImpactEvent[]; cells: Cell[] } {
  const ms = measures(model, real), events = impactEvents(model);
  const cells = ms.flatMap((m) => events.map((e) => ({ measure: m, event: e, result: measuresFor(ms, e).includes(m) ? impact(m, e, events) : null })));
  return { measures: ms, events, cells };
}

export type Row = { measure: Measure; tested: number; hits: number; worst: Impact | null };
/** One line per measure: how many events it could be tested on, how many moved it clearly, and the worst clear fall. */
export function ranking(cells: Cell[]): Row[] {
  const keys = [...new Set(cells.map((c) => c.measure.key))];
  return keys.map((k) => {
    const mine = cells.filter((c) => c.measure.key === k && c.result), clear = mine.filter((c) => c.result!.clear);
    const falls = clear.map((c) => c.result!).filter((r) => r.effect < 0).sort((a, b) => a.effect - b.effect);
    return { measure: cells.find((c) => c.measure.key === k)!.measure, tested: mine.length, hits: clear.length, worst: falls[0] ?? null };
  }).sort((a, b) => (a.worst?.effect ?? 0) - (b.worst?.effect ?? 0) || b.hits - a.hits);
}

export type BrandRisk = { brand: string; forecast: number; share: number; result: Impact | null; atRisk: number | null };
/** Each brand's forecast revenue for the next six months, and what an event of this size would take from it.
    An effect is only applied when it was clear and the data covers the whole event; otherwise the brand shows no figure. */
export function brandRisk(model: ModelFile, event: ImpactEvent): { brands: BrandRisk[]; total: number; atRisk: number; applied: number; concentration: number } {
  const events = impactEvents(model), series = Object.values(model.brands.auto_revenue ?? {}), total = sum(series.map((s) => sum(s.forecast.map((f) => f.value))));
  const brands = series.map((s) => {
    const forecast = sum(s.forecast.map((f) => f.value)), m: Measure = { key: s.key, label: s.label, unit: "QAR", kind: "money", origin: "sample", from: s.historyFrom, values: s.history, group: "Sample dealership" };
    const result = impact(m, event, events), usable = !!result && result.clear && result.covered === result.length;
    return { brand: s.label, forecast, share: forecast / total, result, atRisk: usable ? result!.effect * forecast : null };
  }).sort((a, b) => b.forecast - a.forecast);
  const applied = brands.filter((b) => b.atRisk !== null);
  // Concentration: the number of equal-sized brands that would be as concentrated as this mix (1 / sum of squared shares).
  return { brands, total, atRisk: sum(applied.map((b) => b.atRisk as number)), applied: applied.length, concentration: 1 / sum(brands.map((b) => b.share ** 2)) };
}

/** Pearson correlation; null with fewer than 12 pairs or no variation. */
export function correlation(xs: number[], ys: number[]): number | null {
  const n = xs.length; if (n < 12 || n !== ys.length) return null;
  const mx = sum(xs) / n, my = sum(ys) / n; let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null;
}

export type Pair = { a: Measure; b: Measure; all: number | null; months: number; calm: number | null; calmMonths: number };
/** Do two measures rise and fall together? Compares each month's change on a year earlier, over the months both cover,
    once for all months and once leaving out every month touched by an event (the event itself and the year after, when
    the year-on-year change still carries it). */
export function together(a: Measure, b: Measure, events: ImpactEvent[]): Pair {
  const from = Math.max(a.from, b.from) + 12, to = Math.min(a.from + a.values.length, b.from + b.values.length) - 1;
  const yoy = (m: Measure, ym: number) => { const now = m.values[ym - m.from], then = m.values[ym - 12 - m.from]; return now != null && then != null && then !== 0 ? (m.key === "hotel_occupancy" ? now - then : now / then - 1) : null; };
  const pick = (keep: (ym: number) => boolean) => { const xs: number[] = [], ys: number[] = []; for (let ym = from; ym <= to; ym++) { const x = yoy(a, ym), y = yoy(b, ym); if (x !== null && y !== null && keep(ym)) { xs.push(x); ys.push(y); } } return { xs, ys }; };
  const everything = pick(() => true), quiet = pick((ym) => !events.some((e) => ym >= e.from && ym <= e.to + 12));
  return { a, b, all: correlation(everything.xs, everything.ys), months: everything.xs.length, calm: correlation(quiet.xs, quiet.ys), calmMonths: quiet.xs.length };
}

/** A plain word for a correlation. */
export const strength = (r: number | null) => (r === null ? "Too few months" : Math.abs(r) >= 0.6 ? (r > 0 ? "Move together strongly" : "Move opposite strongly") : Math.abs(r) >= 0.3 ? (r > 0 ? "Move together somewhat" : "Move opposite somewhat") : "No clear link");
