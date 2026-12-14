import ScreenHeader from "@/components/ScreenHeader";
import AftersalesTabs from "@/components/AftersalesTabs";
import { ChipGroup } from "@/components/Filters";
import { loadDb } from "@/lib/data";
import { readiness, shortfalls } from "@/lib/metrics";
import type { Search } from "@/lib/params";

export default function Technicians({ searchParams }: { searchParams: Search }) {
  const db = loadDb();
  const raw = Number(Array.isArray(searchParams.min) ? searchParams.min[0] : searchParams.min);
  const minimum = [1, 2, 3].includes(raw) ? raw : 2;
  const { centres, rows } = readiness(db);
  const short = shortfalls(rows, centres, minimum);

  return (
    <>
      <ScreenHeader path="/automotive/aftersales" title="After-sales & Workshop" sub={<>Certified technicians for each model at each service centre. {short.length} pairs are below the minimum, {short.filter((s) => s.electric).length} of them electric models.</>} />
      <AftersalesTabs current="technicians" />
      <div className="filters">
        <ChipGroup id="f-min" label="Minimum per centre" items={[1, 2, 3].map((m) => ({ key: m, text: `${m} technician${m > 1 ? "s" : ""}`, href: `/automotive/aftersales/technicians?min=${m}`, on: m === minimum }))} />
      </div>
      <div className="card">
        <h2>Certified technicians by model and centre</h2>
        <p className="hint">Red cells are below the minimum of {minimum}. A dash means the centre does not service that brand.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Model</th>{centres.map((c) => <th scope="col" key={c} className="cell">{c}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.modelKey}>
                <th scope="row" className="row-head">{r.model}{r.electric ? " (electric)" : ""}</th>
                {r.cells.map((n, i) => <td key={i} className={n === null ? "cell na" : n < minimum ? "cell short" : "cell"}>{n === null ? <><span aria-hidden="true">–</span><span className="sr-only">Not serviced</span></> : n < minimum ? <>{n}<span className="sr-only"> (below minimum)</span></> : n}</td>)}
              </tr>
            ))}
          </tbody>
        </table></div>
      </div>
      <div className="card">
        <h2>Training needed</h2>
        {short.length === 0 ? <p>Every centre meets the minimum.</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Model</th><th scope="col">Centre</th><th scope="col" className="num">Certified now</th><th scope="col" className="num">To train</th></tr></thead>
            <tbody>{short.map((s) => <tr key={s.model + s.centre}><td>{s.model}</td><td>{s.centre}</td><td className="num">{s.count}</td><td className="num">{minimum - s.count}</td></tr>)}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
