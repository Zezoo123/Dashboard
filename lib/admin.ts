import { readFileSync } from "node:fs";
import path from "node:path";
import { AGED_DAYS } from "./automotive";
import type { Asset } from "./catalog";
import { studio } from "./generation";
import { MIN_AGE_MONTHS, WARRANTY_MONTHS } from "./metrics";
import type { ModelFile } from "./model";
import { monthLong } from "./format";
import { STALE_AFTER } from "./quality";
import { SCENARIOS } from "./scenarios";
import { MIN_TRIALS, RELIABLE } from "./simulation";

// S34 Data Governance and S35 System Configuration. Both are registers of what the project really has.
// S35: every setting's value is imported from the code that uses it, so the screen cannot drift from the calculation.
// Only the wording (what it means, which screens depend on it) is written here.
// S34: what is known about each data set's owner, licence and personal content, and which governance questions the
// project cannot answer because nothing records them.

export type Setting = { group: "Forecasting model" | "Business definitions" | "Data checks" | "Scenarios and simulation" | "Sample data"; name: string; value: string; means: string; where: string; screens: string[] };
export function settings(model: ModelFile): Setting[] {
  const r = model.run, g = studio().recipe, pc = (v: number) => `${Math.round(v * 100)}%`;
  return [
    { group: "Forecasting model", name: "Model and version", value: `${r.model} v${r.version} (${r.status})`, means: "Which forecasting model the site is showing, and whether it is approved for use.", where: "notebooks/forecasting.ipynb", screens: ["S05", "S20", "S28"] },
    { group: "Forecasting model", name: "Months forecast ahead", value: String(r.horizon), means: "How far ahead every forecast on the site runs.", where: "notebooks/forecasting.ipynb", screens: ["S05", "S20", "S21", "S22"] },
    { group: "Forecasting model", name: "Past forecasts replayed", value: `${r.replayOrigins} start months`, means: "How many times the model was re-run on old data to measure its error.", where: "notebooks/forecasting.ipynb", screens: ["S28", "S29"] },
    { group: "Forecasting model", name: "Range level", value: pc(r.rangeLevel), means: "The share of outcomes the shaded forecast range is meant to contain.", where: "notebooks/forecasting.ipynb", screens: ["S05", "S20", "S21"] },
    { group: "Forecasting model", name: "Shocks the model is told about", value: r.shockGroups.join(", "), means: "Periods marked as unusual so they do not distort the normal pattern.", where: "notebooks/events.csv", screens: ["S16", "S18", "S31"] },
    { group: "Business definitions", name: "Warranty period", value: `${WARRANTY_MONTHS} months`, means: "A car counts as under warranty for this long after its sale.", where: "lib/metrics.ts", screens: ["S07", "S09"] },
    { group: "Business definitions", name: "Minimum age to judge retention", value: `${MIN_AGE_MONTHS} months`, means: "A car must be at least this old before it counts for or against service retention.", where: "lib/metrics.ts", screens: ["S07", "S10"] },
    { group: "Business definitions", name: "Aged stock", value: `${AGED_DAYS} days`, means: "An unsold car held longer than this is flagged as aged.", where: "lib/automotive.ts", screens: ["S04", "S06"] },
    { group: "Data checks", name: "Stale after", value: `${STALE_AFTER} months`, means: "A dated file whose latest month is further behind than this is flagged.", where: "lib/quality.ts", screens: ["S23", "S25"] },
    { group: "Scenarios and simulation", name: "Disruption scenario", value: `${pc(1 - SCENARIOS.disruption.factor(5))} below forecast`, means: "The assumed fall, reached within three months and held.", where: "lib/scenarios.ts", screens: ["S05", "S21"] },
    { group: "Scenarios and simulation", name: "Recovery scenario", value: `${pc(SCENARIOS.recovery.factor(5) - 1)} above forecast`, means: "The assumed rise, reached by month six.", where: "lib/scenarios.ts", screens: ["S05", "S21"] },
    { group: "Scenarios and simulation", name: "Reliable catch rate", value: `${pc(RELIABLE)}, at least ${MIN_TRIALS} tries`, means: "How often a made-up event must be caught to count as reliably caught.", where: "lib/simulation.ts", screens: ["S39"] },
    { group: "Sample data", name: "Last month of sample data", value: monthLong(g.endYm), means: "The sample history stops here; \"this month\" on the automotive screens means this month.", where: "scripts/generate-data.mjs", screens: ["S01", "S04", "S38"] },
    { group: "Sample data", name: "Years of sample history", value: `${Math.round(g.history / 12)} years`, means: "How far back the generated sales history goes.", where: "scripts/generate-data.mjs", screens: ["S38", "S40"] },
    { group: "Sample data", name: "Random seeds", value: g.seeds.map((s) => s.seed).join(", "), means: "Fixed starting numbers, so the generator writes the same files every time.", where: "scripts/generate-data.mjs", screens: ["S38"] },
  ];
}

export type Connector = { name: string; scope: string; address: string | null; credential: string; state: "Connected" | "Not connected"; lastUsed: string | null; note: string };
/** The outside systems the project talks to. The portal address is read from the fetch script. */
export function connectors(model: ModelFile, fetched: string, root = process.cwd()): Connector[] {
  const portal = /const BASE = "([^"]+)"/.exec(readFileSync(path.join(root, "scripts", "fetch-real-data.mjs"), "utf8"))?.[1] ?? null;
  const last = model.downloads.map((d) => d.fetched).sort().pop() ?? null, brent = model.downloads.find((d) => d.source.startsWith("brent"));
  return [
    { name: "Qatar Open Data portal", scope: "Public market and hotel data", address: portal, credential: "None needed (public)", state: "Connected", lastUsed: [fetched, last ?? ""].sort().pop() ?? null, note: "Used by the fetch script and the forecasting notebook." },
    { name: "US Federal Reserve (FRED)", scope: "Brent oil price", address: "fred.stlouisfed.org", credential: "None needed (public)", state: "Connected", lastUsed: brent?.fetched ?? null, note: "One monthly series, used by the forecasting notebook." },
    { name: "Dealer management system", scope: "Automotive sales and service", address: null, credential: "None held", state: "Not connected", lastUsed: null, note: "No Alfardan data is used. The automotive screens run on generated sample data." },
    { name: "Hotel property system", scope: "Hospitality", address: null, credential: "None held", state: "Not connected", lastUsed: null, note: "No Alfardan data is used. The hotel screens run on public figures for all Qatar." },
  ];
}

export type Governed = { table: string; file: string; origin: string; owner: string; licence: string; sensitivity: string; personal: string[]; held: string; issues: string[] };
const PERSONAL_LIKE = /customer|resource|owner_type|nationality/i;
/** What is known about each data set for governance, and what is missing. */
export function governed(assets: Asset[]): Governed[] {
  return assets.map((a) => {
    const personal = a.columns.map((c) => c.name).filter((n) => PERSONAL_LIKE.test(n)), issues: string[] = [];
    if (a.origin === "public" && !a.licence) issues.push("No licence recorded");
    if (a.origin !== "public" && personal.length) issues.push("Would hold personal data if real: needs an owner, a purpose and a retention period before real data is loaded");
    return {
      table: a.table, file: a.file, origin: a.origin === "public" ? "Real public" : "Sample", owner: a.publisher, licence: a.licence ?? (a.origin === "public" ? "Not recorded" : "Not applicable (generated)"),
      sensitivity: a.sensitivity, personal, held: a.first && a.last ? `${a.first} to ${a.last}` : "No dates", issues,
    };
  });
}

/** Governance questions, and whether anything in the project records an answer. */
export function questions(rows: Governed[]) {
  const pub = rows.filter((r) => r.origin === "Real public");
  return [
    { q: "Who owns each data set?", state: "Partly", detail: `The publisher is recorded for all ${pub.length} public files. The sample files have no owner: they are generated.` },
    { q: "Are we allowed to use it?", state: pub.every((r) => r.licence !== "Not recorded") ? "Yes" : "Partly", detail: `${pub.filter((r) => r.licence !== "Not recorded").length} of ${pub.length} public files have a licence recorded (${[...new Set(pub.map((r) => r.licence))].join(", ")}), which allows reuse with credit.` },
    { q: "Does anything hold real personal data?", state: "Yes", detail: `No. ${rows.filter((r) => r.sensitivity === "Made-up personal reference").length} sample files hold made-up references; the public files hold totals only.` },
    { q: "How long is data kept, and what must be deleted?", state: "No", detail: "No retention period is defined anywhere. Files are overwritten when regenerated or downloaded again." },
    { q: "Is consent checked before a customer is contacted?", state: "No", detail: "There are no real customers, no consent records and no contact feature." },
    { q: "Who asked for access, and who approved it?", state: "No", detail: "The prototype has no sign-in, so there are no users, requests or approvals." },
  ];
}
