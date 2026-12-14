import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { connectors, governed, questions, settings } from "./admin";
import { catalog } from "./catalog";
import { loadModel } from "./model";
import { loadReal } from "./real";
import { ALL_SCREENS } from "./screens";

const model = loadModel(), real = loadReal();

describe("admin registers", () => {
  it("lists settings with a value, a real file and real screens", () => {
    const codes = new Set(ALL_SCREENS.map((s) => s.code));
    const ss = settings(model);
    expect(ss.length).toBeGreaterThanOrEqual(12);
    for (const s of ss) { expect(s.value.length, s.name).toBeGreaterThan(0); expect(s.value).not.toMatch(/NaN|undefined/); expect(existsSync(s.where), s.where).toBe(true); for (const c of s.screens) expect(codes.has(c), c).toBe(true); }
    expect(ss.find((s) => s.name === "Months forecast ahead")!.value).toBe(String(model.run.horizon));
  });

  it("shows only the public sources as connected", () => {
    const cs = connectors(model, real.fetched);
    expect(cs.filter((c) => c.state === "Connected").map((c) => c.name)).toEqual(["Qatar Open Data portal", "US Federal Reserve (FRED)"]);
    expect(cs[0].address).toContain("data.gov.qa");
    for (const c of cs.filter((x) => x.state === "Connected")) expect(c.lastUsed).toMatch(/^\d{4}-\d{2}-\d{2}/);
  });

  it("covers every data set and flags sample files that would hold personal data", () => {
    const assets = catalog(real), rows = governed(assets);
    expect(rows.length).toBe(assets.length);
    expect(rows.find((r) => r.table === "dim_vehicle")!.issues.length).toBe(1);
    expect(rows.filter((r) => r.origin === "Real public").every((r) => r.licence === "CC BY")).toBe(true);
    expect(questions(rows).length).toBe(6);
  });
});
