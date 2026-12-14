import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import type { Asset } from "./catalog";
import { KPI_DEFS } from "./kpi";
import { TARGET_SCREEN, type ModelFile } from "./model";
import { AREAS, type Screen } from "./screens";

// S24 Data Lineage. A "flow" is one thing a screen shows (a forecast or a measure) with everything behind it:
// the inputs it is built from, who supplies each input, the step that builds it, and the screens that show it.
// Read from the project: the catalog (S26), the model run's own record of downloads, inputs and drivers, the
// measure definitions, and the page files (for which screens name a forecast). Written by hand, and tested
// against the files: which sample table sits behind each model input and each measure.

export type InputKind = "Sample table" | "Public file" | "Download" | "List kept by hand";
export type Input = { id: string; label: string; kind: InputKind; source: string; rows: number | null; note: string };
export type Flow = { id: string; label: string; kind: "Forecast" | "Measure"; data: string; inputs: string[]; step: string; stepNote: string; screens: Screen[]; owner: Screen | null };

/** Model input contract -> the sample tables the notebook reads for it. */
export const CONTRACT_TABLES: Record<string, string[]> = { "DM-02_vehicle_sales": ["dim_vehicle", "dim_vehicle_model"], "DM-04_completed_service": ["fact_auto_service_visit"], "X-01_parts_request": ["fact_auto_parts_request"] };
/** Forecast -> the contracts or download families it is built from. */
export const TARGET_INPUTS: Record<string, string[]> = {
  car_units: ["DM-02_vehicle_sales"], car_revenue: ["DM-02_vehicle_sales"], auto_revenue: ["DM-02_vehicle_sales", "DM-04_completed_service"],
  service_visits: ["DM-04_completed_service"], service_revenue: ["DM-04_completed_service"], parts_requested: ["X-01_parts_request"],
  market_car_imports: ["customs_cars"], premium_car_imports: ["customs_cars"], market_parts_imports: ["customs_parts"],
};
/** Outside series -> the download behind it (the start of the cached file's name). */
export const DRIVER_DOWNLOAD: Record<string, string> = {
  car_loan_rate: "monthly-weighted-average-interest-rates", new_driving_licences: "new-driving-licenses", cpi_general: "consumer-price-index",
  money_supply_m1: "monthly-money-supply", property_sales_value: "real_estate_sales", brent_usd: "brent_monthly",
};
/** Measure -> the tables it is calculated from. */
export const MEASURE_TABLES: Record<string, string[]> = {
  revenue: ["dim_vehicle", "fact_auto_service_visit"], units: ["dim_vehicle"], service: ["fact_auto_service_visit"], retention: ["dim_vehicle", "fact_auto_service_visit"],
  parts: ["fact_auto_parts_request"], share: ["dim_vehicle", "fact_market_month"], repeat: ["fact_auto_service_visit"],
  occupancy: ["real/hotel_performance"], revpar: ["real/hotel_performance"], adr: ["real/hotel_performance"],
};
const EVENTS = "list:events", NOTEBOOK = "notebooks/forecasting.ipynb", CUSTOMS = "Qatar Open Data portal";

const screens = () => AREAS.flatMap((a) => a.screens);
const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = path.join(dir, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
/** Forecast key -> the screens whose page file names that forecast. */
export function namedOn(keys: string[]): Map<string, Screen[]> {
  const root = path.join(process.cwd(), "app"), all = screens(), out = new Map<string, Screen[]>(keys.map((k) => [k, []]));
  for (const file of walk(root).filter((f) => f.endsWith("page.tsx"))) {
    const route = `/${path.relative(root, path.dirname(file)).split(path.sep).join("/")}`, screen = all.find((s) => s.path === (route === "/" || route === "/." ? "/" : route));
    if (!screen) continue;
    const text = readFileSync(file, "utf8");
    for (const k of keys) if (new RegExp(`\\b${k}\\b`).test(text)) out.get(k)!.push(screen);
  }
  for (const list of out.values()) list.sort((a, b) => all.indexOf(a) - all.indexOf(b));
  return out;
}

export type Lineage = { inputs: Input[]; flows: Flow[]; unused: Input[] };
let cache: Lineage | null = null;
export function lineage(model: ModelFile, assets: Asset[]): Lineage {
  if (cache) return cache;
  const all = screens(), byPath = (p: string) => all.find((s) => s.path === p) ?? null;
  const inputs: Input[] = assets.map((a) => ({ id: a.table, label: a.file, kind: a.origin === "public" ? "Public file" as const : "Sample table" as const, source: a.origin === "public" ? a.publisher : "Sample generator", rows: a.rows, note: a.grain }));
  const driverOf = (source: string) => model.drivers.find((d) => source.startsWith(DRIVER_DOWNLOAD[d.name]));
  for (const d of model.downloads) {
    const driver = driverOf(d.source);
    inputs.push({ id: `raw:${d.source}`, label: d.source, kind: "Download", rows: d.rows, source: driver ? driver.publisher.replace(/, via .*/, "") : CUSTOMS, note: driver ? driver.label : d.source.startsWith("customs_cars") ? "Car import lines by month and country of origin" : "Vehicle-parts import lines by month and country of origin" });
  }
  inputs.push({ id: EVENTS, label: "events.csv", kind: "List kept by hand", source: "Project team", rows: readFileSync(path.join(process.cwd(), "notebooks", "events.csv"), "utf8").trim().split("\n").length - 1, note: "Dated real-world events: shocks set aside in training, and planned events" });

  const named = namedOn(Object.keys(model.targets));
  const flows: Flow[] = Object.values(model.targets).map((t) => {
    const direct = TARGET_INPUTS[t.key].flatMap((c) => CONTRACT_TABLES[c] ?? model.downloads.filter((d) => d.source.startsWith(c)).map((d) => `raw:${d.source}`));
    const drivers = model.drivers.filter((d) => d.usedBy.includes(t.key)).map((d) => `raw:${model.downloads.find((x) => x.source.startsWith(DRIVER_DOWNLOAD[d.name]))!.source}`);
    const owner = byPath(TARGET_SCREEN[t.key].path), shown = named.get(t.key)!;
    return { id: t.key, label: t.label, kind: "Forecast" as const, data: t.origin, inputs: [...direct, ...drivers, EVENTS], step: NOTEBOOK, stepNote: `trains ${model.members.length - 1} models and keeps their median; writes data/model/forecast_model.json`, screens: owner && !shown.includes(owner) ? [owner, ...shown] : shown, owner };
  });
  for (const d of KPI_DEFS) {
    const hotel = d.domain === "hotel", owner = byPath(d.screen), s02 = byPath("/group/kpi-analysis");
    flows.push({ id: `measure:${d.key}`, label: d.label, kind: "Measure", data: hotel ? "public" : "sample", inputs: MEASURE_TABLES[d.key], step: hotel ? "lib/real.ts" : "lib/data.ts and lib/metrics.ts", stepNote: "loads the file when the site starts; the measure is calculated when a screen is opened", screens: [owner, s02].filter((s): s is Screen => !!s && s.live), owner });
  }
  const used = new Set(flows.flatMap((f) => f.inputs));
  cache = { inputs, flows, unused: inputs.filter((i) => !used.has(i.id)) };
  return cache;
}

/** Everything that would be affected if one input were missing or wrong. */
export function impactOf(l: Lineage, inputId: string) {
  const flows = l.flows.filter((f) => f.inputs.includes(inputId)), seen = new Set<string>(), out: Screen[] = [];
  for (const f of flows) for (const s of f.screens) if (!seen.has(s.path)) { seen.add(s.path); out.push(s); }
  return { forecasts: flows.filter((f) => f.kind === "Forecast"), measures: flows.filter((f) => f.kind === "Measure"), screens: out };
}

/** Every input ranked by how much depends on it. */
export const reach = (l: Lineage) => l.inputs.map((i) => ({ input: i, ...impactOf(l, i.id) })).filter((r) => r.forecasts.length + r.measures.length > 0)
  .sort((a, b) => b.forecasts.length + b.measures.length - (a.forecasts.length + a.measures.length) || b.screens.length - a.screens.length);

export type Stage = { name: string; what: string; when: string; ok: boolean; detail: string };
/** The last pipeline run, stage by stage, from the run's own record. A stage is in order when it ran after the stage before it. */
export function lastRun(model: ModelFile, fetched: string): { stages: Stage[]; minutes: number; inOrder: boolean } {
  const day = (iso: string) => iso.slice(0, 10), mtime = (f: string) => day(statSync(path.join(process.cwd(), f)).mtime.toISOString());
  const sample = mtime("data/dim_vehicle.csv"), dl = model.downloads.map((d) => d.fetched ?? "").sort(), started = day(model.run.startedAt);
  const bad = model.run.inputs.reduce((t, i) => t + i.bad_dates + i.duplicate_keys + i.missing_numbers, 0), series = Object.keys(model.targets).length + Object.values(model.brands).reduce((t, b) => t + Object.keys(b).length, 0);
  const minutes = (Date.parse(model.run.finishedAt) - Date.parse(model.run.startedAt)) / 60000;
  const stages: Stage[] = [
    { name: "Sample tables written", what: "scripts/generate-data.mjs", when: sample, ok: sample <= started, detail: "10 tables (date the files were last written on this machine)" },
    { name: "Public files fetched", what: "scripts/fetch-real-data.mjs", when: fetched, ok: true, detail: "6 files for the screens, with sources.json" },
    { name: "Model inputs downloaded", what: NOTEBOOK, when: dl[dl.length - 1], ok: dl[dl.length - 1] <= started, detail: `${model.downloads.length} downloads, ${model.downloads.filter((d) => d.status === "cache").length} reused from the copy kept in data/real/raw` },
    { name: "Inputs checked", what: NOTEBOOK, when: started, ok: bad === 0, detail: `${model.run.inputs.length} sample inputs, ${model.run.inputs.reduce((t, i) => t + i.rows, 0).toLocaleString("en-US")} rows, ${bad} bad dates, duplicate keys or missing numbers` },
    { name: "Models trained and tested", what: NOTEBOOK, when: started, ok: true, detail: `${model.members.length - 1} models and a baseline, replayed over ${model.run.replayOrigins} past months` },
    { name: "Forecasts written", what: "data/model/forecast_model.json", when: day(model.run.finishedAt), ok: true, detail: `${series} series, ${model.run.horizon} months ahead` },
  ];
  return { stages, minutes, inOrder: stages.every((s) => s.ok) };
}
