import Link from "next/link";
import { loadDb } from "@/lib/data";
import { eventsFor } from "@/lib/events";
import { seasonGrid } from "@/lib/automotive";
import { chartRows, ensemble, explain, groupPushes, loadModel, seriesFor, spread, sum, totals, type ModelSeries } from "@/lib/model";
import HeatTable, { HeatLegend } from "@/components/Heat";
import { monthLabel, monthLong, pct, signedPct, signedPts } from "@/lib/format";
import { href, one, readFilters, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import Filters, { ChipGroup } from "@/components/Filters";
import Kpi from "@/components/Kpi";
import { Trend } from "@/components/Charts";
import { ForecastChart } from "@/components/ForecastChart";
import { MemberLines } from "@/components/ModelCharts";
import { ModelStrip, PushList, ShareList, WhyList } from "@/components/ModelBits";
import { AMBER, BLUE, GREY } from "@/lib/colors";
import { SCENARIOS, type Scenario } from "@/lib/scenarios";
import { BoxPlot, Dumbbell } from "@/components/Viz";
import { boxOf, type Box } from "@/lib/stats";

const SHOWN = 24;
const units = (v: number) => Math.round(v).toLocaleString("en-US");
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];


export default function Forecasting({ searchParams }: { searchParams: Search }) {
  const db = loadDb(), model = loadModel();
  const { brand } = readFilters(db, searchParams);
  const wanted = one(searchParams.scenario) as Scenario;
  const scenario: Scenario = wanted in SCENARIOS ? wanted : "baseline";
  const factor = SCENARIOS[scenario].factor;
  const who = brand === "All" ? "all brands" : brand;
  const s = seriesFor(model, "car_units", brand);

  const season = seasonGrid(db, brand, 6);
  const seasonAll = season.flatMap((r) => r.months).filter((m): m is number => m !== null), seasonMin = Math.min(...seasonAll), seasonMax = Math.max(...seasonAll);
  const monthMean = MONTH_NAMES.map((_, m) => { const xs = season.map((r) => r.months[m]).filter((v): v is number => v !== null); return xs.reduce((t, x) => t + x, 0) / Math.max(1, xs.length); });
  const peak = monthMean.indexOf(Math.max(...monthMean)), trough = monthMean.indexOf(Math.min(...monthMean));

  if (!s) return (
    <>
      <ScreenHeader path="/automotive/forecast" sub={<>New-car sales forecast, {who}.</>} />
      <Filters path="/automotive/forecast" brands={db.brands} brand={brand} />
      <div className="card"><h2>No model forecast for {brand}</h2><p className="hint">The forecasting notebook has not produced a series for this brand. Run <code>notebooks/forecasting.ipynb</code> to refresh <code>data/model/forecast_model.json</code>.</p></div>
    </>
  );

  const H = s.forecast.length, t = totals(s, factor), base = totals(s);
  const first = s.forecast[0], last = s.forecast[H - 1];
  const data = chartRows(s, SHOWN, factor).map((r) => ({ ...r, forecast: r.forecast === null ? null : Math.round(r.forecast), range: r.range ? [Math.round(r.range[0]), Math.round(r.range[1])] as [number, number] : null }));
  const why = explain(s, model, (v) => `${units(v)} cars`);
  const members = ensemble(model).filter((m) => m.key in first.members);
  const memberData = s.forecast.map((p) => ({ label: monthLabel(p.ym), median: p.value, lastYear: p.lastYear, ...p.members }));
  const sp = spread(s), pushes = groupPushes(s);
  const importance = s.explain ? Object.entries(s.explain.importance).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value) : [];
  const replay = (s.score?.replay ?? []).filter((r) => r.h3 !== null && r.naive3 !== null).map((r) => ({ label: monthLabel(r.ym), actual: r.actual, h3: r.h3 as number, naive3: r.naive3 as number }));

  // By brand: each brand has its own model forecast. By model within a brand: the brand's forecast split by each model's share of the last six months.
  const brandRows = brand === "All"
    ? db.brands.flatMap((b) => { const bs = seriesFor(model, "car_units", b); if (!bs) return []; const bt = totals(bs, factor); return [{ label: b, link: href("/automotive/forecast", { brand: b, scenario: scenario === "baseline" ? "" : scenario }), before: bt.sameMonthsLastYear, after: bt.next, low: bt.low, high: bt.high, miss: bs.score?.mape ?? null }]; })
    : (() => {
        const recent = db.models.filter((m) => m.alfardan && m.brand === brand).map((m) => ({ name: m.name, sold: db.vehicles.filter((v) => v.modelKey === m.key && v.saleYm > s.trainedTo - H && v.saleYm <= s.trainedTo).length, lastYear: db.vehicles.filter((v) => v.modelKey === m.key && v.saleYm >= first.ym - 12 && v.saleYm <= last.ym - 12).length }));
        const all = sum(recent.map((r) => r.sold));
        return recent.sort((a, b) => b.sold - a.sold).map((r) => ({ label: r.name, link: null as string | null, before: r.lastYear, after: all ? (t.next * r.sold) / all : 0, low: all && t.low !== null ? (t.low * r.sold) / all : null, high: all && t.high !== null ? (t.high * r.sold) / all : null, miss: null as number | null }));
      })();

  // Spread of past misses: for every replayed month, how far the forecast made three months earlier was from what was sold.
  const misses = (series: ModelSeries, key: "h3" | "naive3" | "h1") => (series.score?.replay ?? []).flatMap((r) => { const f = r[key]; return f !== null && f !== undefined && r.actual > 0 ? [Math.abs(f - r.actual) / r.actual] : []; });
  const missRows = (brand === "All"
    ? [boxOf("All brands", misses(s, "h3")), ...db.brands.map((b) => { const bs = seriesFor(model, "car_units", b); return bs ? boxOf(b, misses(bs, "h3")) : null; })]
    : [boxOf("1 month ahead", misses(s, "h1")), boxOf("3 months ahead", misses(s, "h3")), boxOf("Same month last year", misses(s, "naive3"))]
  ).filter((b): b is Box => b !== null && b.n >= 4);
  const pairRows = brandRows.filter((r) => r.before > 0 || r.after > 0).map((r) => ({ label: r.label, a: r.before, b: Math.round(r.after), note: r.low !== null && r.high !== null ? `Likely ${units(r.low)} to ${units(r.high)}` : undefined }));

  return (
    <>
      <ScreenHeader path="/automotive/forecast" sub={<>New-car sales for the next {H} months, {who}. The forecast is the middle of six models trained in the forecasting notebook, each tested by replaying past months. Every figure below can be traced to that run.</>} />
      <Filters path="/automotive/forecast" brands={db.brands} brand={brand} />
      <div className="filters">
        <ChipGroup id="f-scenario" label="Scenario" items={(Object.keys(SCENARIOS) as Scenario[]).map((k) => ({ key: k, text: SCENARIOS[k].label, href: href("/automotive/forecast", { brand, scenario: k === "baseline" ? "" : k }), on: k === scenario }))} />
      </div>

      <div className="kpis four">
        <Kpi label={`Next ${H} months`} value={`${units(t.next)} cars`} change={`${signedPct(t.next / t.sameMonthsLastYear - 1)} on the same months last year`} tone={t.next >= t.sameMonthsLastYear ? "good" : "bad"} note={t.low !== null && t.high !== null ? `Likely ${units(t.low)} to ${units(t.high)}` : undefined} />
        <Kpi label="Next month" value={`${units(first.value * factor(0))} cars`} change={first.lastYear ? `${signedPct((first.value * factor(0)) / first.lastYear - 1)} on ${monthLabel(first.ym - 12)}` : monthLong(first.ym)} tone={first.lastYear && first.value * factor(0) >= first.lastYear ? "good" : "bad"} note={monthLong(first.ym)} />
        <Kpi label="Typical error" value={s.score ? pct(s.score.mape) : "–"} change={s.score ? `Same month last year would miss by ${pct(s.score.naiveMape)}` : "Too little history to test"} tone={s.score && s.score.mape < s.score.naiveMape ? "good" : "flat"} note={s.score ? `${s.score.n} past forecasts replayed` : undefined} />
        <Kpi label="Model agreement" value={`±${pct(sum(sp.map((x) => x.share)) / H / 2, 0)}`} change="Half the gap between the highest and lowest of the six models" tone="flat" note="Narrow means the models agree" />
      </div>

      <div className="card">
        <h2>Cars sold per month: {SHOWN} months back, {H} months ahead</h2>
        <p className="hint">Numbers and shading mark real-world events, listed under the chart. {SCENARIOS[scenario].note}{scenario === "baseline" ? "" : ` The model's own forecast is ${units(base.next)} cars.`}</p>
        <ForecastChart data={data} todayLabel={monthLabel(s.trainedTo)} unit="cars" events={eventsFor(s.trainedTo - SHOWN + 1, last.ym, "auto")}
          summary={`${brand === "All" ? "All brands" : brand} sold ${units(t.lastSame)} cars in the last ${H} months. The forecast for the next ${H} months is ${units(t.next)} cars${t.low !== null && t.high !== null ? `, likely between ${units(t.low)} and ${units(t.high)}` : ""}.`} />
        <ModelStrip model={model} series={s} />
      </div>

      <div className="card" id="why">
        <h2>Why the forecast says this</h2>
        <p className="hint">Each statement is worked out from the model run, not written by hand.{scenario === "baseline" ? "" : " It explains the model's own forecast; the scenario is an assumption on top of it."} Deeper detail is on <Link href={`/mlops/explainability?target=${encodeURIComponent(s.key)}`}>Explainable AI</Link>.</p>
        <WhyList why={why} />
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Six models and the one figure used</h2>
          <p className="hint">Each grey line is one model&apos;s forecast. The amber line is the middle of the six, which is what the screen reports. Where the grey lines fan out, the models disagree and the forecast is less sure.</p>
          <MemberLines data={memberData} members={members.map((m) => ({ key: m.key, name: m.name }))}
            summary={`Forecasts from ${members.length} models for ${monthLabel(first.ym)} to ${monthLabel(last.ym)}. The middle figure runs from ${units(first.value)} to ${units(last.value)} cars; the models differ most in ${monthLong([...sp].sort((a, b) => b.share - a.share)[0].ym)}.`} />
        </div>
        <div className="card">
          <h2>Month by month</h2>
          <p className="hint">The forecast beside the same month a year earlier, and the lowest and highest of the six models.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Month</th><th scope="col" className="num">Last year</th><th scope="col" className="num">Forecast</th><th scope="col" className="num">Change</th><th scope="col" className="num">Likely range</th><th scope="col" className="num">Models say</th></tr></thead>
            <tbody>
              {s.forecast.map((p, h) => { const v = p.value * factor(h); return (
                <tr key={p.ym}>
                  <td style={{ whiteSpace: "nowrap" }}>{monthLabel(p.ym)}</td><td className="num">{p.lastYear === null ? "–" : units(p.lastYear)}</td><td className="num"><b>{units(v)}</b></td>
                  <td className="num">{p.lastYear ? <span className={v >= p.lastYear ? "tag ok" : "tag risk"}>{signedPct(v / p.lastYear - 1)}</span> : "–"}</td>
                  <td className="num">{p.low !== null && p.high !== null ? `${units(p.low * factor(h))} to ${units(p.high * factor(h))}` : "–"}</td>
                  <td className="num">{units(sp[h].low)} to {units(sp[h].high)}</td>
                </tr>
              ); })}
            </tbody>
          </table></div>
        </div>
      </div>

      {s.explain ? (
        <div className="grid2">
          <div className="card">
            <h2>What pushes the forecast up or down</h2>
            <p className="hint">From the linear model, averaged over the {H} months: how far each kind of input moves the forecast away from an average month in its history. This explains one of the six models exactly; the others broadly follow the same inputs.</p>
            <PushList rows={pushes.map((g) => ({ label: g.group, value: g.push }))} caption={`How each kind of input moves the forecast: ${pushes.map((g) => `${g.group} ${signedPct(g.push)}`).join(", ")}.`} />
          </div>
          <div className="card">
            <h2>What the models rely on most</h2>
            <p className="hint">From the boosted-tree model: the share of its accuracy that comes from each kind of input. A high share means the forecast leans on it, in either direction.</p>
            <ShareList rows={importance} caption={`Share of the boosted-tree model's accuracy by kind of input: ${importance.map((g) => `${g.label} ${pct(g.value, 0)}`).join(", ")}.`} />
          </div>
        </div>
      ) : null}

      {s.score && replay.length > 3 ? (
        <div className="grid2">
          <div className="card">
            <h2>Would it have been right before?</h2>
            <p className="hint">For each past month: what was sold, what this method forecast three months earlier, and what &ldquo;same month last year&rdquo; would have said.</p>
            <Trend data={replay} series={[{ key: "actual", name: "Actual", color: BLUE }, { key: "h3", name: "Forecast made 3 months earlier", color: AMBER, dashed: true }, { key: "naive3", name: "Same month last year", color: GREY, dashed: true }]}
              summary={`Past forecasts against actual sales for ${replay.length} months. The forecast missed by ${pct(s.score.mape)} on average across one to six months ahead, against ${pct(s.score.naiveMape)} for same month last year.`} />
          </div>
          <div className="card">
            <h2>How the miss grows with distance</h2>
            <p className="hint">Average miss in the replay by how many months ahead the forecast was made. {s.score.coverage !== null ? `The stated range held the actual figure ${pct(s.score.coverage, 0)} of the time, against a target of ${pct(model.run.rangeLevel, 0)}.` : ""}</p>
            <div className="table-wrap"><table>
              <thead><tr><th scope="col">Months ahead</th><th scope="col" className="num">This forecast</th><th scope="col" className="num">Same month last year</th><th scope="col" className="num">Better by</th></tr></thead>
              <tbody>{s.score.byH.map((r) => <tr key={r.h}><td>{r.h}</td><td className="num">{pct(r.mape)}</td><td className="num">{pct(r.naive)}</td><td className="num"><span className={r.mape <= r.naive ? "tag ok" : "tag risk"}>{signedPts(r.naive - r.mape)}</span></td></tr>)}</tbody>
            </table></div>
            <p className="hint" style={{ margin: "12px 0 0" }}>Earlier half of the replay {pct(s.score.earlier)}, later half {pct(s.score.later)}. <Link href="/mlops/drift">See whether accuracy is drifting</Link>.</p>
          </div>
        </div>
      ) : null}

      {missRows.length > 1 || pairRows.length > 1 ? (
        <div className={missRows.length > 1 && pairRows.length > 1 ? "grid2" : undefined}>
          {missRows.length > 1 ? (
            <div className="card">
              <p className="eyebrow"><span>Box plot</span><span className="tag">From the model run</span></p>
              <h2>How far off past forecasts were{brand === "All" ? ", by brand" : ""}</h2>
              <p className="hint">{brand === "All" ? "Each row is a brand: the miss of the forecast made three months ahead, for every replayed month." : `Each row is one way of forecasting ${brand}, with its miss for every replayed month.`} The box holds the middle half of the misses and the white line is the typical one. A box further left and narrower is a more dependable forecast.</p>
              <BoxPlot rows={missRows} fmt="pct" summary={`Typical miss in the replay: ${missRows.map((r) => `${r.label} ${pct(r.median)}, middle half ${pct(r.q1)} to ${pct(r.q3)}`).join("; ")}.`} />
            </div>
          ) : null}
          {pairRows.length > 1 ? (
            <div className="card">
              <p className="eyebrow"><span>Dumbbell chart</span><span className="tag">From the model run</span></p>
              <h2>Last year against the forecast, {brand === "All" ? "by brand" : "by model"}</h2>
              <p className="hint">Grey is cars sold in the same {H} months last year, blue is the forecast for the next {H}{scenario === "baseline" ? "" : ` under the ${SCENARIOS[scenario].label.toLowerCase()} scenario`}. The line between them is the change, also shown on the right.{brand === "All" ? "" : ` The ${brand} forecast is split by each model's recent share of sales.`}</p>
              <Dumbbell rows={pairRows} aName="Same months last year" bName={`Next ${H} months`} fmt="int"
                summary={`Same ${H} months last year against the forecast: ${pairRows.map((r) => `${r.label} ${units(r.a)} to ${units(r.b)}`).join("; ")}.`} />
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="card">
        <h2>Seasonal pattern</h2>
        <p className="hint">Cars sold in each month of each year. A brighter cell is a stronger month. On average {MONTH_NAMES[peak]} is the strongest month and {MONTH_NAMES[trough]} the weakest; this is the pattern the &ldquo;time of year&rdquo; inputs carry into the forecast.</p>
        <HeatTable corner="Year" columns={MONTH_NAMES} caption={`Cars sold by month and year, ${who}`}
          rows={season.map((r) => ({ label: String(r.year), cells: r.months.map((n, m) => n === null ? null : { text: String(n), level: seasonMax === seasonMin ? 0.5 : (n - seasonMin) / (seasonMax - seasonMin), title: `${MONTH_NAMES[m]} ${r.year}: ${n} cars` }) }))} />
        <HeatLegend low={`${seasonMin} cars`} high={`${seasonMax} cars`} />
      </div>

      <div className="card">
        <h2>{brand === "All" ? "By brand" : `${brand} by model`}</h2>
        <p className="hint">{brand === "All" ? "Each brand has its own forecast from the same six models, so rows may not add up exactly to the headline. Small brands have wide ranges." : `The ${brand} forecast split by each model's share of the last ${H} months of sales. Individual models are not forecast separately.`}</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">{brand === "All" ? "Brand" : "Model"}</th><th scope="col" className="num">Same {H} months last year</th><th scope="col" className="num">Next {H} months</th><th scope="col" className="num">Change</th><th scope="col" className="num">Likely range</th>{brand === "All" ? <th scope="col" className="num">Typical error</th> : null}</tr></thead>
          <tbody>
            {brandRows.map((r) => (
              <tr key={r.label}>
                <td>{r.link ? <a href={r.link}>{r.label}</a> : r.label}</td>
                <td className="num">{units(r.before)}</td><td className="num">{units(r.after)}</td>
                <td className="num"><span className={r.after >= r.before ? "tag ok" : "tag risk"}>{r.before === 0 ? "New" : signedPct(r.after / r.before - 1)}</span></td>
                <td className="num">{r.low !== null && r.high !== null ? `${units(r.low)} to ${units(r.high)}` : "–"}</td>{brand === "All" ? <td className="num">{r.miss === null ? "–" : pct(r.miss, 0)}</td> : null}
              </tr>
            ))}
          </tbody>
        </table></div>
      </div>
    </>
  );
}
