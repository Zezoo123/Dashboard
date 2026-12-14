import Link from "next/link";
import { catalog } from "@/lib/catalog";
import { impactOf, lastRun, lineage, reach, type Flow, type Input } from "@/lib/lineage";
import { loadModel, ORIGIN_LABEL } from "@/lib/model";
import { loadReal } from "@/lib/real";
import { href, one, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import { ChipGroup } from "@/components/Filters";
import Kpi from "@/components/Kpi";
import LineageGraph, { type GraphNode } from "@/components/LineageGraph";
import { Sankey } from "@/components/Viz";

const PATH = "/data/lineage";
const LEFT_OUT = [
  ["128 pipeline runs, success rate, runs per day", "A scheduler that runs the pipeline and keeps a history. Here the pipeline is run by hand; only the last run is on record."],
  ["Ingestion, ETL, data lake and warehouse stages", "That infrastructure. The real stages here are two scripts, a notebook and the site's loaders, and those are what is drawn."],
  ["Pipeline health by stage, average pipeline time", "Many timed runs. One run's duration is shown instead."],
  ["Owner, classification and freshness in minutes", "Assigned owners and live feeds. The catalog (S26) shows publisher and sensitivity; freshness is on Data Quality (S25)."],
  ["Search across datasets and pipelines", "Not built: every forecast and measure fits in the two pickers at the top."],
  ["Lineage for every figure on every screen", "A tested map for each figure. Traced here: the 9 forecasts and the 10 defined measures."],
];
const n = (v: number) => v.toLocaleString("en-US");
const codes = (f: { screens: { code: string; title: string; path: string }[] }) => f.screens.map((s, i) => <span key={s.path}>{i ? ", " : ""}<Link href={s.path}>{s.code || s.title}</Link></span>);

/** Customs downloads come as three files per product; the diagram draws each family as one box. */
function boxes(inputs: Input[]): { node: GraphNode; source: string }[] {
  const out: { node: GraphNode; source: string }[] = [];
  for (const fam of ["raw:customs_cars", "raw:customs_parts"]) {
    const group = inputs.filter((i) => i.id.startsWith(fam));
    if (group.length) out.push({ node: { id: fam, label: fam.endsWith("cars") ? "Car import lines" : "Parts import lines", sub: `${group.length} downloads, ${n(group.reduce((t, i) => t + (i.rows ?? 0), 0))} rows` }, source: group[0].source });
  }
  for (const i of inputs.filter((x) => !x.id.startsWith("raw:customs")))
    out.push({ node: { id: i.id, label: i.kind === "Download" ? i.note : i.label, sub: `${i.kind}${i.rows != null ? `, ${n(i.rows)} rows` : ""}`, href: i.kind === "Sample table" || i.kind === "Public file" ? href("/data/catalog", { asset: i.id }) : undefined }, source: i.source });
  return out;
}

export default function DataLineage({ searchParams }: { searchParams: Search }) {
  const real = loadReal(), model = loadModel(), l = lineage(model, catalog(real)), run = lastRun(model, real.fetched);
  const flow: Flow = l.flows.find((f) => f.id === one(searchParams.trace)) ?? l.flows[0];
  const inputs = flow.inputs.map((id) => l.inputs.find((i) => i.id === id)!), drawn = boxes(inputs), suppliers = [...new Set(drawn.map((d) => d.source))];
  const chips = (kind: Flow["kind"]) => l.flows.filter((f) => f.kind === kind).map((f) => ({ key: f.id, text: f.label, href: href(PATH, { trace: f.id }), on: f.id === flow.id }));
  const ranked = reach(l), top = ranked[0];
  const sources = new Set(l.inputs.map((i) => i.source)), forecasts = l.flows.filter((f) => f.kind === "Forecast").length;
  const columns = [
    { title: "Supplied by", nodes: suppliers.map((s) => ({ id: `s:${s}`, label: s })) },
    { title: "Inputs", nodes: drawn.map((d) => d.node) },
    { title: "Built by", nodes: [{ id: "step", label: flow.step, sub: flow.kind === "Forecast" ? "forecasting notebook" : "the site's own code" }] },
    { title: flow.kind, nodes: [{ id: "result", label: flow.label, sub: ORIGIN_LABEL[flow.data], strong: true }] },
    { title: "Shown on", nodes: flow.screens.map((s) => ({ id: `p:${s.path}`, label: s.title, sub: s.code || "Automotive", href: s.path })) },
  ];
  const edges: [string, string][] = [...drawn.map((d): [string, string] => [`s:${d.source}`, d.node.id]), ...drawn.map((d): [string, string] => [d.node.id, "step"]), ["step", "result"], ...flow.screens.map((s): [string, string] => ["result", `p:${s.path}`])];
  // Rows held, by who supplies them, what kind of input they are, and whether anything traced here is built from them.
  const KINDS: Record<Input["kind"], string> = { "Sample table": "Sample tables", "Public file": "Public files", Download: "Downloads", "List kept by hand": "List kept by hand" };
  const held = l.inputs.filter((i) => (i.rows ?? 0) > 0).map((i) => { const x = impactOf(l, i.id); return { source: i.source, kind: KINDS[i.kind], rows: i.rows as number, use: x.forecasts.length && x.measures.length ? "Forecasts, measures" : x.forecasts.length ? "Forecasts only" : x.measures.length ? "Measures only" : "Nothing traced" }; });
  const tally = (key: (h: (typeof held)[number]) => string) => { const map = new Map<string, { rows: number; inputs: number }>(); for (const h of held) { const t = map.get(key(h)) ?? { rows: 0, inputs: 0 }; t.rows += h.rows; t.inputs++; map.set(key(h), t); } return [...map].sort((a, b) => b[1].rows - a[1].rows); };
  const bands = (a: (h: (typeof held)[number]) => string, b: (h: (typeof held)[number]) => string) => tally((h) => `${a(h)}\u0000${b(h)}`).map(([k, t]) => ({ from: k.split("\u0000")[0], to: k.split("\u0000")[1], value: t.rows, text: `${n(t.rows)} rows in ${t.inputs} input${t.inputs === 1 ? "" : "s"}` }));
  const bySource = tally((h) => h.source), byUse = tally((h) => h.use), heldRows = held.reduce((t, h) => t + h.rows, 0);
  const summary = `${flow.label} is built by ${flow.step} from ${inputs.length} input${inputs.length === 1 ? "" : "s"} supplied by ${suppliers.length} source${suppliers.length === 1 ? "" : "s"}, and is shown on ${flow.screens.length} screen${flow.screens.length === 1 ? "" : "s"}.`;

  return (
    <>
      <ScreenHeader path={PATH} title="Interactive Data Lineage & Pipeline Visualization" sub={<>Where does a number on a screen come from, and what breaks if one of its inputs is wrong? Pick a forecast or a measure to trace it from its suppliers to the screens that show it.</>} />

      <div className="filters">
        <ChipGroup id="f-forecast" label="Forecast" items={chips("Forecast")} />
        <ChipGroup id="f-measure" label="Measure" items={chips("Measure")} />
      </div>

      <div className="kpis">
        <Kpi label="Suppliers" value={String(sources.size)} change="Publishers, the sample generator, the team" tone="flat" />
        <Kpi label="Inputs" value={String(l.inputs.length)} change={`${l.inputs.filter((i) => i.kind === "Download").length} downloads, ${l.inputs.filter((i) => i.kind !== "Download").length - 1} files, 1 hand-kept list`} tone="flat" note={`${l.unused.length} feed nothing traced here`} />
        <Kpi label="Traced end to end" value={String(l.flows.length)} change={`${forecasts} forecasts, ${l.flows.length - forecasts} measures`} tone="flat" />
        <Kpi label="Last pipeline run" value={`${run.minutes.toFixed(0)} min`} change={`${model.run.startedAt.slice(0, 10)}, run by hand`} tone="flat" note={`${model.run.model}@${model.run.version}`} />
        <Kpi label="Stages in order" value={`${run.stages.filter((s) => s.ok).length} of ${run.stages.length}`} change={run.inOrder ? "Nothing was built before its inputs" : "A stage ran before its inputs"} tone={run.inOrder ? "good" : "bad"} />
      </div>

      <div className="card">
        <p className="eyebrow"><span>End-to-end lineage</span><span className="tag">{ORIGIN_LABEL[flow.data]}</span></p>
        <h2>{flow.label}</h2>
        <p className="hint">Read left to right. {summary} Boxes for catalogued files and screens are links.</p>
        <LineageGraph columns={columns} edges={edges} summary={summary} />
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Lineage details</h2>
          <p className="hint">{flow.step}: {flow.stepNote}.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Input</th><th scope="col">Kind</th><th scope="col">Supplied by</th><th scope="col" className="num">Rows</th></tr></thead>
            <tbody>{inputs.map((i) => (
              <tr key={i.id}><td>{i.kind === "Download" || i.kind === "List kept by hand" ? <code>{i.label}</code> : <Link href={href("/data/catalog", { asset: i.id })}><code>{i.label}</code></Link>}<br /><span className="hint">{i.note}</span></td><td>{i.kind}</td><td>{i.source}</td><td className="num">{i.rows != null ? n(i.rows) : "–"}</td></tr>
            ))}</tbody>
          </table></div>
          <p className="hint" style={{ marginTop: 12 }}>Shown on: {codes(flow)}.{flow.kind === "Forecast" ? " These are the screens whose code names this forecast; the machine-learning screens (S28 to S31) can show any forecast." : ""}</p>
        </div>
        <div className="card">
          <h2>If an input fails</h2>
          <p className="hint">What would be wrong if each input of this {flow.kind.toLowerCase()} were missing or mistaken: every forecast, measure and screen that depends on it.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Input</th><th scope="col">Forecasts</th><th scope="col">Measures</th><th scope="col" className="num">Screens</th></tr></thead>
            <tbody>{inputs.map((i) => { const x = impactOf(l, i.id); return (
              <tr key={i.id}><td><code>{i.label}</code></td><td>{x.forecasts.length === forecasts ? `All ${forecasts} forecasts` : x.forecasts.length ? x.forecasts.map((f) => f.label).join(", ") : "–"}</td><td>{x.measures.length ? x.measures.map((f) => f.label).join(", ") : "–"}</td><td className="num">{x.screens.length}</td></tr>
            ); })}</tbody>
          </table></div>
        </div>
      </div>

      <div className="card">
        <h2>Which inputs matter most</h2>
        <p className="hint">Every input, ranked by how many traced results depend on it. {top.input.label} is behind {top.forecasts.length + top.measures.length} of the {l.flows.length}.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Input</th><th scope="col">Kind</th><th scope="col">Supplied by</th><th scope="col" className="num">Forecasts</th><th scope="col" className="num">Measures</th><th scope="col" className="num">Screens</th><th scope="col">Screens affected</th></tr></thead>
          <tbody>{ranked.map((r) => (
            <tr key={r.input.id}><td><code>{r.input.label}</code></td><td>{r.input.kind}</td><td>{r.input.source}</td><td className="num">{r.forecasts.length || "–"}</td><td className="num">{r.measures.length || "–"}</td><td className="num">{r.screens.length}</td><td>{codes(r)}</td></tr>
          ))}</tbody>
        </table></div>
        {l.unused.length ? <p className="hint" style={{ marginTop: 12 }}>Feeding nothing traced here: {l.unused.map((i) => i.label).join(", ")}. The two downloads were fetched as possible model inputs and not kept by any forecast; the other files feed screens whose figures are not in the traced list, or no screen yet.</p> : null}
      </div>

      <div className="card">
        <p className="eyebrow"><span>Flow of rows</span><span className="tag">Counted from the files</span></p>
        <h2>Where the rows come from and what they feed</h2>
        <p className="hint">Read left to right: who supplies the rows, what kind of input they arrive as, and whether a traced forecast or measure is built from them. A band&apos;s width is its number of rows, out of {n(heldRows)} across all {held.length} inputs. This covers every input, not only the trace picked above.</p>
        <Sankey columns={[bySource.map(([k]) => k), tally((h) => h.kind).map(([k]) => k), byUse.map(([k]) => k)]} links={[...bands((h) => h.source, (h) => h.kind), ...bands((h) => h.kind, (h) => h.use)]} height={380}
          summary={`Rows by supplier: ${bySource.map(([k, t]) => `${k} ${n(t.rows)}`).join(", ")}. By use: ${byUse.map(([k, t]) => `${k.toLowerCase()} ${n(t.rows)}`).join(", ")}.`} />
      </div>

      <div className="card">
        <h2>Last pipeline run</h2>
        <p className="hint">The stages in the order they have to happen, with the date each last ran. A stage is in order when it ran no earlier than the stage that feeds it. The notebook run took {run.minutes.toFixed(1)} minutes.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Stage</th><th scope="col">Done by</th><th scope="col">Last ran</th><th scope="col">Result</th><th scope="col">In order</th></tr></thead>
          <tbody>{run.stages.map((s, i) => (
            <tr key={s.name}><td>{i + 1}. {s.name}</td><td><code>{s.what}</code></td><td style={{ whiteSpace: "nowrap" }}>{s.when}</td><td>{s.detail}</td><td><span className={s.ok ? "tag ok" : "tag risk"}>{s.ok ? "Yes" : "No"}</span></td></tr>
          ))}</tbody>
        </table></div>
      </div>

      <div className="card">
        <h2>How it works, and what it leaves out</h2>
        <ul className="notes" style={{ color: "var(--ink)" }}>
          <li>Read from the project: the files (from the catalog, S26), the run&apos;s own record of its downloads, input checks and which outside series each forecast kept, and the measure definitions (S02).</li>
          <li>Written by hand: which sample table sits behind each model input and each measure. Tests check these against the notebook and the files, and fail if a forecast or measure is added without its lineage.</li>
          <li>Screens for a forecast are found by reading each page&apos;s code for the forecast&apos;s name. Screens for a measure are its owner screen and KPI Drilldown (S02); other screens that show the same measure are not listed.</li>
          <li>The sample tables&apos; date is when the files were last written on this machine, not a logged run.</li>
        </ul>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">In the design, not on this screen</th><th scope="col">What it would need</th></tr></thead>
          <tbody>{LEFT_OUT.map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody>
        </table></div>
      </div>
    </>
  );
}
