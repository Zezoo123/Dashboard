// The engine behind the Report Builder (S42). A report is a small specification: a data set, a period, filters,
// one measure, a field to group by and an optional second field to split by. Running it reads the sample tables
// and adds them up. Nothing is typed in by hand, and nothing is saved: the specification lives in the page address.
import type { Db } from "./types";
import { monthLabel } from "./format";
import { one, type Search } from "./params";

export const ALL = "All";
/** A second grouping shows at most this many series; the rest are added together as "Other". */
export const MAX_SERIES = 5;

type Fact = { ym: number; month: string; brand: string; location: string; model?: string; segment?: string; category?: string; a: number; b: number; c: number };
type MeasureDef = { key: string; label: string; unit: "count" | "money" | "percent"; num: (f: Fact) => number; den?: (f: Fact) => number; meaning: string };
type FieldKey = "month" | "brand" | "model" | "segment" | "location" | "category";
type DatasetDef = { key: string; label: string; table: string; row: string; fields: FieldKey[]; measures: MeasureDef[] };

export const FIELD_LABEL: Record<FieldKey, string> = { month: "Month", brand: "Brand", model: "Model", segment: "Segment", location: "Location", category: "Part category" };
export const PERIODS = [6, 12, 24, 0]; // 0 means all history

export const DATASETS: DatasetDef[] = [
  { key: "sales", label: "Car sales", table: "dim_vehicle", row: "one row per car sold", fields: ["month", "brand", "model", "segment", "location"], measures: [
    { key: "revenue", label: "Sales revenue", unit: "money", num: (f) => f.a, meaning: "Net sale price added up." },
    { key: "units", label: "Cars sold", unit: "count", num: () => 1, meaning: "Count of cars sold." },
    { key: "average", label: "Average price", unit: "money", num: (f) => f.a, den: () => 1, meaning: "Sales revenue divided by cars sold." },
  ] },
  { key: "service", label: "Workshop visits", table: "fact_auto_service_visit", row: "one row per workshop visit", fields: ["month", "brand", "location"], measures: [
    { key: "revenue", label: "Service revenue", unit: "money", num: (f) => f.a, meaning: "Net service bill added up." },
    { key: "visits", label: "Visits", unit: "count", num: () => 1, meaning: "Count of workshop visits." },
    { key: "average", label: "Average bill", unit: "money", num: (f) => f.a, den: () => 1, meaning: "Service revenue divided by visits." },
    { key: "warranty", label: "Share under warranty", unit: "percent", num: (f) => f.b, den: () => 1, meaning: "Warranty visits divided by all visits." },
    { key: "repeat", label: "Repeat repairs", unit: "percent", num: (f) => f.c, den: () => 1, meaning: "Visits marked as a repeat repair divided by all visits." },
  ] },
  { key: "parts", label: "Parts requests", table: "fact_auto_parts_request", row: "one row per parts request", fields: ["month", "brand", "location", "category"], measures: [
    { key: "requested", label: "Parts requested", unit: "count", num: (f) => f.a, meaning: "Requested quantity added up." },
    { key: "fulfilled", label: "Parts supplied", unit: "count", num: (f) => f.b, meaning: "Fulfilled quantity added up." },
    { key: "fill", label: "Fill rate", unit: "percent", num: (f) => f.b, den: (f) => f.a, meaning: "Parts supplied divided by parts requested." },
  ] },
];

export type Spec = { data: string; months: number; brand: string; location: string; measure: string; by: FieldKey; split: FieldKey | ""; view: "chart" | "table"; chart: "column" | "line" };
export const DEFAULT: Spec = { data: "sales", months: 12, brand: ALL, location: ALL, measure: "revenue", by: "month", split: "", view: "chart", chart: "column" };

const cache = new WeakMap<Db, Record<string, Fact[]>>();
/** Every data set as flat rows with the same field names, so one piece of code can group any of them. */
export function facts(db: Db): Record<string, Fact[]> {
  const hit = cache.get(db);
  if (hit) return hit;
  const loc = new Map(db.locations.map((l) => [l.key, l.name])), model = new Map(db.models.map((m) => [m.key, m]));
  const base = (ym: number, brand: string, locationKey: number) => ({ ym, month: monthLabel(ym), brand, location: loc.get(locationKey) ?? "Unknown" });
  const out = {
    sales: db.vehicles.map((v) => ({ ...base(v.saleYm, v.brand, v.locationKey), model: model.get(v.modelKey)?.name ?? "Unknown", segment: model.get(v.modelKey)?.segment ?? "Unknown", a: v.price, b: 0, c: 0 })),
    service: db.visits.map((v) => ({ ...base(v.ym, v.brand, v.locationKey), a: v.amount, b: v.inWarranty ? 1 : 0, c: v.repeat ? 1 : 0 })),
    parts: db.parts.map((p) => ({ ...base(p.ym, p.brand, p.locationKey), category: p.category || "Unknown", a: p.requested, b: p.fulfilled, c: 0 })),
  };
  cache.set(db, out);
  return out;
}

export const datasetOf = (spec: Spec) => DATASETS.find((d) => d.key === spec.data)!;
export const measureOf = (spec: Spec) => datasetOf(spec).measures.find((m) => m.key === spec.measure)!;
/** A ratio (an average or a rate) cannot be stacked or added across groups. */
export const isRatio = (spec: Spec) => !!measureOf(spec).den;

/** Reads a specification from the page address. Anything missing or not allowed falls back to a safe choice. */
export function readSpec(db: Db, search: Search): Spec {
  const d = DATASETS.find((x) => x.key === one(search.data)) ?? DATASETS[0];
  const rows = facts(db)[d.key];
  const months = PERIODS.find((p) => String(p) === one(search.months)) ?? DEFAULT.months;
  const pick = (field: "brand" | "location", v: string | undefined) => (v && rows.some((r) => r[field] === v) ? v : ALL);
  const measure = d.measures.find((m) => m.key === one(search.measure)) ?? d.measures[0];
  const by = d.fields.find((f) => f === one(search.by)) ?? "month";
  const wanted = d.fields.find((f) => f === one(search.split) && f !== by && f !== "month" && f !== "model");
  // A ratio split by a second field is only drawn over time, as lines.
  const split = wanted && (!measure.den || by === "month") ? wanted : "";
  return { data: d.key, months, brand: pick("brand", one(search.brand)), location: pick("location", one(search.location)), measure: measure.key, by, split,
    view: one(search.view) === "table" ? "table" : "chart", chart: one(search.chart) === "line" ? "line" : "column" };
}

/** The specification as address parameters, leaving out anything at its default so links stay short. */
export function specParams(spec: Spec, over: Partial<Spec> = {}): Record<string, string | number> {
  const s = { ...spec, ...over }, out: Record<string, string | number> = {};
  for (const k of Object.keys(DEFAULT) as (keyof Spec)[]) if (s[k] !== DEFAULT[k] && s[k] !== "") out[k] = s[k];
  return out;
}

export type Result = {
  rows: string[]; series: string[]; cells: (number | null)[][]; rowTotals: (number | null)[]; seriesTotals: (number | null)[]; total: number | null;
  read: number; from: number | null; to: number | null; folded: number;
};

type Sum = { n: number; d: number };
const add = (m: Map<string, Sum>, k: string, n: number, d: number) => { const s = m.get(k); if (s) { s.n += n; s.d += d; } else m.set(k, { n, d }); };

/** Runs a report. `shift` moves the period back by that many months, for a comparison with an earlier period. */
export function run(db: Db, spec: Spec, shift = 0): Result {
  const m = measureOf(spec), end = db.endYm - shift, start = spec.months ? end - spec.months : -Infinity;
  const picked = facts(db)[spec.data].filter((f) => f.ym >= start && f.ym < end && (spec.brand === ALL || f.brand === spec.brand) && (spec.location === ALL || f.location === spec.location));
  const value = (s: Sum | undefined) => (!s ? null : m.den ? (s.d ? s.n / s.d : null) : s.n);
  const rowSum = new Map<string, Sum>(), serSum = new Map<string, Sum>(), cell = new Map<string, Sum>(), order = new Map<string, number>(), all: Sum = { n: 0, d: 0 };
  let from: number | null = null, to: number | null = null;
  for (const f of picked) {
    const n = m.num(f), d = m.den ? m.den(f) : 0, r = String(f[spec.by] ?? "Unknown"), s = spec.split ? String(f[spec.split] ?? "Unknown") : m.label;
    add(rowSum, r, n, d); add(serSum, s, n, d); add(cell, `${r}\u0000${s}`, n, d);
    all.n += n; all.d += d;
    if (spec.by === "month") order.set(r, f.ym);
    if (from === null || f.ym < from) from = f.ym;
    if (to === null || f.ym > to) to = f.ym;
  }
  const size = (s: Sum) => (m.den ? s.d : s.n);
  const rows = [...rowSum.keys()].sort((a, b) => (spec.by === "month" ? order.get(a)! - order.get(b)! : (value(rowSum.get(b)) ?? 0) - (value(rowSum.get(a)) ?? 0) || a.localeCompare(b)));
  const ranked = [...serSum.keys()].sort((a, b) => size(serSum.get(b)!) - size(serSum.get(a)!) || a.localeCompare(b));
  const kept = ranked.slice(0, MAX_SERIES), rest = ranked.slice(MAX_SERIES), series = rest.length ? [...kept, "Other"] : kept;
  const fold = (get: (s: string) => Sum | undefined): Sum | undefined => { let out: Sum | undefined; for (const s of rest) { const x = get(s); if (x) out = { n: (out?.n ?? 0) + x.n, d: (out?.d ?? 0) + x.d }; } return out; };
  const at = (r: string, s: string) => (s === "Other" && rest.length ? fold((x) => cell.get(`${r}\u0000${x}`)) : cell.get(`${r}\u0000${s}`));
  return {
    rows, series, cells: rows.map((r) => series.map((s) => value(at(r, s)))), rowTotals: rows.map((r) => value(rowSum.get(r))),
    seriesTotals: series.map((s) => value(s === "Other" && rest.length ? fold((x) => serSum.get(x)) : serSum.get(s))), total: picked.length ? value(all) : null,
    read: picked.length, from, to, folded: rest.length,
  };
}

/** The values a filter can take in a data set, most common first. */
export function options(db: Db, data: string, field: "brand" | "location"): string[] {
  const count = new Map<string, number>();
  for (const f of facts(db)[data]) count.set(f[field], (count.get(f[field]) ?? 0) + 1);
  return [...count.keys()].sort((a, b) => count.get(b)! - count.get(a)! || a.localeCompare(b));
}

const csvCell = (v: string | number | null) => { const s = v === null ? "" : typeof v === "number" ? String(Math.round(v * 10000) / 10000) : v; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
/** The report as a CSV file: one line per group, one column per series, exact values. Percentages are fractions (0.25 = 25%). */
export function toCsv(spec: Spec, r: Result): string {
  const m = measureOf(spec), multi = !!spec.split;
  const head = [FIELD_LABEL[spec.by], ...(multi ? [...r.series, "Total"] : [m.label]), "data_origin"];
  const lines = r.rows.map((row, i) => [row, ...(multi ? [...r.cells[i], r.rowTotals[i]] : [r.rowTotals[i]]), "synthetic"]);
  const foot = ["Total", ...(multi ? [...r.seriesTotals, r.total] : [r.total]), "synthetic"];
  return [head, ...lines, foot].map((l) => l.map(csvCell).join(",")).join("\n") + "\n";
}

/** A plain-words name for a report, used as its title and file name. */
export function title(spec: Spec): string {
  const m = measureOf(spec), period = spec.months ? `last ${spec.months} months` : "all history";
  const where = [spec.brand !== ALL ? spec.brand : "", spec.location !== ALL ? spec.location : ""].filter(Boolean).join(", ");
  return `${m.label} by ${FIELD_LABEL[spec.by].toLowerCase()}${spec.split ? ` and ${FIELD_LABEL[spec.split].toLowerCase()}` : ""}, ${period}${where ? `, ${where}` : ""}`;
}

/** What a chart of a report needs: values scaled so the axis stays short, one colour per series, and which kind to draw. */
export function chartOf(spec: Spec, r: Result, palette: string[], grey: string) {
  const m = measureOf(spec), ratio = isRatio(spec), multi = !!spec.split, overTime = spec.by === "month";
  const top = Math.max(0, ...r.cells.flat().map((v) => v ?? 0), ...(multi && !ratio ? r.rowTotals.map((v) => v ?? 0) : []));
  const scale = m.unit === "money" ? (top >= 1e8 ? 1e6 : top >= 1e5 ? 1e3 : 1) : 1;
  return {
    scale, multi, overTime, kind: (overTime && (spec.chart === "line" || (ratio && multi)) ? "line" : multi ? "stacked" : "bars") as "line" | "stacked" | "bars",
    unit: m.unit === "money" ? (scale === 1e6 ? "QAR millions" : scale === 1e3 ? "QAR thousands" : "QAR") : m.unit === "percent" ? "%" : "count",
    series: r.series.map((name, i) => ({ key: `s${i}`, name, color: name === "Other" && r.folded ? grey : palette[i % palette.length] })),
    data: r.rows.map((label, i) => ({ label, ...Object.fromEntries(r.series.map((_, j) => [`s${j}`, (r.cells[i][j] ?? 0) / scale])) })) as Record<string, string | number>[],
    height: overTime ? 300 : Math.max(240, r.rows.length * 34 + 40),
  };
}

/**
 * A report over time with a split, as one small chart per series (plain data for the SmallMultiples chart).
 * Null when the report is not over time, has no split, or has fewer than two series or months.
 * A month with no rows counts as zero for a total and as a gap for an average or a rate.
 */
export function multiplesOf(spec: Spec, r: Result) {
  if (spec.by !== "month" || !spec.split || r.series.length < 2 || r.rows.length < 2) return null;
  const m = measureOf(spec), fmt: "pct" | "qar" | "int" = m.unit === "percent" ? "pct" : m.unit === "money" ? "qar" : "int";
  const text = (v: number | null) => (v === null ? "–" : m.unit === "percent" ? `${(v * 100).toFixed(1)}%` : m.unit === "money" ? (Math.abs(v) >= 1e6 ? `QAR ${(v / 1e6).toFixed(1)}m` : `QAR ${Math.round(v).toLocaleString("en-US")}`) : Math.round(v).toLocaleString("en-US"));
  return {
    fmt, labels: r.rows, ratio: !!m.den,
    panels: r.series.map((name, j) => ({ title: name, text: text(r.seriesTotals[j]), values: r.cells.map((row) => (m.den ? row[j] : row[j] ?? 0)) })),
  };
}
