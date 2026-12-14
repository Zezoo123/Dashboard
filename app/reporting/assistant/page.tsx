import Link from "next/link";
import { loadDb } from "@/lib/data";
import { EXAMPLES, followUps, keyPoints, say, understand } from "@/lib/assistant";
import { chartOf, FIELD_LABEL, measureOf, multiplesOf, run, specParams, title } from "@/lib/report";
import { GREY, PALETTE } from "@/lib/colors";
import { monthLong, qar } from "@/lib/format";
import { href, one, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import Kpi from "@/components/Kpi";
import { Bars, StackedBars, Trend } from "@/components/Charts";
import { SmallMultiples } from "@/components/Viz";

const PATH = "/reporting/assistant";
const ask = (q: string) => `${PATH}?q=${encodeURIComponent(q)}`;
const LEFT_OUT = [
  ["An AI model that understands any wording", "A language model connected to the platform, with the data described to it and its answers checked. Here a fixed list of words is matched, so unusual phrasing is missed."],
  ["A running conversation that remembers the last question", "Stored conversations. Each question here stands alone; the follow-up buttons carry the whole question forward instead."],
  ["Voice input and file attachments", "A speech service and a document reader."],
  ["Hospitality alongside automotive in one answer", "Hotel figures as rows that can be grouped. The project holds them only as public national totals."],
  ["Forecast beside the actual figures", "The forecast covers sales only and is on Vehicle Sales Forecasting (S05)."],
  ["Recommended actions", "Judgement about what to do. The key points here state what the figures show and stop there."],
  ["PDF and Excel downloads, and a history of past questions", "A document service, and a store of questions per user."],
];

export default function Assistant({ searchParams }: { searchParams: Search }) {
  const db = loadDb(), q = (one(searchParams.q) ?? "").trim(), a = q ? understand(db, q) : null, spec = a?.spec ?? null;
  const r = spec ? run(db, spec) : null, before = spec && spec.months ? run(db, spec, 12) : null;
  const c = spec && r ? chartOf(spec, r, PALETTE, GREY) : null, m = spec ? measureOf(spec) : null;
  const points = spec && r ? keyPoints(spec, r, before) : [], more = spec ? followUps(db, spec) : [];
  const name = spec ? title(spec).charAt(0).toUpperCase() + title(spec).slice(1) : "";
  const summary = spec && r ? `${name}. ${r.rows.length} groups; total ${say(spec, r.total)}.` : "";

  return (
    <>
      <ScreenHeader path={PATH} sub={<>Ask for a report in plain words and get the figures, a chart and the main points. It works by matching known words to the Report Builder&apos;s choices and always shows how it read your question. It is not connected to an AI model.</>} />

      <div className="card ask" style={{ maxWidth: "none" }}>
        <label htmlFor="q" className="eyebrow" style={{ display: "block" }}>Your question</label>
        <form method="get" action={PATH} role="search">
          <input id="q" name="q" type="search" autoComplete="off" enterKeyHint="search" maxLength={200} defaultValue={q} placeholder="For example: cars sold by model for BMW, last 6 months" />
          <button type="submit">Ask</button>
        </form>
        <p className="hint" style={{ margin: "12px 0 6px" }}>Try one of these</p>
        <div className="chips">{EXAMPLES.map((e) => <Link key={e} className="chip" href={ask(e)}>{e}</Link>)}</div>
      </div>

      {a && !spec ? (
        <div className="card" role="status">
          <p className="eyebrow"><span>Assistant</span></p>
          <h2>I could not turn that into a report</h2>
          {a.cannot.length ? <ul className="notes" style={{ color: "var(--ink)" }}>{a.cannot.map((x) => <li key={x.topic}><strong>{x.topic}.</strong> {x.text} {x.href ? <Link href={x.href} style={{ textDecoration: "underline" }}>Open that screen</Link> : null}</li>)}</ul>
            : <p className="hint">I did not find a measure, a grouping, a brand or a location in &ldquo;{a.question}&rdquo;.</p>}
          <p className="hint" style={{ marginTop: 10 }}>I can report on car sales (revenue, cars sold, average price), workshop visits (revenue, visits, average bill, share under warranty, repeat repairs) and parts requests (requested, supplied, fill rate), grouped by month, brand, model, segment, location or part category.</p>
        </div>
      ) : null}

      {a && spec && r && c && m ? <>
        <div className="grid2">
          <div className="card" role="status">
            <p className="eyebrow"><span>How I read your question</span><span className="tag">Sample data</span></p>
            <h2>{name}</h2>
            <div className="table-wrap"><table>
              <thead><tr><th scope="col">Part</th><th scope="col">Read as</th><th scope="col">From your words</th></tr></thead>
              <tbody>{a.parts.map((p) => <tr key={p.label}><td>{p.label}</td><td>{p.value}</td><td>{p.from ? <>&ldquo;{p.from}&rdquo;</> : <span className="tag">Assumed, not said</span>}</td></tr>)}</tbody>
            </table></div>
            {a.notes.length || a.cannot.length ? <ul className="notes" style={{ marginTop: 10 }}>
              {a.notes.map((n) => <li key={n}><span className="tag warn">Changed</span> {n}</li>)}
              {a.cannot.map((x) => <li key={x.topic}><span className="tag warn">Not included</span> <strong>{x.topic}.</strong> {x.text} {x.href ? <Link href={x.href} style={{ textDecoration: "underline" }}>Open that screen</Link> : null}</li>)}
            </ul> : null}
            <p className="hint" style={{ marginTop: 10 }}>If this is not what you meant, reword the question or <Link href={href("/reporting/builder", specParams(spec))} style={{ textDecoration: "underline" }}>adjust it in the Report Builder</Link>.</p>
          </div>
          <div className="card">
            <p className="eyebrow"><span>Key points</span></p>
            <ul className="notes" style={{ color: "var(--ink)", fontSize: 15 }}>{points.map((p) => <li key={p}>{p}</li>)}</ul>
            <p className="hint" style={{ marginTop: 10 }}>Each point is worked out from the figures below. They say what the figures show, not what to do about it.</p>
          </div>
        </div>

        <div className="kpis four">
          <Kpi label={m.den ? `${m.label}, overall` : `${m.label}, total`} value={say(spec, r.total)} change={before && before.total !== null ? `A year earlier: ${say(spec, before.total)}` : spec.months ? "No figures a year earlier" : "Whole history"} tone="flat" />
          <Kpi label={`${FIELD_LABEL[spec.by]}s in the report`} value={String(r.rows.length)} change={spec.split ? `Split into ${r.series.length} series` : spec.by === "month" ? "One line per month" : `Highest: ${r.rows[0] ?? "–"}`} tone="flat" />
          <Kpi label="Rows read" value={qar(r.read)} change={m.meaning} tone="flat" />
          <Kpi label="Period covered" value={r.from === null ? "–" : `${(r.to as number) - r.from + 1} months`} change={r.from === null ? "No rows match" : `${monthLong(r.from)} to ${monthLong(r.to as number)}`} tone="flat" />
        </div>

        {r.read === 0 ? <div className="card"><h2>No rows match</h2><p className="hint">Try a longer period, or leave out the brand or location.</p></div> : <>
          {spec.view === "chart" ? <div className="card">
            <h2>{name}</h2>
            <p className="hint">Unit: {c.unit}.{c.kind === "stacked" ? ` Each bar is stacked by ${FIELD_LABEL[spec.split as keyof typeof FIELD_LABEL].toLowerCase()}; its full height is the total.` : ""}{!c.overTime ? " Sorted from highest to lowest." : ""}</p>
            {c.kind === "line" ? <Trend data={c.data} series={c.series} percent={m.unit === "percent"} decimals={m.unit === "percent" ? undefined : c.scale === 1 ? 0 : 1} summary={summary} height={c.height} />
              : c.kind === "stacked" ? <StackedBars data={c.data} series={c.series} summary={summary} height={c.overTime ? 300 : 320} />
              : <Bars data={c.data} valueKey="s0" name={m.label} percent={m.unit === "percent"} horizontal={!c.overTime} summary={summary} height={c.height} />}
          </div> : null}

          {(() => { const mu = spec.view === "chart" ? multiplesOf(spec, r) : null, by = spec.split ? FIELD_LABEL[spec.split].toLowerCase() : ""; return mu ? (
            <div className="card">
              <p className="eyebrow"><span>Small multiples</span><span className="tag">Sample data</span></p>
              <h2>Each {by} on its own</h2>
              <p className="hint">The same answer as one small chart per {by}, all on one scale. The figure beside each name is its {mu.ratio ? "overall value" : "total"} for the period.</p>
              <SmallMultiples panels={mu.panels} labels={mu.labels} fmt={mu.fmt} columns={3} summary={`${name}, one small chart per series: ${mu.panels.map((p) => `${p.title} ${p.text}`).join("; ")}.`} />
            </div>
          ) : null; })()}

          <div className="card">
            <h2>The figures</h2>
            <p className="hint">Exact values{m.unit === "money" ? " in QAR" : ""}.</p>
            <div className="table-wrap"><table>
              <thead><tr><th scope="col">{FIELD_LABEL[spec.by]}</th>{c.multi ? r.series.map((s) => <th key={s} scope="col" className="num">{s}</th>) : null}<th scope="col" className="num">{c.multi ? (m.den ? "Overall" : "Total") : m.label}</th></tr></thead>
              <tbody>
                {r.rows.map((row, i) => <tr key={row}><td>{row}</td>{c.multi ? r.cells[i].map((v, j) => <td key={j} className="num">{v === null ? "–" : m.unit === "percent" ? `${(v * 100).toFixed(1)}%` : qar(v)}</td>) : null}<td className="num">{r.rowTotals[i] === null ? "–" : m.unit === "percent" ? `${((r.rowTotals[i] as number) * 100).toFixed(1)}%` : qar(r.rowTotals[i] as number)}</td></tr>)}
                <tr><td><strong>{m.den ? "Overall" : "Total"}</strong></td>{c.multi ? r.seriesTotals.map((v, j) => <td key={j} className="num"><strong>{v === null ? "–" : m.unit === "percent" ? `${(v * 100).toFixed(1)}%` : qar(v)}</strong></td>) : null}<td className="num"><strong>{r.total === null ? "–" : m.unit === "percent" ? `${(r.total * 100).toFixed(1)}%` : qar(r.total)}</strong></td></tr>
              </tbody>
            </table></div>
          </div>
        </>}

        <div className="grid2">
          <div className="card">
            <h2>Ask next</h2>
            <p className="hint">Each button changes one thing about this report.</p>
            <div className="chips">{more.map((x) => <Link key={x.text} className="chip" href={ask(x.text)}>{x.text}</Link>)}</div>
          </div>
          <div className="card">
            <h2>Keep this report</h2>
            <form className="inline-form" method="post" action="/reporting/repository/save">
              {Object.entries(specParams(spec)).map(([k, v]) => <input key={k} type="hidden" name={k} value={String(v)} />)}
              <input type="text" name="name" defaultValue={name} maxLength={80} aria-label="Name for this report" />
              <button type="submit">Save to the repository</button>
            </form>
            <div className="chips" style={{ marginTop: 10 }}>
              <a className="chip" href={href("/reporting/builder/export", specParams(spec))} download>Download as CSV</a>
              <Link className="chip" href={href("/reporting/builder", specParams(spec))}>Refine in the Report Builder</Link>
            </div>
          </div>
        </div>
      </> : null}

      <div className="grid2">
        <div className="card">
          <h2>How it works</h2>
          <ul className="notes" style={{ color: "var(--ink)" }}>
            <li>Your question is searched for known words: a measure (&ldquo;revenue&rdquo;, &ldquo;cars sold&rdquo;, &ldquo;fill rate&rdquo;), a grouping (&ldquo;by brand&rdquo;, &ldquo;each month&rdquo;), a period (&ldquo;last 6 months&rdquo;, &ldquo;two years&rdquo;), a brand and a location.</li>
            <li>Those become the same choices the Report Builder (S42) offers, and the same code adds up the figures. The assistant cannot produce a number the builder could not.</li>
            <li>Anything you did not say is filled with a default and marked &ldquo;Assumed, not said&rdquo;. Anything it had to change is marked &ldquo;Changed&rdquo;.</li>
            <li>The key points are sentences built from the totals, the highest and lowest groups and the change on a year earlier.</li>
          </ul>
        </div>
        <div className="card">
          <h2>What it leaves out</h2>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">In the design, not here</th><th scope="col">What it would need</th></tr></thead>
            <tbody>{LEFT_OUT.map(([x, y]) => <tr key={x}><td>{x}</td><td>{y}</td></tr>)}</tbody>
          </table></div>
        </div>
      </div>
    </>
  );
}
