import { describe, expect, it } from "vitest";
import { loadDb } from "./data";
import { ALL, DATASETS, DEFAULT, facts, MAX_SERIES, readSpec, run, specParams, title, toCsv, type Spec } from "./report";

const db = loadDb();
const spec = (over: Partial<Spec>): Spec => ({ ...DEFAULT, ...over });
const sum = (xs: (number | null)[]) => xs.reduce<number>((a, b) => a + (b ?? 0), 0);

describe("report builder", () => {
  it("adds up to the same total however the rows are grouped", () => {
    const plain = db.vehicles.filter((v) => v.saleYm >= db.endYm - 12).reduce((a, v) => a + v.price, 0);
    for (const by of ["month", "brand", "model", "segment", "location"] as const) {
      const r = run(db, spec({ by }));
      expect(r.total).toBeCloseTo(plain, 0);
      expect(sum(r.rowTotals)).toBeCloseTo(plain, 0);
    }
    expect(run(db, spec({})).rows).toHaveLength(12);
  });

  it("splits into series that add back to each row and to the total", () => {
    const r = run(db, spec({ split: "brand" }));
    r.rows.forEach((_, i) => expect(sum(r.cells[i])).toBeCloseTo(r.rowTotals[i] as number, 0));
    expect(sum(r.seriesTotals)).toBeCloseTo(r.total as number, 0);
    expect(r.series.length).toBeLessThanOrEqual(MAX_SERIES + 1);
  });

  it("folds extra series into Other without losing anything", () => {
    const r = run(db, spec({ data: "parts", measure: "requested", by: "brand", split: "category", months: 0 }));
    const plain = db.parts.reduce((a, p) => a + p.requested, 0);
    expect(r.total).toBe(plain);
    expect(sum(r.seriesTotals)).toBe(plain);
    if (r.folded) expect(r.series[r.series.length - 1]).toBe("Other");
  });

  it("filters narrow the rows read", () => {
    const all = run(db, spec({ measure: "units" })), brand = db.brands[0], one = run(db, spec({ measure: "units", brand }));
    expect(one.read).toBeLessThan(all.read);
    expect(one.total).toBe(db.vehicles.filter((v) => v.brand === brand && v.saleYm >= db.endYm - 12).length);
  });

  it("works out averages and rates from their parts, not by averaging averages", () => {
    const avg = run(db, spec({ measure: "average", by: "brand" })), rev = run(db, spec({ by: "brand" })), units = run(db, spec({ measure: "units", by: "brand" }));
    expect(avg.total).toBeCloseTo((rev.total as number) / (units.total as number), 4);
    const fill = run(db, spec({ data: "parts", measure: "fill", by: "month" }));
    for (const v of fill.rowTotals) { expect(v).toBeGreaterThan(0); expect(v).toBeLessThanOrEqual(1); }
  });

  it("compares with the same period a year earlier", () => {
    const now = run(db, spec({ measure: "units" })), before = run(db, spec({ measure: "units" }), 12);
    expect(before.to).toBe((now.to as number) - 12);
    expect(before.total).toBe(db.vehicles.filter((v) => v.saleYm >= db.endYm - 24 && v.saleYm < db.endYm - 12).length);
  });

  it("falls back to safe choices for anything not allowed in the address", () => {
    const s = readSpec(db, { data: "nope", months: "7", brand: "Nobody", measure: "x", by: "category", split: "month", view: "pie" });
    expect(s).toEqual(DEFAULT);
    // a rate may be split only over time
    expect(readSpec(db, { data: "parts", measure: "fill", by: "brand", split: "category" }).split).toBe("");
    expect(readSpec(db, { data: "parts", measure: "fill", by: "month", split: "category" }).split).toBe("category");
    expect(specParams(DEFAULT)).toEqual({});
    expect(specParams(spec({ brand: db.brands[0] }))).toEqual({ brand: db.brands[0] });
  });

  it("writes a CSV with one line per group and a total", () => {
    const s = spec({ by: "brand" }), r = run(db, s), lines = toCsv(s, r).trim().split("\n");
    expect(lines[0]).toBe("Brand,Sales revenue,data_origin");
    expect(lines).toHaveLength(r.rows.length + 2);
    expect(lines[lines.length - 1].startsWith("Total,")).toBe(true);
    expect(title(s)).toBe("Sales revenue by brand, last 12 months");
  });

  it("every data set has rows and every row a brand and a location", () => {
    for (const d of DATASETS) {
      const rows = facts(db)[d.key];
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.every((f) => f.brand && f.location !== "Unknown")).toBe(true);
    }
    expect(ALL).toBe("All");
  });
});
