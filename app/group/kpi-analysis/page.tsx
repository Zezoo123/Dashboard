import Link from "next/link";
import { AMBER, GREY } from "@/lib/colors";
import { loadDb } from "@/lib/data";
import { loadReal } from "@/lib/real";
import { allKpis, analyse, KPI_DEFS, NOT_AVAILABLE, partSeries, reading, revenueDrivers, showChange, showKpi, toneOf } from "@/lib/kpi";
import { loadModel, shower, totals, ORIGIN_LABEL, TARGET_SCREEN } from "@/lib/model";
import { delta, monthLabel, pct, signedMillions, signedPct, signedPts } from "@/lib/format";
import { href, one, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import { ChipGroup } from "@/components/Filters";
import Kpi from "@/components/Kpi";
import { Trend } from "@/components/Charts";
import { PushList } from "@/components/ModelBits";
import { Dumbbell, SmallMultiples, type Fmt } from "@/components/Viz";

const PATH = "/group/kpi-analysis";
const HEADLINE = ["revenue", "units", "service", "retention", "occupancy"];
const FORECASTS = ["auto_revenue", "car_units", "service_revenue", "service_visits", "parts_requested"];
const tagFor = (tone: "good" | "bad" | "flat") => (tone === "good" ? "tag ok" : tone === "bad" ? "tag risk" : "tag");
const DataTag = ({ domain }: { domain: "auto" | "hotel" }) => <span className="tag">{domain === "auto" ? "Sample data" : "Real public data"}</span>;

export default function KpiDrilldown({ searchParams }: { searchParams: Search }) {
  const db = loadDb(), real = loadReal(), model = loadModel();
  const key = KPI_DEFS.some((d) => d.key === one(searchParams.kpi)) ? (one(searchParams.kpi) as string) : "revenue";
  const monthsParam = Number(one(searchParams.months)), months = [3, 6, 12].includes(monthsParam) ? monthsParam : 12;
  const link = (kpi: string, m = months) => href(PATH, { kpi: kpi === "revenue" ? "" : kpi, months: m === 12 ? "" : m });

  const a = analyse(db, real, key, months), def = a.def, show = showKpi(def.kind);
  const every = allKpis(db, real, months);
  const headline = HEADLINE.map((k) => ({ row: every.find((r) => r.def.key === k)!, spark: analyse(db, real, k, 12).series.map((p) => p.now) }));
  const period = (endYm: number) => `${monthLabel(endYm - months)} to ${monthLabel(endYm - 1)}`;
  const scale = def.kind === "money" ? 1e6 : 1;
  const trend = a.series.map((p) => ({ label: monthLabel(p.ym), now: p.now / scale, prev: p.prev / scale }));
  const drivers = key === "revenue" ? revenueDrivers(db, months) : null;
  const fmt: Fmt = def.kind === "money" ? "m" : def.kind === "rate" ? "pct" : def.kind === "qar" ? "qar" : "int";
  const partWord = a.partName.toLowerCase(), byPart = partSeries(db, real, key, months), monthLabels = a.series.map((p) => monthLabel(p.ym));
  const forecasts = FORECASTS.map((k) => model.targets[k]).filter(Boolean);

  return (
    <>
      <ScreenHeader path={PATH} sub={<>Every headline measure in one place. Pick a measure to see what it is now, what it was in the same months a year earlier, which brand or segment moved it, and which screen owns it. Automotive figures are computed from the sample data; hotel figures are the real Qatar market, not Alfardan&apos;s own hotels.</>} />

      <div className="filters">
        <ChipGroup id="f-kpi" label="Measure" items={KPI_DEFS.map((d) => ({ key: d.key, text: d.label, href: link(d.key), on: d.key === key }))} />
        <ChipGroup id="f-period" label="Period" items={[3, 6, 12].map((m) => ({ key: m, text: `Last ${m} months`, href: link(key, m), on: m === months }))} />
      </div>

      <div className="kpis">
        {headline.map(({ row, spark }) => {
          const d = delta(row.now, row.prev, row.def.up, row.def.kind === "rate");
          return <Kpi key={row.def.key} label={row.def.label} value={showKpi(row.def.kind)(row.now)} change={`${d.text} on a year earlier`} tone={d.tone} spark={spark} note={row.def.domain === "hotel" ? `Qatar market, to ${monthLabel(row.endYm - 1)}` : undefined} />;
        })}
      </div>

      <div className="card">
        <p className="eyebrow"><span>Selected measure</span><DataTag domain={def.domain} /></p>
        <h2>{def.label}: {show(a.now)}, {showChange(def.kind, a.now, a.prev)} on a year earlier</h2>
        <p className="hint">{period(a.endYm)}, against {period(a.endYm - 12)}. {def.definition} Owned by <Link href={def.screen}>{def.screenName}</Link>.</p>
        <ul className="notes" style={{ color: "var(--ink)" }}>{reading(a).map((s) => <li key={s}>{s}</li>)}</ul>
      </div>

      <div className="grid2">
        <div className="card">
          <h2>{def.label}, month by month</h2>
          <p className="hint">{def.kind === "money" ? "QAR million. " : ""}Each month of the period beside the same month a year earlier. A gap that opens or closes shows when the change happened.</p>
          <Trend data={trend} percent={def.kind === "rate"} decimals={def.kind === "money" ? 0 : undefined} series={[{ key: "now", name: "This period", color: AMBER }, { key: "prev", name: "A year earlier", color: GREY, dashed: true }]}
            summary={`${def.label} by month from ${trend[0].label} to ${trend[trend.length - 1].label}, against the same months a year earlier. Latest month ${show(a.series[a.series.length - 1].now)} against ${show(a.series[a.series.length - 1].prev)}.`} />
        </div>
        <div className="card">
          <h2>Drilldown by {a.partName.toLowerCase()}</h2>
          <p className="hint">{def.additive ? `Largest mover first. Contribution is the part of the total's ${showChange(def.kind, a.now, a.prev)} that each ${a.partName.toLowerCase()} explains; the column adds up to it.` : `Largest mover first. Each ${a.partName.toLowerCase()}'s own figure, compared with a year earlier.`}</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">{a.partName}</th><th scope="col" className="num">Now</th><th scope="col" className="num">A year earlier</th><th scope="col" className="num">Change</th>{def.additive ? <th scope="col" className="num">Contribution</th> : null}</tr></thead>
            <tbody>
              {a.parts.map((p) => (
                <tr key={p.label}><td>{p.label}</td><td className="num">{show(p.now)}</td><td className="num">{show(p.prev)}</td>
                  <td className="num"><span className={tagFor(toneOf(def, p.now, p.prev))}>{showChange(def.kind, p.now, p.prev)}</span></td>
                  {def.additive ? <td className="num">{signedPts(p.contribution ?? 0)}</td> : null}</tr>
              ))}
              <tr><td><b>Total</b></td><td className="num"><b>{show(a.now)}</b></td><td className="num"><b>{show(a.prev)}</b></td><td className="num"><b>{showChange(def.kind, a.now, a.prev)}</b></td>{def.additive ? <td className="num"><b>{signedPts(a.parts.reduce((t, p) => t + (p.contribution ?? 0), 0))}</b></td> : null}</tr>
            </tbody>
          </table></div>
        </div>
      </div>

      <div className="grid2">
        <div className="card">
          <p className="eyebrow"><span>Dumbbell chart</span><DataTag domain={def.domain} /></p>
          <h2>{def.label} by {partWord}: a year earlier and now</h2>
          <p className="hint">Each row is one {partWord}. The grey dot is the same {months} months a year earlier and the blue dot is now; the longer the line between them, the bigger the change.</p>
          <Dumbbell rows={a.parts.map((p) => ({ label: p.label, a: p.prev, b: p.now }))} aName="A year earlier" bName="Now" fmt={fmt}
            summary={`${def.label} by ${partWord}, a year earlier and now: ${a.parts.map((p) => `${p.label} ${show(p.prev)} to ${show(p.now)}`).join("; ")}.`} />
        </div>
        <div className="card">
          <p className="eyebrow"><span>Small multiples</span><DataTag domain={def.domain} /></p>
          <h2>{def.label} month by month, one chart per {partWord}</h2>
          <p className="hint">{monthLabels[0]} to {monthLabels[monthLabels.length - 1]}. {def.kind === "rate" || def.kind === "qar" ? `Each chart has its own scale, so read the shape of the line, not its height against the others.` : `All charts share one scale, so a taller line is a bigger ${partWord}.`} The figure beside each name is the latest month.</p>
          <SmallMultiples panels={byPart.map((p) => ({ title: p.label, text: show(p.values[p.values.length - 1]), values: p.values }))} labels={monthLabels} fmt={fmt} shared={def.kind === "money" || def.kind === "count"} columns={3}
            summary={`${def.label} by month for each ${partWord}. Latest month: ${byPart.map((p) => `${p.label} ${show(p.values[p.values.length - 1])}`).join("; ")}.`} />
        </div>
      </div>

      {def.additive ? (
        <div className={drivers ? "grid2" : undefined}>
          <div className="card">
            <h2>What moved it, by brand</h2>
            <p className="hint">Each bar is one brand&apos;s share of the total change, in percentage points. Bars to the left pulled the total down.</p>
            <PushList unit=" pts" up="Raised the total" down="Lowered the total" caption={`Contribution of each brand to the change in ${def.label}`} rows={a.parts.map((p) => ({ label: p.label, value: p.contribution ?? 0, note: `${show(p.prev)} to ${show(p.now)}` }))} />
          </div>
          {drivers ? (
            <div className="card">
              <h2>Why revenue changed</h2>
              <p className="hint">The change of {signedMillions(drivers.end - drivers.start)} split into three causes that add up to it exactly: how many cars, at what price, and workshop income.</p>
              <PushList unit=" pts" up="Raised revenue" down="Lowered revenue" caption="Causes of the change in Automotive revenue" rows={drivers.steps.map((s) => ({ label: s.label, value: s.points, note: `${signedMillions(s.change)}: ${s.note}` }))} />
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="card">
        <h2>All measures against a year earlier</h2>
        <p className="hint">Last {months} months against the same months a year earlier. Pick a measure to drill into it. Hotel data is published later, so its period ends earlier.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Measure</th><th scope="col">Period</th><th scope="col" className="num">Now</th><th scope="col" className="num">A year earlier</th><th scope="col" className="num">Change</th><th scope="col">Data</th><th scope="col">Owned by</th></tr></thead>
          <tbody>
            {every.map((r) => (
              <tr key={r.def.key}><td><Link href={link(r.def.key)} scroll={false}>{r.def.label}</Link></td><td style={{ whiteSpace: "nowrap" }}>{period(r.endYm)}</td>
                <td className="num">{showKpi(r.def.kind)(r.now)}</td><td className="num">{showKpi(r.def.kind)(r.prev)}</td>
                <td className="num"><span className={tagFor(toneOf(r.def, r.now, r.prev))}>{showChange(r.def.kind, r.now, r.prev)}</span></td>
                <td><DataTag domain={r.def.domain} /></td><td><Link href={r.def.screen}>{r.def.screenName}</Link></td></tr>
            ))}
          </tbody>
        </table></div>
      </div>

      <div className="card">
        <h2>Where the measures are heading: next 6 months</h2>
        <p className="hint">From the forecasting model, each against the same months a year earlier. Typical miss is how far the model was off when past months were replayed. <Link href="/risk/predictive">All forecasts</Link></p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Measure</th><th scope="col" className="num">Same months last year</th><th scope="col" className="num">Forecast</th><th scope="col" className="num">Change</th><th scope="col" className="num">Likely range</th><th scope="col" className="num">Typical miss</th><th scope="col">Data</th><th scope="col">Explained on</th></tr></thead>
          <tbody>
            {forecasts.map((s) => {
              const t = totals(s), sh = shower(s), ch = t.sameMonthsLastYear ? t.next / t.sameMonthsLastYear - 1 : null;
              return (
                <tr key={s.key}><td style={{ whiteSpace: "nowrap" }}>{s.label}</td><td className="num">{t.sameMonthsLastYear ? sh(t.sameMonthsLastYear) : "–"}</td><td className="num" style={{ whiteSpace: "nowrap" }}><b>{sh(t.next)}</b></td>
                  <td className="num">{ch === null ? "–" : <span className={tagFor(ch > 0.005 ? "good" : ch < -0.005 ? "bad" : "flat")}>{signedPct(ch)}</span>}</td>
                  <td className="num" style={{ whiteSpace: "nowrap" }}>{t.low !== null && t.high !== null ? `${sh(t.low)} to ${sh(t.high)}` : "Not tested yet"}</td>
                  <td className="num">{s.score ? pct(s.score.mape) : "–"}</td><td><span className="tag">{ORIGIN_LABEL[s.origin] ?? s.origin}</span></td>
                  <td><Link href={`/mlops/explainability?target=${encodeURIComponent(s.key)}`}>Why this forecast</Link>{TARGET_SCREEN[s.key] ? <> · <Link href={TARGET_SCREEN[s.key].path}>{TARGET_SCREEN[s.key].title}</Link></> : null}</td></tr>
              );
            })}
          </tbody>
        </table></div>
      </div>

      <div className="card">
        <h2>In the design, not on this screen yet</h2>
        <p className="hint">The design for this screen also shows these. They are left out, not invented, until the data exists.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Measure</th><th scope="col">What it needs</th></tr></thead>
          <tbody>{NOT_AVAILABLE.map((n) => <tr key={n.label}><td style={{ whiteSpace: "nowrap" }}>{n.label}</td><td>{n.needs}</td></tr>)}</tbody>
        </table></div>
      </div>
    </>
  );
}
