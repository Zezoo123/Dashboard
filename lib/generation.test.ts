import { describe, expect, it } from "vitest";
import { met, recipe, studio } from "./generation";
import { SPECS } from "./quality";

describe("synthetic data generation studio", () => {
  it("reads the settings out of the generator script", () => {
    const r = recipe();
    expect(r.seeds.map((s) => s.seed)).toEqual([20261130, 4242, 909, 31337]);
    expect(r.brands.length).toBe(7); expect(r.brands[0]).toMatchObject({ name: "BMW", wr: 0.82, parts: 0.93 });
    expect(r.categories.reduce((t, c) => t + c[1], 0)).toBeCloseTo(1, 9);
    expect(r.history).toBe(72); expect(r.endYm).toBe(2026 * 12 + 10); expect(r.share).toBe(0.08);
    expect(r.tables.map((t) => t.table).sort()).toEqual(SPECS.filter((s) => s.origin === "sample").map((s) => s.table).sort());
  });

  it("fails loudly when a setting is missing rather than showing a blank", () => {
    expect(() => recipe("const nothing = 1;")).toThrow(/generator setting not found/);
  });

  it("judges a setting met within five percent", () => {
    const c = { group: "", item: "", rows: 1 };
    expect(met({ ...c, target: 0.9, measured: 0.93, kind: "share" })).toBe(true);
    expect(met({ ...c, target: 0.9, measured: 0.8, kind: "share" })).toBe(false);
    expect(met({ ...c, target: 0.02, measured: 0.024, kind: "share" })).toBe(true);
    expect(met({ ...c, target: 5000, measured: 5300, kind: "money" })).toBe(false);
  });

  it("measures the real files against the settings", () => {
    const s = studio();
    for (const f of s.files) { expect(f.rows).toBeGreaterThan(0); expect(f.synthetic).toBe(f.rows); }
    expect(s.checks.length).toBe(7 * 4 + 6 + 4);
    for (const c of s.checks) { expect(Number.isFinite(c.measured)).toBe(true); expect(c.rows).toBeGreaterThan(0); }
    for (const g of ["Share of cars sold", "Part category mix"]) expect(s.checks.filter((c) => c.group === g).reduce((t, c) => t + c.measured, 0)).toBeCloseTo(1, 9);
  });
});

import { AS_WRITTEN, batch, isAsWritten, readSettings } from "./generation";

describe("generation studio: trial batches", () => {
  it("reproduces the files on disk exactly when nothing is changed", () => {
    const b = batch(AS_WRITTEN);
    expect(b.tables).toHaveLength(10);
    for (const t of b.tables) { expect(t.same, t.table).toBe(true); expect(t.rows).toBe(t.fileRows); }
    for (const h of b.headlines) expect(h.batch.value).toBe(h.now.value);
    expect(b.checks.filter(met).length).toBe(studio().checks.filter(met).length);
  });

  it("a different seed changes the rows but still follows the settings", () => {
    const b = batch({ ...AS_WRITTEN, seed: 1 });
    expect(b.tables.find((t) => t.table === "dim_vehicle")!.same).toBe(false);
    expect(b.tables.find((t) => t.table === "dim_location")!.same).toBe(true);
    expect(b.checks.filter(met).length).toBeGreaterThanOrEqual(30);
  });

  it("changed settings show up in the batch and in what it is checked against", () => {
    const worse = batch({ ...AS_WRITTEN, parts: -0.1 }), fill = (x: typeof worse) => x.headlines.find((h) => h.now.label === "Parts supplied when requested")!;
    expect(fill(worse).batch.value).toBeLessThan(fill(worse).now.value - 0.07);
    expect(worse.recipe.brands[0].parts).toBeCloseTo(0.83, 9);
    expect(worse.tables.filter((t) => !t.same).map((t) => t.table)).toEqual(["fact_auto_parts_request"]);
    const bigger = batch({ ...AS_WRITTEN, share: 0.12 }), cars = bigger.headlines[0];
    expect(cars.batch.value / cars.now.value).toBeGreaterThan(1.4);
    const short = batch({ ...AS_WRITTEN, history: 36 });
    expect(short.headlines[0].batch.value).toBeLessThan(short.headlines[0].now.value);
  });

  it("reads settings from the address and ignores anything not offered", () => {
    expect(readSettings(() => undefined)).toEqual(AS_WRITTEN);
    expect(readSettings((k) => ({ seed: "2", share: "0.5", parts: "-0.05" } as Record<string, string>)[k])).toEqual({ ...AS_WRITTEN, seed: 2, parts: -0.05 });
    expect(isAsWritten(AS_WRITTEN)).toBe(true);
  });

  it("gives each table back as CSV text", () => {
    const text = batch(AS_WRITTEN).text("dim_location")!;
    expect(text.split("\n")[0]).toBe("location_key,name,location_type,data_origin");
    expect(batch(AS_WRITTEN).text("nope")).toBeNull();
  });
});
