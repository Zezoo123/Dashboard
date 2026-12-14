import Link from "next/link";
import { eventsFor } from "@/lib/events";
import { loadDb } from "@/lib/data";
import { ALL, discountFor, kpis, monthly, readiness, shortfalls } from "@/lib/metrics";
import { revenueOutlook, stockAging, warrantySummary } from "@/lib/automotive";
import { loadModel, modelOutlook, seriesFor, totals } from "@/lib/model";
import { ModelStrip } from "@/components/ModelBits";
import { RevenueArea } from "@/components/Showcase";
import Gauge from "@/components/Gauge";
import { delta, millions, monthLabel, pct, signedPct } from "@/lib/format";
import { AREAS } from "@/lib/screens";
import { hotelPeriod, hotelSeries, loadReal } from "@/lib/real";
import ScreenHeader from "@/components/ScreenHeader";
import Kpi from "@/components/Kpi";
import { Treemap, Waterfall } from "@/components/Viz";
import { revenueDrivers } from "@/lib/kpi";
import { signedMillions } from "@/lib/format";

const Arrow = () => <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>;
const whole = (v: number) => Math.round(v).toLocaleString("en-US");
const sum = (xs: number[]) => xs.reduce((t, x) => t + x, 0);

export default function CommandCenter() {
  const db = loadDb();
  // Advanced views: a bridge from last year's revenue to this year's, and what the revenue is made of.
  const drivers = revenueDrivers(db, 6), modelName = new Map(db.models.map((m) => [m.key, m.name]));
  const byModel = new Map<string, { value: number; cars: number }>();
  for (const v of db.vehicles) if (v.saleYm >= db.endYm - 6) { const k = modelName.get(v.modelKey) ?? "Unknown", x = byModel.get(k) ?? { value: 0, cars: 0 }; x.value += v.price; x.cars++; byModel.set(k, x); }
  const end = db.endYm;
  const now = kpis(db, ALL, end - 12, end), prev = kpis(db, ALL, end - 24, end - 12);
  const change = (a: number, b: number, up: boolean, points: boolean) => { const d = delta(a, b, up, points); return { change: `${d.text} on the year before`, tone: d.tone }; };

  const m12 = monthly(db, ALL, end - 12, end);
  const model = loadModel(), revenueModel = seriesFor(model, "auto_revenue", ALL), unitsModel = seriesFor(model, "car_units", ALL);
  const outlook = revenueModel ? modelOutlook(revenueModel, 24) : revenueOutlook(db, ALL, 24, 6), lastActual = outlook.actual[outlook.actual.length - 1];
  const outlookData = [
    ...outlook.actual.map((p, i) => ({ label: monthLabel(p.ym), actual: p.value, forecast: i === outlook.actual.length - 1 ? p.value : null, range: i === outlook.actual.length - 1 ? [p.value, p.value] as [number, number] : null })),
    ...outlook.forecast.map((p) => ({ label: monthLabel(p.ym), actual: null, forecast: p.value, range: [p.low, p.high] as [number, number] })),
  ];
  const next6 = sum(outlook.forecast.map((p) => p.value));

  // The decisions waiting in Automotive, each taken from the screen that owns it.
  const warranty = warrantySummary(db, ALL, end);
  const stock = stockAging(db, ALL), aged = sum(stock.map((r) => r.aged)), agedValue = sum(stock.map((r) => r.agedValue));
  const ready = readiness(db), short = shortfalls(ready.rows, ready.centres, 2);
  const carsAhead = unitsModel ? totals(unitsModel) : null;
  const disc = discountFor(db, ALL, end - 6, end), discBefore = discountFor(db, ALL, end - 18, end - 12);
  const decisions = [
    { n: whole(warranty.atRisk3), text: "customers leave warranty within 3 months and have not been in for a year", to: "/automotive/warranty", open: "Warranty Intelligence" },
    { n: whole(aged), text: `unsold cars are over 90 days old, ${millions(agedValue)} at list price`, to: "/automotive/inventory", open: "Vehicle Inventory" },
    { n: String(short.length), text: "model and centre pairs are short of certified technicians", to: "/automotive/aftersales/technicians", open: "Technician readiness" },
    ...(carsAhead ? [{ n: signedPct(carsAhead.next / carsAhead.sameMonthsLastYear - 1), text: `forecast change in cars sold over the next ${unitsModel!.forecast.length} months against the same months last year (${whole(carsAhead.next)} cars)`, to: "/automotive/forecast", open: "Sales Forecasting" }] : []),
    { n: disc === null ? "–" : pct(disc), text: `average discount off list price${discBefore === null ? "" : `, against ${pct(discBefore)} a year earlier`}`, to: "/automotive/pricing", open: "Price History" },
  ];

  // Hospitality: real Qatar market figures for five-star hotels, from Qatar Tourism.
  const hotel = hotelSeries(loadReal().hotel, "5 Star Hotels"), hLast = hotel[hotel.length - 1], hEnd = hLast.ym + 1;
  const hNow = hotelPeriod(hotel, hEnd - 12, hEnd), hPrev = hotelPeriod(hotel, hEnd - 24, hEnd - 12);

  return (
    <>
      <ScreenHeader path="/" sub={<>The Group in one view, for the 12 months to {monthLabel(end - 1)}. Automotive figures are computed from the sample data. Hospitality shows the real Qatar five-star hotel market from Qatar Tourism: the benchmark for the Group&apos;s hotels, not their own results.</>} />

      <div className="grid2">
        <section className="card" aria-labelledby="auto-h">
          <p className="eyebrow"><span id="auto-h">Automotive</span><span className="badge">Computed from sample data</span></p>
          <div className="kpis" style={{ gridTemplateColumns: "repeat(2, 1fr)", marginBottom: 12 }}>
            <Kpi spark={m12.map((m) => m.revenue)} label="Revenue" value={millions(now.revenue)} {...change(now.revenue, prev.revenue, true, false)} note={`${pct(now.revenueAfter / now.revenue)} from after-sales`} />
            <Kpi spark={m12.map((m) => m.units)} label="Cars sold" value={whole(now.units)} {...change(now.units, prev.units, true, false)} note={`${pct(now.share)} market share`} />
            <Kpi spark={m12.map((m) => m.retention)} label="Service retention" value={pct(now.retention)} {...change(now.retention, prev.retention, true, true)} />
            <Kpi spark={m12.map((m) => m.parts)} label="Parts availability" value={pct(now.parts)} {...change(now.parts, prev.parts, true, true)} />
          </div>
          <Link className="alert more" href="/automotive" style={{ display: "inline-flex" }}>Open the Automotive dashboard <Arrow /></Link>
        </section>
        <section className="card" aria-labelledby="hosp-h">
          <p className="eyebrow"><span id="hosp-h">Hospitality</span><span className="badge real">Real public data</span></p>
          <p className="hint" style={{ margin: "0 0 10px" }}>Qatar five-star hotel market, 12 months to {monthLabel(hLast.ym)}</p>
          <div className="kpis" style={{ gridTemplateColumns: "repeat(2, 1fr)", marginBottom: 12 }}>
            <Kpi label="Revenue per available room" value={`QAR ${whole(hNow.revpar)}`} {...change(hNow.revpar, hPrev.revpar, true, false)} />
            <Kpi label="Occupancy" value={pct(hNow.occupancy)} {...change(hNow.occupancy, hPrev.occupancy, true, true)} />
            <Kpi label="Average daily rate" value={`QAR ${whole(hNow.adr)}`} {...change(hNow.adr, hPrev.adr, true, false)} />
            <Kpi label="Five-star rooms in the market" value={whole(hLast.rooms)} change={`${hLast.properties} hotels`} tone="flat" />
          </div>
          <Link className="alert more" href="/hospitality/overview" style={{ display: "inline-flex" }}>Open the Hospitality dashboard <Arrow /></Link>
        </section>
      </div>

      <div className="hero">
        <div className="card">
          <h2>Automotive revenue and forecast</h2>
          <p className="hint">Monthly revenue for 24 months, then the next six from the forecasting model ({millions(next6)} expected). The shaded band is the likely range.</p>
          <RevenueArea data={outlookData} todayLabel={monthLabel(lastActual.ym)} events={eventsFor(outlook.actual[0].ym, outlook.forecast[outlook.forecast.length - 1].ym, "auto")} summary={`Automotive monthly revenue from ${monthLabel(outlook.actual[0].ym)} to ${monthLabel(lastActual.ym)}, latest ${millions(lastActual.value)}. Forecast for the next six months: ${millions(next6)}.`} />
          {revenueModel ? <ModelStrip model={model} series={revenueModel} /> : null}
        </div>
        <div className="card">
          <h2>Automotive health</h2>
          <p className="hint">Last 12 months. The tick marks a working target where one exists.</p>
          <div className="gauges">
            <Gauge label="Service retention" value={now.retention} note="Due cars that came back" />
            <Gauge label="Parts availability" value={now.parts} target={0.9} note="Working target 90%" />
            <Gauge label="First-time fix" value={1 - now.repeat} note="Visits that were not a repeat" />
          </div>
        </div>
      </div>

      <div className="card">
        <h2>Waiting for a decision in Automotive</h2>
        <p className="hint">Each line comes from the screen that owns the number. Managers approve every action; nothing is sent automatically.</p>
        <div className="table-wrap"><table>
          <tbody>
            {decisions.map((d) => (
              <tr key={d.to}><td className="num" style={{ width: 96 }}><b style={{ fontSize: 18 }}>{d.n}</b></td><td>{d.text}</td><td style={{ whiteSpace: "nowrap" }}><Link href={d.to}>{d.open}</Link></td></tr>
            ))}
          </tbody>
        </table></div>
      </div>

      <div className="grid2">
        <div className="card">
          <p className="eyebrow"><span>Bridge chart</span><span className="tag">Sample data</span></p>
          <h2>Why automotive revenue changed</h2>
          <p className="hint">Last 6 months against the same months a year earlier. Grey bars are the two totals; blue steps added revenue and amber steps took it away. The steps add up exactly to the change.</p>
          <Waterfall steps={[{ label: "Same months\na year earlier", value: drivers.start, text: millions(drivers.start), total: true }, ...drivers.steps.map((s) => ({ label: s.label.replace(" per car", "\nper car").replace("Number of ", "Number of\n").replace("After-sales ", "After-sales\n"), value: s.change, text: signedMillions(s.change) })), { label: "Last 6 months", value: drivers.end, text: millions(drivers.end), total: true }]}
            summary={`Automotive revenue went from ${millions(drivers.start)} to ${millions(drivers.end)}. ${drivers.steps.map((s) => `${s.label}: ${signedMillions(s.change)}`).join("; ")}.`} />
        </div>
        <div className="card">
          <p className="eyebrow"><span>Treemap</span><span className="tag">Sample data</span></p>
          <h2>What car sales revenue is made of</h2>
          <p className="hint">Each tile is one model; its area is its share of sales revenue in the last 6 months. Darker means larger. Hover for the figures.</p>
          <Treemap items={[...byModel.entries()].map(([label, x]) => ({ label, value: x.value, text: millions(x.value), note: `${x.cars.toLocaleString("en-US")} cars` }))} summary={`Car sales revenue by model, last 6 months, ${byModel.size} models.`} height={280} />
        </div>
      </div>

      <h2 style={{ margin: "22px 0 12px" }}>The platform</h2>
      <div className="grid3">
        {AREAS.map((a) => {
          const live = a.screens.filter((s) => s.live).length, realCount = a.screens.filter((s) => s.real).length;
          return (
            <Link key={a.id} className="card alert" href={a.screens[0].path === "/" ? a.screens[1].path : a.screens[0].path}>
              <b style={{ fontSize: 15 }}>{a.title}</b>
              {a.screens.length} screens, {live === 0 ? "all concept" : [live - realCount ? `${live - realCount} computed from sample data` : "", realCount ? `${realCount} on real public data` : ""].filter(Boolean).join(", ")}
              <span className="more">Open <Arrow /></span>
            </Link>
          );
        })}
      </div>
    </>
  );
}
