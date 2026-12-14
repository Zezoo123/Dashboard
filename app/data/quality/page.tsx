import { EVENTS } from "@/lib/events";
import { loadModel } from "@/lib/model";
import { loadReal } from "@/lib/real";
import { DIMENSIONS, DIMENSION_WORDS, loadQuality, passRate, scores, STALE_AFTER, type Check, type Dimension } from "@/lib/quality";
import { AMBER, BLUE, TEAL } from "@/lib/colors";
import { monthLabel, monthLong, signedPct } from "@/lib/format";
import { href, one, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import { ChipGroup } from "@/components/Filters";
import Kpi from "@/components/Kpi";
import { Trend } from "@/components/Charts";
import HeatTable from "@/components/Heat";
import { BoxPlot } from "@/components/Viz";
import { boxOf, type Box } from "@/lib/stats";

const PATH = "/data/quality";
const ORIGIN = { All: "All files", sample: "Sample tables", public: "Real public files" } as const;
const TAG = { sample: "Sample data", public: "Real public data" } as const;
const LEFT_OUT = [
  ["Quality score trend over the last 7 days", "A stored result from each day's run. The checks run on the files as they are now, so there is one reading, not a history."],
  ["Live monitoring and freshness in minutes", "Data arriving continuously from source systems. The project holds files, so freshness is the latest month in each file."],
  ["Sources such as ERP, CRM, dealer portal and telematics", "Connections to those systems. No Alfardan system is connected."],
  ["An \"accuracy\" dimension", "A trusted second source to compare each value against. None exists for the sample; for the public files the nearest thing is the consistency checks."],
  ["Data volume in terabytes", "The whole project is a few megabytes of files; rows are shown instead."],
  ["AI insights and recommended actions", "Not generated. Each failing rule shows an example of what failed."],
];
const n = (v: number) => v.toLocaleString("en-US");
/** A score never shows as 100% while anything fails. */
const score = (v: number) => (v >= 1 ? "100%" : `${Math.min(99.99, Math.floor(v * 10000) / 100).toFixed(2)}%`);
const rate = (c: Check) => score(1 - c.failed / c.checked);

export default function DataQuality({ searchParams }: { searchParams: Search }) {
  const q = loadQuality(), model = loadModel(), real = loadReal();
  const origin = (["sample", "public"] as const).find((k) => k === one(searchParams.source)) ?? "All";
  const dim = DIMENSIONS.find((d) => d === one(searchParams.dimension)) ?? "All";
  const link = (o: string, d: string) => href(PATH, { source: o, dimension: d });
  const tables = q.tables.filter((t) => origin === "All" || t.origin === origin);
  const inScope = q.checks.filter((c) => origin === "All" || c.origin === origin), checks = inScope.filter((c) => dim === "All" || c.dimension === dim);
  const s = scores(inScope), failing = checks.filter((c) => c.failed > 0).sort((a, b) => b.failed / b.checked - a.failed / a.checked);
  const attention = tables.filter((t) => t.checks.some((c) => c.failed > 0));
  const anomalies = origin === "public" ? [] : q.anomalies, asOf = q.asOf;
  const explain = (ym: number) => EVENTS.filter((e) => !e.band && e.scope.includes("auto") && e.from <= ym && e.to >= ym).map((e) => e.name);
  const months = [...new Set(q.monthly.flatMap((m) => m.series.map((p) => p.ym)))].sort((a, b) => a - b);
  const volume = months.map((ym) => ({ label: monthLabel(ym), ...Object.fromEntries(q.monthly.map((m) => [m.table, m.series.find((p) => p.ym === ym)?.rows]).filter(([, v]) => v !== undefined)) })) as Record<string, string | number>[];
  const colors = [BLUE, AMBER, TEAL];
  const source = (table: string) => real.sources.find((x) => `real/${x.file}` === `${table}.csv`);
  const inputs = [["dim_vehicle", "vehicle_sales"], ["fact_auto_service_visit", "service"], ["fact_auto_parts_request", "parts"]].map(([table, word]) => ({ t: q.tables.find((x) => x.table === table)!, i: model.run.inputs.find((x) => x.contract.includes(word))! }));
  // File by dimension: the share of checked values that pass, tinted red where any fail.
  const cellOf = (cs: Check[]) => { const checked = cs.reduce((a, c) => a + c.checked, 0), failed = cs.reduce((a, c) => a + c.failed, 0); return cs.length && checked ? { checked, failed, rules: cs.length, share: failed / checked } : null; };
  const grid = tables.map((t) => ({ t, cells: DIMENSIONS.map((d) => cellOf(t.checks.filter((c) => c.dimension === d))) })), worst = Math.max(0, ...grid.flatMap((g) => g.cells.map((c) => c?.share ?? 0)));
  // Month-on-month change in rows for each dated table, leaving out the last month as the search for unusual months does.
  const swings = q.monthly.map((m) => boxOf(m.label, m.series.slice(0, -1).map((p, i, s) => (i && s[i - 1].rows > 0 ? p.rows / s[i - 1].rows - 1 : null)).filter((v): v is number => v !== null))).filter((b): b is Box => b !== null);
  const count = (t: (typeof q.tables)[number], rule: string) => t.checks.filter((c) => c.rule.includes(rule)).reduce((a, c) => a + c.failed, 0);

  return (
    <>
      <ScreenHeader path={PATH} title="Data Quality & Anomaly Monitoring" sub={<>Can the numbers on the other screens be trusted? {n(q.checks.length)} checks run on the project&apos;s own {q.tables.length} data files every time the site starts. Each score is the plain share of values that passed.</>} />

      <div className="filters">
        <ChipGroup id="f-source" label="Files" items={(Object.keys(ORIGIN) as (keyof typeof ORIGIN)[]).map((k) => ({ key: k, text: ORIGIN[k], href: link(k, dim), on: k === origin }))} />
        <ChipGroup id="f-dim" label="Dimension" items={["All", ...DIMENSIONS].map((d) => ({ key: d, text: d, href: link(origin, d), on: d === dim }))} />
      </div>

      <div className="kpis">
        <Kpi label="Overall quality" value={score(s.overall)} change={`Average of ${s.byDimension.length} dimensions`} tone={s.overall >= 0.99 ? "good" : "bad"} note={`As of ${monthLong(asOf)}`} />
        <Kpi label="Files checked" value={String(tables.length)} change={`${n(tables.reduce((t, x) => t + x.rows, 0))} rows`} tone="flat" note={`${tables.filter((t) => t.origin === "sample").length} sample, ${tables.filter((t) => t.origin === "public").length} real public`} />
        <Kpi label="Rules passing" value={`${inScope.filter((c) => c.failed === 0).length} of ${inScope.length}`} change={`${inScope.filter((c) => c.failed > 0).length} failing`} tone={inScope.some((c) => c.failed > 0) ? "bad" : "good"} note={`${n(inScope.reduce((t, c) => t + c.failed, 0))} values failed of ${n(inScope.reduce((t, c) => t + c.checked, 0))}`} />
        <Kpi label="Files needing attention" value={String(attention.length)} change={attention.length ? attention.map((t) => t.label.replace(/ \(.*/, "")).join("; ") : "Every file passes every rule"} tone={attention.length ? "bad" : "good"} />
        <Kpi label="Unusual months" value={String(anomalies.length)} change={anomalies.length ? `${anomalies.filter((a) => explain(a.ym).length).length} line up with a known event` : "None found"} tone="flat" note="Sudden jumps or drops in rows per month" />
      </div>

      <div className="card">
        <p className="eyebrow"><span>In plain words</span><span className="tag">Computed on the files</span></p>
        <ul className="notes" style={{ color: "var(--ink)" }}>
          <li>The sample tables pass {q.checks.filter((c) => c.origin === "sample" && c.failed === 0).length} of {q.checks.filter((c) => c.origin === "sample").length} rules. That is expected: they were generated to be clean, so it shows the checks run, not that real Alfardan data would pass.</li>
          <li>The real public files fail {q.checks.filter((c) => c.origin === "public" && c.failed > 0).length} of {q.checks.filter((c) => c.origin === "public").length} rules. These are values in the published data itself that break a rule set here, such as {q.checks.filter((c) => c.origin === "public" && c.failed > 0 && c.dimension !== "Timeliness").sort((a, b) => b.failed - a.failed).slice(0, 2).map((c) => `${c.example} in ${c.table.replace("real/", "")} (${n(c.failed)} rows)`).join(" and ")}.</li>
          <li>A failed range rule is a question for the publisher, not proof of an error: the ranges (model years 1950 to 2027, owners born 1920 to 2000) are this project&apos;s own judgement.</li>
          {q.tables.filter((x) => x.origin === "public" && x.monthsBehind !== null && x.monthsBehind > STALE_AFTER).map((x) => <li key={x.table}>{x.label.replace(/ \(.*/, "")} ends in {x.last}, {x.monthsBehind} months before the sample data. That is why the hotel screens state their own period.</li>)}
        </ul>
      </div>

      <div className="card">
        <h2>Quality by dimension</h2>
        <p className="hint">Each dimension asks one question of the data. Its score is the share of checked values that passed.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Dimension</th><th scope="col">What it asks</th><th scope="col" className="num">Rules</th><th scope="col" className="num">Failing rules</th><th scope="col" className="num">Values checked</th><th scope="col" className="num">Values failed</th><th scope="col" className="num">Score</th></tr></thead>
          <tbody>{s.byDimension.map((d) => (
            <tr key={d.dimension}><td><a href={link(origin, d.dimension)}>{d.dimension}</a></td><td>{DIMENSION_WORDS[d.dimension as Dimension]}</td><td className="num">{d.rules}</td><td className="num">{d.failing}</td><td className="num">{n(d.checked)}</td><td className="num">{n(d.failed)}</td><td className="num"><span className={d.failing ? "tag risk" : "tag ok"}>{score(d.rate)}</span></td></tr>
          ))}</tbody>
        </table></div>
      </div>

      <div className="card">
        <h2>Failing rules{dim === "All" ? "" : `: ${dim}`}</h2>
        <p className="hint">Worst first. The example is the first value that failed, so the fault can be found in the file.</p>
        {failing.length ? <div className="table-wrap"><table>
          <thead><tr><th scope="col">File</th><th scope="col">Data</th><th scope="col">Dimension</th><th scope="col">Rule</th><th scope="col" className="num">Failed</th><th scope="col" className="num">Checked</th><th scope="col" className="num">Pass rate</th><th scope="col">Example</th></tr></thead>
          <tbody>{failing.map((c) => (
            <tr key={c.table + c.rule}><td><code>{c.table.replace("real/", "")}</code></td><td><span className="tag">{TAG[c.origin]}</span></td><td>{c.dimension}</td><td>{c.rule}</td><td className="num"><b>{n(c.failed)}</b></td><td className="num">{n(c.checked)}</td><td className="num">{rate(c)}</td><td>{c.example}</td></tr>
          ))}</tbody>
        </table></div> : <p className="hint">No rule fails for the chosen filters.</p>}
      </div>

      <div className="card">
        <h2>Quality by file</h2>
        <p className="hint">Every file the site reads. A file needs attention when any of its rules fails.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">File</th><th scope="col">Data</th><th scope="col" className="num">Rows</th><th scope="col" className="num">Columns</th><th scope="col">Covers</th><th scope="col" className="num">Rules</th><th scope="col" className="num">Failing</th><th scope="col" className="num">Score</th><th scope="col">Status</th></tr></thead>
          <tbody>{tables.map((t) => { const bad = t.checks.filter((c) => c.failed > 0).length; return (
            <tr key={t.table}><td>{t.label}<br /><code className="hint">{t.table.replace("real/", "")}.csv</code></td><td><span className="tag">{TAG[t.origin]}</span></td><td className="num">{n(t.rows)}</td><td className="num">{t.columns}</td>
              <td style={{ whiteSpace: "nowrap" }}>{t.first ? (t.first === t.last ? t.first : `${t.first} to ${t.last}`) : "Not dated"}</td><td className="num">{t.checks.length}</td><td className="num">{bad}</td><td className="num">{score(passRate(t.checks))}</td><td><span className={bad ? "tag warn" : "tag ok"}>{bad ? "Attention" : "Healthy"}</span></td></tr>
          ); })}</tbody>
        </table></div>
      </div>

      <div className="card">
        <p className="eyebrow"><span>Heat table</span><span className="tag">Computed on the files</span></p>
        <h2>Where the failures sit: file by dimension</h2>
        <p className="hint">Each cell is the share of one file&apos;s checked values that pass one kind of rule. Blue cells pass in full; red cells hold failures, darker for a larger failing share. A dot means the file has no rule of that kind.</p>
        <HeatTable corner="File" columns={DIMENSIONS} caption="Share of checked values that pass, by file and quality dimension."
          rows={grid.map(({ t, cells }) => ({ label: t.label.replace(/ \(.*/, ""), cells: cells.map((c) => c === null ? null : { text: score(1 - c.share), title: `${n(c.failed)} of ${n(c.checked)} values fail, ${c.rules} rule${c.rules === 1 ? "" : "s"}`, level: c.failed ? 0.3 + 0.7 * (c.share / worst) : 0.12, tone: c.failed ? "red" as const : "blue" as const }) }))} />
      </div>

      {origin === "public" ? null : <div className="grid2">
        <div className="card">
          <h2>Rows loaded per month</h2>
          <p className="hint">The three tables that should grow steadily. A sudden jump or drop is either a real change in the business or a loading fault. The last point is a part month for workshop visits, which end on 27 November.</p>
          <Trend data={volume} series={q.monthly.map((m, i) => ({ key: m.table, name: m.label, color: colors[i % colors.length] }))} height={280}
            summary={`Rows per month for ${q.monthly.map((m) => m.label.toLowerCase()).join(", ")}, ${monthLabel(months[0])} to ${monthLabel(months[months.length - 1])}.`} />
        </div>
        <div className="card">
          <h2>Unusual months</h2>
          <p className="hint">A month is flagged when its rows moved at least 10% on the month before and far more than the twelve changes before it. The latest month is left out because it can be part-loaded.</p>
          {anomalies.length ? <div className="table-wrap"><table>
            <thead><tr><th scope="col">Month</th><th scope="col">Table</th><th scope="col" className="num">Rows</th><th scope="col" className="num">Month before</th><th scope="col" className="num">Change</th><th scope="col">Lines up with</th></tr></thead>
            <tbody>{anomalies.map((a) => { const why = explain(a.ym); return (
              <tr key={a.table + a.ym}><td style={{ whiteSpace: "nowrap" }}>{monthLabel(a.ym)}</td><td>{a.label}</td><td className="num">{n(a.value)}</td><td className="num">{n(a.usual)}</td><td className="num"><b>{signedPct(a.change, 0)}</b></td><td>{why.length ? why.join("; ") : <span className="tag warn">No known event</span>}</td></tr>
            ); })}</tbody>
          </table></div> : <p className="hint">No month stands out.</p>}
        </div>
      </div>}

      {origin === "public" || !swings.length ? null : <div className="card">
        <p className="eyebrow"><span>Box plot</span><span className="tag">Sample data</span></p>
        <h2>How much rows normally move from month to month</h2>
        <p className="hint">Each row is one table; the values are its changes in rows on the month before. The box holds the middle half of those changes, the white line is the middle one, and the whiskers hold 9 in 10. A month well outside its table&apos;s box is what the unusual-months rule looks for.</p>
        <BoxPlot rows={swings} fmt="pct" summary={`Month-on-month change in rows: ${swings.map((b) => `${b.label} middle half ${signedPct(b.q1)} to ${signedPct(b.q3)} over ${b.n} months`).join("; ")}.`} />
      </div>}

      <div className="card">
        <h2>Freshness</h2>
        <p className="hint">The latest month in each dated file against {monthLong(asOf)}. A published monthly series more than {STALE_AFTER} months behind fails the timeliness rule.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">File</th><th scope="col">Latest</th><th scope="col" className="num">Months behind</th><th scope="col">Last changed by publisher</th></tr></thead>
          <tbody>{tables.filter((t) => t.last).map((t) => { const src = source(t.table); return (
            <tr key={t.table}><td>{t.label.replace(/ \(.*/, "")}</td><td>{t.last}</td><td className="num">{t.monthsBehind === null ? "Yearly" : t.monthsBehind === 0 ? "Up to date" : <span className={t.origin === "public" && t.monthsBehind > STALE_AFTER ? "tag warn" : "tag"}>{t.monthsBehind}</span>}</td><td>{src ? `${src.modified} (fetched ${real.fetched})` : "Sample file"}</td></tr>
          ); })}</tbody>
        </table></div>
      </div>
      <div className="card">
        <h2>Second opinion: the notebook&apos;s own checks</h2>
        <p className="hint">The forecasting notebook checks its three inputs before training. Its counts are set beside the counts from this screen; they should match.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Input</th><th scope="col" className="num">Rows here</th><th scope="col" className="num">Rows in the notebook</th><th scope="col" className="num">Bad dates</th><th scope="col" className="num">Duplicate keys</th><th scope="col">Agree?</th></tr></thead>
          <tbody>{inputs.map(({ t, i }) => { const bad = count(t, "is a real"), dup = count(t, "No two rows"), ok = t.rows === i.rows && bad === i.bad_dates && dup === i.duplicate_keys; return (
            <tr key={t.table}><td>{t.label}<br /><code className="hint">{i.contract}</code></td><td className="num">{n(t.rows)}</td><td className="num">{n(i.rows)}</td><td className="num">{bad} / {i.bad_dates}</td><td className="num">{dup} / {i.duplicate_keys}</td><td><span className={ok ? "tag ok" : "tag risk"}>{ok ? "Yes" : "No"}</span></td></tr>
          ); })}</tbody>
        </table></div>
        <p className="hint" style={{ marginTop: 10 }}>Bad dates and duplicate keys read &quot;here / notebook&quot;.</p>
      </div>

      <div className="card">
        <h2>How it works, and what it leaves out</h2>
        <ol className="notes" style={{ color: "var(--ink)" }}>
          <li>Each file has a short list of rules: which columns identify a row, which are dates, which are numbers and their sensible range, and which point to another table.</li>
          <li>Every rule counts the values it checked and the values that failed, and keeps the first failure as an example.</li>
          <li>A dimension&apos;s score is values passed divided by values checked. The overall score is the plain average of the five dimensions.</li>
          <li>Rows per month are counted for the three large tables, and months with a sudden jump or drop are flagged.</li>
        </ol>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">In the design, not on this screen</th><th scope="col">What it would need</th></tr></thead>
          <tbody>{LEFT_OUT.map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody>
        </table></div>
      </div>
    </>
  );
}
