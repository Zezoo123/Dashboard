// The Reporting Assistant (S41). It reads a question typed in plain words and turns it into a Report Builder
// specification by looking for known words: a measure, a field to group by, a period, a brand, a location.
// It is a set of written rules, not an AI model. It always says how it read the question, so a wrong reading is visible.
import type { Db } from "./types";
import { millions, pct, qar } from "./format";
import { ALL, datasetOf, DEFAULT, FIELD_LABEL, isRatio, measureOf, options, PERIODS, readSpec, type Result, type Spec } from "./report";

type Field = Spec["by"];
const MEASURES: [RegExp, string, string][] = [
  [/\b(service|workshop|after ?sales)\b.*\brevenue\b|\brevenue\b.*\b(service|workshop|after ?sales)\b/, "service", "revenue"],
  [/\bfill rate\b|\bavailability\b|\bsupply rate\b/, "parts", "fill"],
  [/\bparts? (supplied|fulfilled)\b|\bfulfilled\b/, "parts", "fulfilled"],
  [/\bparts?\b|\bspares?\b/, "parts", "requested"],
  [/\bwarranty\b/, "service", "warranty"],
  [/\brepeat(ed|s)?\b|\bcome ?backs?\b/, "service", "repeat"],
  [/\b(bill|invoice|ticket)s?\b/, "service", "average"],
  [/\bvisits?\b|\bworkshops?\b|\bservic(e|es|ing)\b|\bafter ?sales\b/, "service", "visits"],
  [/\baverage price\b|\bprices?\b/, "sales", "average"],
  [/\bcars? sold\b|\bunits?\b|\bhow many cars\b|\bnumber of cars\b|\bsell\b|\bsold\b|\bvolume\b/, "sales", "units"],
  [/\brevenue\b|\bsales\b|\bturnover\b|\bincome\b/, "sales", "revenue"],
];
const FIELDS: [RegExp, Field][] = [
  [/\b(brands?|makes?)\b/, "brand"], [/\bmodels?\b/, "model"], [/\bsegments?\b/, "segment"],
  [/\b(locations?|centres?|centers?|sites?|branch(es)?|showrooms?)\b/, "location"], [/\b(categor(y|ies)|part types?)\b/, "category"],
  [/\b(months?|monthly|over time|trend)\b/, "month"],
];
const NUMBER: Record<string, number> = { one: 1, two: 2, three: 3, six: 6, twelve: 12, eighteen: 18 };
/** Things people ask for that this assistant cannot report on, and where to look instead. */
const CANNOT: [RegExp, string, string, string | null][] = [
  [/\b(forecast|predict(ion|ed)?|projection|next (month|quarter|year)|outlook)\b/, "Forecasts", "This assistant reports what has happened. Forecasts are on Vehicle Sales Forecasting (S05).", "/automotive/forecast"],
  [/\b(hotels?|hospitality|occupancy|rooms?|guests?)\b/, "Hotels", "Hotel figures are held only as public national totals, on the Hospitality Executive Dashboard (S11).", "/hospitality/overview"],
  [/\b(profit|margins?|costs?)\b/, "Profit and cost", "The sample data holds revenue but no costs, so profit cannot be worked out.", null],
  [/\b(stock|inventory|unsold)\b/, "Stock", "Stock is a snapshot, not a monthly record. It is on Vehicle Inventory Intelligence (S06).", "/automotive/inventory"],
  [/\b(customers?|retention|churn|loyalty)\b/, "Customers", "Customer measures are on Automotive Customer 360° (S10).", "/automotive/customers"],
  [/\b(competitors?|rivals?|market share)\b/, "Competitors", "The project holds no competitor data, by decision. The public market view is on Qatar Fleet & Market.", "/automotive/fleet"],
];

export type Part = { label: string; value: string; from: string | null };
export type Reading = { question: string; spec: Spec | null; parts: Part[]; notes: string[]; cannot: { topic: string; text: string; href: string | null }[] };

const nearest = (months: number) => PERIODS.filter((p) => p).reduce((best, p) => (Math.abs(p - months) < Math.abs(best - months) ? p : best), 12);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Reads a question. `spec` is null when nothing in it can be reported on. */
export function understand(db: Db, raw: string): Reading {
  const question = raw.replace(/\s+/g, " ").trim().slice(0, 200);
  let text = ` ${question.toLowerCase().replace(/[^a-z0-9%° -]+/g, " ").replace(/\s+/g, " ")} `;
  const notes: string[] = [], take = (re: RegExp) => { const m = re.exec(text); if (m) text = text.replace(m[0], " "); return m; };
  const cannot = CANNOT.filter(([re]) => re.test(text)).map(([, topic, t, href]) => ({ topic, text: t, href }));

  // Period first, so "last 6 months" is not mistaken for "by month".
  let months = DEFAULT.months, periodFrom: string | null = null;
  const everything = take(/\b(all[- ]time|all history|whole history|since the start|ever)\b/);
  const counted = everything ? null : take(/\b(?:(?:last|past|previous|over the last|in the last) )?(\d+|one|two|three|six|twelve|eighteen) (months?|years?)\b/);
  const named = everything || counted ? null : take(/\b(?:last|past|this|previous) (year|half[- ]year|quarter)\b|\bhalf[- ]year\b/);
  if (everything) { months = 0; periodFrom = everything[0]; }
  else if (counted) {
    const asked = (NUMBER[counted[1]] ?? Number(counted[1])) * (counted[2].startsWith("year") ? 12 : 1);
    months = nearest(asked); periodFrom = counted[0].trim();
    if (months !== asked) notes.push(`You asked for ${asked} month${asked === 1 ? "" : "s"}. The nearest period on offer is ${months} months.`);
  } else if (named) {
    periodFrom = named[0].trim();
    if (/quarter/.test(named[0])) { months = 6; notes.push("A quarter is not on offer. The nearest period is 6 months."); }
    else months = /half/.test(named[0]) ? 6 : 12;
  }

  const hit = MEASURES.find(([re]) => re.test(text)), data = hit?.[1] ?? DEFAULT.data;
  const brand = options(db, data, "brand").find((b) => new RegExp(`\\b${escape(b.toLowerCase())}s?\\b`).test(text));
  const location = options(db, data, "location").find((l) => { const full = l.toLowerCase(), short = full.replace(/^(the|al) /, ""), first = full.split(" ")[0]; return [full, short, ...(first.length > 4 ? [first] : [])].some((w) => new RegExp(`\\b${escape(w)}\\b`).test(text)); });
  for (const name of [brand, location]) if (name) text = text.replace(name.toLowerCase(), " ");
  const found = FIELDS.map(([re, field]) => ({ field, m: re.exec(text) })).filter((x) => x.m).sort((a, b) => a.m!.index - b.m!.index);
  // A field the question filters on ("at The Pearl") is not also what to group by, unless it was the only one named.
  const unfiltered = found.filter((x) => !(x.field === "brand" && brand) && !(x.field === "location" && location)), fields = unfiltered.length ? unfiltered : found;
  const overTime = fields.find((x) => x.field === "month"), others = fields.filter((x) => x.field !== "month");
  const by = overTime && others.length ? "month" : (fields[0]?.field ?? "month"), split = overTime && others.length ? others[0].field : (others[1]?.field ?? "");

  if (!hit && !fields.length && !brand && !location) return { question, spec: null, parts: [], notes, cannot };
  const wantLine = /\b(line|trend)\b/.test(text), wantTable = /\btable\b/.test(text);
  const asked: Record<string, string> = { data, measure: hit?.[2] ?? "", months: String(months), by, split, brand: brand ?? "", location: location ?? "", view: wantTable ? "table" : "chart", chart: wantLine ? "line" : "column" };
  const spec = readSpec(db, asked), d = datasetOf(spec), m = measureOf(spec);
  if (by !== spec.by) notes.push(`${d.label} cannot be grouped by ${FIELD_LABEL[by].toLowerCase()}, so it is shown by month.`);
  if (split && split !== spec.split) notes.push(isRatio(spec) && spec.by !== "month" ? `${m.label} is a rate or an average, so it is not split by ${FIELD_LABEL[split as Field].toLowerCase()} here.` : `The split by ${FIELD_LABEL[split as Field].toLowerCase()} was dropped because ${d.label.toLowerCase()} cannot be split that way.`);
  const words = (x: RegExpExecArray | null | undefined) => (x ? x[0].trim() : null);
  const parts: Part[] = [
    { label: "Measure", value: `${m.label} (${d.label.toLowerCase()})`, from: words(hit ? hit[0].exec(` ${question.toLowerCase()} `) : null) },
    { label: "Grouped by", value: FIELD_LABEL[spec.by] + (spec.split ? `, split by ${FIELD_LABEL[spec.split].toLowerCase()}` : ""), from: fields.length && by === spec.by ? [words(fields.find((x) => x.field === spec.by)?.m), spec.split ? words(fields.find((x) => x.field === spec.split)?.m) : null].filter(Boolean).join(" + ") || null : null },
    { label: "Period", value: spec.months ? `Last ${spec.months} months` : "All history", from: periodFrom },
    { label: "Brand", value: spec.brand === ALL ? "All brands" : spec.brand, from: spec.brand === ALL ? null : spec.brand },
    { label: "Location", value: spec.location === ALL ? "All locations" : spec.location, from: spec.location === ALL ? null : spec.location },
  ];
  return { question, spec, parts, notes, cannot };
}

/** A figure in the report's own unit, written for a sentence. */
export function say(spec: Spec, v: number | null): string {
  const m = measureOf(spec);
  return v === null ? "no figure" : m.unit === "percent" ? pct(v) : m.unit === "money" ? (Math.abs(v) >= 1e6 ? millions(v) : `QAR ${qar(v)}`) : qar(v);
}

/** The main points of a report, each worked out from its figures. */
export function keyPoints(spec: Spec, r: Result, before: Result | null): string[] {
  const m = measureOf(spec), ratio = isRatio(spec), out: string[] = [], field = FIELD_LABEL[spec.by].toLowerCase();
  if (r.total === null || !r.rows.length) return ["No rows match this question, so there is nothing to report."];
  const period = spec.months ? `over the last ${spec.months} months` : "over the whole history";
  const diff = before && before.total !== null && before.total !== 0 ? (ratio || m.unit === "percent" ? r.total - before.total : r.total / before.total - 1) : null;
  const change = diff === null ? "" : Math.abs(diff) < 0.0005 ? ", unchanged on the same months a year earlier" : m.unit === "percent" ? `, ${diff > 0 ? "up" : "down"} ${Math.abs(diff * 100).toFixed(1)} points on a year earlier` : `, ${diff > 0 ? "up" : "down"} ${ratio ? say(spec, Math.abs(diff)) : pct(Math.abs(diff))} on the same months a year earlier`;
  out.push(`${m.label} ${ratio ? "stood at" : "came to"} ${say(spec, r.total)} ${period}${change}.`);
  const pairs = r.rows.map((label, i) => ({ label, v: r.rowTotals[i] })).filter((p): p is { label: string; v: number } => p.v !== null);
  if (pairs.length > 1) {
    const hi = pairs.reduce((a, b) => (b.v > a.v ? b : a)), lo = pairs.reduce((a, b) => (b.v < a.v ? b : a));
    if (spec.by === "month") {
      out.push(`The highest month was ${hi.label} (${say(spec, hi.v)}) and the lowest was ${lo.label} (${say(spec, lo.v)}).`);
      const last = pairs[pairs.length - 1], prev = pairs[pairs.length - 2], step = m.unit === "percent" ? last.v - prev.v : prev.v ? last.v / prev.v - 1 : 0;
      out.push(`The latest month, ${last.label}, was ${say(spec, last.v)}: ${Math.abs(step) < 0.0005 ? "level with" : step > 0 ? "up on" : "down on"} ${prev.label}${Math.abs(step) < 0.0005 ? "" : m.unit === "percent" ? ` by ${Math.abs(step * 100).toFixed(1)} points` : ` by ${pct(Math.abs(step))}`}.`);
    } else if (ratio) {
      out.push(`Highest ${field}: ${hi.label} at ${say(spec, hi.v)}. Lowest: ${lo.label} at ${say(spec, lo.v)}.`);
    } else {
      out.push(`${hi.label} is the largest ${field} with ${say(spec, hi.v)}, which is ${pct(hi.v / r.total, 0)} of the total. The smallest is ${lo.label} with ${say(spec, lo.v)}.`);
      if (pairs.length > 3) { const top = [...pairs].sort((a, b) => b.v - a.v).slice(0, 3); out.push(`The top three (${top.map((p) => p.label).join(", ")}) make up ${pct(top.reduce((t, p) => t + p.v, 0) / r.total, 0)} of the total.`); }
    }
  }
  if (spec.split && r.series.length > 1) {
    const ser = r.series.map((name, i) => ({ name, v: r.seriesTotals[i] })).filter((s): s is { name: string; v: number } => s.v !== null && s.name !== "Other");
    if (ser.length) { const top = ser.reduce((a, b) => (b.v > a.v ? b : a)), what = FIELD_LABEL[spec.split].toLowerCase(); out.push(ratio ? `By ${what}, ${top.name} is highest at ${say(spec, top.v)}.` : `By ${what}, ${top.name} leads with ${say(spec, top.v)} (${pct(top.v / r.total, 0)} of the total).`); }
  }
  return out;
}

/** Questions that change one thing about the report, each written so the assistant reads it back the same way. */
export function followUps(db: Db, spec: Spec): { text: string; spec: Spec }[] {
  const d = datasetOf(spec), m = measureOf(spec), tries: Partial<Spec>[] = [];
  const next = d.fields.find((f) => f !== spec.by && f !== "month" && f !== "model");
  if (spec.by === "month" && next) tries.push({ by: next, split: "" }); else tries.push({ by: "month", split: "" });
  if (spec.by === "month" && !spec.split && next) tries.push({ split: next });
  tries.push({ months: spec.months === 12 ? 6 : 12 });
  if (spec.months !== 0) tries.push({ months: 0 });
  const other = d.measures.find((x) => x.key !== m.key);
  if (other) tries.push({ measure: other.key, split: other.den && spec.by !== "month" ? "" : spec.split });
  return tries.map((over) => { const s = readSpec(db, Object.fromEntries(Object.entries({ ...spec, ...over }).map(([k, v]) => [k, String(v)]))); return { text: phrase(s), spec: s }; }).filter((x, i, all) => all.findIndex((y) => y.text === x.text) === i).slice(0, 4);
}

/** A report written as a question the assistant understands. */
export function phrase(spec: Spec): string {
  const m = measureOf(spec), d = datasetOf(spec), name = d.key === "service" && m.key === "revenue" ? "Service revenue" : d.key === "service" && m.key === "average" ? "Average service bill" : d.key === "service" && m.key === "visits" ? "Workshop visits" : d.key === "service" && m.key === "warranty" ? "Share of visits under warranty" : m.label;
  const where = [spec.brand !== ALL ? `for ${spec.brand}` : "", spec.location !== ALL ? `at ${spec.location}` : ""].filter(Boolean).join(" ");
  return `${name} by ${FIELD_LABEL[spec.by].toLowerCase()}${spec.split ? ` and ${FIELD_LABEL[spec.split].toLowerCase()}` : ""}${where ? ` ${where}` : ""}, ${spec.months ? `last ${spec.months} months` : "all history"}`;
}

export const EXAMPLES = [
  "Show me sales revenue by brand for the last 6 months",
  "How many cars did we sell each month, split by brand?",
  "What is the average service bill at each location?",
  "Parts fill rate by category over the last two years",
  "Which model sold the most BMW cars?",
  "Repeat repairs by brand, all history",
  "Forecast hotel occupancy for next quarter",
];
