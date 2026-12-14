import { describe, expect, it } from "vitest";
import { EVENTS, KINDS } from "./events";
import { loadModel } from "./model";
import { byKind, byYear, register, statusOf } from "./monitor";
import { loadReal } from "./real";

const model = loadModel(), now = model.targets.car_units.trainedTo + 1, rows = register(model, loadReal(), now);

describe("event register", () => {
  it("lists every event once, newest first, each with a kind and a date", () => {
    expect(rows.length).toBe(EVENTS.length);
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
    rows.forEach((r, i) => { expect(KINDS).toContain(r.kind); expect(r.to).toBeGreaterThanOrEqual(r.from); expect(r.when.length).toBeGreaterThan(3); if (i) expect(r.from).toBeLessThanOrEqual(rows[i - 1].from); });
  });

  it("sorts events into past, active and coming", () => {
    expect(statusOf({ from: 10, to: 12 }, 13)).toBe("Past"); expect(statusOf({ from: 10, to: 12 }, 12)).toBe("Active now"); expect(statusOf({ from: 14, to: 15 }, 13)).toBe("Coming");
    expect(rows.filter((r) => r.status === "Coming").every((r) => r.from > now)).toBe(true);
  });

  it("finds every event on the model's list and tests it", () => {
    for (const e of model.events) { const r = rows.find((x) => x.name === e.name); expect(r, e.name).toBeDefined(); expect(r!.modelKey).toBe(e.group); expect(r!.tested.length).toBeGreaterThan(0); expect(r!.clear.every((c) => c.clear)).toBe(true); }
    expect(rows.filter((r) => r.kind === "Calendar").every((r) => r.use.text === "Ramadan input")).toBe(true);
  });

  it("counts by year and by kind add up to the register", () => {
    expect(byYear(rows).reduce((t, y) => t + y.total, 0)).toBe(rows.length);
    for (const y of byYear(rows)) expect(KINDS.reduce((t, k) => t + y[k], 0)).toBe(y.total);
    expect(byKind(rows).reduce((t, k) => t + k.count, 0)).toBe(rows.length);
  });
});
