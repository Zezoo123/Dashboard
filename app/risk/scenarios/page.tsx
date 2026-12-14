import Link from "next/link";
import { chartRows, loadModel, shower, totals } from "@/lib/model";
import { chanceAtLeast, histogram, quantile, simInputs, simulate } from "@/lib/montecarlo";
import { SCENARIOS, SCENARIO_KEYS, type Scenario } from "@/lib/scenarios";
import { eventsFor } from "@/lib/events";
import { monthLabel, pct, signedPct } from "@/lib/format";
import { href, one, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import { ChipGroup } from "@/components/Filters";
import Kpi from "@/components/Kpi";
import Gauge from "@/components/Gauge";
import { ForecastChart } from "@/components/ForecastChart";
import { ModelStrip } from "@/components/ModelBits";
import { CumulativeCurve, OutcomeHistogram } from "@/components/SimCharts";
import { BoxPlot, Dumbbell } from "@/components/Viz";
import { boxOf } from "@/lib/stats";

const PATH = "/risk/scenarios";
const MEASURES = ["auto_revenue", "car_units", "service_revenue", "service_visits"];
/** Targets are set against the same months last year, the one comparison every measure has. */
const TARGETS = [{ label: "Floor", factor: 0.9, note: "At least 90% of the same months last year" }, { label: "Match", factor: 1, note: "At least the same months last year" }, { label: "Stretch", factor: 1.1, note: "At least 10% above the same months last year" }];

export default function MonteCarlo({ searchParams }: { searchParams: Search }) {
  const model = loadModel();
  const key = MEASURES.includes(one(searchParams.measure) ?? "") ? (one(searchParams.measure) as string) : MEASURES[0];
  const wanted = one(searchParams.scenario) as Scenario, scenario: Scenario = wanted in SCENARIOS ? wanted : "baseline";
  const link = (m: string, sc: Scenario) => href(PATH, { measure: m === MEASURES[0] ? "" : m, scenario: sc === "baseline" ? "" : sc });
  const s = model.targets[key], inp = simInputs(model, s);
  if (!inp) return <><ScreenHeader path={PATH} sub="The model run has no tested range for this measure yet, so there is nothing to simulate." /></>;

  const factor = SCENARIOS[scenario].factor, sim = simulate(s, inp, factor), t = totals(s, factor), H = s.forecast.length;
  const money = s.unit.startsWith("QAR"), scale = money ? 1e6 : 1, show = shower(s);
  const p10 = quantile(sim.totals, 0.1), p50 = quantile(sim.totals, 0.5), p90 = quantile(sim.totals, 0.9);
  const decimals = money && (p90 - p10) / scale < 20 ? 1 : 0, unit = money ? "QAR m" : s.unit.startsWith("cars") ? "cars" : s.unit;
  const vs = (v: number) => signedPct(v / sim.lastYear - 1), below = 1 - chanceAtLeast(sim.totals, sim.lastYear);
  const runs = inp.runs.toLocaleString("en-US"), months = `${monthLabel(s.forecast[0].ym)} to ${monthLabel(s.forecast[H - 1].ym)}`;

  const bins = histogram(sim.totals).map((b) => ({ x: (b.from + b.to) / 2 / scale, from: b.from / scale, to: b.to / scale, share: b.share }));
  const markers = [{ x: p10 / scale, label: "P10", p: 0.1 }, { x: p50 / scale, label: "P50", p: 0.5 }, { x: p90 / scale, label: "P90", p: 0.9 }];
  const curve = Array.from({ length: 99 }, (_, i) => ({ x: quantile(sim.totals, (i + 1) / 100) / scale, p: (i + 1) / 100 }));
  const fan = chartRows(s, 12, factor).map((r, i, all) => {
    const m = sim.monthly[i - (all.length - H)];
    return { label: r.label, actual: r.actual === null ? null : r.actual / scale, forecast: r.forecast === null ? null : r.forecast / scale, range: m ? [m.p10 / scale, m.p90 / scale] as [number, number] : r.range ? [r.range[0] / scale, r.range[1] / scale] as [number, number] : null };
  });
  const byScenario = SCENARIO_KEYS.map((k) => { const x = simulate(s, inp, SCENARIOS[k].factor); return { k, mean: x.mean, p10: quantile(x.totals, 0.1), p90: quantile(x.totals, 0.9), match: chanceAtLeast(x.totals, x.lastYear), box: boxOf(SCENARIOS[k].label, x.totals)! }; });
  const together = [{ label: "Months go wrong independently", rho: 0 }, { label: "As measured in the replay", rho: inp.rho }, { label: "Months all go wrong the same way", rho: 1 }].map((r) => { const x = simulate(s, inp, factor, r.rho).totals; return { ...r, p10: quantile(x, 0.1), p90: quantile(x, 0.9) }; });

  return (
    <>
      <ScreenHeader path={PATH} title="What-if Scenario & Monte Carlo Simulation" sub={<>The forecast gives one figure per month. This screen asks what the six-month total could really turn out to be: it replays {months} {runs} times, each time with errors the size the model made when it was tested, and counts the results. Every input is read from the forecasting model&apos;s run.</>} />

      <div className="filters">
        <ChipGroup id="f-measure" label="Measure" items={MEASURES.map((m) => ({ key: m, text: model.targets[m].label, href: link(m, scenario), on: m === key }))} />
        <ChipGroup id="f-scenario" label="What-if" items={SCENARIO_KEYS.map((k) => ({ key: k, text: SCENARIOS[k].label, href: link(key, k), on: k === scenario }))} />
      </div>

      <div className="kpis">
        <Kpi label="Expected total" value={show(sim.mean)} change={`${vs(sim.mean)} on the same months last year`} tone={sim.mean >= sim.lastYear ? "good" : "bad"} note={`Average of ${runs} runs`} />
        <Kpi label="P10, a poor outcome" value={show(p10)} change={`${vs(p10)} on last year`} tone="flat" note="1 run in 10 ended below this" />
        <Kpi label="P50, the middle" value={show(p50)} change={`${vs(p50)} on last year`} tone="flat" note="Half the runs ended below this" />
        <Kpi label="P90, a good outcome" value={show(p90)} change={`${vs(p90)} on last year`} tone="flat" note="1 run in 10 ended above this" />
        <Kpi label="Chance of ending below last year" value={pct(below)} change={`Same months last year: ${show(sim.lastYear)}`} tone={below > 0.5 ? "bad" : below < 0.25 ? "good" : "flat"} />
      </div>

      <div className="card">
        <p className="eyebrow"><span>In plain words</span><span className="tag">{SCENARIOS[scenario].label}</span></p>
        <ul className="notes" style={{ color: "var(--ink)" }}>
          <li>Over {months}, {s.label.toLowerCase()} is most likely to total about {show(p50)}. Eight runs in ten ended between {show(p10)} and {show(p90)}.</li>
          <li>The chance of ending below the same months last year ({show(sim.lastYear)}) is {pct(below, 0)}.</li>
          <li>{scenario === "baseline" ? "This is the model's forecast with nothing added." : `${SCENARIOS[scenario].note} The model's own forecast totals ${show(totals(s).next)}.`}</li>
          <li>Adding up the monthly ranges, as the forecast screens do, gives {t.low !== null && t.high !== null ? `${show(t.low)} to ${show(t.high)}` : "no range"}. The simulated range is narrower because a bad month is partly offset by a better one.</li>
        </ul>
      </div>

      <div className="grid2">
        <div className="card">
          <h2>How the {runs} runs ended</h2>
          <p className="hint">Each bar is a band of totals ({unit}) and its height is the share of runs that ended there. Grey bars are below the same months last year. Tall in the middle means that outcome is likely.</p>
          <OutcomeHistogram bins={bins} markers={markers} threshold={sim.lastYear / scale} unit={unit} decimals={decimals}
            summary={`Distribution of the simulated six-month total of ${s.label}: one in ten runs below ${show(p10)}, half below ${show(p50)}, nine in ten below ${show(p90)}.`} />
        </div>
        <div className="card">
          <h2>Chance of ending at or below a total</h2>
          <p className="hint">The same runs, added up from the left. Pick a total on the bottom axis ({unit}) and read up to the chance of ending at or below it.</p>
          <CumulativeCurve points={curve} markers={markers} threshold={sim.lastYear / scale} thresholdLabel="Same months last year" unit={unit} decimals={decimals}
            summary={`Cumulative chance for the six-month total of ${s.label}. ${pct(below, 0)} chance of ending below the same months last year, ${show(sim.lastYear)}.`} />
        </div>
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Chance of meeting a target</h2>
          <p className="hint">The share of runs that reached each target. Targets are set against the same months last year ({show(sim.lastYear)}); they are working figures, not agreed budgets.</p>
          <div className="gauges" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
            {TARGETS.map((g) => <Gauge key={g.label} label={`${g.label}: ${show(sim.lastYear * g.factor)}`} value={chanceAtLeast(sim.totals, sim.lastYear * g.factor)} note={g.note} />)}
          </div>
        </div>
        <div className="card">
          <h2>Key statistics</h2>
          <p className="hint">Six-month total, {runs} runs</p>
          <div className="table-wrap"><table>
            <tbody>
              <tr><td>Expected (average of the runs)</td><td className="num">{show(sim.mean)}</td></tr>
              <tr><td>Middle (P50)</td><td className="num">{show(p50)}</td></tr>
              <tr><td>Poor outcome (P10)</td><td className="num">{show(p10)}</td></tr>
              <tr><td>Good outcome (P90)</td><td className="num">{show(p90)}</td></tr>
              <tr><td>Typical distance from the average (standard deviation)</td><td className="num">{show(sim.sd)}</td></tr>
              <tr><td>That distance as a share of the average</td><td className="num">{pct(sim.sd / sim.mean)}</td></tr>
              <tr><td>{scenario === "baseline" ? "The model's forecast" : "The forecast under this what-if"}, months added up</td><td className="num">{show(t.next)}</td></tr>
              <tr><td>Same months last year</td><td className="num">{show(sim.lastYear)}</td></tr>
            </tbody>
          </table></div>
        </div>
      </div>

      <div className="card">
        <h2>Month by month: the last 12 months and the simulated range ahead</h2>
        <p className="hint">{unit}. The shaded band holds eight runs in ten for each month. It matches the model&apos;s own tested range, which is the check that the simulation is drawing errors of the right size.</p>
        <ForecastChart data={fan} todayLabel={monthLabel(s.trainedTo)} unit={unit} events={eventsFor(s.trainedTo - 11, s.forecast[H - 1].ym, "auto")}
          summary={`${s.label} for the last 12 months and the next ${H}. In ${monthLabel(sim.monthly[H - 1].ym)} eight runs in ten fall between ${show(sim.monthly[H - 1].p10)} and ${show(sim.monthly[H - 1].p90)}.`} />
        <ModelStrip model={model} series={s} />
      </div>

      <div className="card">
        <h2>What-if comparison</h2>
        <p className="hint">The same simulation under each assumption. Disruption and Recovery are assumptions laid over the model, not predictions.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">What-if</th><th scope="col" className="num">Expected</th><th scope="col" className="num">P10 to P90</th><th scope="col" className="num">Chance of matching last year</th></tr></thead>
          <tbody>
            {byScenario.map((r) => (
              <tr key={r.k}><td><Link href={link(key, r.k)} scroll={false}>{SCENARIOS[r.k].label}</Link>{r.k === scenario ? " (shown)" : ""}</td><td className="num" style={{ whiteSpace: "nowrap" }}>{show(r.mean)}</td>
                <td className="num" style={{ whiteSpace: "nowrap" }}>{show(r.p10)} to {show(r.p90)}</td><td className="num"><span className={r.match >= 0.5 ? "tag ok" : "tag risk"}>{pct(r.match, 0)}</span></td></tr>
            ))}
          </tbody>
        </table></div>
      </div>
      <div className="grid2">
        <div className="card">
          <p className="eyebrow"><span>Box plot</span><span className="tag">From the model run</span></p>
          <h2>The spread of outcomes under each what-if</h2>
          <p className="hint">Six-month total of {s.label.toLowerCase()}, {runs} runs each. The box holds the middle half of the runs and the white line is the middle run; the whiskers leave out the best and worst 5%. Where two boxes overlap, the what-ifs cannot be told apart by the result alone.</p>
          <BoxPlot rows={byScenario.map((r) => r.box)} fmt={money ? "m" : "int"}
            summary={`Simulated six-month totals by what-if: ${byScenario.map((r) => `${r.box.label} middle ${show(r.box.median)}, middle half ${show(r.box.q1)} to ${show(r.box.q3)}`).join("; ")}.`} />
        </div>
        <div className="card">
          <p className="eyebrow"><span>Dumbbell chart</span><span className="tag">From the model run</span></p>
          <h2>How the link between months widens the range</h2>
          <p className="hint">The same simulation with three strengths of link between months. The grey dot is a poor outcome (P10) and the blue dot a good one (P90); a longer line is a less certain total. The middle row is the link measured in the replay; the figures are in the table below.</p>
          <Dumbbell rows={together.map((r, i) => ({ label: ["Independent months", "As measured", "All the same way"][i], a: r.p10, b: r.p90, note: `Link ${r.rho.toFixed(2)}` }))} aName="P10" bName="P90" fmt={money ? "m" : "int"}
            summary={`P10 to P90 of the six-month total by strength of link between months: ${together.map((r) => `${r.label} ${show(r.p10)} to ${show(r.p90)}`).join("; ")}.`} />
        </div>
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Why months going wrong together matters</h2>
          <p className="hint">When a forecast starts too high it usually stays too high. In the replay of {inp.pairs} past forecasts the link between the error one month ahead and three months ahead was {inp.rho.toFixed(2)} (0 = none, 1 = complete). The stronger the link, the wider the total.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Assumption</th><th scope="col" className="num">Link</th><th scope="col" className="num">P10 to P90</th><th scope="col" className="num">Width</th></tr></thead>
            <tbody>
              {together.map((r) => (
                <tr key={r.label}><td>{r.rho === inp.rho ? <b>{r.label}</b> : r.label}</td><td className="num">{r.rho.toFixed(2)}</td><td className="num" style={{ whiteSpace: "nowrap" }}>{show(r.p10)} to {show(r.p90)}</td><td className="num">±{pct((r.p90 - r.p10) / 2 / p50)}</td></tr>
              ))}
            </tbody>
          </table></div>
        </div>
        <div className="card">
          <h2>What goes into the simulation</h2>
          <p className="hint">One row per month ahead, all read from the model run. The spread is the size of a typical error for that month, worked out from the tested range.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Month</th><th scope="col" className="num">Forecast</th><th scope="col" className="num">Tested range ({pct(inp.level, 0)})</th><th scope="col" className="num">Typical error</th></tr></thead>
            <tbody>
              {s.forecast.map((p, h) => (
                <tr key={p.ym}><td>{monthLabel(p.ym)}</td><td className="num">{show(p.value * factor(h))}</td><td className="num" style={{ whiteSpace: "nowrap" }}>{show((p.low as number) * factor(h))} to {show((p.high as number) * factor(h))}</td><td className="num">±{pct(inp.sigma[h])}</td></tr>
              ))}
            </tbody>
          </table></div>
        </div>
      </div>
      <div className="card">
        <h2>How it works, and what it leaves out</h2>
        <ol className="notes" style={{ color: "var(--ink)" }}>
          <li>Take the model&apos;s forecast for each of the next {H} months.</li>
          <li>For one run, draw an error for every month: partly one shared draw for the whole run, partly a separate draw per month.</li>
          <li>Apply the errors, add the {H} months up, and keep the total.</li>
          <li>Repeat {runs} times and sort the totals. P10, P50 and P90 are read straight off that list.</li>
        </ol>
        <ul className="notes">
          <li>In the replay the {pct(inp.level, 0)} range held the actual figure {s.score?.coverage == null ? "an untested share" : pct(s.score.coverage, 0)} of the time, so the true spread may be {s.score?.coverage != null && s.score.coverage < inp.level ? "a little wider" : "a little narrower"} than shown.</li>
          <li>Unplanned shocks (a war, a blockade) are not in the errors, because those months were taken out of training. Use the Disruption what-if for that.</li>
          <li>The design also lists inputs such as selling price, cost inflation and hotel occupancy with assumed ranges. They are left out: nothing in the data sets those ranges, and profit needs cost figures the project does not have.</li>
          <li>The draws are fixed, so the screen shows the same figures each time until the notebook is run again.</li>
        </ul>
      </div>
    </>
  );
}
