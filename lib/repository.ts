// The store behind the Report Repository (S43). A saved report is a name plus the Report Builder's specification;
// saving the same name again adds a version. The store is one small JSON file that the site writes to, kept apart
// from the data tables (which no screen ever changes). Every save, download and delete is also written to a log.
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Db } from "./types";
import { DEFAULT, readSpec, run, specParams, title, type Spec } from "./report";

/** On Vercel the project folder is read-only, so the store goes to the temporary folder there. It is then short-lived: the host clears it whenever it restarts the site. */
export const HOSTED = !!process.env.VERCEL;
export const STORE = HOSTED ? path.join(os.tmpdir(), "alfardan-reports", "store.json") : path.join(process.cwd(), "data", "reports", "store.json");
export const STORE_LABEL = HOSTED ? "temporary storage on the host" : "data/reports/store.json";

type Params = Record<string, string | number>;
/** `at` is null for a starter report, which ships with the prototype and was never saved by anyone. */
export type Version = { n: number; at: string | null; params: Params; total: number | null; rows: number | null };
export type Report = { id: string; name: string; starter: boolean; versions: Version[] };
export type Event = { at: string; kind: "saved" | "downloaded" | "deleted"; report: string; name: string; version: number };
export type Store = { reports: Report[]; events: Event[] };

/** Reports that are always in the repository, so it is never empty. They are defined here, not in the store file. */
export const STARTERS: [name: string, spec: Partial<Spec>][] = [
  ["Sales revenue by month", {}],
  ["Sales revenue by month and brand", { split: "brand" }],
  ["Cars sold by model, last 6 months", { measure: "units", by: "model", months: 6 }],
  ["Average service bill by location", { data: "service", measure: "average", by: "location" }],
  ["Parts fill rate by month and category", { data: "parts", measure: "fill", by: "month", split: "category", chart: "line" }],
];
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
const starters = (): Report[] => STARTERS.map(([name, over]) => ({ id: `starter-${slug(name)}`, name, starter: true, versions: [{ n: 1, at: null, params: specParams({ ...DEFAULT, ...over }), total: null, rows: null }] }));

export function load(file = STORE): Store {
  if (!existsSync(file)) return { reports: [], events: [] };
  const raw = JSON.parse(readFileSync(file, "utf8")) as Partial<Store>;
  return { reports: raw.reports ?? [], events: raw.events ?? [] };
}
function write(file: string, store: Store) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(store, null, 2) + "\n");
}
/** Size of the store file in bytes; 0 if nothing has been saved yet. */
export const storeBytes = (file = STORE) => (existsSync(file) ? statSync(file).size : 0);

/** Every report: the starters first, then the saved ones, newest save first. */
export function reports(store: Store): Report[] {
  const last = (r: Report) => r.versions[r.versions.length - 1].at ?? "";
  return [...starters(), ...[...store.reports].sort((a, b) => last(b).localeCompare(last(a)))];
}
export const find = (store: Store, id: string | undefined) => reports(store).find((r) => r.id === id);
export const latest = (r: Report) => r.versions[r.versions.length - 1];
/** The specification a version holds, checked against today's data so an old or damaged entry still opens. */
export const specOf = (db: Db, v: Version): Spec => readSpec(db, Object.fromEntries(Object.entries(v.params).map(([k, x]) => [k, String(x)])));
export const downloads = (store: Store, id?: string) => store.events.filter((e) => e.kind === "downloaded" && (!id || e.report === id)).length;

/** A name as it will be stored: trimmed, single spaces, at most 80 characters; empty falls back to the report's own title. */
export function cleanName(name: string, spec: Spec): string {
  const n = name.replace(/\s+/g, " ").trim().slice(0, 80), t = title(spec);
  return n.length >= 3 ? n : t.charAt(0).toUpperCase() + t.slice(1);
}

/** Saves a report. A new name makes a new report; an existing name gets a new version, unless nothing changed. */
export function save(db: Db, name: string, spec: Spec, file = STORE, now = new Date()): { report: Report; version: Version; added: boolean } {
  const store = load(file), clean = cleanName(name, spec), id = `r-${slug(clean) || "report"}`, params = specParams(spec), r = run(db, spec);
  let report = store.reports.find((x) => x.id === id);
  if (report && JSON.stringify(latest(report).params) === JSON.stringify(params)) return { report, version: latest(report), added: false };
  const version: Version = { n: report ? latest(report).n + 1 : 1, at: now.toISOString(), params, total: r.total, rows: r.read };
  if (report) report.versions.push(version); else { report = { id, name: clean, starter: false, versions: [version] }; store.reports.push(report); }
  store.events.push({ at: now.toISOString(), kind: "saved", report: id, name: report.name, version: version.n });
  write(file, store);
  return { report, version, added: true };
}

/** Deletes a saved report with all its versions. Starters cannot be deleted. The log keeps the record. */
export function remove(id: string, file = STORE, now = new Date()): boolean {
  const store = load(file), report = store.reports.find((x) => x.id === id);
  if (!report) return false;
  store.reports = store.reports.filter((x) => x.id !== id);
  store.events.push({ at: now.toISOString(), kind: "deleted", report: id, name: report.name, version: latest(report).n });
  write(file, store);
  return true;
}

/** Records one download of a version and returns it, or null if there is no such report or version. */
export function download(id: string, n: number | undefined, file = STORE, now = new Date()): { report: Report; version: Version } | null {
  const store = load(file), report = find(store, id), version = report ? (report.versions.find((v) => v.n === n) ?? latest(report)) : undefined;
  if (!report || !version) return null;
  store.events.push({ at: now.toISOString(), kind: "downloaded", report: id, name: report.name, version: version.n });
  write(file, store);
  return { report, version };
}
