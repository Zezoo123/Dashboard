import { EVENTS, KINDS, type Kind, type WorldEvent } from "./events";
import { impact, impactEvents, measures, measuresFor, type Impact } from "./impact";
import type { ModelFile } from "./model";
import type { Real } from "./real";

// S16 Global Event Monitoring. The project has no live news feed, so this screen is the event register:
// every dated event the site knows about, what kind it is, which division it touches, whether it is over,
// what the forecasting model does with it, and (for events old enough to measure) what it did.

export type Status = "Past" | "Active now" | "Coming";
export type ModelUse = { text: string; detail: string };
export type Row = WorldEvent & {
  id: string; status: Status;
  /** The months the forecasting model treats as this event; often longer than the dated event itself. */
  modelKey: string | null; modelFrom: number | null; modelTo: number | null;
  use: ModelUse;
  /** Measured afterwards on S18: every measure the data covers, and those that moved by more than twice their usual swing. */
  tested: Impact[]; clear: Impact[];
};

const USE: Record<string, ModelUse> = {
  shock: { text: "Shock months set aside", detail: "The model does not learn its normal pattern from these months, and a flag tells it a shock is under way." },
  planned: { text: "Planned-event input", detail: "The model is told the month holds a planned event of this kind, and its months are also kept out of the normal pattern." },
  listed: { text: "Listed, not an input", detail: "On the model's event list but not treated as a shock." },
  ramadan: { text: "Ramadan input", detail: "The share of each month that falls in Ramadan is an input to every forecast." },
  marker: { text: "Chart marker only", detail: "Drawn on the charts for the reader; the model does not use it." },
};

export const statusOf = (e: { from: number; to: number }, now: number): Status => (e.to < now ? "Past" : e.from > now ? "Coming" : "Active now");

/** The whole register, newest first. `now` is the first month the forecast covers. */
export function register(model: ModelFile, real: Real, now: number): Row[] {
  const ms = measures(model, real), tested = impactEvents(model);
  return EVENTS.map((e, i) => {
    const me = model.events.find((x) => x.name === e.name), ie = me ? tested.find((x) => x.key === me.group) : undefined;
    const results = ie ? measuresFor(ms, ie).map((m) => impact(m, ie, tested)).filter((r): r is Impact => r !== null) : [];
    const use = e.kind === "Calendar" ? USE.ramadan : !me ? USE.marker : me.planned ? USE.planned : me.shock ? USE.shock : USE.listed;
    return { ...e, id: `${e.name}-${e.from}-${i}`, status: statusOf(e, now), modelKey: me?.group ?? null, modelFrom: me?.from ?? null, modelTo: me?.to ?? null, use, tested: results, clear: results.filter((r) => r.clear).sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect)) };
  }).sort((a, b) => b.from - a.from);
}

/** Events that began in each year, split by kind. */
export function byYear(rows: Row[]) {
  const years = [...new Set(rows.map((r) => Math.floor(r.from / 12)))].sort((a, b) => a - b);
  return years.map((year) => ({ year, total: rows.filter((r) => Math.floor(r.from / 12) === year).length, ...Object.fromEntries(KINDS.map((k) => [k, rows.filter((r) => r.kind === k && Math.floor(r.from / 12) === year).length])) })) as ({ year: number; total: number } & Record<Kind, number>)[];
}
export const byKind = (rows: Row[]) => KINDS.map((kind) => ({ kind, count: rows.filter((r) => r.kind === kind).length })).filter((k) => k.count > 0);
