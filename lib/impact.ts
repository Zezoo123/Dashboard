import type { ModelFile } from "./model";
import { hotelSeries, type Real } from "./real";

// S18 Event Impact Analysis. For one dated event, each measure is compared with a "no-event estimate":
// the same calendar months in the year before the event. Nothing is extrapolated: a trend carried forward from
// one year swings too much on these series to be trusted. Two checks sit beside every result instead:
//   the usual swing: how much the same number of months normally differs from a year earlier when nothing is going on
//   the year before: how that year itself compared with the one before it, so a slide already under way is visible
// This is arithmetic on published history, not a fitted model.

export type Kind = "count" | "money" | "rate";
export type Measure = { key: string; label: string; unit: string; kind: Kind; origin: "public" | "sample"; from: number; values: number[]; group: "Car market" | "Hotel market" | "Sample dealership" };
export type ImpactEvent = { key: string; name: string; from: number; to: number; planned: boolean };
export type ImpactMonth = { ym: number; actual: number | null; expected: number | null; inEvent: boolean };
export type Impact = {
  measure: Measure; event: ImpactEvent;
  months: ImpactMonth[];
  /** Months of the event that the data covers, out of its length. */
  covered: number; length: number;
  actual: number; expected: number;
  /** Amounts: share above or below the estimate. Rates: difference in points (as a share, 0.05 = 5 points). */
  effect: number;
  /** Amounts only: the gap added up over the covered months. */
  gap: number | null;
  /** Typical size of the same comparison in windows of the same length with no event in them. Null if too few. */
  usual: number | null;
  /** True when the effect is more than twice the usual swing. */
  clear: boolean;
  /** How the year before the event compared with the year before that; null without the history. */
  yearBefore: number | null;
  /** Months after the event until the measure was back within reach of the estimate; null if not within the data shown. */
  backAfter: number | null; followed: number;
};

const BEFORE = 6, AFTER = 12;
const at = (m: Measure, ym: number) => { const v = m.values[ym - m.from]; return v == null || !Number.isFinite(v) ? null : v; };
const span = (m: Measure, a: number, b: number) => { const xs: number[] = []; for (let t = a; t <= b; t++) { const v = at(m, t); if (v === null) return null; xs.push(v); } return xs; };
const total = (xs: number[]) => xs.reduce((t, x) => t + x, 0);

/** Every measure with enough history to test: the real Qatar car and hotel markets, then the sample dealership. */
export function measures(model: ModelFile, real: Real): Measure[] {
  const t = (key: string, label: string, unit: string, kind: Kind, group: Measure["group"]): Measure => { const s = model.targets[key]; return { key, label, unit, kind, origin: s.origin === "public" ? "public" : "sample", from: s.historyFrom, values: s.history, group }; };
  const hotel = hotelSeries(real.hotel, "Qatar");
  const h = (key: string, label: string, unit: string, kind: Kind, f: (r: (typeof hotel)[number]) => number): Measure => ({ key, label, unit, kind, origin: "public", from: hotel[0].ym, values: hotel.map(f), group: "Hotel market" });
  return [
    t("market_car_imports", "Cars imported into Qatar", "cars", "count", "Car market"),
    t("premium_car_imports", "Cars imported from Germany, UK and Italy", "cars", "count", "Car market"),
    t("market_parts_imports", "Vehicle parts imported", "QAR", "money", "Car market"),
    h("hotel_occupancy", "Hotel occupancy", "%", "rate", (r) => (r.supply ? r.demand / r.supply : 0)),
    h("hotel_demand", "Hotel room nights sold", "room nights", "count", (r) => r.demand),
    h("hotel_revpar", "Revenue per available room", "QAR", "rate", (r) => (r.supply ? (r.adr * r.demand) / r.supply : 0)),
    t("car_units", "Cars sold", "cars", "count", "Sample dealership"),
    t("auto_revenue", "Automotive revenue", "QAR", "money", "Sample dealership"),
    t("service_visits", "Workshop visits", "visits", "count", "Sample dealership"),
  ];
}

export const impactEvents = (model: ModelFile): ImpactEvent[] => model.events.map((e) => ({ key: e.group, name: e.name, from: e.from, to: e.to, planned: e.planned }));

/** Measures one event's effect on one measure. Null when the data does not reach the event or the year before it. */
export function impact(m: Measure, e: ImpactEvent, all: ImpactEvent[]): Impact | null {
  const end = m.from + m.values.length - 1, pre = span(m, e.from - 12, e.from - 1);
  if (!pre || end < e.from) return null;
  const points = m.key === "hotel_occupancy", summed = m.kind !== "rate";
  // The estimate for a month is the latest same calendar month before the event began.
  const expectedAt = (ym: number) => at(m, ym - 12 * Math.ceil((ym - e.from + 1) / 12));
  const months: ImpactMonth[] = [];
  for (let ym = Math.max(m.from, e.from - BEFORE); ym <= Math.min(end, e.to + AFTER); ym++) months.push({ ym, actual: at(m, ym), expected: ym >= e.from ? expectedAt(ym) : null, inEvent: ym >= e.from && ym <= e.to });
  const hit = months.filter((x) => x.inEvent && x.actual !== null && x.expected !== null);
  if (!hit.length) return null;
  const a = total(hit.map((x) => x.actual as number)), x = total(hit.map((y) => y.expected as number));
  const actual = summed ? a : a / hit.length, expected = summed ? x : x / hit.length;
  const change = (now: number, then: number) => (points ? now - then : now / then - 1);
  const effect = change(actual, expected);

  // The usual swing: the same comparison for every window of this length that has no event in it or in its year before.
  const swings: number[] = [], L = hit.length;
  for (let s = m.from + 12; s + L - 1 <= end; s++) {
    if (all.some((o) => o.to >= s - 12 && o.from <= s + L - 1)) continue;
    const now = span(m, s, s + L - 1), then = span(m, s - 12, s - 13 + L);
    if (now && then) swings.push(Math.abs(summed ? change(total(now), total(then)) : change(total(now) / L, total(then) / L)));
  }
  swings.sort((p, q) => p - q);
  const usual = swings.length >= 6 ? swings[Math.floor(swings.length / 2)] : null;
  const prior = span(m, e.from - 24, e.from - 13);
  const near = (p: ImpactMonth) => Math.abs(change(p.actual as number, p.expected as number)) <= (points ? 0.025 : 0.05);
  const after = months.filter((p) => p.ym > e.to && p.actual !== null && p.expected !== null);
  const back = after.findIndex((p) => near(p) || (effect < 0 ? (p.actual as number) >= (p.expected as number) : (p.actual as number) <= (p.expected as number)));
  return {
    measure: m, event: e, months, covered: hit.length, length: e.to - e.from + 1, actual, expected, effect, gap: summed ? a - x : null,
    usual, clear: usual !== null && Math.abs(effect) > 2 * usual, yearBefore: prior ? change(summed ? total(pre) : total(pre) / 12, summed ? total(prior) : total(prior) / 12) : null,
    backAfter: back < 0 ? null : back + 1, followed: after.length,
  };
}

/** The measures an event can sensibly be tested on: a car-import rule says nothing about hotels. */
export const measuresFor = (ms: Measure[], e: ImpactEvent) => (e.key === "policy" ? ms.filter((m) => m.group !== "Hotel market") : ms);
