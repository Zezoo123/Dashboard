import Link from "next/link";
import { loadModel } from "@/lib/model";
import { loadQuality } from "@/lib/quality";
import { loadReal } from "@/lib/real";
import { believable, brandMix, comparisons, seasonality } from "@/lib/validation";
import { studio, met } from "@/lib/generation";
import { pct } from "@/lib/format";
import { BLUE, AMBER } from "@/lib/colors";
import ScreenHeader from "@/components/ScreenHeader";
import Kpi from "@/components/Kpi";
import { Trend } from "@/components/Charts";
import HeatTable, { HeatLegend, type HeatCell } from "@/components/Heat";
import { Dumbbell } from "@/components/Viz";

const PATH = "/synthetic/validation", FROM = 2021, TO = 2024;
const TONE = { Close: "tag ok", Different: "tag warn", "Not comparable": "tag" } as const;
const LEFT_OUT = [
  ["Statistical similarity scores against real company data", "Alfardan data to compare with. The only real comparisons possible are with public market figures, shown above."],
  ["Privacy and re-identification tests", "Real records. The sample contains no real person, so there is nothing to leak."],
  ["A test that a model trained on the sample works on real data", "Real data to test on. The forecasting model's accuracy on the sample is on the machine-learning screens, and says nothing about real sales."],
  ["Distribution charts for every column", "Not built here: each column's range and commonest values are on the Data Catalog (S26)."],
];
const n = (v: number) => v.toLocaleString("en-US");

export default function Validation() {
  const model = loadModel(), real = loadReal(), q = loadQuality(), gen = studio();
  const belief = believable(), mix = brandMix(real, FROM, TO), season = seasonality(model), compare = comparisons(model, real, FROM, TO);
  const rules = q.checks.filter((c) => c.origin === "sample"), rulesOk = rules.filter((c) => !c.failed).length, settingsOk = gen.checks.filter(met).length;
  const close = compare.filter((c) => c.verdict === "Close").length, comparable = compare.filter((c) => c.verdict !== "Not comparable").length;
  const beliefOk = belief.filter((b) => b.pass).length;
  // Each brand's settings against what the files contain, as a share of the setting, so different units can sit in one grid.
  const brandNames = gen.recipe.brands.map((b) => b.name), heatGroups = [...new Set(gen.checks.map((c) => c.group))].filter((g) => { const cs = gen.checks.filter((c) => c.group === g); return cs.length === brandNames.length && cs.every((c) => brandNames.includes(c.item)); });
  const rel = (c: { target: number; measured: number }) => (c.target ? (c.measured - c.target) / c.target : null);
  const brandChecks = gen.checks.filter((c) => heatGroups.includes(c.group)), worst = Math.max(0.0001, ...brandChecks.map((c) => Math.abs(rel(c) ?? 0)));
  const shown = (c: (typeof gen.checks)[number], v: number) => (c.kind === "share" ? pct(v) : c.kind === "money" ? `QAR ${n(Math.round(v))}` : n(Math.round(v)));
  const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v * 100).toFixed(1)}%`;
  const heatRows = brandNames.map((brand) => ({ label: brand, cells: heatGroups.map((g): HeatCell => { const c = gen.checks.find((x) => x.group === g && x.item === brand), r = c ? rel(c) : null; return !c || r === null ? null : { text: signed(r), level: Math.abs(r) / worst, tone: r < 0 ? "red" : "blue", title: `Setting ${shown(c, c.target)}, measured ${shown(c, c.measured)}: ${met(c) ? "met" : "missed"}` }; }) }));
  const furthest = [...brandChecks].sort((x, y) => Math.abs(rel(y) ?? 0) - Math.abs(rel(x) ?? 0))[0], widestGap = [...mix.rows].sort((x, y) => Math.abs(y.gap) - Math.abs(x.gap))[0];

  return (
    <>
      <ScreenHeader path={PATH} sub={<>Is the sample data good enough to build and test on? Three kinds of evidence: it is sound as data, it is believable as a dealership, and, where a real public figure exists, how close it comes to it.</>} />

      <div className="kpis">
        <Kpi label="Sound as data" value={`${rulesOk} of ${rules.length}`} change="quality rules pass on the sample tables" tone={rulesOk === rules.length ? "good" : "bad"} note="Detail on S25" />
        <Kpi label="Follows its settings" value={`${settingsOk} of ${gen.checks.length}`} change="settings met within 5%" tone="flat" note="Detail on S38" />
        <Kpi label="Believable" value={`${beliefOk} of ${belief.length}`} change="figures inside a plausible range" tone={beliefOk === belief.length ? "good" : "bad"} />
        <Kpi label="Close to real figures" value={`${close} of ${comparable}`} change="comparisons with public data" tone="flat" note={`${compare.length - comparable} cannot be compared yet`} />
        <Kpi label="Brand mix overlap" value={pct(mix.overlap, 0)} change="with real registrations" tone="flat" note={`${n(mix.sampleCars)} sample cars, ${n(mix.realCars)} real`} />
      </div>

      <div className="card">
        <p className="eyebrow"><span>The verdict</span><span className="tag">Sample data</span></p>
        <h2>Good enough to build and test on; not evidence about Alfardan</h2>
        <ul className="notes" style={{ color: "var(--ink)" }}>
          <li><b>Use it for:</b> building screens, testing calculations and exercising the forecasting pipeline. The tables link correctly, the figures sit in plausible ranges, and the size and brand mix resemble the real market.</li>
          <li><b>Do not use it for:</b> any conclusion about Alfardan&apos;s sales, customers or seasonality. {compare.filter((c) => c.verdict === "Different").length} of the {comparable} comparisons with real figures differ, most clearly the shape of the year: real imports swing {pct(season.realSwing, 0)} between the weakest and strongest month, the sample {pct(season.sampleSwing, 0)}.</li>
        </ul>
      </div>

      <div className="card">
        <h2>Is it believable as a dealership?</h2>
        <p className="hint">Each figure is set against a range a real dealership could plausibly show. The ranges are this project&apos;s judgement, written down so they can be challenged.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Check</th><th scope="col">Expected</th><th scope="col">Found</th><th scope="col" className="num">Rows checked</th><th scope="col">Result</th></tr></thead>
          <tbody>{belief.map((b) => <tr key={b.check}><td>{b.check}</td><td>{b.expected}</td><td>{b.found}</td><td className="num">{n(b.rows)}</td><td><span className={b.pass ? "tag ok" : "tag risk"}>{b.pass ? "Pass" : "Fail"}</span></td></tr>)}</tbody>
        </table></div>
      </div>

      <div className="card">
        <p className="eyebrow"><span>Against the real world</span><span className="tag">Sample data against real public data</span></p>
        <h2>How close is it to real figures?</h2>
        <p className="hint">Every place the sample can be set beside a published figure for the same thing. &ldquo;Different&rdquo; is not a fault in the sample; it marks where the sample must not be read as real.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Compared</th><th scope="col">Sample</th><th scope="col">Real</th><th scope="col">Result</th><th scope="col">Why</th></tr></thead>
          <tbody>{compare.map((c) => <tr key={c.what}><td>{c.what}<br /><span className="hint">{c.source}</span></td><td>{c.sample}</td><td>{c.real}</td><td><span className={TONE[c.verdict]}>{c.verdict}</span></td><td>{c.why}</td></tr>)}</tbody>
        </table></div>
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Brand mix, {FROM} to {TO}</h2>
          <p className="hint">Share of cars among the seven brands: sold in the sample, against personally owned cars of those model years registered in Qatar (Ministry of Interior). Overlap {pct(mix.overlap, 0)}.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Brand</th><th scope="col" className="num">Sample</th><th scope="col" className="num">Real</th><th scope="col" className="num">Gap</th></tr></thead>
            <tbody>{mix.rows.map((r) => <tr key={r.brand}><td>{r.brand}</td><td className="num">{pct(r.sample)}</td><td className="num">{pct(r.real)}</td><td className="num"><span className={Math.abs(r.gap) > 0.05 ? "tag warn" : "tag"}>{r.gap > 0 ? "+" : r.gap < 0 ? "−" : ""}{Math.abs(r.gap * 100).toFixed(1)} pts</span></td></tr>)}</tbody>
          </table></div>
        </div>
        <div className="card">
          <h2>Shape of the year, {season.fromYear} to {season.toYear}</h2>
          <p className="hint">Each month&apos;s level relative to an average month (1.0). Sample cars sold against real car imports. The real year dips early and peaks in {season.realPeak}; the sample is almost flat.</p>
          <Trend data={season.months.map((m) => ({ label: m.month, sample: +m.sample.toFixed(3), real: +m.real.toFixed(3) }))} series={[{ key: "sample", name: "Sample cars sold", color: BLUE }, { key: "real", name: "Real car imports", color: AMBER }]} decimals={2} summary={`Seasonal index by month: the sample ranges ${pct(season.sampleSwing, 0)} between weakest and strongest month, real imports ${pct(season.realSwing, 0)}.`} />
        </div>
      </div>

      <div className="grid2">
        <div className="card">
          <p className="eyebrow"><span>Dumbbell chart</span><span className="tag">Sample data against real public data</span></p>
          <h2>Brand mix: how far the sample sits from the real fleet</h2>
          <p className="hint">One row per brand. Grey is its real share of registered cars, blue is its share of sample sales; the line between them is the gap. Long lines are the brands the sample gets most wrong.</p>
          <Dumbbell rows={mix.rows.map((r) => ({ label: r.brand, a: r.real, b: r.sample }))} aName="Real registrations" bName="Sample sales" fmt="pct"
            summary={`Brand mix ${FROM} to ${TO}, sample against real registrations. Overlap ${pct(mix.overlap, 0)}. The widest gap is ${widestGap.brand}: ${pct(widestGap.sample)} in the sample, ${pct(widestGap.real)} real.`} />
        </div>
        {heatGroups.length && furthest ? (
          <div className="card">
            <p className="eyebrow"><span>Heat table</span><span className="tag">Sample data</span></p>
            <h2>Where the sample strays from its own settings</h2>
            <p className="hint">Each cell is how far the files came out from the generator&apos;s setting for that brand, as a share of the setting. A deeper colour is a bigger miss; small brands miss more because they have fewer rows. Hover a cell for both values.</p>
            <HeatTable corner="Brand" columns={heatGroups} rows={heatRows} caption={`Measured figure against the generator's setting, by brand and setting. The furthest is ${furthest.item}, ${furthest.group.toLowerCase()}: ${signed(rel(furthest) ?? 0)}.`} />
            <HeatLegend low="Below the setting" high="Above the setting" diverging />
            <p className="hint" style={{ marginTop: 8 }}>The settings and which of them count as met are on the <Link href="/synthetic/generation" style={{ textDecoration: "underline" }}>Generation Studio (S38)</Link>.</p>
          </div>
        ) : null}
      </div>

      <div className="card">
        <h2>How it works, and what it leaves out</h2>
        <ul className="notes" style={{ color: "var(--ink)" }}>
          <li>Soundness comes from <Link href="/data/quality" style={{ textDecoration: "underline" }}>Data Quality (S25)</Link>; following its settings comes from the <Link href="/synthetic/generation" style={{ textDecoration: "underline" }}>Generation Studio (S38)</Link>. This page adds the believability checks and the comparisons with real figures.</li>
          <li>A comparison is &ldquo;Close&rdquo; by a fixed rule: brand overlap of 85% or more; market share within 2 points; a seasonal pattern that both follows the real one and swings at least half as much; a yearly change in the same direction and within 10 points.</li>
          <li>The real figures are not the same thing as dealership sales: registrations count only personally owned cars, and imports arrive before they are sold. They are the nearest public measures.</li>
          <li>The market-share match is partly circular: the sample was tuned to it.</li>
        </ul>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">In the concept, not on this screen</th><th scope="col">What it would need</th></tr></thead>
          <tbody>{LEFT_OUT.map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody>
        </table></div>
      </div>
    </>
  );
}
