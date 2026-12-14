// A heatmap drawn as a real table, so it reads with a screen reader and every cell keeps its number.
export type HeatCell = { text: string; title?: string; level: number | null; tone?: "blue" | "red" } | null;

const RGB = { blue: "59, 139, 255", red: "229, 83, 75" };
/** `level` runs 0 to 1. Text stays light on every tint. */
const tint = (c: NonNullable<HeatCell>) => (c.level === null ? undefined : { background: `rgba(${RGB[c.tone ?? "blue"]}, ${(0.06 + 0.64 * Math.max(0, Math.min(1, c.level))).toFixed(3)})` });

export function HeatLegend({ low, high, diverging }: { low: string; high: string; diverging?: boolean }) {
  const steps: { tone: "blue" | "red"; level: number }[] = diverging
    ? [{ tone: "red", level: 1 }, { tone: "red", level: 0.4 }, { tone: "blue", level: 0 }, { tone: "blue", level: 0.4 }, { tone: "blue", level: 1 }]
    : [0, 0.25, 0.5, 0.75, 1].map((level) => ({ tone: "blue" as const, level }));
  return (
    <p className="heat-legend" aria-hidden="true">
      <span>{low}</span>
      {steps.map((s, i) => <i key={i} style={tint({ text: "", ...s })} />)}
      <span>{high}</span>
    </p>
  );
}

export default function HeatTable({ corner, columns, rows, caption }: { corner: string; columns: string[]; rows: { label: string; note?: string; cells: HeatCell[] }[]; caption: string }) {
  return (
    <div className="table-wrap"><table className="heat-table">
      <caption className="sr-only">{caption}</caption>
      <thead><tr><th scope="col">{corner}</th>{columns.map((c) => <th key={c} scope="col" className="cell">{c}</th>)}</tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.label}>
            <th scope="row" className="row-head">{r.label}{r.note ? <span className="flat"> {r.note}</span> : null}</th>
            {r.cells.map((c, i) => c === null ? <td key={i} className="heat"><span className="flat" aria-label="no data">·</span></td> : <td key={i} className="heat" style={tint(c)} title={c.title}>{c.text}</td>)}
          </tr>
        ))}
      </tbody>
    </table></div>
  );
}
