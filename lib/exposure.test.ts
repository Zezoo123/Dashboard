import { describe, expect, it } from "vitest";
import { brandRisk, correlation, matrix, ranking, strength, together } from "./exposure";
import { impactEvents, type Measure } from "./impact";
import { loadModel } from "./model";
import { loadReal } from "./real";

const model = loadModel(), real = loadReal(), mx = matrix(model, real);
const m = (key: string, from: number, values: number[]): Measure => ({ key, label: key, unit: "", kind: "count", origin: "sample", from, values, group: "Sample dealership" });

describe("business exposure", () => {
  it("tests every measure against every event, skipping what does not apply", () => {
    expect(mx.cells.length).toBe(mx.measures.length * mx.events.length);
    for (const c of mx.cells.filter((x) => x.event.key === "policy" && x.measure.group === "Hotel market")) expect(c.result).toBeNull();
    const rows = ranking(mx.cells);
    expect(rows.length).toBe(mx.measures.length);
    for (const r of rows) { expect(r.hits).toBeLessThanOrEqual(r.tested); if (r.worst) { expect(r.worst.effect).toBeLessThan(0); expect(r.worst.clear).toBe(true); } }
    for (let i = 1; i < rows.length; i++) expect(rows[i - 1].worst?.effect ?? 0).toBeLessThanOrEqual(rows[i].worst?.effect ?? 0);
  });

  it("computes correlation", () => {
    const xs = Array.from({ length: 12 }, (_, i) => i);
    expect(correlation(xs, xs.map((x) => 2 * x + 1))).toBeCloseTo(1, 9);
    expect(correlation(xs, xs.map((x) => -x))).toBeCloseTo(-1, 9);
    expect(correlation(xs.slice(0, 5), xs.slice(0, 5))).toBeNull();
    expect(correlation(xs, xs.map(() => 3))).toBeNull();
    expect(strength(0.7)).toBe("Move together strongly"); expect(strength(0.1)).toBe("No clear link"); expect(strength(null)).toBe("Too few months");
  });

  it("leaves event months and the year after out of the calm comparison", () => {
    const a = m("a", 100, Array.from({ length: 60 }, (_, i) => 100 + 10 * Math.sin(i / 3) + i)), b = m("b", 100, a.values.map((v) => v * 2));
    const p = together(a, b, [{ key: "x", name: "x", from: 120, to: 122, planned: false }]);
    expect(p.months).toBe(48); expect(p.calmMonths).toBe(48 - 15);
    expect(p.all).toBeCloseTo(1, 6); expect(p.calm).toBeCloseTo(1, 6);
  });

  it("splits forecast revenue by brand and only applies clear, fully covered effects", () => {
    for (const e of impactEvents(model)) {
      const r = brandRisk(model, e);
      expect(r.brands.reduce((t, b) => t + b.share, 0)).toBeCloseTo(1, 9);
      expect(r.concentration).toBeGreaterThanOrEqual(1); expect(r.concentration).toBeLessThanOrEqual(r.brands.length);
      for (const b of r.brands) if (b.atRisk !== null) { expect(b.result!.clear).toBe(true); expect(b.result!.covered).toBe(b.result!.length); expect(b.atRisk).toBeCloseTo(b.result!.effect * b.forecast, 3); }
      expect(r.atRisk).toBeCloseTo(r.brands.reduce((t, b) => t + (b.atRisk ?? 0), 0), 3);
    }
  });
});
