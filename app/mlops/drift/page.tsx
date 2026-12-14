import Link from "next/link";
import { driftState, loadModel, ORIGIN_LABEL, type DriftState } from "@/lib/model";
import { monthLabel, pct, signedPct, signedPts } from "@/lib/format";
import { href, one, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import { ChipGroup } from "@/components/Filters";
import Kpi from "@/components/Kpi";
import { Trend } from "@/components/Charts";
import { Pipeline } from "@/components/ModelBits";
import { AMBER, GREY } from "@/lib/colors";
import { BoxPlot, Dumbbell } from "@/components/Viz";
import { boxOf, type Box } from "@/lib/stats";

export const metadata = { title: "S29 Model Drift · Alfardan Intelligence" };
const TAG: Record<DriftState, string> = { "Steady": "tag ok", "Getting worse": "tag risk", "Runs low": "tag warn", "Runs high": "tag warn", "Not tested": "tag" };

export default function Drift({ searchParams }: { searchParams: Search }) {
  const m = loadModel(), targets = Object.values(m.targets), tested = targets.filter((t) => t.score);
  const s = tested.find((t) => t.key === one(searchParams.target)) ?? tested.find((t) => t.key === m.diagnostics.target) ?? tested[0];
  const states = targets.map((t) => ({ t, ...driftState(t) }));
  const covered = tested.filter((t) => t.score!.coverage != null), coverage = covered.reduce((a, t) => a + (t.score!.coverage as number), 0) / Math.max(1, covered.length);
  const byOrigin = s.score!.byOrigin.map((r) => ({ label: monthLabel(r.ym), model: r.mape, naive: r.naive }));
  // One box per forecast: the spread of its monthly misses across the replay, not only the two half averages.
  const boxes = tested.map((t) => boxOf(t.label, t.score!.byOrigin.map((r) => r.mape))).filter((b): b is Box => b !== null);
  const d = m.diagnostics, focus = m.targets[d.target], boosted = d.finalTest.find((r) => r.model.startsWith("boosting")), lastMonth = d.finalTest.find((r) => r.model.startsWith("last month"));

  return (
    <>
      <ScreenHeader path="/mlops/drift" sub={<>Whether each forecast is still as accurate as it was, and whether it has started to lean high or low. Worked out from the notebook&apos;s replay of past months, where the models are retrained every month as they would be in use.</>} />
      <Pipeline current="Replay test" />
      <div className="kpis four">
        <Kpi label="Forecasts watched" value={String(tested.length)} change={`${targets.length - tested.length} too short to test`} tone="flat" />
        <Kpi label="Steady" value={`${states.filter((x) => x.state === "Steady").length} of ${tested.length}`} change="Miss not growing, no lean" tone="good" />
        <Kpi label="Leaning high or low" value={String(states.filter((x) => x.state === "Runs low" || x.state === "Runs high").length)} change="Bias over 10% in the later half of the test" tone={states.some((x) => x.state === "Runs low" || x.state === "Runs high") ? "bad" : "good"} />
        <Kpi label="Range holds" value={pct(coverage, 0)} change={`Target ${pct(m.run.rangeLevel, 0)}: how often the actual figure landed inside the stated range`} tone={Math.abs(coverage - m.run.rangeLevel) < 0.06 ? "good" : "flat"} />
      </div>

      <div className="card">
        <h2>Drift checks</h2>
        <p className="hint">The replay is split into an earlier and a later half. A miss that grows between them, or a forecast that leans one way, is the sign that the world has moved away from what the models learned.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Forecast</th><th scope="col">Data</th><th scope="col" className="num">Miss, earlier half</th><th scope="col" className="num">Miss, later half</th><th scope="col" className="num">Change</th><th scope="col" className="num">Lean, later half</th><th scope="col" className="num">Range held</th><th scope="col">State</th><th scope="col">Suggested action</th></tr></thead>
          <tbody>{states.map(({ t, state, action }) => (
            <tr key={t.key}>
              <td>{t.score ? <a href={href("/mlops/drift", { target: t.key })}>{t.label}</a> : t.label}</td><td><span className={t.origin === "public" ? "tag ok" : "tag"}>{ORIGIN_LABEL[t.origin]}</span></td>
              <td className="num">{t.score ? pct(t.score.earlier) : "–"}</td><td className="num">{t.score ? pct(t.score.later) : "–"}</td><td className="num" style={{ whiteSpace: "nowrap" }}>{t.score ? signedPts(t.score.later - t.score.earlier) : "–"}</td>
              <td className="num">{t.score ? signedPct(t.score.biasLater) : "–"}</td><td className="num">{t.score?.coverage != null ? pct(t.score.coverage, 0) : "–"}</td>
              <td><span className={TAG[state]}>{state}</span></td><td>{action}</td>
            </tr>
          ))}</tbody>
        </table></div>
      </div>

      <div className="grid2">
        <div className="card">
          <p className="eyebrow"><span>Dumbbell</span><span className="tag">From the model run</span></p>
          <h2>Has the miss grown? Earlier half against later half</h2>
          <p className="hint">One row per forecast. The grey dot is the average miss in the earlier half of the replay, the blue dot the later half. A long line running right means the forecast has got worse; running left, better.</p>
          <Dumbbell rows={tested.map((t) => ({ label: t.label, a: t.score!.earlier, b: t.score!.later, note: ORIGIN_LABEL[t.origin] }))} aName="Earlier half" bName="Later half" fmt="pct"
            summary={`Average miss, earlier half against later half of the replay: ${tested.map((t) => `${t.label} ${pct(t.score!.earlier)} then ${pct(t.score!.later)}`).join(", ")}.`} />
        </div>
        <div className="card">
          <p className="eyebrow"><span>Box plot</span><span className="tag">From the model run</span></p>
          <h2>How much the miss varies from month to month</h2>
          <p className="hint">Each row gathers the average miss of the forecasts made in each replayed month. The box holds the middle half of those months, the white line is the middle month, and the whiskers hold 9 in 10. A wide box means accuracy is uneven, whatever the average says.</p>
          <BoxPlot rows={boxes} fmt="pct" summary={`Spread of monthly misses in the replay: ${boxes.map((b) => `${b.label} middle month ${pct(b.median)}, middle half ${pct(b.q1)} to ${pct(b.q3)}`).join("; ")}.`} />
        </div>
      </div>

      <div className="filters"><ChipGroup id="f-target" label="Forecast" items={tested.map((t) => ({ key: t.key, text: t.label, href: href("/mlops/drift", { target: t.key }), on: t.key === s.key }))} /></div>
      <div className="grid2">
        <div className="card">
          <h2>Miss over time: {s.label}</h2>
          <p className="hint">Average miss of the forecasts made in each month (one to six months ahead), beside what &ldquo;same month last year&rdquo; would have missed by. {ORIGIN_LABEL[s.origin]}.</p>
          <Trend data={byOrigin} percent series={[{ key: "model", name: "Forecast used", color: AMBER }, { key: "naive", name: "Same month last year", color: GREY, dashed: true }]}
            summary={`${s.label}: average miss by the month the forecast was made, from ${byOrigin[0].label} to ${byOrigin[byOrigin.length - 1].label}. Earlier half ${pct(s.score!.earlier)}, later half ${pct(s.score!.later)}.`} />
        </div>
        <div className="card">
          <h2>Miss by distance: {s.label}</h2>
          <p className="hint">Forecasts further ahead miss by more. A forecast is only worth using at a distance where it still beats the simple rule.</p>
          <Trend data={s.score!.byH.map((r) => ({ label: `${r.h} mo`, model: r.mape, naive: r.naive }))} percent series={[{ key: "model", name: "Forecast used", color: AMBER }, { key: "naive", name: "Same month last year", color: GREY, dashed: true }]}
            summary={`${s.label}: miss by months ahead. ${s.score!.byH.map((r) => `${r.h} months ${pct(r.mape)}`).join(", ")}.`} />
        </div>
      </div>

      {focus && boosted && lastMonth ? (
        <div className="card">
          <h2>A worked example of drift: {focus.label}</h2>
          <p className="hint">Real public data. One model was trained on the first 85% of the months and scored once on the last 15%, which it had never seen.</p>
          <ul className="notes">
            <li>On those unseen months the trained model missed by <b>{pct(boosted.MAPE / 100)}</b> and ran <b>{pct(Math.abs(boosted.bias) / 100)} {boosted.bias < 0 ? "low" : "high"}</b>.</li>
            <li>Simply using last month&apos;s value missed by <b>{pct(lastMonth.MAPE / 100)}</b>. A rule that follows the latest figure adapts faster than a model trained on an older level.</li>
            <li>The reason is a change of level: the market in the test months was far above anything in the training months. That is drift, and it is why the models are retrained every month and why this screen watches the lean.</li>
            <li>Across the full replay with monthly retraining, the forecast used misses by {pct(focus.score?.mape ?? 0)} against {pct(focus.score?.naiveMape ?? 0)} for same month last year, and still runs {pct(Math.abs(focus.score?.bias ?? 0))} {(focus.score?.bias ?? 0) < 0 ? "low" : "high"}.</li>
          </ul>
          <p className="hint" style={{ margin: "12px 0 0" }}>The training curve and the test table for this example are on <Link href={`/mlops/explainability?target=${d.target}#training`}>Explainable AI</Link>.</p>
        </div>
      ) : null}
    </>
  );
}
