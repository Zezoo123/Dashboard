// Downloads public datasets from Qatar's open data portal (data.gov.qa, CC BY) into data/real/.
// Run with `npm run data:real`. The files are committed, so the app works without network access.
import { writeFileSync } from "node:fs";
import path from "node:path";

const BASE = "https://www.data.gov.qa/api/explore/v2.1/catalog/datasets";
const OUT = path.join(process.cwd(), "data", "real");

async function get(url) {
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  return res.json();
}
const rows = (id, params = {}) => get(`${BASE}/${id}/exports/json?${new URLSearchParams(params)}`);
const clean = (v) => String(v ?? "").replace(/,/g, " ").replace(/\s+/g, " ").trim();
function save(name, header, list) {
  writeFileSync(path.join(OUT, `${name}.csv`), [header.join(","), ...list.map((r) => header.map((h) => clean(r[h])).join(","))].join("\n") + "\n");
  console.log(`${name}.csv  ${list.length} rows`);
  return list.length;
}
const year = (v) => String(v ?? "").slice(0, 4);

const SETS = [
  {
    file: "hotel_performance", id: "accommodation-data-by-segment-date-and-key-metrics-supply-demand-occupancy-adr-revpar",
    header: ["segment", "month", "supply", "demand", "occupancy_rate", "average_daily_rate", "revenue_per_available_room", "census_properties", "census_rooms"],
    load: async (id) => (await rows(id)).map((r) => ({ ...r, segment: String(r.segment).replace(/\+$/, ""), month: r.date })).sort((a, b) => a.segment.localeCompare(b.segment) || a.month.localeCompare(b.month)),
  },
  {
    // The vehicle file has one row per registered vehicle. Only counts are kept, so no row about a person is stored.
    file: "fleet_by_make_year", id: "vehicle", header: ["make_code", "model_year", "status", "vehicles"],
    load: async (id) => (await rows(id, { select: "vehicle_manufacture,model_year,vehicle_status,count(*) as vehicles", group_by: "vehicle_manufacture,model_year,vehicle_status" }))
      .map((r) => ({ make_code: r.vehicle_manufacture, model_year: year(r.model_year), status: r.vehicle_status, vehicles: r.vehicles })).filter((r) => r.make_code),
  },
  {
    file: "fleet_owners", id: "vehicle", header: ["make_code", "owner_type", "nationality_group", "gender", "birth_decade", "vehicles"],
    load: async (id) => {
      const raw = await rows(id, { select: "vehicle_manufacture,owner_type,nationality_group,gender,birth_year,count(*) as vehicles", group_by: "vehicle_manufacture,owner_type,nationality_group,gender,birth_year" });
      const merged = new Map();
      for (const r of raw) {
        if (!r.vehicle_manufacture) continue;
        const y = Number(year(r.birth_year)), decade = y ? `${Math.floor(y / 10) * 10}` : "";
        const key = [r.vehicle_manufacture, r.owner_type ?? "", r.nationality_group ?? "", r.gender ?? "", decade].join("|");
        merged.set(key, (merged.get(key) ?? 0) + r.vehicles);
      }
      return [...merged].map(([k, vehicles]) => { const [make_code, owner_type, nationality_group, gender, birth_decade] = k.split("|"); return { make_code, owner_type, nationality_group, gender, birth_decade, vehicles }; });
    },
  },
  {
    file: "new_vehicles_by_licence", id: "registered-new-vehicles-and-motor-cycles-by-type-of-license", header: ["year", "type_of_license", "total"],
    load: async (id) => (await rows(id)).map((r) => ({ ...r, year: year(r.year) })).sort((a, b) => a.year.localeCompare(b.year) || String(a.type_of_license).localeCompare(String(b.type_of_license))),
  },
  {
    file: "cpi_monthly", id: "consumer-price-index-cpi-by-expenditure-group-monthly", header: ["year", "month", "group_code", "group", "cpi_index"],
    load: async (id) => (await rows(id)).map((r) => ({ ...r, year: year(r.year) })),
  },
  {
    file: "vehicles_parts_trade", id: "trade-data-for-vehicles-and-parts-non-rail", header: ["year", "import", "re_export", "net_import"],
    load: async (id) => (await rows(id)).map((r) => ({ ...r, year: year(r.year) })).sort((a, b) => a.year.localeCompare(b.year)),
  },
];

const sources = [];
for (const set of SETS) {
  const meta = (await get(`${BASE}/${set.id}`)).metas.default;
  const count = save(set.file, set.header, await set.load(set.id));
  sources.push({ file: `${set.file}.csv`, dataset: set.id, title: meta.title, publisher: meta.publisher, licence: meta.license, modified: String(meta.modified).slice(0, 10), rows: count, url: `https://www.data.gov.qa/explore/dataset/${set.id}/` });
}
writeFileSync(path.join(OUT, "sources.json"), JSON.stringify({ fetched: new Date().toISOString().slice(0, 10), portal: "https://www.data.gov.qa", sources }, null, 2) + "\n");
console.log("sources.json written");
