import { readFileSync } from "node:fs";
import path from "node:path";
import { parseCsv, toDay, toYm } from "./csv";
import type { Db } from "./types";

let cache: Db | null = null;

function read(name: string) {
  return parseCsv(readFileSync(path.join(process.cwd(), "data", `${name}.csv`), "utf8"));
}

/** Loads every sample table once per server process. Swap the CSV files to change the data. */
export function loadDb(): Db {
  if (cache) return cache;
  const models = read("dim_vehicle_model").map((r) => ({
    key: +r.vehicle_model_key, brand: r.make, name: r.model, segment: r.segment, electric: r.powertrain === "Electric",
    alfardan: r.alfardan_brand_flag === "1",
  }));
  const brandOf = new Map(models.map((m) => [m.key, m.brand]));
  const vehicles = read("dim_vehicle").map((r) => ({
    key: +r.vehicle_key, modelKey: +r.vehicle_model_key, brand: brandOf.get(+r.vehicle_model_key) ?? "", saleYm: toYm(r.sale_date),
    locationKey: +r.location_key, customerRef: r.customer_ref, price: +r.net_sales_amount,
  }));
  const vehicleBrand = new Map(vehicles.map((v) => [v.key, v.brand]));
  const visits = read("fact_auto_service_visit").map((r) => ({
    vehicleKey: +r.vehicle_key, brand: vehicleBrand.get(+r.vehicle_key) ?? "", locationKey: +r.location_key, ym: toYm(r.service_date),
    inWarranty: r.warranty_visit_count === "1", repeat: r.repeat_repair_count === "1", amount: +r.net_service_amount,
  }));
  const visitsByVehicle = new Map<number, number[]>();
  for (const v of visits) {
    const list = visitsByVehicle.get(v.vehicleKey);
    if (list) list.push(v.ym); else visitsByVehicle.set(v.vehicleKey, [v.ym]);
  }
  const parts = read("fact_auto_parts_request").map((r) => ({ brand: r.make, locationKey: +r.location_key, category: r.part_category ?? "", ym: toYm(r.request_date), requested: +r.requested_quantity, fulfilled: +r.fulfilled_quantity }));
  const prices = read("fact_auto_price_list").map((r) => ({ modelKey: +r.vehicle_model_key, ym: toYm(r.effective_date), amount: +r.list_price_amount, reason: r.change_reason ?? "" })).sort((a, b) => a.ym - b.ym);
  const locations = read("dim_location").map((r) => ({ key: +r.location_key, name: r.name }));
  const technicians = read("dim_employee_resource").map((r) => ({ key: +r.resource_key, ref: r.pseudonymous_resource_id, locationKey: +r.home_location_key }));
  const certifications = read("bridge_resource_vehicle_model").map((r) => ({ resourceKey: +r.resource_key, modelKey: +r.vehicle_model_key }));
  const market = new Map(read("fact_market_month").map((r) => [toYm(r.month_start), +r.market_units]));
  const brands = [...new Set(models.filter((m) => m.alfardan).map((m) => m.brand))];
  const stock = read("fact_auto_vehicle_stock").map((r) => ({
    key: +r.stock_key, modelKey: +r.vehicle_model_key, brand: brandOf.get(+r.vehicle_model_key) ?? "", arrivalDay: toDay(r.arrival_date),
    location: r.stock_location, status: r.stock_status, price: +r.list_price_amount,
  }));
  const endYm = Math.max(...vehicles.map((v) => v.saleYm)) + 1;
  const asOfDay = Date.UTC(Math.floor(endYm / 12), endYm % 12, 0) / 86400000;
  cache = { vehicles, visits, parts, models, prices, locations, technicians, certifications, stock, market, visitsByVehicle, brands, asOfDay, endYm };
  return cache;
}
