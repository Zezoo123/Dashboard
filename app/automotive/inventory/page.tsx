import { loadDb } from "@/lib/data";
import { AGE_BUCKETS, AGED_DAYS, oldestStock, stockAging } from "@/lib/automotive";
import { millions, qar } from "@/lib/format";
import { readFilters, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import Filters from "@/components/Filters";
import Kpi from "@/components/Kpi";
import { Bars, Bubbles } from "@/components/Charts";
import { StockTreemap } from "@/components/Showcase";
import { BoxPlot, Sankey } from "@/components/Viz";
import { boxOf, type Box } from "@/lib/stats";

const TARGET_DAYS = 90;
const whole = (v: number) => Math.round(v).toLocaleString("en-US");

/** Cell tint: blue for fresh stock, red once it is aged, stronger as the share of the model's stock grows. Text stays dark. */
function tint(count: number, units: number, aged: boolean) {
  if (count === 0) return undefined;
  const alpha = 0.08 + 0.3 * Math.min(1, count / Math.max(1, units) / 0.5);
  return { background: aged ? `rgba(176, 52, 46, ${alpha})` : `rgba(47, 111, 222, ${alpha})` };
}

export default function Inventory({ searchParams }: { searchParams: Search }) {
  const db = loadDb();
  const { brand } = readFilters(db, searchParams);
  const rows = stockAging(db, brand);
  const units = rows.reduce((t, r) => t + r.units, 0), value = rows.reduce((t, r) => t + r.value, 0);
  const aged = rows.reduce((t, r) => t + r.aged, 0), agedValue = rows.reduce((t, r) => t + r.agedValue, 0);
  const monthly = rows.reduce((t, r) => t + r.monthlySales, 0);
  const cover = monthly === 0 ? null : (units / monthly) * 30;
  const mine = db.stock.filter((s) => brand === "All" || s.brand === brand);
  const count = (status: string) => mine.filter((s) => s.status === status).length;
  const totals = AGE_BUCKETS.map((_, i) => rows.reduce((t, r) => t + r.buckets[i], 0));
  const slow = [...rows].filter((r) => r.daysOfSupply !== null).sort((a, b) => (b.daysOfSupply as number) - (a.daysOfSupply as number));
  const oldest = oldestStock(db, brand, 15);
  const bubbles = rows.filter((r) => r.daysOfSupply !== null && r.units > 0).map((r) => {
    const days = r.daysOfSupply as number, share = r.aged / r.units;
    return { label: r.model, x: Math.round(days), y: share, size: r.value, flag: days > TARGET_DAYS && share >= 0.2, detail: `${whole(days)} days of supply, ${(share * 100).toFixed(0)}% aged, ${r.units} cars worth ${millions(r.value)}` };
  });
  const flagged = bubbles.filter((b) => b.flag);
  const tiles = rows.filter((r) => r.value > 0).sort((a, b) => b.value - a.value).map((r) => ({ name: r.model, size: r.value, share: r.aged / r.units, detail: `${r.units} cars worth ${millions(r.value)}, of which ${r.aged} aged (${millions(r.agedValue)})` }));

  // Flow of unsold cars: brand (or model for one brand), then where the car is, then whether it can be sold today.
  const modelName = new Map(db.models.map((m) => [m.key, m.name]));
  const STATE: Record<string, string> = { Available: "Available to sell", Reserved: "Reserved", "In transit": "Not yet arrived" };
  const firstOf = (s: (typeof mine)[number]) => (brand === "All" ? s.brand : modelName.get(s.modelKey) ?? "");
  const tally = (key: (s: (typeof mine)[number]) => [string, string]) => {
    const m = new Map<string, { from: string; to: string; value: number; money: number }>();
    for (const s of mine) { const [from, to] = key(s), k = `${from}|${to}`, x = m.get(k) ?? { from, to, value: 0, money: 0 }; x.value++; x.money += s.price; m.set(k, x); }
    return [...m.values()];
  };
  const stockFirst = tally((s) => [firstOf(s), s.location]), stockSecond = tally((s) => [s.location, STATE[s.status] ?? s.status]);
  const ranked = (side: "from" | "to", links: typeof stockFirst) => { const m = new Map<string, number>(); links.forEach((l) => m.set(l[side], (m.get(l[side]) ?? 0) + l.value)); return [...m].sort((a, b) => b[1] - a[1]); };
  const places = ranked("to", stockFirst), states = ranked("to", stockSecond);
  const ageOf = (s: (typeof mine)[number]) => db.asOfDay - s.arrivalDay;
  const ageBoxes = [...places.map(([p]) => boxOf(p, mine.filter((s) => s.location === p).map(ageOf))), ...["Available", "Reserved"].map((st) => boxOf(`${st}, any place`, mine.filter((s) => s.status === st).map(ageOf)))].filter((b): b is Box => b !== null);

  return (
    <>
      <ScreenHeader path="/automotive/inventory" sub={<>Unsold cars at the end of the data, by how long they have been in stock. A car is aged after {AGED_DAYS} days. Days of supply is stock divided by the last three months&apos; selling rate.</>} />
      <Filters path="/automotive/inventory" brands={db.brands} brand={brand} />

      <div className="kpis four">
        <Kpi label="Cars in stock" value={whole(units)} change={`${count("Available")} available, ${count("Reserved")} reserved, ${count("In transit")} in transit`} tone="flat" />
        <Kpi label="Stock value at list price" value={millions(value)} change={`${whole(monthly)} cars sold a month recently`} tone="flat" />
        <Kpi label="Days of supply" value={cover === null ? "No sales" : `${whole(cover)} days`} change={cover === null ? "" : cover > TARGET_DAYS ? `Above the ${TARGET_DAYS}-day guide` : `Within the ${TARGET_DAYS}-day guide`} tone={cover !== null && cover > TARGET_DAYS ? "bad" : "good"} note="Guide figure, to be agreed" />
        <Kpi label={`Aged over ${AGED_DAYS} days`} value={`${whole(aged)} cars`} change={`${millions(agedValue)} at list price`} tone={aged > 0 ? "bad" : "good"} note={units ? `${((aged / units) * 100).toFixed(0)}% of stock` : undefined} />
      </div>

      <div className="card">
        <h2>Stock by age</h2>
        <p className="hint">Days since arrival. Red columns are aged stock; a brighter cell holds a larger share of that model&apos;s stock.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Model</th>{AGE_BUCKETS.map((b) => <th key={b.label} scope="col" className="cell">{b.label}</th>)}<th scope="col" className="num">Total</th><th scope="col" className="num">Average age</th><th scope="col" className="num">Days of supply</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.modelKey}>
                <th scope="row" className="row-head">{r.model}{r.electric ? " (electric)" : ""}</th>
                {r.buckets.map((n, i) => <td key={i} className="heat" style={tint(n, r.units, AGE_BUCKETS[i].from > AGED_DAYS)}>{n === 0 ? <span className="flat" aria-label="none">·</span> : n}</td>)}
                <td className="num">{r.units}</td><td className="num">{whole(r.avgAge)} days</td>
                <td className="num">{r.daysOfSupply === null ? "–" : <span className={r.daysOfSupply > TARGET_DAYS ? "tag risk" : "tag ok"}>{whole(r.daysOfSupply)}</span>}</td>
              </tr>
            ))}
            {rows.length > 1 ? <tr><th scope="row" className="row-head"><b>All shown</b></th>{totals.map((n, i) => <td key={i} className="heat"><b>{n}</b></td>)}<td className="num"><b>{units}</b></td><td /><td /></tr> : null}
          </tbody>
        </table></div>
      </div>

      <div className="card">
        <h2>Where the money is tied up</h2>
        <p className="hint">Each tile is a model and its area is the list value of its unsold cars. A brighter tile has a larger share of aged stock, so large dark tiles are where a price action frees the most cash.</p>
        <StockTreemap data={tiles} summary={`Stock value by model, largest first: ${tiles.slice(0, 5).map((t) => `${t.name} ${millions(t.size)} with ${(t.share * 100).toFixed(0)}% aged`).join("; ")}.`} />
      </div>

      {mine.length ? (
        <div className="grid2">
          <div className="card">
            <p className="eyebrow"><span>Flow chart</span><span className="tag">Sample data</span></p>
            <h2>Where the unsold cars are</h2>
            <p className="hint">Follow {whole(mine.length)} unsold cars from left to right: {brand === "All" ? "brand" : "model"}, then where the car is, then whether it can be sold today. A wider band is more cars. Hover for the count and list value.</p>
            <Sankey columns={[ranked("from", stockFirst).map((x) => x[0]), places.map((x) => x[0]), states.map((x) => x[0])]} height={340}
              links={[...stockFirst, ...stockSecond].map((l) => ({ from: l.from, to: l.to, value: l.value, text: `${whole(l.value)} cars, ${millions(l.money)} at list price` }))}
              summary={`${whole(mine.length)} unsold cars. Where: ${places.map(([n, v]) => `${n} ${whole(v)}`).join(", ")}. State: ${states.map(([n, v]) => `${n} ${whole(v)}`).join(", ")}.`} />
          </div>
          <div className="card">
            <p className="eyebrow"><span>Box plot</span><span className="tag">Sample data</span></p>
            <h2>How long cars have waited</h2>
            <p className="hint">Days since arrival, first by where the car is and then by sale status. The box holds the middle half of the cars and the white line is the typical car; a long line to the right means a tail of old stock. A car is aged after {AGED_DAYS} days.</p>
            <BoxPlot rows={ageBoxes} fmt="int" summary={`Days in stock, typical car and middle half: ${ageBoxes.map((b) => `${b.label} ${whole(b.median)} days (${whole(b.q1)} to ${whole(b.q3)})`).join("; ")}.`} />
          </div>
        </div>
      ) : null}

      <div className="card">
        <h2>Where the stock problem is</h2>
        <p className="hint">Each bubble is a model: further right is slower to sell, higher has more aged stock, larger is more money tied up. Red models are over the {TARGET_DAYS}-day guide with at least a fifth of their stock aged.</p>
        <Bubbles data={bubbles} xName="Days of supply" yName="Share of stock aged" xLine={{ value: TARGET_DAYS, label: `${TARGET_DAYS} days` }}
          summary={flagged.length ? `Models that are both slow and aged: ${flagged.map((b) => `${b.label} (${b.detail})`).join("; ")}.` : "No model is both over the days-of-supply guide and at least a fifth aged."} />
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Days of supply by model</h2>
          <p className="hint">Red bars are above the {TARGET_DAYS}-day guide</p>
          <Bars data={slow.map((r) => ({ label: r.model, days: Math.round(r.daysOfSupply as number), over: (r.daysOfSupply as number) > TARGET_DAYS }))} valueKey="days" name="Days of supply" horizontal flagKey="over"
            threshold={{ value: TARGET_DAYS, label: `${TARGET_DAYS} days` }} height={Math.max(180, slow.length * 34)}
            summary={`Days of supply by model. Highest: ${slow.slice(0, 3).map((r) => `${r.model} ${whole(r.daysOfSupply as number)} days`).join(", ")}.`} />
        </div>
        <div className="card">
          <h2>Oldest cars in stock</h2>
          <p className="hint">Candidates for a price action or a move between sites</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Stock no.</th><th scope="col">Model</th><th scope="col">Where</th><th scope="col">Status</th><th scope="col" className="num">Days</th><th scope="col" className="num">List (QAR)</th></tr></thead>
            <tbody>
              {oldest.map((s) => (
                <tr key={s.key}><td>STK-{String(s.key).padStart(4, "0")}</td><td>{s.model}</td><td>{s.location}</td><td><span className={s.status === "Reserved" ? "tag ok" : "tag"}>{s.status}</span></td><td className="num">{s.age}</td><td className="num">{qar(s.price)}</td></tr>
              ))}
            </tbody>
          </table></div>
        </div>
      </div>
    </>
  );
}
