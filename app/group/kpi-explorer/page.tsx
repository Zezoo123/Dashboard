import Link from "next/link";
import { loadDb } from "@/lib/data";
import { loadReal } from "@/lib/real";
import { allKpis, analyse, KPI_DEFS, NOT_AVAILABLE, showChange, showKpi, toneOf } from "@/lib/kpi";
import { DATASETS } from "@/lib/report";
import { monthLong } from "@/lib/format";
import { href, one, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import { ChipGroup } from "@/components/Filters";
import Kpi from "@/components/Kpi";
import Sparkline from "@/components/Sparkline";
import { Dumbbell } from "@/components/Viz";

const PATH = "/group/kpi-explorer";
/** How each headline measure is worked out and which files it reads. One entry per measure in lib/kpi.ts. */
const HOW: Record<string, { formula: string; source: string }> = {
  revenue: { formula: "Sum of net sale price + sum of net service bill", source: "dim_vehicle, fact_auto_service_visit" },
  units: { formula: "Count of cars with a sale date in the period", source: "dim_vehicle" },
  service: { formula: "Sum of net service bill", source: "fact_auto_service_visit" },
  retention: { formula: "Cars due a service that came back ÷ cars due a service", source: "dim_vehicle, fact_auto_service_visit" },
  parts: { formula: "Parts supplied ÷ parts requested", source: "fact_auto_parts_request" },
  share: { formula: "Cars sold ÷ new cars sold in the market", source: "dim_vehicle, fact_market_month" },
  repeat: { formula: "Visits marked repeat repair ÷ all visits", source: "fact_auto_service_visit" },
  occupancy: { formula: "Room nights sold ÷ room nights available", source: "Qatar hotel statistics (public)" },
  revpar: { formula: "Room revenue ÷ room nights available", source: "Qatar hotel statistics (public)" },
  adr: { formula: "Room revenue ÷ room nights sold", source: "Qatar hotel statistics (public)" },
};
const UNIT: Record<string, string> = { money: "QAR", count: "Count", rate: "%", qar: "QAR per room night" };
const LEFT_OUT = [
  ["Group revenue, forecast and variance in one line", "Alfardan's own hotel revenue, to add to Automotive. The hotel figures held are national totals, so no Group total is shown."],
  ["An approval status and owner for each definition", "A governance process and named owners. Definitions here are the ones written in the code, shown as they are."],
  ["Export of the catalog", "Use the Report Builder for figures. The definitions themselves are in lib/kpi.ts and lib/report.ts."],
];

export default function KpiExplorer({ searchParams }: { searchParams: Search }) {
  const db = loadDb(), real = loadReal();
  const monthsParam = Number(one(searchParams.months)), months = [3, 6, 12].includes(monthsParam) ? monthsParam : 6;
  const domain = ["auto", "hotel"].includes(one(searchParams.domain) ?? "") ? (one(searchParams.domain) as "auto" | "hotel") : "", q = (one(searchParams.q) ?? "").trim().slice(0, 60).toLowerCase();
  const link = (over: Record<string, string | number>) => href(PATH, { months: months === 6 ? "" : months, domain, q, ...over });
  const all = allKpis(db, real, months), text = (d: (typeof KPI_DEFS)[number]) => `${d.label} ${d.definition} ${HOW[d.key]?.formula ?? ""} ${HOW[d.key]?.source ?? ""}`.toLowerCase();
  const shown = all.filter((k) => (!domain || k.def.domain === domain) && (!q || text(k.def).includes(q)));
  const picked = shown.find((k) => k.def.key === one(searchParams.kpi)) ?? shown[0] ?? null;
  const a = picked ? analyse(db, real, picked.def.key, 12) : null;
  const measures = DATASETS.flatMap((d) => d.measures.map((m) => ({ d, m }))).filter((x) => (!domain || domain === "auto") && (!q || `${x.m.label} ${x.m.meaning} ${x.d.label} ${x.d.table}`.toLowerCase().includes(q)));
  // Rates share one unit (percent), so they can sit on one scale. Money and counts cannot, and stay in the table.
  const rates = shown.filter((k) => k.def.kind === "rate"), rateTag = rates.every((k) => k.def.domain === "auto") ? "Sample data" : rates.every((k) => k.def.domain === "hotel") ? "Real public data" : "Sample and real public data";
  const improved = all.filter((k) => toneOf(k.def, k.now, k.prev) === "good").length, worse = all.filter((k) => toneOf(k.def, k.now, k.prev) === "bad").length;

  return (
    <>
      <ScreenHeader path={PATH} sub={<>Every measure the platform reports, in one searchable list: what it means, how it is worked out, which files it reads, and its value now. Use it to check that two screens mean the same thing by the same word.</>} />

      <div className="filters" style={{ alignItems: "center" }}>
        <ChipGroup id="k-months" label="Period" items={[3, 6, 12].map((m) => ({ key: m, text: `Last ${m} months`, href: link({ months: m === 6 ? "" : m }), on: m === months }))} />
        <ChipGroup id="k-domain" label="Division" items={[["", "All"], ["auto", "Automotive (sample)"], ["hotel", "Hotels (real public)"]].map(([k, t]) => ({ key: k || "all", text: t, href: link({ domain: k }), on: k === domain }))} />
        <form className="inline-form" method="get" action={PATH} role="search" style={{ flex: 1, minWidth: 240 }}>
          {months !== 6 ? <input type="hidden" name="months" value={months} /> : null}{domain ? <input type="hidden" name="domain" value={domain} /> : null}
          <input type="search" name="q" defaultValue={one(searchParams.q) ?? ""} placeholder="Search measures, for example: revenue, visits, rate" aria-label="Search measures" />
          <button type="submit">Search</button>
        </form>
      </div>

      <div className="kpis four">
        <Kpi label="Headline measures" value={String(KPI_DEFS.length)} change={`${KPI_DEFS.filter((d) => d.domain === "auto").length} automotive, ${KPI_DEFS.filter((d) => d.domain === "hotel").length} hotel`} tone="flat" note="Shown on the executive screens" />
        <Kpi label="Report measures" value={String(DATASETS.reduce((t, d) => t + d.measures.length, 0))} change={`Across ${DATASETS.length} data sets`} tone="flat" note="Available in the Report Builder" />
        <Kpi label="Better than a year earlier" value={`${improved} of ${all.length}`} change={`${worse} worse, ${all.length - improved - worse} level`} tone="flat" note={`Last ${months} months`} />
        <Kpi label="Asked for, not available" value={String(NOT_AVAILABLE.length)} change="Need data the project does not hold" tone="flat" />
      </div>

      <div className="card">
        <h2>Headline measures</h2>
        <p className="hint">Value for the last {months} months against the same months a year earlier. The small line is the last 12 months. Click a name for its full definition below.</p>
        {shown.length ? <div className="table-wrap"><table>
          <thead><tr><th scope="col">Measure</th><th scope="col">Data</th><th scope="col">Unit</th><th scope="col" className="num">Now</th><th scope="col" className="num">A year earlier</th><th scope="col" className="num">Change</th><th scope="col">Last 12 months</th><th scope="col">Shown on</th></tr></thead>
          <tbody>{shown.map((k) => { const show = showKpi(k.def.kind), tone = toneOf(k.def, k.now, k.prev), s = analyse(db, real, k.def.key, 12).series.map((p) => p.now); return (
            <tr key={k.def.key} className={picked?.def.key === k.def.key ? "picked" : undefined}>
              <td><Link href={`${link({ kpi: k.def.key })}#definition`} scroll={false} style={{ fontWeight: 600 }}>{k.def.label}</Link><br /><span className="hint">{k.def.definition}</span></td>
              <td><span className="tag">{k.def.domain === "auto" ? "Sample" : "Real public"}</span></td><td>{UNIT[k.def.kind]}</td>
              <td className="num">{show(k.now)}</td><td className="num">{show(k.prev)}</td>
              <td className="num"><span className={tone === "good" ? "tag ok" : tone === "bad" ? "tag risk" : "tag"}>{showChange(k.def.kind, k.now, k.prev)}</span></td>
              <td><Sparkline values={s} /></td><td><Link href={k.def.screen} style={{ textDecoration: "underline" }}>{k.def.screenName}</Link></td>
            </tr>
          ); })}</tbody>
        </table></div> : <p className="hint">No headline measure matches. <Link href={PATH} style={{ textDecoration: "underline" }}>Clear the search</Link>.</p>}
      </div>

      {rates.length > 1 ? (
        <div className="card">
          <p className="eyebrow"><span>Dumbbell chart</span><span className="tag">{rateTag}</span></p>
          <h2>The rates, now against a year earlier</h2>
          <p className="hint">One row per measure that is a percentage. Grey is the same {months} months a year earlier, blue is now; the line between them is the change in points. A blue line is a rise and an amber line a fall, which is good or bad depending on the measure. Money and count measures have other units and stay in the table above.</p>
          <Dumbbell rows={rates.map((k) => ({ label: k.def.label, a: k.prev, b: k.now, note: `${k.def.domain === "auto" ? "Sample data" : "Real public data"}. Better when ${k.def.up ? "higher" : "lower"}.` }))} aName="A year earlier" bName="Now" fmt="pct"
            summary={`Rate measures for the last ${months} months against a year earlier: ${rates.map((k) => `${k.def.label} ${showKpi("rate")(k.now)} (${showChange("rate", k.now, k.prev)})`).join("; ")}.`} />
        </div>
      ) : null}

      {picked && a ? <div className="grid2" id="definition">
        <div className="card">
          <p className="eyebrow"><span>Definition</span><span className="tag">{picked.def.domain === "auto" ? "Sample data" : "Real public data"}</span></p>
          <h2>{picked.def.label}</h2>
          <div className="table-wrap"><table><tbody>
            <tr><td>Meaning</td><td>{picked.def.definition}</td></tr>
            <tr><td>Worked out as</td><td>{HOW[picked.def.key]?.formula}</td></tr>
            <tr><td>Reads</td><td><code>{HOW[picked.def.key]?.source}</code></td></tr>
            <tr><td>Unit</td><td>{UNIT[picked.def.kind]}</td></tr>
            <tr><td>Better when</td><td>{picked.def.up ? "Higher" : "Lower"}</td></tr>
            <tr><td>Can be added across {a.partName.toLowerCase()}s</td><td>{picked.def.additive ? "Yes: the parts add up to the total" : "No: it is a rate or an average, worked out again for each group"}</td></tr>
            <tr><td>Period shown</td><td>{months} months to {monthLong(picked.endYm - 1)}</td></tr>
            <tr><td>Compared with</td><td>The same months one year earlier</td></tr>
          </tbody></table></div>
          <p style={{ marginTop: 12 }}><Link className="chip on" href={href("/group/kpi-analysis", { kpi: picked.def.key, months })}>View drilldown (S02)</Link></p>
        </div>
        <div className="card">
          <h2>{picked.def.label} by {a.partName.toLowerCase()}, last 12 months</h2>
          <p className="hint">The same definition applied to each {a.partName.toLowerCase()}.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">{a.partName}</th><th scope="col" className="num">Now</th><th scope="col" className="num">A year earlier</th><th scope="col" className="num">Change</th></tr></thead>
            <tbody>{a.parts.map((p) => <tr key={p.label}><td>{p.label}</td><td className="num">{showKpi(picked.def.kind)(p.now)}</td><td className="num">{showKpi(picked.def.kind)(p.prev)}</td><td className="num">{showChange(picked.def.kind, p.now, p.prev)}</td></tr>)}</tbody>
          </table></div>
        </div>
      </div> : null}

      <div className="card">
        <h2>Report measures</h2>
        <p className="hint">The measures offered in the <Link href="/reporting/builder" style={{ textDecoration: "underline" }}>Report Builder (S42)</Link> and understood by the <Link href="/reporting/assistant" style={{ textDecoration: "underline" }}>Reporting Assistant (S41)</Link>. All read the sample data.</p>
        {measures.length ? <div className="table-wrap"><table>
          <thead><tr><th scope="col">Measure</th><th scope="col">Data set</th><th scope="col">Reads</th><th scope="col">Unit</th><th scope="col">Meaning</th><th scope="col">Can be grouped by</th><th scope="col">Report</th></tr></thead>
          <tbody>{measures.map(({ d, m }) => (
            <tr key={d.key + m.key}><td style={{ fontWeight: 600 }}>{m.label}</td><td>{d.label}</td><td><code>{d.table}</code></td><td>{m.unit === "money" ? "QAR" : m.unit === "percent" ? "%" : "Count"}</td><td>{m.meaning}</td><td>{d.fields.join(", ")}</td>
              <td><Link href={href("/reporting/builder", { data: d.key === "sales" ? "" : d.key, measure: m.key === d.measures[0].key ? "" : m.key })} style={{ textDecoration: "underline" }}>Open</Link></td></tr>
          ))}</tbody>
        </table></div> : <p className="hint">No report measure matches{domain === "hotel" ? ": the Report Builder covers the automotive sample data only" : ""}.</p>}
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Asked for, not available</h2>
          <p className="hint">Measures the design names that no data in the project can support.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Measure</th><th scope="col">What it needs</th></tr></thead>
            <tbody>{NOT_AVAILABLE.map((x) => <tr key={x.label}><td>{x.label}</td><td>{x.needs}</td></tr>)}</tbody>
          </table></div>
        </div>
        <div className="card">
          <h2>What it leaves out</h2>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">In the design, not here</th><th scope="col">Why, and what it would need</th></tr></thead>
            <tbody>{LEFT_OUT.map(([x, y]) => <tr key={x}><td>{x}</td><td>{y}</td></tr>)}</tbody>
          </table></div>
        </div>
      </div>
    </>
  );
}
