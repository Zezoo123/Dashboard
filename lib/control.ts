import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import type { Asset } from "./catalog";
import { monthLabel } from "./format";
import type { Lineage, Stage } from "./lineage";
import type { ModelFile } from "./model";
import { scores, STALE_AFTER, type Report } from "./quality";
import { AREAS } from "./screens";

// S23 Data Engineering Control Center. The one-page summary of the data side: what is held, how it moves through the
// project, how good it is, how much space it takes, and what needs attention. Nothing new is measured here except file
// sizes; the rest is drawn from Data Quality (S25), the Data Catalog (S26) and Data Lineage (S24).

export type Area = { name: string; where: string; files: number; bytes: number };
const sizeOf = (p: string): { files: number; bytes: number } => {
  const st = statSync(p);
  if (!st.isDirectory()) return { files: 1, bytes: st.size };
  return readdirSync(p).filter((f) => !f.startsWith(".")).map((f) => sizeOf(path.join(p, f))).reduce((t, x) => ({ files: t.files + x.files, bytes: t.bytes + x.bytes }), { files: 0, bytes: 0 });
};
/** Space on disk, by the kind of thing stored. Sizes are read from the files. */
export function storage(root = process.cwd()): Area[] {
  const data = path.join(root, "data"), top = (dir: string, ext: string) => readdirSync(dir).filter((f) => f.endsWith(ext)).map((f) => sizeOf(path.join(dir, f))).reduce((t, x) => ({ files: t.files + x.files, bytes: t.bytes + x.bytes }), { files: 0, bytes: 0 });
  return [
    { name: "Sample tables", where: "data/*.csv", ...top(data, ".csv") },
    { name: "Real public files", where: "data/real/*.csv", ...top(path.join(data, "real"), ".csv") },
    { name: "Raw downloads kept for the model", where: "data/real/raw/", ...sizeOf(path.join(data, "real", "raw")) },
    { name: "Model run result", where: "data/model/", ...sizeOf(path.join(data, "model")) },
    { name: "Notebook working outputs", where: "notebooks/output/", ...sizeOf(path.join(root, "notebooks", "output")) },
  ];
}
export const megabytes = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

export type FlowStage = { name: string; what: string; count: string; detail: string; href: string | null };
/** The path data takes through the project, with a real count at each stage. */
export function flow(assets: Asset[], l: Lineage, q: Report, model: ModelFile): FlowStage[] {
  const live = AREAS.flatMap((a) => a.screens).filter((s) => s.live).length, total = AREAS.flatMap((a) => a.screens).length;
  const series = Object.keys(model.targets).length + Object.values(model.brands).reduce((t, b) => t + Object.keys(b).length, 0);
  return [
    { name: "Sources", what: "who supplies the data", count: String(new Set(l.inputs.map((i) => i.source)).size), detail: "publishers, the sample generator, the project team", href: "/data/catalog" },
    { name: "Collected", what: "two scripts and the notebook", count: String(l.inputs.length), detail: `inputs: ${assets.length} files for the site, ${l.inputs.filter((i) => i.kind === "Download").length} downloads for the model, 1 hand-kept list`, href: "/data/lineage" },
    { name: "Checked", what: "the quality rules", count: String(q.checks.length), detail: `rules over ${q.checks.reduce((t, c) => t + c.checked, 0).toLocaleString("en-US")} values`, href: "/data/quality" },
    { name: "Modelled", what: "the forecasting notebook", count: String(series), detail: `forecast series from ${model.members.length - 1} models, ${model.run.horizon} months ahead`, href: "/mlops/registry" },
    { name: "Shown", what: "the site", count: String(live), detail: `of ${total} screens are computed from data; the rest are concept screens`, href: null },
  ];
}

export type Level = "Act" | "Watch" | "Fine";
export type Item = { level: Level; title: string; detail: string; href: string };
/** What needs attention, worst first. Every line is a count from S24, S25 or S26; none is written by hand. */
export function attention(q: Report, l: Lineage, stages: Stage[], assets: Asset[] = []): Item[] {
  const failing = q.checks.filter((c) => c.failed > 0), stale = q.tables.filter((t) => t.monthsBehind !== null && t.monthsBehind > STALE_AFTER), late = stages.filter((s) => !s.ok);
  const unusedDownloads = l.unused.filter((i) => i.kind === "Download"), unusedFiles = assets.filter((a) => a.screens.length === 0);
  const out: Item[] = [];
  out.push(late.length ? { level: "Act", title: `${late.length} pipeline stage${late.length === 1 ? "" : "s"} out of order`, detail: late.map((s) => s.name).join(", "), href: "/data/lineage" } : { level: "Fine", title: "Pipeline stages ran in order", detail: `All ${stages.length} stages ran no earlier than the stage that feeds them.`, href: "/data/lineage" });
  out.push(failing.length ? { level: "Watch", title: `${failing.length} of ${q.checks.length} quality rules fail`, detail: `${failing.reduce((t, c) => t + c.failed, 0).toLocaleString("en-US")} values, in ${[...new Set(failing.map((c) => q.tables.find((t) => t.table === c.table)!.label))].join(", ")}.`, href: "/data/quality" } : { level: "Fine", title: "Every quality rule passes", detail: `${q.checks.length} rules.`, href: "/data/quality" });
  out.push(stale.length ? { level: "Watch", title: `${stale.length} file${stale.length === 1 ? "" : "s"} more than ${STALE_AFTER} months behind`, detail: stale.map((t) => `${t.label} (${t.monthsBehind} months, to ${t.last})`).join("; "), href: "/data/quality" } : { level: "Fine", title: "No dated file is stale", detail: `None is more than ${STALE_AFTER} months behind ${monthLabel(q.asOf)}.`, href: "/data/quality" });
  if (q.anomalies.length) out.push({ level: "Watch", title: `${q.anomalies.length} unusual month${q.anomalies.length === 1 ? "" : "s"} in the row counts`, detail: [...new Set(q.anomalies.map((a) => a.label))].join(", "), href: "/data/quality" });
  if (unusedDownloads.length) out.push({ level: "Watch", title: `${unusedDownloads.length} download${unusedDownloads.length === 1 ? "" : "s"} kept by no forecast`, detail: unusedDownloads.map((i) => i.note).join(", "), href: "/data/lineage" });
  if (unusedFiles.length) out.push({ level: "Watch", title: `${unusedFiles.length} file${unusedFiles.length === 1 ? "" : "s"} held but shown on no screen`, detail: unusedFiles.map((a) => a.file).join(", "), href: "/data/catalog" });
  const rank: Record<Level, number> = { Act: 0, Watch: 1, Fine: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level]);
}

export const overallQuality = (q: Report) => scores(q.checks);
