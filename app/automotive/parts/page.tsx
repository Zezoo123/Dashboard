import { BLUE } from "@/lib/colors";
import { loadDb } from "@/lib/data";
import { partsBreakdown, partsMatrix, type PartsGroup } from "@/lib/automotive";
import HeatTable, { HeatLegend } from "@/components/Heat";
import { delta, monthLabel, pct } from "@/lib/format";
import { readFilters, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import Filters from "@/components/Filters";
import Kpi from "@/components/Kpi";
import { Bars, Trend } from "@/components/Charts";
import { loadModel, shower, totals } from "@/lib/model";
import { ModelForecastCard } from "@/components/ModelBits";
import { Treemap } from "@/components/Viz";

/** Below this, a group is flagged. A working figure, to be agreed with the business. */
const TARGET = 0.9;
const whole = (v: number) => Math.round(v).toLocaleString("en-US");

function GroupTable({ title, hint, first, rows }: { title: string; hint: string; first: string; rows: PartsGroup[] }) {
  return (
    <div className="card">
      <h2>{title}</h2>
      <p className="hint">{hint}</p>
      <div className="table-wrap"><table>
        <thead><tr><th scope="col">{first}</th><th scope="col" className="num">Requested</th><th scope="col" className="num">Supplied</th><th scope="col" className="num">Short</th><th scope="col" className="num">Availability</th></tr></thead>
        <tbody>
          {rows.map((g) => (
            <tr key={g.label}><td>{g.label}</td><td className="num">{whole(g.requested)}</td><td className="num">{whole(g.fulfilled)}</td><td className="num">{whole(g.short)}</td>
              <td className="num"><span className={g.rate < TARGET ? "tag risk" : "tag ok"}>{pct(g.rate)}</span></td></tr>
          ))}
        </tbody>
      </table></div>
    </div>
  );
}

export default function Parts({ searchParams }: { searchParams: Search }) {
  const db = loadDb();
  const { brand, months } = readFilters(db, searchParams);
  const end = db.endYm;
  const now = partsBreakdown(db, brand, end - months, end), before = partsBreakdown(db, brand, end - months * 2, end - months);
  const change = delta(now.total.rate, before.total.requested ? before.total.rate : null, true, true);
  const trend = partsBreakdown(db, brand, end - 24, end).monthly.map((m) => ({ label: monthLabel(m.ym), rate: m.rate }));
  const matrix = partsMatrix(db, brand, end - months, end);
  const model = loadModel(), partsModel = model.targets.parts_requested ?? null;
  const pairsBelow = matrix.rows.flatMap((r) => r.cells.map((c, i) => ({ centre: r.centre, category: matrix.categories[i], c }))).filter((x) => x.c && x.c.rate < TARGET).sort((a, b) => a.c!.rate - b.c!.rate);
  const worst = now.byCategory[0], below = [...now.byBrand, ...now.byCentre, ...now.byCategory].filter((g) => g.rate < TARGET).length;

  // Availability for each part category in each of the last 12 months.
  const gridFrom = Math.max(end - 12, Math.min(...db.parts.map((p) => p.ym))), gridMonths = Array.from({ length: Math.max(0, end - gridFrom) }, (_, i) => gridFrom + i);
  const grid = new Map<string, { requested: number; fulfilled: number }>();
  for (const p of db.parts) {
    if ((brand !== "All" && p.brand !== brand) || p.ym < gridFrom || p.ym >= end) continue;
    const k = `${p.category || "Uncategorised"}|${p.ym}`, c = grid.get(k) ?? { requested: 0, fulfilled: 0 }; c.requested += p.requested; c.fulfilled += p.fulfilled; grid.set(k, c);
  }
  const gridRows = [...new Set([...grid.keys()].map((k) => k.split("|")[0]))].sort().map((category) => ({ category, cells: gridMonths.map((ym) => { const c = grid.get(`${category}|${ym}`); return c && c.requested > 0 ? { ...c, rate: c.fulfilled / c.requested } : null; }) }));
  const gridLow = gridRows.flatMap((r) => r.cells.map((c, i) => ({ category: r.category, ym: gridMonths[i], c }))).filter((x) => x.c && x.c.rate < TARGET);
  const gridWorst = [...gridLow].sort((a, b) => a.c!.rate - b.c!.rate)[0];
  const demand = [...now.byCategory].sort((a, b) => b.requested - a.requested);

  return (
    <>
      <ScreenHeader path="/automotive/parts" sub={<>Parts requested by the workshops against parts supplied, {brand === "All" ? "all brands" : brand}, last {months} months. Supplying parts on time is a legal duty for dealers in Qatar, so a shortfall is a compliance risk as well as a lost customer.</>} />
      <Filters path="/automotive/parts" brands={db.brands} brand={brand} months={months} />

      <div className="kpis four">
        <Kpi label="Parts availability" value={pct(now.total.rate)} change={`${change.text} on the ${months} months before`} tone={change.tone} note={`Working target ${pct(TARGET, 0)}`} />
        <Kpi label="Quantity requested" value={whole(now.total.requested)} change={`${whole(now.total.fulfilled)} supplied`} tone="flat" />
        <Kpi label="Quantity short" value={whole(now.total.short)} change="Requested but not supplied at the time" tone={now.total.short > 0 ? "bad" : "good"} />
        <Kpi label="Weakest category" value={worst ? pct(worst.rate) : "–"} change={worst?.label ?? "No requests"} tone={worst && worst.rate < TARGET ? "bad" : "flat"} note={`${below} groups below target`} />
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Availability, last 24 months</h2>
          <p className="hint">Quantity supplied divided by quantity requested, each month</p>
          <Trend data={trend} percent series={[{ key: "rate", name: "Availability", color: BLUE }]}
            summary={`Parts availability from ${trend[0]?.label} to ${trend[trend.length - 1]?.label}: ${trend.length ? `${pct(trend[0].rate)} to ${pct(trend[trend.length - 1].rate)}` : "no data"}.`} />
        </div>
        <div className="card">
          <h2>Availability by part category</h2>
          <p className="hint">Red bars are below the {pct(TARGET, 0)} working target</p>
          <Bars data={now.byCategory.map((g) => ({ label: g.label, rate: g.rate, low: g.rate < TARGET }))} valueKey="rate" name="Availability" percent horizontal flagKey="low"
            threshold={{ value: TARGET, label: `${pct(TARGET, 0)} target` }} height={Math.max(200, now.byCategory.length * 38)}
            summary={`Availability by category, weakest first: ${now.byCategory.map((g) => `${g.label} ${pct(g.rate)}`).join(", ")}.`} />
        </div>
      </div>

      {demand.length ? (
        <div className="card">
          <p className="eyebrow"><span>Treemap</span><span className="tag">Sample data</span></p>
          <h2>What the workshops ask for</h2>
          <p className="hint">Each tile is a part category; its area is its share of the quantity requested in the last {months} months. Darker means larger. A shortfall in a large tile touches more jobs than the same rate in a small one. Hover for the availability.</p>
          <Treemap height={240} items={demand.map((g) => ({ label: g.label, value: g.requested, text: `${whole(g.requested)} requested`, note: `${pct(g.rate)} supplied, ${whole(g.short)} short` }))}
            summary={`Quantity requested by part category, last ${months} months: ${demand.map((g) => `${g.label} ${whole(g.requested)} (${pct(g.rate)} supplied)`).join("; ")}.`} />
        </div>
      ) : null}

      {gridRows.length && gridMonths.length > 1 ? (
        <div className="card">
          <p className="eyebrow"><span>Heat table</span><span className="tag">Sample data</span></p>
          <h2>Part category by month</h2>
          <p className="hint">Availability for each category in each of the last {gridMonths.length} months. Red is below the {pct(TARGET, 0)} working target and brighter the further below; blue is above it. Read along a row to see whether a shortfall is a one-off or a habit. {gridLow.length ? `${gridLow.length} of ${gridRows.length * gridMonths.length} cells are below target; the weakest is ${gridWorst.category} in ${monthLabel(gridWorst.ym)} (${pct(gridWorst.c!.rate)}).` : "No cell is below target."}</p>
          <HeatTable corner="Category" columns={gridMonths.map((ym) => monthLabel(ym))} caption="Parts availability by part category and month"
            rows={gridRows.map((r) => ({ label: r.category, cells: r.cells.map((c, i) => c === null ? null : { text: pct(c.rate, 0), tone: c.rate < TARGET ? "red" as const : "blue" as const, level: Math.abs(c.rate - TARGET) / 0.1, title: `${r.category}, ${monthLabel(gridMonths[i])}: ${c.fulfilled} of ${c.requested} supplied` }) }))} />
          <HeatLegend low="Below target" high="Above" diverging />
        </div>
      ) : null}

      {partsModel ? (
        <ModelForecastCard id="forecast" model={model} series={partsModel} shown={partsModel.history.length} title={`Parts requested: history and ${partsModel.forecast.length} months ahead`}
          hint={<>All brands, quantity requested by the workshops. The model expects {shower(partsModel)(totals(partsModel).next)} over the next {partsModel.forecast.length} months. With only {partsModel.history.length} months of history this is one simple model with no range; it becomes a tested forecast once there are three years of requests.</>} />
      ) : null}

      <div className="card">
        <h2>Service centre by part category</h2>
        <p className="hint">Availability for each pair. Red is below the {pct(TARGET, 0)} working target and brighter the further below; blue is above it. {pairsBelow.length ? `${pairsBelow.length} pairs are below target; the weakest is ${pairsBelow[0].category} at ${pairsBelow[0].centre} (${pct(pairsBelow[0].c!.rate)}).` : "No pair is below target."}</p>
        <HeatTable corner="Centre" columns={matrix.categories} caption="Parts availability by service centre and part category"
          rows={matrix.rows.map((r) => ({ label: r.centre, cells: r.cells.map((c, i) => c === null ? null : { text: pct(c.rate, 0), tone: c.rate < TARGET ? "red" as const : "blue" as const, level: Math.abs(c.rate - TARGET) / 0.1, title: `${r.centre}, ${matrix.categories[i]}: ${c.fulfilled} of ${c.requested} supplied` }) }))} />
        <HeatLegend low="Below target" high="Above" diverging />
      </div>

      <div className="grid2">
        <GroupTable title="By service centre" hint="Weakest first" first="Centre" rows={now.byCentre} />
        <GroupTable title="By brand" hint="Weakest first" first="Brand" rows={now.byBrand} />
      </div>
    </>
  );
}
