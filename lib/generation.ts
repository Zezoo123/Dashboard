import { readFileSync } from "node:fs";
import path from "node:path";
import { readTable } from "./quality";
import { generate, toCsv, type GenerateOptions } from "../scripts/generate-data.mjs";

// S38 Synthetic Data Generation Studio. Reads the settings out of the generator script itself (scripts/generate-data.mjs),
// then measures the generated files to see whether they came out the way the settings say. Nothing is typed in twice:
// if a setting changes in the script, this screen changes with it.

export type Brand = { name: string; base: number; wr: number; or: number; parts: number; rep: number; ticket: number; loc: number[] };
export type Recipe = {
  seeds: { seed: number; stream: string; drives: string }[]; endYm: number; history: number; share: number;
  brands: Brand[]; categories: [string, number][]; anchors: { label: string; value: number }[]; tables: { table: string; columns: number }[];
};

const literal = (source: string, name: string): unknown => {
  const m = new RegExp(`const ${name} = (\\[[\\s\\S]*?\\n?\\]);`).exec(source);
  if (!m) throw new Error(`generator setting not found: ${name}`);
  return new Function(`return ${m[1]}`)();
};
const number = (source: string, re: RegExp, what: string) => { const m = re.exec(source); if (!m) throw new Error(`generator setting not found: ${what}`); return m; };
const SEED_NOTES: Record<string, [string, string]> = {
  R: ["Main", "Sales, service visits, parts quantities, technicians"], PR: ["Prices", "List-price history"],
  CR: ["Part categories", "The category on each parts request"], SR: ["Stock", "Unsold cars and how long they have waited"],
};

/** The generator's settings, read from its source. */
export function recipe(source = readFileSync(path.join(process.cwd(), "scripts", "generate-data.mjs"), "utf8")): Recipe {
  const end = number(source, /const END = (\d+) \* 12 \+ (\d+);/, "END");
  const seeds = [...source.matchAll(/const (\w+) = rng\((\d+)(?: \+ shift)?\);/g)].map((m) => ({ seed: +m[2], stream: SEED_NOTES[m[1]]?.[0] ?? m[1], drives: SEED_NOTES[m[1]]?.[1] ?? "" }));
  return {
    seeds, endYm: +end[1] * 12 + +end[2], history: +number(source, /const HISTORY = (?:opt\.history \?\? )?(\d+);/, "HISTORY")[1], share: +number(source, /const SHARE = (?:opt\.share \?\? )?([\d.]+);/, "SHARE")[1],
    brands: literal(source, "brands") as Brand[], categories: literal(source, "partCategories") as [string, number][],
    anchors: [
      { label: "New vehicles sold in Qatar, 2025", value: +number(source, /const MARKET_2025 = (\d+) \/ 12;/, "MARKET_2025")[1] },
      { label: "New vehicles sold, January to June 2026", value: +number(source, /half === 0 \? (\d+) \/ 6/, "first half 2026")[1] },
      { label: "New vehicles sold, January to September 2026", value: +number(source, /\((\d+) - \d+\) \/ 3/, "nine months 2026")[1] },
    ],
    tables: [...source.matchAll(/^csv\("(\w+)", \[([^\]]*)\]/gm)].map((m) => ({ table: m[1], columns: m[2].split(",").length })),
  };
}

export type Check = { group: string; item: string; target: number; measured: number; kind: "share" | "money" | "count"; rows: number };
/** A setting is met when the measured figure is within 5% of it (or half a point for small shares). */
export const met = (c: Check) => Math.abs(c.measured - c.target) <= Math.max(0.05 * Math.abs(c.target), c.kind === "share" ? 0.005 : 0);

type Rows = Record<string, string>[];
type Data = Record<string, Rows>;

/** Each measurable setting against what a set of tables actually contains. */
export function checksFor(r: Recipe, data: Data): Check[] {
  const makeOf = new Map(data.dim_vehicle_model.map((m) => [m.vehicle_model_key, m.make])), vehicleMake = new Map(data.dim_vehicle.map((v) => [v.vehicle_key, makeOf.get(v.vehicle_model_key)!]));
  const checks: Check[] = [], baseTotal = r.brands.reduce((t, b) => t + b.base, 0), sold = data.dim_vehicle.length;
  // Electric models launch late in the history, so brands that have one sell a little less than the setting overall.
  for (const b of r.brands) {
    const cars = data.dim_vehicle.filter((v) => makeOf.get(v.vehicle_model_key) === b.name).length;
    checks.push({ group: "Share of cars sold", item: b.name, target: b.base / baseTotal, measured: cars / sold, kind: "share", rows: cars });
  }
  for (const b of r.brands) {
    const lines = data.fact_auto_parts_request.filter((p) => p.make === b.name), req = lines.reduce((t, p) => t + +p.requested_quantity, 0), ful = lines.reduce((t, p) => t + +p.fulfilled_quantity, 0);
    checks.push({ group: "Parts supplied when requested", item: b.name, target: b.parts, measured: req ? ful / req : 0, kind: "share", rows: lines.length });
  }
  const visitsBy = new Map<string, { n: number; rep: number; amount: number }>();
  for (const v of data.fact_auto_service_visit) { const k = vehicleMake.get(v.vehicle_key)!, x = visitsBy.get(k) ?? { n: 0, rep: 0, amount: 0 }; x.n++; x.rep += +v.repeat_repair_count; x.amount += +v.net_service_amount; visitsBy.set(k, x); }
  for (const b of r.brands) { const x = visitsBy.get(b.name) ?? { n: 0, rep: 0, amount: 0 }; checks.push({ group: "Repeat repairs", item: b.name, target: b.rep, measured: x.n ? x.rep / x.n : 0, kind: "share", rows: x.n }); }
  for (const b of r.brands) { const x = visitsBy.get(b.name) ?? { n: 0, rep: 0, amount: 0 }; checks.push({ group: "Average workshop invoice", item: b.name, target: b.ticket, measured: x.n ? x.amount / x.n : 0, kind: "money", rows: x.n }); }
  for (const [name, w] of r.categories) { const n = data.fact_auto_parts_request.filter((p) => p.part_category === name).length; checks.push({ group: "Part category mix", item: name, target: w, measured: n / data.fact_auto_parts_request.length, kind: "share", rows: n }); }
  const market = (from: string, to: string) => data.fact_market_month.filter((m) => m.month_start >= from && m.month_start <= to).reduce((t, m) => t + +m.market_units, 0);
  const year = Math.floor(r.endYm / 12);
  checks.push({ group: "Market size", item: r.anchors[0].label, target: r.anchors[0].value, measured: market(`${year - 1}-01-01`, `${year - 1}-12-01`), kind: "count", rows: 12 });
  checks.push({ group: "Market size", item: r.anchors[1].label, target: r.anchors[1].value, measured: market(`${year}-01-01`, `${year}-06-01`), kind: "count", rows: 6 });
  checks.push({ group: "Market size", item: r.anchors[2].label, target: r.anchors[2].value, measured: market(`${year}-01-01`, `${year}-09-01`), kind: "count", rows: 9 });
  const soldIn = data.dim_vehicle.filter((v) => v.sale_date.startsWith(String(year - 1))).length;
  checks.push({ group: "Market size", item: `Share of the ${year - 1} market taken by the dealership`, target: r.share, measured: soldIn / market(`${year - 1}-01-01`, `${year - 1}-12-01`), kind: "share", rows: soldIn });
  return checks;
}

export type Studio = { recipe: Recipe; checks: Check[]; files: { table: string; rows: number; columns: number; synthetic: number }[]; first: string; last: string };
let cache: Studio | null = null;
/** The settings, the files they produced, and each measurable setting against what the files actually contain. */
export function studio(): Studio {
  if (cache) return cache;
  const r = recipe(), data = Object.fromEntries(r.tables.map((t) => [t.table, readTable(t.table)]));
  const files = r.tables.map((t) => ({ table: t.table, rows: data[t.table].length, columns: t.columns, synthetic: data[t.table].filter((x) => x.data_origin === "synthetic").length }));
  const dates = data.dim_vehicle.map((v) => v.sale_date).sort();
  cache = { recipe: r, checks: checksFor(r, data), files, first: dates[0], last: dates[dates.length - 1] };
  return cache;
}

// ---------- Trial batches: the generator run again, in memory, with settings chosen on the screen ----------

/** What the studio lets you change. Every list starts with the setting as written in the generator. */
export const CHOICES = {
  seed: [0, 1, 2, 3], history: [72, 36, 96], share: [0.08, 0.06, 0.1, 0.12], parts: [0, -0.05, -0.1, 0.03], retention: [0, -0.1, -0.05, 0.05],
} as const;
export type Settings = { seed: number; history: number; share: number; parts: number; retention: number };
export const AS_WRITTEN: Settings = { seed: 0, history: 72, share: 0.08, parts: 0, retention: 0 };
export const isAsWritten = (s: Settings) => (Object.keys(AS_WRITTEN) as (keyof Settings)[]).every((k) => s[k] === AS_WRITTEN[k]);

/** Reads the chosen settings from the page address; anything not on the lists falls back to the setting as written. */
export function readSettings(get: (key: string) => string | undefined): Settings {
  const pick = <K extends keyof Settings>(k: K) => (CHOICES[k] as readonly number[]).find((v) => String(v) === get(k)) ?? AS_WRITTEN[k];
  return { seed: pick("seed"), history: pick("history"), share: pick("share"), parts: pick("parts"), retention: pick("retention") };
}

const chance = (v: number, by: number) => (by ? Math.min(0.99, Math.max(0.01, v + by)) : v);
/** The recipe as it stands once the chosen settings are applied: what the batch should come out as. */
export function adjusted(r: Recipe, s: Settings): Recipe {
  return { ...r, history: s.history, share: s.share, seeds: r.seeds.map((x) => ({ ...x, seed: x.seed + s.seed })),
    brands: r.brands.map((b) => ({ ...b, parts: chance(b.parts, s.parts), wr: chance(b.wr, s.retention), or: chance(b.or, s.retention) })) };
}

export type Headline = { label: string; unit: "count" | "money" | "share"; value: number };
const headlines = (data: Data): Headline[] => {
  const req = data.fact_auto_parts_request.reduce((t, p) => t + +p.requested_quantity, 0), ful = data.fact_auto_parts_request.reduce((t, p) => t + +p.fulfilled_quantity, 0);
  const visits = data.fact_auto_service_visit, repeats = visits.filter((v) => v.repeat_repair_count === "1").length;
  return [
    { label: "Cars sold", unit: "count", value: data.dim_vehicle.length },
    { label: "Sales revenue", unit: "money", value: data.dim_vehicle.reduce((t, v) => t + +v.net_sales_amount, 0) },
    { label: "Workshop visits", unit: "count", value: visits.length },
    { label: "Workshop visits per car sold", unit: "count", value: visits.length / data.dim_vehicle.length },
    { label: "Service revenue", unit: "money", value: visits.reduce((t, v) => t + +v.net_service_amount, 0) },
    { label: "Repeat repairs", unit: "share", value: repeats / visits.length },
    { label: "Parts supplied when requested", unit: "share", value: ful / req },
    { label: "Cars in stock", unit: "count", value: data.fact_auto_vehicle_stock.length },
  ];
};

export type Batch = {
  settings: Settings; recipe: Recipe; checks: Check[]; headlines: { now: Headline; batch: Headline }[];
  tables: { table: string; header: string[]; rows: number; fileRows: number; same: boolean; sample: (string | number)[][] }[];
  monthly: { month: string; file: number; batch: number }[]; text: (table: string) => string | null;
};
const batches = new Map<string, Batch>();
/** Runs the generator in memory with the chosen settings and compares the result with the files on disk. Writes nothing. */
export function batch(s: Settings): Batch {
  const key = JSON.stringify(s), hit = batches.get(key);
  if (hit) return hit;
  const base = recipe(), r = adjusted(base, s), opt: GenerateOptions = isAsWritten(s) ? {} : s, made = generate(opt);
  const asRows = (name: string): Rows => made[name].rows.map((row) => Object.fromEntries(made[name].header.map((h, i) => [h, String(row[i])])));
  const data: Data = Object.fromEntries(Object.keys(made).map((n) => [n, asRows(n)])), files: Data = Object.fromEntries(base.tables.map((t) => [t.table, readTable(t.table)]));
  const fileText = (name: string) => readFileSync(path.join(process.cwd(), "data", `${name}.csv`), "utf8");
  const tables = Object.entries(made).map(([table, t]) => ({ table, header: t.header, rows: t.rows.length, fileRows: files[table].length, same: toCsv(t) === fileText(table), sample: t.rows.slice(0, 6) }));
  const perMonth = (rows: Rows) => { const m = new Map<string, number>(); for (const v of rows) { const k = v.sale_date.slice(0, 7); m.set(k, (m.get(k) ?? 0) + 1); } return m; };
  const a = perMonth(files.dim_vehicle), b = perMonth(data.dim_vehicle), months = [...new Set([...a.keys(), ...b.keys()])].sort().slice(-36);
  const now = headlines(files), next = headlines(data);
  const out: Batch = { settings: s, recipe: r, checks: checksFor(r, data), headlines: now.map((h, i) => ({ now: h, batch: next[i] })), tables,
    monthly: months.map((m) => ({ month: m, file: a.get(m) ?? 0, batch: b.get(m) ?? 0 })), text: (table) => (made[table] ? toCsv(made[table]) : null) };
  if (batches.size >= 8) batches.delete(batches.keys().next().value as string);
  batches.set(key, out);
  return out;
}
