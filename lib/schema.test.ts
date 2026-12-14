import { describe, expect, it } from "vitest";
import { catalog } from "./catalog";
import { loadReal } from "./real";
import { coverage, fileExists, links, loadErd, MAPPING, mirrors, parseErd, STATUSES } from "./schema";

const erd = loadErd();

describe("schema explorer", () => {
  it("parses the design: 68 entities and every relationship line in the file", () => {
    expect(erd.entities.length).toBe(68); expect(erd.relations.length).toBe(117); expect(erd.areas.length).toBe(8);
    const sale = erd.entities.find((e) => e.name === "business.sale")!;
    expect(sale.fields.find((f) => f.name === "id")).toMatchObject({ pk: true, required: true });
    expect(sale.fields.find((f) => f.name === "customer_id")).toMatchObject({ fk: true, required: false });
    expect(erd.relations).toContainEqual({ parent: "business.sale", child: "business.sale_line", field: "sale_id" });
  });

  it("parses a small example", () => {
    const e = parseErd('title T\npackage "a" {\nentity "a.x" as a_x {\n  * id : bigint <<PK>>\n    note : text\n}\nentity "a.y" as a_y {\n  * x_id : bigint <<FK>>\n}\n}\na_x ||--o{ a_y : x_id\n');
    expect(e.title).toBe("T"); expect(e.entities.map((x) => x.fields.length)).toEqual([2, 1]); expect(e.relations).toEqual([{ parent: "a.x", child: "a.y", field: "x_id" }]);
  });

  it("says something about every entity, and every file it names exists", () => {
    expect(Object.keys(MAPPING).sort()).toEqual(erd.entities.map((e) => e.name).sort());
    for (const [name, m] of Object.entries(MAPPING)) { expect(STATUSES).toContain(m.status); expect(m.note.length).toBeGreaterThan(10); if (m.status !== "Not held") { expect(m.by, name).toBeTruthy(); expect(fileExists(m.by!), m.by).toBe(true); } }
    const c = coverage(erd);
    expect(c.reduce((t, r) => t + r.entities, 0)).toBe(68);
    for (const r of c) expect(STATUSES.reduce((t, s) => t + r[s], 0)).toBe(r.entities);
  });

  it("checks the design-shaped files field by field", () => {
    const ms = mirrors(erd);
    expect(ms.length).toBe(5);
    for (const m of ms) { expect(m.rows).toBeGreaterThan(0); expect(m.matched).toBeGreaterThan(0); expect(m.matched).toBeLessThanOrEqual(m.fields.length); }
    expect(ms.find((m) => m.entity === "ml.model")!.fields.find((f) => f.name === "owner_id")!.column).toBeNull();
  });

  it("lists the prototype's own links", () => {
    const l = links(catalog(loadReal()));
    expect(l).toContainEqual({ from: "dim_vehicle", column: "vehicle_model_key", to: "dim_vehicle_model" });
    expect(l.length).toBeGreaterThanOrEqual(6);
  });
});
