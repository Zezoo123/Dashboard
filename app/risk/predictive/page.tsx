import Link from "next/link";
import { allSeries, driftState, loadModel, ORIGIN_LABEL, shower, TARGET_SCREEN, totals } from "@/lib/model";
import { monthLabel, pct, signedPct } from "@/lib/format";
import ScreenHeader from "@/components/ScreenHeader";
import Kpi from "@/components/Kpi";
import { Pipeline, PushList } from "@/components/ModelBits";
import { BoxPlot, Dumbbell } from "@/components/Viz";
import { boxOf, type Box } from "@/lib/stats";

export const metadata = { title: "S20 Predictive Analytics · Alfardan Intelligence" };

export default function Predictive() {
  const m = loadModel(), targets = Object.values(m.targets), tested = targets.filter((t) => t.score);
  const covered = tested.filter((t) => t.score!.coverage != null), coverage = covered.reduce((a, t) => a + (t.score!.coverage as number), 0) / Math.max(1, covered.length);
  const sorted = [...tested].sort((a, b) => a.score!.mape - b.score!.mape), median = sorted[Math.floor(sorted.length / 2)]?.score!.mape ?? 0;
  // One-month-ahead misses in the replay: forecast over actual, less one. Above zero means the forecast was too high.
  const misses = tested.map((t) => boxOf(t.label, t.score!.replay.filter((r) => r.h1 != null && r.actual > 0).map((r) => (r.h1 as number) / r.actual - 1))).filter((b): b is Box => b !== null);
  const signed = (v: number) => signedPct(Math.abs(v) < 0.0005 ? 0 : v);
  const beat = tested.map((t) => ({ label: t.label, a: t.score!.naiveMape, b: t.score!.mape, note: ORIGIN_LABEL[t.origin] }));
  const outlook = targets.map((t) => { const x = totals(t); return { t, x, change: x.sameMonthsLastYear ? x.next / x.sameMonthsLastYear - 1 : 0 }; });

  return (
    <>
      <ScreenHeader path="/risk/predictive" sub={<>Every forecast the platform produces, in one list: what it expects, how sure it is, and how accurate it has been. All of them come from the same model run and the same test.</>} />
      <Pipeline current="Screens" />
      <div className="kpis four">
        <Kpi label="Forecasts running" value={String(allSeries(m).length)} change={`${targets.length} measures and ${allSeries(m).length - targets.length} brand series`} tone="flat" note={`${m.run.horizon} months ahead`} />
        <Kpi label="Within stated range" value={pct(coverage, 0)} change={`Target ${pct(m.run.rangeLevel, 0)}, checked on replayed months`} tone={Math.abs(coverage - m.run.rangeLevel) < 0.06 ? "good" : "flat"} />
        <Kpi label="Median miss" value={pct(median)} change={`Across ${tested.length} tested forecasts`} tone="flat" />
        <Kpi label="Need watching" value={String(targets.filter((t) => !["Steady", "Not tested"].includes(driftState(t).state)).length)} change="Leaning high or low, or getting worse" tone="flat" note="See Model Drift" />
      </div>

      <div className="card">
        <h2>What the forecasts expect</h2>
        <p className="hint">Each forecast&apos;s next {m.run.horizon} months against the same months a year earlier.</p>
        <PushList rows={outlook.map(({ t, change }) => ({ label: t.label, value: change, note: `${ORIGIN_LABEL[t.origin]}, from ${monthLabel(t.trainedTo + 1)}` }))} up="Above the same months last year" down="Below"
          caption={`Forecast change on the same months last year: ${outlook.map(({ t, change }) => `${t.label} ${signedPct(change)}`).join(", ")}.`} />
      </div>

      <div className="grid2">
        <div className="card">
          <p className="eyebrow"><span>Box plot</span><span className="tag">From the model run</span></p>
          <h2>How far each forecast missed, one month ahead</h2>
          <p className="hint">Every replayed month&apos;s miss as a share of the actual figure. Right of 0% the forecast was too high, left of it too low. The box holds the middle half of the misses; a short box near zero is a steady forecast.</p>
          <BoxPlot rows={misses} fmt="pct"
            summary={`Spread of one-month-ahead misses in the replay: ${misses.map((b) => `${b.label} middle ${signed(b.median)}, middle half ${signed(b.q1)} to ${signed(b.q3)}`).join("; ")}.`} />
        </div>
        <div className="card">
          <p className="eyebrow"><span>Dumbbell chart</span><span className="tag">From the model run</span></p>
          <h2>The model against simply repeating last year</h2>
          <p className="hint">Average miss in the replay, lower is better. The grey dot is the miss from repeating the same month last year and the blue dot is the model. Blue to the left of grey means the model earns its keep.</p>
          <Dumbbell rows={beat} aName="Repeating last year" bName="The model" fmt="pct"
            summary={`Average miss, repeating last year against the model: ${beat.map((r) => `${r.label} ${pct(r.a)} against ${pct(r.b)}`).join("; ")}.`} />
        </div>
      </div>

      <div className="card">
        <h2>Forecast list</h2>
        <p className="hint">Open a forecast to see it on its own screen, or its name to see why it says what it says. Accuracy on sample data only shows the pipeline works.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Forecast</th><th scope="col">Data</th><th scope="col">Covers</th><th scope="col" className="num">Next {m.run.horizon} months</th><th scope="col" className="num">Likely range</th><th scope="col" className="num">On last year</th><th scope="col" className="num">Average miss</th><th scope="col">State</th><th scope="col">Shown on</th></tr></thead>
          <tbody>{outlook.map(({ t, x, change }) => { const show = shower(t), d = driftState(t); return (
            <tr key={t.key}>
              <td><Link href={`/mlops/explainability?target=${t.key}`}>{t.label}</Link></td><td><span className={t.origin === "public" ? "tag ok" : "tag"}>{ORIGIN_LABEL[t.origin]}</span></td>
              <td>{monthLabel(t.forecast[0].ym)} to {monthLabel(t.forecast[t.forecast.length - 1].ym)}</td><td className="num"><b>{show(x.next)}</b></td>
              <td className="num">{x.low !== null && x.high !== null ? `${show(x.low)} to ${show(x.high)}` : "–"}</td><td className="num">{signedPct(change)}</td>
              <td className="num">{t.score ? pct(t.score.mape) : "–"}</td><td><span className={d.state === "Steady" ? "tag ok" : d.state === "Not tested" ? "tag" : "tag warn"}>{d.state}</span></td>
              <td>{TARGET_SCREEN[t.key] ? <Link href={TARGET_SCREEN[t.key].path}>{TARGET_SCREEN[t.key].title}</Link> : "–"}</td>
            </tr>
          ); })}</tbody>
        </table></div>
      </div>
    </>
  );
}
