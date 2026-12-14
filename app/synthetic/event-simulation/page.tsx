import Link from "next/link";
import { impactEvents, measures } from "@/lib/impact";
import { loadModel } from "@/lib/model";
import { loadReal } from "@/lib/real";
import { catchRate, MIN_TRIALS, monthsToCatch, placements, SHAPES, smallestCaught, trial, usualSwing, type Shape } from "@/lib/simulation";
import { AMBER, BLUE, GREY } from "@/lib/colors";
import { monthLabel, monthLong, pct, signedPct } from "@/lib/format";
import { href, one, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import { ChipGroup } from "@/components/Filters";
import Kpi from "@/components/Kpi";
import { Trend } from "@/components/Charts";
import { BoxPlot } from "@/components/Viz";
import { boxOf, type Box } from "@/lib/stats";

const PATH = "/synthetic/event-simulation";
const SIZES = [-0.05, -0.1, -0.2, -0.3, -0.4, 0.2], LENGTHS = [1, 3, 6];
const swingText = (key: string, v: number) => (key === "hotel_occupancy" ? `${(v * 100).toFixed(1)} pts` : pct(v));
const months = (n: number) => `${n} month${n === 1 ? "" : "s"}`;
const LEFT_OUT = [
  ["Writing the event into the sample data so every screen reacts", "Regenerating the sample files and re-running the model for each try. Here the event is written into a copy of one series and nothing is saved."],
  ["Which measure moves first, and how long until each reacts", "Links between measures (fewer sales now, fewer workshop visits later). The sample series are generated separately, so no such chain exists to observe."],
  ["A library of named events: rival launch, shipping delay, model run-out", "A known size and target for each. Rival launches need competitor data, which the project does not hold by decision. Any of them can be tried here as a size and a length."],
  ["Events already injected into this data set", "The sample generator does not inject events; the real ones on other screens come from public history."],
];

export default function EventSimulation({ searchParams }: { searchParams: Search }) {
  const model = loadModel(), ms = measures(model, loadReal()), events = impactEvents(model);
  const m = ms.find((x) => x.key === one(searchParams.measure)) ?? ms.find((x) => x.key === "car_units")!;
  const size = SIZES.find((s) => String(Math.round(s * 100)) === one(searchParams.size)) ?? -0.1;
  const length = LENGTHS.find((l) => String(l) === one(searchParams.months)) ?? 3;
  const shape: Shape = one(searchParams.shape) === "gradual" ? "gradual" : "sudden";
  const link = (over: Record<string, string | number>) => href(PATH, { measure: m.key, size: Math.round(size * 100), months: length, shape, ...over });

  const rate = catchRate(m, length, size, shape, events), calm = catchRate(m, length, 0, shape, events), testable = rate.tested >= MIN_TRIALS;
  const starts = placements(m, length, events).filter((s) => trial(m, s, length, size, shape, events)), start = starts[starts.length - 1];
  const ex = start === undefined ? null : trial(m, start, length, size, shape, events), swing = usualSwing(m, length, events), least = smallestCaught(m, length, shape, events);
  const scale = m.kind === "money" ? 1e6 : 1, isPct = m.key === "hotel_occupancy", unit = m.kind === "money" ? "QAR millions" : isPct ? "%" : m.unit;
  const chart = ex ? ex.months.map((p) => { const real = m.values[p.ym - m.from]; return { label: monthLabel(p.ym), without: real / scale, with: (p.actual as number) / scale, ...(p.expected === null ? {} : { estimate: p.expected / scale }) }; }) : [];
  const rows = ms.map((x) => ({ m: x, swing: usualSwing(x, length, events), calm: catchRate(x, length, 0, shape, events), now: catchRate(x, length, size, shape, events), least: smallestCaught(x, length, shape, events), wait: size < 0 ? monthsToCatch(x, size, events) : null }));
  const loud = rows.filter((r) => r.swing !== null && r.m.key !== "hotel_occupancy" && r.now.tested >= MIN_TRIALS).sort((a, b) => (b.swing as number) - (a.swing as number))[0];
  const sizeWord = `${size < 0 ? "fall" : "rise"} of ${pct(Math.abs(size), 0)}`;
  // What the test measured at every calm point, per measure. Occupancy is measured in points, so it is left off the percent scale.
  const spread = (sz: number): Box[] => ms.filter((x) => x.key !== "hotel_occupancy")
    .map((x) => boxOf(x.label, placements(x, length, events).map((s) => trial(x, s, length, sz, shape, events)?.effect).filter((v): v is number => typeof v === "number" && Number.isFinite(v))))
    .filter((bx): bx is Box => bx !== null && bx.n >= MIN_TRIALS);
  const hit = spread(size), quiet = spread(0), trueSize = size * (shape === "gradual" ? (length + 1) / (2 * length) : 1);
  const said = (bx: Box[]) => bx.map((x) => `${x.label} middle ${signedPct(x.median)}, middle half ${signedPct(x.q1)} to ${signedPct(x.q3)}`).join("; ");

  return (
    <>
      <ScreenHeader path={PATH} sub={<>If something hit the business tomorrow, would these screens notice? A made-up event of a known size is written into a copy of the history, and the project&apos;s own event test is run on it as if it were real.</>} />

      <div className="filters">
        <ChipGroup id="f-measure" label="Measure" items={ms.map((x) => ({ key: x.key, text: x.label, href: link({ measure: x.key }), on: x.key === m.key }))} />
        <ChipGroup id="f-size" label="Size" items={SIZES.map((s) => ({ key: String(s), text: signedPct(s, 0), href: link({ size: Math.round(s * 100) }), on: s === size }))} />
        <ChipGroup id="f-months" label="Lasts" items={LENGTHS.map((l) => ({ key: String(l), text: months(l), href: link({ months: l }), on: l === length }))} />
        <ChipGroup id="f-shape" label="Arrives" items={(Object.keys(SHAPES) as Shape[]).map((k) => ({ key: k, text: k === "sudden" ? "All at once" : "Gradually", href: link({ shape: k }), on: k === shape }))} />
      </div>

      <div className="kpis">
        <Kpi label="Would the screens catch it?" value={testable ? `${rate.caught} of ${rate.tested}` : "Cannot say"} change={testable ? `Caught ${pct(rate.rate ?? 0, 0)} of the time` : `Only ${rate.tested} calm points in history to try it at`} tone={!testable ? "flat" : (rate.rate ?? 0) >= 0.8 ? "good" : "bad"} note={`A ${sizeWord} for ${months(length)}`} />
        <Kpi label="Smallest fall caught reliably" value={least === null ? "None up to 60%" : pct(least, 0)} change={`Caught 4 times in 5, over ${months(length)}`} tone="flat" note={least === null && !testable ? "Too little calm history" : undefined} />
        <Kpi label="Usual swing with no event" value={swing === null ? "–" : swingText(m.key, swing)} change={`Against a year earlier, over ${months(length)}`} tone="flat" note="An event must exceed twice this" />
        <Kpi label="False alarms" value={calm.tested ? `${calm.caught} of ${calm.tested}` : "–"} change="Calm periods flagged as an event" tone={calm.tested && calm.caught / calm.tested > 0.1 ? "bad" : "flat"} note="No event written in" />
        <Kpi label="Data behind this" value={m.origin === "public" ? "Real public" : "Sample"} change={`${m.values.length} months, to ${monthLabel(m.from + m.values.length - 1)}`} tone="flat" note={m.group} />
      </div>

      <div className="card">
        <p className="eyebrow"><span>One example</span><span className="tag">{m.origin === "public" ? "Real public data" : "Sample data"} with a made-up event</span></p>
        <h2>{m.label}: a {sizeWord} starting {ex ? monthLong(ex.event.from) : "–"}</h2>
        {ex ? <>
          <p className="hint">The amber line is the history with the made-up event written in; grey is what really happened. The dashed line is the test&apos;s estimate of &ldquo;no event&rdquo;: the same months a year earlier. Unit: {unit}. This is the most recent calm point in the history.</p>
          <Trend data={chart} percent={isPct} decimals={isPct ? undefined : m.kind === "money" ? 1 : 0} series={[{ key: "with", name: "With the made-up event", color: AMBER }, { key: "without", name: "What really happened", color: GREY }, { key: "estimate", name: "No-event estimate", color: BLUE, dashed: true }]}
            summary={`${m.label} with and without a made-up ${sizeWord} lasting ${months(length)} from ${monthLong(ex.event.from)}.`} />
          <ul className="notes" style={{ color: "var(--ink)", marginTop: 12 }}>
            <li>True size written in: <strong>{signedPct(size * (shape === "gradual" ? (length + 1) / (2 * length) : 1))}</strong> on average over the {months(length)}. The test measured <strong>{isPct ? `${(ex.effect * 100).toFixed(1)} points` : signedPct(ex.effect)}</strong>. The difference is the ordinary year-to-year movement the test cannot separate out.</li>
            <li>Usual swing here: {swingText(m.key, ex.usual as number)}. Verdict: <span className={ex.clear ? "tag ok" : "tag warn"}>{ex.clear ? "Flagged as a clear effect" : "Within the usual swing: missed"}</span></li>
          </ul>
        </> : <p className="hint">There is no calm stretch in this measure&apos;s history long enough to try an event lasting {months(length)}. Pick a shorter event or another measure.</p>}
      </div>

      <div className="card">
        <h2>Every measure, same made-up event</h2>
        <p className="hint">The event is tried at every calm point in each measure&apos;s history. &ldquo;Reliably&rdquo; means caught at least 4 times in 5. Fewer than {MIN_TRIALS} calm points is too few to judge.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Measure</th><th scope="col">Data</th><th scope="col" className="num">Usual swing</th><th scope="col" className="num">This event caught</th><th scope="col" className="num">Smallest fall caught reliably</th><th scope="col" className="num">Months until caught</th><th scope="col" className="num">False alarms</th></tr></thead>
          <tbody>{rows.map((r) => { const ok = r.now.tested >= MIN_TRIALS; return (
            <tr key={r.m.key}><td><Link href={link({ measure: r.m.key })} scroll={false}>{r.m.label}</Link></td><td><span className="tag">{r.m.origin === "public" ? "Real public" : "Sample"}</span></td>
              <td className="num">{r.swing === null ? "–" : swingText(r.m.key, r.swing)}</td>
              <td className="num">{ok ? <span className={(r.now.rate ?? 0) >= 0.8 ? "tag ok" : "tag warn"}>{r.now.caught} of {r.now.tested}</span> : <span className="hint">Too few points ({r.now.tested})</span>}</td>
              <td className="num">{!ok ? "–" : r.least === null ? "None up to 60%" : pct(r.least, 0)}</td>
              <td className="num">{size >= 0 ? "–" : r.wait === null ? "Not within 6" : r.wait}</td>
              <td className="num">{r.calm.tested ? `${r.calm.caught} of ${r.calm.tested}` : "–"}</td></tr>
          ); })}</tbody>
        </table></div>
        <p className="hint" style={{ marginTop: 8 }}>&ldquo;Months until caught&rdquo; assumes the fall arrives at once and keeps going, and asks after how many months of data it is caught reliably. It is shown for falls only.</p>
      </div>

      {hit.length && quiet.length ? (
        <div className="grid2">
          <div className="card">
            <p className="eyebrow"><span>Box plot</span><span className="tag">Sample and real public data with a made-up event</span></p>
            <h2>What the test measured, with the event written in</h2>
            <p className="hint">The same {sizeWord} tried at every calm point. The box holds the middle half of the measured effects and the white line is the middle one. The true size is {signedPct(trueSize)}: a wide box means the answer depends on when the event happens.</p>
            <BoxPlot rows={hit} fmt="pct" summary={`Measured effect of a made-up ${sizeWord} lasting ${months(length)}, true size ${signedPct(trueSize)}: ${said(hit)}.`} />
          </div>
          <div className="card">
            <p className="eyebrow"><span>Box plot</span><span className="tag">Sample and real public data</span></p>
            <h2>What the test measured, with nothing written in</h2>
            <p className="hint">The same calm points with no event at all. The true size is 0%, so everything away from zero is ordinary year-to-year movement. An event has to stand clear of this spread to be caught.</p>
            <BoxPlot rows={quiet} fmt="pct" summary={`Measured effect over calm periods of ${months(length)} with no event: ${said(quiet)}.`} />
          </div>
        </div>
      ) : null}
      {hit.length && quiet.length ? <p className="hint" style={{ margin: "-4px 0 14px" }}>Both charts use every calm point in each measure&apos;s own history; hover a row for how many. Measures with fewer than {MIN_TRIALS} calm points are left out, and hotel occupancy is left out because its effect is in points, not percent.</p> : null}

      <div className="grid2">
        <div className="card">
          <h2>What this tells you</h2>
          <ul className="notes" style={{ color: "var(--ink)" }}>
            <li>A measure that swings a lot from year to year hides events. {loud ? <>{loud.m.label} swings by {pct(loud.swing as number, 0)} in calm times over {months(length)}; {loud.least === null ? "no fall up to 60% is caught reliably" : `only a fall of ${pct(loud.least, 0)} or more is caught reliably`}.</> : null}</li>
            <li>The test also raises false alarms: calm periods that cross the line by chance. A flag on <Link href="/risk/impact">Event Impact (S18)</Link> or <Link href="/risk/exposure">Risk Exposure (S17)</Link> is a reason to look, not proof.</li>
            <li>Gradual events are harder to catch than sudden ones of the same final size, because the early months are small.</li>
          </ul>
        </div>
        <div className="card">
          <h2>How it works</h2>
          <ul className="notes" style={{ color: "var(--ink)" }}>
            <li>The chosen months are multiplied by the size in a copy of the series. The data files are never changed.</li>
            <li>The test is the one S18 uses: compare with the same months a year earlier, and call it clear if the gap is more than twice the usual calm-period swing.</li>
            <li>A calm point is a start month with no real event in the event or in the year before it. A catch must also point the right way.</li>
            <li>The sample dealership has only six years of history, so it has few calm points; treat its rates as rough.</li>
          </ul>
        </div>
      </div>

      <div className="card">
        <h2>What it leaves out</h2>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">In the concept, not on this screen</th><th scope="col">What it would need</th></tr></thead>
          <tbody>{LEFT_OUT.map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody>
        </table></div>
      </div>
    </>
  );
}
