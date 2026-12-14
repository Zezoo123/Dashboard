import { sum, totals, type ModelFile, type ModelSeries } from "./model";
import { quantile, simInputs, simulate } from "./montecarlo";
import { SCENARIOS } from "./scenarios";

// S22 Forecast Assumptions & Sensitivity Analysis.
// The automotive revenue forecast for the next six months is split into parts that multiply and add:
//   revenue = cars sold x average price per car + workshop income
// Each part is an assumption with a base value (from the model run) and a likely range. Moving one at a time and
// recomputing shows which assumption the result leans on most. Nothing here is fitted on the website.

export type InputKey = "cars" | "price" | "workshop";
export type Assumption = {
  key: InputKey | "model" | "whatif"; label: string; base: string;
  /** Likely low and high as a share of the base (-0.17 = 17% below). */
  low: number; high: number;
  rangeFrom: string;
  /** Revenue with this assumption alone at its low and high end. */
  revLow: number; revHigh: number;
};
export type Sensitivity = {
  months: [number, number];
  base: number; lastYear: number;
  carPart: number; workshopPart: number; units: number; price: number;
  assumptions: Assumption[];
  /** The three inputs of the formula, for the equal-change test. */
  inputs: { key: InputKey; label: string }[];
  monthly: { ym: number; value: number; lastYear: number | null }[];
  members: { key: string; name: string; total: number }[];
};

/** Six-month windows of history, each compared with the six months before it: how far a half-year average can move. */
export function halfYearMoves(top: number[], bottom: number[]) {
  const avg = (i: number) => sum(top.slice(i, i + 6)) / sum(bottom.slice(i, i + 6)), out: number[] = [];
  for (let i = 6; i + 6 <= top.length; i++) out.push(avg(i) / avg(i - 6) - 1);
  return out.sort((a, b) => a - b);
}

export function sensitivity(model: ModelFile): Sensitivity {
  const rev = model.targets.auto_revenue, car = model.targets.car_revenue, cars = model.targets.car_units, svc = model.targets.service_revenue;
  const base = totals(rev).next, carPart = totals(car).next, workshopPart = base - carPart, units = totals(cars).next, price = carPart / units;
  const lastYear = totals(rev).sameMonthsLastYear;
  const money = (v: number) => (Math.abs(v) >= 1e9 ? `QAR ${(v / 1e9).toFixed(2)}bn` : `QAR ${(v / 1e6).toFixed(1)}m`);

  // Cars sold and workshop income: the 10th and 90th percentile of the simulated six-month total (S21), against its middle.
  const simRange = (s: ModelSeries) => { const t = simulate(s, simInputs(model, s)!).totals, mid = quantile(t, 0.5); return [quantile(t, 0.1) / mid - 1, quantile(t, 0.9) / mid - 1]; };
  const [carsLow, carsHigh] = simRange(cars), [svcLow, svcHigh] = simRange(svc);
  // Price per car has no forecast of its own, so its range is how far the half-year average price has moved in the past.
  const moves = halfYearMoves(car.history, cars.history), mid = quantile(moves, 0.5);
  const priceLow = quantile(moves, 0.1) - mid, priceHigh = quantile(moves, 0.9) - mid;

  const members = model.members.filter((m) => rev.forecast.every((p) => p.members[m.key] != null)).map((m) => ({ key: m.key, name: m.name, total: sum(rev.forecast.map((p) => p.members[m.key] as number)) }));
  const memberTotals = members.map((m) => m.total);
  const disruption = totals(rev, SCENARIOS.disruption.factor).next, recovery = totals(rev, SCENARIOS.recovery.factor).next;

  const at = (c: number, p: number, w: number) => revenueAt({ carPart, workshopPart }, c, p, w);
  return {
    months: [rev.forecast[0].ym, rev.forecast[rev.forecast.length - 1].ym], base, lastYear, carPart, workshopPart, units, price, members,
    inputs: [{ key: "cars", label: "Cars sold" }, { key: "price", label: "Average price per car" }, { key: "workshop", label: "Workshop income" }],
    monthly: rev.forecast.map((p) => ({ ym: p.ym, value: p.value, lastYear: p.lastYear })),
    assumptions: [
      { key: "cars", label: "Cars sold", base: `${Math.round(units).toLocaleString("en-US")} cars`, low: carsLow, high: carsHigh, rangeFrom: "Simulated total, 8 runs in 10 (S21)", revLow: at(carsLow, 0, 0), revHigh: at(carsHigh, 0, 0) },
      { key: "price", label: "Average price per car", base: `QAR ${Math.round(price).toLocaleString("en-US")}`, low: priceLow, high: priceHigh, rangeFrom: "How far the half-year average moved in the past, 8 times in 10", revLow: at(0, priceLow, 0), revHigh: at(0, priceHigh, 0) },
      { key: "workshop", label: "Workshop income", base: money(workshopPart), low: svcLow, high: svcHigh, rangeFrom: "Simulated total, 8 runs in 10 (S21)", revLow: at(0, 0, svcLow), revHigh: at(0, 0, svcHigh) },
      { key: "model", label: "Which model is trusted", base: "Middle of six models", low: Math.min(...memberTotals) / base - 1, high: Math.max(...memberTotals) / base - 1, rangeFrom: "Lowest and highest of the six models used alone", revLow: Math.min(...memberTotals), revHigh: Math.max(...memberTotals) },
      { key: "whatif", label: "What-if assumption", base: "None (model forecast)", low: disruption / base - 1, high: recovery / base - 1, rangeFrom: "Disruption and Recovery what-ifs (S21)", revLow: disruption, revHigh: recovery },
    ],
  };
}

/** Revenue with cars sold, price per car and workshop income each moved by a share (0.1 = 10% up). */
export function revenueAt(s: { carPart: number; workshopPart: number }, cars: number, price: number, workshop: number) {
  return s.carPart * (1 + cars) * (1 + price) + s.workshopPart * (1 + workshop);
}
const only = (key: InputKey, x: number): [number, number, number] => [key === "cars" ? x : 0, key === "price" ? x : 0, key === "workshop" ? x : 0];
/** Change in revenue when one input alone moves by `x`. */
export const effectOf = (s: Sensitivity, key: InputKey, x: number) => revenueAt(s, ...only(key, x)) - s.base;
/** How far one input alone must move for revenue to equal `target`. Null if no move of that input can get there. */
export function breakEven(s: Sensitivity, key: InputKey, target: number) {
  const part = key === "workshop" ? s.workshopPart : s.carPart, x = (target - s.base) / part;
  return x <= -1 ? null : x;
}
