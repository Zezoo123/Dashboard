import Link from "next/link";
import { KINDS, type Kind } from "@/lib/events";
import { loadModel } from "@/lib/model";
import { loadReal } from "@/lib/real";
import { byKind, byYear, register, type Row } from "@/lib/monitor";
import { AMBER, BLUE, GREY, PINK, PURPLE, TEAL } from "@/lib/colors";
import { monthLabel, monthLong, pct, signedPct, signedPts } from "@/lib/format";
import { href, one, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import { ChipGroup } from "@/components/Filters";
import Kpi from "@/components/Kpi";
import { StackedBars } from "@/components/Charts";
import { ShareList } from "@/components/ModelBits";
import { Sankey } from "@/components/Viz";

const PATH = "/risk/events";
const COLOR: Record<Kind, string> = { "Conflict and security": AMBER, Health: PURPLE, "Sport and exhibitions": TEAL, "Rules and policy": BLUE, "Market reports": PINK, Calendar: GREY };
const TOUCH = { All: "All", auto: "Automotive", hotel: "Hospitality" } as const;
const LEFT_OUT = [
  ["Live event feed and counts for the last 48 hours", "A news or alert source read every day. The register is kept by hand: an event is added with a date and a source."],
  ["World risk map and countries affected", "Events with a place attached, across many countries. Every event on record is in Qatar or the Gulf, so a map would show one dot."],
  ["Risk index out of 100 and its forecast", "An agreed way to score events. No scoring has been defined, so severity is shown as what the event measurably did."],
  ["Estimated business impact in QAR for each event", "Alfardan revenue by month. The measured effects are on the Qatar market and the sample dealership."],
  ["Supply-chain disruption levels and recovery days", "Supplier lead-time and shipment records."],
  ["AI insights and recommended actions", "Not generated. The screen links each event to its measured effect instead."],
];
const effect = (r: Row["clear"][number]) => `${r.measure.label} ${r.measure.key === "hotel_occupancy" ? signedPts(r.effect) : signedPct(r.effect)}`;
const span = (a: number, b: number) => (a === b ? monthLabel(a) : `${monthLabel(a)} to ${monthLabel(b)}`);

export default function EventMonitoring({ searchParams }: { searchParams: Search }) {
  const model = loadModel(), now = model.targets.car_units.trainedTo + 1, horizonEnd = now + model.run.horizon - 1;
  const all = register(model, loadReal(), now);
  const touch = (["auto", "hotel"] as const).find((k) => k === one(searchParams.touches)) ?? "All";
  const kind = KINDS.find((k) => k === one(searchParams.kind)) ?? "All";
  const link = (t: string, k: string) => href(PATH, { touches: t, kind: k });
  const rows = all.filter((r) => (touch === "All" || r.scope.includes(touch)) && (kind === "All" || r.kind === kind));

  const active = rows.filter((r) => r.status === "Active now"), coming = rows.filter((r) => r.status === "Coming");
  const inWindow = rows.filter((r) => r.to >= now && r.from <= horizonEnd), lastYear = rows.filter((r) => r.from >= now - 12 && r.from < now);
  const tested = rows.filter((r) => r.tested.length), withClear = tested.filter((r) => r.clear.length), sourced = rows.filter((r) => r.source);
  const years = byYear(rows), kinds = byKind(rows);
  // Flow of the events shown: kind, then the division touched, then what the forecast does with it. Kinds are ordered so the bands keep the timeline's colours.
  const touchOf = (r: Row) => (r.scope.length > 1 ? "Both divisions" : r.scope[0] === "auto" ? "Automotive only" : "Hospitality only"), useOf = (r: Row) => r.use.text.replace("Shock months set aside", "Shock, set aside");
  const count = (n: number) => `${n} event${n === 1 ? "" : "s"}`;
  const flowKinds = (["Rules and policy", "Conflict and security", "Sport and exhibitions", "Health", "Market reports", "Calendar"] as Kind[]).filter((k) => rows.some((r) => r.kind === k));
  const flowTouch = ["Both divisions", "Automotive only", "Hospitality only"].filter((t) => rows.some((r) => touchOf(r) === t));
  const flowUse = ["Shock, set aside", "Planned-event input", "Ramadan input", "Listed, not an input", "Chart marker only"].filter((u) => rows.some((r) => useOf(r) === u));
  const flows = [
    ...flowKinds.flatMap((k) => flowTouch.map((t) => ({ from: k as string, to: t, value: rows.filter((r) => r.kind === k && touchOf(r) === t).length }))),
    ...flowTouch.flatMap((t) => flowUse.map((u) => ({ from: t, to: u, value: rows.filter((r) => touchOf(r) === t && useOf(r) === u).length }))),
  ].filter((l) => l.value > 0).map((l) => ({ ...l, text: count(l.value) }));
  const first = Math.min(...all.map((r) => r.from)), last = Math.max(horizonEnd, ...all.map((r) => r.to)), width = last - first + 1;
  const at = (ym: number) => `${((ym - first) / width) * 100}%`;
  const tickYears = Array.from({ length: Math.floor(last / 12) - Math.ceil(first / 12) + 1 }, (_, i) => Math.ceil(first / 12) + i);

  return (
    <>
      <ScreenHeader path={PATH} sub={<>Every dated event the site knows about: what happened, when, which division it touches, whether it is over, what the forecasting model does with it, and what it measurably did. The register is kept by hand from public sources; it is not a live feed.</>} />

      <div className="filters">
        <ChipGroup id="f-touch" label="Touches" items={(Object.keys(TOUCH) as (keyof typeof TOUCH)[]).map((k) => ({ key: k, text: TOUCH[k], href: link(k, kind), on: k === touch }))} />
        <ChipGroup id="f-kind" label="Kind" items={["All", ...KINDS].map((k) => ({ key: k, text: k, href: link(touch, k), on: k === kind }))} />
      </div>

      <div className="kpis">
        <Kpi label="Events on record" value={String(rows.length)} change={`${monthLabel(Math.min(...rows.map((r) => r.from)))} to ${monthLabel(Math.max(...rows.map((r) => r.to)))}`} tone="flat" note={`${sourced.length} with a linked source`} />
        <Kpi label="Active now" value={String(active.length)} change={active.length ? active.map((r) => r.name).join("; ") : `Nothing under way in ${monthLong(now)}`} tone="flat" note={`As of ${monthLong(now)}`} />
        <Kpi label="In the forecast window" value={String(inWindow.length)} change={inWindow.length ? inWindow.map((r) => r.name).join("; ") : "No dated event ahead"} tone="flat" note={span(now, horizonEnd)} />
        <Kpi label="Began in the last 12 months" value={String(lastYear.length)} change={`${lastYear.filter((r) => r.kind === "Conflict and security").length} conflict and security`} tone="flat" note={span(now - 12, now - 1)} />
        <Kpi label="With a clear measured effect" value={`${withClear.length} of ${tested.length}`} change="Events old enough to test" tone="flat" note="Measured on Event Impact (S18)" />
      </div>

      <div className="card">
        <h2>Timeline</h2>
        <p className="hint">One lane per kind of event, {monthLabel(first)} to {monthLabel(last)}. A bar&apos;s length is how long the event lasted. The dashed line is {monthLong(now)}, where the forecast starts; outlined bars are under way.</p>
        <div className="tl" role="img" aria-label={`Timeline of ${rows.length} events from ${monthLabel(first)} to ${monthLabel(last)}. ${active.length} under way and ${coming.length} still to come.`}>
          {KINDS.filter((k) => rows.some((r) => r.kind === k)).map((k) => (
            <div className="tl-row" key={k}>
              <span className="tl-name"><i style={{ background: COLOR[k] }} />{k}</span>
              <span className="tl-lane">
                {rows.filter((r) => r.kind === k).map((r) => <span key={r.id} className={r.status === "Active now" ? "tl-bar now" : "tl-bar"} title={`${r.name}, ${r.when}`} style={{ left: at(r.from), width: `${((r.to - r.from + 1) / width) * 100}%`, background: COLOR[k], opacity: r.status === "Coming" ? 0.55 : 1 }} />)}
                <span className="tl-mark" style={{ left: at(now) }} />
              </span>
            </div>
          ))}
          <div className="tl-row" aria-hidden="true"><span /><span className="tl-axis">{tickYears.map((y) => <span key={y} style={{ left: at(y * 12) }}>{y}</span>)}</span></div>
        </div>
      </div>

      {rows.length ? (
        <div className="card">
          <p className="eyebrow"><span>Flow chart</span><span className="tag">Public record, kept by hand</span></p>
          <h2>From kind of event to what the forecast does with it</h2>
          <p className="hint">Read left to right: the {rows.length} events shown, by kind, then by the division they touch, then by how the forecasting model treats them. A thicker band is more events. Hover a band for the count.</p>
          <Sankey columns={[flowKinds, flowTouch, flowUse]} links={flows} height={340}
            summary={`Of ${rows.length} events: ${flowTouch.map((t) => `${count(rows.filter((r) => touchOf(r) === t).length)} touch ${t.toLowerCase()}`).join(", ")}. In the forecast: ${flowUse.map((u) => `${u.toLowerCase()} ${rows.filter((r) => useOf(r) === u).length}`).join(", ")}.`} />
        </div>
      ) : null}

      <div className="grid2">
        <div className="card">
          <h2>Now and next</h2>
          <p className="hint">Events under way in {monthLong(now)} or falling inside the forecast window ({span(now, horizonEnd)}), and how the forecast deals with each.</p>
          {inWindow.length ? <div className="table-wrap"><table>
            <thead><tr><th scope="col">Event</th><th scope="col">When</th><th scope="col">Status</th><th scope="col">In the forecast</th></tr></thead>
            <tbody>{inWindow.map((r) => <tr key={r.id}><td><b>{r.name}</b><br /><span className="hint">{r.detail}</span></td><td>{r.when}</td><td><span className={r.status === "Active now" ? "tag warn" : "tag"}>{r.status}</span></td><td>{r.use.text}<br /><span className="hint">{r.use.detail}</span></td></tr>)}</tbody>
          </table></div> : <p className="hint">No event on record falls in this window for the chosen filters.</p>}
        </div>
        <div className="card">
          <h2>Events by kind</h2>
          <p className="hint">Share of the {rows.length} events shown.</p>
          <ShareList rows={kinds.map((k) => ({ label: k.kind, value: k.count / rows.length, note: `${k.count} event${k.count === 1 ? "" : "s"}` }))} caption={`Events by kind: ${kinds.map((k) => `${k.kind} ${k.count}`).join(", ")}.`} />
        </div>
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Events per year</h2>
          <p className="hint">Counted in the year each began. Earlier years look quiet partly because fewer events were recorded for them.</p>
          <StackedBars data={years.map((y) => ({ label: String(y.year), ...Object.fromEntries(KINDS.map((k) => [k, y[k]])) }))} series={KINDS.filter((k) => kinds.some((x) => x.kind === k)).map((k) => ({ key: k, name: k, color: COLOR[k] }))}
            summary={`Events per year: ${years.map((y) => `${y.year} ${y.total}`).join(", ")}.`} height={260} />
        </div>
        <div className="card">
          <h2>Severity, measured afterwards</h2>
          <p className="hint">Only events with enough data before and after can be tested. A clear effect is a change more than twice the measure&apos;s usual year-to-year swing.</p>
          {tested.length ? <div className="table-wrap"><table>
            <thead><tr><th scope="col">Event</th><th scope="col" className="num">Clear effects</th><th scope="col">Largest</th></tr></thead>
            <tbody>{[...tested].sort((a, b) => b.clear.length / b.tested.length - a.clear.length / a.tested.length).map((r) => (
              <tr key={r.id}><td><Link href={href("/risk/impact", { event: r.modelKey ?? "" })}>{r.name}</Link></td><td className="num" style={{ whiteSpace: "nowrap" }}>{r.clear.length} of {r.tested.length}</td><td>{r.clear.length ? effect(r.clear[0]) : "Nothing beyond the usual swing"}</td></tr>
            ))}</tbody>
          </table></div> : <p className="hint">None of the events shown is on the model&apos;s tested list.</p>}
        </div>
      </div>

      <div className="card">
        <h2>Event register</h2>
        <p className="hint">Newest first. &quot;Model months&quot; are the months the forecasting model treats as the event, which can run longer than the dated event itself.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">When</th><th scope="col">Event</th><th scope="col">Kind</th><th scope="col">Touches</th><th scope="col">Status</th><th scope="col">In the forecast</th><th scope="col">Measured effect</th><th scope="col">Source</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}><td style={{ whiteSpace: "nowrap" }}>{r.when}</td><td><b>{r.name}</b><br /><span className="hint">{r.detail}</span></td>
              <td><span className="tl-name"><i style={{ background: COLOR[r.kind] }} />{r.kind}</span></td><td>{r.scope.map((x) => TOUCH[x]).join(", ")}</td>
              <td><span className={r.status === "Active now" ? "tag warn" : "tag"}>{r.status}</span></td>
              <td>{r.use.text}{r.modelFrom !== null && r.modelTo !== null ? <><br /><span className="hint">Model months: {span(r.modelFrom, r.modelTo)}</span></> : null}</td>
              <td>{r.tested.length ? <Link href={href("/risk/impact", { event: r.modelKey ?? "" })}>{r.clear.length ? `${r.clear.length} clear of ${r.tested.length}` : `None clear of ${r.tested.length}`}</Link> : "Not tested"}</td>
              <td>{r.source ? <a href={r.source} target="_blank" rel="noreferrer">Source</a> : "Public record"}</td></tr>
          ))}</tbody>
        </table></div>
      </div>

      <div className="card">
        <h2>How it works, and what it leaves out</h2>
        <ul className="notes" style={{ color: "var(--ink)" }}>
          <li>The register is one list in the project (<code>lib/events.ts</code>). An event is added only with a date and, for recent ones, a link to where it was reported.</li>
          <li>The same list draws the numbered markers on every forecast and trend chart, so this screen and the charts cannot disagree.</li>
          <li>Each event is sorted by hand into one of {KINDS.length} kinds and marked with the divisions it touches.</li>
          <li>Status compares the event&apos;s dates with {monthLong(now)}, the first month the forecast covers.</li>
          <li>{pct(sourced.length / rows.length, 0)} of the events shown carry a source link. The rest are well-known public dates.</li>
        </ul>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">In the design, not on this screen</th><th scope="col">What it would need</th></tr></thead>
          <tbody>{LEFT_OUT.map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody>
        </table></div>
      </div>
    </>
  );
}
