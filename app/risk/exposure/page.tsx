import Link from "next/link";
import { brandRisk, matrix, ranking, strength, together } from "@/lib/exposure";
import type { Impact } from "@/lib/impact";
import { loadModel, sum } from "@/lib/model";
import { loadReal } from "@/lib/real";
import { millions, monthLabel, pct, signedMillions, signedPct, signedPts } from "@/lib/format";
import { href, one, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import { ChipGroup } from "@/components/Filters";
import Kpi from "@/components/Kpi";
import HeatTable, { HeatLegend, type HeatCell } from "@/components/Heat";
import { ShareList } from "@/components/ModelBits";
import { Dumbbell, Waterfall } from "@/components/Viz";

const PATH = "/risk/exposure";
const PAIRS: [string, string][] = [["market_car_imports", "hotel_demand"], ["premium_car_imports", "hotel_demand"], ["market_car_imports", "hotel_revpar"], ["market_car_imports", "market_parts_imports"], ["hotel_demand", "hotel_revpar"]];
const LEFT_OUT = [
  ["Revenue at risk for hospitality, properties and exchange", "Alfardan's revenue for those divisions. Hotels are covered only as the Qatar market, in percentages."],
  ["Customers exposed to each risk", "Customer records linked to the risk. The sample holds only made-up customer references."],
  ["Risk types such as currency, regulation and shipping delays", "A dated event of that type to measure against. Only the five events in the model's list have been tested."],
  ["A probability for each risk", "Nothing here estimates how likely an event is. The screen says what an event of a known size would cost, not the chance of it."],
  ["Share of exposure covered by a mitigation", "A register of mitigation actions. That is the Risk Mitigation Tracker (S19), still a concept screen."],
  ["Change since last quarter", "Saved earlier results to compare with. Each run replaces the last."],
];
const effectText = (r: Impact) => (r.measure.key === "hotel_occupancy" ? signedPts(r.effect) : signedPct(r.effect));
const shortName = (name: string) => name.replace("Regional war: airspace and Hormuz shut", "2026 regional war").replace("Personal car imports allowed", "Car import rule").replace("Covid-19 border closure", "Covid-19").replace("Gulf blockade begins", "Gulf blockade");

export default function Exposure({ searchParams }: { searchParams: Search }) {
  const real = loadReal(), model = loadModel(), mx = matrix(model, real), rows = ranking(mx.cells);
  const cell = (m: string, e: string) => mx.cells.find((c) => c.measure.key === m && c.event.key === e)?.result ?? null;
  const testable = mx.events.filter((e) => cell("auto_revenue", e.key));
  const event = testable.find((e) => e.key === one(searchParams.event)) ?? testable.find((e) => e.key === "war") ?? testable[0];
  const group = cell("auto_revenue", event.key)!, usable = group.clear && group.covered === group.length;
  const forecast = sum(model.targets.auto_revenue.forecast.map((f) => f.value)), first = model.targets.auto_revenue.trainedTo + 1;
  const risk = brandRisk(model, event), top = risk.brands[0], two = risk.brands[0].share + risk.brands[1].share;
  const tested = mx.cells.filter((c) => c.result), clear = tested.filter((c) => c.result!.clear);
  const worst = rows.find((r) => r.worst);
  const by = (k: string) => mx.measures.find((m) => m.key === k)!;
  const pairs = PAIRS.map(([a, b]) => together(by(a), by(b), mx.events));
  const during = risk.brands.filter((b) => b.result).map((b) => ({ label: b.brand, a: b.result!.expected, b: b.result!.actual, note: b.result!.clear ? "Clear effect" : "Within the usual swing" }));
  const hit = risk.brands.filter((b) => b.atRisk !== null), after = risk.total + risk.atRisk;
  const heat = (r: Impact | null): HeatCell => r === null ? null : { text: `${effectText(r)}${r.clear ? "" : " ·"}`, level: r.clear ? Math.min(1, Math.abs(r.effect) / 0.5) : null, tone: r.effect < 0 ? "red" : "blue", title: `${r.measure.label}, ${r.event.name}: ${effectText(r)} against the same months a year earlier; usual swing ${r.usual === null ? "unknown" : pct(r.usual)}${r.covered < r.length ? `; first ${r.covered} of ${r.length} months` : ""}` };

  return (
    <>
      <ScreenHeader path={PATH} sub={<>Where is the business most exposed, and is that exposure concentrated or spread? Exposure is measured, not rated: how hard each measure was hit by each past event, and what an event of that size would take from the next six months&apos; forecast.</>} />

      <div className="filters">
        <ChipGroup id="f-event" label="If this happened again" items={testable.map((e) => ({ key: e.key, text: shortName(e.name), href: href(PATH, { event: e.key }), on: e.key === event.key }))} />
      </div>

      <div className="kpis">
        <Kpi label="Revenue at risk" value={usable ? millions(Math.abs(group.effect * forecast)) : "Not shown"} change={usable ? `${effectText(group)} of ${millions(forecast)} forecast` : `${effectText(group)} was within the usual swing`} tone={usable && group.effect < 0 ? "bad" : usable ? "good" : "flat"} note={`Sample data, six months from ${monthLabel(first)}`} />
        <Kpi label="Hardest hit so far" value={worst ? effectText(worst.worst!) : "–"} change={worst ? `${worst.measure.label}, ${shortName(worst.worst!.event.name)}` : "No clear fall found"} tone="bad" note="Real public data" />
        <Kpi label="Clear effects found" value={`${clear.length} of ${tested.length}`} change="measure and event pairs tested" tone="flat" note="Clear = more than twice the usual swing" />
        <Kpi label="Largest brand" value={pct(top.share, 0)} change={`${top.brand}; top two hold ${pct(two, 0)}`} tone="flat" note="Share of forecast revenue, sample data" />
        <Kpi label="As concentrated as" value={`${risk.concentration.toFixed(1)} brands`} change={`of equal size, out of ${risk.brands.length}`} tone="flat" note="Lower means more concentrated" />
      </div>

      <div className="card">
        <p className="eyebrow"><span>Exposure by event</span><span className="tag">Real public data and sample data</span></p>
        <h2>How hard each past event hit each measure</h2>
        <p className="hint">Each cell compares the months of the event with the same months a year earlier. Coloured cells are clear effects, more than twice the usual swing; a cell ending in a dot is within the usual swing and should not be read as an effect. Blank means the data does not reach that event. The detail for any cell is on <Link href="/risk/impact" style={{ textDecoration: "underline" }}>Event Impact Analysis (S18)</Link>.</p>
        <HeatTable corner="Measure" columns={mx.events.map((e) => shortName(e.name))} caption="Effect of each past event on each measure" rows={mx.measures.map((m) => ({ label: m.label, note: m.origin === "public" ? "(public)" : "(sample)", cells: mx.events.map((e) => heat(cell(m.key, e.key))) }))} />
        <HeatLegend low="Clear fall" high="Clear rise" diverging />
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Most exposed measures</h2>
          <p className="hint">Ranked by the worst clear fall on record. A measure with no clear fall has not been shown to be exposed; that is not proof it is safe.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Measure</th><th scope="col" className="num">Events tested</th><th scope="col" className="num">Clear effects</th><th scope="col">Worst clear fall</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.measure.key}><td>{r.measure.label}<br /><span className="hint">{r.measure.origin === "public" ? "Real public data" : "Sample data"}</span></td><td className="num">{r.tested}</td><td className="num">{r.hits}</td>
                <td>{r.worst ? <><span className="tag risk">{effectText(r.worst)}</span> {shortName(r.worst.event.name)}</> : <span className="tag">None found</span>}</td></tr>
            ))}</tbody>
          </table></div>
        </div>
        <div className="card">
          <p className="eyebrow"><span>Do the markets fall together?</span><span className="tag">Real public data</span></p>
          <h2>Car market and hotel market</h2>
          <p className="hint">If two businesses fall at the same time, holding both spreads less risk. Each row compares the two measures&apos; change on a year earlier, month by month: 1 means they always move together, 0 means no link. &ldquo;Calm months&rdquo; leaves out every event and the year after it.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Pair</th><th scope="col" className="num">All months</th><th scope="col" className="num">Calm months</th><th scope="col">In calm months</th></tr></thead>
            <tbody>{pairs.map((p) => (
              <tr key={p.a.key + p.b.key}><td>{p.a.label}<br /><span className="hint">with {p.b.label.toLowerCase()}</span></td><td className="num">{p.all === null ? "–" : p.all.toFixed(2)}<br /><span className="hint">{p.months} months</span></td><td className="num">{p.calm === null ? "–" : (Math.abs(p.calm) < 0.005 ? 0 : p.calm).toFixed(2)}<br /><span className="hint">{p.calmMonths} months</span></td><td>{strength(p.calm)}</td></tr>
            ))}</tbody>
          </table></div>
          <p className="hint" style={{ marginTop: 12 }}>Sample data is left out here: it is generated, so a link between two sample series would say nothing about the real business.</p>
        </div>
      </div>

      <div className="grid2">
        <div className="card">
          <p className="eyebrow"><span>If it happened again: {shortName(event.name)}</span><span className="tag">Sample data</span></p>
          <h2>Revenue at risk by brand</h2>
          <p className="hint">Each brand&apos;s revenue during the event against the same months a year earlier, applied to its forecast for the six months from {monthLabel(first)}. A figure is shown only where the effect was clear; the brands do not add up to the headline, which is tested on total revenue.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Brand</th><th scope="col" className="num">Forecast</th><th scope="col" className="num">Effect then</th><th scope="col" className="num">At risk</th></tr></thead>
            <tbody>
              {risk.brands.map((b) => (
                <tr key={b.brand}><td>{b.brand}</td><td className="num" style={{ whiteSpace: "nowrap" }}>{millions(b.forecast)}</td><td className="num">{b.result ? effectText(b.result) : "–"}</td>
                  <td className="num" style={{ whiteSpace: "nowrap" }}>{b.atRisk !== null ? <span className={b.atRisk < 0 ? "tag risk" : "tag ok"}>{signedMillions(b.atRisk)}</span> : <span className="tag">{b.result ? "Within usual swing" : "No data"}</span>}</td></tr>
              ))}
              <tr><td><b>All brands, tested together</b></td><td className="num" style={{ whiteSpace: "nowrap" }}><b>{millions(forecast)}</b></td><td className="num"><b>{effectText(group)}</b></td><td className="num" style={{ whiteSpace: "nowrap" }}>{usable ? <span className={group.effect < 0 ? "tag risk" : "tag ok"}>{signedMillions(group.effect * forecast)}</span> : <span className="tag">Within usual swing</span>}</td></tr>
            </tbody>
          </table></div>
        </div>
        <div className="card">
          <p className="eyebrow"><span>Concentration</span><span className="tag">Sample data</span></p>
          <h2>Where the forecast revenue sits</h2>
          <p className="hint">Share of the next six months&apos; forecast revenue by brand. {top.brand} and {risk.brands[1].brand} hold {pct(two, 0)}, so what happens to those two decides most of the total.</p>
          <ShareList rows={risk.brands.map((b) => ({ label: b.brand, value: b.share, note: millions(b.forecast) }))} caption="Share of forecast revenue by brand" />
        </div>
      </div>

      <div className={during.length && hit.length && hit.length <= 4 ? "grid2" : undefined}>
        {during.length ? (
          <div className="card">
            <p className="eyebrow"><span>Dumbbell chart: {shortName(event.name)}</span><span className="tag">Sample data</span></p>
            <h2>Each brand&apos;s revenue before and during the event</h2>
            <p className="hint">Each row is one brand. The grey dot is its revenue in the same months a year earlier and the blue dot is its revenue during the event{group.covered < group.length ? ` (the first ${group.covered} of ${group.length} months)` : ""}. A long line to the left is a hard hit. Hover to see whether the change was clear.</p>
            <Dumbbell rows={during} aName="Same months a year earlier" bName="During the event" fmt="m"
              summary={`Revenue by brand during ${shortName(event.name)} against the same months a year earlier: ${during.map((r) => `${r.label} ${millions(r.a)} to ${millions(r.b)}`).join("; ")}.`} />
          </div>
        ) : null}
        {hit.length ? (
          <div className="card">
            <p className="eyebrow"><span>Bridge chart: {shortName(event.name)}</span><span className="tag">Sample data</span></p>
            <h2>From the forecast to the forecast after the event</h2>
            <p className="hint">Grey bars are the six-month forecast with the brands added up, before and after. Each step is one brand whose change in the event was clear, applied to its own forecast; brands within their usual swing are left unchanged. A what-if, not a forecast.</p>
            <Waterfall steps={[{ label: "Forecast,\nall brands", value: risk.total, text: millions(risk.total), total: true }, ...hit.map((b) => ({ label: b.brand, value: b.atRisk as number, text: signedMillions(b.atRisk as number) })), { label: "After the\nevent", value: after, text: millions(after), total: true }]}
              summary={`Forecast revenue of ${millions(risk.total)} becomes ${millions(after)} if each clear brand effect of ${shortName(event.name)} repeated: ${hit.map((b) => `${b.brand} ${signedMillions(b.atRisk as number)}`).join("; ")}.`} />
          </div>
        ) : null}
      </div>

      <div className="card">
        <h2>How it works, and what it leaves out</h2>
        <ul className="notes" style={{ color: "var(--ink)" }}>
          <li>The effect of an event is the same test as Event Impact Analysis (S18): the months of the event against the same months a year earlier, called clear only when it is more than twice the swing seen in periods with no event.</li>
          <li>Revenue at risk assumes the next event is the same size and lasts the whole six months. It is a what-if, not a forecast, and it carries no probability.</li>
          <li>The dealership figures are sample data, so the QAR amounts show how the screen works, not Alfardan&apos;s exposure. The car and hotel market figures are real public data.</li>
          <li>This screen has no design image in the pack; it follows the questions the site already set for it.</li>
        </ul>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">In the concept, not on this screen</th><th scope="col">What it would need</th></tr></thead>
          <tbody>{LEFT_OUT.map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody>
        </table></div>
      </div>
    </>
  );
}
