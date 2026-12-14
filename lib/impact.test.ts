import { describe, expect, it } from "vitest";
import { loadModel } from "./model";
import { loadReal } from "./real";
import { impact, impactEvents, measures, measuresFor, type ImpactEvent, type Measure } from "./impact";

const model = loadModel(), ms = measures(model, loadReal()), es = impactEvents(model);
const flat = (values: number[], kind: Measure["kind"] = "count"): Measure => ({ key: "x", label: "x", unit: "", kind, origin: "sample", from: 100, values, group: "Sample dealership" });
const ev: ImpactEvent = { key: "e", name: "e", from: 136, to: 138, planned: false };

describe("event impact", () => {
  it("finds no effect when nothing changed", () => {
    const i = impact(flat(Array(60).fill(50)), ev, [ev])!;
    expect(i.effect).toBeCloseTo(0, 9); expect(i.gap).toBeCloseTo(0, 9); expect(i.backAfter).toBe(1); expect(i.clear).toBe(false);
  });

  it("measures a known fall and its recovery", () => {
    const v = Array(60).fill(100); v[36] = v[37] = v[38] = 70; v[39] = 80; v[40] = 90; v[41] = 100;
    const i = impact(flat(v), ev, [ev])!;
    expect(i.effect).toBeCloseTo(-0.3, 9); expect(i.gap).toBeCloseTo(-90, 9); expect(i.covered).toBe(3);
    expect(i.backAfter).toBe(3); expect(i.usual).toBeCloseTo(0, 9); expect(i.clear).toBe(true);
  });

  it("compares a long event with the year before it began, not with itself", () => {
    const v = Array(72).fill(100); for (let k = 36; k < 52; k++) v[k] = 60;
    const long: ImpactEvent = { ...ev, to: 151 }, i = impact(flat(v), long, [long])!;
    expect(i.covered).toBe(16); expect(i.effect).toBeCloseTo(-0.4, 9);
  });

  it("returns nothing when the data stops before the event", () => expect(impact(flat(Array(30).fill(1)), ev, [ev])).toBeNull());

  it("gives a finite result for every event and measure that has data", () => {
    let n = 0;
    for (const e of es) for (const m of measuresFor(ms, e)) {
      const i = impact(m, e, es); if (!i) continue; n++;
      expect(Number.isFinite(i.effect), `${e.name} ${m.key}`).toBe(true);
      expect(i.covered).toBeGreaterThan(0); expect(i.covered).toBeLessThanOrEqual(i.length);
      if (i.gap !== null) expect(i.gap).toBeCloseTo(i.actual - i.expected, 3);
    }
    expect(n).toBeGreaterThan(25);
  });
});
