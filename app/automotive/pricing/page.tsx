import Link from "next/link";
import { loadDb } from "@/lib/data";
import { listPriceAt, priceChanges, priceHistory, priceSummary } from "@/lib/metrics";
import { delta, monthLabel, monthLong, pct, qar, signedPct } from "@/lib/format";
import { href, readFilters, type Search } from "@/lib/params";
import { RAMADAN } from "@/lib/calendar";
import ScreenHeader from "@/components/ScreenHeader";
import Filters, { ChipGroup } from "@/components/Filters";
import Kpi from "@/components/Kpi";
import Sparkline from "@/components/Sparkline";
import { DiscountTrend, PriceTrend } from "@/components/PriceCharts";
import { BoxPlot, Dumbbell } from "@/components/Viz";
import { boxOf, type Box } from "@/lib/stats";

const YEARS = 6;

export default function PriceHistory({ searchParams }: { searchParams: Search }) {
  const db = loadDb();
  const { brand } = readFilters(db, searchParams);
  const end = db.endYm, from = end - YEARS * 12;
  const models = db.models.filter((m) => m.alfardan && (brand === "All" || m.brand === brand));
  const wanted = Number(Array.isArray(searchParams.model) ? searchParams.model[0] : searchParams.model);
  const model = models.find((m) => m.key === wanted) ?? models[0];

  const summaries = priceSummary(db, brand, end);
  const s = summaries.find((x) => x.modelKey === model.key)!;
  const history = priceHistory(db, model.key, from, end);
  const firstPriced = history.findIndex((p) => p.list !== null);
  const points = history.slice(firstPriced).map((p) => ({ ym: p.ym, label: monthLabel(p.ym), list: p.list, achieved: p.achieved, discount: p.discount, units: p.units }));
  const changes = priceChanges(db, "All", model.key);
  const markers = changes.filter((c) => c.from !== null && !c.reason.startsWith("Model year") && c.ym >= from).map((c) => ({ ym: c.ym, text: c.reason }));
  const firstYm = history[firstPriced].ym;
  const shades = RAMADAN.filter((r) => r.from >= firstYm && r.to < end).map((r) => ({ from: r.from, to: r.to }));
  const short = (name: string) => (brand === "All" ? name : name.slice(brand.length + 1));
  const since = monthLong(firstYm);
  const firstList = history[firstPriced].list!;
  const disc = delta(s.discountNow ?? 0, s.discountBefore, false, true);
  // Discount on every single car sold in the last 12 months, against the list price in force that month.
  const listCache = new Map<string, number | null>();
  const listFor = (modelKey: number, ym: number) => { const k = `${modelKey}|${ym}`; if (!listCache.has(k)) listCache.set(k, listPriceAt(db, modelKey, ym)); return listCache.get(k) ?? null; };
  const dealBoxes = models.map((m) => boxOf(short(m.name), db.vehicles.flatMap((v) => { if (v.modelKey !== m.key || v.saleYm < end - 12 || v.saleYm >= end) return []; const list = listFor(m.key, v.saleYm); return list ? [1 - v.price / list] : []; })))
    .filter((b): b is Box => b !== null && b.n >= 5).sort((a, b) => b.median - a.median);
  const discPairs = summaries.filter((r) => r.discountNow !== null && r.discountBefore !== null).map((r) => ({ label: short(r.model), a: r.discountBefore as number, b: r.discountNow as number }))
    .sort((a, b) => (b.b - b.a) - (a.b - a.a));

  return (
    <>
      <ScreenHeader path="/automotive/pricing" sub="List price for each model over time, against what customers actually paid. Alfardan is the only seller of these brands in Qatar, so the useful comparison is with our own past prices and discounts." />
      <Filters path="/automotive/pricing" brands={db.brands} brand={brand} />
      <div className="filters">
        <ChipGroup id="f-model" label="Model" items={models.map((m) => ({ key: m.key, text: short(m.name), href: href("/automotive/pricing", { brand, model: m.key }), on: m.key === model.key }))} />
      </div>

      <div className="kpis four">
        <Kpi label={`List price today${model.electric ? " (electric)" : ""}`} value={`QAR ${qar(s.list)}`} change={s.lastChange ? `Last changed ${monthLong(s.lastChange.ym)}` : "Unchanged since launch"} tone="flat" note={s.lastChange?.reason} />
        <Kpi label="Change over 12 months" value={s.change1y === null ? "New" : signedPct(s.change1y)} change={s.change1y === null ? "Less than a year of prices" : `From QAR ${qar(s.list / (1 + s.change1y))}`} tone="flat" />
        <Kpi label="Change over 3 years" value={s.change3y === null ? "New" : signedPct(s.change3y)} change={s.change3y === null ? `Priced since ${since}` : `From QAR ${qar(s.list / (1 + s.change3y))}`} tone="flat" note={s.change3y === null ? undefined : `${signedPct(s.list / firstList - 1)} since ${since}`} />
        <Kpi label="Average discount, last 6 months" value={s.discountNow === null ? "No sales" : pct(s.discountNow)} change={s.discountBefore === null ? "No sales a year earlier" : `${disc.text} on a year earlier`} tone={disc.tone} note="Below list, weighted by cars sold" />
      </div>

      <div className="card">
        <h2>{model.name}: list price and price paid</h2>
        <p className="hint">Steps each January are model-year updates; other changes are labelled. Grey bands are Ramadan, when offers usually widen the discount.</p>
        <PriceTrend data={points} markers={markers} shades={shades}
          summary={`${model.name} list price went from QAR ${qar(firstList)} in ${since} to QAR ${qar(s.list)} today. ${changes.length - 1} changes. Average discount in the last 6 months ${s.discountNow === null ? "not available" : pct(s.discountNow)}.`} />
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Discount off list price</h2>
          <p className="hint">Average price paid against the list price that month</p>
          <DiscountTrend data={points} shades={shades} summary={`Discount off list for ${model.name}: ${s.discountBefore === null ? "" : `${pct(s.discountBefore)} a year earlier, `}${s.discountNow === null ? "no recent sales" : `${pct(s.discountNow)} over the last 6 months`}.`} />
        </div>
        <div className="card">
          <h2>Price changes</h2>
          <p className="hint">Newest first</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Effective</th><th scope="col" className="num">List price (QAR)</th><th scope="col" className="num">Change</th><th scope="col">Reason</th></tr></thead>
            <tbody>
              {changes.map((c) => (
                <tr key={c.ym}>
                  <td>{monthLong(c.ym)}</td><td className="num">{qar(c.to)}</td>
                  <td className="num">{c.change === null ? "–" : <span className={c.change < 0 ? "tag down" : "tag up"}>{signedPct(c.change)}</span>}</td>
                  <td>{c.reason}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </div>
      </div>

      {dealBoxes.length > 1 || discPairs.length > 1 ? (
        <div className="grid2">
          {discPairs.length > 1 ? (
            <div className="card">
              <p className="eyebrow"><span>Dumbbell chart</span><span className="tag">Sample data</span></p>
              <h2>Discount now against a year earlier{brand === "All" ? "" : `, ${brand}`}</h2>
              <p className="hint">Average discount off list for each model: grey is the same 6 months a year earlier, blue is the last 6 months. A blue dot to the right of the grey one means customers are getting more off than they did. Widest increase first.</p>
              <Dumbbell rows={discPairs} aName="A year earlier" bName="Last 6 months" fmt="pct"
                summary={`Average discount a year earlier and now: ${discPairs.map((r) => `${r.label} ${pct(r.a)} to ${pct(r.b)}`).join("; ")}.`} />
            </div>
          ) : null}
          {dealBoxes.length > 1 ? (
            <div className="card">
              <p className="eyebrow"><span>Box plot</span><span className="tag">Sample data</span></p>
              <h2>How much discounts vary from car to car</h2>
              <p className="hint">Every car sold in the last 12 months, as its discount off the list price that month. The box holds the middle half of the deals and the white line is the typical deal. A wide box means the price depends a lot on the deal, not the list.</p>
              <BoxPlot rows={dealBoxes} fmt="pct" summary={`Typical discount per car, last 12 months: ${dealBoxes.map((b) => `${b.label} ${pct(b.median)} (middle half ${pct(b.q1)} to ${pct(b.q3)}, ${b.n} cars)`).join("; ")}.`} />
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="card">
        <h2>All models{brand === "All" ? "" : `, ${brand}`}</h2>
        <p className="hint">List price over {YEARS} years, how far it has moved, and the discount customers got over the last 6 months against the same months a year earlier. Select a model to see its history.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Model</th><th scope="col"><span className="sr-only">Trend</span></th><th scope="col" className="num">List price (QAR)</th><th scope="col" className="num">12 months</th><th scope="col" className="num">3 years</th><th scope="col" className="num">Discount now</th><th scope="col" className="num">A year earlier</th><th scope="col">Last change</th></tr></thead>
          <tbody>
            {summaries.map((r) => (
              <tr key={r.modelKey} aria-current={r.modelKey === model.key ? "true" : undefined} className={r.modelKey === model.key ? "selected" : undefined}>
                <td><Link href={href("/automotive/pricing", { brand, model: r.modelKey })} scroll={false}>{r.model}</Link>{r.electric ? " (electric)" : ""}</td>
                <td><Sparkline values={r.trail} /></td>
                <td className="num">{qar(r.list)}</td>
                <td className="num">{r.change1y === null ? "New" : signedPct(r.change1y)}</td>
                <td className="num">{r.change3y === null ? "New" : signedPct(r.change3y)}</td>
                <td className="num">{r.discountNow === null ? "–" : pct(r.discountNow)}</td>
                <td className="num">{r.discountBefore === null ? "–" : pct(r.discountBefore)}</td>
                <td>{r.lastChange ? `${monthLabel(r.lastChange.ym)}: ${r.lastChange.reason}` : "–"}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </div>
    </>
  );
}
