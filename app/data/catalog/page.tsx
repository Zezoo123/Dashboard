import Link from "next/link";
import { catalog, glossary, sources, type Asset, type ColumnType } from "@/lib/catalog";
import { loadModel } from "@/lib/model";
import { loadQuality, scores } from "@/lib/quality";
import { loadReal } from "@/lib/real";
import { monthLabel, pct } from "@/lib/format";
import { href, one, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import { ChipGroup } from "@/components/Filters";
import Kpi from "@/components/Kpi";
import HeatTable, { HeatLegend } from "@/components/Heat";

const PATH = "/data/catalog";
const ORIGIN = { All: "All files", sample: "Sample tables", public: "Real public files" } as const;
const TAG = { sample: "Sample data", public: "Real public data" } as const;
const TYPE_WORDS: Record<ColumnType, string> = { Key: "Identifies the row", Link: "Points to another table", Date: "A date or month", Number: "A measured amount", Category: "One of a short list of values", Text: "Free text or a reference" };
const LEFT_OUT = [
  ["Thousands of assets, views and 42 connected systems", "Connections to Alfardan's systems. The catalog covers the 16 files this site actually reads."],
  ["Search box", "Not built: 16 files fit on one screen. The filters and the list do the same job."],
  ["Named owner teams for each asset", "An agreed owner for each data set. None has been assigned, so the publisher is shown instead."],
  ["Confidential and Restricted classifications", "A classification policy. Sensitivity here follows one rule: public files are public, tables holding a personal reference are flagged, the rest are internal."],
  ["Certified assets", "A sign-off process. The nearest fact shown is whether every quality rule passes."],
  ["Usage counts: reports, monthly users", "Usage logging. The screens that read each kind of data are listed instead."],
];
const n = (v: number) => v.toLocaleString("en-US");
const score = (v: number) => (v >= 1 ? "100%" : `${Math.min(99.99, Math.floor(v * 10000) / 100).toFixed(2)}%`);
const covers = (a: Asset) => (a.first ? (a.first === a.last ? a.first : `${a.first} to ${a.last}`) : "Not dated");

export default function DataCatalog({ searchParams }: { searchParams: Search }) {
  const real = loadReal(), model = loadModel(), all = catalog(real), q = loadQuality();
  const origin = (["sample", "public"] as const).find((k) => k === one(searchParams.source)) ?? "All";
  const assets = all.filter((a) => origin === "All" || a.origin === origin);
  const sel = assets.find((a) => a.table === one(searchParams.asset)) ?? assets[0];
  const link = (o: string, asset?: string) => href(PATH, { source: o, asset: asset ?? "" });
  const from = sources(all, model), terms = glossary(), fields = assets.reduce((t, a) => t + a.columns.length, 0);
  const subjects = [...new Set(assets.map((a) => a.subject))];
  const quality = scores(q.checks.filter((c) => origin === "All" || c.origin === origin)).overall;
  const TYPES = Object.keys(TYPE_WORDS) as ColumnType[], typeCount = (a: Asset, t: ColumnType) => a.columns.filter((c) => c.type === t).length;
  const mostOfType = Math.max(1, ...assets.flatMap((a) => TYPES.map((t) => typeCount(a, t))));
  const flow = [
    { head: "Source", body: sel.publisher, sub: sel.origin === "public" ? `Qatar Open Data portal, fetched ${sel.fetched}` : "scripts that generate the sample" },
    { head: "File", body: sel.file, sub: `${n(sel.rows)} rows in data/${sel.origin === "public" ? "real/" : ""}` },
    { head: "Loaded by", body: sel.origin === "public" ? "lib/real.ts" : "lib/data.ts", sub: "read once when the site starts" },
    { head: "Checked by", body: "Data Quality (S25)", sub: `${sel.rules - sel.failing} of ${sel.rules} rules pass` },
    { head: "Shown on", body: sel.screens.length ? `${sel.screens.length} screens` : "No screen yet", sub: sel.feeds },
  ];

  return (
    <>
      <ScreenHeader path={PATH} title="Enterprise Data Catalog & Data Source Explorer" sub={<>What data does the site hold, where did it come from, and what is in each column? One entry per file. The descriptions are written once; the rows, columns, types and ranges are read off the files themselves.</>} />

      <div className="filters">
        <ChipGroup id="f-source" label="Files" items={(Object.keys(ORIGIN) as (keyof typeof ORIGIN)[]).map((k) => ({ key: k, text: ORIGIN[k], href: link(k), on: k === origin }))} />
      </div>

      <div className="kpis">
        <Kpi label="Data files" value={String(assets.length)} change={`${assets.filter((a) => a.origin === "sample").length} sample, ${assets.filter((a) => a.origin === "public").length} real public`} tone="flat" note={`${subjects.length} subjects`} />
        <Kpi label="Fields" value={n(fields)} change={`${n(assets.reduce((t, a) => t + a.rows, 0))} rows in all`} tone="flat" note="Columns across the files" />
        <Kpi label="Sources" value={String(from.length)} change={`${from.filter((s) => s.files).length} supply files, ${from.filter((s) => !s.files).length} supply model inputs only`} tone="flat" />
        <Kpi label="Business terms" value={String(terms.length)} change="Measures with a written definition" tone="flat" note="Shared with KPI Drilldown (S02)" />
        <Kpi label="Average quality" value={score(quality)} change={`${assets.filter((a) => !a.failing).length} of ${assets.length} files pass every rule`} tone={assets.some((a) => a.failing) ? "flat" : "good"} note="From Data Quality (S25)" />
      </div>

      <div className="card">
        <h2>Catalog</h2>
        <p className="hint">Pick a file to see its details and columns below.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">File</th><th scope="col">Kind and subject</th><th scope="col">Data</th><th scope="col">Sensitivity</th><th scope="col" className="num">Rows</th><th scope="col" className="num">Fields</th><th scope="col">Covers</th><th scope="col" className="num">Quality</th></tr></thead>
          <tbody>{assets.map((a) => (
            <tr key={a.table}><td><Link href={link(origin, a.table)} scroll={false}>{a.label}</Link>{a.table === sel.table ? " (shown)" : ""}<br /><code className="hint">{a.file}</code></td><td>{a.kind}<br /><span className="hint">{a.subject}</span></td><td><span className="tag">{TAG[a.origin]}</span><br /><span className="hint">{a.publisher}</span></td>
              <td><span className={a.sensitivity === "Made-up personal reference" ? "tag warn" : "tag"}>{a.sensitivity}</span></td><td className="num">{n(a.rows)}</td><td className="num">{a.columns.length}</td><td style={{ whiteSpace: "nowrap" }}>{covers(a)}</td>
              <td className="num"><span className={a.failing ? "tag warn" : "tag ok"}>{score(a.quality)}</span></td></tr>
          ))}</tbody>
        </table></div>
      </div>

      <div className="grid2">
        <div className="card">
          <p className="eyebrow"><span>Selected file</span><span className="tag">{TAG[sel.origin]}</span></p>
          <h2>{sel.label}</h2>
          <div className="table-wrap"><table>
            <tbody>
              <tr><td>What one row is</td><td>{sel.grain}</td></tr>
              <tr><td>Feeds</td><td>{sel.feeds}</td></tr>
              <tr><td>Kind and subject</td><td>{sel.kind}, {sel.subject}</td></tr>
              <tr><td>Identified by</td><td>{sel.key ? <code>{sel.key.join(" + ")}</code> : "No single key; rows are events"}</td></tr>
              <tr><td>Size</td><td>{n(sel.rows)} rows, {sel.columns.length} fields, {covers(sel).toLowerCase()}</td></tr>
              <tr><td>Sensitivity</td><td>{sel.sensitivity}{sel.sensitivity === "Made-up personal reference" ? ": holds a customer or staff reference. In the sample these are invented; with real data this column would be personal data." : ""}</td></tr>
              <tr><td>Source</td><td>{sel.url ? <a href={sel.url} target="_blank" rel="noreferrer">{sel.publisher}</a> : sel.publisher}{sel.licence ? `, licence ${sel.licence}` : ""}</td></tr>
              {sel.modified ? <tr><td>Last changed by publisher</td><td>{sel.modified}, fetched {sel.fetched}</td></tr> : null}
              <tr><td>Quality</td><td><Link href={href("/data/quality", { source: sel.origin })}>{score(sel.quality)}</Link>, {sel.rules - sel.failing} of {sel.rules} rules pass</td></tr>
            </tbody>
          </table></div>
        </div>
        <div className="card">
          <h2>Where it comes from and where it goes</h2>
          <p className="hint">The path of this file through the site. The full picture for every file is on Data Lineage (S24).</p>
          <ol className="notes" style={{ color: "var(--ink)", listStyle: "none", paddingLeft: 0 }}>
            {flow.map((f, i) => <li key={f.head} style={{ padding: "8px 0", borderTop: i ? "1px solid var(--line-soft)" : "none" }}><span className="hint" style={{ display: "inline-block", width: 96 }}>{f.head}</span><b>{f.body}</b><br /><span className="hint" style={{ marginLeft: 96, display: "inline-block" }}>{f.sub}</span></li>)}
          </ol>
          {sel.screens.length ? <p className="hint">Screens computed from {sel.origin === "public" ? "the real public files" : "the sample tables"}: {sel.screens.map((s, i) => <span key={s.path}>{i ? ", " : ""}<Link href={s.path}>{s.code || s.title}</Link></span>)}. The list is per kind of data, not per file.</p> : null}
        </div>
      </div>

      <div className="card">
        <h2>Fields in {sel.file}</h2>
        <p className="hint">Every column, read off the file. Type is worked out from the values; range shows the lowest and highest, or the commonest values.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Field</th><th scope="col">Type</th><th scope="col">Meaning of the type</th><th scope="col" className="num">Filled</th><th scope="col" className="num">Different values</th><th scope="col">Range or commonest values</th><th scope="col">Links to</th></tr></thead>
          <tbody>{sel.columns.map((c) => (
            <tr key={c.name}><td><code>{c.name}</code></td><td><span className="tag">{c.type}</span></td><td>{TYPE_WORDS[c.type]}</td><td className="num">{c.filled >= 1 ? "100%" : <span className="tag warn">{pct(c.filled, 2)}</span>}</td><td className="num">{n(c.distinct)}</td><td>{c.range}</td>
              <td>{c.linksTo ? <Link href={link(origin === "public" ? "All" : origin, c.linksTo)} scroll={false}><code>{c.linksTo}</code></Link> : "–"}</td></tr>
          ))}</tbody>
        </table></div>
      </div>

      <div className="card">
        <p className="eyebrow"><span>Heat table</span><span className="tag">Read off the files</span></p>
        <h2>What kind of fields each file holds</h2>
        <p className="hint">Each cell counts one file&apos;s fields of one type; a darker cell means more fields. Files heavy in keys and links tie the others together; files heavy in numbers carry the measures. A dot means none.</p>
        <HeatLegend low="1 field" high={`${mostOfType} fields`} />
        <HeatTable corner="File" columns={TYPES} caption="Number of fields of each type in each file."
          rows={assets.map((a) => ({ label: a.label, note: `${a.columns.length} fields`, cells: TYPES.map((t) => { const k = typeCount(a, t); return k ? { text: String(k), title: `${a.file}: ${a.columns.filter((c) => c.type === t).map((c) => c.name).join(", ")}`, level: k / mostOfType } : null; }) }))} />
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Data sources</h2>
          <p className="hint">Everyone the data comes from. Some publishers supply a file the site reads; others supply only an input to the forecasting model, fetched by the notebook ({model.downloads.length} downloads in the last run).</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Source</th><th scope="col" className="num">Files</th><th scope="col" className="num">Rows</th><th scope="col">Model inputs</th><th scope="col">Licence</th><th scope="col">Last changed</th></tr></thead>
            <tbody>{from.map((s) => (
              <tr key={s.name}><td>{s.name}</td><td className="num">{s.files || "–"}</td><td className="num">{s.rows ? n(s.rows) : "–"}</td><td>{s.drivers.length ? s.drivers.join(", ") : "–"}</td><td>{s.licence ?? (s.files ? "Not applicable" : "See publisher")}</td><td style={{ whiteSpace: "nowrap" }}>{s.latest ?? "–"}</td></tr>
            ))}</tbody>
          </table></div>
        </div>
        <div className="card">
          <h2>Model inputs from outside</h2>
          <p className="hint">Published series the notebook downloads, and how far each one reaches. Only some were kept as inputs.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Series</th><th scope="col">Covers</th><th scope="col" className="num">Months</th><th scope="col">Used by</th></tr></thead>
            <tbody>{model.drivers.map((d) => (
              <tr key={d.name}><td>{d.label}</td><td style={{ whiteSpace: "nowrap" }}>{monthLabel(d.from)} to {monthLabel(d.to)}</td><td className="num">{d.months}</td><td>{d.usedBy.length ? `${d.usedBy.length} forecast${d.usedBy.length === 1 ? "" : "s"}` : <span className="tag">Not kept</span>}</td></tr>
            ))}</tbody>
          </table></div>
        </div>
      </div>

      <div className="card">
        <h2>Business glossary</h2>
        <p className="hint">Each measure the site reports, in one sentence, with the screen that owns it. These are the same definitions KPI Drilldown (S02) uses.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Term</th><th scope="col">Meaning</th><th scope="col">Data</th><th scope="col">Owned by</th></tr></thead>
          <tbody>{terms.map((t) => <tr key={t.term}><td style={{ whiteSpace: "nowrap" }}><b>{t.term}</b></td><td>{t.meaning}</td><td><span className="tag">{t.data}</span></td><td><Link href={t.screen}>{t.screenName}</Link></td></tr>)}</tbody>
        </table></div>
      </div>

      <div className="card">
        <h2>How it works, and what it leaves out</h2>
        <ul className="notes" style={{ color: "var(--ink)" }}>
          <li>The catalog lists the same {all.length} files that Data Quality (S25) checks; a test fails if a file is checked but not described, or the other way round.</li>
          <li>For each file, three things are written by hand: its kind, its subject and what one row is. Everything else is counted from the file each time the site starts.</li>
          <li>A column&apos;s type is decided from its values: all dates, all numbers, a short list of repeated values, or text. Keys and links come from the rules on S25.</li>
          <li>Sources and licences for the public files come from the record the download script keeps (<code>data/real/sources.json</code>).</li>
        </ul>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">In the design, not on this screen</th><th scope="col">What it would need</th></tr></thead>
          <tbody>{LEFT_OUT.map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody>
        </table></div>
      </div>
    </>
  );
}
