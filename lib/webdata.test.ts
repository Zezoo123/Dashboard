import { describe, expect, it } from "vitest";
import { EVENTS } from "./events";
import { loadModel } from "./model";
import { loadReal } from "./real";
import { citedSites, collected, facts, hostOf, kindOf, steps } from "./webdata";

const model = loadModel(), real = loadReal(), items = collected(real, model);

describe("web data register", () => {
  it("lists every collected file with its size, rows and date", () => {
    expect(items.filter((i) => i.group === "Files for the screens").length).toBe(real.sources.length);
    expect(items.filter((i) => i.group === "Downloads for the model").length).toBeGreaterThanOrEqual(model.downloads.length);
    for (const i of items) { expect(i.bytes).toBeGreaterThan(0); expect(i.rows).toBeGreaterThan(0); expect(i.fetched).toMatch(/^\d{4}-\d{2}-\d{2}$/); }
  });

  it("marks a download as used only when the run read it and a forecast kept it", () => {
    for (const d of model.drivers) { const i = items.find((x) => x.use.startsWith(d.label))!; expect(i, d.label).toBeTruthy(); expect(i.used).toBe(d.usedBy.length > 0); }
    for (const i of items.filter((x) => x.name.startsWith("customs_"))) expect(i.used).toBe(true);
    for (const i of items.filter((x) => x.use.startsWith("Read by nothing"))) expect(i.used).toBe(false);
  });

  it("classifies a website by its host", () => {
    expect(hostOf("https://www.thenationalnews.com/travel/x")).toBe("thenationalnews.com");
    expect(kindOf("https://www.data.gov.qa/explore/dataset/x/")).toBe("Official open data");
    expect(kindOf("https://example.org/a")).toBe("Other website");
  });

  it("lists every stated fact once, cited or not, and counts citations by site", () => {
    const fs = facts(model);
    expect(fs.length).toBe(EVENTS.filter((e) => e.kind !== "Calendar").length);
    expect(fs.filter((f) => f.source).length).toBe(EVENTS.filter((e) => e.kind !== "Calendar" && e.source).length);
    expect(citedSites(fs).reduce((t, s) => t + s.facts, 0)).toBe(fs.filter((f) => f.source).length);
    for (const s of citedSites(fs)) expect(s.kind).not.toBe("Other website");
    expect(steps(items, model).map((s) => s.name)).toEqual(["Collect", "Process", "Extract", "Structure"]);
  });
});
