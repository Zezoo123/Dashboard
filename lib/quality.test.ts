import { describe, expect, it } from "vitest";
import { loadModel } from "./model";
import { checkTable, DIMENSIONS, loadQuality, passRate, scores, SPECS, unusualMonths } from "./quality";

const q = loadQuality();
const spec = { table: "t", label: "t", origin: "sample" as const, key: ["id"], date: { col: "day", grain: "day" as const }, everyMonth: true, numbers: { amount: { min: 0 } }, refs: [{ col: "owner", table: "o", key: "id", what: "an owner" }] };
const row = (id: string, day: string, amount: string, owner: string) => ({ id, day, amount, owner });

describe("data quality checks", () => {
  it("passes a clean table", () => {
    const r = checkTable(spec, { t: [row("1", "2026-01-05", "10", "a"), row("2", "2026-02-05", "0", "a")], o: [{ id: "a" }] }, 2026 * 12 + 1);
    expect(r.checks.every((c) => c.failed === 0)).toBe(true); expect(r.first).toBe("2026-01"); expect(r.last).toBe("2026-02");
  });

  it("catches each kind of fault", () => {
    const rows = [row("1", "2026-01-05", "10", "a"), row("1", "2026-02-30", "-4", "zz"), row("3", "2026-04-01", "", "a")];
    const r = checkTable(spec, { t: rows, o: [{ id: "a" }] }, 2026 * 12 + 5), failed = (d: string) => r.checks.filter((c) => c.dimension === d).reduce((t, c) => t + c.failed, 0);
    expect(failed("Completeness")).toBe(1);   // the empty amount
    expect(failed("Uniqueness")).toBe(1);     // id 1 twice
    expect(failed("Validity")).toBe(2);       // 30 February, and a negative amount
    expect(failed("Consistency")).toBe(1);    // owner zz does not exist
    expect(failed("Timeliness")).toBe(3);     // February and March missing, and it stops before the latest month
  });

  it("scores are shares of values that passed", () => {
    expect(passRate([{ table: "t", origin: "sample", dimension: "Validity", rule: "r", checked: 200, failed: 5 }])).toBeCloseTo(0.975, 9);
    const s = scores(q.checks);
    expect(s.byDimension.map((d) => d.dimension)).toEqual(DIMENSIONS);
    for (const d of s.byDimension) { expect(d.rate).toBeGreaterThan(0.9); expect(d.rate).toBeLessThanOrEqual(1); }
    expect(s.overall).toBeCloseTo(s.byDimension.reduce((t, d) => t + d.rate, 0) / s.byDimension.length, 12);
  });

  it("checks every file and agrees with the notebook on row counts", () => {
    expect(q.tables.length).toBe(SPECS.length);
    for (const c of q.checks) { expect(c.failed).toBeLessThanOrEqual(c.checked); expect(c.checked).toBeGreaterThan(0); }
    const rows = (t: string) => q.tables.find((x) => x.table === t)!.rows, inputs = loadModel().run.inputs;
    expect(rows("dim_vehicle")).toBe(inputs.find((i) => i.contract.includes("vehicle_sales"))!.rows);
    expect(rows("fact_auto_service_visit")).toBe(inputs.find((i) => i.contract.includes("service"))!.rows);
    expect(rows("fact_auto_parts_request")).toBe(inputs.find((i) => i.contract.includes("parts"))!.rows);
  });

  it("flags a sudden jump but not steady growth", () => {
    const steady = Array.from({ length: 30 }, (_, i) => ({ ym: i, rows: Math.round(100 * 1.02 ** i) }));
    expect(unusualMonths(steady)).toEqual([]);
    const jump = steady.map((p, i) => (i === 20 ? { ...p, rows: p.rows * 2 } : p)), found = unusualMonths(jump);
    expect(found.map((f) => f.ym)).toContain(20); expect(found.find((f) => f.ym === 20)!.change).toBeGreaterThan(0.9);
  });
});
