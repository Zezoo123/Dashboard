import { ALL, kpis, monthly, type Kpis } from "./metrics";
import { hotelMonth, hotelPeriod, hotelSeries, segmentLabel, HOTEL_SEGMENTS, type Real } from "./real";
import { millions, pct, signedPct, signedPts } from "./format";
import type { Db } from "./types";

// S02 KPI Drilldown: one catalogue of the Group's headline measures, and for any one of them the same four questions:
// what is it now, what was it in the same months a year earlier, which part moved it, and where is it owned.
// Automotive measures are computed from the sample data; hospitality measures are the real Qatar hotel market.

export type KpiKind = "money" | "count" | "rate" | "qar";
export type KpiDef = {
  key: string; label: string; kind: KpiKind;
  /** True when a higher value is better. */
  up: boolean;
  /** True when the parts add up to the total (revenue, cars), so each part's contribution to the change is exact. */
  additive: boolean;
  domain: "auto" | "hotel";
  screen: string; screenName: string;
  definition: string;
};

const AUTO: (KpiDef & { pick: (k: Kpis) => number })[] = [
  { key: "revenue", label: "Automotive revenue", kind: "money", up: true, additive: true, domain: "auto", screen: "/automotive", screenName: "Automotive Executive Dashboard", definition: "Price of every car sold plus every workshop invoice in the period.", pick: (k) => k.revenue },
  { key: "units", label: "Cars sold", kind: "count", up: true, additive: true, domain: "auto", screen: "/automotive/forecast", screenName: "Vehicle Sales Forecasting", definition: "New cars sold in the period.", pick: (k) => k.units },
  { key: "service", label: "After-sales revenue", kind: "money", up: true, additive: true, domain: "auto", screen: "/automotive/aftersales", screenName: "After-sales & Workshop", definition: "Workshop invoices in the period, warranty and paid work together.", pick: (k) => k.revenueAfter },
  { key: "retention", label: "Service retention", kind: "rate", up: true, additive: false, domain: "auto", screen: "/automotive/aftersales", screenName: "After-sales & Workshop", definition: "Of the cars due a service in the 12 months to the end of the period, the share that came back.", pick: (k) => k.retention },
  { key: "parts", label: "Parts availability", kind: "rate", up: true, additive: false, domain: "auto", screen: "/automotive/parts", screenName: "Spare Parts Intelligence", definition: "Parts supplied divided by parts requested by the workshops.", pick: (k) => k.parts },
  { key: "share", label: "Market share", kind: "rate", up: true, additive: false, domain: "auto", screen: "/automotive", screenName: "Automotive Executive Dashboard", definition: "Cars sold divided by all new cars sold in the sample market.", pick: (k) => k.share },
  { key: "repeat", label: "Repeat repairs", kind: "rate", up: false, additive: false, domain: "auto", screen: "/automotive/aftersales", screenName: "After-sales & Workshop", definition: "Workshop visits that were a return for the same fault, as a share of all visits.", pick: (k) => k.repeat },
];
type HotelPick = "occupancy" | "adr" | "revpar";
const HOTEL: (KpiDef & { pick: HotelPick })[] = [
  { key: "occupancy", label: "Hotel occupancy", kind: "rate", up: true, additive: false, domain: "hotel", screen: "/hospitality/overview", screenName: "Hospitality Executive Dashboard", definition: "Room nights sold divided by room nights available, all accommodation in Qatar.", pick: "occupancy" },
  { key: "revpar", label: "Revenue per available room", kind: "qar", up: true, additive: false, domain: "hotel", screen: "/hospitality/overview", screenName: "Hospitality Executive Dashboard", definition: "Room revenue divided by room nights available, all accommodation in Qatar.", pick: "revpar" },
  { key: "adr", label: "Average daily rate", kind: "qar", up: true, additive: false, domain: "hotel", screen: "/hospitality/overview", screenName: "Hospitality Executive Dashboard", definition: "Room revenue divided by room nights sold, all accommodation in Qatar.", pick: "adr" },
];
export const KPI_DEFS: KpiDef[] = [...AUTO, ...HOTEL];

/** Measures the design asks for that no data in the project can support yet, with what each one needs. */
export const NOT_AVAILABLE: { label: string; needs: string }[] = [
  { label: "EBITDA and net profit", needs: "Cost and profit figures from finance. The sample data holds sales and workshop income only." },
  { label: "Operating cost ratio", needs: "Operating costs from finance." },
  { label: "Hospitality revenue", needs: "The Group's own hotel results. The hotel figures here are the national market, not Alfardan's hotels." },
  { label: "Group revenue", needs: "Hospitality revenue, to add to Automotive." },
  { label: "Customer growth", needs: "An agreed definition of an active customer across both divisions." },
];

export const showKpi = (kind: KpiKind) => (v: number) =>
  kind === "money" ? millions(v) : kind === "rate" ? pct(v) : kind === "qar" ? `QAR ${Math.round(v).toLocaleString("en-US")}` : Math.round(v).toLocaleString("en-US");
/** The change between two values in the measure's own terms: points for a rate, percent for everything else. */
export const showChange = (kind: KpiKind, now: number, prev: number) => (kind === "rate" ? signedPts(now - prev) : prev ? signedPct(now / prev - 1) : "–");
/** Good, bad or flat, given which direction is better for this measure. */
export function toneOf(def: KpiDef, now: number, prev: number): "good" | "bad" | "flat" {
  const diff = now - prev, small = def.kind === "rate" ? Math.abs(diff) < 0.0005 : Math.abs(diff) < 0.005 * Math.abs(prev);
  return small ? "flat" : diff > 0 === def.up ? "good" : "bad";
}

export type Part = { label: string; now: number; prev: number; /** Share of the total's percentage change this part explains, in points (additive measures only). */ contribution: number | null };
export type Analysis = {
  def: KpiDef; months: number;
  /** First month after the period. Hotel data ends earlier than the sample data, so it has its own end. */
  endYm: number;
  now: number; prev: number;
  /** One point per month of the period, with the same month a year earlier. */
  series: { ym: number; now: number; prev: number }[];
  partName: "Brand" | "Segment"; parts: Part[];
};

/**
 * One measure over the last `months`, against the same months a year earlier, split into its parts.
 * Comparing with the same months (not the months just before) keeps Ramadan, summer and year-end out of the change.
 */
export function analyse(db: Db, real: Real, key: string, months: number): Analysis {
  const def = KPI_DEFS.find((d) => d.key === key) ?? KPI_DEFS[0];
  if (def.domain === "auto") {
    const pick = AUTO.find((d) => d.key === def.key)!.pick, end = db.endYm;
    const value = (brand: string, shift: number) => pick(kpis(db, brand, end - months - shift, end - shift));
    const now = value(ALL, 0), prev = value(ALL, 12);
    const thisYear = monthly(db, ALL, end - months, end), lastYear = monthly(db, ALL, end - months - 12, end - 12);
    const parts = db.brands.map((b) => { const n = value(b, 0), p = value(b, 12); return { label: b, now: n, prev: p, contribution: def.additive && prev ? (n - p) / prev : null }; });
    return { def, months, endYm: end, now, prev, series: thisYear.map((m, i) => ({ ym: m.ym, now: pick(m), prev: pick(lastYear[i]) })), partName: "Brand", parts: sortParts(def, parts) };
  }
  const pick = HOTEL.find((d) => d.key === def.key)!.pick;
  const all = hotelSeries(real.hotel, "Qatar"), end = all[all.length - 1].ym + 1;
  const byYm = new Map(all.map((r) => [r.ym, hotelMonth(r)[pick]]));
  const series = Array.from({ length: months }, (_, i) => end - months + i).map((ym) => ({ ym, now: byYm.get(ym) ?? 0, prev: byYm.get(ym - 12) ?? 0 }));
  const parts = HOTEL_SEGMENTS.filter((s) => s !== "Qatar").map((s) => {
    const rows = hotelSeries(real.hotel, s);
    return { label: segmentLabel(s), now: hotelPeriod(rows, end - months, end)[pick], prev: hotelPeriod(rows, end - months - 12, end - 12)[pick], contribution: null };
  });
  return { def, months, endYm: end, now: hotelPeriod(all, end - months, end)[pick], prev: hotelPeriod(all, end - months - 12, end - 12)[pick], series, partName: "Segment", parts: sortParts(def, parts) };
}

/** The measure month by month for each part (brand or segment) over the same period as `analyse`, for small charts side by side. */
export function partSeries(db: Db, real: Real, key: string, months: number): { label: string; values: number[] }[] {
  const def = KPI_DEFS.find((d) => d.key === key) ?? KPI_DEFS[0];
  if (def.domain === "auto") {
    const pick = AUTO.find((d) => d.key === def.key)!.pick, end = db.endYm;
    return db.brands.map((b) => ({ label: b, values: monthly(db, b, end - months, end).map(pick) }));
  }
  const pick = HOTEL.find((d) => d.key === def.key)!.pick, all = hotelSeries(real.hotel, "Qatar"), end = all[all.length - 1].ym + 1;
  return HOTEL_SEGMENTS.filter((s) => s !== "Qatar").map((s) => {
    const byYm = new Map(hotelSeries(real.hotel, s).map((r) => [r.ym, hotelMonth(r)[pick]]));
    return { label: segmentLabel(s), values: Array.from({ length: months }, (_, i) => byYm.get(end - months + i) ?? 0) };
  });
}

/** Largest mover first: by contribution when the parts add up, otherwise by the size of the part's own change. */
function sortParts(def: KpiDef, parts: Part[]) {
  const size = (p: Part) => Math.abs(def.additive ? p.now - p.prev : def.kind === "rate" ? p.now - p.prev : p.prev ? p.now / p.prev - 1 : 0);
  return [...parts].sort((a, b) => size(b) - size(a));
}

/** Every measure for the period, for the variance table. */
export function allKpis(db: Db, real: Real, months: number) {
  const end = db.endYm, now = kpis(db, ALL, end - months, end), prev = kpis(db, ALL, end - months - 12, end - 12);
  const all = hotelSeries(real.hotel, "Qatar"), hEnd = all[all.length - 1].ym + 1;
  const hNow = hotelPeriod(all, hEnd - months, hEnd), hPrev = hotelPeriod(all, hEnd - months - 12, hEnd - 12);
  return [
    ...AUTO.map((d) => ({ def: d as KpiDef, endYm: end, now: d.pick(now), prev: d.pick(prev) })),
    ...HOTEL.map((d) => ({ def: d as KpiDef, endYm: hEnd, now: hNow[d.pick], prev: hPrev[d.pick] })),
  ];
}

/**
 * Why Automotive revenue changed, in three steps that add up exactly to the change:
 *   cars sold   = (cars now - cars before) x average price before
 *   price       = (average price now - average price before) x cars now
 *   after-sales = workshop income now - workshop income before
 */
export function revenueDrivers(db: Db, months: number) {
  const end = db.endYm, now = kpis(db, ALL, end - months, end), prev = kpis(db, ALL, end - months - 12, end - 12);
  const priceNow = now.units ? now.revenueNew / now.units : 0, pricePrev = prev.units ? prev.revenueNew / prev.units : 0;
  const steps = [
    { label: "Number of cars sold", change: (now.units - prev.units) * pricePrev, note: `${Math.round(prev.units).toLocaleString("en-US")} to ${Math.round(now.units).toLocaleString("en-US")} cars` },
    { label: "Average price per car", change: (priceNow - pricePrev) * now.units, note: `QAR ${Math.round(pricePrev).toLocaleString("en-US")} to QAR ${Math.round(priceNow).toLocaleString("en-US")}, from discounts and the mix of models` },
    { label: "After-sales income", change: now.revenueAfter - prev.revenueAfter, note: `${millions(prev.revenueAfter)} to ${millions(now.revenueAfter)}` },
  ];
  return { start: prev.revenue, end: now.revenue, steps: steps.map((s) => ({ ...s, points: prev.revenue ? s.change / prev.revenue : 0 })) };
}

/** The finding in plain sentences, each built from the numbers on the screen. */
export function reading(a: Analysis): string[] {
  const show = showKpi(a.def.kind), change = showChange(a.def.kind, a.now, a.prev), tone = toneOf(a.def, a.now, a.prev);
  const out = [`${a.def.label} was ${show(a.now)} against ${show(a.prev)} in the same ${a.months} months a year earlier: ${tone === "flat" ? "no real change" : `${change}, ${tone === "good" ? "an improvement" : "a worsening"}`}.`];
  const moved = (p: Part) => p.now - p.prev;
  if (a.def.additive) {
    const downs = a.parts.filter((p) => moved(p) < 0), ups = a.parts.filter((p) => moved(p) > 0);
    const name = (p: Part) => `${p.label} (${signedPts(p.contribution ?? 0)})`;
    const main = a.now < a.prev ? downs : ups, against = a.now < a.prev ? ups : downs;
    if (main.length) out.push(`${main.slice(0, 2).map(name).join(" and ")} moved it most.${against.length ? ` ${against.slice(0, 2).map(name).join(" and ")} pulled the other way.` : ` Every ${a.partName.toLowerCase()} moved the same way.`}`);
  } else {
    const ranked = [...a.parts].sort((x, y) => moved(x) - moved(y)), worst = a.def.up ? ranked[0] : ranked[ranked.length - 1], best = a.def.up ? ranked[ranked.length - 1] : ranked[0];
    out.push(`The weakest ${a.partName.toLowerCase()} was ${worst.label} (${showChange(a.def.kind, worst.now, worst.prev)}) and the strongest was ${best.label} (${showChange(a.def.kind, best.now, best.prev)}). A rate is not the sum of its parts, so the parts are compared, not added.`);
  }
  return out;
}
