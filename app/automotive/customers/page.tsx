import { AMBER, BLUE, GREY, RED, TEAL } from "@/lib/colors";
import Link from "next/link";
import { loadDb } from "@/lib/data";
import { customerBook, customerList, customerSegments, customerFlow, customerStatus, statusByBrand, STATUSES, WARRANTY_STATES, warrantyEndYm, type CustomerStatus } from "@/lib/automotive";
import { MixBars } from "@/components/Charts";
import { Flow } from "@/components/Showcase";
import { millions, monthLabel, monthLong, pct, qar } from "@/lib/format";
import { href, one, readFilters, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import Filters, { ChipGroup } from "@/components/Filters";
import Kpi from "@/components/Kpi";
import { BoxPlot } from "@/components/Viz";
import { boxOf, type Box } from "@/lib/stats";

const whole = (v: number) => Math.round(v).toLocaleString("en-US");
const TAG: Record<CustomerStatus, string> = { New: "tag", Active: "tag ok", "At risk": "tag warn", Lost: "tag risk" };
const MEANING: Record<CustomerStatus, string> = {
  New: "Car is too new to be due a service", Active: "Visited in the last 12 months",
  "At risk": "13 to 24 months without a visit", Lost: "More than 24 months without a visit",
};
const ACTION: Record<CustomerStatus, string> = {
  New: "Book the first service before the car is a year old.",
  Active: "Keep the service rhythm. Offer a service plan before the warranty ends.",
  "At risk": "Contact now with a service offer. This is the cheapest point to win the customer back.",
  Lost: "Likely using an independent garage. Worth one win-back offer, then stop spending on it.",
};

export default function Customers({ searchParams }: { searchParams: Search }) {
  const db = loadDb();
  const { brand } = readFilters(db, searchParams);
  const end = db.endYm;
  const wantedStatus = one(searchParams.status) as CustomerStatus;
  const status: CustomerStatus | "All" = STATUSES.includes(wantedStatus) ? wantedStatus : "All";
  const q = (one(searchParams.q) ?? "").trim().slice(0, 20);
  const selectedRef = (one(searchParams.customer) ?? "").trim().toUpperCase();
  const selected = customerBook(db).get(selectedRef);

  const segments = customerSegments(db, brand, end);

  const mix = statusByBrand(db, db.endYm);
  const flow = customerFlow(db, brand, db.endYm);
  // Brands with under 5% of the customers are drawn as one band, so every band is wide enough to label.
  const brandSize = new Map<string, number>();
  flow.first.forEach((l) => brandSize.set(l.source, (brandSize.get(l.source) ?? 0) + l.value));
  const small = new Set([...brandSize].filter(([, n]) => n < flow.total * 0.05).map(([b]) => b));
  if (small.size > 1) {
    const merged = new Map<string, number>();
    flow.first.filter((l) => small.has(l.source)).forEach((l) => merged.set(l.target, (merged.get(l.target) ?? 0) + l.value));
    flow.first = [...flow.first.filter((l) => !small.has(l.source)), ...[...merged].map(([target, value]) => ({ source: "Other brands", target, value }))];
  }
  const flowBrands = [...db.brands, "Other brands"].filter((b) => flow.first.some((l) => l.source === b));
  const statusColor = [GREY, BLUE, AMBER, RED];
  const flowNodes = [
    ...flowBrands.map((name) => ({ name, color: "#6b7ba3", column: 0 })),
    ...WARRANTY_STATES.filter((w) => flow.first.some((l) => l.target === w)).map((name) => ({ name: name as string, color: name === "In warranty" ? TEAL : "#cf8f14", column: 1 })),
    ...STATUSES.filter((st) => flow.second.some((l) => l.target === st)).map((name) => ({ name: name as string, color: statusColor[STATUSES.indexOf(name)], column: 2 })),
  ];
  const nodeIndex = new Map(flowNodes.map((n, i) => [n.name, i]));
  const flowLinks = [...flow.first, ...flow.second].filter((l) => l.value > 0).map((l) => ({ source: nodeIndex.get(l.source) as number, target: nodeIndex.get(l.target) as number, value: l.value }));
  const lostAfter = flow.second.filter((l) => l.source === "Out of warranty" && (l.target === "At risk" || l.target === "Lost")).reduce((t, l) => t + l.value, 0);
  const total = segments.reduce((t, s) => t + s.customers, 0);
  // Spread of service spend per year of ownership, customer by customer, by status and by brand (or by model for one brand).
  const book = [...customerBook(db).values()].filter((c) => brand === "All" || c.brand === brand);
  const spendBy = (label: string, cs: typeof book) => boxOf(label, cs.map((c) => c.service / Math.max(1 / 12, (end - c.firstSaleYm) / 12)));
  const usable = (b: Box | null): b is Box => b !== null && b.max > 0;
  const spendStatus = STATUSES.map((st) => spendBy(st, book.filter((c) => customerStatus(c, end) === st))).filter(usable);
  const spendGroups = (brand === "All" ? db.brands.map((b) => spendBy(b, book.filter((c) => c.brand === b))) : [...new Set(book.map((c) => c.cars[0].model))].map((m) => spendBy(m, book.filter((c) => c.cars[0].model === m))))
    .filter(usable).sort((a, b) => b.median - a.median);
  const spendWords = (rows: Box[]) => rows.map((b) => `${b.label} QAR ${qar(b.median)} (middle half ${qar(b.q1)} to ${qar(b.q3)}, ${whole(b.n)} customers)`).join("; ");
  const list = customerList(db, brand, end, status, q, 25);
  const centre = new Map(db.locations.map((l) => [l.key, l.name]));
  const link = (extra: Record<string, string>) => href("/automotive/customers", { brand, status: status === "All" ? "" : status, q, ...extra });

  return (
    <>
      <ScreenHeader path="/automotive/customers" sub="Every customer with their car, service history and spend. Status comes from how long it is since the last workshop visit. References are pseudonymous; no names or contact details are held." />
      <Filters path="/automotive/customers" brands={db.brands} brand={brand} />

      <div className="kpis four">
        {segments.map((s) => (
          <Kpi key={s.status} label={`${s.status} customers`} value={whole(s.customers)} change={total ? `${pct(s.customers / total, 0)} of customers` : ""} tone={s.status === "Lost" || s.status === "At risk" ? "bad" : s.status === "Active" ? "good" : "flat"} note={MEANING[s.status]} />
        ))}
      </div>

      {selected ? (() => {
        const st = customerStatus(selected, end);
        const years = Math.max(1 / 12, (end - selected.firstSaleYm) / 12);
        return (
          <div className="card" id="profile">
            <h2>Customer {selected.ref} <span className={TAG[st]}>{st}</span></h2>
            <p className="hint">{MEANING[st]}. Suggested next step: {ACTION[st]}</p>
            <div className="kpis four" style={{ marginBottom: 14 }}>
              <Kpi label="Lifetime revenue" value={`QAR ${qar(selected.purchase + selected.service)}`} change={`QAR ${qar(selected.purchase)} on cars`} tone="flat" />
              <Kpi label="Service spend" value={`QAR ${qar(selected.service)}`} change={`QAR ${qar(selected.service / years)} per year of ownership`} tone="flat" />
              <Kpi label="Workshop visits" value={String(selected.visits.length)} change={selected.lastVisitYm === null ? "Never visited" : `Last visit ${monthLong(selected.lastVisitYm)}`} tone="flat" />
              <Kpi label="Customer since" value={monthLabel(selected.firstSaleYm)} change={`${years.toFixed(1)} years`} tone="flat" />
            </div>
            <div className="grid2">
              <div className="table-wrap"><table>
                <thead><tr><th scope="col">Car</th><th scope="col">Bought</th><th scope="col" className="num">Paid (QAR)</th><th scope="col">Centre</th><th scope="col">Warranty</th></tr></thead>
                <tbody>
                  {selected.cars.map((car) => {
                    const ends = warrantyEndYm(car.saleYm);
                    return <tr key={car.key}><td>{car.model}</td><td>{monthLong(car.saleYm)}</td><td className="num">{qar(car.price)}</td><td>{centre.get(car.locationKey)}</td><td><span className={ends >= end ? "tag ok" : "tag"}>{ends >= end ? `Until ${monthLabel(ends)}` : `Ended ${monthLabel(ends)}`}</span></td></tr>;
                  })}
                </tbody>
              </table></div>
              <div className="table-wrap">
                {selected.visits.length === 0 ? <p>No workshop visits yet.</p> : (
                  <table>
                    <thead><tr><th scope="col">Visit</th><th scope="col">Type</th><th scope="col" className="num">Amount (QAR)</th></tr></thead>
                    <tbody>
                      {selected.visits.map((v, i) => <tr key={i}><td>{monthLong(v.ym)}</td><td>{v.inWarranty ? "In warranty" : "Paid"}{v.repeat ? ", repeat repair" : ""}</td><td className="num">{qar(v.amount)}</td></tr>)}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        );
      })() : selectedRef ? <div className="card"><p>No customer with reference {selectedRef}.</p></div> : null}

      <div className="card">
        <h2>Value by status</h2>
        <p className="hint">Lifetime revenue is car purchases plus service. Service per year of ownership is the growth measure in the framework.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Status</th><th scope="col" className="num">Customers</th><th scope="col" className="num">Car sales</th><th scope="col" className="num">Service income</th><th scope="col" className="num">Lifetime revenue per customer (QAR)</th><th scope="col" className="num">Service per year owned (QAR)</th></tr></thead>
          <tbody>
            {segments.map((s) => (
              <tr key={s.status}><td><span className={TAG[s.status]}>{s.status}</span></td><td className="num">{whole(s.customers)}</td><td className="num">{millions(s.purchase)}</td><td className="num">{millions(s.service)}</td><td className="num">{qar(s.lifetime)}</td><td className="num">{qar(s.servicePerYear)}</td></tr>
            ))}
          </tbody>
        </table></div>
      </div>

      {spendStatus.length > 1 || spendGroups.length > 1 ? (
        <div className="grid2">
          {spendStatus.length > 1 ? (
            <div className="card">
              <p className="eyebrow"><span>Box plot</span><span className="tag">Sample data</span></p>
              <h2>Service spend per year owned, by status</h2>
              <p className="hint">Each customer&apos;s workshop spend divided by the years since they bought, in QAR. The box holds the middle half of customers and the white line is the typical customer. The table above gives one average per status; this shows how much customers inside a status differ.{spendStatus.some((b) => b.label === "New") ? "" : " New customers have not spent yet and are left out."}</p>
              <BoxPlot rows={spendStatus} fmt="qar" summary={`Typical service spend per year owned: ${spendWords(spendStatus)}.`} />
            </div>
          ) : null}
          {spendGroups.length > 1 ? (
            <div className="card">
              <p className="eyebrow"><span>Box plot</span><span className="tag">Sample data</span></p>
              <h2>Service spend per year owned, by {brand === "All" ? "brand" : "model"}</h2>
              <p className="hint">The same yearly spend, grouped by {brand === "All" ? "brand" : "the customer's first car"}. A wide box means customers of that {brand === "All" ? "brand" : "model"} differ a lot; a long line to the right is a few very high spenders.</p>
              <BoxPlot rows={spendGroups} fmt="qar" summary={`Typical service spend per year owned: ${spendWords(spendGroups)}.`} />
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="card">
        <h2>Where customers are</h2>
        <p className="hint">Follow {whole(flow.total)} customers from left to right: their brand{small.size > 1 ? ` (${[...small].join(", ")} are grouped as other brands)` : ""}, whether their newest car is still under warranty, and where they stand with the workshop today. The width of a band is the number of customers. {lostAfter > 0 ? `${whole(lostAfter)} of the customers out of warranty are at risk or lost.` : ""}</p>
        <Flow nodes={flowNodes} links={flowLinks} lastColumn={2} height={360}
          summary={`Of ${whole(flow.total)} customers: ${flow.second.map((l) => `${l.source} and ${l.target} ${whole(l.value)}`).join(", ")}.`} />
      </div>

      {brand === "All" ? (
        <div className="card">
          <h2>Status mix by brand</h2>
          <p className="hint">Each bar is all of a brand&apos;s customers, so brands of different sizes can be compared. More amber and red means more customers drifting away from the workshop.</p>
          <MixBars data={mix.map((r) => ({ label: r.brand, ...Object.fromEntries(STATUSES.map((st, i) => [st, r.counts[i]])) }))}
            series={STATUSES.map((st, i) => ({ key: st, name: st, color: [GREY, BLUE, AMBER, RED][i] }))}
            summary={`Share of customers at risk or lost, by brand: ${mix.map((r) => `${r.brand} ${pct((r.counts[2] + r.counts[3]) / r.total, 0)}`).join(", ")}.`} />
        </div>
      ) : null}

      <div className="card ask">
        <h2>Find a customer</h2>
        <div className="filters">
          <ChipGroup id="f-status" label="Status" items={(["All", ...STATUSES] as const).map((s) => ({ key: s, text: s, href: href("/automotive/customers", { brand, status: s === "All" ? "" : s, q }), on: s === status }))} />
        </div>
        <label htmlFor="q">Customer reference</label>
        <form method="get" action="/automotive/customers" role="search">
          {brand !== "All" ? <input type="hidden" name="brand" value={brand} /> : null}
          {status !== "All" ? <input type="hidden" name="status" value={status} /> : null}
          <input id="q" name="q" type="search" defaultValue={q} placeholder="For example C-10432" autoComplete="off" />
          <button type="submit">Search</button>
        </form>
        <p className="hint" style={{ margin: "0 0 12px" }}>Highest service spend first. Showing {list.rows.length} of {whole(list.total)}.</p>
        {list.rows.length === 0 ? <p>No customers match. Try a shorter reference or another status.</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Customer</th><th scope="col">Car</th><th scope="col">Bought</th><th scope="col">Status</th><th scope="col" className="num">Visits</th><th scope="col">Last visit</th><th scope="col" className="num">Service spend (QAR)</th></tr></thead>
            <tbody>
              {list.rows.map(({ customer: c, status: st }) => (
                <tr key={c.ref} className={c.ref === selectedRef ? "selected" : undefined}>
                  <td><Link href={link({ customer: c.ref }) + "#profile"}>{c.ref}</Link></td><td>{c.cars.map((car) => car.model).join(", ")}</td><td>{monthLabel(c.firstSaleYm)}</td>
                  <td><span className={TAG[st]}>{st}</span></td><td className="num">{c.visits.length}</td><td>{c.lastVisitYm === null ? "Never" : monthLabel(c.lastVisitYm)}</td><td className="num">{qar(c.service)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
