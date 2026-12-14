import { describe, expect, it } from "vitest";
import { loadModel } from "./model";
import { loadReal } from "./real";
import { believable, brandMix, comparisons, seasonalIndex, seasonality } from "./validation";

const model = loadModel(), real = loadReal();

describe("synthetic data validation", () => {
  it("builds a seasonal index that averages one and skips incomplete years", () => {
    const flat = Array(24).fill(10); expect(seasonalIndex(flat, 2020 * 12, 2020, 2021)!.every((v) => Math.abs(v - 1) < 1e-9)).toBe(true);
    const peaky = Array.from({ length: 24 }, (_, i) => (i % 12 === 11 ? 220 : 20)), idx = seasonalIndex(peaky, 2020 * 12, 2020, 2021)!;
    expect(idx.reduce((t, v) => t + v, 0) / 12).toBeCloseTo(1, 9); expect(idx[11]).toBeGreaterThan(5);
    expect(seasonalIndex(Array(6).fill(1), 2020 * 12, 2020, 2020)).toBeNull();
  });

  it("compares brand mix as shares that add up to one", () => {
    const m = brandMix(real, 2021, 2024);
    expect(m.rows.reduce((t, r) => t + r.sample, 0)).toBeCloseTo(1, 9); expect(m.rows.reduce((t, r) => t + r.real, 0)).toBeCloseTo(1, 9);
    expect(m.overlap).toBeGreaterThan(0); expect(m.overlap).toBeLessThanOrEqual(1);
    expect(m.realShare).toBeGreaterThan(0); expect(m.realShare).toBeLessThan(1);
  });

  it("runs every believability check on real rows", () => {
    const b = believable();
    expect(b.length).toBe(10);
    for (const c of b) { expect(c.rows).toBeGreaterThan(0); expect(c.found.length).toBeGreaterThan(0); }
  });

  it("gives a verdict for each comparison and never calls a part-covered event comparable", () => {
    const s = seasonality(model);
    expect(s.months.length).toBe(12); expect(s.toYear).toBeGreaterThanOrEqual(s.fromYear);
    const cs = comparisons(model, real, 2021, 2024);
    expect(cs.length).toBeGreaterThanOrEqual(4);
    for (const c of cs) expect(["Close", "Different", "Not comparable"]).toContain(c.verdict);
    const war = cs.find((c) => c.what.includes("war")); if (war && war.real.includes("first")) expect(war.verdict).toBe("Not comparable");
  });
});
