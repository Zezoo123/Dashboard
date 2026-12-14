import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Asset } from "./catalog";

// S37 Domain Modeling & Schema Explorer. Sets the tables this prototype really has beside the proposed central
// database design (the ERD, kept in docs/erd as PlantUML). The design is parsed from its source. Which design entity
// each project file corresponds to is written by hand below, with the difference stated; a test checks that every
// entity has exactly one entry and every file named exists.

export type ErdField = { name: string; type: string; required: boolean; pk: boolean; fk: boolean };
export type ErdEntity = { name: string; area: string; fields: ErdField[] };
export type Erd = { title: string; areas: string[]; entities: ErdEntity[]; relations: { parent: string; child: string; field: string }[] };

export const ERD_FILE = "docs/erd/alfardan_central_database_v0.1.puml";
/** Reads the PlantUML source: packages, entities with their fields, and relationship lines. */
export function parseErd(text: string): Erd {
  const entities: ErdEntity[] = [], alias = new Map<string, string>(), relations: Erd["relations"] = [], areas: string[] = [];
  let area = "", current: ErdEntity | null = null, title = "";
  for (const raw of text.split("\n")) {
    const line = raw.trim(); let m: RegExpExecArray | null;
    if ((m = /^title (.+)$/.exec(line))) title = m[1];
    else if ((m = /^package "([^"]+)"/.exec(line))) { area = m[1]; areas.push(area); }
    else if ((m = /^entity "([^"]+)" as (\w+)/.exec(line))) { current = { name: m[1], area, fields: [] }; entities.push(current); alias.set(m[2], m[1]); }
    else if (line === "}") current = null;
    else if (current && (m = /^(\*\s*)?(\w+)\s*:\s*([^<]+?)\s*(<<(PK|FK)>>)?$/.exec(line))) current.fields.push({ name: m[2], type: m[3], required: !!m[1], pk: m[5] === "PK", fk: m[5] === "FK" });
    else if ((m = /^(\w+)\s+[|}o][|o]--[|o][|{o]\s+(\w+)\s*:\s*(\w+)$/.exec(line)) && alias.has(m[1]) && alias.has(m[2])) relations.push({ parent: alias.get(m[1])!, child: alias.get(m[2])!, field: m[3] });
  }
  return { title, areas, entities, relations };
}
let cache: Erd | null = null;
export const loadErd = () => (cache ??= parseErd(readFileSync(path.join(process.cwd(), ERD_FILE), "utf8")));

export type Status = "Held" | "Partly" | "Computed, not stored" | "Not held";
export const STATUSES: Status[] = ["Held", "Partly", "Computed, not stored", "Not held"];
export type Mapping = { status: Status; by?: string; note: string };
const none = (note = "Nothing in the prototype corresponds to it."): Mapping => ({ status: "Not held", note });
const S = "data/", N = "notebooks/output/";
/** Every entity in the design, and what the prototype has for it. */
export const MAPPING: Record<string, Mapping> = {
  "core.business_unit": none("Only the automotive business is modelled, so there is no table of units."),
  "core.location": { status: "Held", by: `${S}dim_location.csv`, note: "Five service centres. No link to a business unit." },
  "core.currency": none("Every amount is in Qatari riyal."), "core.fx_rate": none("Every amount is in Qatari riyal."),
  "security.app_user": none(), "security.role": none(), "security.permission": none(), "security.role_permission": none(), "security.user_role": none(), "security.audit_event": none(), "security.access_request": none(), "security.dataset_grant": none(),
  "integration.source_system": { status: "Partly", by: `${S}real/sources.json`, note: "Publishers of the public files are recorded; there is no table of source systems." },
  "integration.dataset": { status: "Partly", by: `${S}real/sources.json`, note: "The six public datasets are recorded with licence and dates. Sample tables are described in code (Data Catalog, S26)." },
  "integration.dataset_version": none("Files are overwritten; no versions are kept."), "integration.field_mapping": none(),
  "integration.pipeline": none("The pipeline is two scripts and a notebook, run by hand."), "integration.pipeline_task": none(), "integration.task_dependency": none(),
  "integration.pipeline_run": { status: "Partly", by: `${N}run.json`, note: "The latest notebook run is recorded with start, finish and input checks. Earlier runs are not kept." },
  "integration.task_run": none(),
  "integration.lineage_edge": { status: "Computed, not stored", by: "lib/lineage.ts", note: "Worked out when Data Lineage (S24) is opened." },
  "integration.quality_rule": { status: "Computed, not stored", by: "lib/quality.ts", note: "The rules are written in code, not in a table." },
  "integration.quality_result": { status: "Computed, not stored", by: "lib/quality.ts", note: "Worked out when Data Quality (S25) is opened; no history." },
  "integration.infrastructure_metric": none(),
  "integration.synthetic_batch": { status: "Partly", by: "scripts/generate-data.mjs", note: "Every sample row carries data_origin = synthetic and the seeds are fixed, but no batch record is written." },
  "business.customer": { status: "Partly", by: `${S}dim_vehicle.csv`, note: "Only a made-up customer reference on each sold car. No customer table, segment or creation date." },
  "business.product": { status: "Held", by: `${S}dim_vehicle_model.csv`, note: "One row per model, with make, segment and powertrain in place of SKU and category." },
  "business.vehicle": { status: "Held", by: `${S}dim_vehicle.csv`, note: "One row per sold car, linked to its model. No model year." },
  "business.sale": { status: "Partly", by: `${S}dim_vehicle.csv`, note: "The sale date, centre and customer reference sit on the car's row; there is no separate sale with a status." },
  "business.sale_line": { status: "Partly", by: `${S}dim_vehicle.csv`, note: "One net amount per car. List price is in the price list; the discount is not stored, it is the difference." },
  "business.inventory_snapshot": { status: "Partly", by: `${S}fact_auto_vehicle_stock.csv`, note: "One row per unsold car on one day, not a quantity per model and place on each date." },
  "business.service_order": { status: "Partly", by: `${S}fact_auto_service_visit.csv`, note: "One row per visit with car, centre, date and amount. No open and close times, status or customer." },
  "business.warranty_claim": { status: "Partly", by: `${S}fact_auto_service_visit.csv`, note: "A warranty flag on the visit. No claim record, amount or status." },
  "business.hotel_room": none("No Alfardan hotel data is held."), "business.reservation": none("No Alfardan hotel data is held."),
  "business.room_night": { status: "Partly", by: `${S}real/hotel_performance.csv`, note: "Public totals for all Qatar by month and class, not one row per room per night." },
  "analytics.financial_period": none("Months are worked out from dates; there is no period table."), "analytics.financial_fact": none(),
  "analytics.kpi_definition": { status: "Computed, not stored", by: "lib/kpi.ts", note: "Ten measures defined in code with a written meaning." },
  "analytics.kpi_observation": { status: "Computed, not stored", by: "lib/kpi.ts", note: "Calculated when a screen is opened." },
  "analytics.forecast": { status: "Held", by: `${N}analytics_forecast.csv`, note: "Written by the notebook in the design's shape." },
  "ml.model": { status: "Held", by: `${N}ml_model.csv`, note: "Written by the notebook in the design's shape." },
  "ml.model_version": { status: "Held", by: `${N}ml_model_version.csv`, note: "Written by the notebook in the design's shape." },
  "ml.training_run": { status: "Held", by: `${N}ml_training_run.csv`, note: "Written by the notebook in the design's shape." },
  "ml.feature_set": none(),
  "ml.feature": { status: "Partly", by: `${S}model/forecast_model.json`, note: "The model's inputs are listed with a label and a group, inside the run's result file." },
  "ml.model_feature": { status: "Partly", by: `${S}model/forecast_model.json`, note: "Each input records which forecasts use it." },
  "ml.deployment": none("The model is not deployed; the site reads the run's result file."),
  "ml.prediction": { status: "Partly", by: `${N}forecasts.csv`, note: "Forecasts by target, month and model. No link to an entity or a requesting system." },
  "ml.model_metric": { status: "Held", by: `${N}ml_model_metric.csv`, note: "Written by the notebook in the design's shape." },
  "ml.drift_observation": { status: "Computed, not stored", by: `${S}model/forecast_model.json`, note: "Model Drift (S29) works it out from the replayed forecasts." },
  "ml.explanation": { status: "Partly", by: `${S}model/forecast_model.json`, note: "Each forecast carries what pushed it up or down, inside the run's result file." },
  "risk.risk_event": { status: "Partly", by: "notebooks/events.csv", note: "Dated real-world events with a group and scope. No severity, probability or owner." },
  "risk.mitigation": none(),
  "risk.simulation": { status: "Computed, not stored", by: "lib/montecarlo.ts", note: "Run when the Monte Carlo screen (S21) is opened, from a fixed seed." },
  "risk.scenario_result": { status: "Computed, not stored", by: "lib/montecarlo.ts", note: "Shown on S21, not saved." },
  "risk.esg_observation": none(),
  "reporting.conversation": none(), "reporting.message": none(), "reporting.report_definition": none(), "reporting.report_kpi": none(), "reporting.report_schedule": none(), "reporting.report_run": none(), "reporting.report_source": none(), "reporting.report_artifact": none(), "reporting.schedule_recipient": none(), "reporting.delivery": none(),
};

export type AreaCover = { area: string; entities: number } & Record<Status, number>;
/** How much of each area of the design the prototype has something for. */
export function coverage(erd: Erd): AreaCover[] {
  return erd.areas.map((area) => {
    const es = erd.entities.filter((e) => e.area === area), row = { area, entities: es.length, Held: 0, Partly: 0, "Computed, not stored": 0, "Not held": 0 } as AreaCover;
    for (const e of es) row[MAPPING[e.name].status]++;
    return row;
  });
}

/** Columns the notebook uses in place of the design's numeric keys. */
const STANDS_FOR: Record<string, string[]> = { model_id: ["model_code"], model_version_id: ["model_version"], kpi_id: ["kpi_code"], unit_id: ["unit_code"], period_id: ["period_start", "period_end"] };
export type Mirror = { entity: string; file: string; rows: number; fields: { name: string; required: boolean; column: string | null }[]; extra: string[]; matched: number };
/** For the files written in the design's shape: each design field and the column that carries it, read from the file's header. */
export function mirrors(erd: Erd, root = process.cwd()): Mirror[] {
  return erd.entities.filter((e) => MAPPING[e.name].status === "Held" && MAPPING[e.name].by!.startsWith(N)).map((e) => {
    const file = MAPPING[e.name].by!, lines = readFileSync(path.join(root, file), "utf8").trim().split("\n"), header = lines[0].split(","), used = new Set<string>();
    const fields = e.fields.filter((f) => !f.pk).map((f) => { const hit = header.includes(f.name) ? [f.name] : (STANDS_FOR[f.name] ?? []).filter((c) => header.includes(c)); hit.forEach((c) => used.add(c)); return { name: f.name, required: f.required, column: hit.length ? hit.join(" + ") : null }; });
    return { entity: e.name, file, rows: lines.length - 1, fields, extra: header.filter((c) => !used.has(c)), matched: fields.filter((f) => f.column).length };
  });
}

export type Link = { from: string; column: string; to: string };
/** The prototype's own model: every link between its tables, from the catalog. */
export const links = (assets: Asset[]): Link[] => assets.flatMap((a) => a.columns.filter((c) => c.linksTo).map((c) => ({ from: a.table, column: c.name, to: c.linksTo as string })));

export const fileExists = (by: string, root = process.cwd()) => existsSync(path.join(root, by));
