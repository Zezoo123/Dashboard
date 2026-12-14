import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { EVENTS, type WorldEvent } from "./events";
import { monthLabel } from "./format";
import { DRIVER_DOWNLOAD } from "./lineage";
import type { ModelFile } from "./model";
import type { Real } from "./real";

// S36 Web Data Acquisition & Knowledge Extraction. A register of everything this project has actually taken from the
// web: the datasets downloaded, when, how big, and what each is used for; and the dated facts (events) the site
// states, each with the article it cites, or marked as having no citation. Nothing is collected by this screen.

export type Collected = { name: string; group: "Files for the screens" | "Downloads for the model"; origin: string; publisher: string; fetched: string | null; rows: number; bytes: number; use: string; used: boolean; url: string | null };

const RAW = ["data", "real", "raw"];
/** Every file collected from the web, read from the folders they were saved to. */
export function collected(real: Real, model: ModelFile, root = process.cwd()): Collected[] {
  const out: Collected[] = real.sources.map((s) => ({
    name: s.file, group: "Files for the screens" as const, origin: "Qatar Open Data portal", publisher: s.publisher, fetched: real.fetched, rows: s.rows,
    bytes: statSync(path.join(root, "data", "real", s.file)).size, use: s.title, used: true, url: s.url,
  }));
  const dir = path.join(root, ...RAW);
  for (const file of readdirSync(dir).filter((f) => !f.startsWith(".")).sort()) {
    const full = path.join(dir, file), base = file.replace(/\.(json|csv)$/, ""), text = readFileSync(full, "utf8");
    const payload = file.endsWith(".json") ? (JSON.parse(text) as { fetched?: string; rows?: unknown[] }) : null;
    const log = model.downloads.find((d) => base.startsWith(d.source) || d.source.startsWith(base)), driver = model.drivers.find((d) => base.startsWith(DRIVER_DOWNLOAD[d.name]));
    const use = driver ? (driver.usedBy.length ? `${driver.label}: an input to ${driver.usedBy.length} forecast${driver.usedBy.length === 1 ? "" : "s"}` : `${driver.label}: tried as a model input, kept by no forecast`)
      : base.startsWith("customs_cars") ? "Car import lines: the real monthly car series that is forecast" : base.startsWith("customs_parts") ? "Vehicle-parts import lines: the real monthly parts series that is forecast" : "Read by nothing in the project today";
    out.push({
      name: file, group: "Downloads for the model", origin: base.startsWith("brent") ? "US Federal Reserve (FRED)" : "Qatar Open Data portal", publisher: driver ? driver.publisher.replace(/, via .*/, "") : base.startsWith("brent") ? "US Federal Reserve (FRED)" : "Qatar Open Data portal",
      fetched: payload?.fetched ?? log?.fetched ?? null, rows: payload?.rows?.length ?? text.trim().split("\n").length - 1, bytes: statSync(full).size, use, used: !!log && (!driver || driver.usedBy.length > 0), url: null,
    });
  }
  return out;
}

export type SourceKind = "Official open data" | "Official statistics" | "News outlet" | "Industry tracker" | "Other website";
const HOSTS: Record<string, SourceKind> = { "data.gov.qa": "Official open data", "fred.stlouisfed.org": "Official statistics", "thepeninsulaqatar.com": "News outlet", "thenationalnews.com": "News outlet", "euronews.com": "News outlet", "bestsellingcarsblog.com": "Industry tracker" };
export const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, "");
export const kindOf = (url: string): SourceKind => HOSTS[hostOf(url)] ?? "Other website";

export type Fact = { name: string; when: string; kind: string; detail: string; scope: string; source: string | null; host: string | null; sourceKind: SourceKind | null; inModel: boolean };
/** The dated facts the site states (its event list, Ramadan aside), each with the article it cites if it has one. */
export function facts(model: ModelFile, events: WorldEvent[] = EVENTS): Fact[] {
  return events.filter((e) => e.kind !== "Calendar").map((e) => ({
    name: e.name, when: e.when, kind: e.kind, detail: e.detail, scope: e.scope.map((s) => (s === "auto" ? "Automotive" : "Hotels")).join(" and "),
    source: e.source ?? null, host: e.source ? hostOf(e.source) : null, sourceKind: e.source ? kindOf(e.source) : null,
    inModel: model.events.some((m) => m.from <= e.to && m.to >= e.from),
  })).sort((a, b) => Number(!!a.source) - Number(!!b.source));
}

/** Citations grouped by the website they come from. */
export function citedSites(fs: Fact[]) {
  const m = new Map<string, { host: string; kind: SourceKind; facts: number }>();
  for (const f of fs) if (f.host) { const x = m.get(f.host) ?? { host: f.host, kind: f.sourceKind as SourceKind, facts: 0 }; x.facts++; m.set(f.host, x); }
  return [...m.values()].sort((a, b) => b.facts - a.facts);
}

/** The steps data from the web goes through here, with a real count at each. */
export function steps(items: Collected[], model: ModelFile) {
  const downloads = items.filter((i) => i.group === "Downloads for the model");
  return [
    { name: "Collect", what: "download and keep a copy", count: items.length, unit: "files", detail: `${items.reduce((t, i) => t + i.rows, 0).toLocaleString("en-US")} rows from ${new Set(items.map((i) => i.origin)).size} websites` },
    { name: "Process", what: "clean and total by month", count: downloads.filter((d) => d.used).length, unit: "downloads read", detail: `${downloads.filter((d) => !d.used).length} downloads are kept but not used` },
    { name: "Extract", what: "turn into monthly series", count: model.drivers.length + Object.values(model.targets).filter((t) => t.origin === "public").length, unit: "series", detail: `${model.drivers.length} outside inputs and ${Object.values(model.targets).filter((t) => t.origin === "public").length} import series, to ${monthLabel(Math.max(...model.drivers.map((d) => d.to)))} at the latest` },
    { name: "Structure", what: "write the result the site reads", count: model.drivers.filter((d) => d.usedBy.length).length, unit: "inputs kept", detail: "stored with the forecasts in data/model/forecast_model.json" },
  ];
}
