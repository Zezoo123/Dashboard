import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { catalog } from "./catalog";
import { KPI_DEFS } from "./kpi";
import { CONTRACT_TABLES, DRIVER_DOWNLOAD, impactOf, lastRun, lineage, MEASURE_TABLES, reach, TARGET_INPUTS } from "./lineage";
import { loadModel } from "./model";
import { loadReal } from "./real";

const model = loadModel(), real = loadReal(), l = lineage(model, catalog(real));
const ids = new Set(l.inputs.map((i) => i.id));

describe("data lineage", () => {
  it("covers every forecast and every measure, and every input it names exists", () => {
    expect(Object.keys(TARGET_INPUTS).sort()).toEqual(Object.keys(model.targets).sort());
    expect(Object.keys(MEASURE_TABLES).sort()).toEqual(KPI_DEFS.map((d) => d.key).sort());
    expect(Object.keys(CONTRACT_TABLES).sort()).toEqual(model.run.inputs.map((i) => i.contract).sort());
    expect(Object.keys(DRIVER_DOWNLOAD).sort()).toEqual(model.drivers.map((d) => d.name).sort());
    expect(l.flows.length).toBe(Object.keys(model.targets).length + KPI_DEFS.length);
    for (const f of l.flows) { expect(f.inputs.length).toBeGreaterThan(0); for (const i of f.inputs) expect(ids.has(i)).toBe(true); expect(f.screens.length).toBeGreaterThan(0); }
  });

  it("matches what the notebook really reads", () => {
    const nb = readFileSync("notebooks/forecasting.ipynb", "utf8");
    for (const t of Object.values(CONTRACT_TABLES).flat()) expect(nb).toContain(`${t}.csv`);
    expect(nb).toContain("events.csv");
    for (const d of model.downloads) expect(ids.has(`raw:${d.source}`)).toBe(true);
  });

  it("gives each forecast the outside series the run says it used", () => {
    for (const d of model.drivers) {
      const raw = l.inputs.find((i) => i.id.startsWith(`raw:${DRIVER_DOWNLOAD[d.name]}`))!;
      expect(impactOf(l, raw.id).forecasts.map((f) => f.id).sort()).toEqual([...d.usedBy].sort());
    }
    expect(l.unused.filter((i) => i.kind === "Download").length).toBe(model.drivers.filter((d) => d.usedBy.length === 0).length);
  });

  it("ranks inputs by what depends on them", () => {
    const r = reach(l);
    for (let i = 1; i < r.length; i++) expect(r[i - 1].forecasts.length + r[i - 1].measures.length).toBeGreaterThanOrEqual(r[i].forecasts.length + r[i].measures.length);
    const v = impactOf(l, "dim_vehicle");
    expect(v.forecasts.map((f) => f.id).sort()).toEqual(["auto_revenue", "car_revenue", "car_units"]);
    expect(v.measures.length).toBe(4);
    expect(new Set(v.screens.map((s) => s.path)).size).toBe(v.screens.length);
  });

  it("reports the last run in order", () => {
    const run = lastRun(model, real.fetched);
    expect(run.stages.length).toBe(6);
    expect(run.minutes).toBeGreaterThan(0);
    expect(run.stages[3].ok).toBe(true);
  });
});
