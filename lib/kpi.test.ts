import { describe, expect, it } from "vitest";
import { loadDb } from "./data";
import { loadReal } from "./real";
import { allKpis, analyse, KPI_DEFS, reading, revenueDrivers } from "./kpi";

const db = loadDb(), real = loadReal();

describe("KPI drilldown", () => {
  it("gives every measure a finite value, a year-earlier value and one point per month", () => {
    for (const d of KPI_DEFS) for (const months of [3, 6, 12]) {
      const a = analyse(db, real, d.key, months);
      expect(Number.isFinite(a.now) && Number.isFinite(a.prev), d.key).toBe(true);
      expect(a.series).toHaveLength(months);
      expect(a.parts.length).toBeGreaterThan(1);
      expect(reading(a).length).toBeGreaterThan(1);
    }
  });

  it("splits an additive measure into brands that add up to the total and to its change", () => {
    for (const d of KPI_DEFS.filter((x) => x.additive)) {
      const a = analyse(db, real, d.key, 12);
      expect(a.parts.reduce((t, p) => t + p.now, 0)).toBeCloseTo(a.now, 2);
      expect(a.parts.reduce((t, p) => t + (p.contribution ?? 0), 0)).toBeCloseTo(a.now / a.prev - 1, 8);
    }
  });

  it("explains the whole change in revenue with cars, price and after-sales", () => {
    for (const months of [3, 6, 12]) {
      const r = revenueDrivers(db, months);
      expect(r.steps.reduce((t, s) => t + s.change, 0)).toBeCloseTo(r.end - r.start, 2);
    }
  });

  it("shows the same figures in the table as in the drilldown", () => {
    for (const row of allKpis(db, real, 12)) {
      const a = analyse(db, real, row.def.key, 12);
      expect(a.now).toBeCloseTo(row.now, 8);
      expect(a.prev).toBeCloseTo(row.prev, 8);
    }
  });
});
