import Link from "next/link";
import { loadModel, ORIGIN_LABEL } from "@/lib/model";
import { monthLabel } from "@/lib/format";
import ScreenHeader from "@/components/ScreenHeader";
import Kpi from "@/components/Kpi";
import { Pipeline, ShareList } from "@/components/ModelBits";
import HeatTable, { HeatLegend } from "@/components/Heat";

export const metadata = { title: "S30 Feature Store · Alfardan Intelligence" };

export default function Features() {
  const m = loadModel(), nTargets = Object.keys(m.targets).length;
  const groups = [...new Set(m.features.map((f) => f.group))];
  const used = m.drivers.filter((d) => d.usedBy.length > 0);
  const label = (key: string) => m.targets[key]?.label ?? key;
  // Across all explained measures: the average share of the boosted-tree model's accuracy that comes from each kind of input.
  const explained = Object.values(m.targets).filter((t) => t.explain);
  const weight = groups.map((g) => ({ label: g, value: explained.reduce((a, t) => a + (t.explain!.importance[g] ?? 0), 0) / Math.max(1, explained.length), note: `${m.features.filter((f) => f.group === g).length} inputs` })).sort((a, b) => b.value - a.value);
  const heatMax = Math.max(0.01, ...explained.flatMap((t) => Object.values(t.explain!.importance)));

  return (
    <>
      <ScreenHeader path="/mlops/features" sub={<>The prepared inputs the forecasting models are allowed to use, where each comes from, and which forecasts use it. One rule governs all of them: an input must be known on the day the forecast is made.</>} />
      <Pipeline current="Features" />
      <div className="kpis four">
        <Kpi label="Prepared inputs" value={String(m.features.length)} change={`In ${groups.length} kinds`} tone="flat" />
        <Kpi label="Public data series" value={`${used.length} of ${m.drivers.length} in use`} change="A series is used only where it covers the forecast's history" tone="flat" />
        <Kpi label="Dated events" value={String(m.events.length)} change={`${m.events.filter((e) => e.planned).length} planned, ${m.events.filter((e) => !e.planned).length} unplanned`} tone="flat" />
        <Kpi label="Downloads cached" value={String(m.downloads.length)} change="Every web download is kept with its date" tone="flat" />
      </div>

      <div className="grid2">
        <div className="card">
          <h2>How much each kind of input matters</h2>
          <p className="hint">The share of the boosted-tree model&apos;s accuracy that comes from each kind of input, averaged over the {explained.length} forecasts it explains.</p>
          <ShareList rows={weight} caption={`Share of accuracy by kind of input: ${weight.map((w) => `${w.label} ${(w.value * 100).toFixed(0)}%`).join(", ")}.`} />
        </div>
        <div className="card">
          <h2>The rule: nothing from the future</h2>
          <ul className="notes">
            <li><b>Recent level</b> and <b>time of year</b> come from the measure&apos;s own history up to the forecast date.</li>
            <li><b>Ramadan and planned events</b> are known years ahead, so the model is told about them for the month being forecast.</li>
            <li><b>Economy</b> uses the latest <i>published</i> figure, as its change on a year earlier, never a figure from the forecast month.</li>
            <li><b>Unplanned shocks</b> (war, closures) are never given as a future fact. Their months are removed from the training history so the models do not treat them as normal.</li>
          </ul>
          <p className="hint" style={{ margin: "12px 0 0" }}>Breaking this rule is called leakage: the test scores look excellent and the forecast fails in use.</p>
        </div>
      </div>

      {explained.length ? <div className="card">
        <p className="eyebrow"><span>Heat table</span><span className="tag">From the model run</span></p>
        <h2>Which kind of input each forecast leans on</h2>
        <p className="hint">Each row is one forecast and adds up to 100%: the share of the boosted-tree model&apos;s accuracy that comes from each kind of input. A darker cell means the forecast leans on that kind more. The card above shows the average of these rows.</p>
        <HeatLegend low="0%" high={`${(heatMax * 100).toFixed(0)}%`} />
        <HeatTable corner="Forecast" columns={weight.map((w) => w.label)} caption="Share of the boosted-tree model's accuracy from each kind of input, by forecast."
          rows={explained.map((t) => ({ label: t.label, note: ORIGIN_LABEL[t.origin], cells: weight.map((w) => { const v = t.explain!.importance[w.label]; return v == null ? null : { text: `${(v * 100).toFixed(0)}%`, title: `${t.label}: ${w.label} ${(v * 100).toFixed(1)}%`, level: v / heatMax }; }) }))} />
      </div> : null}

      <div className="card">
        <h2>Prepared inputs</h2>
        <p className="hint">Built the same way for every forecast by one function in the notebook, so a definition cannot differ between models.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Input</th><th scope="col">Kind</th><th scope="col">Meaning</th><th scope="col">Name in the notebook</th><th scope="col" className="num">Forecasts using it</th></tr></thead>
          <tbody>{m.features.map((f) => (
            <tr key={f.name}><td>{f.label}</td><td><span className="tag">{f.group}</span></td><td>{f.what}</td><td><code>{f.name}</code></td><td className="num" title={f.usedBy.map(label).join(", ")}>{f.usedBy.length} of {nTargets}</td></tr>
          ))}</tbody>
        </table></div>
      </div>

      <div className="card" id="sources">
        <h2>Public data behind the economy inputs</h2>
        <p className="hint">Downloaded by the notebook from each publisher&apos;s data interface and cached. A series that stops early or starts late is not used, which is checked automatically for every forecast.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Series</th><th scope="col">Publisher</th><th scope="col">Covers</th><th scope="col" className="num">Months</th><th scope="col">Used by</th></tr></thead>
          <tbody>{m.drivers.map((d) => (
            <tr key={d.name}><td>{d.label}</td><td>{d.publisher}</td><td>{monthLabel(d.from)} to {monthLabel(d.to)}</td><td className="num">{d.months}</td>
              <td>{d.usedBy.length ? d.usedBy.map(label).join(", ") : <span className="tag warn">Not used: does not cover any forecast&apos;s recent history</span>}</td></tr>
          ))}</tbody>
        </table></div>
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Dated events</h2>
          <p className="hint">Researched and entered by hand with their dates, in <code>notebooks/events.csv</code>. Ramadan dates come from the calendar.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Event</th><th scope="col">Months</th><th scope="col">How the models treat it</th></tr></thead>
            <tbody>{m.events.map((e) => (
              <tr key={e.name + e.from}><td>{e.name}</td><td>{e.from === e.to ? monthLabel(e.from) : `${monthLabel(e.from)} to ${monthLabel(e.to)}`}</td>
                <td>{e.shock ? <span className="tag warn">Months removed from training</span> : e.planned ? <span className="tag ok">Told in advance</span> : <span className="tag">Marked only</span>}</td></tr>
            ))}</tbody>
          </table></div>
        </div>
        <div className="card">
          <h2>Tables and downloads</h2>
          <p className="hint">The business tables the measures are built from, then every web download of the last run. <Link href="/mlops/registry">Run details</Link>.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Source</th><th scope="col">Kind</th><th scope="col" className="num">Rows</th><th scope="col">Fetched</th></tr></thead>
            <tbody>
              {m.run.inputs.map((i) => <tr key={i.contract}><td>{i.contract.replace(/_/g, " ")}</td><td><span className="tag">{ORIGIN_LABEL[i.origin] ?? i.origin}</span></td><td className="num">{i.rows.toLocaleString("en-US")}</td><td>to {i.last_day}</td></tr>)}
              {m.downloads.map((d) => <tr key={d.source}><td>{d.source.replace(/[-_]/g, " ")}</td><td><span className="tag ok">Real public data</span></td><td className="num">{d.rows.toLocaleString("en-US")}</td><td>{d.fetched ?? "–"}{d.status === "cache" ? " (cached)" : ""}</td></tr>)}
            </tbody>
          </table></div>
        </div>
      </div>
    </>
  );
}
