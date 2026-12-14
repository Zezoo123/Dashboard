import Link from "next/link";
import { loadModel, modelName, ORIGIN_LABEL, TARGET_SCREEN, allSeries, ensemble } from "@/lib/model";
import { monthLabel, pct, signedPct } from "@/lib/format";
import ScreenHeader from "@/components/ScreenHeader";
import Kpi from "@/components/Kpi";
import { Pipeline } from "@/components/ModelBits";
import HeatTable, { HeatLegend } from "@/components/Heat";
import { Dumbbell } from "@/components/Viz";

export const metadata = { title: "S28 ML Model Registry · Alfardan Intelligence" };
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Qatar" });

export default function Registry() {
  const m = loadModel(), targets = Object.values(m.targets), tested = targets.filter((t) => t.score);
  const minutes = Math.round((Date.parse(m.run.finishedAt) - Date.parse(m.run.startedAt)) / 60000);
  const beats = tested.filter((t) => t.score!.mape < t.score!.naiveMape).length;
  // Each member's average miss across the tested targets, and how often it was the best single model.
  const memberRows = m.members.map((mem) => {
    const misses = tested.map((t) => t.score!.byModel[mem.key]).filter((v): v is number => v != null);
    const best = tested.filter((t) => { const e = Object.entries(t.score!.byModel).sort((a, b) => a[1] - b[1])[0]; return e && e[0] === mem.key; }).length;
    return { ...mem, miss: misses.length ? misses.reduce((a, b) => a + b, 0) / misses.length : null, best };
  });
  // Brand series are scored in the same replay; set each one's miss beside the simple rule's.
  const brandSets = Object.entries(m.brands).map(([key, set]) => ({ key, label: m.targets[key]?.label ?? key, origin: m.targets[key]?.origin ?? "sample", rows: Object.values(set).filter((b) => b.score).map((b) => ({ label: b.label, a: b.score!.naiveMape, b: b.score!.mape, note: `${b.score!.n} replayed forecasts` })) })).filter((x) => x.rows.length);
  const medianMiss = tested.reduce((a, t) => a + t.score!.mape, 0) / Math.max(1, tested.length);

  return (
    <>
      <ScreenHeader path="/mlops/registry" sub={<>The forecasting model behind every forecast on this site: what it is made of, when it was trained, on which data, and how each of its forecasts scored. Read from the notebook&apos;s latest run.</>} />
      <Pipeline current="Six models" />
      <div className="kpis four">
        <Kpi label="Model in use" value={m.run.version} change={m.run.model} tone="flat" note={`Status: ${m.run.status}`} />
        <Kpi label="Forecasts produced" value={String(allSeries(m).length)} change={`${targets.length} measures, ${allSeries(m).length - targets.length} brand series`} tone="flat" note={`${m.run.horizon} months ahead each`} />
        <Kpi label="Beats the simple rule" value={`${beats} of ${tested.length}`} change="Measures where it misses by less than same month last year" tone={beats === tested.length ? "good" : "flat"} />
        <Kpi label="Last trained" value={when(m.run.finishedAt).split(",")[0]} change={`Run took ${minutes} minutes`} tone="flat" note={when(m.run.finishedAt).split(", ")[1] ? `${when(m.run.finishedAt).split(", ")[1]} Doha time` : undefined} />
      </div>

      <div className="card">
        <h2>What the model is made of</h2>
        <p className="hint">Six models are trained for every measure and the middle of their six forecasts is used. Picking one winner per measure was tried and did worse on fresh months. Average miss is across the {tested.length} measures with enough history to test; the middle-of-six forecast averages {pct(medianMiss)}.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Model</th><th scope="col">Kind</th><th scope="col">What it does</th><th scope="col" className="num">Average miss</th><th scope="col" className="num">Best single model on</th></tr></thead>
          <tbody>{memberRows.map((r) => (
            <tr key={r.key}><td><b>{r.name}</b></td><td><span className="tag">{r.kind}</span></td><td>{r.what}</td><td className="num">{r.miss === null ? "–" : pct(r.miss)}</td><td className="num">{r.best} of {tested.length}</td></tr>
          ))}</tbody>
        </table></div>
      </div>

      <div className="card">
        <p className="eyebrow"><span>Heat table</span><span className="tag">From the model run</span></p>
        <h2>Which model does best on which measure</h2>
        <p className="hint">Each cell is one model&apos;s average miss on one measure in the replay. Colour compares models within a row: the darkest cell is the model that missed by least on that measure. The last column is the middle-of-six forecast the site uses.</p>
        <HeatLegend low="Largest miss in the row" high="Smallest miss" />
        <HeatTable corner="Measure" columns={[...m.members.map((x) => x.name), "Forecast used"]} caption="Average miss in the replay, by measure and model."
          rows={tested.map((t) => { const vals = [...m.members.map((x) => t.score!.byModel[x.key] ?? null), t.score!.mape], nums = vals.filter((v): v is number => v !== null), lo = Math.min(...nums), hi = Math.max(...nums); return { label: t.label, cells: vals.map((v) => v === null ? null : { text: pct(v), level: hi > lo ? (hi - v) / (hi - lo) : 0.5 }) }; })} />
      </div>

      <div className="card">
        <h2>What it forecasts, and how each has scored</h2>
        <p className="hint">Scores come from replaying the last {m.run.replayOrigins} months: at each one the models were trained only on what was known then. Bias above zero means forecasts ran high. Accuracy on sample data only shows the pipeline works.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Measure</th><th scope="col">Data</th><th scope="col">Trained to</th><th scope="col" className="num">Average miss</th><th scope="col" className="num">Same month last year</th><th scope="col" className="num">Bias</th><th scope="col" className="num">Range held</th><th scope="col">Shown on</th></tr></thead>
          <tbody>{targets.map((t) => (
            <tr key={t.key}>
              <td><Link href={`/mlops/explainability?target=${t.key}`}>{t.label}</Link></td><td><span className={t.origin === "public" ? "tag ok" : "tag"}>{ORIGIN_LABEL[t.origin]}</span></td><td>{monthLabel(t.trainedTo)}</td>
              <td className="num">{t.score ? pct(t.score.mape) : "–"}</td><td className="num">{t.score ? pct(t.score.naiveMape) : "–"}</td><td className="num">{t.score ? signedPct(t.score.bias) : "–"}</td>
              <td className="num">{t.score?.coverage != null ? pct(t.score.coverage, 0) : "–"}</td><td>{TARGET_SCREEN[t.key] ? <Link href={TARGET_SCREEN[t.key].path}>{TARGET_SCREEN[t.key].title}</Link> : "–"}</td>
            </tr>
          ))}</tbody>
        </table></div>
      </div>

      {brandSets.length ? <div className="grid2">
        {brandSets.map((x) => (
          <div className="card" key={x.key}>
            <p className="eyebrow"><span>Dumbbell</span><span className="tag">{ORIGIN_LABEL[x.origin]}</span></p>
            <h2>Brand forecasts against the simple rule: {x.label.toLowerCase()}</h2>
            <p className="hint">One row per brand, replayed over {m.run.brandReplayOrigins} past months. The grey dot is the average miss of repeating the same month last year, the blue dot is the forecast used. Blue to the left of grey means the forecast misses by less.</p>
            <Dumbbell rows={x.rows} aName="Same month last year" bName="Forecast used" fmt="pct" summary={`${x.label} by brand, average miss of the forecast used against same month last year: ${x.rows.map((r) => `${r.label} ${pct(r.b)} against ${pct(r.a)}`).join(", ")}.`} />
          </div>
        ))}
      </div> : null}

      <div className="grid2">
        <div className="card">
          <h2>Training run</h2>
          <p className="hint">Recorded by the notebook each time it runs.</p>
          <div className="table-wrap"><table><tbody>
            <tr><th scope="row">Model version</th><td>{modelName(m)}</td></tr>
            <tr><th scope="row">Built in</th><td><code>{m.run.artifact}</code></td></tr>
            <tr><th scope="row">Started</th><td>{when(m.run.startedAt)}</td></tr>
            <tr><th scope="row">Finished</th><td>{when(m.run.finishedAt)}</td></tr>
            <tr><th scope="row">Models combined</th><td>{ensemble(m).map((x) => x.name).join(", ")}; the middle value is used</td></tr>
            <tr><th scope="row">Forecast distance</th><td>1 to {m.run.horizon} months ahead, one model per distance for the machine-learning members</td></tr>
            <tr><th scope="row">Test</th><td>{m.run.replayOrigins} past months replayed per measure, {m.run.brandReplayOrigins} per brand series</td></tr>
            <tr><th scope="row">Range</th><td>{pct(m.run.rangeLevel, 0)} range from the {m.run.rangeWindow} most recent misses at each distance</td></tr>
            <tr><th scope="row">Left out of training</th><td>Months inside unplanned shocks: {m.run.shockGroups.join(", ")}</td></tr>
          </tbody></table></div>
        </div>
        <div className="card">
          <h2>Data it was trained on</h2>
          <p className="hint">The input tables follow the proposed ingestion contracts. An Alfardan export dropped into <code>data/alfardan/</code> replaces the sample for that table. <Link href="/mlops/features#sources">Public sources</Link> are listed with the features.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Input table</th><th scope="col">Data</th><th scope="col" className="num">Rows</th><th scope="col">Covers</th><th scope="col">Latest month</th></tr></thead>
            <tbody>{m.run.inputs.map((i) => (
              <tr key={i.contract}><td>{i.contract.replace(/_/g, " ")}</td><td><span className="tag">{ORIGIN_LABEL[i.origin] ?? i.origin}</span></td><td className="num">{i.rows.toLocaleString("en-US")}</td><td>{i.first_day} to {i.last_day}</td>
                <td>{i.lastMonthComplete ? <span className="tag ok">Complete, used</span> : <span className="tag warn">Incomplete, left out</span>}</td></tr>
            ))}</tbody>
          </table></div>
          <p className="hint" style={{ margin: "12px 0 0" }}>Results are also written as files shaped like the proposed database tables <code>analytics.forecast</code>, <code>ml.model</code>, <code>ml.model_version</code>, <code>ml.training_run</code> and <code>ml.model_metric</code>, in <code>notebooks/output/</code>.</p>
        </div>
      </div>
    </>
  );
}
