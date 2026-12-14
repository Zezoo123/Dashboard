import { describe, expect, it } from "vitest";
import type { ImpactEvent, Measure } from "./impact";
import { catchRate, inject, monthsToCatch, placements, smallestCaught, trial, weight } from "./simulation";

// A steady series with a small repeating wobble: 100 months, about 2% year-on-year noise.
const wobble = [0, 0.02, -0.01, 0.015, -0.02, 0.01, 0.005, -0.015, 0.02, -0.005, 0.01, -0.01, 0.012];
const m: Measure = { key: "t", label: "Test", unit: "cars", kind: "count", origin: "sample", from: 24000, values: Array.from({ length: 100 }, (_, i) => 1000 * (1 + wobble[i % wobble.length])), group: "Sample dealership" };
const events: ImpactEvent[] = [{ key: "x", name: "Real event", from: 24040, to: 24042, planned: false }];

describe("event simulation", () => {
  it("writes the event into a copy and leaves the original alone", () => {
    const c = inject(m, 24050, 3, -0.2, "sudden");
    expect(c.values[50]).toBeCloseTo(m.values[50] * 0.8); expect(c.values[53]).toBe(m.values[53]); expect(m.values[50]).toBeCloseTo(1000 * (1 + wobble[50 % 13]));
    expect([0, 1, 2].map((i) => weight("gradual", i, 3))).toEqual([1 / 3, 2 / 3, 1]);
    expect(inject(m, 24050, 3, -0.3, "gradual").values[50]).toBeCloseTo(m.values[50] * 0.9);
  });

  it("only places an event where no real event is in it or the year before", () => {
    const ps = placements(m, 3, events);
    expect(ps[0]).toBe(24012); expect(ps).not.toContain(24038); expect(ps).not.toContain(24054); expect(ps).toContain(24055); expect(ps[ps.length - 1]).toBe(24097);
  });

  it("measures a made-up fall close to its true size and flags it", () => {
    const r = trial(m, 24070, 3, -0.2, "sudden", events)!;
    expect(r.effect).toBeGreaterThan(-0.24); expect(r.effect).toBeLessThan(-0.16); expect(r.clear).toBe(true);
  });

  it("catches big falls always, tiny ones rarely, and finds the threshold between", () => {
    expect(catchRate(m, 3, -0.3, "sudden", events).rate).toBe(1);
    expect(catchRate(m, 3, 0, "sudden", events).rate).toBeLessThan(0.3);
    const s = smallestCaught(m, 3, "sudden", events)!;
    expect(s).toBeGreaterThan(0); expect(s).toBeLessThan(0.1);
    expect(catchRate(m, 3, -s, "sudden", events).rate).toBeGreaterThanOrEqual(0.8);
    expect(smallestCaught(m, 3, "gradual", events)!).toBeGreaterThanOrEqual(s);
    expect(monthsToCatch(m, -0.3, events)).toBe(1);
  });
});
