import { describe, expect, it } from "vitest";
import { loadDb } from "./data";
import { EXAMPLES, followUps, keyPoints, phrase, say, understand } from "./assistant";
import { DATASETS, DEFAULT, readSpec, run, type Spec } from "./report";
import { STARTERS } from "./repository";

const db = loadDb();
const read = (q: string) => understand(db, q).spec;
const spec = (over: Partial<Spec>): Spec => ({ ...DEFAULT, ...over });

describe("reporting assistant", () => {
  it("reads the measure, grouping, period and filters out of a question", () => {
    expect(read("Show me sales revenue by brand for the last 6 months")).toEqual(spec({ by: "brand", months: 6 }));
    expect(read("How many cars did we sell each month, split by brand?")).toEqual(spec({ measure: "units", split: "brand" }));
    expect(read("What is the average service bill at each location?")).toEqual(spec({ data: "service", measure: "average", by: "location" }));
    expect(read("Parts fill rate by category over the last two years")).toEqual(spec({ data: "parts", measure: "fill", by: "category", months: 24 }));
    expect(read("Which model sold the most BMW cars?")).toEqual(spec({ measure: "units", by: "model", brand: "BMW" }));
    expect(read("Repeat repairs by brand, all history")).toEqual(spec({ data: "service", measure: "repeat", by: "brand", months: 0 }));
    expect(read("service revenue at The Pearl as a table")).toEqual(spec({ data: "service", location: "The Pearl", view: "table" }));
    expect(read("workshop revenue trend for Land Rover")).toEqual(spec({ data: "service", brand: "Land Rover", chart: "line" }));
  });

  it("does not mistake the period for a grouping", () => {
    expect(read("revenue by brand last 12 months")?.by).toBe("brand");
    expect(read("cars sold in the last 6 months")).toEqual(spec({ measure: "units", months: 6 }));
  });

  it("says so when it had to change what was asked", () => {
    const a = understand(db, "sales revenue for the last 7 months");
    expect(a.spec?.months).toBe(6); expect(a.notes[0]).toMatch(/7 months.*nearest.*6 months/);
    const b = understand(db, "workshop visits by model");
    expect(b.spec?.by).toBe("month"); expect(b.notes[0]).toMatch(/cannot be grouped by model/);
    const c = understand(db, "average price by brand and segment");
    expect(c.spec).toEqual(spec({ measure: "average", by: "brand" })); expect(c.notes[0]).toMatch(/rate or an average/);
  });

  it("shows which words it used, and marks what it assumed", () => {
    const r = understand(db, "BMW revenue by model");
    const part = (l: string) => r.parts.find((p) => p.label === l)!;
    expect(part("Measure")).toMatchObject({ value: "Sales revenue (car sales)", from: "revenue" });
    expect(part("Grouped by")).toMatchObject({ value: "Model", from: "model" });
    expect(part("Period")).toMatchObject({ value: "Last 12 months", from: null });
    expect(part("Brand")).toMatchObject({ value: "BMW", from: "BMW" });
  });

  it("refuses what it cannot report on and points elsewhere", () => {
    const r = understand(db, "Forecast hotel occupancy for next quarter");
    expect(r.spec).toBeNull();
    expect(r.cannot.map((c) => c.topic)).toEqual(["Forecasts", "Hotels"]);
    expect(understand(db, "hello there").spec).toBeNull();
    expect(understand(db, "").spec).toBeNull();
    const mixed = understand(db, "profit and revenue by brand");
    expect(mixed.spec?.by).toBe("brand"); expect(mixed.cannot[0].topic).toBe("Profit and cost");
  });

  it("reads its own phrasing back to the same report, for every measure and the starter reports", () => {
    const specs: Spec[] = STARTERS.map(([, over]) => spec(over));
    for (const d of DATASETS) for (const m of d.measures) for (const by of d.fields) specs.push(readSpec(db, { data: d.key, measure: m.key, by, months: "24", brand: "BMW" }));
    specs.push(spec({ data: "service", location: "Al Markhiya", months: 0 }), spec({ data: "parts", measure: "fill", split: "category" }));
    for (const s of specs) expect(read(phrase(s)), phrase(s)).toEqual({ ...s, chart: "column" });
  });

  it("offers follow-up questions that each lead to a different report", () => {
    const s = spec({}), f = followUps(db, s);
    expect(f.length).toBeGreaterThanOrEqual(3);
    for (const x of f) { expect(x.spec).not.toEqual(s); expect(read(x.text)).toEqual(x.spec); }
  });

  it("writes key points from the figures", () => {
    const s = spec({ by: "brand" }), r = run(db, s), points = keyPoints(s, r, run(db, s, 12));
    expect(points[0]).toContain(say(s, r.total)); expect(points[0]).toMatch(/on the same months a year earlier/);
    expect(points[1]).toContain(r.rows[0]);
    const t = spec({ data: "parts", measure: "fill" }), tp = keyPoints(t, run(db, t), run(db, t, 12));
    expect(tp[0]).toMatch(/points on a year earlier|unchanged/); expect(tp[1]).toMatch(/highest month/);
    expect(keyPoints(s, run(db, spec({ brand: "Nobody" })), null)).toHaveLength(1);
    for (const q of EXAMPLES.slice(0, 6)) { const x = read(q)!; for (const p of keyPoints(x, run(db, x), run(db, x, 12))) expect(p).not.toMatch(/NaN|undefined|Infinity/); }
  });
});
