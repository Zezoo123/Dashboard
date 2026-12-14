import { describe, expect, it } from "vitest";
import { loadDb } from "./data";
import { monthlyRevenue, monthlyUnits } from "./automotive";
import { allSeries, chartRows, driftState, ensemble, explain, groupPushes, loadModel, seriesFor, shower, spread, totals } from "./model";

// These tests tie the notebook's export to the website's own data: if the sample data changes and the notebook
// is not re-run, they fail, which is the signal to re-run notebooks/forecasting.ipynb.
const db = loadDb(), m = loadModel();

describe("forecast model export", () => {
  it("was trained on the same months the site shows", () => {
    const s = m.targets.car_units;
    expect(s.trainedTo).toBe(db.endYm - 1);
    expect(s.history.slice(-24)).toEqual(monthlyUnits(db, "All", db.endYm - 24, db.endYm));
    const r = m.targets.auto_revenue, site = monthlyRevenue(db, "All", db.endYm - 12, db.endYm);
    r.history.slice(-12).forEach((v, i) => expect(Math.abs(v - site[i])).toBeLessThan(1));
  });

  it("has a units and a revenue series for every brand on the site", () => {
    for (const b of db.brands) {
      const u = seriesFor(m, "car_units", b), r = seriesFor(m, "auto_revenue", b);
      expect(u, b).not.toBeNull(); expect(r, b).not.toBeNull();
      expect(u!.history.slice(-6)).toEqual(monthlyUnits(db, b, db.endYm - 6, db.endYm));
    }
    expect(seriesFor(m, "car_units", "No Such Brand")).toBeNull();
  });

  it("uses the middle of the six models, inside its own range", () => {
    for (const s of allSeries(m)) {
      expect(s.forecast).toHaveLength(m.run.horizon);
      for (const p of s.forecast) {
        expect(p.ym).toBeGreaterThan(s.trainedTo);
        const xs = Object.values(p.members).filter((v): v is number => v != null).sort((a, b) => a - b);
        if (xs.length === 6) expect(Math.abs(p.value - (xs[2] + xs[3]) / 2) / p.value).toBeLessThan(0.001);
        if (p.low != null && p.high != null) { expect(p.low).toBeLessThanOrEqual(p.value); expect(p.high).toBeGreaterThanOrEqual(p.value); }
      }
    }
    expect(ensemble(m).map((x) => x.key)).toEqual(["ets", "theta", "sarima", "ridge", "boosting", "pooled"]);
  });

  it("explains the linear model exactly: usual level times the pushes gives its forecast", () => {
    for (const s of allSeries(m).filter((x) => x.explain)) for (const h of s.explain!.byH) {
      const rebuilt = (h.usual + 1) * Object.values(h.groups).reduce((t, g) => t * (1 + g), 1) - 1;
      expect(Math.abs(rebuilt - h.forecast) / h.forecast, `${s.key} h${h.h}`).toBeLessThan(0.01);
    }
    const share = Object.values(m.targets.car_units.explain!.importance).reduce((a, b) => a + b, 0);
    expect(share).toBeCloseTo(1, 2);
  });

  it("builds chart rows, totals and sentences from a series", () => {
    const s = m.targets.car_units, rows = chartRows(s, 24), t = totals(s);
    expect(rows).toHaveLength(24 + s.forecast.length);
    expect(rows[23].actual).toBe(s.history[s.history.length - 1]);
    expect(rows[24].actual).toBeNull();
    expect(t.next).toBeCloseTo(s.forecast.reduce((a, p) => a + p.value, 0), 6);
    expect(totals(s, () => 0.5).next).toBeCloseTo(t.next / 2, 6);
    expect(spread(s).every((x) => x.low <= x.high)).toBe(true);
    expect(groupPushes(s).length).toBeGreaterThan(0);
    const why = explain(s, m, shower(s));
    expect(why.map((w) => w.title)).toEqual(expect.arrayContaining(["Against the same months last year", "Track record", "What it cannot know"]));
    expect(why.every((w) => !/NaN|undefined|Infinity/.test(w.text))).toBe(true);
  });

  it("scores every tested forecast and reads drift from the two halves", () => {
    for (const s of Object.values(m.targets)) {
      const d = driftState(s);
      if (!s.score) { expect(d.state).toBe("Not tested"); continue; }
      expect(s.score.mape).toBeGreaterThan(0); expect(s.score.byH).toHaveLength(m.run.horizon);
      expect(["Steady", "Getting worse", "Runs low", "Runs high"]).toContain(d.state);
    }
  });
});
