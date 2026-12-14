import Link from "next/link";
import { monthLabel, pct } from "@/lib/format";
import { chartRows, modelName, ORIGIN_LABEL, shower, totals, type ModelFile, type ModelSeries, type Why } from "@/lib/model";
import { eventsFor } from "@/lib/events";
import { ForecastChart } from "./ForecastChart";

const signed = (v: number, unit = "%") => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v * 100).toFixed(1)}${unit}`;

/** One line under any chart that shows a model forecast: which model, on what data, how accurate, and where to read more. */
export function ModelStrip({ model, series, note }: { model: ModelFile; series: ModelSeries; note?: string }) {
  return (
    <p className="model-strip">
      <span className="tag">{ORIGIN_LABEL[series.origin] ?? series.origin}</span>
      <span>Forecast by <Link href="/mlops/registry">{modelName(model)}</Link>: {series.rule === "median of six" ? "the middle of six models" : `one model (${series.rule})`}, trained on months up to {monthLabel(series.trainedTo)}.</span>
      {series.score ? <span>Average miss in the replay {pct(series.score.mape)}, against {pct(series.score.naiveMape)} for same month last year.</span> : <span>Too little history to test yet.</span>}
      {note ? <span>{note}</span> : null}
      <span className="model-links"><Link href={`/mlops/explainability?target=${encodeURIComponent(series.key)}`}>Why this forecast</Link><Link href="/mlops/drift">Is it still accurate</Link><Link href="/mlops/features">What it uses</Link></span>
    </p>
  );
}

/** The plain-sentence explanation as a two-column list. */
export function WhyList({ why }: { why: Why }) {
  return <dl className="why">{why.map((w) => <div key={w.title}><dt>{w.title}</dt><dd>{w.text}</dd></div>)}</dl>;
}

/** Diverging bars drawn in HTML: each row is how far one thing pushes the forecast up (right) or down (left). `value` is a share, 0.05 = +5%. */
export function PushList({ rows, caption, up = "Raises the forecast", down = "Lowers the forecast", unit = "%" }: { rows: { label: string; value: number; note?: string }[]; caption: string; up?: string; down?: string; unit?: string }) {
  const max = Math.max(0.01, ...rows.map((r) => Math.abs(r.value)));
  return (
    <div className="push" role="table" aria-label={caption}>
      <div className="push-head" aria-hidden="true"><span /><span><i>◀ {down}</i><i>{up} ▶</i></span><span /></div>
      {rows.map((r) => (
        <div className="push-row" role="row" key={r.label}>
          <span role="cell" className="push-label">{r.label}{r.note ? <small>{r.note}</small> : null}</span>
          <span role="presentation" className="push-track"><span className={r.value >= 0 ? "push-bar up" : "push-bar down"} style={{ width: `${(Math.abs(r.value) / max) * 50}%` }} /></span>
          <span role="cell" className="push-value">{signed(r.value, unit)}</span>
        </div>
      ))}
    </div>
  );
}

/** Plain horizontal share bars in HTML, largest first. */
export function ShareList({ rows, caption }: { rows: { label: string; value: number; note?: string }[]; caption: string }) {
  const max = Math.max(0.01, ...rows.map((r) => r.value));
  return (
    <div className="push share" role="table" aria-label={caption}>
      {rows.map((r) => (
        <div className="push-row" role="row" key={r.label}>
          <span role="cell" className="push-label">{r.label}{r.note ? <small>{r.note}</small> : null}</span>
          <span role="presentation" className="push-track"><span className="push-bar share" style={{ width: `${(r.value / max) * 100}%` }} /></span>
          <span role="cell" className="push-value">{pct(r.value, 0)}</span>
        </div>
      ))}
    </div>
  );
}

/** The chain a forecast travels along, each step linked to the screen that shows it. */
export function Pipeline({ current }: { current?: string }) {
  const steps = [
    { name: "Data in", text: "Sales, service and parts tables; public data for Qatar", to: "/mlops/features#sources" },
    { name: "Features", text: "What the models are allowed to know at forecast time", to: "/mlops/features" },
    { name: "Six models", text: "Trained monthly; the middle of the six is used", to: "/mlops/registry" },
    { name: "Replay test", text: "Past months forecast again and scored", to: "/mlops/drift" },
    { name: "Explanation", text: "Why each forecast says what it says", to: "/mlops/explainability" },
    { name: "Screens", text: "Sales, revenue, workshop, parts and market forecasts", to: "/automotive/forecast" },
  ];
  return (
    <ol className="pipeline" aria-label="How a forecast is made, step by step">
      {steps.map((s) => <li key={s.name} className={s.name === current ? "on" : undefined}><Link href={s.to}><b>{s.name}</b><span>{s.text}</span></Link></li>)}
    </ol>
  );
}

/** A ready-made card: one model series as history plus forecast, with the model strip underneath. */
export function ModelForecastCard({ model, series, title, hint, shown = 24, note, id }: { model: ModelFile; series: ModelSeries; title: string; hint: React.ReactNode; shown?: number; note?: string; id?: string }) {
  const money = series.unit.startsWith("QAR"), scale = money ? 1e6 : 1, unit = money ? "QAR million" : series.unit.startsWith("cars") ? "cars" : series.unit;
  const round = (v: number) => (money ? Math.round((v / scale) * 10) / 10 : Math.round(v));
  const data = chartRows(series, shown).map((r) => ({ label: r.label, actual: r.actual === null ? null : round(r.actual), forecast: r.forecast === null ? null : round(r.forecast), range: r.range ? [round(r.range[0]), round(r.range[1])] as [number, number] : null }));
  const t = totals(series), show = shower(series), n = series.forecast.length, last = series.forecast[n - 1];
  return (
    <div className="card" id={id}>
      <h2>{title}</h2>
      <p className="hint">{hint}</p>
      <ForecastChart data={data} todayLabel={monthLabel(series.trainedTo)} unit={unit} events={eventsFor(series.trainedTo - Math.min(shown, series.history.length) + 1, last.ym, "auto")}
        summary={`${series.label}: ${show(t.lastSame)} in the last ${n} months to ${monthLabel(series.trainedTo)}. Forecast for the next ${n} months: ${show(t.next)}${t.low !== null && t.high !== null ? `, likely between ${show(t.low)} and ${show(t.high)}` : ""}, against ${show(t.sameMonthsLastYear)} in the same months a year earlier.`} />
      <ModelStrip model={model} series={series} note={note} />
    </div>
  );
}
