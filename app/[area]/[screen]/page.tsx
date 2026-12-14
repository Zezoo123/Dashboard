import { AMBER, BLUE, GREY } from "@/lib/colors";
import { notFound } from "next/navigation";
import { CONCEPTS, type ConceptChart, type ConceptTable } from "@/lib/concepts";
import { ALL_SCREENS } from "@/lib/screens";
import ScreenHeader from "@/components/ScreenHeader";
import Kpi from "@/components/Kpi";
import { Bars, Trend } from "@/components/Charts";

export function generateStaticParams() {
  return Object.keys(CONCEPTS).map((path) => { const [, area, screen] = path.split("/"); return { area, screen }; });
}
export function generateMetadata({ params }: { params: { area: string; screen: string } }) {
  const s = ALL_SCREENS.find((x) => x.path === `/${params.area}/${params.screen}`);
  return { title: s ? `${s.code} ${s.title} · Alfardan Intelligence` : "Alfardan Intelligence" };
}

const MONTHS = ["Dec 25", "Jan 26", "Feb 26", "Mar 26", "Apr 26", "May 26", "Jun 26", "Jul 26", "Aug 26", "Sep 26", "Oct 26", "Nov 26"];
const COLORS = [BLUE, AMBER, GREY];
const TAGS: Record<string, string> = { "+": "tag ok", "!": "tag risk", "?": "tag warn", "~": "tag" };

/** Twelve points from `start` to `end` with a fixed wobble, so an illustrative line looks like data without pretending to be. */
function draw(start: number, end: number, wobble: number, phase: number) {
  return MONTHS.map((_, i) => start + ((end - start) * i) / 11 + wobble * Math.sin(i * 1.1 + phase) * (i === 0 || i === 11 ? 0 : 1));
}

function Chart({ chart }: { chart: ConceptChart }) {
  const show = (v: number) => (chart.percent ? `${(v * 100).toFixed(0)}%` : v.toLocaleString("en-US"));
  if (chart.kind === "line") {
    const lines = chart.series.map(([, start, end, wobble], i) => draw(start, end, wobble, i * 1.7));
    const data = MONTHS.map((label, i) => Object.fromEntries([["label", label], ...lines.map((l, j) => [`s${j}`, l[i]])]));
    return <Trend data={data} percent={chart.percent} series={chart.series.map(([name], i) => ({ key: `s${i}`, name, color: COLORS[i % COLORS.length], dashed: i > 0 }))}
      summary={`${chart.title}, illustrative. ${chart.series.map(([name, start, end]) => `${name}: ${show(start)} to ${show(end)}`).join(". ")}.`} />;
  }
  return <Bars data={chart.items.map(([label, value]) => ({ label, value }))} valueKey="value" name={chart.title} percent={chart.percent} horizontal={chart.horizontal}
    height={chart.horizontal ? Math.max(200, chart.items.length * 38) : 240} summary={`${chart.title}, illustrative. ${chart.items.map(([l, v]) => `${l} ${show(v)}`).join(", ")}.`} />;
}

function Table({ table }: { table: ConceptTable }) {
  const right = table.columns.map((c) => c.endsWith(">"));
  return (
    <div className="card">
      <h2>{table.title}</h2>
      {table.hint ? <p className="hint">{table.hint}</p> : null}
      <div className="table-wrap"><table>
        <thead><tr>{table.columns.map((c, i) => <th key={c} scope="col" className={right[i] ? "num" : undefined}>{c.replace(/>$/, "")}</th>)}</tr></thead>
        <tbody>
          {table.rows.map((row, r) => (
            <tr key={r}>{row.map((cell, i) => {
              const tag = TAGS[cell[0]];
              return <td key={i} className={right[i] ? "num" : undefined}>{tag && cell.length > 1 ? <span className={tag}>{cell.slice(1)}</span> : cell}</td>;
            })}</tr>
          ))}
        </tbody>
      </table></div>
    </div>
  );
}

export default function ConceptScreen({ params }: { params: { area: string; screen: string } }) {
  const path = `/${params.area}/${params.screen}`;
  const concept = CONCEPTS[path];
  if (!concept) notFound();
  const kpiClass = concept.kpis.length === 3 ? "kpis three" : "kpis four";

  return (
    <>
      <ScreenHeader path={path} sub={concept.sub} />
      <div className="card">
        <h2>What this screen answers</h2>
        <ul className="notes">{concept.answers.map((a) => <li key={a}>{a}</li>)}</ul>
      </div>
      <div className={kpiClass}>
        {concept.kpis.map(([label, value, change, tone]) => <Kpi key={label} label={label} value={value} change={change} tone={tone} />)}
      </div>
      {concept.charts.length ? (
        <div className={concept.charts.length > 1 ? "grid2" : undefined}>
          {concept.charts.map((chart) => (
            <div className="card" key={chart.title}>
              <h2>{chart.title}</h2>
              <p className="hint">{chart.hint} · illustrative</p>
              <Chart chart={chart} />
            </div>
          ))}
        </div>
      ) : null}
      {concept.tables.map((t) => <Table key={t.title} table={t} />)}
    </>
  );
}
