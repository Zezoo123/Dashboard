import type { Db } from "./types";
import { ALL, discountFor, kpis, priceSummary, readiness, shortfalls } from "./metrics";
import { monthLabel, pct, signedPct } from "./format";
import { explain, loadModel, modelName, totals } from "./model";

export type Answer = { question: string; text: string; figures: string | null };

type Topic = { question: string; keywords: string[]; answer: (db: Db) => { text: string; figures: string } };

// Scripted answers built from the metric functions. Replace `answer` with a model call
// that is given these same functions as tools to get a real assistant.
export const TOPICS: Topic[] = [
  { question: "How is service retention doing?", keywords: ["retention", "service", "coming back"], answer: (db) => {
    const now = kpis(db, ALL, db.endYm - 3, db.endYm), before = kpis(db, ALL, db.endYm - 6, db.endYm - 3);
    return { text: `Service retention is ${pct(now.retention)}, against ${pct(before.retention)} three months earlier. It is ${pct(now.retentionW)} for cars in warranty and ${pct(now.retentionO)} once the warranty ends, so most of the loss is after year three.`, figures: "service retention rate, in and out of warranty, trailing 12 months" };
  } },
  { question: "How have our prices changed?", keywords: ["price", "pricing", "discount", "expensive", "list"], answer: (db) => {
    const rows = priceSummary(db, ALL, db.endYm).filter((r) => r.change1y !== null);
    const avg = rows.reduce((t, r) => t + (r.change1y as number), 0) / rows.length;
    const up = [...rows].sort((a, b) => (b.change1y as number) - (a.change1y as number))[0];
    const cuts = rows.filter((r) => (r.change1y as number) < 0);
    const now = discountFor(db, ALL, db.endYm - 6, db.endYm), before = discountFor(db, ALL, db.endYm - 18, db.endYm - 12);
    return { text: `List prices rose ${pct(avg)} on average over the last 12 months. The biggest rise was ${up.model} (${signedPct(up.change1y as number)})${cuts.length ? `, and ${cuts.map((c) => `${c.model} was cut ${signedPct(c.change1y as number)}`).join(", ")}` : ""}. Customers paid ${pct(now ?? 0)} below list over the last six months, against ${pct(before ?? 0)} in the same months a year earlier, so discounting is ${(now ?? 0) > (before ?? 0) ? "widening" : "narrowing"}.`, figures: "list price history and price paid per car sold" };
  } },
  { question: "Where are we short of certified technicians?", keywords: ["technician", "certif", "training", "electric"], answer: (db) => {
    const { centres, rows } = readiness(db); const short = shortfalls(rows, centres, 2);
    return { text: `${short.length} model and centre pairs have fewer than two certified technicians, and ${short.filter((s) => s.electric).length} of them are electric models. First to fix: ${short.slice(0, 4).map((s) => `${s.model} at ${s.centre} (${s.count})`).join(", ")}.`, figures: "certified technicians by model and centre, minimum of 2" };
  } },
  { question: "Which brand needs attention?", keywords: ["brand", "attention", "worst", "focus"], answer: (db) => {
    const worst = db.brands.map((b) => ({ b, k: kpis(db, b, db.endYm - 3, db.endYm) })).sort((x, y) => x.k.retention - y.k.retention)[0];
    return { text: `${worst.b}. It has the lowest service retention at ${pct(worst.k.retention)}, with parts availability at ${pct(worst.k.parts)} and repeat repairs at ${pct(worst.k.repeat)}.`, figures: "retention, parts availability and repeat repairs by brand, last 3 months" };
  } },
  { question: "What is the sales forecast, and why?", keywords: ["forecast", "predict", "next month", "outlook", "expect"], answer: () => {
    const m = loadModel(), s = m.targets.car_units, t = totals(s), cars = (v: number) => `${Math.round(v).toLocaleString("en-US")} cars`;
    const why = explain(s, m, cars), pick = (title: string) => why.find((w) => w.title === title)?.text ?? "";
    return { text: `The model forecasts ${cars(t.next)} over the ${s.forecast.length} months from ${monthLabel(s.forecast[0].ym)}, ${signedPct(t.next / t.sameMonthsLastYear - 1)} on the same months last year${t.low !== null && t.high !== null ? `, likely between ${cars(t.low)} and ${cars(t.high)}` : ""}. ${pick("What moves it")} ${pick("Track record")}`,
      figures: `forecast model ${modelName(m)}, middle of six models, with its replay scores; see Sales Forecasting and Explainable AI` };
  } },
  { question: "How is parts availability?", keywords: ["parts", "stock", "availability"], answer: (db) => {
    const all = kpis(db, ALL, db.endYm - 3, db.endYm);
    const worst = db.brands.map((b) => ({ b, p: kpis(db, b, db.endYm - 3, db.endYm).parts })).sort((x, y) => x.p - y.p)[0];
    return { text: `Parts availability is ${pct(all.parts)} over the last three months. ${worst.b} is lowest at ${pct(worst.p)}.`, figures: "parts requested and fulfilled, last 3 months" };
  } },
];

export function ask(db: Db, question: string): Answer {
  const q = question.toLowerCase();
  const topic = TOPICS.find((t) => t.question.toLowerCase() === q || t.keywords.some((k) => q.includes(k)));
  if (!topic) return { question, text: "This version can only answer the questions listed below. A real assistant would answer anything the approved metrics cover.", figures: null };
  return { question, ...topic.answer(db) };
}
