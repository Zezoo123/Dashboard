import type { Db } from "./types";

export const ALL = "All";
export const WARRANTY_MONTHS = 36;
/** A car joins the "due for service" pool once it is this old, so its first yearly service has had time to happen. */
export const MIN_AGE_MONTHS = 14;

const match = (brand: string, filter: string) => filter === ALL || brand === filter;
const ratio = (a: number, b: number) => (b === 0 ? 0 : a / b);

export type Retention = { due: number; retained: number; rate: number; dueW: number; retainedW: number; rateW: number; dueO: number; retainedO: number; rateO: number };

/**
 * Service retention at the end of a period: of the cars old enough to be due a service,
 * the share that visited an Alfardan workshop in the 12 months before `endYm`.
 */
export function retentionAt(db: Db, brand: string, endYm: number): Retention {
  let dueW = 0, retainedW = 0, dueO = 0, retainedO = 0;
  for (const v of db.vehicles) {
    if (!match(v.brand, brand)) continue;
    const age = endYm - v.saleYm;
    if (age < MIN_AGE_MONTHS) continue;
    const came = (db.visitsByVehicle.get(v.key) ?? []).some((ym) => ym >= endYm - 12 && ym < endYm);
    if (age <= WARRANTY_MONTHS + 2) { dueW++; if (came) retainedW++; } else { dueO++; if (came) retainedO++; }
  }
  const due = dueW + dueO, retained = retainedW + retainedO;
  return { due, retained, rate: ratio(retained, due), dueW, retainedW, rateW: ratio(retainedW, dueW), dueO, retainedO, rateO: ratio(retainedO, dueO) };
}

export type Kpis = { units: number; marketUnits: number; share: number; revenueNew: number; revenueAfter: number; revenue: number; retention: number; retentionW: number; retentionO: number; parts: number; repeat: number; visits: number };

/** The five dashboard metrics for months from `fromYm` (inclusive) to `toYm` (exclusive). */
export function kpis(db: Db, brand: string, fromYm: number, toYm: number): Kpis {
  let units = 0, revenueNew = 0, revenueAfter = 0, visits = 0, repeats = 0, requested = 0, fulfilled = 0, marketUnits = 0;
  for (const v of db.vehicles) if (match(v.brand, brand) && v.saleYm >= fromYm && v.saleYm < toYm) { units++; revenueNew += v.price; }
  for (const s of db.visits) if (match(s.brand, brand) && s.ym >= fromYm && s.ym < toYm) { visits++; revenueAfter += s.amount; if (s.repeat) repeats++; }
  for (const p of db.parts) if (match(p.brand, brand) && p.ym >= fromYm && p.ym < toYm) { requested += p.requested; fulfilled += p.fulfilled; }
  for (let ym = fromYm; ym < toYm; ym++) marketUnits += db.market.get(ym) ?? 0;
  const r = retentionAt(db, brand, toYm);
  return { units, marketUnits, share: ratio(units, marketUnits), revenueNew, revenueAfter, revenue: revenueNew + revenueAfter, retention: r.rate, retentionW: r.rateW, retentionO: r.rateO, parts: ratio(fulfilled, requested), repeat: ratio(repeats, visits), visits };
}

/** One point per month, for trend lines. Retention is the trailing 12 months to the end of each month. */
export function monthly(db: Db, brand: string, fromYm: number, toYm: number) {
  const out: (Kpis & { ym: number })[] = [];
  for (let ym = fromYm; ym < toYm; ym++) out.push({ ym, ...kpis(db, brand, ym, ym + 1) });
  return out;
}

/** Retention by years of ownership, at `endYm`. */
export function retentionByAge(db: Db, brand: string, endYm: number) {
  const buckets = [2, 3, 4, 5, 6].map((year) => ({ label: `Year ${year}`, inWarranty: year <= 3, due: 0, retained: 0, rate: 0 }));
  buckets[buckets.length - 1].label = "Year 6+";
  for (const v of db.vehicles) {
    if (!match(v.brand, brand)) continue;
    const age = endYm - v.saleYm;
    if (age < MIN_AGE_MONTHS) continue;
    const b = buckets[Math.min(buckets.length - 1, Math.max(0, Math.floor((age - 2) / 12) - 1))];
    b.due++;
    if ((db.visitsByVehicle.get(v.key) ?? []).some((ym) => ym >= endYm - 12 && ym < endYm)) b.retained++;
  }
  buckets.forEach((b) => (b.rate = ratio(b.retained, b.due)));
  return buckets;
}

export type Overdue = { customerRef: string; brand: string; model: string; saleYear: number; inWarranty: boolean; lastVisitYm: number | null; monthsOverdue: number };

/** Customers whose car is due a service and has not been in for more than 12 months. Capped at two years overdue. */
export function overdue(db: Db, brand: string, endYm: number): Overdue[] {
  const modelName = new Map(db.models.map((m) => [m.key, m.name]));
  const out: Overdue[] = [];
  for (const v of db.vehicles) {
    if (!match(v.brand, brand)) continue;
    const age = endYm - v.saleYm;
    if (age < MIN_AGE_MONTHS) continue;
    const visits = db.visitsByVehicle.get(v.key) ?? [];
    const last = visits.length ? Math.max(...visits) : null;
    const since = endYm - (last ?? v.saleYm);
    if (since <= 12 || since > 36) continue;
    out.push({ customerRef: v.customerRef, brand: v.brand, model: modelName.get(v.modelKey) ?? "", saleYear: Math.floor(v.saleYm / 12), inWarranty: age <= WARRANTY_MONTHS, lastVisitYm: last, monthsOverdue: since - 12 });
  }
  return out.sort((a, b) => b.monthsOverdue - a.monthsOverdue || a.customerRef.localeCompare(b.customerRef));
}

/** List price in force for a model in a given month, or null before the model's first price. */
export function listPriceAt(db: Db, modelKey: number, ym: number): number | null {
  let price: number | null = null;
  for (const p of db.prices) if (p.modelKey === modelKey && p.ym <= ym) price = p.amount;
  return price;
}

export type PricePoint = { ym: number; list: number | null; achieved: number | null; units: number; discount: number | null };

/**
 * One point per month: the list price in force and the average price actually paid.
 * Discount is the share below list (positive means customers paid less than list).
 */
export function priceHistory(db: Db, modelKey: number, fromYm: number, toYm: number): PricePoint[] {
  const sums = new Map<number, { total: number; n: number }>();
  for (const v of db.vehicles) {
    if (v.modelKey !== modelKey || v.saleYm < fromYm || v.saleYm >= toYm) continue;
    const s = sums.get(v.saleYm) ?? { total: 0, n: 0 };
    s.total += v.price; s.n++; sums.set(v.saleYm, s);
  }
  const out: PricePoint[] = [];
  for (let ym = fromYm; ym < toYm; ym++) {
    const list = listPriceAt(db, modelKey, ym), s = sums.get(ym);
    const achieved = s ? s.total / s.n : null;
    out.push({ ym, list, achieved, units: s?.n ?? 0, discount: list && achieved !== null ? 1 - achieved / list : null });
  }
  return out;
}

export type PriceChange = { modelKey: number; model: string; brand: string; ym: number; from: number | null; to: number; change: number | null; reason: string };

/** Every list-price change, newest first. The first price of a model has no `from`. */
export function priceChanges(db: Db, brand: string, modelKey?: number): PriceChange[] {
  const byKey = new Map(db.models.map((m) => [m.key, m]));
  const last = new Map<number, number>();
  const out: PriceChange[] = [];
  for (const p of db.prices) {
    const m = byKey.get(p.modelKey);
    if (!m || !m.alfardan || !match(m.brand, brand) || (modelKey !== undefined && p.modelKey !== modelKey)) { if (m) last.set(p.modelKey, p.amount); continue; }
    const from = last.get(p.modelKey) ?? null;
    out.push({ modelKey: m.key, model: m.name, brand: m.brand, ym: p.ym, from, to: p.amount, change: from ? (p.amount - from) / from : null, reason: p.reason });
    last.set(p.modelKey, p.amount);
  }
  return out.reverse();
}

export type PriceSummary = { modelKey: number; model: string; brand: string; electric: boolean; list: number; change1y: number | null; change3y: number | null; discountNow: number | null; discountBefore: number | null; lastChange: PriceChange | null; trail: number[] };

const avgDiscount = (points: PricePoint[]) => {
  let paid = 0, list = 0;
  for (const p of points) if (p.list && p.achieved !== null) { paid += p.achieved * p.units; list += p.list * p.units; }
  return list === 0 ? null : 1 - paid / list;
};

/** Latest list price of each model, how far it has moved, and how much discount customers got (sales-weighted). */
export function priceSummary(db: Db, brand: string, endYm: number, months = 6): PriceSummary[] {
  return db.models.filter((m) => m.alfardan && match(m.brand, brand)).map((m) => {
    const now = listPriceAt(db, m.key, endYm - 1) ?? 0;
    const y1 = listPriceAt(db, m.key, endYm - 13), y3 = listPriceAt(db, m.key, endYm - 37);
    const recent = priceHistory(db, m.key, endYm - months, endYm), earlier = priceHistory(db, m.key, endYm - 12 - months, endYm - 12);
    const changes = priceChanges(db, ALL, m.key);
    const trail = priceHistory(db, m.key, endYm - 72, endYm).map((p) => p.list).filter((v): v is number => v !== null);
    return {
      modelKey: m.key, model: m.name, brand: m.brand, electric: m.electric, list: now,
      change1y: y1 ? (now - y1) / y1 : null, change3y: y3 ? (now - y3) / y3 : null,
      discountNow: avgDiscount(recent), discountBefore: avgDiscount(earlier),
      lastChange: changes.find((c) => c.from !== null) ?? null, trail,
    };
  });
}

/** Sales-weighted discount off list across a brand (or all) for a period. */
export function discountFor(db: Db, brand: string, fromYm: number, toYm: number): number | null {
  const points = db.models.filter((m) => m.alfardan && match(m.brand, brand)).flatMap((m) => priceHistory(db, m.key, fromYm, toYm));
  return avgDiscount(points);
}

export type ReadinessRow = { modelKey: number; model: string; brand: string; electric: boolean; cells: (number | null)[] };

/** Certified technicians per model per service centre. `null` means the centre does not service that brand. */
export function readiness(db: Db): { centres: string[]; rows: ReadinessRow[] } {
  const techLocation = new Map(db.technicians.map((t) => [t.key, t.locationKey]));
  const served = new Map<string, Set<number>>();
  for (const v of db.vehicles) { if (!served.has(v.brand)) served.set(v.brand, new Set()); served.get(v.brand)!.add(v.locationKey); }
  const rows = db.models.filter((m) => m.alfardan).map((m) => ({
    modelKey: m.key, model: m.name, brand: m.brand, electric: m.electric,
    cells: db.locations.map((l) => served.get(m.brand)?.has(l.key)
      ? db.certifications.filter((c) => c.modelKey === m.key && techLocation.get(c.resourceKey) === l.key).length
      : null),
  }));
  return { centres: db.locations.map((l) => l.name), rows };
}

export function shortfalls(rows: ReadinessRow[], centres: string[], minimum: number) {
  const out: { model: string; centre: string; count: number; electric: boolean }[] = [];
  rows.forEach((r) => r.cells.forEach((n, i) => { if (n !== null && n < minimum) out.push({ model: r.model, centre: centres[i], count: n, electric: r.electric }); }));
  return out;
}
