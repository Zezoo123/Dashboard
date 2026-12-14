import Link from "next/link";
import { allSeries, ensemble, explain, findSeries, groupPushes, loadModel, ORIGIN_LABEL, seriesTitle, shower, spread, TARGET_SCREEN } from "@/lib/model";
import { monthLabel, monthLong, pct, signedPct } from "@/lib/format";
import { href, one, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import { ChipGroup } from "@/components/Filters";
import Kpi from "@/components/Kpi";
import { Trend } from "@/components/Charts";
import { MemberLines } from "@/components/ModelCharts";
import { Pipeline, PushList, ShareList, WhyList } from "@/components/ModelBits";
import { AMBER, BLUE } from "@/lib/colors";
import { Waterfall } from "@/components/Viz";

export const metadata = { title: "S31 Explainable AI · Alfardan Intelligence" };

export default function Explainability({ searchParams }: { searchParams: Search }) {
  const m = loadModel(), targets = Object.values(m.targets);
  const s = findSeries(m, one(searchParams.target)) ?? m.targets.car_units ?? targets[0];
  const show = shower(s), title = seriesTitle(m, s), H = s.forecast.length, first = s.forecast[0], last = s.forecast[H - 1];
  const why = explain(s, m, show), pushes = groupPushes(s), sp = spread(s);
  const members = ensemble(m).filter((x) => x.key in first.members);
  const memberData = s.forecast.map((p) => ({ label: monthLabel(p.ym), median: p.value, lastYear: p.lastYear, ...p.members }));
  const importance = s.explain ? Object.entries(s.explain.importance).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value) : [];
  const features = s.explain ? [...s.explain.features].sort((a, b) => Math.abs(b.push) - Math.abs(a.push)) : [];
  const groups = s.explain ? [...new Set(s.explain.byH.flatMap((h) => Object.keys(h.groups)))] : [];
  const top = pushes[0], d = m.diagnostics, focus = m.targets[d.target], screen = TARGET_SCREEN[s.key.split(":")[0]];
  const brandKind = s.key.includes(":") ? s.key.split(":")[0] : null;
  // Next month in the linear model, in the series' own unit. The model works on a log scale, so each kind of input scales the
  // running figure by its push, largest first. What is left after the saved (rounded) pushes is shown as its own step, so the bars add up.
  const h1 = s.explain?.byH[0], qarUnit = s.unit.startsWith("QAR");
  const stepText = (v: number) => { const a = Math.abs(v), sign = v < 0 ? "\u2212" : "+"; const t = qarUnit ? (a / 1e6).toFixed(a < 1e7 ? 2 : 1) : a.toFixed(a < 100 ? 1 : 0); return Number(t) === 0 ? "0" : qarUnit ? `${sign}QAR ${t}m` : `${sign}${t}`; };
  const bridge: { label: string; value: number; text: string; total?: boolean }[] = [];
  if (h1) {
    let run = h1.usual;
    bridge.push({ label: "An average\nmonth", value: h1.usual, text: show(h1.usual), total: true });
    for (const [g, push] of Object.entries(h1.groups).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))) { const step = (run + 1) * push; run += step; bridge.push({ label: g.replace(/^(\S+ \S+) /, "$1\n"), value: step, text: stepText(step) }); }
    const rest = h1.forecast - run;
    if (Math.abs(rest) > Math.abs(h1.forecast) * 0.001) bridge.push({ label: "Rounding in\nsaved pushes", value: rest, text: stepText(rest) });
    bridge.push({ label: `Linear model,\n${monthLabel(first.ym)}`, value: h1.forecast, text: show(h1.forecast), total: true });
  }

  return (
    <>
      <ScreenHeader path="/mlops/explainability" sub={<>Why a forecast says what it says: what it is anchored to, which inputs push it up or down, how far the six models agree, and how one of them was trained. Pick any forecast the platform makes.</>} />
      <Pipeline current="Explanation" />
      <div className="filters">
        <ChipGroup id="f-target" label="Forecast" items={targets.map((t) => ({ key: t.key, text: t.label, href: href("/mlops/explainability", { target: t.key }), on: t.key === s.key || t.key === brandKind }))} />
      </div>
      {m.brands[brandKind ?? s.key] ? (
        <div className="filters">
          <ChipGroup id="f-brand" label="Brand" items={[{ key: "all", text: "All brands", href: href("/mlops/explainability", { target: brandKind ?? s.key }), on: !brandKind }, ...Object.values(m.brands[brandKind ?? s.key]).map((b) => ({ key: b.key, text: b.label, href: href("/mlops/explainability", { target: b.key }), on: b.key === s.key }))]} />
        </div>
      ) : null}

      <div className="kpis four">
        <Kpi label="Forecast explained" value={title} change={`${ORIGIN_LABEL[s.origin]}, trained to ${monthLabel(s.trainedTo)}`} tone="flat" note={screen ? `Shown on ${screen.title}` : undefined} />
        <Kpi label={`Next month, ${monthLabel(first.ym)}`} value={show(first.value)} change={first.lastYear ? `${signedPct(first.value / first.lastYear - 1)} on the same month last year` : "No figure a year earlier"} tone="flat" note={first.low != null && first.high != null ? `Likely ${show(first.low)} to ${show(first.high)}` : "No range yet"} />
        <Kpi label="Biggest push" value={top ? top.group : "–"} change={top ? `${signedPct(top.push)} against an average month` : "Too little history for the feature models"} tone="flat" />
        <Kpi label="Models span" value={pct(sp.reduce((a, x) => a + x.share, 0) / H, 0)} change="Gap between the highest and lowest model, as a share of the forecast" tone="flat" note={Object.keys(first.members).length > 1 ? `${Object.keys(first.members).length} models` : "One model only"} />
      </div>

      <div className="card">
        <h2>In plain words: {title}</h2>
        <p className="hint">Every sentence is built from numbers in the model run.{screen ? <> The forecast itself is on <Link href={screen.path}>{screen.title}</Link>.</> : null}</p>
        <WhyList why={why} />
      </div>

      {s.explain ? (
        <>
          <div className="grid2">
            <div className="card">
              <h2>What pushes the forecast up or down</h2>
              <p className="hint">The linear model&apos;s forecast is an average month plus a push from each input (its weight times how unusual the input is right now). The pushes add up exactly to that model&apos;s forecast. Averaged over the {H} months ahead.</p>
              <PushList rows={pushes.map((g) => ({ label: g.group, value: g.push }))} caption={`Push by kind of input: ${pushes.map((g) => `${g.group} ${signedPct(g.push)}`).join(", ")}.`} />
            </div>
            <div className="card">
              <h2>What the models rely on most</h2>
              <p className="hint">The boosted-tree model&apos;s view: share of its error reduction from each kind of input. When two different models lean on the same inputs, the signal is more believable.</p>
              <ShareList rows={importance} caption={`Share of accuracy by kind of input: ${importance.map((g) => `${g.label} ${pct(g.value, 0)}`).join(", ")}.`} />
            </div>
          </div>

          {h1 ? <div className="card">
            <p className="eyebrow"><span>Bridge chart</span><span className="tag">From the model run</span></p>
            <h2>From an average month to the forecast for {monthLong(first.ym)}</h2>
            <p className="hint">Read left to right. The first bar is an average month in the linear model&apos;s training history ({show(h1.usual)}). Each bar after it is what one kind of input adds (blue) or takes away (amber), largest first, ending at that model&apos;s forecast ({show(h1.forecast)}). The forecast the site uses is the middle of six models: {show(first.value)}.</p>
            <Waterfall steps={bridge} summary={`Linear model for ${monthLong(first.ym)}: an average month of ${show(h1.usual)}, then ${bridge.filter((b) => !b.total).map((b) => `${b.label.replace("\n", " ")} ${b.text}`).join(", ")}, giving ${show(h1.forecast)}.`} />
          </div> : null}

          <div className="grid2">
            <div className="card">
              <h2>Input by input, for {monthLong(first.ym)}</h2>
              <p className="hint">Each input&apos;s push on next month&apos;s forecast in the linear model, and how much the boosted trees rely on it.</p>
              <div className="table-wrap"><table>
                <thead><tr><th scope="col">Input</th><th scope="col">Kind</th><th scope="col" className="num">Push</th><th scope="col" className="num">Reliance</th></tr></thead>
                <tbody>{features.map((f) => (
                  <tr key={f.name}><td>{f.label}</td><td><span className="tag">{f.group}</span></td><td className="num"><span className={Math.abs(f.push) < 0.0005 ? "tag" : f.push > 0 ? "tag ok" : "tag risk"}>{signedPct(f.push)}</span></td><td className="num">{pct(f.importance, 0)}</td></tr>
                ))}</tbody>
              </table></div>
            </div>
            <div className="card">
              <h2>How the pushes change with distance</h2>
              <p className="hint">Further ahead, the latest months tell the model less and the time of year tells it more. One linear model is trained for each distance.</p>
              <div className="table-wrap"><table>
                <thead><tr><th scope="col">Kind of input</th>{s.explain.byH.map((h) => <th key={h.h} scope="col" className="num">{monthLabel(s.trainedTo + h.h)}</th>)}</tr></thead>
                <tbody>
                  {groups.map((g) => <tr key={g}><td>{g}</td>{s.explain!.byH.map((h) => <td key={h.h} className="num">{signedPct(h.groups[g] ?? 0)}</td>)}</tr>)}
                  <tr><th scope="row">Linear model&apos;s forecast</th>{s.explain.byH.map((h) => <td key={h.h} className="num" style={{ whiteSpace: "nowrap" }}><b>{show(h.forecast)}</b></td>)}</tr>
                  <tr><th scope="row">Forecast used (middle of six)</th>{s.forecast.map((p) => <td key={p.ym} className="num" style={{ whiteSpace: "nowrap" }}><b>{show(p.value)}</b></td>)}</tr>
                </tbody>
              </table></div>
            </div>
          </div>
        </>
      ) : (
        <div className="card"><h2>No input-level explanation yet</h2><p className="hint">This series has too little history for the feature models, so it is forecast with {s.rule} alone. The explanation above covers what can be said.</p></div>
      )}

      {members.length > 1 ? (
        <div className="card">
          <h2>Six models and the one figure used</h2>
          <p className="hint">Each grey line is one model. The amber line is the middle of the six. Where the lines fan out the models disagree, and the forecast deserves less trust.</p>
          <MemberLines data={memberData} members={members.map((x) => ({ key: x.key, name: x.name }))} summary={`Six model forecasts for ${title}, ${monthLabel(first.ym)} to ${monthLabel(last.ym)}. The middle figure runs from ${show(first.value)} to ${show(last.value)}.`} />
          <div className="table-wrap" style={{ marginTop: 12 }}><table>
            <thead><tr><th scope="col">Model</th>{s.forecast.map((p) => <th key={p.ym} scope="col" className="num">{monthLabel(p.ym)}</th>)}<th scope="col" className="num">Its miss in the replay</th></tr></thead>
            <tbody>
              {members.map((x) => <tr key={x.key}><td>{x.name}</td>{s.forecast.map((p) => <td key={p.ym} className="num">{p.members[x.key] == null ? "–" : show(p.members[x.key] as number)}</td>)}<td className="num">{s.score?.byModel[x.key] != null ? pct(s.score.byModel[x.key]) : "–"}</td></tr>)}
              <tr><th scope="row">Middle of the six (used)</th>{s.forecast.map((p) => <td key={p.ym} className="num"><b>{show(p.value)}</b></td>)}<td className="num"><b>{s.score ? pct(s.score.mape) : "–"}</b></td></tr>
              <tr><td>Same month last year</td>{s.forecast.map((p) => <td key={p.ym} className="num">{p.lastYear == null ? "–" : show(p.lastYear)}</td>)}<td className="num">{s.score ? pct(s.score.naiveMape) : "–"}</td></tr>
            </tbody>
          </table></div>
        </div>
      ) : null}

      {focus ? (
        <div className="card" id="training">
          <h2>How one model is trained: {focus.label}</h2>
          <p className="hint">Real public data. The {d.split.train + d.split.validation + d.split.test} months are split in time order: {d.split.train} to train, {d.split.validation} to tune, {d.split.test} held back for one final test. Boosting adds one small tree per round; error is on the log scale.</p>
          <div className="grid2">
            <div>
              <Trend data={d.trainingCurve.map((r) => ({ label: String(r.round), train: r.train, validation: r.validation }))} decimals={2} series={[{ key: "train", name: "Error on training months", color: BLUE }, { key: "validation", name: "Error on validation months", color: AMBER }]}
                summary={`Training curve over 400 rounds. Error on the training months keeps falling; error on the validation months is lowest at ${d.bestRounds} rounds and then rises, which is over-fitting. Training stops at ${d.bestRounds} rounds.`} />
              <p className="hint" style={{ margin: "8px 0 0" }}>Validation error is lowest at <b>{d.bestRounds} rounds</b>. Past that the model memorises noise (over-fitting), so training stops there.</p>
            </div>
            <div className="table-wrap"><table>
              <thead><tr><th scope="col">On the unseen test months</th><th scope="col" className="num">Miss</th><th scope="col" className="num">Bias</th><th scope="col" className="num">MASE</th></tr></thead>
              <tbody>{d.finalTest.map((r) => <tr key={r.model}><td>{r.model[0].toUpperCase() + r.model.slice(1)}</td><td className="num">{pct(r.MAPE / 100)}</td><td className="num">{signedPct(r.bias / 100)}</td><td className="num">{r.MASE.toFixed(2)}</td></tr>)}</tbody>
            </table>
              <p className="hint" style={{ margin: "12px 0 0" }}>One month ahead in the replay, the forecast used was too low {d.residuals.tooLow} times out of {d.residuals.n} (average error {signedPct(d.residuals.mean)}), with no repeating month-to-month pattern (autocorrelation {d.residuals.lag1.toFixed(2)}, limit {d.residuals.limit.toFixed(2)}). <Link href="/mlops/drift">What that means for drift</Link>.</p>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
