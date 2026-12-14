import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { catalog } from "./catalog";
import { attention, flow, megabytes, storage } from "./control";
import { lastRun, lineage } from "./lineage";
import { loadModel } from "./model";
import { loadQuality } from "./quality";
import { loadReal } from "./real";

const model = loadModel(), real = loadReal(), assets = catalog(real), l = lineage(model, assets), q = loadQuality();

describe("data engineering control center", () => {
  it("adds up file sizes by area", () => {
    const root = mkdtempSync(path.join(tmpdir(), "cc-"));
    for (const d of ["data/real/raw", "data/model", "notebooks/output"]) mkdirSync(path.join(root, d), { recursive: true });
    writeFileSync(path.join(root, "data/a.csv"), "x".repeat(100)); writeFileSync(path.join(root, "data/b.csv"), "x".repeat(50));
    writeFileSync(path.join(root, "data/real/c.csv"), "x".repeat(10)); writeFileSync(path.join(root, "data/real/sources.json"), "{}");
    writeFileSync(path.join(root, "data/real/raw/d.json"), "x".repeat(7)); writeFileSync(path.join(root, "data/model/m.json"), "x".repeat(3));
    expect(storage(root).map((a) => [a.files, a.bytes])).toEqual([[2, 150], [1, 10], [1, 7], [1, 3], [0, 0]]);
    expect(megabytes(2 * 1048576)).toBe("2.0 MB"); expect(megabytes(2048)).toBe("2 KB");
  });

  it("counts the real project", () => {
    const s = storage();
    expect(s[0].files).toBe(assets.filter((a) => a.origin === "sample").length);
    expect(s[1].files).toBe(assets.filter((a) => a.origin === "public").length);
    for (const a of s) expect(a.bytes).toBeGreaterThan(0);
    const f = flow(assets, l, q, model);
    expect(f.map((x) => x.name)).toEqual(["Sources", "Collected", "Checked", "Modelled", "Shown"]);
    expect(f[1].count).toBe(String(l.inputs.length)); expect(f[2].count).toBe(String(q.checks.length));
  });

  it("lists what needs attention, worst first, from the other screens' counts", () => {
    const items = attention(q, l, lastRun(model, real.fetched).stages), rank = { Act: 0, Watch: 1, Fine: 2 };
    for (let i = 1; i < items.length; i++) expect(rank[items[i - 1].level]).toBeLessThanOrEqual(rank[items[i].level]);
    const failing = q.checks.filter((c) => c.failed > 0).length;
    expect(items.some((i) => i.title.startsWith(`${failing} of ${q.checks.length} quality rules`))).toBe(failing > 0);
    const broken = attention(q, l, [{ name: "X", what: "", when: "", ok: false, detail: "" }]);
    expect(broken[0]).toMatchObject({ level: "Act" });
  });
});
