import { describe, expect, it } from "vitest";
import type { Db } from "./types";
import { ALL, discountFor, kpis, listPriceAt, overdue, priceChanges, priceHistory, priceSummary, readiness, retentionAt, shortfalls } from "./metrics";
import { backtestError, customerBook, customerFlow, monthlyRevenue, revenueOutlook, customerList, customerSegments, customerStatus, forecastSeries, forecastWithRange, monthlyUnits, oldestStock, partsBreakdown, partsMatrix, retentionCohorts, revenueBridge, seasonGrid, statusByBrand, stockAging, warrantySummary } from "./automotive";
import { delta } from "./format";
import { loadDb } from "./data";
import { fleetAge, fleetByMake, fleetShareByYear, hotelPeriod, hotelSeries, isAlfardan, loadReal, ownerMix } from "./real";

// A tiny hand-made database where every answer can be worked out on paper.
const END = 2026 * 12 + 11; // data runs to November 2026
const TODAY = 20787;        // any day number works; ages are measured back from it
function tiny(): Db {
  const vehicles = [
    { key: 1, modelKey: 1, brand: "BMW", saleYm: END - 24, locationKey: 1, customerRef: "C-1", price: 300000 }, // in warranty, serviced
    { key: 2, modelKey: 1, brand: "BMW", saleYm: END - 24, locationKey: 1, customerRef: "C-2", price: 300000 }, // in warranty, not serviced
    { key: 3, modelKey: 1, brand: "BMW", saleYm: END - 60, locationKey: 1, customerRef: "C-3", price: 300000 }, // out of warranty, not serviced
    { key: 4, modelKey: 2, brand: "MINI", saleYm: END - 60, locationKey: 1, customerRef: "C-4", price: 150000 }, // out of warranty, serviced
    { key: 5, modelKey: 1, brand: "BMW", saleYm: END - 2, locationKey: 1, customerRef: "C-5", price: 320000 },  // too new to be due
  ];
  const visits = [
    { vehicleKey: 1, brand: "BMW", locationKey: 1, ym: END - 3, inWarranty: true, repeat: false, amount: 4000 },
    { vehicleKey: 4, brand: "MINI", locationKey: 1, ym: END - 2, inWarranty: false, repeat: true, amount: 2000 },
    { vehicleKey: 3, brand: "BMW", locationKey: 1, ym: END - 20, inWarranty: true, repeat: false, amount: 4000 },
  ];
  const visitsByVehicle = new Map<number, number[]>();
  visits.forEach((v) => visitsByVehicle.set(v.vehicleKey, [...(visitsByVehicle.get(v.vehicleKey) ?? []), v.ym]));
  return {
    vehicles, visits, visitsByVehicle,
    parts: [{ brand: "BMW", locationKey: 1, category: "Brakes", ym: END - 1, requested: 10, fulfilled: 9 }, { brand: "MINI", locationKey: 2, category: "Filters", ym: END - 1, requested: 10, fulfilled: 7 }],
    // Two unsold BMWs (10 and 100 days old) and one MINI (200 days old).
    stock: [
      { key: 1, modelKey: 1, brand: "BMW", arrivalDay: TODAY - 10, location: "Showroom", status: "Available", price: 330000 },
      { key: 2, modelKey: 1, brand: "BMW", arrivalDay: TODAY - 100, location: "Logistics hub", status: "Available", price: 330000 },
      { key: 3, modelKey: 2, brand: "MINI", arrivalDay: TODAY - 200, location: "Showroom", status: "Reserved", price: 160000 },
    ],
    asOfDay: TODAY,
    models: [
      { key: 1, brand: "BMW", name: "BMW Saloon", segment: "Saloon", electric: false, alfardan: true },
      { key: 2, brand: "MINI", name: "MINI Compact", segment: "Compact", electric: true, alfardan: true },
    ],
    // BMW Saloon: 250k from 30 months ago, 300k from 14 months ago, 330k from 3 months ago. MINI: 160k from 5 months ago.
    prices: [
      { modelKey: 1, ym: END - 30, amount: 250000, reason: "Opening price" },
      { modelKey: 1, ym: END - 14, amount: 300000, reason: "Model year" },
      { modelKey: 2, ym: END - 5, amount: 160000, reason: "Launch price" },
      { modelKey: 1, ym: END - 3, amount: 330000, reason: "Surcharge" },
    ],
    locations: [{ key: 1, name: "Industrial Area" }, { key: 2, name: "Lusail" }],
    technicians: [{ key: 1, ref: "T-001", locationKey: 1 }, { key: 2, ref: "T-002", locationKey: 1 }],
    certifications: [{ resourceKey: 1, modelKey: 1 }, { resourceKey: 2, modelKey: 1 }, { resourceKey: 1, modelKey: 2 }],
    market: new Map([[END - 2, 50], [END - 1, 50]]),
    brands: ["BMW", "MINI"], endYm: END,
  };
}

describe("retention", () => {
  it("counts only cars old enough to be due, and splits by warranty", () => {
    const r = retentionAt(tiny(), ALL, END);
    expect(r.due).toBe(4);
    expect(r.retained).toBe(2);
    expect(r.rate).toBe(0.5);
    expect(r.rateW).toBe(0.5); // cars 1 and 2
    expect(r.rateO).toBe(0.5); // cars 3 and 4
  });
  it("filters by brand", () => {
    expect(retentionAt(tiny(), "MINI", END).rate).toBe(1);
    expect(retentionAt(tiny(), "BMW", END).rate).toBeCloseTo(1 / 3);
  });
});

describe("kpis", () => {
  it("adds up sales, share, parts and repeat repairs for the period", () => {
    const k = kpis(tiny(), ALL, END - 3, END);
    expect(k.units).toBe(1);                 // only car 5 was sold in the period
    expect(k.share).toBeCloseTo(1 / 100);
    expect(k.revenueNew).toBe(320000);
    expect(k.revenueAfter).toBe(6000);
    expect(k.parts).toBeCloseTo(16 / 20);    // summed quantities, not an average of rates
    expect(k.repeat).toBe(0.5);
  });
});

describe("overdue", () => {
  it("lists due cars with no visit in the last 12 months, longest first", () => {
    const list = overdue(tiny(), ALL, END);
    expect(list.map((o) => o.customerRef)).toEqual(["C-2", "C-3"]);
    expect(list[0].monthsOverdue).toBe(12); // never serviced, bought 24 months ago
    expect(list[1].monthsOverdue).toBe(8);  // last visit 20 months ago
  });
});

describe("price history", () => {
  it("finds the list price in force each month", () => {
    expect(listPriceAt(tiny(), 1, END - 31)).toBeNull();
    expect(listPriceAt(tiny(), 1, END - 20)).toBe(250000);
    expect(listPriceAt(tiny(), 1, END - 3)).toBe(330000);
  });
  it("puts the average paid price next to list price, with the discount", () => {
    const h = priceHistory(tiny(), 1, END - 3, END);
    expect(h).toHaveLength(3);
    expect(h[0].achieved).toBeNull();       // no sale that month
    expect(h[1]).toMatchObject({ list: 330000, achieved: 320000, units: 1 }); // car 5
    expect(h[1].discount).toBeCloseTo(10000 / 330000);
  });
  it("lists changes newest first with the size of each step", () => {
    const c = priceChanges(tiny(), "BMW");
    expect(c.map((x) => x.to)).toEqual([330000, 300000, 250000]);
    expect(c[0].change).toBeCloseTo(0.1);
    expect(c[2].from).toBeNull();            // the opening price is not a change
    expect(priceChanges(tiny(), ALL)).toHaveLength(4);
  });
  it("summarises one-year and three-year moves", () => {
    const [bmw, mini] = priceSummary(tiny(), ALL, END);
    expect(bmw.list).toBe(330000);
    expect(bmw.change1y).toBeCloseTo(330000 / 300000 - 1); // 12 months before the last month, 300k was in force
    expect(bmw.change3y).toBeNull();          // no price 37 months ago
    expect(bmw.lastChange?.reason).toBe("Surcharge");
    expect(mini.change1y).toBeNull();
  });
  it("weights the discount by cars sold", () => {
    expect(discountFor(tiny(), ALL, END - 3, END)).toBeCloseTo(1 - 320000 / 330000);
  });
});

describe("sales forecast", () => {
  it("counts cars sold per month", () => {
    expect(monthlyUnits(tiny(), ALL, END - 3, END)).toEqual([0, 1, 0]);
  });
  it("returns a flat line for flat history", () => {
    const f = forecastSeries(new Array(36).fill(10));
    expect(f.growth).toBe(0);
    f.values.forEach((v) => expect(v).toBeCloseTo(10));
    expect(backtestError(new Array(36).fill(10))).toBe(0);
  });
  it("repeats a yearly pattern", () => {
    const year = [5, 5, 20, 10, 10, 10, 6, 6, 10, 10, 10, 18];
    const f = forecastSeries([...year, ...year, ...year]);
    f.values.forEach((v, i) => expect(v).toBeCloseTo(year[i]));
  });
  it("carries half of the recent growth forward", () => {
    const f = forecastSeries([...new Array(12).fill(100), ...new Array(12).fill(120)]);
    expect(f.growth).toBeCloseTo(0.1);     // sales rose 20%, the forecast assumes 10% a year
    expect(f.values[5]).toBeCloseTo(120 * 1.1 ** (11.5 / 12));
  });
  it("falls back to the recent average with little history, and scenarios bend it", () => {
    expect(forecastSeries([4, 6]).values[0]).toBe(5);
    const flat = new Array(36).fill(100);
    expect(forecastWithRange(flat, "disruption").points[5].value).toBeCloseTo(82);
    expect(forecastWithRange(flat, "recovery").points[11].value).toBeCloseTo(110);
    expect(forecastWithRange(flat, "baseline").points[0].low).toBeLessThanOrEqual(100);
  });
});

describe("stock", () => {
  it("buckets unsold cars by age and works out days of supply", () => {
    const [bmw, mini] = stockAging(tiny(), ALL);
    expect(bmw.units).toBe(2);
    expect(bmw.buckets).toEqual([1, 0, 0, 0, 1, 0]);   // 10 days and 100 days
    expect(bmw.aged).toBe(1);
    expect(bmw.agedValue).toBe(330000);
    expect(bmw.daysOfSupply).toBeCloseTo(180);          // 2 cars, selling one every three months
    expect(mini.daysOfSupply).toBeNull();               // no recent sales to measure against
    expect(oldestStock(tiny(), ALL)[0]).toMatchObject({ key: 3, age: 200 });
  });
});

describe("parts", () => {
  it("sums quantities per group, worst first", () => {
    const p = partsBreakdown(tiny(), ALL, END - 3, END);
    expect(p.total).toMatchObject({ requested: 20, fulfilled: 16, short: 4 });
    expect(p.byBrand.map((g) => [g.label, g.rate])).toEqual([["MINI", 0.7], ["BMW", 0.9]]);
    expect(p.byCentre[0].label).toBe("Lusail");
    expect(p.byCategory[0].label).toBe("Filters");
    expect(partsBreakdown(tiny(), "BMW", END - 3, END).total.rate).toBe(0.9);
  });
});

describe("warranty", () => {
  it("counts cars in warranty and warranty work in the last 12 months", () => {
    const w = warrantySummary(tiny(), ALL, END);
    expect(w.inWarranty).toBe(3);            // cars 1, 2 and 5
    expect(w.leaving12).toBe(0);             // the earliest leave in 12 months' time
    expect(w.visits12).toBe(1);
    expect(w.value12).toBe(4000);
  });
  it("flags cars about to leave warranty that have stopped coming in", () => {
    const w = warrantySummary(tiny(), ALL, END + 10);
    expect(w.leaving3).toBe(2);              // cars 1 and 2, bought 34 months before
    expect(w.atRisk3).toBe(2);               // neither has a visit in the 12 months before
    expect(w.outreach.map((o) => o.customerRef)).toEqual(["C-1", "C-2"]);
    expect(w.months[2]).toMatchObject({ leaving: 2, atRisk: 2 });
  });
});

describe("customers", () => {
  it("builds one record per customer with spend", () => {
    const c = customerBook(tiny()).get("C-1")!;
    expect(c).toMatchObject({ purchase: 300000, service: 4000, lastVisitYm: END - 3 });
  });
  it("sorts customers into new, active, at risk and lost", () => {
    const db = tiny(), book = customerBook(db);
    const status = (ref: string) => customerStatus(book.get(ref)!, END);
    expect(["C-1", "C-2", "C-3", "C-4", "C-5"].map(status)).toEqual(["Active", "At risk", "At risk", "Active", "New"]);
    const segments = customerSegments(db, ALL, END);
    expect(segments.map((s) => s.customers)).toEqual([1, 2, 2, 0]);
    expect(segments[1].lifetime).toBe(228000); // (304,000 + 152,000) / 2
    expect(customerList(db, ALL, END, "At risk", "", 10).rows.map((r) => r.customer.ref)).toEqual(["C-3", "C-2"]);
    expect(customerList(db, ALL, END, "All", "c-4", 10).total).toBe(1);
  });
});

describe("readiness", () => {
  it("counts certified technicians per centre and flags shortfalls", () => {
    const { centres, rows } = readiness(tiny());
    expect(rows[0].cells).toEqual([2, null]);
    expect(rows[1].cells).toEqual([1, null]);
    expect(shortfalls(rows, centres, 2)).toEqual([{ model: "MINI Compact", centre: "Industrial Area", count: 1, electric: true }]);
  });
});

describe("delta", () => {
  it("describes the change and whether it is good", () => {
    expect(delta(0.5, 0.55, true, true)).toEqual({ text: "Down 5.0 points", tone: "bad" });
    expect(delta(0.04, 0.05, false, true).tone).toBe("good");
    expect(delta(1, null, true, false).tone).toBe("flat");
  });
});

describe("extra views", () => {
  it("puts sales into a year by month grid and leaves months outside the data empty", () => {
    const g = seasonGrid(tiny(), ALL, 2);
    expect(g.map((r) => r.year)).toEqual([2025, 2026]);
    expect(g[1].months[9]).toBe(1);        // car 5, sold in October 2026
    expect(g[1].months[11]).toBeNull();    // December 2026 is after the data ends
    expect(g[0].months[11]).toBe(0);
  });
  it("bridges revenue between two periods by brand, or by source for one brand", () => {
    const all = revenueBridge(tiny(), ALL, END - 3, END);
    expect(all.start).toBe(0);
    expect(all.end).toBe(326000);          // car 5 plus two visits
    expect(all.steps).toEqual([{ label: "BMW", change: 324000 }, { label: "MINI", change: 2000 }]);
    expect(all.start + all.steps.reduce((t, s) => t + s.change, 0)).toBe(all.end);
    expect(revenueBridge(tiny(), "BMW", END - 3, END).steps).toEqual([{ label: "New cars", change: 320000 }, { label: "After-sales", change: 4000 }]);
  });
  it("tracks each sale-year cohort through its yearly services", () => {
    const c = retentionCohorts(tiny(), ALL, END);
    const y2024 = c.find((r) => r.year === 2024)!;   // cars 1 and 2, sold 24 months ago
    expect(y2024.cars).toBe(2);
    expect(y2024.rates[0]).toBe(0);                   // neither came around the first anniversary
    expect(y2024.rates[1]).toBeNull();                // car 1 came at 21 months, but the second window is still open
    const y2021 = c.find((r) => r.year === 2021)!;   // cars 3 and 4, sold 60 months ago
    expect(y2021.rates[2]).toBe(0.5);                 // car 3 came 40 months in: its third service
    expect(y2021.rates[3]).toBe(0);
    expect(y2021.rates[4]).toBeNull();                // fifth window closes 66 months after the sale
  });
  it("gives availability for each centre and category pair", () => {
    const m = partsMatrix(tiny(), ALL, END - 3, END);
    expect(m.categories).toEqual(["Brakes", "Filters"]);
    expect(m.rows.map((r) => r.centre)).toEqual(["Industrial Area", "Lusail"]);
    expect(m.rows[0].cells[0]?.rate).toBe(0.9);
    expect(m.rows[0].cells[1]).toBeNull();
    expect(m.rows[1].cells[1]?.rate).toBe(0.7);
  });
  it("counts customers of each brand by status", () => {
    const rows = statusByBrand(tiny(), END);
    const total = rows.reduce((t, r) => t + r.total, 0);
    expect(total).toBe(5);
    expect(rows.find((r) => r.brand === "MINI")!.counts).toEqual([0, 1, 0, 0]);   // car 4, seen two months ago
    rows.forEach((r) => expect(r.counts.reduce((t, n) => t + n, 0)).toBe(r.total));
  });
});

describe("showcase views", () => {
  it("adds car sales and workshop income per month", () => {
    expect(monthlyRevenue(tiny(), ALL, END - 3, END)).toEqual([4000, 322000, 0]);   // a visit; car 5 plus a visit; nothing
    expect(monthlyRevenue(tiny(), "MINI", END - 3, END)).toEqual([0, 2000, 0]);
  });
  it("follows customers from brand to warranty state to status", () => {
    const f = customerFlow(tiny(), ALL, END);
    const get = (list: { source: string; target: string; value: number }[], a: string, b: string) => list.find((l) => l.source === a && l.target === b)?.value ?? 0;
    expect(f.total).toBe(5);
    expect(get(f.first, "BMW", "In warranty")).toBe(3);        // C-1, C-2, C-5
    expect(get(f.first, "BMW", "Out of warranty")).toBe(1);    // C-3
    expect(get(f.first, "MINI", "Out of warranty")).toBe(1);   // C-4
    expect(get(f.second, "In warranty", "New")).toBe(1);       // C-5
    expect(get(f.second, "In warranty", "Active")).toBe(1);    // C-1
    expect(get(f.second, "In warranty", "At risk")).toBe(1);   // C-2
    expect(get(f.second, "Out of warranty", "At risk")).toBe(1);
    expect(f.first.reduce((t, l) => t + l.value, 0)).toBe(f.second.reduce((t, l) => t + l.value, 0));
  });
  it("gives a revenue outlook that continues from the history", () => {
    const db = loadDb(), o = revenueOutlook(db, ALL, 24, 6);
    expect(o.actual).toHaveLength(24);
    expect(o.forecast).toHaveLength(6);
    expect(o.forecast[0].ym).toBe(db.endYm);
    o.forecast.forEach((p) => { expect(p.low).toBeLessThan(p.value); expect(p.high).toBeGreaterThan(p.value); });
  });
});

describe("sample data", () => {
  it("loads and gives plausible numbers", () => {
    const db = loadDb();
    const k = kpis(db, ALL, db.endYm - 6, db.endYm);
    expect(db.brands).toHaveLength(7);
    expect(k.retention).toBeGreaterThan(0.3);
    expect(k.retention).toBeLessThan(0.9);
    expect(k.retentionW).toBeGreaterThan(k.retentionO);
    expect(k.parts).toBeGreaterThan(0.8);
  });
  it("has stock, part categories and a forecast that backtests within reason", () => {
    const db = loadDb();
    expect(db.stock.length).toBeGreaterThan(300);
    expect(partsBreakdown(db, ALL, db.endYm - 12, db.endYm).byCategory.length).toBe(6);
    const error = backtestError(monthlyUnits(db, ALL, db.endYm - 72, db.endYm))!;
    expect(error).toBeLessThan(0.35); // the backtest year holds the 2026 market fall, which no seasonal method foresees
    expect(stockAging(db, ALL).every((r) => r.units > 0)).toBe(true);
  });
  it("has a price history where customers pay a little below list", () => {
    const db = loadDb();
    const d = discountFor(db, ALL, db.endYm - 12, db.endYm)!;
    expect(d).toBeGreaterThan(0.02);
    expect(d).toBeLessThan(0.15);
    expect(priceSummary(db, ALL, db.endYm).every((s) => s.list > 0)).toBe(true);
  });
});

describe("real public data", () => {
  it("weights hotel occupancy, rate and revenue per room by nights, not by a plain average of months", () => {
    const months = [
      { segment: "X", ym: 10, supply: 100, demand: 50, adr: 400, rooms: 0, properties: 0 },
      { segment: "X", ym: 11, supply: 300, demand: 270, adr: 200, rooms: 0, properties: 0 },
    ];
    const p = hotelPeriod(months, 10, 12);
    expect(p.occupancy).toBe(0.8);                 // 320 of 400 nights
    expect(p.revenue).toBe(74000);                 // 50 x 400 + 270 x 200
    expect(p.adr).toBe(231.25);                    // 74,000 / 320
    expect(p.revpar).toBe(185);                    // 74,000 / 400
    expect(hotelPeriod(months, 11, 12).occupancy).toBe(0.9);
  });
  it("adds Land Rover and Range Rover together and works out fleet share and age", () => {
    const fleet = [
      { make: "LAN", year: 2024, status: "ACTIVE", vehicles: 10 }, { make: "RAN", year: 2020, status: "ACTIVE", vehicles: 30 },
      { make: "TOY", year: 2024, status: "ACTIVE", vehicles: 90 }, { make: "TOY", year: 2020, status: "EXPORT", vehicles: 70 },
    ];
    expect(fleetByMake(fleet)[1]).toEqual({ name: "Land Rover", vehicles: 40, ours: true });
    const share = fleetShareByYear(fleet, 2020, 2024).rows;
    expect(share[0].share).toBe(0.3);              // 30 of 100 in 2020
    expect(share[4].share).toBe(0.1);              // 10 of 100 in 2024
    const age = fleetAge(fleet, 2025, isAlfardan);
    expect(age.vehicles).toBe(40);
    expect(age.averageAge).toBe(4);                // (10 x 1 + 30 x 5) / 40
    expect(age.outShare).toBe(0.75);               // the 30 cars from 2020
    expect(fleetAge(fleet, 2025).vehicles).toBe(130);   // exported cars are left out
  });
  it("loads the downloaded files and they hang together", () => {
    const real = loadReal();
    const all = hotelSeries(real.hotel, "Qatar");
    expect(all.length).toBeGreaterThan(100);
    all.forEach((m) => { expect(m.demand).toBeLessThanOrEqual(m.supply); expect(m.adr).toBeGreaterThan(0); });
    const makes = fleetByMake(real.fleet);
    expect(makes[0].name).toBe("Toyota");
    expect(makes.find((m) => m.name === "BMW")!.vehicles).toBeGreaterThan(5000);
    const mix = ownerMix(real.owners, "gender");
    expect(mix.reduce((t, m) => t + m.share, 0)).toBeCloseTo(1);
    expect(real.sources.every((s) => s.licence === "CC BY")).toBe(true);
  });
});

describe("real-world events", () => {
  it("clips events to the window, numbers one-offs in date order and leaves bands unnumbered", async () => {
    const { eventsFor } = await import("./events");
    const e = eventsFor(2022 * 12 + 9, 2024 * 12 + 0, "hotel");            // Oct 2022 to Jan 2024
    const numbered = e.filter((x) => x.n !== null);
    expect(numbered.map((x) => x.name)).toEqual(["FIFA World Cup", "Expo 2023 Doha", "AFC Asian Cup"]);
    expect(numbered.map((x) => x.n)).toEqual([1, 2, 3]);
    expect(numbered[1].x2).toBe("Jan 24");                                 // the expo ran to March; the window stops in January
    expect(numbered[2].x2).toBeNull();
    expect(e.filter((x) => x.n === null).map((x) => x.months)).toEqual([["Mar 23", "Apr 23"]]);
    expect(eventsFor(2022 * 12 + 9, 2024 * 12 + 0, "auto").some((x) => x.name === "Expo 2023 Doha")).toBe(false);
    expect(eventsFor(2022 * 12 + 9, 2024 * 12 + 0, "hotel", { bands: false }).every((x) => x.n !== null)).toBe(true);
  });
});
