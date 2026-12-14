import { KPI_DEFS } from "./kpi";
import type { ModelFile } from "./model";
import { loadQuality, passRate, readTable, SPECS, type Origin } from "./quality";
import type { Real } from "./real";
import { AREAS, type Screen } from "./screens";

// S26 Data Catalog. One entry per data file the site reads. What a file is (kind, subject, description) is written
// here once; everything else is read off the file itself: rows, columns, each column's type, how full it is, how many
// different values it holds and its range. Quality comes from the checks on S25, sources from data/real/sources.json.

export type Kind = "Fact table" | "Dimension table" | "Bridge table" | "Published table";
export type About = { kind: Kind; subject: string; grain: string; feeds: string };
/** What each file is. The only hand-written part of the catalog. */
export const ABOUT: Record<string, About> = {
  dim_vehicle: { kind: "Dimension table", subject: "Sales", grain: "One sold car: sale date, model, centre, customer reference and price", feeds: "Cars sold, revenue, market share, customers, warranty" },
  fact_auto_service_visit: { kind: "Fact table", subject: "After-sales", grain: "One workshop visit: date, car, centre, warranty and repeat-repair flags, amount", feeds: "Workshop income, service retention, repeat repairs" },
  fact_auto_parts_request: { kind: "Fact table", subject: "Parts", grain: "One parts request line: date, make, centre, quantity asked and supplied, category", feeds: "Parts availability, parts demand" },
  fact_auto_vehicle_stock: { kind: "Fact table", subject: "Stock", grain: "One unsold car: model, arrival date, where it is, status and list price", feeds: "Stock ageing and value" },
  fact_auto_price_list: { kind: "Fact table", subject: "Pricing", grain: "One list price for one model from one date, with the reason it changed", feeds: "Price history" },
  fact_market_month: { kind: "Fact table", subject: "Market", grain: "Total cars sold in the market in one month", feeds: "Market share" },
  dim_vehicle_model: { kind: "Dimension table", subject: "Sales", grain: "One model: make, segment, powertrain", feeds: "Brand and segment splits on every automotive screen" },
  dim_location: { kind: "Dimension table", subject: "Operations", grain: "One showroom or service centre", feeds: "Splits by centre" },
  dim_employee_resource: { kind: "Dimension table", subject: "Workforce", grain: "One technician, under a made-up reference", feeds: "Technician readiness" },
  bridge_resource_vehicle_model: { kind: "Bridge table", subject: "Workforce", grain: "One technician certified on one model, from a date", feeds: "Technician readiness" },
  "real/hotel_performance": { kind: "Published table", subject: "Hospitality", grain: "One month for one class of accommodation: rooms available and sold, occupancy, daily rate, revenue per room", feeds: "Every hotel figure on the site" },
  "real/fleet_by_make_year": { kind: "Published table", subject: "Vehicle fleet", grain: "Personally owned vehicles counted by make, model year and status", feeds: "Qatar fleet size, age and brand share" },
  "real/fleet_owners": { kind: "Published table", subject: "Vehicle fleet", grain: "The same vehicles counted by make, owner type, nationality group, gender and decade of birth", feeds: "Who owns each make" },
  "real/new_vehicles_by_licence": { kind: "Published table", subject: "Vehicle fleet", grain: "New vehicles registered in one year under one licence type", feeds: "New registrations per year" },
  "real/cpi_monthly": { kind: "Published table", subject: "Economy", grain: "The consumer price index for one spending group in one month", feeds: "Not shown on a screen yet" },
  "real/vehicles_parts_trade": { kind: "Published table", subject: "Trade", grain: "Imports and re-exports of vehicles and parts in one year", feeds: "Not shown on a screen yet" },
};

export type ColumnType = "Key" | "Link" | "Date" | "Number" | "Category" | "Text";
export type Column = { name: string; type: ColumnType; filled: number; distinct: number; range: string; linksTo: string | null };
export type Sensitivity = "Public" | "Made-up personal reference" | "Internal";
export type Asset = About & {
  table: string; file: string; label: string; origin: Origin; rows: number; columns: Column[]; key: string[] | null;
  first: string | null; last: string | null; quality: number; failing: number; rules: number; sensitivity: Sensitivity;
  publisher: string; licence: string | null; url: string | null; modified: string | null; fetched: string | null;
  screens: Screen[];
};

const PERSONAL = ["customer_ref", "pseudonymous_resource_id"];
const isNumber = (s: string) => s.trim() !== "" && Number.isFinite(Number(s));
const isDate = (s: string) => /^\d{4}-\d{2}(-\d{2})?$/.test(s);
const whole = (v: number) => (Number.isInteger(v) ? v.toLocaleString("en-US") : v.toLocaleString("en-US", { maximumFractionDigits: 2 }));

/** Reads one column: its type, how full it is, how many different values it holds, and its range or commonest values. */
export function profile(name: string, values: string[], role: { key: boolean; linksTo: string | null }): Column {
  const present = values.filter((v) => v.trim() !== ""), distinct = new Set(present);
  const dates = present.length > 0 && present.every(isDate), numbers = present.length > 0 && present.every(isNumber);
  const type: ColumnType = role.linksTo ? "Link" : role.key && !dates ? "Key" : dates ? "Date" : numbers && !(distinct.size <= 2 && name.endsWith("_flag")) ? (name.endsWith("_key") || name.endsWith("_code") ? "Category" : "Number") : distinct.size <= 40 ? "Category" : "Text";
  let range: string;
  if (type === "Date") { const s = [...distinct].sort(); range = `${s[0]} to ${s[s.length - 1]}`; }
  else if (type === "Number" || (type === "Key" && numbers)) { const xs = present.map(Number); let lo = Infinity, hi = -Infinity; for (const x of xs) { if (x < lo) lo = x; if (x > hi) hi = x; } range = `${whole(lo)} to ${whole(hi)}`; }
  else {
    const counts = new Map<string, number>(); for (const v of present) counts.set(v, (counts.get(v) ?? 0) + 1);
    const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([v]) => v);
    range = distinct.size <= 3 ? top.join(", ") : `${top.join(", ")}, …`;
  }
  return { name, type, filled: values.length ? present.length / values.length : 1, distinct: distinct.size, range, linksTo: role.linksTo };
}

let cache: Asset[] | null = null;
export function catalog(real: Real): Asset[] {
  if (cache) return cache;
  const q = loadQuality(), screens = AREAS.flatMap((a) => a.screens);
  // The site's own register says which screens are computed from which kind of data.
  const sampleScreens = screens.filter((s) => s.live && !s.real && !s.path.startsWith("/data") && !s.path.startsWith("/mlops")), publicScreens = screens.filter((s) => s.live && s.real);
  cache = SPECS.map((spec) => {
    const rows = readTable(spec.table), report = q.tables.find((t) => t.table === spec.table)!, names = rows.length ? Object.keys(rows[0]) : [];
    const columns = names.filter((c) => c !== "data_origin").map((c) => { const ref = spec.refs?.find((r) => r.col === c); return profile(c, rows.map((r) => r[c]), { key: !!spec.key && spec.key.length === 1 && spec.key[0] === c, linksTo: ref ? ref.table : null }); });
    const src = real.sources.find((s) => `real/${s.file}` === `${spec.table}.csv`), about = ABOUT[spec.table];
    return {
      ...about, table: spec.table, file: `${spec.table.replace("real/", "")}.csv`, label: spec.label.replace(/ \(.*/, ""), origin: spec.origin, rows: rows.length, columns, key: spec.key ?? null,
      first: report.first, last: report.last, quality: passRate(report.checks), failing: report.checks.filter((c) => c.failed > 0).length, rules: report.checks.length,
      sensitivity: spec.origin === "public" ? "Public" : names.some((c) => PERSONAL.includes(c)) ? "Made-up personal reference" : "Internal",
      publisher: src?.publisher ?? "Generated for this prototype", licence: src?.licence ?? null, url: src?.url ?? null, modified: src?.modified ?? null, fetched: src ? real.fetched : null,
      screens: about.feeds.startsWith("Not shown") ? [] : spec.origin === "public" ? publicScreens : sampleScreens,
    };
  });
  return cache;
}

/** Everyone the data comes from: the sample generator, each publisher of a file, and each publisher of a model input. */
export function sources(assets: Asset[], model: ModelFile) {
  const map = new Map<string, { name: string; files: number; rows: number; drivers: string[]; licence: string | null; latest: string | null }>();
  const get = (name: string) => { if (!map.has(name)) map.set(name, { name, files: 0, rows: 0, drivers: [], licence: null, latest: null }); return map.get(name)!; };
  for (const a of assets) { const s = get(a.publisher); s.files++; s.rows += a.rows; s.licence = a.licence ?? s.licence; if (a.modified && (!s.latest || a.modified > s.latest)) s.latest = a.modified; }
  for (const d of model.drivers) get(d.publisher.replace(/, via .*/, "")).drivers.push(d.label);
  return [...map.values()].sort((a, b) => b.files - a.files || b.drivers.length - a.drivers.length);
}

/** Business terms: every measure the site defines, with its meaning and the screen that owns it. */
export const glossary = () => KPI_DEFS.map((d) => ({ term: d.label, meaning: d.definition, screen: d.screen, screenName: d.screenName, data: d.domain === "hotel" ? "Real public data" : "Sample data" }));
