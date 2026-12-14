import { AMBER, BLUE, GREY, PALETTE } from "@/lib/colors";
import { eventsFor } from "@/lib/events";
import Link from "next/link";
import { loadDb } from "@/lib/data";
import { discountFor, kpis, monthly, overdue, readiness, shortfalls } from "@/lib/metrics";
import { delta, millions, monthLabel, pct, signedMillions, signedPct } from "@/lib/format";
import { readFilters, href, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import Filters from "@/components/Filters";
import Kpi from "@/components/Kpi";
import { Bars, DivergingBars, Trend } from "@/components/Charts";
import { monthlyUnits, revenueBridge, revenueOutlook } from "@/lib/automotive";
import { Sankey, SmallMultiples } from "@/components/Viz";
import { loadModel, modelOutlook, seriesFor } from "@/lib/model";
import { ModelStrip } from "@/components/ModelBits";
import { Donut, RadarCompare, RevenueArea } from "@/components/Showcase";


const retentionSummary = (t: { label: string; inWarranty: number; outOfWarranty: number }[]) => {
  const a = t[0], b = t[t.length - 1];
  return `Service retention from ${a.label} to ${b.label}: in warranty ${pct(a.inWarranty)} to ${pct(b.inWarranty)}, out of warranty ${pct(a.outOfWarranty)} to ${pct(b.outOfWarranty)}.`;
};

export default function Overview({ searchParams }: { searchParams: Search }) {
  const db = loadDb();
  const { brand, months } = readFilters(db, searchParams);
  const end = db.endYm;
  const now = kpis(db, brand, end - months, end);
  const prev = months * 2 <= 24 ? kpis(db, brand, end - months * 2, end - months) : null;
  const m12 = monthly(db, brand, end - 12, end);
  const trend = m12.map((m) => ({ label: monthLabel(m.ym), inWarranty: m.retentionW, outOfWarranty: m.retentionO, units: m.units }));
  const byBrand = db.brands.map((b) => ({ brand: b, ...kpis(db, b, end - months, end) }));
  const discNow = discountFor(db, brand, end - months, end), discBefore = discountFor(db, brand, end - months - 12, end - 12);
  const ready = readiness(db);
  const short = shortfalls(ready.rows.filter((r) => brand === "All" || r.brand === brand), ready.centres, 2);
  const late = overdue(db, brand, end);
  // Revenue outlook: 24 months of history and a six-month forecast.
  const model = loadModel(), revenueModel = seriesFor(model, "auto_revenue", brand);
  const outlook = revenueModel ? modelOutlook(revenueModel, 24) : revenueOutlook(db, brand, 24, 6), lastActual = outlook.actual[outlook.actual.length - 1];
  const outlookData = [
    ...outlook.actual.map((p, i) => ({ label: monthLabel(p.ym), actual: p.value, forecast: i === outlook.actual.length - 1 ? p.value : null, range: i === outlook.actual.length - 1 ? [p.value, p.value] as [number, number] : null })),
    ...outlook.forecast.map((p) => ({ label: monthLabel(p.ym), actual: null, forecast: p.value, range: [p.low, p.high] as [number, number] })),
  ];
  const next6 = outlook.forecast.reduce((t, p) => t + p.value, 0), last6 = outlook.actual.slice(-6).reduce((t, p) => t + p.value, 0);
  // Revenue mix: brands when all are shown; models plus after-sales for one brand. Anything past four slices becomes "Other".
  const modelName = new Map(db.models.map((m) => [m.key, m.name])), perModel = new Map<string, number>();
  if (brand !== "All") for (const v of db.vehicles) if (v.brand === brand && v.saleYm >= end - months && v.saleYm < end) perModel.set(modelName.get(v.modelKey) ?? "", (perModel.get(modelName.get(v.modelKey) ?? "") ?? 0) + v.price);
  const parts = (brand === "All" ? byBrand.map((b) => ({ name: b.brand, value: b.revenue })) : [...perModel.entries()].map(([name, value]) => ({ name, value })).concat({ name: "After-sales", value: now.revenueAfter }))
    .filter((p) => p.value > 0).sort((a, b) => b.value - a.value);
  const rest = parts.slice(4).reduce((t, p) => t + p.value, 0);
  const slices = [...parts.slice(0, 4).map((p, i) => ({ ...p, color: PALETTE[i] })), ...(rest > 0 ? [{ name: parts.length === 5 ? parts[4].name : "Other", value: rest, color: parts.length === 5 ? PALETTE[4] : GREY }] : [])];
  // Scorecard: the selection against all brands, or against the same months a year earlier when all brands are shown.
  const other = brand === "All" ? kpis(db, brand, end - months - 12, end - 12) : kpis(db, "All", end - months, end);
  const otherName = brand === "All" ? "Same months a year earlier" : "All brands";
  const score = ([["Service retention", "retention"], ["In warranty", "retentionW"], ["After warranty", "retentionO"], ["Parts availability", "parts"], ["First-time fix", "repeat"]] as const)
    .map(([metric, key]) => ({ metric, a: (key === "repeat" ? 1 - now[key] : now[key]) * 100, b: (key === "repeat" ? 1 - other[key] : other[key]) * 100 }));
  const bridge = prev ? revenueBridge(db, brand, end - months, end) : null;
  // Flow of cars sold: brand, then body type, then centre (all brands), or model, then centre (one brand).
  const modelByKey = new Map(db.models.map((m) => [m.key, m])), centreName = new Map(db.locations.map((l) => [l.key, l.name]));
  const sold = db.vehicles.filter((v) => (brand === "All" || v.brand === brand) && v.saleYm >= end - months && v.saleYm < end);
  const pairs = (key: (v: (typeof sold)[number]) => [string, string]) => {
    const m = new Map<string, { from: string; to: string; value: number }>();
    for (const v of sold) { const [from, to] = key(v), k = `${from}|${to}`, x = m.get(k) ?? { from, to, value: 0 }; x.value++; m.set(k, x); }
    return [...m.values()];
  };
  const centreOf = (v: (typeof sold)[number]) => centreName.get(v.locationKey) ?? "Unknown";
  const segmentOf = (v: (typeof sold)[number]) => modelByKey.get(v.modelKey)?.segment ?? "Other";
  const firstLinks = brand === "All" ? pairs((v) => [v.brand, segmentOf(v)]) : pairs((v) => [modelByKey.get(v.modelKey)?.name ?? "", centreOf(v)]);
  const secondLinks = brand === "All" ? pairs((v) => [segmentOf(v), centreOf(v)]) : [];
  const flowLinks = [...firstLinks, ...secondLinks];
  const bySize = (side: "from" | "to", links: typeof flowLinks) => { const m = new Map<string, number>(); links.forEach((l) => m.set(l[side], (m.get(l[side]) ?? 0) + l.value)); return [...m].sort((a, b) => b[1] - a[1]); };
  const flowFirst = bySize("from", firstLinks), flowLast = bySize("to", secondLinks.length ? secondLinks : firstLinks);
  const flowColumns = [flowFirst.map((x) => x[0]), ...(secondLinks.length ? [bySize("to", firstLinks).map((x) => x[0])] : []), flowLast.map((x) => x[0])];
  // The same 24 months of sales for each brand (or each model of one brand), one small chart each.
  const groups = brand === "All"
    ? db.brands.map((b) => ({ title: b, values: monthlyUnits(db, b, end - 24, end) }))
    : db.models.filter((m) => m.alfardan && m.brand === brand).map((m) => { const values = new Array<number>(24).fill(0); for (const v of db.vehicles) if (v.modelKey === m.key && v.saleYm >= end - 24 && v.saleYm < end) values[v.saleYm - (end - 24)]++; return { title: m.name.startsWith(`${brand} `) ? m.name.slice(brand.length + 1) : m.name, values }; });
  const panels = groups.map((g) => { const last = g.values.slice(12).reduce((t, x) => t + x, 0), before = g.values.slice(0, 12).reduce((t, x) => t + x, 0); return { title: g.title, values: g.values, last, before, text: `${last.toLocaleString("en-US")} cars${before ? `, ${signedPct(last / before - 1)}` : ""}`, note: `Last 12 months ${last.toLocaleString("en-US")}, the 12 before ${before.toLocaleString("en-US")}` }; })
    .filter((p) => p.last + p.before > 0).sort((a, b) => b.last - a.last);
  const monthLabels = Array.from({ length: 24 }, (_, i) => monthLabel(end - 24 + i));

  return (
    <>
      <ScreenHeader path="/automotive" sub={<>{brand === "All" ? "All brands" : brand}, last {months} months to {monthLabel(end - 1)}. Changes compare with the {months} months before.</>} />
      <Filters path="/automotive" brands={db.brands} brand={brand} months={months} />

      <div className="kpis">
        <Kpi spark={m12.map((m) => m.share)} label="Market share" value={pct(now.share)} {...change(now.share, prev?.share, true, true)} note={`${now.units.toLocaleString("en-US")} cars sold`} />
        <Kpi spark={m12.map((m) => m.revenue)} label="Revenue" value={millions(now.revenue)} {...change(now.revenue, prev?.revenue, true, false)} note={`${pct(now.revenueAfter / now.revenue)} from after-sales`} />
        <Kpi spark={m12.map((m) => m.retention)} label="Service retention" value={pct(now.retention)} {...change(now.retention, prev?.retention, true, true)} note={`${pct(now.retentionW, 0)} in warranty, ${pct(now.retentionO, 0)} after`} />
        <Kpi spark={m12.map((m) => m.parts)} label="Parts availability" value={pct(now.parts)} {...change(now.parts, prev?.parts, true, true)} />
        <Kpi spark={m12.map((m) => m.repeat)} label="Repeat repairs" value={pct(now.repeat)} {...change(now.repeat, prev?.repeat, false, true)} note="Lower is better" />
      </div>

      <div className="hero">
        <div className="card">
          <h2>Revenue trajectory and forecast</h2>
          <p className="hint">Monthly revenue for 24 months, then the next six from the forecasting model: {millions(next6)} expected, against {millions(last6)} in the last six. The shaded band is the likely range.</p>
          <RevenueArea data={outlookData} todayLabel={monthLabel(lastActual.ym)} events={eventsFor(outlook.actual[0].ym, outlook.forecast[outlook.forecast.length - 1].ym, "auto")}
            summary={`Monthly revenue from ${monthLabel(outlook.actual[0].ym)} to ${monthLabel(lastActual.ym)}, latest ${millions(lastActual.value)}. Forecast for the next six months: ${millions(next6)} in total.`} />
          {revenueModel ? <ModelStrip model={model} series={revenueModel} /> : null}
        </div>
        <div className="card">
          <h2>Revenue mix</h2>
          <p className="hint">{brand === "All" ? "By brand" : `${brand} by model, with after-sales`}, last {months} months</p>
          <Donut data={slices} centreLabel="Revenue" centreValue={millions(now.revenue)} summary={`Revenue mix: ${slices.map((s) => `${s.name} ${pct(s.value / now.revenue, 0)}`).join(", ")}.`} />
        </div>
      </div>

      <div className="grid3">
        <Link className="card alert" href={href("/automotive/pricing", { brand })}><b>{discNow === null ? "–" : pct(discNow)}</b> average discount off list price{discBefore === null ? "" : `, against ${pct(discBefore)} in the same months a year earlier`}<span className="more">Open price history <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg></span></Link>
        <Link className="card alert" href={href("/automotive/aftersales", { brand })}><b>{late.length.toLocaleString("en-US")}</b> customers overdue for a service<span className="more">Open after-sales and workshop <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg></span></Link>
        <Link className="card alert" href="/automotive/aftersales/technicians"><b>{short.length}</b> model and centre pairs short of certified technicians<span className="more">Open technician readiness <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg></span></Link>
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Service retention, last 12 months</h2>
          <p className="hint">Share of due cars that came back in the previous 12 months</p>
          <Trend data={trend} percent series={[{ key: "inWarranty", name: "In warranty", color: BLUE }, { key: "outOfWarranty", name: "Out of warranty", color: AMBER, dashed: true }]} summary={retentionSummary(trend)} />
        </div>
        <div className="card">
          <h2>Cars sold per month</h2>
          <p className="hint">New car sales, last 12 months</p>
          <Bars data={trend} valueKey="units" name="Cars sold" summary={`Cars sold per month, ${trend[0].label} to ${trend[trend.length - 1].label}: ${trend.map((t) => `${t.label} ${t.units}`).join(", ")}.`} />
        </div>
      </div>

      <div className={bridge ? "grid2" : undefined}>
        <div className="card">
          <h2>Service scorecard</h2>
          <p className="hint">Five rates on one web, each spoke from 0 to 100%. The filled shape is {brand === "All" ? "all brands now" : brand}; the dashed line is {otherName.toLowerCase()}. First-time fix is one minus repeat repairs.</p>
          <RadarCompare data={score} aName={brand === "All" ? "All brands" : brand} bName={otherName}
            summary={`Scorecard for ${brand === "All" ? "all brands" : brand} against ${otherName.toLowerCase()}: ${score.map((s) => `${s.metric} ${s.a.toFixed(1)}% against ${s.b.toFixed(1)}%`).join(", ")}.`} />
        </div>
      {bridge ? (
        <div className="card">
          <h2>What moved revenue</h2>
          <p className="hint">{millions(bridge.start)} in the {months} months before, {millions(bridge.end)} now: a change of {signedMillions(bridge.end - bridge.start)}, split by {brand === "All" ? "brand" : "source"}. Blue is a gain, red a loss.</p>
          <DivergingBars data={bridge.steps.map((s) => ({ label: s.label, value: s.change, text: signedMillions(s.change) }))} name="Change in revenue" format="millions"
            summary={`Revenue went from ${millions(bridge.start)} to ${millions(bridge.end)}. Change by ${brand === "All" ? "brand" : "source"}: ${bridge.steps.map((s) => `${s.label} ${signedMillions(s.change)}`).join(", ")}.`} />
        </div>
      ) : null}
      </div>

      {flowLinks.length > 1 ? (
        <div className="card">
          <p className="eyebrow"><span>Flow chart</span><span className="tag">Sample data</span></p>
          <h2>Where the cars sold went</h2>
          <p className="hint">Follow {sold.length.toLocaleString("en-US")} cars sold in the last {months} months from left to right: {brand === "All" ? "brand, then body type, then the centre they were sold through" : "model, then the centre they were sold through"}. A wider band is more cars. Hover for the count.</p>
          <Sankey columns={flowColumns} links={flowLinks.map((l) => ({ ...l, text: `${l.value.toLocaleString("en-US")} cars` }))} height={brand === "All" ? 360 : 300}
            summary={`${sold.length.toLocaleString("en-US")} cars sold in the last ${months} months. By ${brand === "All" ? "brand" : "model"}: ${flowFirst.map(([n, v]) => `${n} ${v.toLocaleString("en-US")}`).join(", ")}. By centre: ${flowLast.map(([n, v]) => `${n} ${v.toLocaleString("en-US")}`).join(", ")}.`} />
        </div>
      ) : null}

      {panels.length > 1 ? (
        <div className="card">
          <p className="eyebrow"><span>Small multiples</span><span className="tag">Sample data</span></p>
          <h2>Cars sold per month, {brand === "All" ? "brand by brand" : "model by model"}</h2>
          <p className="hint">One small chart per {brand === "All" ? "brand" : "model"} for the last 24 months. Each has its own scale, so compare the shapes, not the heights. The figure is the last 12 months and its change on the 12 before.</p>
          <SmallMultiples panels={panels.map((p) => ({ title: p.title, text: p.text, values: p.values, note: p.note }))} labels={monthLabels} fmt="int" shared={false} columns={Math.min(4, panels.length)}
            summary={`Cars sold in the last 12 months and change on the 12 before: ${panels.map((p) => `${p.title} ${p.text}`).join("; ")}.`} />
        </div>
      ) : null}

      <div className="card">
        <h2>By brand, last {months} months</h2>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Brand</th><th scope="col" className="num">Cars sold</th><th scope="col" className="num">Revenue</th><th scope="col" className="num">Service retention</th><th scope="col" className="num">Parts availability</th><th scope="col" className="num">Repeat repairs</th></tr></thead>
          <tbody>
            {byBrand.map((b) => (
              <tr key={b.brand}>
                <td><Link href={href("/automotive", { brand: b.brand, months })}>{b.brand}</Link></td>
                <td className="num">{b.units.toLocaleString("en-US")}</td><td className="num">{millions(b.revenue)}</td>
                <td className="num">{pct(b.retention)}</td><td className="num">{pct(b.parts)}</td><td className="num">{pct(b.repeat)}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </div>
    </>
  );
}

function change(current: number, previous: number | undefined, goodWhenUp: boolean, points: boolean) {
  const d = delta(current, previous ?? null, goodWhenUp, points);
  return { change: d.text, tone: d.tone };
}
