import { correlation } from "./exposure";
import { impact, impactEvents, measures } from "./impact";
import type { ModelFile } from "./model";
import { readTable } from "./quality";
import { ALFARDAN_MAKES, fleetShareByYear, type Real } from "./real";

// S40 Synthetic Data Validation. Two questions. Is the sample believable on its own terms (figures inside ranges a
// dealership could plausibly show)? And where a real public figure exists for the same thing, how close is the sample
// to it? The ranges are this project's judgement and are shown next to every result.

export type Belief = { check: string; expected: string; found: string; pass: boolean; rows: number };
const pc = (v: number, d = 1) => `${(v * 100).toFixed(d)}%`;

/** Believability: each figure against a range a real dealership could plausibly show. */
export function believable(): Belief[] {
  const vehicles = readTable("dim_vehicle"), visits = readTable("fact_auto_service_visit"), parts = readTable("fact_auto_parts_request"), prices = readTable("fact_auto_price_list"), stock = readTable("fact_auto_vehicle_stock"), models = readTable("dim_vehicle_model");
  const lists = new Map<string, { from: string; amount: number }[]>();
  for (const p of prices) lists.set(p.vehicle_model_key, [...(lists.get(p.vehicle_model_key) ?? []), { from: p.effective_date, amount: +p.list_price_amount }]);
  for (const l of lists.values()) l.sort((a, b) => a.from.localeCompare(b.from));
  let paid = 0, list = 0, above = 0, early = 0;
  for (const v of vehicles) {
    const steps = lists.get(v.vehicle_model_key) ?? [], at = steps.filter((s) => s.from <= v.sale_date).pop();
    if (!at) { early++; continue; }
    paid += +v.net_sales_amount; list += at.amount; if (+v.net_sales_amount > at.amount * 1.03) above++;
  }
  const off = 1 - paid / list, req = parts.reduce((t, p) => t + +p.requested_quantity, 0), ful = parts.reduce((t, p) => t + +p.fulfilled_quantity, 0), over = parts.filter((p) => +p.fulfilled_quantity > +p.requested_quantity).length;
  const sold = new Map(vehicles.map((v) => [v.vehicle_key, v.sale_date])), before = visits.filter((v) => (sold.get(v.vehicle_key) ?? "9999") > v.service_date).length;
  const warranty = visits.filter((v) => +v.warranty_visit_count > 0), late = warranty.filter((v) => { const s = sold.get(v.vehicle_key)!; return (Date.parse(v.service_date) - Date.parse(s)) / 86400000 > 365 * 3 + 62; }).length;
  const repeat = visits.filter((v) => +v.repeat_repair_count > 0).length / visits.length, stocked = new Set(stock.map((s) => s.vehicle_model_key)).size;
  const lastDay = vehicles.reduce((m, v) => (v.sale_date > m ? v.sale_date : m), ""), carYears = vehicles.reduce((t, v) => t + (Date.parse(lastDay) - Date.parse(v.sale_date)) / (365.25 * 86400000), 0), perYear = visits.length / carYears;
  return [
    { check: "Customers pay a little below list price", expected: "0% to 15% below, on average", found: `${pc(off)} below`, pass: off >= 0 && off <= 0.15, rows: vehicles.length - early },
    { check: "Almost no car sells above its list price", expected: "Under 1% of sales more than 3% above list", found: pc(above / vehicles.length, 2), pass: above / vehicles.length < 0.01, rows: vehicles.length },
    { check: "No car is sold before its model has a price", expected: "0 cars", found: `${early} cars`, pass: early === 0, rows: vehicles.length },
    { check: "No car is serviced before it is sold", expected: "0 visits", found: `${before} visits`, pass: before === 0, rows: visits.length },
    { check: "Warranty visits fall within three years of the sale", expected: "0 later than 3 years and 2 months", found: `${late} of ${warranty.length.toLocaleString("en-US")}`, pass: late === 0, rows: warranty.length },
    { check: "Workshops are never sent more parts than they asked for", expected: "0 request lines", found: `${over} lines`, pass: over === 0, rows: parts.length },
    { check: "Most requested parts are supplied", expected: "80% to 99%", found: pc(ful / req), pass: ful / req >= 0.8 && ful / req <= 0.99, rows: parts.length },
    { check: "Repeat repairs are rare", expected: "1% to 10% of visits", found: pc(repeat), pass: repeat >= 0.01 && repeat <= 0.1, rows: visits.length },
    { check: "A car is serviced about once a year or less", expected: "0.3 to 1 visit per car per year on the road", found: `${perYear.toFixed(2)} visits per car per year`, pass: perYear >= 0.3 && perYear <= 1, rows: vehicles.length },
    { check: "Every model has cars in stock", expected: `${models.length} of ${models.length} models`, found: `${stocked} of ${models.length}`, pass: stocked === models.length, rows: stock.length },
  ];
}

export type MixRow = { brand: string; sample: number; real: number; gap: number };
/** Brand mix: the sample's cars sold in these calendar years against real registered vehicles of the same model years. */
export function brandMix(real: Real, fromYear: number, toYear: number): { rows: MixRow[]; sampleCars: number; realCars: number; realShare: number; sampleShare: number | null; overlap: number } {
  const makeOf = new Map(readTable("dim_vehicle_model").map((m) => [m.vehicle_model_key, m.make])), counts = new Map<string, number>();
  for (const v of readTable("dim_vehicle")) { const y = +v.sale_date.slice(0, 4); if (y >= fromYear && y <= toYear) { const b = makeOf.get(v.vehicle_model_key)!; counts.set(b, (counts.get(b) ?? 0) + 1); } }
  const fleet = fleetShareByYear(real.fleet, fromYear, toYear), brands = [...new Set(Object.values(ALFARDAN_MAKES))];
  const realBy = new Map(brands.map((b) => [b, fleet.rows.reduce((t, r) => t + r.byBrand[b], 0)])), realCars = [...realBy.values()].reduce((t, v) => t + v, 0), sampleCars = [...counts.values()].reduce((t, v) => t + v, 0);
  const rows = brands.map((brand) => { const sample = (counts.get(brand) ?? 0) / sampleCars, r = (realBy.get(brand) ?? 0) / realCars; return { brand, sample, real: r, gap: sample - r }; }).sort((a, b) => b.real - a.real);
  // Overlap: 1 when the two mixes are identical, 0 when they share nothing (one minus half the summed gaps).
  return { rows, sampleCars, realCars, realShare: realCars / fleet.rows.reduce((t, r) => t + r.total, 0), sampleShare: null, overlap: 1 - rows.reduce((t, r) => t + Math.abs(r.gap), 0) / 2 };
}

/** The shape of a year: each calendar month's average level relative to its own year's monthly average (1 = an average month). */
export function seasonalIndex(history: number[], from: number, fromYear: number, toYear: number): number[] | null {
  const sums = Array(12).fill(0); let years = 0;
  for (let y = fromYear; y <= toYear; y++) {
    const months = Array.from({ length: 12 }, (_, m) => history[y * 12 + m - from]);
    if (months.some((v) => v == null || !Number.isFinite(v))) continue;
    const mean = months.reduce((t, v) => t + v, 0) / 12; if (!mean) continue;
    months.forEach((v, m) => (sums[m] += v / mean)); years++;
  }
  return years ? sums.map((s) => s / years) : null;
}

export type Season = { months: { month: string; sample: number; real: number }[]; sampleSwing: number; realSwing: number; correlation: number | null; fromYear: number; toYear: number; samplePeak: string; realPeak: string };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** The sample's cars sold against real car imports, by calendar month, over the full years both cover. */
export function seasonality(model: ModelFile): Season {
  const s = model.targets.car_units, r = model.targets.market_car_imports;
  const fromYear = Math.ceil(Math.max(s.historyFrom, r.historyFrom) / 12), toYear = Math.floor((Math.min(s.historyFrom + s.history.length, r.historyFrom + r.history.length)) / 12) - 1;
  const a = seasonalIndex(s.history, s.historyFrom, fromYear, toYear)!, b = seasonalIndex(r.history, r.historyFrom, fromYear, toYear)!;
  const peak = (xs: number[]) => MONTHS[xs.indexOf(Math.max(...xs))];
  const swing = (xs: number[]) => Math.max(...xs) - Math.min(...xs);
  return { months: MONTHS.map((month, i) => ({ month, sample: a[i], real: b[i] })), sampleSwing: swing(a), realSwing: swing(b), correlation: correlation(a, b), fromYear, toYear, samplePeak: peak(a), realPeak: peak(b) };
}

export type Compare = { what: string; sample: string; real: string; source: string; verdict: "Close" | "Different" | "Not comparable"; why: string };
/** Every place the sample can be set against a real public figure. */
export function comparisons(model: ModelFile, real: Real, fromYear: number, toYear: number): Compare[] {
  const mix = brandMix(real, fromYear, toYear), season = seasonality(model);
  const market = readTable("fact_market_month"), year = toYear + 1, sold = readTable("dim_vehicle").filter((v) => v.sale_date.startsWith(String(year))).length, total = market.filter((m) => m.month_start.startsWith(String(year))).reduce((t, m) => t + +m.market_units, 0);
  const sampleShare = total ? sold / total : 0;
  const yearSum = (h: number[], from: number, y: number) => { let t = 0; for (let m = 0; m < 12; m++) { const v = h[y * 12 + m - from]; if (v == null) return null; t += v; } return t; };
  const su = model.targets.car_units, im = model.targets.market_car_imports;
  const ch = (h: number[], from: number) => { const a = yearSum(h, from, toYear + 1), b = yearSum(h, from, toYear); return a && b ? a / b - 1 : null; };
  const sChange = ch(su.history, su.historyFrom), rChange = ch(im.history, im.historyFrom);
  const events = impactEvents(model), ms = measures(model, real), war = events.find((e) => e.key === "war");
  const sWar = war ? impact(ms.find((m) => m.key === "car_units")!, war, events) : null, rWar = war ? impact(ms.find((m) => m.key === "market_car_imports")!, war, events) : null;
  const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v * 100).toFixed(1)}%`;
  const out: Compare[] = [
    { what: `Brand mix among the seven brands, ${fromYear} to ${toYear}`, sample: `${pc(mix.overlap, 0)} overlap`, real: "100% would be identical", source: "Ministry of Interior registrations by model year", verdict: mix.overlap >= 0.85 ? "Close" : "Different", why: "The sample's brand levels were set by hand, not from registrations. Registrations also count only personally owned cars." },
    { what: `Share of the market taken by the seven brands`, sample: `${pc(sampleShare)} of ${year} sales`, real: `${pc(mix.realShare)} of model years ${fromYear} to ${toYear}`, source: "Ministry of Interior registrations by model year", verdict: Math.abs(sampleShare - mix.realShare) <= 0.02 ? "Close" : "Different", why: "The sample was tuned to this figure, so a close match shows the tuning worked, not that the sample is independent evidence." },
    { what: `Shape of the year, ${season.fromYear} to ${season.toYear}`, sample: `${pc(season.sampleSwing, 0)} between weakest and strongest month`, real: `${pc(season.realSwing, 0)} between weakest and strongest month`, source: "Customs car imports by month", verdict: (season.correlation ?? 0) >= 0.5 && season.sampleSwing >= 0.5 * season.realSwing ? "Close" : "Different", why: "The generator adds no seasonal pattern to sales, only random variation and the market level, so the sample year is almost flat while the real one is not." },
  ];
  out.push(sChange !== null && rChange !== null
    ? { what: `Change from ${toYear} to ${toYear + 1}`, sample: signed(sChange), real: signed(rChange), source: "Customs car imports by month", verdict: Math.sign(sChange) === Math.sign(rChange) && Math.abs(sChange - rChange) <= 0.1 ? "Close" : "Different", why: "Sales in the sample follow the published new-vehicle totals; imports are a different measure of the same market." }
    : { what: `Change from ${toYear} to ${toYear + 1}`, sample: sChange === null ? "–" : signed(sChange), real: "–", source: "Customs car imports by month", verdict: "Not comparable", why: "The two series do not both cover those two full years." });
  if (sWar && rWar) out.push({ what: "Response to the 2026 regional war", sample: `${signed(sWar.effect)}${sWar.clear ? ", clear" : ", within usual swing"}`, real: `${signed(rWar.effect)}${rWar.clear ? ", clear" : ", within usual swing"}${rWar.covered < rWar.length ? `, first ${rWar.covered} of ${rWar.length} months` : ""}`, source: "Customs car imports by month", verdict: rWar.covered < rWar.length ? "Not comparable" : Math.sign(sWar.effect) === Math.sign(rWar.effect) ? "Close" : "Different", why: "The public series ends before the event does, so the real response is not known yet." });
  return out;
}
