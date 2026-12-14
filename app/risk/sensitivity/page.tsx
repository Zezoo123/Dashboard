import Link from "next/link";
import { groupPushes, groupWords, loadModel } from "@/lib/model";
import { breakEven, effectOf, revenueAt, sensitivity, type InputKey } from "@/lib/sensitivity";
import { millions, monthLabel, pct, signedMillions, signedPct } from "@/lib/format";
import { BLUE, AMBER, GREY } from "@/lib/colors";
import { href, one, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import { ChipGroup } from "@/components/Filters";
import Kpi from "@/components/Kpi";
import { Trend } from "@/components/Charts";
import { ModelStrip, PushList } from "@/components/ModelBits";
import { Tornado } from "@/components/SimCharts";
import { Waterfall } from "@/components/Viz";

const PATH = "/risk/sensitivity";
const STEPS = [5, 10, 20];
const GRID = [-0.2, -0.1, 0, 0.1, 0.2];
/** In the design, with what each would need before it could be an input here. */
const LEFT_OUT = [
  ["Hotel occupancy rate", "Alfardan hotel revenue by month. The project only has the national market figures."],
  ["Operating cost inflation, operating profit and margin", "Cost figures. The project has revenue only."],
  ["Financing / interest rate", "The car loan rate is published only to mid-2026 and the sales models did not keep it as an input."],
  ["Qatar GDP growth", "Published quarterly and late; not an input to the model."],
  ["A single \"forecast confidence\" percentage", "No tested figure means this. The screen shows the tested range and how often it held instead."],
];

export default function SensitivityPage({ searchParams }: { searchParams: Search }) {
  const model = loadModel(), s = sensitivity(model), rev = model.targets.auto_revenue;
  const step = STEPS.includes(Number(one(searchParams.step))) ? Number(one(searchParams.step)) : 10, x = step / 100;
  const months = `${monthLabel(s.months[0])} to ${monthLabel(s.months[1])}`, vsLast = (v: number) => signedPct(v / s.lastYear - 1);
  const m = (v: number) => v / 1e6;

  const equal = s.inputs.map((i) => ({ ...i, up: effectOf(s, i.key, x), down: effectOf(s, i.key, -x) })).sort((a, b) => b.up - a.up);
  const ranged = [...s.assumptions].sort((a, b) => (b.revHigh - b.revLow) - (a.revHigh - a.revLow));
  const top = ranged[0], least = ranged[ranged.length - 1];
  const three = s.assumptions.filter((a) => a.key === "cars" || a.key === "price" || a.key === "workshop");
  const get = (k: InputKey) => three.find((a) => a.key === k)!;
  const worst = revenueAt(s, get("cars").low, get("price").low, get("workshop").low), best = revenueAt(s, get("cars").high, get("price").high, get("workshop").high);
  const cases = [{ label: "All three at their high end", value: best }, { label: "Base case (model forecast)", value: s.base }, { label: "All three at their low end", value: worst }];
  const trend = s.monthly.map((p) => ({ label: monthLabel(p.ym), high: m(p.value * best / s.base), base: m(p.value), low: m(p.value * worst / s.base), last: m(p.lastYear ?? 0) }));
  const even = s.inputs.map((i) => ({ ...i, move: breakEven(s, i.key, s.lastYear), range: get(i.key) }));
  const pushes = groupPushes(rev);
  // From the base case to an outer case, one assumption after another: cars first, then price on the new number of cars, then workshop income. The steps add up exactly.
  const bridge = (end: "low" | "high", total: number) => { const c = get("cars")[end], p = get("price")[end], w = get("workshop")[end]; return [{ label: "Base case", value: s.base, text: millions(s.base), total: true }, { label: "Cars sold", value: s.carPart * c, text: signedMillions(s.carPart * c) }, { label: "Average price\nper car", value: s.carPart * (1 + c) * p, text: signedMillions(s.carPart * (1 + c) * p) }, { label: "Workshop\nincome", value: s.workshopPart * w, text: signedMillions(s.workshopPart * w) }, { label: end === "low" ? "Low-end case" : "High-end case", value: total, text: millions(total), total: true }]; };
  const said = (steps: ReturnType<typeof bridge>) => steps.slice(1, -1).map((b) => `${b.label.replace("\n", " ")} ${b.text}`).join(", ");

  return (
    <>
      <ScreenHeader path={PATH} title="Forecast Assumptions & Sensitivity Analysis" sub={<>The revenue forecast rests on a few assumptions. This screen lists them, moves each one on its own, and shows how far automotive revenue for {months} shifts. The longest bar is the assumption most worth checking.</>} />

      <div className="filters">
        <ChipGroup id="f-step" label="Size of change tested" items={STEPS.map((v) => ({ key: String(v), text: `±${v}%`, href: href(PATH, { step: v === 10 ? "" : String(v) }), on: v === step }))} />
      </div>

      <div className="kpis">
        <Kpi label="Base case revenue" value={millions(s.base)} change={`${vsLast(s.base)} on the same months last year`} tone={s.base >= s.lastYear ? "good" : "bad"} note={months} />
        <Kpi label="All three at their high end" value={millions(best)} change={`${signedPct(best / s.base - 1)} on the base case`} tone="flat" note="Cars, price and workshop together" />
        <Kpi label="All three at their low end" value={millions(worst)} change={`${signedPct(worst / s.base - 1)} on the base case`} tone="flat" note="Cars, price and workshop together" />
        <Kpi label="Most sensitive assumption" value={top.label} change={`${millions(top.revLow)} to ${millions(top.revHigh)}`} tone="flat" note="Across its likely range" />
        <Kpi label="Least sensitive" value={least.label} change={`${millions(least.revLow)} to ${millions(least.revHigh)}`} tone="flat" note="Across its likely range" />
      </div>

      <div className="card">
        <p className="eyebrow"><span>In plain words</span><span className="tag">From the model run</span></p>
        <ul className="notes" style={{ color: "var(--ink)" }}>
          <li>The base case is {millions(s.base)}: {Math.round(s.units).toLocaleString("en-US")} cars at an average of QAR {Math.round(s.price).toLocaleString("en-US")}, plus {millions(s.workshopPart)} of workshop income. Car sales are {pct(s.carPart / s.base, 0)} of it.</li>
          <li>{top.label} matters most. Across its likely range ({signedPct(top.low)} to {signedPct(top.high)}) revenue runs from {millions(top.revLow)} to {millions(top.revHigh)}.</li>
          <li>{least.label} matters least: its whole likely range moves revenue by only {millions(least.revHigh - least.revLow)}.</li>
          <li>A 1% change in cars sold or in price moves revenue by {millions(s.carPart * 0.01)}. A 1% change in workshop income moves it by {millions(s.workshopPart * 0.01)}. Price is the steadier of the two big ones, so the number of cars is where the uncertainty sits.</li>
        </ul>
      </div>

      <div className="card">
        <h2>Forecast assumptions</h2>
        <p className="hint">What the base case assumes, and how far each assumption could reasonably be off. The first three multiply and add up to the forecast; the last two are choices made about the forecast itself.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">#</th><th scope="col">Assumption</th><th scope="col" className="num">Base value</th><th scope="col" className="num">Likely range</th><th scope="col">Where the range comes from</th><th scope="col" className="num">Revenue at the low end</th><th scope="col" className="num">Revenue at the high end</th></tr></thead>
          <tbody>
            {s.assumptions.map((a, i) => (
              <tr key={a.key}><td>{i + 1}</td><td>{a.label}</td><td className="num" style={{ whiteSpace: "nowrap" }}>{a.base}</td><td className="num" style={{ whiteSpace: "nowrap" }}>{signedPct(a.low)} to {signedPct(a.high)}</td><td>{a.rangeFrom}</td><td className="num">{millions(a.revLow)}</td><td className="num">{millions(a.revHigh)}</td></tr>
            ))}
          </tbody>
        </table></div>
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Each assumption across its own likely range</h2>
          <p className="hint">Change in revenue, QAR million, widest first. Grey is the low end, blue the high end. This is the fair comparison: each bar is as long as that assumption is uncertain.</p>
          <Tornado data={ranged.map((a) => ({ label: a.label, low: m(a.revLow - s.base), high: m(a.revHigh - s.base), lowText: signedMillions(a.revLow - s.base), highText: signedMillions(a.revHigh - s.base) }))}
            summary={`Revenue is most sensitive to ${top.label.toLowerCase()}, which moves it between ${millions(top.revLow)} and ${millions(top.revHigh)}, and least to ${least.label.toLowerCase()}.`} />
        </div>
        <div className="card">
          <h2>The same ±{step}% applied to each input</h2>
          <p className="hint">Change in revenue, QAR million. Every input is moved by the same amount, which shows how much of revenue each one carries. Cars and price tie because revenue is one multiplied by the other.</p>
          <Tornado data={equal.map((e) => ({ label: e.label, low: m(e.down), high: m(e.up), lowText: signedMillions(e.down), highText: signedMillions(e.up) }))}
            summary={`A ${step}% change in cars sold or price moves revenue by ${millions(equal[0].up)}; in workshop income, by ${millions(equal[equal.length - 1].up)}.`} />
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Input</th><th scope="col" className="num">−{step}%</th><th scope="col" className="num">+{step}%</th><th scope="col" className="num">Share of revenue moved</th></tr></thead>
            <tbody>{equal.map((e) => <tr key={e.key}><td>{e.label}</td><td className="num" style={{ whiteSpace: "nowrap" }}>{signedMillions(e.down)}</td><td className="num" style={{ whiteSpace: "nowrap" }}>{signedMillions(e.up)}</td><td className="num">±{pct(e.up / s.base)}</td></tr>)}</tbody>
          </table></div>
        </div>
      </div>

      <div className="grid2">
        {([["low", worst, "How the base case becomes the low-end case"], ["high", best, "How the base case becomes the high-end case"]] as const).map(([end, total, title]) => { const steps = bridge(end, total); return (
          <div className="card" key={end}>
            <p className="eyebrow"><span>Bridge chart</span><span className="tag">From the model run</span></p>
            <h2>{title}</h2>
            <p className="hint">Grey bars are the two totals. Each step moves one assumption to the {end} end of its likely range, one after another; blue steps add revenue and amber steps take it away. The steps add up exactly to the gap.</p>
            <Waterfall steps={steps} summary={`Base case ${millions(s.base)} to ${end}-end case ${millions(total)}: ${said(steps)}.`} />
          </div>
        ); })}
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Case comparison</h2>
          <p className="hint">Cars sold, price and workshop income all at the same end of their ranges at once. That is unlikely, so these are outer markers, not forecasts. For the odds of a total, see <Link href="/risk/scenarios">the simulation (S21)</Link>.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Case</th><th scope="col" className="num">Revenue</th><th scope="col" className="num">Against base</th><th scope="col" className="num">Against last year</th></tr></thead>
            <tbody>{cases.map((c) => <tr key={c.label}><td>{c.value === s.base ? <b>{c.label}</b> : c.label}</td><td className="num" style={{ whiteSpace: "nowrap" }}>{millions(c.value)}</td><td className="num">{c.value === s.base ? "–" : signedPct(c.value / s.base - 1)}</td><td className="num"><span className={c.value >= s.lastYear ? "tag ok" : "tag risk"}>{vsLast(c.value)}</span></td></tr>)}</tbody>
          </table></div>
          <h2 style={{ marginTop: 18 }}>How wrong can an assumption be?</h2>
          <p className="hint">How far each input, moving alone, would have to shift for revenue to end level with the same months last year ({millions(s.lastYear)}).</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Input</th><th scope="col" className="num">Move needed</th><th scope="col" className="num">Its likely range</th><th scope="col">Within range?</th></tr></thead>
            <tbody>{even.map((e) => {
              const inside = e.move !== null && e.move >= e.range.low && e.move <= e.range.high;
              return <tr key={e.key}><td>{e.label}</td><td className="num">{e.move === null ? "Cannot get there alone" : signedPct(e.move)}</td><td className="num" style={{ whiteSpace: "nowrap" }}>{signedPct(e.range.low)} to {signedPct(e.range.high)}</td><td><span className={inside ? "tag risk" : "tag"}>{inside ? "Yes, quite possible" : "No, outside it"}</span></td></tr>;
            })}</tbody>
          </table></div>
        </div>
        <div className="card">
          <h2>Month by month under each case</h2>
          <p className="hint">QAR million. The base case is the model&apos;s forecast; the other two apply the high-end and low-end cases to every month.</p>
          <Trend data={trend} decimals={0} series={[{ key: "high", name: "High end", color: BLUE }, { key: "base", name: "Base case", color: AMBER }, { key: "low", name: "Low end", color: GREY }, { key: "last", name: "Same month last year", color: GREY, dashed: true }]}
            summary={`Monthly automotive revenue for ${months} under the base, high-end and low-end cases, against the same months last year.`} height={300} />
        </div>
      </div>

      <div className="card">
        <h2>Two inputs at once: cars sold and price</h2>
        <p className="hint">Revenue against the same months last year when both move together. Read across for the change in cars sold and down for the change in price. Red cells end below last year.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Price per car ↓ / Cars sold →</th>{GRID.map((c) => <th key={c} scope="col" className="num">{c === 0 ? "No change" : signedPct(c, 0)}</th>)}</tr></thead>
          <tbody>{GRID.map((p) => (
            <tr key={p}><th scope="row" style={{ textAlign: "left", fontWeight: 400 }}>{p === 0 ? "No change" : signedPct(p, 0)}</th>
              {GRID.map((c) => { const v = revenueAt(s, c, p, 0); return <td key={c} className="num"><span className={v >= s.lastYear ? "tag ok" : "tag risk"}>{vsLast(v)}</span></td>; })}</tr>
          ))}</tbody>
        </table></div>
      </div>

      <div className="grid2">
        <div className="card">
          <h2>What the model itself leans on</h2>
          <p className="hint">Inside the model, each group of inputs pushes the forecast above or below the usual level for these months. Averaged over the six months.</p>
          <PushList rows={pushes.map((g) => ({ label: g.group, value: g.push, note: groupWords(g.group) === g.group ? undefined : groupWords(g.group) }))} caption="Push on the forecast, by group of model inputs" />
          <ModelStrip model={model} series={rev} />
        </div>
        <div className="card">
          <h2>If only one model were trusted</h2>
          <p className="hint">The forecast is the middle of six models. Each row is the six-month total that one model alone would give.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Model</th><th scope="col" className="num">Six-month total</th><th scope="col" className="num">Against the base case</th></tr></thead>
            <tbody>{[...s.members].sort((a, b) => b.total - a.total).map((mm) => <tr key={mm.key}><td>{mm.name}</td><td className="num">{millions(mm.total)}</td><td className="num">{signedPct(mm.total / s.base - 1)}</td></tr>)}</tbody>
          </table></div>
        </div>
      </div>

      <div className="card">
        <h2>How it works, and what it leaves out</h2>
        <ol className="notes" style={{ color: "var(--ink)" }}>
          <li>Write revenue as cars sold × average price per car + workshop income, using the model&apos;s forecasts for {months}.</li>
          <li>Give each assumption a likely range from evidence: the simulation for cars and workshop income, past movement for price.</li>
          <li>Move one assumption to each end of its range, keep the others at base, and recompute revenue.</li>
          <li>Rank the assumptions by how far revenue moved.</li>
        </ol>
        <ul className="notes">
          <li>Workshop income here is the automotive forecast less the car-sales forecast, so the parts always add up to the base case.</li>
          <li>Moving one input at a time ignores links between them, for example discounts that lift the number of cars sold while lowering the price.</li>
        </ul>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">In the design, not on this screen</th><th scope="col">What it would need</th></tr></thead>
          <tbody>{LEFT_OUT.map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody>
        </table></div>
      </div>
    </>
  );
}
