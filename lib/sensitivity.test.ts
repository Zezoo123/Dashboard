import { describe, expect, it } from "vitest";
import { loadModel, totals } from "./model";
import { breakEven, effectOf, halfYearMoves, revenueAt, sensitivity } from "./sensitivity";

const s = sensitivity(loadModel());

describe("sensitivity analysis", () => {
  it("starts from the model's own revenue forecast", () => {
    expect(s.base).toBeCloseTo(totals(loadModel().targets.auto_revenue).next, 0);
    expect(s.carPart + s.workshopPart).toBeCloseTo(s.base, 0);
    expect(s.units * s.price).toBeCloseTo(s.carPart, 0);
    expect(revenueAt(s, 0, 0, 0)).toBeCloseTo(s.base, 0);
    expect(s.workshopPart).toBeGreaterThan(0);
  });

  it("gives cars sold and price the same effect, and workshop income a smaller one", () => {
    expect(effectOf(s, "cars", 0.1)).toBeCloseTo(effectOf(s, "price", 0.1), 0);
    expect(effectOf(s, "cars", 0.1)).toBeCloseTo(s.carPart * 0.1, 0);
    expect(effectOf(s, "workshop", 0.1)).toBeCloseTo(s.workshopPart * 0.1, 0);
    expect(effectOf(s, "cars", -0.1)).toBeCloseTo(-effectOf(s, "cars", 0.1), 0);
  });

  it("finds the move that brings revenue to a target", () => {
    for (const k of ["cars", "price", "workshop"] as const) {
      const x = breakEven(s, k, s.lastYear);
      if (x !== null) expect(s.base + effectOf(s, k, x)).toBeCloseTo(s.lastYear, 0);
    }
    expect(breakEven(s, "workshop", s.base - s.workshopPart * 2)).toBeNull();
  });

  it("puts every likely range around the base, low below high", () => {
    for (const a of s.assumptions) {
      expect(a.low, a.label).toBeLessThanOrEqual(0); expect(a.high, a.label).toBeGreaterThanOrEqual(0);
      expect(a.revLow, a.label).toBeLessThanOrEqual(s.base + 1); expect(a.revHigh, a.label).toBeGreaterThanOrEqual(s.base - 1);
    }
  });

  it("measures half-year moves", () => {
    const flat = halfYearMoves(Array(24).fill(10), Array(24).fill(2));
    expect(flat.length).toBe(13); expect(Math.max(...flat.map(Math.abs))).toBeCloseTo(0, 9);
    expect(halfYearMoves([...Array(6).fill(10), ...Array(6).fill(11)], Array(12).fill(1))[0]).toBeCloseTo(0.1, 9);
  });
});
