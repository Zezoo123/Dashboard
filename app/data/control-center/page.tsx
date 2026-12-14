import Link from "next/link";
import { catalog } from "@/lib/catalog";
import { attention, flow, megabytes, storage, type Level } from "@/lib/control";
import { lastRun, lineage } from "@/lib/lineage";
import { loadModel } from "@/lib/model";
import { DIMENSION_WORDS, loadQuality, scores } from "@/lib/quality";
import { loadReal } from "@/lib/real";
import { monthLabel } from "@/lib/format";
import { BLUE, AMBER, TEAL } from "@/lib/colors";
import ScreenHeader from "@/components/ScreenHeader";
import Kpi from "@/components/Kpi";
import Gauge from "@/components/Gauge";
import { Trend } from "@/components/Charts";
import { ShareList } from "@/components/ModelBits";
import { Treemap } from "@/components/Viz";

const PATH = "/data/control-center";
const TONE: Record<Level, string> = { Act: "tag risk", Watch: "tag warn", Fine: "tag ok" };
const LEFT_OUT = [
  ["128 active pipelines, 5,320 jobs, success rate", "A scheduler and its run log. The pipeline here is two scripts and a notebook, run by hand; the last run is on Data Lineage (S24)."],
  ["Data ingested per day, in terabytes", "A log of what arrived when. Shown instead: records by the month they describe, and real file sizes."],
  ["Data lake, curated and warehouse storage", "That platform. The data here is files in the project folder, measured as they are."],
  ["Compute and processing: batch and streaming jobs", "A processing cluster. Nothing here runs continuously."],
  ["Platform utilisation: compute, memory, network", "Infrastructure monitoring."],
  ["Platform cost in QAR", "Billing data. There is none, which is also why FinOps (S27) stays a concept screen."],
  ["Sources by business unit (retail, real estate)", "Data for those units. Only automotive and public hotel data are held."],
];
const n = (v: number) => v.toLocaleString("en-US");
const score = (v: number) => (v >= 1 ? "100%" : `${Math.min(99.99, Math.floor(v * 10000) / 100).toFixed(2)}%`);

export default function ControlCenter() {
  const real = loadReal(), model = loadModel(), assets = catalog(real), l = lineage(model, assets), q = loadQuality(), run = lastRun(model, real.fetched);
  const stages = flow(assets, l, q, model), areas = storage(), bytes = areas.reduce((t, a) => t + a.bytes, 0), files = areas.reduce((t, a) => t + a.files, 0);
  const sc = scores(q.checks), items = attention(q, l, run.stages, assets), open = items.filter((i) => i.level !== "Fine").length;
  const rows = assets.reduce((t, a) => t + a.rows, 0);
  const from = q.asOf - 23, colors = [BLUE, AMBER, TEAL];
  const months = Array.from({ length: 24 }, (_, i) => from + i);
  const trend = months.map((ym) => { const row: Record<string, string | number> = { label: monthLabel(ym) }; for (const m of q.monthly) { const p = m.series.find((s) => s.ym === ym); if (p) row[m.table] = p.rows; } return row; });
  const last = (table: string) => { const m = q.monthly.find((x) => x.table === table)!; return m.series[m.series.length - 1]; };

  return (
    <>
      <ScreenHeader path={PATH} sub={<>Is the data side healthy? One page for what is held, how it moves through the project, how good it is, how much space it takes, and what needs attention. Each part opens the screen that has the detail.</>} />

      <div className="kpis">
        <Kpi label="Data sources" value={stages[0].count} change={`${assets.length} files, ${l.inputs.length - assets.length} model inputs`} tone="flat" note="Detail on S26" />
        <Kpi label="Records held" value={n(rows)} change={`in ${assets.length} catalogued files`} tone="flat" />
        <Kpi label="Stored on disk" value={megabytes(bytes)} change={`${files} files in 5 places`} tone="flat" />
        <Kpi label="Data quality" value={score(sc.overall)} change={`${q.checks.filter((c) => !c.failed).length} of ${q.checks.length} rules pass`} tone={q.checks.some((c) => c.failed) ? "flat" : "good"} note="Detail on S25" />
        <Kpi label="Needs attention" value={String(open)} change={items.some((i) => i.level === "Act") ? "At least one needs action" : "None is urgent"} tone={items.some((i) => i.level === "Act") ? "bad" : "flat"} note={`Last run ${model.run.startedAt.slice(0, 10)}`} />
      </div>

      <div className="card">
        <h2>Data pipeline flow</h2>
        <p className="hint">The path data takes through this project, with a count at each stage. Nothing here runs on a schedule: each stage is run by hand.</p>
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${stages.length}, 1fr)`, gap: 10 }}>
          {stages.map((s, i) => (
            <div key={s.name} style={{ border: "1px solid var(--line)", borderRadius: 10, padding: "12px 14px", background: "var(--line-soft)" }}>
              <p className="hint" style={{ margin: 0 }}>{i + 1}. {s.what}</p>
              <p style={{ margin: "4px 0 0", fontSize: 13, fontWeight: 600 }}>{s.name}</p>
              <p style={{ margin: "2px 0 4px", fontSize: 26, fontWeight: 700 }}>{s.count}</p>
              <p className="hint" style={{ margin: 0 }}>{s.detail}</p>
              {s.href ? <p style={{ margin: "8px 0 0", fontSize: 12.5 }}><Link href={s.href} style={{ textDecoration: "underline" }}>Open the detail</Link></p> : null}
            </div>
          ))}
        </div>
      </div>

      <div className="grid2">
        <div className="card">
          <h2>What needs attention</h2>
          <p className="hint">Worked out from the counts on the three detail screens; no line is written by hand. &ldquo;Watch&rdquo; means known and not blocking; &ldquo;Act&rdquo; means the figures may be wrong.</p>
          <div className="table-wrap"><table>
            <tbody>{items.map((i) => (
              <tr key={i.title}><td><span className={TONE[i.level]}>{i.level}</span></td><td><Link href={i.href}><b>{i.title}</b></Link><br /><span className="hint">{i.detail}</span></td></tr>
            ))}</tbody>
          </table></div>
        </div>
        <div className="card">
          <h2>Data quality overview</h2>
          <p className="hint">Share of checked values that pass, by kind of rule. The overall score is the plain average of the five.</p>
          <Gauge label="Overall quality" value={sc.overall} note={`${n(q.checks.reduce((t, c) => t + c.failed, 0))} of ${n(q.checks.reduce((t, c) => t + c.checked, 0))} values fail`} />
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Kind of rule</th><th scope="col">Asks</th><th scope="col" className="num">Rules failing</th><th scope="col" className="num">Score</th></tr></thead>
            <tbody>{sc.byDimension.map((d) => <tr key={d.dimension}><td>{d.dimension}</td><td>{DIMENSION_WORDS[d.dimension]}</td><td className="num">{d.failing} of {d.rules}</td><td className="num"><span className={d.failing ? "tag warn" : "tag ok"}>{score(d.rate)}</span></td></tr>)}</tbody>
          </table></div>
        </div>
      </div>

      <div className="grid2">
        <div className="card">
          <p className="eyebrow"><span>Data volume</span><span className="tag">Sample data</span></p>
          <h2>Records by the month they describe</h2>
          <p className="hint">Rows in the three dated sample tables for each of the last 24 months. This is how much activity each month holds, not when it was loaded. Latest month: {q.monthly.map((m) => `${n(last(m.table).rows)} ${m.label.toLowerCase()}`).join(", ")}.{model.run.inputs.some((i) => !i.lastMonthComplete) ? " The drop at the end is an unfinished month: the model run marks the latest month of workshop visits as incomplete." : ""}</p>
          <Trend data={trend} series={q.monthly.map((m, i) => ({ key: m.table, name: m.label, color: colors[i % colors.length] }))} summary={`Monthly row counts for ${q.monthly.map((m) => m.label).join(", ")} over 24 months to ${monthLabel(q.asOf)}.`} />
        </div>
        <div className="card">
          <h2>Storage</h2>
          <p className="hint">Space on disk by kind of file, read from the files: {megabytes(bytes)} in {files} files.</p>
          <ShareList rows={areas.map((a) => ({ label: a.name, value: a.bytes / bytes, note: `${megabytes(a.bytes)}, ${a.files} file${a.files === 1 ? "" : "s"} in ${a.where}` }))} caption="Share of stored bytes" />
        </div>
      </div>

      <div className="card">
        <p className="eyebrow"><span>Treemap</span><span className="tag">Sample and real public data</span></p>
        <h2>Where the records sit</h2>
        <p className="hint">Each tile is one catalogued file; its area is its share of the {n(rows)} records held. Hover a tile for the row count and whether the file is sample or real public data.</p>
        <Treemap items={assets.map((a) => ({ label: a.label, value: a.rows, text: `${n(a.rows)} rows`, note: `${a.origin === "public" ? "Real public data" : "Sample data"}, ${a.file}` }))} summary={`Records by file: ${[...assets].sort((a, b) => b.rows - a.rows).slice(0, 3).map((a) => `${a.label} ${n(a.rows)}`).join(", ")}, out of ${n(rows)} in ${assets.length} files.`} height={280} />
      </div>

      <div className="card">
        <h2>How it works, and what it leaves out</h2>
        <ul className="notes" style={{ color: "var(--ink)" }}>
          <li>This page measures only one new thing: file sizes. Everything else is a count taken from Data Lineage (S24), Data Quality (S25) and the Data Catalog (S26), so the four screens cannot disagree.</li>
          <li>The attention list has fixed rules: a pipeline stage out of order is &ldquo;Act&rdquo;; failing quality rules, a file more than six months behind, unusual months, and data held but unused are &ldquo;Watch&rdquo;.</li>
          <li>The data is small ({megabytes(bytes)}) because it is sample and public data in files, not a live feed from Alfardan&apos;s systems.</li>
        </ul>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">In the design, not on this screen</th><th scope="col">What it would need</th></tr></thead>
          <tbody>{LEFT_OUT.map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody>
        </table></div>
      </div>
    </>
  );
}
