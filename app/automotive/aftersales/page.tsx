import { AMBER, BLUE } from "@/lib/colors";
import { loadDb } from "@/lib/data";
import { monthly, overdue, retentionAt, retentionByAge } from "@/lib/metrics";
import { monthLabel, pct } from "@/lib/format";
import { readFilters, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import AftersalesTabs from "@/components/AftersalesTabs";
import Filters from "@/components/Filters";
import Kpi from "@/components/Kpi";
import { Bars, Trend } from "@/components/Charts";
import HeatTable, { HeatLegend } from "@/components/Heat";
import { retentionCohorts } from "@/lib/automotive";
import { loadModel, shower, totals } from "@/lib/model";
import { ModelForecastCard } from "@/components/ModelBits";
import { BoxPlot, Funnel } from "@/components/Viz";
import { boxOf, type Box } from "@/lib/stats";
import { MIN_AGE_MONTHS } from "@/lib/metrics";

const SHOWN = 40;

export default function RetentionPage({ searchParams }: { searchParams: Search }) {
  const db = loadDb();
  const { brand } = readFilters(db, searchParams);
  const end = db.endYm;
  const r = retentionAt(db, brand, end);
  const trend = monthly(db, brand, end - 12, end).map((m) => ({ label: monthLabel(m.ym), inWarranty: m.retentionW, outOfWarranty: m.retentionO }));
  const ages = retentionByAge(db, brand, end).map((a) => ({ label: a.label, rate: a.rate }));
  const late = overdue(db, brand, end);
  const cohorts = retentionCohorts(db, brand, end);
  const model = loadModel(), visitsModel = model.targets.service_visits ?? null;
  const load = db.locations.map((l) => ({ label: l.name, visits: db.visits.filter((v) => v.locationKey === l.key && v.ym >= end - 12 && v.ym < end && (brand === "All" || v.brand === brand)).length }))
    .filter((l) => l.visits > 0).sort((a, b) => b.visits - a.visits);

  // Funnel: every car sold, those old enough to be due, those that ever came back, those that came in the last 12 months.
  const mineCars = db.vehicles.filter((v) => (brand === "All" || v.brand === brand) && v.saleYm < end);
  const everBack = mineCars.filter((v) => end - v.saleYm >= MIN_AGE_MONTHS && (db.visitsByVehicle.get(v.key) ?? []).some((ym) => ym < end)).length;
  const whole = (v: number) => Math.round(v).toLocaleString("en-US");
  // Spread of the bill for one visit in the last 12 months, by brand (all brands) or by centre (one brand).
  const recent = db.visits.filter((v) => v.ym >= end - 12 && v.ym < end && (brand === "All" || v.brand === brand));
  const billBoxes = (brand === "All" ? db.brands.map((b) => boxOf(b, recent.filter((v) => v.brand === b).map((v) => v.amount))) : db.locations.map((l) => boxOf(l.name, recent.filter((v) => v.locationKey === l.key).map((v) => v.amount))))
    .filter((b): b is Box => b !== null).sort((a, b) => b.median - a.median);

  return (
    <>
      <ScreenHeader path="/automotive/aftersales" sub="Of the cars due a service, how many came back to an Alfardan workshop in the last 12 months, how busy each centre is, and whether technicians are certified for the models they see." />
      <AftersalesTabs current="retention" />
      <Filters path="/automotive/aftersales" brands={db.brands} brand={brand} />
      <div className="kpis four">
        <Kpi label="Service retention" value={pct(r.rate)} change={`${r.retained.toLocaleString("en-US")} of ${r.due.toLocaleString("en-US")} due cars`} tone="flat" />
        <Kpi label="In warranty" value={pct(r.rateW)} change={`${r.retainedW.toLocaleString("en-US")} of ${r.dueW.toLocaleString("en-US")} due cars`} tone="flat" />
        <Kpi label="Out of warranty" value={pct(r.rateO)} change={`${r.retainedO.toLocaleString("en-US")} of ${r.dueO.toLocaleString("en-US")} due cars`} tone="flat" />
        <Kpi label="Overdue customers" value={late.length.toLocaleString("en-US")} change="No visit for over 12 months" tone="flat" />
      </div>
      <div className="grid2">
        <div className="card">
          <h2>Retention by year of ownership</h2>
          <p className="hint">Warranty ends after year 3</p>
          <Bars data={ages} valueKey="rate" name="Retention" percent summary={`Retention by year of ownership: ${ages.map((a) => `${a.label} ${pct(a.rate, 0)}`).join(", ")}.`} />
        </div>
        <div className="card">
          <h2>Trend, last 12 months</h2>
          <p className="hint">Trailing 12 months at each month end</p>
          <Trend data={trend} percent series={[{ key: "inWarranty", name: "In warranty", color: BLUE }, { key: "outOfWarranty", name: "Out of warranty", color: AMBER, dashed: true }]} summary={`Trailing 12-month retention, ${trend[0].label} to ${trend[trend.length - 1].label}: in warranty ${pct(trend[0].inWarranty)} to ${pct(trend[trend.length - 1].inWarranty)}, out of warranty ${pct(trend[0].outOfWarranty)} to ${pct(trend[trend.length - 1].outOfWarranty)}.`} />
        </div>
      </div>
      <div className="card">
        <h2>Retention by sale year</h2>
        <p className="hint">Cars grouped by the year they were sold. Each cell is the share that came for that yearly service, counted within six months either side of the anniversary. Read along a row to see one group fade; read down a column to see whether newer groups hold better. Warranty covers the first three.</p>
        <HeatTable corner="Sold in" columns={["1st service", "2nd service", "3rd service", "4th service", "5th service"]} caption="Share of cars that came for each yearly service, by year of sale"
          rows={cohorts.map((c) => ({ label: String(c.year), note: `${c.cars.toLocaleString("en-US")} cars`, cells: c.rates.map((v, k) => v === null ? null : { text: pct(v, 0), level: v, title: `Sold in ${c.year}, service ${k + 1}: ${pct(v)} came` }) }))} />
        <HeatLegend low="0%" high="100%" />
      </div>

      <div className="grid2">
        <div className="card">
          <p className="eyebrow"><span>Funnel</span><span className="tag">Sample data</span></p>
          <h2>From cars sold to cars still coming back</h2>
          <p className="hint">Read top to bottom: each bar is the cars left at that stage, and the figure on the left is the share kept from the stage above. A car is due a service once it is {MIN_AGE_MONTHS} months old.</p>
          <Funnel stages={[
            { label: "Cars sold", value: mineCars.length, text: whole(mineCars.length) },
            { label: "Due a service", value: r.due, text: whole(r.due), note: `${whole(mineCars.length - r.due)} are too new to be due` },
            { label: "Came back at least once", value: everBack, text: whole(everBack), note: `${whole(r.due - everBack)} due cars have never been to the workshop` },
            { label: "Came back in the last 12 months", value: r.retained, text: whole(r.retained), note: `Service retention ${pct(r.rate)}` },
          ]} summary={`Of ${whole(mineCars.length)} cars sold, ${whole(r.due)} are due a service, ${whole(everBack)} of those have been to the workshop at least once and ${whole(r.retained)} came in the last 12 months.`} />
        </div>
        <div className="card">
          <p className="eyebrow"><span>Box plot</span><span className="tag">Sample data</span></p>
          <h2>Bill for one visit, by {brand === "All" ? "brand" : "centre"}</h2>
          <p className="hint">Every workshop visit in the last 12 months{brand === "All" ? "" : ` for ${brand}`}, in QAR. The box holds the middle half of the bills and the white line is the typical bill; the thin line reaches from a small bill to a large one.</p>
          {billBoxes.length ? <BoxPlot rows={billBoxes} fmt="qar" summary={`Typical bill for one visit: ${billBoxes.map((b) => `${b.label} QAR ${whole(b.median)} (middle half ${whole(b.q1)} to ${whole(b.q3)}, ${whole(b.n)} visits)`).join("; ")}.`} /> : <p>No visits in the last 12 months.</p>}
        </div>
      </div>

      <div className="card">
        <h2>Workshop visits by centre, last 12 months</h2>
        <p className="hint">How the service work is spread across centres{brand === "All" ? "" : ` for ${brand}`}</p>
        <Bars data={load} valueKey="visits" name="Visits" horizontal height={Math.max(160, load.length * 40)}
          summary={`Workshop visits by centre in the last 12 months: ${load.map((l) => `${l.label} ${l.visits.toLocaleString("en-US")}`).join(", ")}.`} />
      </div>
      {visitsModel ? (
        <ModelForecastCard id="forecast" model={model} series={visitsModel} title={`Workshop visits: 24 months back, ${visitsModel.forecast.length} months ahead`}
          hint={<>All brands. The model expects {shower(visitsModel)(totals(visitsModel).next)} over the next {visitsModel.forecast.length} months, against {shower(visitsModel)(totals(visitsModel).sameMonthsLastYear)} in the same months a year earlier. Use it to plan technician hours and parts orders.{brand === "All" ? "" : ` Workshop visits are not yet forecast brand by brand, so this is not filtered to ${brand}.`}</>}
          note={visitsModel.trainedTo < end - 1 ? `${monthLabel(end - 1)} is left out: it holds well under the usual number of visits, so the notebook treats it as an incomplete month.` : undefined} />
      ) : null}
      <div className="card">
        <h2>Overdue customers to contact</h2>
        <p className="hint">Longest overdue first. Showing {Math.min(SHOWN, late.length)} of {late.length.toLocaleString("en-US")}.</p>
        {late.length === 0 ? <p>No customers are overdue for a service.</p> : null}
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Customer</th><th scope="col">Model</th><th scope="col" className="num">Bought</th><th scope="col">Warranty</th><th scope="col">Last visit</th><th scope="col" className="num">Months overdue</th></tr></thead>
          <tbody>
            {late.slice(0, SHOWN).map((o) => (
              <tr key={o.customerRef}>
                <td>{o.customerRef}</td><td>{o.model}</td><td className="num">{o.saleYear}</td>
                <td><span className={o.inWarranty ? "tag ok" : "tag"}>{o.inWarranty ? "In warranty" : "Expired"}</span></td>
                <td>{o.lastVisitYm === null ? "Never" : monthLabel(o.lastVisitYm)}</td><td className="num">{o.monthsOverdue}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </div>
    </>
  );
}
