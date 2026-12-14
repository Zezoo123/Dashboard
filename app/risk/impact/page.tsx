import Link from "next/link";
import { loadModel, ORIGIN_LABEL, totals } from "@/lib/model";
import { loadReal } from "@/lib/real";
import { impact, impactEvents, measures, measuresFor, type Impact, type Measure } from "@/lib/impact";
import { EVENTS } from "@/lib/events";
import { millions, monthLabel, monthLong, pct, signedMillions, signedPct, signedPts } from "@/lib/format";
import { href, one, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import { ChipGroup } from "@/components/Filters";
import Kpi from "@/components/Kpi";
import { PushList } from "@/components/ModelBits";
import { ImpactChart } from "@/components/SimCharts";
import { Dumbbell, type Fmt } from "@/components/Viz";

const PATH = "/risk/impact";
const SHORT: Record<string, string> = { blockade: "Gulf blockade, 2017", covid: "Covid-19, 2020 to 2021", worldcup: "World Cup, 2022", policy: "Car import rule, 2025", war: "Regional war, 2026" };
const HEADLINE = ["market_car_imports", "market_parts_imports", "hotel_occupancy", "car_units", "auto_revenue", "hotel_revpar"];

const points = (m: Measure) => m.key === "hotel_occupancy";
const show = (m: Measure, v: number) => (points(m) ? pct(v) : m.kind === "money" ? millions(v) : m.unit === "QAR" ? `QAR ${Math.round(v).toLocaleString("en-US")}` : `${Math.round(v).toLocaleString("en-US")} ${m.unit}`);
const effectText = (i: Impact) => (points(i.measure) ? signedPts(i.effect) : signedPct(i.effect));
const swingText = (i: Impact) => (i.usual === null ? "–" : points(i.measure) ? `±${(i.usual * 100).toFixed(1)} pts` : `±${pct(i.usual)}`);
const verdict = (i: Impact) => (i.usual === null ? { text: "Too little history to say", cls: "tag" } : i.clear ? { text: "Clear effect", cls: i.effect < 0 ? "tag risk" : "tag ok" } : { text: "Within the usual swing", cls: "tag" });
const back = (i: Impact) => (i.backAfter !== null ? `${i.backAfter} month${i.backAfter === 1 ? "" : "s"} after` : i.followed === 0 ? "No data yet" : `Not in ${i.followed} month${i.followed === 1 ? "" : "s"}`);

export default function EventImpact({ searchParams }: { searchParams: Search }) {
  const model = loadModel(), real = loadReal(), all = measures(model, real), events = impactEvents(model);
  const event = events.find((e) => e.key === one(searchParams.event)) ?? events[events.length - 1];
  const results = measuresFor(all, event).map((m) => impact(m, event, events)).filter((i): i is Impact => i !== null);
  const missing = measuresFor(all, event).filter((m) => !results.some((r) => r.measure.key === m.key));
  const sel = results.find((r) => r.measure.key === one(searchParams.measure)) ?? results.find((r) => r.clear) ?? results[0];
  const link = (e: string, m?: string) => href(PATH, { event: e === events[events.length - 1].key ? "" : e, measure: m ?? "" });
  const length = event.to - event.from + 1, when = length === 1 ? monthLong(event.from) : `${monthLong(event.from)} to ${monthLong(event.to)}`;
  const detail = EVENTS.find((e) => e.name === event.name);
  const clear = results.filter((r) => r.clear), headline = HEADLINE.map((k) => results.find((r) => r.measure.key === k)).filter((r): r is Impact => !!r).slice(0, 4);

  const m = sel.measure, scale = m.kind === "money" ? 1e6 : 1;
  const chart = sel.months.map((p) => ({ label: monthLabel(p.ym), actual: p.actual === null ? null : p.actual / scale, expected: p.inEvent || p.ym > event.to ? (p.expected === null ? null : p.expected / scale) : p.ym === event.from - 1 ? (p.actual === null ? null : p.actual / scale) : null }));
  const lastShown = sel.months.filter((p) => p.inEvent).pop()!.ym;

  const brands = Object.values(model.brands.car_units ?? {}).map((s) => impact({ key: s.key, label: s.label, unit: "cars", kind: "count", origin: "sample", from: s.historyFrom, values: s.history, group: "Sample dealership" }, event, events)).filter((i): i is Impact => i !== null).sort((a, b) => a.effect - b.effect);
  const across = events.map((e) => ({ e, i: measuresFor(all, e).some((x) => x.key === m.key) ? impact(m, e, events) : null }));

  // The chosen measure as a monthly average in each event, so events of different lengths sit on one scale.
  const perMonth = (i: Impact, v: number) => (m.kind === "rate" ? v : v / i.covered), fmt: Fmt = points(m) ? "pct" : m.kind === "money" ? "m" : m.unit === "QAR" ? "qar" : "int";
  const compare = across.filter((x): x is { e: typeof event; i: Impact } => x.i !== null).map(({ e, i }) => ({ label: SHORT[e.key] ?? e.name, a: perMonth(i, i.expected), b: perMonth(i, i.actual), note: `${verdict(i).text}${i.covered < i.length ? `, first ${i.covered} of ${i.length} months` : ""}` }));
  const rev = model.targets.auto_revenue, base = totals(rev).next, applied = Math.min(length, rev.forecast.length), baseApplied = rev.forecast.slice(0, applied).reduce((t, p) => t + p.value, 0);
  const evidence = ["market_car_imports", "car_units", "auto_revenue"].map((k) => results.find((r) => r.measure.key === k)).filter((r): r is Impact => !!r);

  return (
    <>
      <ScreenHeader path={PATH} sub={<>Pick a past event and see what it did. Each measure is set against a no-event estimate, the same months in the year before the event, and checked against how much that measure normally moves from one year to the next.</>} />

      <div className="filters">
        <ChipGroup id="f-event" label="Event" items={events.map((e) => ({ key: e.key, text: SHORT[e.key] ?? e.name, href: link(e.key), on: e.key === event.key }))} />
        <ChipGroup id="f-measure" label="Measure" items={results.map((r) => ({ key: r.measure.key, text: r.measure.label, href: link(event.key, r.measure.key), on: r.measure.key === m.key }))} />
      </div>

      <div className="kpis">
        <Kpi label="Event" value={SHORT[event.key] ?? event.name} change={when} tone="flat" note={`${length} month${length === 1 ? "" : "s"}, ${event.planned ? "planned" : "unplanned"}`} />
        {headline.map((r) => <Kpi key={r.measure.key} label={r.measure.label} value={effectText(r)} change={verdict(r).text} tone={!r.clear ? "flat" : r.effect < 0 ? "bad" : "good"} note={`${ORIGIN_LABEL[r.measure.origin]}${r.covered < r.length ? `, first ${r.covered} of ${r.length} months` : ""}`} />)}
      </div>

      <div className="card">
        <p className="eyebrow"><span>In plain words</span><span className="tag">{event.name}</span></p>
        <ul className="notes" style={{ color: "var(--ink)" }}>
          {detail ? <li>{detail.when}: {detail.detail}</li> : null}
          <li>{clear.length ? <>{clear.length} of {results.length} measures moved by more than twice their usual swing: {clear.map((r) => `${r.measure.label.toLowerCase()} (${effectText(r)})`).join(", ")}.</> : <>None of the {results.length} measures moved by more than twice its usual swing, so no effect can be told apart from ordinary month-to-month noise.</>}</li>
          <li>{m.label} averaged {show(m, m.kind === "rate" ? sel.actual : sel.actual / sel.covered)} a month during the event against an estimate of {show(m, m.kind === "rate" ? sel.expected : sel.expected / sel.covered)}: {effectText(sel)}{sel.gap !== null ? `, a gap of ${m.kind === "money" ? signedMillions(sel.gap) : `${sel.gap > 0 ? "+" : "−"}${Math.abs(Math.round(sel.gap)).toLocaleString("en-US")} ${m.unit}`} over ${sel.covered} month${sel.covered === 1 ? "" : "s"}` : ""}.</li>
          {missing.length ? <li>Not measurable for this event: {missing.map((x) => x.label.toLowerCase()).join(", ")}. The data does not cover those months.</li> : null}
        </ul>
      </div>

      <div className="grid2">
        <div className="card">
          <h2>{m.label}: actual against the no-event estimate</h2>
          <p className="hint">{m.kind === "money" ? "QAR million. " : ""}Six months before the event to twelve after. The dashed line is the same month in the year before the event began.</p>
          <ImpactChart data={chart} from={monthLabel(event.from)} to={monthLabel(lastShown)} percent={points(m)} unit={m.kind === "money" ? "QAR m" : m.unit}
            summary={`${m.label} during ${event.name}: ${effectText(sel)} against the no-event estimate.`} />
        </div>
        <div className="card">
          <h2>The reading</h2>
          <p className="hint"><span className="tag">{ORIGIN_LABEL[m.origin]}</span> {m.group}</p>
          <div className="table-wrap"><table>
            <tbody>
              <tr><td>No-event estimate{m.kind === "rate" ? ", monthly average" : `, ${sel.covered} month${sel.covered === 1 ? "" : "s"}`}</td><td className="num">{show(m, sel.expected)}</td></tr>
              <tr><td>Actual</td><td className="num">{show(m, sel.actual)}</td></tr>
              <tr><td>Difference</td><td className="num"><b>{effectText(sel)}</b></td></tr>
              <tr><td>Usual swing for {sel.covered} month{sel.covered === 1 ? "" : "s"} with no event</td><td className="num">{swingText(sel)}</td></tr>
              <tr><td>Verdict</td><td className="num"><span className={verdict(sel).cls}>{verdict(sel).text}</span></td></tr>
              <tr><td>The year before the event, against the year before that</td><td className="num">{sel.yearBefore === null ? "No history" : points(m) ? signedPts(sel.yearBefore) : signedPct(sel.yearBefore)}</td></tr>
              <tr><td>Months of the event covered by the data</td><td className="num">{sel.covered} of {sel.length}</td></tr>
              <tr><td>Back at the estimate</td><td className="num">{back(sel)}</td></tr>
            </tbody>
          </table></div>
          <p className="hint" style={{ marginTop: 10 }}>A verdict of clear means the difference is more than twice the usual swing. If the year before was already rising or falling sharply, part of the difference is that trend and not the event.</p>
        </div>
      </div>

      <div className="card">
        <h2>Effect by measure</h2>
        <p className="hint">Every measure the data covers for this event. Pick one to see its chart. Months is how much of the event the data covers; Recovered is how long after the event the measure was back at its estimate.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Measure</th><th scope="col">Data</th><th scope="col" className="num">Estimate</th><th scope="col" className="num">Actual</th><th scope="col" className="num">Difference</th><th scope="col" className="num">Usual swing</th><th scope="col">Verdict</th><th scope="col" className="num">Months</th><th scope="col">Recovered</th></tr></thead>
          <tbody>{results.map((r) => (
            <tr key={r.measure.key}><td><Link href={link(event.key, r.measure.key)} scroll={false}>{r.measure.label}</Link></td><td><span className="tag">{ORIGIN_LABEL[r.measure.origin]}</span></td>
              <td className="num" style={{ whiteSpace: "nowrap" }}>{show(r.measure, r.expected)}</td><td className="num" style={{ whiteSpace: "nowrap" }}>{show(r.measure, r.actual)}</td><td className="num"><b>{effectText(r)}</b></td><td className="num">{swingText(r)}</td>
              <td><span className={verdict(r).cls}>{verdict(r).text}</span></td><td className="num" style={{ whiteSpace: "nowrap" }}>{r.covered} of {r.length}</td><td style={{ whiteSpace: "nowrap" }}>{back(r)}</td></tr>
          ))}</tbody>
        </table></div>
      </div>

      {compare.length > 1 ? (
        <div className="card">
          <p className="eyebrow"><span>Dumbbell chart</span><span className="tag">{ORIGIN_LABEL[m.origin]}</span></p>
          <h2>{m.label} in each event: estimate and actual</h2>
          <p className="hint">Average per month of each event, so short and long events can be compared. The grey dot is the no-event estimate and the blue dot is what happened; the line between them is the event&apos;s effect. Hover for the verdict.</p>
          <Dumbbell rows={compare} aName="No-event estimate" bName="Actual" fmt={fmt}
            summary={`${m.label} per month in each event, estimate to actual: ${compare.map((r) => `${r.label} ${show(m, r.a)} to ${show(m, r.b)}`).join("; ")}.`} />
        </div>
      ) : null}

      <div className="grid2">
        <div className="card">
          <h2>{m.label} across every event</h2>
          <p className="hint">The same measure under each event, so the events can be compared with each other.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Event</th><th scope="col" className="num">Months</th><th scope="col" className="num">Difference</th><th scope="col">Verdict</th><th scope="col">Recovered</th></tr></thead>
            <tbody>{across.map(({ e, i }) => (
              <tr key={e.key}><td style={{ whiteSpace: "nowrap" }}><Link href={link(e.key, m.key)} scroll={false}>{SHORT[e.key] ?? e.name}</Link>{e.key === event.key ? " (shown)" : ""}</td><td className="num">{e.to - e.from + 1}</td>
                {i ? <><td className="num"><b>{effectText(i)}</b></td><td><span className={verdict(i).cls}>{verdict(i).text}</span></td><td style={{ whiteSpace: "nowrap" }}>{back(i)}</td></> : <td colSpan={3}>Not covered by the data</td>}</tr>
            ))}</tbody>
          </table></div>
        </div>
        <div className="card">
          <h2>Cars sold by brand</h2>
          {brands.length ? <>
            <p className="hint"><span className="tag">Sample data</span> Each brand during the event against the same months the year before.</p>
            <PushList rows={brands.map((b) => ({ label: b.measure.label, value: b.effect, note: `${Math.round(b.actual).toLocaleString("en-US")} against ${Math.round(b.expected).toLocaleString("en-US")} cars` }))} up="Above the year before" down="Below the year before"
              caption={`Cars sold by brand during ${event.name}: from ${brands[0].measure.label} ${signedPct(brands[0].effect)} to ${brands[brands.length - 1].measure.label} ${signedPct(brands[brands.length - 1].effect)}.`} />
          </> : <p className="hint">The sample dealership data starts in December 2020, so it has no year before this event to compare with.</p>}
        </div>
      </div>

      <div className="card">
        <h2>If an event of this size hit the next six months</h2>
        <p className="hint">A what-if, not a forecast: a clear measured difference is applied to the model&apos;s automotive revenue forecast for as many months as the event lasted (up to six; here {millions(baseApplied)} of forecast). The base for {monthLabel(rev.forecast[0].ym)} to {monthLabel(rev.forecast[rev.forecast.length - 1].ym)} is {millions(base)}.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Change taken from</th><th scope="col">Data</th><th scope="col" className="num">Measured</th><th scope="col">Verdict</th><th scope="col" className="num">Months applied</th><th scope="col" className="num">Effect on revenue</th><th scope="col" className="num">Six-month total</th></tr></thead>
          <tbody>{evidence.map((r) => { const use = r.clear && r.covered === r.length; return (
            <tr key={r.measure.key}><td>{r.measure.label}</td><td><span className="tag">{ORIGIN_LABEL[r.measure.origin]}</span></td><td className="num">{signedPct(r.effect)}</td><td><span className={verdict(r).cls}>{verdict(r).text}</span></td>
              {use ? <><td className="num">{applied}</td><td className="num" style={{ whiteSpace: "nowrap" }}><b>{signedMillions(baseApplied * r.effect)}</b></td><td className="num" style={{ whiteSpace: "nowrap" }}>{millions(base + baseApplied * r.effect)}</td></>
                : <td colSpan={3}>Not applied: {r.covered < r.length ? "the data covers only part of the event" : "the change cannot be told apart from the usual swing"}</td>}</tr>
          ); })}</tbody>
        </table></div>
        <p className="hint" style={{ marginTop: 10 }}>For the odds around a total see <Link href="/risk/scenarios">the simulation (S21)</Link>; for which assumption matters most see <Link href="/risk/sensitivity">sensitivity (S22)</Link>.</p>
      </div>

      <div className="card">
        <h2>How it works, and what it leaves out</h2>
        <ol className="notes" style={{ color: "var(--ink)" }}>
          <li>Take the months of the event from the list the forecasting model uses.</li>
          <li>For each of those months, the no-event estimate is the same calendar month in the year before the event began.</li>
          <li>Add up actual and estimate over the event and take the difference. Occupancy is compared in points.</li>
          <li>Repeat the same comparison on every stretch of the same length with no event in it. The middle result is the usual swing.</li>
        </ol>
        <ul className="notes">
          <li>The estimate carries no trend forward. A trend taken from one year swung too widely on these series to be trusted, so the year before is shown beside each result instead.</li>
          <li>Monthly import figures are lumpy, which is why many differences stay inside the usual swing.</li>
          <li>The car-market and hotel figures are real published data for all of Qatar. The dealership figures are sample data, so effects on them show how the screen works, not what happened to Alfardan.</li>
          <li>Hotel data ends in March 2025 and import data in February 2026, so the 2026 war cannot yet be measured on them.</li>
          <li>The design shows one assumed 2% loss applied to automotive and hospitality revenue. Here the loss is measured from a past event. Hospitality revenue is left out because the project has no Alfardan hotel revenue; the report button is not built.</li>
        </ul>
      </div>
    </>
  );
}
