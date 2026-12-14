import { readFileSync } from "node:fs";
import path from "node:path";
import { parseCsv } from "./csv";

// S25 Data Quality & Anomaly Monitoring. Every check here is run on the project's own data files each time the
// server starts: the ten sample tables and the six real public files. A check counts the values it looked at and
// the ones that failed, so every score on the screen is a plain share of values that passed.

export type Dimension = "Completeness" | "Uniqueness" | "Validity" | "Consistency" | "Timeliness";
export const DIMENSIONS: Dimension[] = ["Completeness", "Uniqueness", "Validity", "Consistency", "Timeliness"];
export const DIMENSION_WORDS: Record<Dimension, string> = {
  Completeness: "No cell is empty", Uniqueness: "No record appears twice", Validity: "Dates are dates, numbers are numbers and inside a sensible range",
  Consistency: "Tables agree with each other, and figures agree with the figures they are built from", Timeliness: "No month is missing, and the data reaches the month it should",
};
export type Origin = "sample" | "public";
export type Check = { table: string; origin: Origin; dimension: Dimension; rule: string; checked: number; failed: number; example?: string };
export type TableReport = { table: string; label: string; origin: Origin; rows: number; columns: number; first: string | null; last: string | null; monthsBehind: number | null; checks: Check[] };
/** `usual` is the month before; `change` is the move against it. */
export type Anomaly = { table: string; label: string; ym: number; value: number; usual: number; change: number; score: number };
export type Report = { tables: TableReport[]; checks: Check[]; anomalies: Anomaly[]; asOf: number; monthly: { table: string; label: string; series: { ym: number; rows: number }[] }[] };

type Row = Record<string, string>;
type Num = { min?: number; max?: number };
export type Spec = {
  table: string; label: string; origin: Origin; key?: string[];
  /** A date column ("2026-11-15" or "2026-11"), or a year column. */
  date?: { col: string; grain: "day" | "month" | "year" };
  numbers?: Record<string, Num>;
  refs?: { col: string; table: string; key: string; what: string }[];
  /** Fact tables that should have rows in every month between their first and last. */
  everyMonth?: boolean;
  /** Extra rules: each returns the rows it could check and those that fail. */
  rules?: { dimension: Dimension; rule: string; test: (rows: Row[], all: Record<string, Row[]>) => { checked: number; failed: number; example?: string } }[];
};

const num = (s: string) => (s.trim() === "" || !Number.isFinite(Number(s)) ? null : Number(s));
const ymOf = (s: string, grain: "day" | "month" | "year") => {
  const m = grain === "year" ? /^(\d{4})$/.exec(s) : grain === "month" ? /^(\d{4})-(\d{2})$/.exec(s) : /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const y = +m[1], mo = grain === "year" ? 12 : +m[2], d = grain === "day" ? +m[3] : 1;
  if (mo < 1 || mo > 12 || d < 1 || d > new Date(Date.UTC(y, mo, 0)).getUTCDate()) return null;
  return y * 12 + mo - 1;
};
const within = (a: number, b: number, tolerance: number) => Math.abs(a - b) <= tolerance * Math.max(1, Math.abs(b));
const pairs = (rows: Row[], pick: (r: Row) => [number | null, number | null], ok: (a: number, b: number) => boolean, show: (r: Row) => string) => {
  let checked = 0, failed = 0, example: string | undefined;
  for (const r of rows) { const [a, b] = pick(r); if (a === null || b === null) continue; checked++; if (!ok(a, b)) { failed++; example ??= show(r); } }
  return { checked, failed, example };
};

const pos: Num = { min: 0 };
export const SPECS: Spec[] = [
  { table: "dim_vehicle", label: "Vehicles sold", origin: "sample", key: ["vehicle_key"], date: { col: "sale_date", grain: "day" }, everyMonth: true, numbers: { net_sales_amount: { min: 1 } },
    refs: [{ col: "vehicle_model_key", table: "dim_vehicle_model", key: "vehicle_model_key", what: "a known model" }, { col: "location_key", table: "dim_location", key: "location_key", what: "a known location" }] },
  { table: "fact_auto_service_visit", label: "Workshop visits", origin: "sample", key: ["service_visit_key"], date: { col: "service_date", grain: "day" }, everyMonth: true,
    numbers: { net_service_amount: pos, warranty_visit_count: { min: 0, max: 1 }, repeat_repair_count: { min: 0, max: 1 } },
    refs: [{ col: "vehicle_key", table: "dim_vehicle", key: "vehicle_key", what: "a vehicle that was sold" }, { col: "location_key", table: "dim_location", key: "location_key", what: "a known location" }],
    rules: [{ dimension: "Consistency", rule: "A visit is never dated before its vehicle was sold", test: (rows, all) => {
      const sold = new Map(all.dim_vehicle.map((v) => [v.vehicle_key, v.sale_date]));
      let checked = 0, failed = 0, example: string | undefined; for (const r of rows) { const s = sold.get(r.vehicle_key); if (!s) continue; checked++; if (r.service_date < s) { failed++; example ??= `visit ${r.service_visit_key} on ${r.service_date}, sold ${s}`; } } return { checked, failed, example };
    } }] },
  { table: "fact_auto_parts_request", label: "Parts requests", origin: "sample", date: { col: "request_date", grain: "day" }, everyMonth: true, numbers: { requested_quantity: { min: 1 }, fulfilled_quantity: pos },
    refs: [{ col: "location_key", table: "dim_location", key: "location_key", what: "a known location" }, { col: "make", table: "dim_vehicle_model", key: "make", what: "a known make" }],
    rules: [{ dimension: "Consistency", rule: "Parts supplied never exceed parts requested", test: (rows) => pairs(rows, (r) => [num(r.fulfilled_quantity), num(r.requested_quantity)], (a, b) => a <= b, (r) => `${r.request_date} ${r.make}: ${r.fulfilled_quantity} of ${r.requested_quantity}`) }] },
  { table: "fact_auto_vehicle_stock", label: "Vehicle stock", origin: "sample", key: ["stock_key"], date: { col: "arrival_date", grain: "day" }, numbers: { list_price_amount: { min: 1 } },
    refs: [{ col: "vehicle_model_key", table: "dim_vehicle_model", key: "vehicle_model_key", what: "a known model" }] },
  { table: "fact_auto_price_list", label: "Price list", origin: "sample", key: ["vehicle_model_key", "effective_date"], date: { col: "effective_date", grain: "day" }, numbers: { list_price_amount: { min: 1 } },
    refs: [{ col: "vehicle_model_key", table: "dim_vehicle_model", key: "vehicle_model_key", what: "a known model" }] },
  { table: "fact_market_month", label: "Market volume", origin: "sample", key: ["month_start"], date: { col: "month_start", grain: "day" }, everyMonth: true, numbers: { market_units: { min: 1 } } },
  { table: "dim_vehicle_model", label: "Vehicle models", origin: "sample", key: ["vehicle_model_key"], numbers: { alfardan_brand_flag: { min: 0, max: 1 } } },
  { table: "dim_location", label: "Locations", origin: "sample", key: ["location_key"] },
  { table: "dim_employee_resource", label: "Technicians", origin: "sample", key: ["resource_key"], refs: [{ col: "home_location_key", table: "dim_location", key: "location_key", what: "a known location" }] },
  { table: "bridge_resource_vehicle_model", label: "Technician certifications", origin: "sample", key: ["resource_key", "vehicle_model_key"], date: { col: "certified_from", grain: "day" },
    refs: [{ col: "resource_key", table: "dim_employee_resource", key: "resource_key", what: "a known technician" }, { col: "vehicle_model_key", table: "dim_vehicle_model", key: "vehicle_model_key", what: "a known model" }] },
  { table: "real/hotel_performance", label: "Hotel performance (Qatar Tourism)", origin: "public", key: ["segment", "month"], date: { col: "month", grain: "month" }, everyMonth: true,
    numbers: { supply: pos, demand: pos, occupancy_rate: { min: 0, max: 100 }, average_daily_rate: pos, revenue_per_available_room: pos, census_properties: pos, census_rooms: pos },
    rules: [
      { dimension: "Consistency", rule: "Occupancy equals room nights sold divided by room nights available", test: (rows) => pairs(rows, (r) => [num(r.occupancy_rate), num(r.supply) && num(r.demand) !== null ? ((num(r.demand) as number) / (num(r.supply) as number)) * 100 : null], (a, b) => Math.abs(a - b) <= 0.5, (r) => `${r.segment} ${r.month}: published ${r.occupancy_rate}%, computed ${(((+r.demand) / (+r.supply)) * 100).toFixed(1)}%`) },
      { dimension: "Consistency", rule: "Revenue per available room equals the daily rate times occupancy", test: (rows) => pairs(rows, (r) => [num(r.revenue_per_available_room), num(r.average_daily_rate) !== null && num(r.occupancy_rate) !== null ? ((num(r.average_daily_rate) as number) * (num(r.occupancy_rate) as number)) / 100 : null], (a, b) => within(a, b, 0.02), (r) => `${r.segment} ${r.month}: published ${r.revenue_per_available_room}, computed ${((+r.average_daily_rate * +r.occupancy_rate) / 100).toFixed(2)}`) },
      { dimension: "Consistency", rule: "Room nights sold never exceed room nights available", test: (rows) => pairs(rows, (r) => [num(r.demand), num(r.supply)], (a, b) => a <= b, (r) => `${r.segment} ${r.month}: ${r.demand} sold of ${r.supply}`) },
    ] },
  { table: "real/fleet_by_make_year", label: "Registered vehicles by make and year (Ministry of Interior)", origin: "public", key: ["make_code", "model_year", "status"], numbers: { vehicles: { min: 1 }, model_year: { min: 1950, max: 2027 } } },
  { table: "real/fleet_owners", label: "Vehicle owners (Ministry of Interior)", origin: "public", key: ["make_code", "owner_type", "nationality_group", "gender", "birth_decade"], numbers: { vehicles: { min: 1 }, birth_decade: { min: 1920, max: 2000 } } },
  { table: "real/new_vehicles_by_licence", label: "New vehicles by licence type", origin: "public", key: ["year", "type_of_license"], date: { col: "year", grain: "year" }, numbers: { total: pos } },
  { table: "real/cpi_monthly", label: "Consumer prices (National Planning Council)", origin: "public", key: ["year", "month", "group_code"], numbers: { cpi_index: { min: 1 }, year: { min: 2000, max: 2027 } } },
  { table: "real/vehicles_parts_trade", label: "Vehicle and parts trade", origin: "public", key: ["year"], date: { col: "year", grain: "year" }, numbers: { import: pos, re_export: pos },
    rules: [{ dimension: "Consistency", rule: "Net imports equal imports less re-exports", test: (rows) => pairs(rows, (r) => [num(r.net_import), num(r.import) !== null && num(r.re_export) !== null ? (num(r.import) as number) - (num(r.re_export) as number) : null], (a, b) => within(a, b, 0.001), (r) => `${r.year}: published ${r.net_import}, computed ${(+r.import - +r.re_export).toFixed(0)}`) }] },
];

/** A published monthly series counts as stale when its latest month is further back than this. */
export const STALE_AFTER = 6;
const label = (ym: number) => `${Math.floor(ym / 12)}-${String((ym % 12) + 1).padStart(2, "0")}`;

/** Runs every check on one table. `asOf` is the month the sample data should reach. */
export function checkTable(spec: Spec, all: Record<string, Row[]>, asOf: number): TableReport & { byMonth: Map<number, number> } {
  const rows = all[spec.table], columns = rows.length ? Object.keys(rows[0]) : [], checks: Check[] = [];
  const add = (dimension: Dimension, rule: string, checked: number, failed: number, example?: string) => checks.push({ table: spec.table, origin: spec.origin, dimension, rule, checked, failed, example });

  let empty = 0, firstEmpty: string | undefined;
  for (const r of rows) for (const c of columns) if (r[c].trim() === "") { empty++; firstEmpty ??= `${c} is empty`; }
  add("Completeness", "Every cell has a value", rows.length * columns.length, empty, firstEmpty);

  if (spec.key) {
    const seen = new Set<string>(); let dup = 0, ex: string | undefined;
    for (const r of rows) { const k = spec.key.map((c) => r[c]).join(" | "); if (seen.has(k)) { dup++; ex ??= k; } else seen.add(k); }
    add("Uniqueness", `No two rows share the same ${spec.key.join(" + ")}`, rows.length, dup, ex);
  }

  const byMonth = new Map<number, number>();
  if (spec.date) {
    const { col, grain } = spec.date; let bad = 0, ex: string | undefined;
    for (const r of rows) { if (r[col].trim() === "") continue; const ym = ymOf(r[col], grain); if (ym === null) { bad++; ex ??= r[col]; } else byMonth.set(ym, (byMonth.get(ym) ?? 0) + 1); }
    add("Validity", `${col} is a real ${grain === "year" ? "year" : "date"}`, rows.filter((r) => r[col].trim() !== "").length, bad, ex);
  }
  for (const [col, range] of Object.entries(spec.numbers ?? {})) {
    let checked = 0, bad = 0, ex: string | undefined;
    for (const r of rows) { if (r[col].trim() === "") continue; checked++; const v = num(r[col]); if (v === null || (range.min !== undefined && v < range.min) || (range.max !== undefined && v > range.max)) { bad++; ex ??= `${col} = ${r[col]}`; } }
    add("Validity", `${col} is a number${range.min !== undefined && range.max !== undefined ? ` between ${range.min} and ${range.max}` : range.min !== undefined ? ` of at least ${range.min}` : ""}`, checked, bad, ex);
  }
  for (const ref of spec.refs ?? []) {
    const known = new Set(all[ref.table].map((r) => r[ref.key])); let bad = 0, ex: string | undefined;
    for (const r of rows) if (!known.has(r[ref.col])) { bad++; ex ??= `${ref.col} = ${r[ref.col]}`; }
    add("Consistency", `${ref.col} points to ${ref.what}`, rows.length, bad, ex);
  }
  for (const rule of spec.rules ?? []) { const t = rule.test(rows, all); add(rule.dimension, rule.rule, t.checked, t.failed, t.example); }

  const months = [...byMonth.keys()].sort((a, b) => a - b), first = months[0] ?? null, last = months[months.length - 1] ?? null;
  if (spec.everyMonth && first !== null && last !== null) {
    const missing: number[] = []; for (let ym = first; ym <= last; ym++) if (!byMonth.has(ym)) missing.push(ym);
    add("Timeliness", "No month is missing between the first and the last", last - first + 1, missing.length, missing.length ? label(missing[0]) : undefined);
    if (spec.origin === "sample") add("Timeliness", `Reaches ${label(asOf)}, the latest month of the sample`, 1, last >= asOf ? 0 : 1, last >= asOf ? undefined : `ends ${label(last)}`);
    else add("Timeliness", `Latest month is within ${STALE_AFTER} months of ${label(asOf)}`, 1, asOf - last <= STALE_AFTER ? 0 : 1, asOf - last <= STALE_AFTER ? undefined : `ends ${label(last)}, ${asOf - last} months earlier`);
  }
  const grain = spec.date?.grain;
  return { table: spec.table, label: spec.label, origin: spec.origin, rows: rows.length, columns: columns.length, checks, byMonth,
    first: first === null ? null : grain === "year" ? String(Math.floor(first / 12)) : label(first), last: last === null ? null : grain === "year" ? String(Math.floor(last / 12)) : label(last),
    monthsBehind: last === null || grain === "year" ? null : Math.max(0, asOf - last) };
}

/**
 * Months whose row count jumped or dropped unusually against the month before. The change is compared with the
 * twelve month-on-month changes before it, in robust deviations, and must also be at least `floor` (10%) to count.
 */
export function unusualMonths(series: { ym: number; rows: number }[], threshold = 3.5, floor = 0.1) {
  const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const step = series.map((p, i) => (i && series[i - 1].rows > 0 && p.rows > 0 ? Math.log(p.rows / series[i - 1].rows) : 0));
  const out: { ym: number; value: number; usual: number; change: number; score: number }[] = [];
  for (let i = 13; i < series.length; i++) {
    const before = step.slice(i - 12, i), mid = median(before), spread = Math.max(0.01, median(before.map((v) => Math.abs(v - mid))) * 1.4826);
    const score = (step[i] - mid) / spread, change = series[i].rows / series[i - 1].rows - 1;
    if (Math.abs(score) >= threshold && Math.abs(change) >= floor) out.push({ ym: series[i].ym, value: series[i].rows, usual: series[i - 1].rows, change, score });
  }
  return out;
}

export const passRate = (checks: Check[]) => { const c = checks.reduce((t, x) => t + x.checked, 0); return c ? 1 - checks.reduce((t, x) => t + x.failed, 0) / c : 1; };
/** One score per dimension (share of values that passed), and their plain average as the overall score. */
export function scores(checks: Check[]) {
  const byDimension = DIMENSIONS.map((dimension) => { const cs = checks.filter((c) => c.dimension === dimension); return { dimension, rate: passRate(cs), rules: cs.length, failing: cs.filter((c) => c.failed > 0).length, failed: cs.reduce((t, c) => t + c.failed, 0), checked: cs.reduce((t, c) => t + c.checked, 0) }; }).filter((d) => d.rules > 0);
  return { byDimension, overall: byDimension.reduce((t, d) => t + d.rate, 0) / Math.max(1, byDimension.length) };
}

/** The raw rows of one catalogued file. */
export const readTable = (table: string): Row[] => parseCsv(readFileSync(path.join(process.cwd(), "data", `${table}.csv`), "utf8"));

let cache: Report | null = null;
export function loadQuality(): Report {
  if (cache) return cache;
  const all: Record<string, Row[]> = {};
  for (const s of SPECS) all[s.table] = readTable(s.table);
  const sales = all.dim_vehicle.map((r) => ymOf(r.sale_date, "day")).filter((v): v is number => v !== null), asOf = Math.max(...sales);
  const done = SPECS.map((s) => ({ spec: s, report: checkTable(s, all, asOf) }));
  // The last month of a table can be part-loaded, so it is left out of the search for unusual months.
  const monthly = done.filter((d) => d.spec.everyMonth && d.spec.date?.grain === "day" && d.spec.table !== "fact_market_month").map((d) => ({ table: d.spec.table, label: d.spec.label, series: [...d.report.byMonth].sort((a, b) => a[0] - b[0]).map(([ym, rows]) => ({ ym, rows })) }));
  const anomalies = monthly.flatMap((m) => unusualMonths(m.series.slice(0, -1)).map((a) => ({ table: m.table, label: m.label, ...a }))).sort((a, b) => b.ym - a.ym || Math.abs(b.score) - Math.abs(a.score));
  cache = { tables: done.map(({ report: { byMonth: _drop, ...rest } }) => rest), checks: done.flatMap((d) => d.report.checks), anomalies, asOf, monthly };
  return cache;
}
