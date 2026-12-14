// Calculations for the Automotive screens added after the first four: forecasting, stock, parts, warranty, customers.
import type { Db } from "./types";
import { ALL, MIN_AGE_MONTHS, WARRANTY_MONTHS } from "./metrics";

const match = (brand: string, filter: string) => filter === ALL || brand === filter;
const ratio = (a: number, b: number) => (b === 0 ? 0 : a / b);
const mean = (xs: number[]) => (xs.length === 0 ? 0 : xs.reduce((t, x) => t + x, 0) / xs.length);

// ---------- Sales forecasting ----------

/** Cars sold per month from `fromYm` (inclusive) to `toYm` (exclusive). */
export function monthlyUnits(db: Db, brand: string, fromYm: number, toYm: number): number[] {
  const out = new Array(Math.max(0, toYm - fromYm)).fill(0);
  for (const v of db.vehicles) if (match(v.brand, brand) && v.saleYm >= fromYm && v.saleYm < toYm) out[v.saleYm - fromYm]++;
  return out;
}

export type Forecast = { values: number[]; growth: number; seasonal: number[] };

/**
 * Seasonal forecast, kept simple enough to check by hand:
 *   level    = average of the last 12 months
 *   growth   = half of the change between the last 12 months and the 12 before (damped, capped at 20% either way)
 *   seasonal = each calendar month's usual share of its year, averaged over up to three full years
 *   forecast = level x growth carried forward x seasonal
 * With fewer than 24 months there is no growth or seasonal term, so the forecast is the recent average.
 */
export function forecastSeries(history: number[], horizon = 12): Forecast {
  const n = history.length;
  const last = history.slice(-12), level = mean(last);
  if (n < 24) return { values: new Array(horizon).fill(level), growth: 0, seasonal: new Array(12).fill(1) };
  const prevLevel = mean(history.slice(-24, -12));
  const growth = prevLevel === 0 ? 0 : Math.max(-0.2, Math.min(0.2, (level / prevLevel - 1) * 0.5));
  const years = Math.min(3, Math.floor(n / 12));
  const seasonal = new Array(12).fill(0);
  for (let y = 0; y < years; y++) {
    const year = history.slice(n - 12 * (y + 1), n - 12 * y), m = mean(year) || 1;
    year.forEach((v, i) => (seasonal[i] += v / m / years));
  }
  // `seasonal[i]` lines up with the month i steps after the end of history, since whole years were sliced back from the end.
  const values = Array.from({ length: horizon }, (_, h) => level * (1 + growth) ** ((h + 6.5) / 12) * seasonal[h % 12]);
  return { values, growth, seasonal };
}

/** Mean absolute percentage error when the last 12 known months are forecast from the months before them. */
export function backtestError(history: number[]): number | null {
  if (history.length < 36) return null;
  const actual = history.slice(-12), predicted = forecastSeries(history.slice(0, -12), 12).values;
  const errors = actual.map((a, i) => (a === 0 ? 0 : Math.abs(predicted[i] - a) / a));
  return mean(errors);
}

export type Scenario = "baseline" | "disruption" | "recovery";
export const SCENARIOS: Record<Scenario, { label: string; note: string; factor: (h: number) => number }> = {
  baseline: { label: "Baseline", note: "The recent trend continues.", factor: () => 1 },
  // Assumed shapes, not fitted to anything: a shock that bottoms out after three months and is half recovered by month twelve.
  disruption: { label: "Disruption", note: "Assumes a regional shock: sales fall to 18% below baseline within three months, hold until month nine, then recover half of the loss.", factor: (h) => (h < 3 ? 1 - 0.06 * (h + 1) : h < 9 ? 0.82 : 0.82 + 0.03 * (h - 8)) },
  recovery: { label: "Recovery", note: "Assumes demand returns steadily: 10% above baseline by month twelve.", factor: (h) => 1 + (0.1 * (h + 1)) / 12 },
};

/** Forecast with a range that widens with distance, sized by the backtest error. */
export function forecastWithRange(history: number[], scenario: Scenario, horizon = 12) {
  const f = forecastSeries(history, horizon), error = backtestError(history) ?? 0.15;
  return {
    ...f, error,
    points: f.values.map((v, h) => {
      const value = v * SCENARIOS[scenario].factor(h), spread = error * (0.6 + (0.8 * (h + 1)) / horizon);
      return { value, low: value * (1 - spread), high: value * (1 + spread) };
    }),
  };
}

// ---------- Vehicle stock ----------

export const AGE_BUCKETS: { label: string; from: number; to: number }[] = [
  { label: "0-15", from: 0, to: 15 }, { label: "16-30", from: 16, to: 30 }, { label: "31-60", from: 31, to: 60 },
  { label: "61-90", from: 61, to: 90 }, { label: "91-180", from: 91, to: 180 }, { label: "181+", from: 181, to: Infinity },
];
/** Stock older than this is "aged": it ties up cash and usually needs a price action. */
export const AGED_DAYS = 90;

export type StockRow = { modelKey: number; model: string; brand: string; electric: boolean; units: number; buckets: number[]; value: number; avgAge: number; aged: number; agedValue: number; monthlySales: number; daysOfSupply: number | null };

/** Unsold cars per model by age, with days of supply at the last three months' selling rate. */
export function stockAging(db: Db, brand: string): StockRow[] {
  const end = db.endYm;
  return db.models.filter((m) => m.alfardan && match(m.brand, brand)).map((m) => {
    const cars = db.stock.filter((s) => s.modelKey === m.key);
    const ages = cars.map((s) => db.asOfDay - s.arrivalDay);
    const sold = db.vehicles.filter((v) => v.modelKey === m.key && v.saleYm >= end - 3 && v.saleYm < end).length;
    const monthlySales = sold / 3;
    const agedCars = cars.filter((_, i) => ages[i] > AGED_DAYS);
    return {
      modelKey: m.key, model: m.name, brand: m.brand, electric: m.electric, units: cars.length,
      buckets: AGE_BUCKETS.map((b) => ages.filter((a) => a >= b.from && a <= b.to).length),
      value: cars.reduce((t, s) => t + s.price, 0), avgAge: mean(ages),
      aged: agedCars.length, agedValue: agedCars.reduce((t, s) => t + s.price, 0),
      monthlySales, daysOfSupply: monthlySales === 0 ? null : (cars.length / monthlySales) * 30,
    };
  });
}

/** The oldest unsold cars, for a price or transfer decision. */
export function oldestStock(db: Db, brand: string, limit = 15) {
  const name = new Map(db.models.map((m) => [m.key, m.name]));
  return db.stock.filter((s) => match(s.brand, brand)).map((s) => ({ ...s, model: name.get(s.modelKey) ?? "", age: db.asOfDay - s.arrivalDay }))
    .sort((a, b) => b.age - a.age || a.key - b.key).slice(0, limit);
}

// ---------- Spare parts ----------

export type PartsGroup = { label: string; requested: number; fulfilled: number; short: number; rate: number };
const group = (label: string): PartsGroup => ({ label, requested: 0, fulfilled: 0, short: 0, rate: 0 });
const close = (g: PartsGroup) => { g.short = g.requested - g.fulfilled; g.rate = ratio(g.fulfilled, g.requested); return g; };

/** Parts requested and supplied for a period, cut by brand, service centre, part category and month. */
export function partsBreakdown(db: Db, brand: string, fromYm: number, toYm: number) {
  const centre = new Map(db.locations.map((l) => [l.key, l.name]));
  const total = group("All"), byBrand = new Map<string, PartsGroup>(), byCentre = new Map<string, PartsGroup>(), byCategory = new Map<string, PartsGroup>(), byMonth = new Map<number, PartsGroup>();
  const add = <K,>(map: Map<K, PartsGroup>, key: K, label: string, req: number, ful: number) => {
    const g = map.get(key) ?? group(label); g.requested += req; g.fulfilled += ful; map.set(key, g);
  };
  for (const p of db.parts) {
    if (!match(p.brand, brand) || p.ym < fromYm || p.ym >= toYm) continue;
    total.requested += p.requested; total.fulfilled += p.fulfilled;
    add(byBrand, p.brand, p.brand, p.requested, p.fulfilled);
    add(byCentre, centre.get(p.locationKey) ?? "Unknown", centre.get(p.locationKey) ?? "Unknown", p.requested, p.fulfilled);
    add(byCategory, p.category || "Uncategorised", p.category || "Uncategorised", p.requested, p.fulfilled);
    add(byMonth, p.ym, String(p.ym), p.requested, p.fulfilled);
  }
  const worstFirst = (m: Map<string, PartsGroup>) => [...m.values()].map(close).sort((a, b) => a.rate - b.rate);
  return {
    total: close(total), byBrand: worstFirst(byBrand), byCentre: worstFirst(byCentre), byCategory: worstFirst(byCategory),
    monthly: [...byMonth.entries()].sort((a, b) => a[0] - b[0]).map(([ym, g]) => ({ ym, ...close(g) })),
  };
}

// ---------- Warranty ----------

/** Last month a car is still under warranty. */
export const warrantyEndYm = (saleYm: number) => saleYm + WARRANTY_MONTHS;

export type WarrantyOutreach = { customerRef: string; model: string; brand: string; endsYm: number; lastVisitYm: number | null };

/**
 * Cars under warranty at `endYm`, how many leave it soon, and how many of those look likely to go elsewhere:
 * old enough to be due a service but with no visit in the last 12 months.
 */
export function warrantySummary(db: Db, brand: string, endYm: number) {
  const modelName = new Map(db.models.map((m) => [m.key, m.name]));
  const months = Array.from({ length: 12 }, (_, i) => ({ ym: endYm + i, leaving: 0, atRisk: 0 }));
  const perModel = new Map<number, { modelKey: number; model: string; inWarranty: number; leaving3: number; visits: number; repeats: number; value: number }>();
  const row = (key: number) => { let r = perModel.get(key); if (!r) { r = { modelKey: key, model: modelName.get(key) ?? "", inWarranty: 0, leaving3: 0, visits: 0, repeats: 0, value: 0 }; perModel.set(key, r); } return r; };
  const modelOf = new Map<number, number>();
  const outreach: WarrantyOutreach[] = [];
  let inWarranty = 0, leaving3 = 0, leaving6 = 0, leaving12 = 0, atRisk3 = 0;
  for (const v of db.vehicles) {
    modelOf.set(v.key, v.modelKey);
    if (!match(v.brand, brand)) continue;
    const ends = warrantyEndYm(v.saleYm);
    if (ends < endYm) continue;                                // already out of warranty
    inWarranty++; row(v.modelKey).inWarranty++;
    const offset = ends - endYm;
    if (offset >= 12) continue;
    const visits = db.visitsByVehicle.get(v.key) ?? [];
    const came = visits.some((ym) => ym >= endYm - 12 && ym < endYm);
    const risky = endYm - v.saleYm >= MIN_AGE_MONTHS && !came;
    months[offset].leaving++; if (risky) months[offset].atRisk++;
    leaving12++; if (offset < 6) leaving6++;
    if (offset < 3) {
      leaving3++; row(v.modelKey).leaving3++;
      if (risky) { atRisk3++; outreach.push({ customerRef: v.customerRef, model: modelName.get(v.modelKey) ?? "", brand: v.brand, endsYm: ends, lastVisitYm: visits.length ? Math.max(...visits) : null }); }
    }
  }
  let visits12 = 0, repeats12 = 0, value12 = 0;
  for (const s of db.visits) {
    if (!s.inWarranty || !match(s.brand, brand) || s.ym < endYm - 12 || s.ym >= endYm) continue;
    visits12++; value12 += s.amount; if (s.repeat) repeats12++;
    const r = row(modelOf.get(s.vehicleKey) ?? 0); r.visits++; r.value += s.amount; if (s.repeat) r.repeats++;
  }
  return {
    inWarranty, leaving3, leaving6, leaving12, atRisk3, months, visits12, value12, repeatRate: ratio(repeats12, visits12),
    byModel: [...perModel.values()].filter((r) => r.model).map((r) => ({ ...r, repeatRate: ratio(r.repeats, r.visits) })).sort((a, b) => b.leaving3 - a.leaving3),
    outreach: outreach.sort((a, b) => a.endsYm - b.endsYm || a.customerRef.localeCompare(b.customerRef)),
  };
}

// ---------- Customer 360 ----------

export type CustomerStatus = "New" | "Active" | "At risk" | "Lost";
export type Customer = {
  ref: string; brand: string; cars: { key: number; model: string; saleYm: number; price: number; locationKey: number }[];
  visits: { ym: number; amount: number; inWarranty: boolean; repeat: boolean }[];
  purchase: number; service: number; lastVisitYm: number | null; firstSaleYm: number;
};

const books = new WeakMap<Db, Map<string, Customer>>();
/** Every customer with their cars and visits, built once per database. */
export function customerBook(db: Db): Map<string, Customer> {
  const cached = books.get(db); if (cached) return cached;
  const modelName = new Map(db.models.map((m) => [m.key, m.name]));
  const book = new Map<string, Customer>(), owner = new Map<number, Customer>();
  for (const v of db.vehicles) {
    let c = book.get(v.customerRef);
    if (!c) { c = { ref: v.customerRef, brand: v.brand, cars: [], visits: [], purchase: 0, service: 0, lastVisitYm: null, firstSaleYm: v.saleYm }; book.set(v.customerRef, c); }
    c.cars.push({ key: v.key, model: modelName.get(v.modelKey) ?? "", saleYm: v.saleYm, price: v.price, locationKey: v.locationKey });
    c.purchase += v.price; c.firstSaleYm = Math.min(c.firstSaleYm, v.saleYm); owner.set(v.key, c);
  }
  for (const s of db.visits) {
    const c = owner.get(s.vehicleKey); if (!c) continue;
    c.visits.push({ ym: s.ym, amount: s.amount, inWarranty: s.inWarranty, repeat: s.repeat });
    c.service += s.amount; c.lastVisitYm = Math.max(c.lastVisitYm ?? 0, s.ym);
  }
  for (const c of book.values()) c.visits.sort((a, b) => b.ym - a.ym);
  books.set(db, book);
  return book;
}

/** New: too recent to be due a service. Active: seen in the last 12 months. At risk: 13 to 24 months silent. Lost: longer. */
export function customerStatus(c: Customer, endYm: number): CustomerStatus {
  const newest = Math.max(...c.cars.map((car) => car.saleYm));
  const since = endYm - Math.max(c.lastVisitYm ?? 0, newest);
  if (c.lastVisitYm === null && endYm - newest < MIN_AGE_MONTHS) return "New";
  return since <= 12 ? "Active" : since <= 24 ? "At risk" : "Lost";
}

export const STATUSES: CustomerStatus[] = ["New", "Active", "At risk", "Lost"];

/** Customer counts and money by status. `perYear` is service income per year of ownership, the growth output in the framework. */
export function customerSegments(db: Db, brand: string, endYm: number) {
  const rows = STATUSES.map((status) => ({ status, customers: 0, purchase: 0, service: 0, years: 0 }));
  for (const c of customerBook(db).values()) {
    if (!match(c.brand, brand)) continue;
    const r = rows[STATUSES.indexOf(customerStatus(c, endYm))];
    r.customers++; r.purchase += c.purchase; r.service += c.service; r.years += (endYm - c.firstSaleYm) / 12;
  }
  return rows.map((r) => ({ ...r, lifetime: ratio(r.purchase + r.service, r.customers), servicePerYear: ratio(r.service, r.years) }));
}

/** Customers matching a status and a reference search, highest service spend first. */
export function customerList(db: Db, brand: string, endYm: number, status: CustomerStatus | "All", search: string, limit = 25) {
  const q = search.trim().toUpperCase();
  const all = [...customerBook(db).values()].filter((c) => match(c.brand, brand) && (!q || c.ref.includes(q)))
    .map((c) => ({ customer: c, status: customerStatus(c, endYm) })).filter((x) => status === "All" || x.status === status);
  all.sort((a, b) => b.customer.service - a.customer.service || a.customer.ref.localeCompare(b.customer.ref));
  return { total: all.length, rows: all.slice(0, limit) };
}

// ---------- Extra views: season grid, revenue bridge, cohorts, parts matrix, status mix ----------

/** Cars sold in each calendar month of the last `years` calendar years. `null` marks months outside the data. */
export function seasonGrid(db: Db, brand: string, years = 5) {
  const lastYear = Math.floor((db.endYm - 1) / 12), firstYm = Math.min(...db.vehicles.map((v) => v.saleYm));
  const rows = Array.from({ length: years }, (_, i) => ({ year: lastYear - years + 1 + i, months: new Array<number | null>(12).fill(null) }));
  for (const r of rows) for (let m = 0; m < 12; m++) { const ym = r.year * 12 + m; if (ym >= firstYm && ym < db.endYm) r.months[m] = 0; }
  for (const v of db.vehicles) {
    if (!match(v.brand, brand)) continue;
    const r = rows[Math.floor(v.saleYm / 12) - rows[0].year];
    if (r && r.months[v.saleYm % 12] !== null) (r.months[v.saleYm % 12] as number)++;
  }
  return rows.filter((r) => r.months.some((m) => m !== null));
}

/**
 * Revenue in one period against the period before, split into what moved it.
 * With all brands shown the steps are brands; with one brand they are new cars and after-sales.
 */
export function revenueBridge(db: Db, brand: string, fromYm: number, toYm: number) {
  const len = toYm - fromYm;
  const money = (b: string, a: number, z: number) => {
    let cars = 0, service = 0;
    for (const v of db.vehicles) if (match(v.brand, b) && v.saleYm >= a && v.saleYm < z) cars += v.price;
    for (const s of db.visits) if (match(s.brand, b) && s.ym >= a && s.ym < z) service += s.amount;
    return { cars, service };
  };
  const now = money(brand, fromYm, toYm), before = money(brand, fromYm - len, fromYm);
  const steps = brand === ALL
    ? db.brands.map((b) => { const n = money(b, fromYm, toYm), p = money(b, fromYm - len, fromYm); return { label: b, change: n.cars + n.service - p.cars - p.service }; })
    : [{ label: "New cars", change: now.cars - before.cars }, { label: "After-sales", change: now.service - before.service }];
  return { start: before.cars + before.service, end: now.cars + now.service, steps: steps.sort((a, b) => b.change - a.change) };
}

/**
 * Service retention by cohort: cars grouped by the calendar year they were sold, and for each yearly service
 * the share that came for it. A visit counts towards service N if it falls within six months either side of
 * the Nth anniversary of the sale. A cell is `null` until that window has closed for every car in the cohort.
 */
export function retentionCohorts(db: Db, brand: string, endYm: number, maxYears = 5) {
  const cohorts = new Map<number, { year: number; cars: number; came: number[]; lastSaleYm: number }>();
  for (const v of db.vehicles) {
    if (!match(v.brand, brand) || v.saleYm >= endYm) continue;
    const year = Math.floor(v.saleYm / 12);
    let c = cohorts.get(year);
    if (!c) { c = { year, cars: 0, came: new Array(maxYears).fill(0), lastSaleYm: v.saleYm }; cohorts.set(year, c); }
    c.cars++; c.lastSaleYm = Math.max(c.lastSaleYm, v.saleYm);
    const seen = new Set((db.visitsByVehicle.get(v.key) ?? []).map((ym) => Math.floor((ym - v.saleYm + 6) / 12) - 1));
    for (let k = 0; k < maxYears; k++) if (seen.has(k)) c.came[k]++;
  }
  return [...cohorts.values()].sort((a, b) => a.year - b.year).map((c) => ({
    year: c.year, cars: c.cars,
    rates: c.came.map((n, k) => (c.lastSaleYm + 12 * (k + 1) + 6 <= endYm ? ratio(n, c.cars) : null)),
  }));
}

/** Parts availability for every service centre and part category pair. `null` where nothing was requested. */
export function partsMatrix(db: Db, brand: string, fromYm: number, toYm: number) {
  const centreName = new Map(db.locations.map((l) => [l.key, l.name]));
  const cells = new Map<string, { requested: number; fulfilled: number }>();
  const centres = new Set<string>(), categories = new Set<string>();
  for (const p of db.parts) {
    if (!match(p.brand, brand) || p.ym < fromYm || p.ym >= toYm) continue;
    const centre = centreName.get(p.locationKey) ?? "Unknown", category = p.category || "Uncategorised", key = `${centre}|${category}`;
    centres.add(centre); categories.add(category);
    const c = cells.get(key) ?? { requested: 0, fulfilled: 0 }; c.requested += p.requested; c.fulfilled += p.fulfilled; cells.set(key, c);
  }
  const cols = [...categories].sort();
  return {
    categories: cols,
    rows: [...centres].sort().map((centre) => ({
      centre,
      cells: cols.map((category) => { const c = cells.get(`${centre}|${category}`); return c && c.requested > 0 ? { ...c, rate: c.fulfilled / c.requested } : null; }),
    })),
  };
}

/** Customers of each brand by status, in the order of `STATUSES`. */
export function statusByBrand(db: Db, endYm: number) {
  const rows = new Map(db.brands.map((b) => [b, { brand: b, counts: STATUSES.map(() => 0), total: 0 }]));
  for (const c of customerBook(db).values()) {
    const r = rows.get(c.brand); if (!r) continue;
    r.counts[STATUSES.indexOf(customerStatus(c, endYm))]++; r.total++;
  }
  return [...rows.values()].filter((r) => r.total > 0);
}

// ---------- Showcase views: revenue outlook and customer flow ----------

/** Revenue (cars sold plus workshop income) per month from `fromYm` (inclusive) to `toYm` (exclusive). */
export function monthlyRevenue(db: Db, brand: string, fromYm: number, toYm: number): number[] {
  const out = new Array(Math.max(0, toYm - fromYm)).fill(0);
  for (const v of db.vehicles) if (match(v.brand, brand) && v.saleYm >= fromYm && v.saleYm < toYm) out[v.saleYm - fromYm] += v.price;
  for (const s of db.visits) if (match(s.brand, brand) && s.ym >= fromYm && s.ym < toYm) out[s.ym - fromYm] += s.amount;
  return out;
}

/** The last `shown` months of revenue and a forecast for the next `horizon`, using the same method as the sales forecast. */
export function revenueOutlook(db: Db, brand: string, shown = 24, horizon = 6) {
  const end = db.endYm, firstYm = Math.min(...db.vehicles.map((v) => v.saleYm));
  const history = monthlyRevenue(db, brand, Math.max(firstYm, end - 72), end), f = forecastWithRange(history, "baseline", horizon);
  const actual = history.slice(-shown);
  return {
    actual: actual.map((value, i) => ({ ym: end - actual.length + i, value })),
    forecast: f.points.map((p, h) => ({ ym: end + h, ...p })),
    error: f.error, growth: f.growth,
  };
}

export const WARRANTY_STATES = ["In warranty", "Out of warranty"] as const;

/**
 * Where customers are: brand, then whether their newest car is still under warranty, then their status.
 * Each list of links adds up to the same number of customers.
 */
export function customerFlow(db: Db, brand: string, endYm: number) {
  const first = new Map<string, number>(), second = new Map<string, number>();
  let total = 0;
  for (const c of customerBook(db).values()) {
    if (!match(c.brand, brand)) continue;
    const newest = Math.max(...c.cars.map((car) => car.saleYm));
    const state = WARRANTY_STATES[warrantyEndYm(newest) >= endYm ? 0 : 1], status = customerStatus(c, endYm);
    first.set(`${c.brand}|${state}`, (first.get(`${c.brand}|${state}`) ?? 0) + 1);
    second.set(`${state}|${status}`, (second.get(`${state}|${status}`) ?? 0) + 1);
    total++;
  }
  const links = (m: Map<string, number>) => [...m.entries()].map(([k, value]) => { const [source, target] = k.split("|"); return { source, target, value }; });
  return { total, first: links(first), second: links(second) };
}
