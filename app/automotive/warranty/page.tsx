import { GREY, RED } from "@/lib/colors";
import Link from "next/link";
import { loadDb } from "@/lib/data";
import { warrantySummary } from "@/lib/automotive";
import { WARRANTY_MONTHS } from "@/lib/metrics";
import { millions, monthLabel, monthLong, pct } from "@/lib/format";
import { href, readFilters, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import Filters from "@/components/Filters";
import Kpi from "@/components/Kpi";
import { StackedBars } from "@/components/Charts";
import { Funnel, Treemap } from "@/components/Viz";

const SHOWN = 30;
const whole = (v: number) => Math.round(v).toLocaleString("en-US");

export default function Warranty({ searchParams }: { searchParams: Search }) {
  const db = loadDb();
  const { brand } = readFilters(db, searchParams);
  const end = db.endYm;
  const w = warrantySummary(db, brand, end);
  const months = w.months.map((m) => ({ label: monthLabel(m.ym), seen: m.leaving - m.atRisk, atRisk: m.atRisk }));

  return (
    <>
      <ScreenHeader path="/automotive/warranty" sub={<>Cars still inside the {WARRANTY_MONTHS}-month warranty, when they leave it, and the warranty work done on them. Customers are most often lost when the warranty ends, so the cars about to leave it are the ones to contact.</>} />
      <Filters path="/automotive/warranty" brands={db.brands} brand={brand} />

      <div className="kpis four">
        <Kpi label="Cars under warranty" value={whole(w.inWarranty)} change={`${whole(w.leaving12)} leave it in the next 12 months`} tone="flat" />
        <Kpi label="Leaving in the next 3 months" value={whole(w.leaving3)} change={`${whole(w.leaving6)} in the next 6 months`} tone="flat" />
        <Kpi label="Of those, not seen for 12 months" value={whole(w.atRisk3)} change={w.leaving3 ? `${pct(w.atRisk3 / w.leaving3, 0)} of cars leaving in 3 months` : "None leaving"} tone={w.atRisk3 > 0 ? "bad" : "good"} note="Likely to go to an independent garage" />
        <Kpi label="Warranty work, last 12 months" value={millions(w.value12)} change={`${whole(w.visits12)} visits`} tone="flat" note={`${pct(w.repeatRate)} were repeat repairs`} />
      </div>

      <div className="card">
        <h2>Cars leaving warranty, next 12 months</h2>
        <p className="hint">Red: old enough to be due a service but no visit in the last 12 months</p>
        <StackedBars data={months} series={[{ key: "seen", name: "Seen in the last 12 months, or too new to be due", color: GREY }, { key: "atRisk", name: "Not seen for 12 months", color: RED }]}
          summary={`Cars leaving warranty each month from ${months[0].label} to ${months[11].label}: ${w.months.map((m) => `${monthLabel(m.ym)} ${m.leaving} (${m.atRisk} not seen)`).join(", ")}.`} />
      </div>

      <div className="grid2">
        <div className="card">
          <p className="eyebrow"><span>Funnel</span><span className="tag">Sample data</span></p>
          <h2>Narrowing down who to contact</h2>
          <p className="hint">Read top to bottom: from every car under warranty to the ones whose cover ends soonest and have not been seen. The figure on the left is the share kept from the stage above. The last bar is the contact list.</p>
          <Funnel stages={[
            { label: "Under warranty", value: w.inWarranty, text: whole(w.inWarranty) },
            { label: "Leaving in 12 months", value: w.leaving12, text: whole(w.leaving12) },
            { label: "Leaving in 6 months", value: w.leaving6, text: whole(w.leaving6) },
            { label: "Leaving in 3 months", value: w.leaving3, text: whole(w.leaving3) },
            { label: "Not seen for 12 months", value: w.atRisk3, text: whole(w.atRisk3), note: "Old enough to be due a service, no visit in the last 12 months" },
          ]} summary={`Of ${whole(w.inWarranty)} cars under warranty, ${whole(w.leaving12)} leave it in 12 months, ${whole(w.leaving6)} in 6, ${whole(w.leaving3)} in 3, and ${whole(w.atRisk3)} of those have not been seen for 12 months.`} />
        </div>
        <div className="card">
          <p className="eyebrow"><span>Treemap</span><span className="tag">Sample data</span></p>
          <h2>Where the warranty work goes</h2>
          <p className="hint">Each tile is a model; its area is its share of the {millions(w.value12)} of warranty work in the last 12 months. Darker means larger. Hover for visits and repeat repairs.</p>
          {w.byModel.filter((m) => m.value > 0).length > 1 ? <Treemap height={5 * 54 - 8} items={w.byModel.filter((m) => m.value > 0).map((m) => ({ label: m.model, value: m.value, text: millions(m.value), note: `${whole(m.visits)} visits, ${pct(m.repeatRate)} repeat repairs` }))}
            summary={`Warranty work by model, last 12 months: ${[...w.byModel].filter((m) => m.value > 0).sort((a, b) => b.value - a.value).map((m) => `${m.model} ${millions(m.value)}`).join(", ")}.`} /> : <p>{w.value12 > 0 ? `All of it is on one model: ${w.byModel.find((m) => m.value > 0)?.model}.` : "No warranty work in the last 12 months."}</p>}
        </div>
      </div>

      <div className="grid2">
        <div className="card">
          <h2>By model</h2>
          <p className="hint">Most cars leaving in 3 months first. Warranty work is for the last 12 months.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Model</th><th scope="col" className="num">Under warranty</th><th scope="col" className="num">Leaving in 3 months</th><th scope="col" className="num">Warranty visits</th><th scope="col" className="num">Repeat repairs</th></tr></thead>
            <tbody>
              {w.byModel.map((m) => (
                <tr key={m.modelKey}><td>{m.model}</td><td className="num">{whole(m.inWarranty)}</td><td className="num">{whole(m.leaving3)}</td><td className="num">{whole(m.visits)}</td>
                  <td className="num">{m.visits === 0 ? "–" : <span className={m.repeatRate > 0.045 ? "tag risk" : "tag"}>{pct(m.repeatRate)}</span>}</td></tr>
              ))}
            </tbody>
          </table></div>
        </div>
        <div className="card">
          <h2>Customers to contact before warranty ends</h2>
          <p className="hint">Leaving in 3 months and not seen for 12. Showing {Math.min(SHOWN, w.outreach.length)} of {whole(w.outreach.length)}.</p>
          {w.outreach.length === 0 ? <p>No customers match.</p> : (
            <div className="table-wrap"><table>
              <thead><tr><th scope="col">Customer</th><th scope="col">Model</th><th scope="col">Warranty ends</th><th scope="col">Last visit</th></tr></thead>
              <tbody>
                {w.outreach.slice(0, SHOWN).map((o) => (
                  <tr key={o.customerRef}><td><Link href={href("/automotive/customers", { customer: o.customerRef })}>{o.customerRef}</Link></td><td>{o.model}</td><td>{monthLong(o.endsYm)}</td><td>{o.lastVisitYm === null ? "Never" : monthLabel(o.lastVisitYm)}</td></tr>
                ))}
              </tbody>
            </table></div>
          )}
        </div>
      </div>
    </>
  );
}
