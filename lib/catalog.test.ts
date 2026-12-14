import { describe, expect, it } from "vitest";
import { ABOUT, catalog, glossary, profile, sources } from "./catalog";
import { loadModel } from "./model";
import { SPECS } from "./quality";
import { loadReal } from "./real";

const assets = catalog(loadReal());

describe("data catalog", () => {
  it("describes every file that is checked, and nothing else", () => {
    expect(Object.keys(ABOUT).sort()).toEqual(SPECS.map((s) => s.table).sort());
    expect(assets.length).toBe(SPECS.length);
    for (const a of assets) { expect(a.rows).toBeGreaterThan(0); expect(a.columns.length).toBeGreaterThan(1); expect(a.quality).toBeGreaterThan(0.9); expect(a.quality).toBeLessThanOrEqual(1); }
  });

  it("reads a column's type from its values", () => {
    const none = { key: false, linksTo: null };
    expect(profile("sale_date", ["2026-01-05", "2026-02-01"], none)).toMatchObject({ type: "Date", range: "2026-01-05 to 2026-02-01", filled: 1, distinct: 2 });
    expect(profile("amount", ["10", "", "30.5"], none)).toMatchObject({ type: "Number", range: "10 to 30.5", distinct: 2 });
    expect(profile("amount", ["10", "", "30.5"], none).filled).toBeCloseTo(2 / 3, 9);
    expect(profile("make", ["BMW", "MINI", "BMW"], none)).toMatchObject({ type: "Category", range: "BMW, MINI" });
    expect(profile("id", ["1", "2"], { key: true, linksTo: null }).type).toBe("Key");
    expect(profile("model_key", ["1", "2"], { key: false, linksTo: "dim_model" })).toMatchObject({ type: "Link", linksTo: "dim_model" });
  });

  it("labels public files public and flags made-up personal references", () => {
    for (const a of assets) expect(a.sensitivity === "Public").toBe(a.origin === "public");
    expect(assets.find((a) => a.table === "dim_vehicle")!.sensitivity).toBe("Made-up personal reference");
    for (const a of assets.filter((x) => x.origin === "public")) { expect(a.url).toMatch(/^https:\/\//); expect(a.licence).toBeTruthy(); }
  });

  it("lists every source once and every defined measure as a term", () => {
    const s = sources(assets, loadModel());
    expect(s.reduce((t, x) => t + x.files, 0)).toBe(assets.length);
    expect(new Set(s.map((x) => x.name)).size).toBe(s.length);
    expect(glossary().length).toBeGreaterThanOrEqual(10);
  });
});
