import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { monthLabel, monthLong, pct, signedPct } from "./format";

// The forecasting model's results, written by notebooks/forecasting.ipynb to data/model/forecast_model.json.
// The website never fits a model: every forecast, range, score and explanation it shows is read from that file.
// Months are year * 12 + monthIndex ("ym"), as everywhere else in the site.

export type ForecastPoint = { ym: number; value: number; low: number | null; high: number | null; lastYear: number | null; members: Record<string, number | null> };
export type Score = {
  n: number; mape: number; wape: number; bias: number; naiveMape: number; coverage: number | null;
  earlier: number; later: number; biasEarlier: number; biasLater: number;
  byH: { h: number; mape: number; naive: number }[];
  byModel: Record<string, number>;
  byOrigin: { ym: number; mape: number; naive: number }[];
  replay: { ym: number; actual: number; h1: number | null; h3: number | null; naive3: number | null }[];
};
export type Explain = {
  /** One entry per month ahead, from the linear model: its usual level, its forecast, and each feature group's push (0.05 = +5%). */
  byH: { h: number; usual: number; forecast: number; groups: Record<string, number> }[];
  /** Boosted trees: each feature group's share of the error reduction, averaged over the six distances. */
  importance: Record<string, number>;
  features: { name: string; label: string; group: string; push: number; importance: number }[];
};
export type ModelSeries = {
  key: string; label: string; unit: string; origin: "sample" | "public" | "alfardan"; rule: string;
  trainedTo: number; historyFrom: number; history: number[];
  forecast: ForecastPoint[]; score: Score | null; explain: Explain | null; drivers: string[];
};
export type Member = { key: string; name: string; kind: string; what: string };
export type ModelFile = {
  run: { model: string; version: string; status: string; artifact: string; startedAt: string; finishedAt: string; horizon: number; replayOrigins: number; brandReplayOrigins: number;
    rangeLevel: number; rangeWindow: number; shockGroups: string[];
    inputs: { contract: string; rows: number; bad_dates: number; duplicate_keys: number; missing_numbers: number; origin: string; first_day: string; last_day: string; units: number; lastMonthComplete: boolean }[] };
  members: Member[];
  targets: Record<string, ModelSeries>;
  brands: Record<string, Record<string, ModelSeries>>;
  features: { name: string; label: string; group: string; what: string; usedBy: string[] }[];
  drivers: { name: string; label: string; publisher: string; from: number; to: number; months: number; usedBy: string[] }[];
  downloads: { source: string; status: string; fetched: string | null; rows: number }[];
  events: { name: string; from: number; to: number; group: string; planned: boolean; shock: boolean }[];
  diagnostics: {
    target: string; split: { train: number; validation: number; test: number; features: number };
    trainingCurve: { round: number; train: number; validation: number }[]; bestRounds: number;
    finalTest: { model: string; MAE: number; RMSE: number; MAPE: number; WAPE: number; bias: number; MASE: number; R2: number }[];
    learningCurve: { months: number; train: number; test: number }[];
    residuals: { mean: number; spread: number; tooLow: number; n: number; lag1: number; limit: number };
  };
};

const FILE = path.join(process.cwd(), "data", "model", "forecast_model.json");
let cache: { at: number; model: ModelFile } | null = null;

/** Reads the notebook's export. Re-read when the file changes, so re-running the notebook updates the site without a restart. */
export function loadModel(): ModelFile {
  const at = statSync(FILE).mtimeMs;
  if (!cache || cache.at !== at) cache = { at, model: JSON.parse(readFileSync(FILE, "utf8")) as ModelFile };
  return cache.model;
}

export const modelName = (m: ModelFile) => `${m.run.model}@${m.run.version}`;
export const ensemble = (m: ModelFile) => m.members.filter((x) => x.key !== "seasonal_naive");

/** The model series for a measure, for all brands or one. */
export function seriesFor(m: ModelFile, measure: "car_units" | "auto_revenue", brand: string): ModelSeries | null {
  if (brand === "All") return m.targets[measure] ?? null;
  const norm = (x: string) => x.toUpperCase().replace(/[_\s]+/g, " ");
  return Object.entries(m.brands[measure] ?? {}).find(([name]) => norm(name) === norm(brand))?.[1] ?? null;
}

export const sum = (xs: number[]) => xs.reduce((t, x) => t + x, 0);
/** The series' value in month `ym`, or null outside its history. */
export const valueAt = (s: ModelSeries, ym: number) => s.history[ym - s.historyFrom] ?? null;
/** First month after the history: the month the forecast starts. */
export const firstForecastYm = (s: ModelSeries) => s.trainedTo + 1;

/** Chart rows: `shown` months of actuals, then the forecast with its range. `factor` scales forecast month h (0-based) for a scenario. */
export function chartRows(s: ModelSeries, shown: number, factor: (h: number) => number = () => 1) {
  const actual = s.history.slice(-shown), from = s.trainedTo - actual.length + 1;
  return [
    ...actual.map((v, i) => ({ label: monthLabel(from + i), actual: v as number | null, forecast: i === actual.length - 1 ? v : null as number | null, range: i === actual.length - 1 && s.forecast[0]?.low != null ? [v, v] as [number, number] : null })),
    ...s.forecast.map((p, h) => ({ label: monthLabel(p.ym), actual: null as number | null, forecast: p.value * factor(h) as number | null, range: p.low != null && p.high != null ? [p.low * factor(h), p.high * factor(h)] as [number, number] : null })),
  ];
}

export type Totals = { next: number; low: number | null; high: number | null; sameMonthsLastYear: number; lastSame: number; previousSame: number };
/** Forecast totals over the horizon, with the comparisons used to explain them. */
export function totals(s: ModelSeries, factor: (h: number) => number = () => 1): Totals {
  const n = s.forecast.length, ranged = s.forecast.every((p) => p.low != null && p.high != null);
  return {
    next: sum(s.forecast.map((p, h) => p.value * factor(h))),
    low: ranged ? sum(s.forecast.map((p, h) => (p.low as number) * factor(h))) : null,
    high: ranged ? sum(s.forecast.map((p, h) => (p.high as number) * factor(h))) : null,
    sameMonthsLastYear: sum(s.forecast.map((p) => p.lastYear ?? 0)),
    lastSame: sum(s.history.slice(-n)),                 // the latest n months
    previousSame: sum(s.history.slice(-n - 12, -12)),   // the same n months a year earlier
  };
}

/** How far the six models disagree in each forecast month: (highest - lowest) / median. */
export function spread(s: ModelSeries) {
  return s.forecast.map((p) => {
    const xs = Object.values(p.members).filter((v): v is number => v != null);
    return { ym: p.ym, low: Math.min(...xs), high: Math.max(...xs), share: p.value ? (Math.max(...xs) - Math.min(...xs)) / p.value : 0 };
  });
}

/** Feature-group pushes from the linear model, averaged over the horizon, largest first. */
export function groupPushes(s: ModelSeries) {
  if (!s.explain) return [];
  const names = [...new Set(s.explain.byH.flatMap((h) => Object.keys(h.groups)))];
  return names.map((group) => ({ group, push: sum(s.explain!.byH.map((h) => h.groups[group] ?? 0)) / s.explain!.byH.length }))
    .filter((g) => Math.abs(g.push) >= 0.0005).sort((a, b) => Math.abs(b.push) - Math.abs(a.push));
}

const GROUP_WORDS: Record<string, string> = {
  "Recent level": "the level of the last few months", "Time of year": "the usual pattern for these months", "Economy": "the economic indicators",
  "Ramadan and planned events": "Ramadan and planned events", "Shock under way": "a shock in progress when the forecast was made",
};
export const groupWords = (g: string) => GROUP_WORDS[g] ?? g.toLowerCase();

export type Why = { title: string; text: string }[];
/** The forecast explained in plain sentences, each built from numbers in the export. `show` formats a value of this series. */
export function explain(s: ModelSeries, m: ModelFile, show: (v: number) => string): Why {
  const t = totals(s), n = s.forecast.length, out: Why = [];
  const first = s.forecast[0], last = s.forecast[n - 1];
  out.push({ title: "Against the same months last year", text: `The next ${n} months are forecast at ${show(t.next)}. The same ${n} months a year earlier came to ${show(t.sameMonthsLastYear)}, so the forecast is ${signedPct(t.next / t.sameMonthsLastYear - 1)} on that.` });
  if (t.previousSame > 0) {
    const recent = t.lastSame / t.previousSame - 1, ahead = t.next / t.sameMonthsLastYear - 1;
    const reading = Math.sign(recent) !== Math.sign(ahead) ? "the direction to turn" : Math.abs(ahead) < Math.abs(recent) ? "that gap to narrow" : "that gap to widen";
    out.push({ title: "Recent run", text: `The latest ${n} months came to ${show(t.lastSame)}, ${signedPct(recent)} on the same months a year before. With the next ${n} months forecast at ${signedPct(ahead)} on last year, the models expect ${reading}.` });
  }
  const pushes = groupPushes(s);
  if (pushes.length) {
    // Only pushes of at least 1% are worth a sentence; smaller ones are noise.
    const up = pushes.filter((p) => p.push >= 0.01)[0], down = pushes.filter((p) => p.push <= -0.01)[0];
    const parts = [up ? `${groupWords(up.group)} lifts the forecast by ${pct(up.push)}` : null, down ? `${groupWords(down.group)} lowers ${up ? "it" : "the forecast"} by ${pct(-down.push)}` : null].filter(Boolean);
    out.push({ title: "What moves it", text: parts.length ? `In the linear model, ${parts.join(" and ")}, compared with an average month in its training history.${pushes.length > parts.length ? " The other inputs each move it by less." : ""}` : "In the linear model no kind of input moves the forecast by more than 1%: it sits close to an average month in its training history." });
  }
  const sp = spread(s), widest = [...sp].sort((a, b) => b.share - a.share)[0];
  if (Object.keys(first.members).length > 1) out.push({ title: "Do the models agree?", text: `The six models span ${pct(sum(sp.map((x) => x.share)) / n, 0)} of the forecast on average. They disagree most for ${monthLong(widest.ym)} (${show(widest.low)} to ${show(widest.high)}). The forecast is the middle of the six, so one model going wrong cannot move it far.` });
  if (first.low != null && last.low != null && first.high != null && last.high != null) out.push({ title: "How sure", text: `The likely range is ${show(first.low)} to ${show(first.high)} for ${monthLong(first.ym)} and widens to ${show(last.low)} to ${show(last.high)} by ${monthLong(last.ym)}. It is sized from this forecast's own recent misses and is meant to hold the actual figure ${pct(m.run.rangeLevel, 0)} of the time${s.score?.coverage != null ? `; in the replay it held ${pct(s.score.coverage, 0)}` : ""}.` });
  if (s.score) out.push({ title: "Track record", text: `Replayed over past months, the forecast missed by ${pct(s.score.mape)} on average, against ${pct(s.score.naiveMape)} for simply repeating the same month last year. It ran ${Math.abs(s.score.bias) < 0.005 ? "neither high nor low" : `${pct(Math.abs(s.score.bias))} ${s.score.bias > 0 ? "high" : "low"}`} overall.` });
  else out.push({ title: "Track record", text: `This series has too little history to replay, so it is forecast with one simple model (${s.rule}) and has no range or accuracy figure yet.` });
  const planned = m.events.filter((e) => e.planned && e.to >= first.ym && e.from <= last.ym);
  out.push({ title: "What it cannot know", text: `Unplanned shocks (${m.run.shockGroups.join(", ")}) are taken out of the training history and cannot be foreseen. ${planned.length ? `Planned events inside the horizon are known in advance: ${planned.map((e) => e.name).join(", ")}.` : "Ramadan and planned events are known in advance and given to the models."}` });
  return out;
}

export const ORIGIN_LABEL: Record<string, string> = { sample: "Sample data", public: "Real public data", alfardan: "Alfardan data" };
/** Where each target's forecast appears on the site. */
export const TARGET_SCREEN: Record<string, { path: string; title: string }> = {
  car_units: { path: "/automotive/forecast", title: "Vehicle Sales Forecasting" }, car_revenue: { path: "/automotive/forecast", title: "Vehicle Sales Forecasting" },
  auto_revenue: { path: "/automotive", title: "Automotive Executive Dashboard" }, service_visits: { path: "/automotive/aftersales", title: "After-sales & Workshop" },
  service_revenue: { path: "/automotive/aftersales", title: "After-sales & Workshop" }, parts_requested: { path: "/automotive/parts", title: "Spare Parts Intelligence" },
  market_car_imports: { path: "/automotive/fleet", title: "Qatar Fleet & Market" }, premium_car_imports: { path: "/automotive/fleet", title: "Qatar Fleet & Market" },
  market_parts_imports: { path: "/automotive/fleet", title: "Qatar Fleet & Market" },
};

/** Every series in the export: the targets, then each brand's series. */
export const allSeries = (m: ModelFile): ModelSeries[] => [...Object.values(m.targets), ...Object.values(m.brands).flatMap((b) => Object.values(b))];
export const findSeries = (m: ModelFile, key: string | undefined) => allSeries(m).find((s) => s.key === key) ?? null;
/** A readable name for any series: brand series say which measure they are. */
export const seriesTitle = (m: ModelFile, s: ModelSeries) => (s.key.includes(":") ? `${m.targets[s.key.split(":")[0]]?.label ?? ""}: ${s.label}` : s.label);
/** Formats a value in the series' own unit. */
export function shower(s: ModelSeries): (v: number) => string {
  if (s.unit.startsWith("QAR")) return (v) => (Math.abs(v) >= 1e9 ? `QAR ${(v / 1e9).toFixed(2)}bn` : `QAR ${(v / 1e6).toFixed(1)}m`);
  const word = s.unit.startsWith("cars") ? "cars" : s.unit;
  return (v) => `${Math.round(v).toLocaleString("en-US")} ${word}`;
}

export type DriftState = "Steady" | "Getting worse" | "Runs low" | "Runs high" | "Not tested";
/** A plain reading of the replay: is the miss growing between the two halves, or is the forecast leaning one way? */
export function driftState(s: ModelSeries): { state: DriftState; action: string } {
  if (!s.score) return { state: "Not tested", action: "Collect at least three years of history" };
  if (Math.abs(s.score.biasLater) > 0.1) return { state: s.score.biasLater < 0 ? "Runs low" : "Runs high", action: s.score.biasLater < 0 ? "The level has risen faster than the models learned; retrain monthly and watch" : "The level has fallen faster than the models learned; retrain monthly and watch" };
  if (s.score.later - s.score.earlier > 0.03) return { state: "Getting worse", action: "Check for a change in the data or the market" };
  return { state: "Steady", action: "None" };
}

/** History and forecast in the shape the dashboards' revenue chart expects. */
export function modelOutlook(s: ModelSeries, shown = 24) {
  const actual = s.history.slice(-shown), from = s.trainedTo - actual.length + 1;
  return { actual: actual.map((value, i) => ({ ym: from + i, value })), forecast: s.forecast.map((p) => ({ ym: p.ym, value: p.value, low: p.low ?? p.value, high: p.high ?? p.value })) };
}
