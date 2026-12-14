import Link from "next/link";
import { loadDb } from "@/lib/data";
import { ALL, DATASETS, datasetOf, FIELD_LABEL, isRatio, MAX_SERIES, measureOf, multiplesOf, options, PERIODS, readSpec, run, specParams, title, type Spec } from "@/lib/report";
import { PALETTE, GREY } from "@/lib/colors";
import { delta, millions, monthLong, pct, qar } from "@/lib/format";
import { href, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import { ChipGroup } from "@/components/Filters";
import Kpi from "@/components/Kpi";
import { Bars, StackedBars, Trend } from "@/components/Charts";
import { SmallMultiples } from "@/components/Viz";

const PATH = "/reporting/builder";
const EXAMPLES: [string, Partial<Spec>][] = [
  ["Sales revenue by month and brand", { split: "brand" }],
  ["Cars sold by model, last 6 months", { measure: "units", by: "model", months: 6 }],
  ["Average service bill by location", { data: "service", measure: "average", by: "location" }],
  ["Parts fill rate by month and category", { data: "parts", measure: "fill", by: "month", split: "category", chart: "line" }],
];
const LEFT_OUT = [
  ["Forecast beside the actual figures", "The forecast exists for sales only and is shown on Vehicle Sales Forecasting (S05). This builder reports what has happened."],
  ["Dragging fields onto a canvas, and a pivot layout", "A richer editor. Here each choice is a button, and a second field to split by gives the same result as a simple pivot."],
  ["Save as template, and owners for saved reports", "Templates are not separate from reports here: open any stored report and save it under a new name. Owners need a sign-in."],
  ["Export to PDF and Excel", "A document service. The CSV download opens in Excel."],
  ["Hospitality and other business units", "The project holds hotel figures only as public national totals, not as rows that can be grouped."],
  ["Stock and price lists as data sets", "They are snapshots, not monthly records, so the period control would not apply. They have their own screens (S06 and Price History)."],
];

export default function ReportBuilder({ searchParams }: { searchParams: Search }) {
  const db = loadDb(), spec = readSpec(db, searchParams), d = datasetOf(spec), m = measureOf(spec), ratio = isRatio(spec);
  const r = run(db, spec), before = spec.months ? run(db, spec, 12) : null, multi = !!spec.split;
  const link = (over: Partial<Spec>) => href(PATH, specParams(spec, over));
  const show = (v: number | null) => (v === null ? "–" : m.unit === "percent" ? pct(v) : qar(v));
  const big = (v: number | null) => (v === null ? "–" : m.unit === "percent" ? pct(v) : m.unit === "money" ? (Math.abs(v) >= 1e6 ? millions(v) : `QAR ${qar(v)}`) : qar(v));

  // Chart values are scaled so the axis stays short; the table below always shows exact figures.
  const top = Math.max(0, ...r.cells.flat().map((v) => v ?? 0), ...(multi && !ratio ? r.rowTotals.map((v) => v ?? 0) : []));
  const scale = m.unit === "money" ? (top >= 1e8 ? 1e6 : top >= 1e5 ? 1e3 : 1) : 1;
  const unit = m.unit === "money" ? (scale === 1e6 ? "QAR millions" : scale === 1e3 ? "QAR thousands" : "QAR") : m.unit === "percent" ? "%" : "count";
  const series = r.series.map((name, i) => ({ key: `s${i}`, name, color: name === "Other" && r.folded ? GREY : PALETTE[i % PALETTE.length] }));
  const chartData = r.rows.map((label, i) => ({ label, ...Object.fromEntries(r.series.map((_, j) => [`s${j}`, (r.cells[i][j] ?? 0) / scale])) }));
  const overTime = spec.by === "month", asLine = overTime && (spec.chart === "line" || (ratio && multi));
  const height = overTime ? 300 : Math.max(240, r.rows.length * 34 + 40);
  const summary = `${title(spec)}. ${r.rows.length} groups; total ${big(r.total)}.`;
  const leader = !overTime && r.rows.length ? r.rows[0] : null;
  const change = before && before.total !== null && r.total !== null ? delta(r.total, before.total, true, m.unit === "percent") : null;
  const splitChoices = d.fields.filter((f) => f !== spec.by && f !== "month" && f !== "model" && (!ratio || overTime));
  const shownTitle = title(spec).charAt(0).toUpperCase() + title(spec).slice(1);
  const exportHref = href(`${PATH}/export`, specParams(spec)), address = link({}), multiples = multiplesOf(spec, r);

  return (
    <>
      <ScreenHeader path={PATH} sub={<>Build your own report from the sample data in five steps: pick the data, filter it, choose what to measure, choose how to lay it out, then read it, save it and download it. Every figure is added up from the rows when you change a choice.</>} />

      <div className="card">
        <p className="eyebrow"><span>Start from an example</span></p>
        <div className="chips">{EXAMPLES.map(([text, over]) => <Link key={text} className="chip" href={href(PATH, specParams({ ...readSpec(db, {}), ...over } as Spec))}>{text}</Link>)}<Link className="chip" href={PATH}>Reset</Link></div>
      </div>

      <div className="card">
        <p className="eyebrow"><span>Step 1 · Select data</span></p>
        <div className="filters" style={{ marginBottom: 14 }}>
          <ChipGroup id="b-data" label="Data set" items={DATASETS.map((x) => ({ key: x.key, text: x.label, href: href(PATH, specParams(spec, { data: x.key, measure: "", by: "month", split: "" })), on: x.key === d.key }))} />
          <ChipGroup id="b-months" label="Period" items={PERIODS.map((p) => ({ key: p, text: p ? `Last ${p} months` : "All history", href: link({ months: p }), on: p === spec.months }))} />
        </div>
        <p className="eyebrow"><span>Step 2 · Apply filters</span></p>
        <div className="filters" style={{ marginBottom: 14 }}>
          <ChipGroup id="b-brand" label="Brand" items={[ALL, ...options(db, d.key, "brand")].map((b) => ({ key: b, text: b === ALL ? "All brands" : b, href: link({ brand: b }), on: b === spec.brand }))} />
          <ChipGroup id="b-loc" label="Location" items={[ALL, ...options(db, d.key, "location")].map((l) => ({ key: l, text: l === ALL ? "All locations" : l, href: link({ location: l }), on: l === spec.location }))} />
        </div>
        <p className="eyebrow"><span>Step 3 · Choose what to measure</span></p>
        <div className="filters" style={{ marginBottom: 6 }}>
          <ChipGroup id="b-measure" label="Measure" items={d.measures.map((x) => ({ key: x.key, text: x.label, href: href(PATH, specParams(spec, { measure: x.key, split: x.den && spec.by !== "month" ? "" : spec.split })), on: x.key === m.key }))} />
        </div>
        <p className="hint" style={{ marginBottom: 14 }}>{m.meaning} Read from <code>{d.table}</code>, {d.row}.</p>
        <p className="eyebrow"><span>Step 4 · Design the report</span></p>
        <div className="filters" style={{ marginBottom: 0 }}>
          <ChipGroup id="b-by" label="Group by" items={d.fields.map((f) => ({ key: f, text: FIELD_LABEL[f], href: href(PATH, specParams(spec, { by: f, split: f === spec.split || (ratio && f !== "month") ? "" : spec.split })), on: f === spec.by }))} />
          {splitChoices.length ? <ChipGroup id="b-split" label="Split by" items={[{ key: "none", text: "Nothing", href: link({ split: "" }), on: !spec.split }, ...splitChoices.map((f) => ({ key: f, text: FIELD_LABEL[f], href: link({ split: f }), on: f === spec.split }))]} /> : null}
          <ChipGroup id="b-view" label="Show as" items={[{ key: "chart", text: "Chart and table", href: link({ view: "chart" }), on: spec.view === "chart" }, { key: "table", text: "Table only", href: link({ view: "table" }), on: spec.view === "table" }]} />
          {overTime && spec.view === "chart" && !(ratio && multi) ? <ChipGroup id="b-chart" label="Chart" items={[{ key: "column", text: "Columns", href: link({ chart: "column" }), on: spec.chart === "column" }, { key: "line", text: "Line", href: link({ chart: "line" }), on: spec.chart === "line" }]} /> : null}
        </div>
        {ratio && !overTime ? <p className="hint" style={{ marginTop: 10 }}>An average or a rate can be split by a second field only when grouped by month, where it is drawn as lines. Stacking averages would give a meaningless total.</p> : null}
      </div>

      <p className="eyebrow" style={{ margin: "18px 0 10px" }}><span>Step 5 · Preview and save</span><span className="tag">Sample data</span></p>
      <div className="kpis four">
        <Kpi label={ratio ? `${m.label}, overall` : `${m.label}, total`} value={big(r.total)} change={change ? `${change.text} on a year earlier` : spec.months ? "No figures a year earlier" : "Whole history, nothing earlier to compare"} tone="flat" note={before && before.total !== null ? `A year earlier: ${big(before.total)}` : undefined} />
        <Kpi label={`${FIELD_LABEL[spec.by]}s in the report`} value={String(r.rows.length)} change={leader ? `Highest: ${leader} (${big(r.rowTotals[0])})` : multi ? `Split into ${r.series.length} series` : "One line per month"} tone="flat" note={r.folded ? `${r.folded} smaller ${FIELD_LABEL[spec.split as keyof typeof FIELD_LABEL].toLowerCase()} values added together as Other` : undefined} />
        <Kpi label="Rows read" value={qar(r.read)} change={`Of ${qar(db[spec.data === "sales" ? "vehicles" : spec.data === "service" ? "visits" : "parts"].length)} in ${d.table}`} tone="flat" note={d.row} />
        <Kpi label="Period covered" value={r.from === null ? "–" : spec.months ? `${spec.months} months` : `${(r.to as number) - r.from + 1} months`} change={r.from === null ? "No rows match" : `${monthLong(r.from)} to ${monthLong(r.to as number)}`} tone="flat" />
      </div>

      {r.read === 0 ? <div className="card"><h2>No rows match these choices</h2><p className="hint">Widen the period or remove a filter.</p></div> : <>
        {spec.view === "chart" ? (
          <div className="card">
            <h2>{title(spec)}</h2>
            <p className="hint">Unit: {unit}.{multi && !ratio && !asLine ? " Each bar is stacked by " + FIELD_LABEL[spec.split as keyof typeof FIELD_LABEL].toLowerCase() + "; its full height is the total." : ""}{!overTime ? " Sorted from highest to lowest." : ""}</p>
            {asLine ? <Trend data={chartData} series={series} percent={m.unit === "percent"} decimals={m.unit === "percent" ? undefined : scale === 1 ? 0 : 1} summary={summary} height={height} />
              : multi ? <StackedBars data={chartData} series={series} summary={summary} height={overTime ? 300 : 320} />
              : <Bars data={chartData} valueKey="s0" name={m.label} percent={m.unit === "percent"} horizontal={!overTime} summary={summary} height={height} />}
          </div>
        ) : null}

        {spec.view === "chart" && multiples ? (
          <div className="card">
            <p className="eyebrow"><span>Small multiples</span><span className="tag">Sample data</span></p>
            <h2>Each {FIELD_LABEL[spec.split as keyof typeof FIELD_LABEL].toLowerCase()} on its own</h2>
            <p className="hint">The same report as one small chart per {FIELD_LABEL[spec.split as keyof typeof FIELD_LABEL].toLowerCase()}, all on one scale, so each trend can be read without the others in the way. The figure beside each name is its {ratio ? "overall value" : "total"} for the period.{ratio ? " A break in a line is a month with no rows." : ""}</p>
            <SmallMultiples panels={multiples.panels} labels={multiples.labels} fmt={multiples.fmt} columns={3}
              summary={`${shownTitle}, one small chart per series: ${multiples.panels.map((p) => `${p.title} ${p.text}`).join("; ")}.`} />
          </div>
        ) : null}

        <div className="card">
          <h2>The figures</h2>
          <p className="hint">Exact values{m.unit === "money" ? " in QAR" : ""}. {ratio ? `The last ${multi ? "column and " : ""}line is the overall ${m.label.toLowerCase()}, worked out from all the rows, not an average of the lines above.` : "The last line adds up the lines above."}</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">{FIELD_LABEL[spec.by]}</th>{multi ? r.series.map((s) => <th key={s} scope="col" className="num">{s}</th>) : null}<th scope="col" className="num">{multi ? (ratio ? "Overall" : "Total") : m.label}</th></tr></thead>
            <tbody>
              {r.rows.map((row, i) => <tr key={row}><td>{row}</td>{multi ? r.cells[i].map((v, j) => <td key={j} className="num">{show(v)}</td>) : null}<td className="num">{show(r.rowTotals[i])}</td></tr>)}
              <tr><td><strong>{ratio ? "Overall" : "Total"}</strong></td>{multi ? r.seriesTotals.map((v, j) => <td key={j} className="num"><strong>{show(v)}</strong></td>) : null}<td className="num"><strong>{show(r.total)}</strong></td></tr>
            </tbody>
          </table></div>
        </div>
      </>}

      <div className="grid2">
        <div className="card">
          <h2>Keep or share this report</h2>
          <ul className="notes" style={{ color: "var(--ink)" }}>
            <li>
              <form className="inline-form" method="post" action="/reporting/repository/save">
                {Object.entries(specParams(spec)).map(([k, v]) => <input key={k} type="hidden" name={k} value={String(v)} />)}
                <input type="text" name="name" defaultValue={shownTitle} maxLength={80} aria-label="Name for this report" />
                <button type="submit">Save to the repository</button>
              </form>
              <span className="hint">Saving under a name that already exists adds a new version. Saved reports are listed in the <Link href="/reporting/repository" style={{ textDecoration: "underline" }}>Report Repository (S43)</Link>.</span>
            </li>
            <li><a className="chip" href={exportHref} download>Download as CSV</a></li>
            <li>The page address holds every choice above, so a bookmark or a shared link reopens the same report with today&apos;s data: <code style={{ wordBreak: "break-all" }}>{address}</code></li>
            <li>The CSV has one line per {FIELD_LABEL[spec.by].toLowerCase()}, exact values, and a <code>data_origin</code> column marking every line as synthetic.</li>
          </ul>
        </div>
        <div className="card">
          <h2>How it works</h2>
          <ul className="notes" style={{ color: "var(--ink)" }}>
            <li>Three data sets can be reported on: {DATASETS.map((x) => `${x.label.toLowerCase()} (${x.measures.length} measures)`).join(", ")}.</li>
            <li>The rows that pass the period and filters are grouped and added up on the spot. Averages and rates are worked out from their parts for each group.</li>
            <li>A split shows at most {MAX_SERIES} series; any more are added together as &ldquo;Other&rdquo;, so the totals still match.</li>
            <li>The comparison is with the same months one year earlier, with the same filters.</li>
          </ul>
        </div>
      </div>

      <div className="card">
        <h2>What it leaves out</h2>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">In the design, not on this screen</th><th scope="col">Why, and what it would need</th></tr></thead>
          <tbody>{LEFT_OUT.map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody>
        </table></div>
      </div>
    </>
  );
}
