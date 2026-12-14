// Real public data from Qatar's open data portal (data.gov.qa, CC BY), downloaded by scripts/fetch-real-data.mjs.
// Nothing here is Alfardan's own data: it is the market around the Group.
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseCsv, toYm } from "./csv";

export type HotelMonth = { segment: string; ym: number; supply: number; demand: number; adr: number; rooms: number; properties: number };
export type FleetRow = { make: string; year: number; status: string; vehicles: number };
export type OwnerRow = { make: string; nationality: string; gender: string; decade: number; vehicles: number };
export type Source = { file: string; dataset: string; title: string; publisher: string; licence: string; modified: string; rows: number; url: string };
export type Real = { hotel: HotelMonth[]; fleet: FleetRow[]; owners: OwnerRow[]; newVehicles: { year: number; type: string; total: number }[]; sources: Source[]; fetched: string };

let cache: Real | null = null;
const dir = () => path.join(process.cwd(), "data", "real");
const read = (name: string) => parseCsv(readFileSync(path.join(dir(), `${name}.csv`), "utf8"));

export function loadReal(): Real {
  if (cache) return cache;
  const meta = JSON.parse(readFileSync(path.join(dir(), "sources.json"), "utf8")) as { fetched: string; sources: Source[] };
  cache = {
    hotel: read("hotel_performance").map((r) => ({ segment: r.segment, ym: toYm(`${r.month}-01`), supply: +r.supply, demand: +r.demand, adr: +r.average_daily_rate, rooms: +r.census_rooms, properties: +r.census_properties })),
    fleet: read("fleet_by_make_year").map((r) => ({ make: r.make_code, year: +r.model_year, status: r.status, vehicles: +r.vehicles })).filter((r) => r.year > 0),
    owners: read("fleet_owners").map((r) => ({ make: r.make_code, nationality: r.nationality_group, gender: r.gender, decade: +r.birth_decade, vehicles: +r.vehicles })),
    newVehicles: read("new_vehicles_by_licence").map((r) => ({ year: +r.year, type: r.type_of_license, total: +r.total })),
    sources: meta.sources, fetched: meta.fetched,
  };
  return cache;
}
export const sourceFor = (real: Real, file: string) => real.sources.find((s) => s.file === `${file}.csv`);

// ---------- Hotels ----------

export const HOTEL_SEGMENTS = ["Qatar", "5 Star Hotels", "4 Star Hotels", "3 Star Hotels", "1 & 2 Star Hotels", "Deluxe Apartments", "Standard Apartments"];
export const segmentLabel = (s: string) => (s === "Qatar" ? "All accommodation" : s);

/** One segment's months in date order. */
export const hotelSeries = (rows: HotelMonth[], segment: string) => rows.filter((r) => r.segment === segment).sort((a, b) => a.ym - b.ym);

/**
 * Hotel performance for months from `fromYm` (inclusive) to `toYm` (exclusive), weighted properly:
 *   occupancy = room nights sold / room nights available
 *   rate      = room revenue / room nights sold
 *   revenue per available room = room revenue / room nights available
 * Room revenue is rebuilt as each month's rate times its nights sold.
 */
export function hotelPeriod(series: HotelMonth[], fromYm: number, toYm: number) {
  let supply = 0, demand = 0, revenue = 0;
  for (const r of series) if (r.ym >= fromYm && r.ym < toYm) { supply += r.supply; demand += r.demand; revenue += r.adr * r.demand; }
  return { supply, demand, revenue, occupancy: supply ? demand / supply : 0, adr: demand ? revenue / demand : 0, revpar: supply ? revenue / supply : 0 };
}
export const hotelMonth = (r: HotelMonth) => ({ occupancy: r.supply ? r.demand / r.supply : 0, adr: r.adr, revpar: r.supply ? (r.adr * r.demand) / r.supply : 0 });

// ---------- Registered vehicles ----------

/** Make codes as the Ministry of Interior writes them. Land Rover and Range Rover are filed separately and counted together here. */
export const ALFARDAN_MAKES: Record<string, string> = { BMW: "BMW", MIN: "MINI", LAN: "Land Rover", RAN: "Land Rover", JAG: "Jaguar", MAS: "Maserati", FER: "Ferrari", AST: "Aston Martin" };
/** Names for the codes that are unambiguous. Others are shown as the code itself. */
const MAKE_NAMES: Record<string, string> = { TOY: "Toyota", NIS: "Nissan", CHE: "Chevrolet", MER: "Mercedes-Benz", MIT: "Mitsubishi", GMC: "GMC", HON: "Honda", FOR: "Ford", KIA: "Kia", LEX: "Lexus", HYU: "Hyundai", SUZ: "Suzuki", MAZ: "Mazda", JEE: "Jeep", POR: "Porsche", AUD: "Audi", CAD: "Cadillac", DOD: "Dodge", ISU: "Isuzu", REN: "Renault", INF: "Infiniti", PEU: "Peugeot", BEN: "Bentley", ...ALFARDAN_MAKES };
export const makeName = (code: string) => MAKE_NAMES[code] ?? code;
export const isAlfardan = (code: string) => code in ALFARDAN_MAKES;

/** Registered vehicles per make (codes that share a name are added together), largest first. */
export function fleetByMake(fleet: FleetRow[]) {
  const m = new Map<string, { name: string; vehicles: number; ours: boolean }>();
  for (const r of fleet) { const name = makeName(r.make), g = m.get(name) ?? { name, vehicles: 0, ours: isAlfardan(r.make) }; g.vehicles += r.vehicles; m.set(name, g); }
  return [...m.values()].sort((a, b) => b.vehicles - a.vehicles);
}

/** For each model year: all registered vehicles, those of Alfardan's brands, and the share. A stand-in for market share by year. */
export function fleetShareByYear(fleet: FleetRow[], fromYear: number, toYear: number) {
  const brands = [...new Set(Object.values(ALFARDAN_MAKES))];
  const rows = Array.from({ length: toYear - fromYear + 1 }, (_, i) => ({ year: fromYear + i, total: 0, ours: 0, share: 0, byBrand: Object.fromEntries(brands.map((b) => [b, 0])) as Record<string, number> }));
  for (const r of fleet) {
    const row = rows[r.year - fromYear]; if (!row) continue;
    row.total += r.vehicles;
    if (isAlfardan(r.make)) { row.ours += r.vehicles; row.byBrand[ALFARDAN_MAKES[r.make]] += r.vehicles; }
  }
  rows.forEach((r) => (r.share = r.total ? r.ours / r.total : 0));
  return { brands, rows };
}

/** How old the fleet is in `asOfYear`: average age, and how much of it is past a three-year warranty. */
export function fleetAge(fleet: FleetRow[], asOfYear: number, only: (make: string) => boolean = () => true) {
  let n = 0, years = 0, out = 0;
  for (const r of fleet) {
    if (!only(r.make) || r.status !== "ACTIVE") continue;
    const age = Math.max(0, asOfYear - r.year);
    n += r.vehicles; years += age * r.vehicles; if (age > 3) out += r.vehicles;
  }
  return { vehicles: n, averageAge: n ? years / n : 0, outOfWarranty: out, outShare: n ? out / n : 0 };
}

/** Owners split by one attribute, as counts, for Alfardan's brands or for everyone. */
export function ownerMix(owners: OwnerRow[], by: "nationality" | "gender" | "decade", only: (make: string) => boolean = () => true) {
  const m = new Map<string, number>();
  for (const r of owners) if (only(r.make)) { const k = String(r[by]); m.set(k, (m.get(k) ?? 0) + r.vehicles); }
  const total = [...m.values()].reduce((t, v) => t + v, 0);
  return [...m].map(([key, vehicles]) => ({ key, vehicles, share: total ? vehicles / total : 0 })).sort((a, b) => b.vehicles - a.vehicles);
}
