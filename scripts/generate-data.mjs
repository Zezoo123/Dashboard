// Generates synthetic sample data in the shape of the v0.5 star schema.
// Every row is made up. Run: npm run data
//
// The same code also runs inside the site: the Generation Studio (S38) calls generate() with other settings to make a
// trial batch in memory. Only "npm run data" writes files, and it always uses the settings as written here.
// The body of generate() is deliberately not indented: the studio reads the settings out of this source line by line.
import { writeFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";

function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Options (all optional): seed = number added to every seed; history = months of sales history; share = share of the
 *  market the dealership takes; parts = change to every brand's chance of supplying a part (0.05 = five points);
 *  retention = change to every brand's chance of a customer returning for service. Returns { table: { header, rows } }. */
export function generate(opt = {}) {
const out = {}, shift = opt.seed ?? 0;
const R = rng(20261130 + shift);
const jit = (p) => 1 + (R() * 2 - 1) * p;
const END = 2026 * 12 + 10;            // November 2026, as year*12 + monthIndex
const HISTORY = opt.history ?? 72;                    // months of sales history
const ymDate = (ym, day = 15) => `${Math.floor(ym / 12)}-${String((ym % 12) + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
const csv = (name, header, rows) => { out[name] = { header, rows }; };

const locations = [[1, "Industrial Area", "Service centre"], [2, "Lusail", "Service centre"], [3, "Jery Al Samur", "Service centre"], [4, "Al Markhiya", "Service centre"], [5, "The Pearl", "Service centre"]];
const brands = [
  { name: "BMW", base: 150, wr: 0.82, or: 0.47, parts: 0.93, rep: 0.038, ticket: 5200, loc: [1, 2, 3] },
  { name: "MINI", base: 40, wr: 0.76, or: 0.41, parts: 0.92, rep: 0.04, ticket: 3400, loc: [1, 2, 3] },
  { name: "Land Rover", base: 95, wr: 0.78, or: 0.4, parts: 0.88, rep: 0.049, ticket: 6200, loc: [1, 4] },
  { name: "Jaguar", base: 12, wr: 0.72, or: 0.33, parts: 0.86, rep: 0.051, ticket: 5800, loc: [1, 4] },
  { name: "Maserati", base: 9, wr: 0.8, or: 0.45, parts: 0.9, rep: 0.035, ticket: 8400, loc: [1, 5] },
  { name: "Ferrari", base: 6, wr: 0.93, or: 0.72, parts: 0.94, rep: 0.021, ticket: 19000, loc: [5] },
  { name: "Aston Martin", base: 4, wr: 0.89, or: 0.64, parts: 0.91, rep: 0.026, ticket: 16400, loc: [1, 5] },
];
// Studio overrides. With no options these add zero and change nothing.
const chance = (v, by = 0) => (by ? Math.min(0.99, Math.max(0.01, v + by)) : v);
brands.forEach((b) => { b.parts = chance(b.parts, opt.parts); b.wr = chance(b.wr, opt.retention); b.or = chance(b.or, opt.retention); });
// brand, segment, current list price, (unused), (unused), electric, share of brand sales
const modelDefs = [
  ["BMW", "Large SUV", 420000, 0, 0, 0, 0.3], ["BMW", "Mid-size SUV", 285000, 0, 0, 0, 0.35], ["BMW", "Saloon", 310000, 0, 0, 0, 0.25], ["BMW", "Electric SUV", 335000, 0, 0, 1, 0.1],
  ["MINI", "Compact", 165000, 0, 0, 0, 0.8], ["MINI", "Electric compact", 178000, 0, 0, 1, 0.2],
  ["Land Rover", "Large SUV", 510000, 0, 0, 0, 0.6], ["Land Rover", "Mid-size SUV", 340000, 0, 0, 0, 0.4],
  ["Jaguar", "Saloon", 295000, 0, 0, 0, 1], ["Maserati", "Mid-size SUV", 430000, 0, 0, 0, 0.6], ["Maserati", "Saloon", 520000, 0, 0, 0, 0.4],
  ["Ferrari", "Sports", 1450000, 0, 0, 0, 1], ["Aston Martin", "Sports", 1120000, 0, 0, 0, 0.5], ["Aston Martin", "Large SUV", 980000, 0, 0, 0, 0.5],
];

// Calibrated to public figures for Qatar (see README, "Real public data"):
// about 88,000 new vehicles sold in 2025; January to June 2026 was 34,325, down 18.5% on the same half of 2025.
// January to September 2026 was 52,913 (down 17.4%), which puts July to September at about 6,200 a month.
// October and November 2026 have no published figure yet, so they are held at the July to September rate.
const MARKET_2025 = 88000 / 12;
const marketLevel = (ym) => {
  const y = Math.floor(ym / 12), half = ym % 12 < 6 ? 0 : 1;
  if (y >= 2026) return half === 0 ? 34325 / 6 : (52913 - 34325) / 3;
  if (y === 2025) return half === 0 ? 34325 / 0.815 / 6 : (88000 - 34325 / 0.815) / 6;
  return MARKET_2025;
};
// Alfardan brands are about 8% of recent model-year cars in the Ministry of Interior registration extract.
const SHARE = opt.share ?? 0.08;
{ const scale = (SHARE * MARKET_2025) / brands.reduce((t, b) => t + b.base, 0); brands.forEach((b) => (b.base *= scale)); }

csv("dim_location", ["location_key", "name", "location_type", "data_origin"], locations.map((l) => [...l, "synthetic"]));

// List-price history. Uses its own seed so the sales, visits and parts data stay the same as before.
const PR = rng(4242 + shift);
const FIRST = END - HISTORY + 1;
const ELECTRIC_LAUNCH = END - 30;
const yearlyRise = { BMW: 0.03, MINI: 0.025, "Land Rover": 0.04, Jaguar: 0.02, Maserati: 0.035, Ferrari: 0.05, "Aston Martin": 0.045 };
const special = [ // [ym, brand or model name, multiplier, reason]
  [2022 * 12 + 6, "BMW", 1.05, "Supply-chain surcharge"], [2022 * 12 + 6, "MINI", 1.05, "Supply-chain surcharge"], [2022 * 12 + 6, "Land Rover", 1.06, "Supply-chain surcharge"],
  [2025 * 12 + 3, "BMW Electric SUV", 0.94, "Electric range repriced"], [2025 * 12 + 3, "MINI Electric compact", 0.95, "Electric range repriced"],
  [2025 * 12 + 9, "Land Rover Large SUV", 1.03, "New trim content"],
  [2026 * 12 + 5, "Jaguar Saloon", 0.91, "Run-out pricing before model ends"],
];
const models = [], priceRows = [], listHistory = [];
modelDefs.forEach((m, i) => {
  const key = i + 1, name = `${m[0]} ${m[1]}`, start = m[5] ? ELECTRIC_LAUNCH : FIRST;
  models.push([key, m[0], name, m[1], m[5] ? "Electric" : "Combustion", 1, "synthetic"]);
  const steps = [[start, 1, m[5] ? "Launch price" : "Opening price"]];
  for (let y = Math.floor(start / 12) + 1; y <= Math.floor(END / 12); y++) {
    if (m[0] === "Jaguar" && y === 2026) continue;                     // no new model year before run-out
    steps.push([y * 12, 1 + yearlyRise[m[0]] * (0.7 + 0.6 * PR()), `Model year ${y}`]);
  }
  special.forEach(([ym, who, f, reason]) => { if ((who === m[0] || who === name) && ym > start) steps.push([ym, f * (0.99 + 0.02 * PR()), reason]); });
  steps.sort((a, b) => a[0] - b[0]);
  const scale = m[2] / steps.reduce((p, s) => p * s[1], 1);              // end exactly on today's list price
  let level = scale;
  const hist = steps.map(([ym, f, reason]) => { level *= f; const amount = Math.round(level / 1000) * 1000; priceRows.push([key, ymDate(ym, 1), amount, reason, "synthetic"]); return [ym, amount]; });
  listHistory.push(hist);
});
const listAt = (mi, ym) => { let p = listHistory[mi][0][1]; for (const [at, amount] of listHistory[mi]) if (at <= ym) p = amount; return p; };
// Share knocked off list price at sale: brand norm, plus Ramadan and year-end offers, plus wider discounts as sales slowed this year.
const baseDiscount = { BMW: 0.05, MINI: 0.04, "Land Rover": 0.06, Jaguar: 0.09, Maserati: 0.08, Ferrari: 0, "Aston Martin": 0.02 };
const ramadan = new Set([2021 * 12 + 3, 2022 * 12 + 3, 2023 * 12 + 2, 2023 * 12 + 3, 2024 * 12 + 2, 2025 * 12 + 2, 2026 * 12 + 1, 2026 * 12 + 2]);
const discount = (brand, ym) => {
  if (brand === "Ferrari") return 0;
  const back = END - ym;
  return baseDiscount[brand] + (ramadan.has(ym) ? 0.025 : 0) + (ym % 12 === 11 ? 0.015 : 0) + (back < 12 ? 0.003 * (11 - back) : 0);
};
csv("dim_vehicle_model", ["vehicle_model_key", "make", "model", "segment", "powertrain", "alfardan_brand_flag", "data_origin"], models);
csv("fact_auto_price_list", ["vehicle_model_key", "effective_date", "list_price_amount", "change_reason", "data_origin"], priceRows);

const vehicles = [], visits = [], market = [];
let vKey = 0, visitKey = 0, cust = 10000;
for (let ym = END - HISTORY + 1; ym <= END; ym++) {
  const back = END - ym;
  if (back < 24) market.push([ymDate(ym, 1), Math.round(marketLevel(ym) * jit(0.06)), "synthetic"]);
  brands.forEach((b) => {
    const decline = marketLevel(ym) / MARKET_2025;                     // Alfardan's sales move with the market
    modelDefs.forEach((m, mi) => {
      if (m[0] !== b.name) return;
      if (m[5] && back > 30) return;                                   // electric models are recent
      const n = Math.max(0, Math.round(b.base * m[6] * jit(0.15) * decline));
      for (let i = 0; i < n; i++) {
        vKey++; cust += 1 + Math.floor(R() * 3);
        const loc = b.loc[Math.floor(R() * b.loc.length)];
        vehicles.push([vKey, mi + 1, ymDate(ym, 1 + Math.floor(R() * 27)), loc, `C-${cust}`, Math.round(listAt(mi, ym) * (1 - discount(b.name, ym)) * jit(0.015)), "synthetic"]);
        for (let k = 1; 12 * k + 1 <= back + 0; k++) {                 // one service due every 12 months
          const visitYm = ym + 12 * k + Math.floor(R() * 2);
          if (visitYm > END) break;
          const recent = Math.max(0, 12 - (END - visitYm));           // retention slips over the last year
          const p = k <= 3 ? b.wr - 0.003 * recent : b.or - 0.007 * recent;
          if (R() < p) {
            visitKey++;
            visits.push([visitKey, ymDate(visitYm, 1 + Math.floor(R() * 27)), vKey, loc, k <= 3 ? 1 : 0, R() < b.rep ? 1 : 0, Math.round(b.ticket * jit(0.35)), "synthetic"]);
          } else if (k > 3 && R() < 0.55) break;                       // many lost customers do not come back
        }
      }
    });
  });
}
csv("dim_vehicle", ["vehicle_key", "vehicle_model_key", "sale_date", "location_key", "customer_ref", "net_sales_amount", "data_origin"], vehicles);
csv("fact_auto_service_visit", ["service_visit_key", "service_date", "vehicle_key", "location_key", "warranty_visit_count", "repeat_repair_count", "net_service_amount", "data_origin"], visits);
csv("fact_market_month", ["month_start", "market_units", "data_origin"], market);

// Part categories use their own seed so the rest of the data is unchanged. Weights are rough workshop mix.
const CR = rng(909 + shift);
const partCategories = [["Service items", 0.34], ["Brakes and suspension", 0.2], ["Body and glass", 0.16], ["Electrical", 0.14], ["Tyres and wheels", 0.1], ["High-voltage battery", 0.06]];
const pick = (weighted) => { let x = CR(); for (const [name, w] of weighted) { if ((x -= w) < 0) return name; } return weighted[0][0]; };
const parts = [];
for (let ym = END - 23; ym <= END; ym++) brands.forEach((b) => {
  const lines = Math.round(b.base * 0.9 * jit(0.1));
  for (let i = 0; i < lines; i++) { const req = 1 + Math.floor(R() * 4); let ful = 0; for (let q = 0; q < req; q++) if (R() < b.parts) ful++; parts.push([ymDate(ym, 1 + Math.floor(R() * 27)), b.name, b.loc[Math.floor(R() * b.loc.length)], req, ful, pick(partCategories), "synthetic"]); }
});
csv("fact_auto_parts_request", ["request_date", "make", "location_key", "requested_quantity", "fulfilled_quantity", "part_category", "data_origin"], parts);

const techs = [], certs = [];
let tKey = 0;
locations.forEach((l) => { const n = l[0] === 1 ? 26 : 10 + Math.floor(R() * 5); for (let i = 0; i < n; i++) { tKey++; techs.push([tKey, `T-${String(tKey).padStart(3, "0")}`, l[0], "Technician", "synthetic"]); } });
modelDefs.forEach((m, mi) => {
  const b = brands.find((x) => x.name === m[0]);
  b.loc.forEach((loc) => {
    const pool = techs.filter((t) => t[2] === loc);
    let want = m[5] ? Math.max(0, Math.round(R() * 3) - 1) : 2 + Math.round(R() * 3);
    const start = Math.floor(R() * pool.length);
    for (let i = 0; i < Math.min(want, pool.length); i++) certs.push([pool[(start + i) % pool.length][0], mi + 1, ymDate(END - 3 - Math.floor(R() * 30), 1), "synthetic"]);
  });
});
csv("dim_employee_resource", ["resource_key", "pseudonymous_resource_id", "home_location_key", "role", "data_origin"], techs);
csv("bridge_resource_vehicle_model", ["resource_key", "vehicle_model_key", "certified_from", "data_origin"], certs);

// Unsold stock on the last day of the data. Own seed. Slow sellers and electric models carry more days of stock.
const SR = rng(31337 + shift);
const END_DAY = Date.UTC(Math.floor(END / 12), (END % 12) + 1, 0) / 86400000;   // last day of the final month, in days
const dayDate = (d) => new Date(d * 86400000).toISOString().slice(0, 10);
const cover = { BMW: 55, MINI: 60, "Land Rover": 75, Jaguar: 150, Maserati: 120, Ferrari: 35, "Aston Martin": 90 };  // target days of stock
const stock = [];
let sKey = 0;
modelDefs.forEach((m, mi) => {
  const b = brands.find((x) => x.name === m[0]);
  const perDay = (b.base * m[6]) / 30;
  const units = Math.max(2, Math.round(perDay * cover[m[0]] * (m[5] ? 1.6 : 1) * (0.85 + 0.3 * SR())));
  for (let i = 0; i < units; i++) {
    sKey++;
    const tail = SR() < (m[0] === "Jaguar" || m[5] ? 0.3 : 0.12);                // some cars sit much longer
    const age = Math.floor(tail ? 90 + SR() * 200 : -Math.log(1 - SR() * 0.98) * cover[m[0]] * 0.45);
    const x = SR();
    const where = age < 6 && x < 0.6 ? "In transit" : x < 0.55 ? "Logistics hub" : "Showroom";
    const status = where === "In transit" ? "In transit" : SR() < 0.14 ? "Reserved" : "Available";
    stock.push([sKey, mi + 1, dayDate(END_DAY - age), where, status, listAt(mi, END), "synthetic"]);
  }
});
csv("fact_auto_vehicle_stock", ["stock_key", "vehicle_model_key", "arrival_date", "stock_location", "stock_status", "list_price_amount", "data_origin"], stock);
return out;
}

/** One generated table as the text of a CSV file. */
export const toCsv = (table) => [table.header.join(","), ...table.rows.map((r) => r.join(","))].join("\n") + "\n";

// Run from the command line (npm run data): write every table to data/ with the settings as written above.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  mkdirSync("data", { recursive: true });
  for (const [name, table] of Object.entries(generate())) { writeFileSync(`data/${name}.csv`, toCsv(table)); console.log(name, table.rows.length); }
}
