import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { loadDb } from "./data";
import { DEFAULT, run, type Spec } from "./report";
import { cleanName, download, downloads, find, latest, load, remove, reports, save, specOf, STARTERS, storeBytes } from "./repository";

const db = loadDb(), dir = mkdtempSync(path.join(tmpdir(), "repo-")), file = path.join(dir, "nested", "store.json");
const spec = (over: Partial<Spec>): Spec => ({ ...DEFAULT, ...over });
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("report repository", () => {
  it("starts with the starter reports and no file", () => {
    const s = load(file);
    expect(s).toEqual({ reports: [], events: [] });
    expect(storeBytes(file)).toBe(0);
    expect(reports(s)).toHaveLength(STARTERS.length);
    for (const r of reports(s)) { expect(r.starter).toBe(true); expect(run(db, specOf(db, latest(r))).read).toBeGreaterThan(0); }
    expect(new Set(reports(s).map((r) => r.id)).size).toBe(STARTERS.length);
  });

  it("saves a new report with the total at the time", () => {
    const s = spec({ by: "brand" }), out = save(db, "  Brand   revenue ", s, file, new Date("2026-12-14T08:00:00Z"));
    expect(out.added).toBe(true);
    expect(out.report).toMatchObject({ id: "r-brand-revenue", name: "Brand revenue", starter: false });
    expect(out.version).toMatchObject({ n: 1, at: "2026-12-14T08:00:00.000Z", params: { by: "brand" }, total: run(db, s).total });
    expect(storeBytes(file)).toBeGreaterThan(0);
    expect(specOf(db, out.version)).toEqual(s);
  });

  it("adds a version when the same name is saved with different choices, and not when nothing changed", () => {
    expect(save(db, "Brand revenue", spec({ by: "brand" }), file).added).toBe(false);
    const v2 = save(db, "brand REVENUE", spec({ by: "brand", months: 6 }), file, new Date("2026-12-14T09:00:00Z"));
    expect(v2.added).toBe(true); expect(v2.version.n).toBe(2);
    const s = load(file);
    expect(s.reports).toHaveLength(1); expect(s.reports[0].versions).toHaveLength(2);
    expect(reports(s)).toHaveLength(STARTERS.length + 1);
    expect(s.events.map((e) => e.kind)).toEqual(["saved", "saved"]);
  });

  it("counts downloads, for saved reports and starters alike", () => {
    expect(download("r-brand-revenue", 1, file)?.version.n).toBe(1);
    expect(download("r-brand-revenue", undefined, file)?.version.n).toBe(2);
    expect(download(reports(load(file))[0].id, undefined, file)?.report.starter).toBe(true);
    expect(download("nope", 1, file)).toBeNull();
    const s = load(file);
    expect(downloads(s)).toBe(3); expect(downloads(s, "r-brand-revenue")).toBe(2);
  });

  it("deletes a saved report but never a starter, and keeps the log", () => {
    expect(remove(reports(load(file))[0].id, file)).toBe(false);
    expect(remove("r-brand-revenue", file)).toBe(true);
    const s = load(file);
    expect(s.reports).toHaveLength(0); expect(find(s, "r-brand-revenue")).toBeUndefined();
    expect(s.events[s.events.length - 1]).toMatchObject({ kind: "deleted", name: "Brand revenue", version: 2 });
    expect(downloads(s)).toBe(3);
  });

  it("falls back to the report's own title when the name is too short", () => {
    expect(cleanName(" ", spec({}))).toBe("Sales revenue by month, last 12 months");
    expect(cleanName("x".repeat(200), spec({}))).toHaveLength(80);
  });
});
