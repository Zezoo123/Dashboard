import { describe, expect, it } from "vitest";
import { loadModel } from "./model";
import { chanceAtLeast, histogram, quantile, simInputs, simulate, zFor } from "./montecarlo";
import { SCENARIOS } from "./scenarios";

const model = loadModel();
const KEYS = ["auto_revenue", "car_units", "service_revenue", "service_visits"];

describe("Monte Carlo simulation", () => {
  it("knows that 80% of a normal curve lies within 1.28 standard deviations", () => expect(zFor(0.8)).toBeCloseTo(1.2816, 3));

  it("gives the same answer on every run", () => {
    const s = model.targets.car_units, inp = simInputs(model, s)!;
    expect(simulate(s, inp).mean).toBe(simulate(s, inp).mean);
  });

  it("reproduces the model's own forecast and range month by month", () => {
    for (const k of KEYS) {
      const s = model.targets[k], sim = simulate(s, simInputs(model, s)!);
      sim.monthly.forEach((m, h) => {
        expect(m.p50 / s.forecast[h].value, `${k} median`).toBeGreaterThan(0.98);
        expect(m.p50 / s.forecast[h].value, `${k} median`).toBeLessThan(1.02);
        expect(m.p10 / (s.forecast[h].low as number), `${k} low`).toBeGreaterThan(0.97);
        expect(m.p90 / (s.forecast[h].high as number), `${k} high`).toBeLessThan(1.03);
      });
    }
  });

  it("orders the percentiles and keeps chances between 0 and 1", () => {
    for (const k of KEYS) {
      const s = model.targets[k], sim = simulate(s, simInputs(model, s)!);
      const p10 = quantile(sim.totals, 0.1), p50 = quantile(sim.totals, 0.5), p90 = quantile(sim.totals, 0.9);
      expect(p10).toBeLessThan(p50); expect(p50).toBeLessThan(p90);
      expect(chanceAtLeast(sim.totals, p10)).toBeCloseTo(0.9, 2);
      expect(chanceAtLeast(sim.totals, p90)).toBeCloseTo(0.1, 2);
      expect(histogram(sim.totals).reduce((t, b) => t + b.share, 0)).toBeCloseTo(1, 6);
    }
  });

  it("gives a wider total when the months go wrong together", () => {
    const s = model.targets.auto_revenue, inp = simInputs(model, s)!;
    const width = (rho: number) => { const t = simulate(s, inp, () => 1, rho).totals; return quantile(t, 0.9) - quantile(t, 0.1); };
    expect(width(0)).toBeLessThan(width(inp.rho));
    expect(width(inp.rho)).toBeLessThan(width(1));
  });

  it("moves the whole distribution with a scenario", () => {
    const s = model.targets.car_units, inp = simInputs(model, s)!;
    const mid = (k: keyof typeof SCENARIOS) => quantile(simulate(s, inp, SCENARIOS[k].factor).totals, 0.5);
    expect(mid("disruption")).toBeLessThan(mid("baseline"));
    expect(mid("baseline")).toBeLessThan(mid("recovery"));
  });
});
