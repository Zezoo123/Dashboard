// A left-to-right lineage diagram: who supplies the data, the inputs, the step that builds the result, the result,
// and the screens that show it. Plain SVG drawn on the server; every box is also listed in the tables on the page.
export type GraphNode = { id: string; label: string; sub?: string; href?: string; strong?: boolean };
export type GraphColumn = { title: string; nodes: GraphNode[] };

const W = 204, GAP = 42, ROW = 50, BOX = 40, TOP = 30;
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export default function LineageGraph({ columns, edges, summary }: { columns: GraphColumn[]; edges: [string, string][]; summary: string }) {
  const rows = Math.max(...columns.map((c) => c.nodes.length)), height = TOP + rows * ROW + 6, width = columns.length * W + (columns.length - 1) * GAP;
  const at = new Map<string, { x: number; y: number }>();
  columns.forEach((c, ci) => { const offset = ((rows - c.nodes.length) * ROW) / 2; c.nodes.forEach((n, ni) => at.set(n.id, { x: ci * (W + GAP), y: TOP + offset + ni * ROW })); });
  return (
    <figure style={{ margin: 0 }}>
      <div style={{ overflowX: "auto" }}>
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={summary} style={{ width: "100%", minWidth: Math.min(900, width), maxWidth: Math.max(900, width), height: "auto", display: "block" }}>
          {columns.map((c, ci) => <text key={c.title} x={ci * (W + GAP)} y={14} fill="var(--ink2)" fontSize="11" fontWeight="600" letterSpacing="0.08em">{c.title.toUpperCase()}</text>)}
          {edges.map(([a, b]) => {
            const p = at.get(a), q = at.get(b); if (!p || !q) return null;
            const x1 = p.x + W, y1 = p.y + BOX / 2, x2 = q.x, y2 = q.y + BOX / 2, mid = (x1 + x2) / 2;
            return <path key={`${a}>${b}`} d={`M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`} fill="none" stroke="var(--line-strong)" strokeWidth="1.5" />;
          })}
          {columns.flatMap((c) => c.nodes).map((n) => {
            const p = at.get(n.id)!;
            const box = (
              <g>
                <title>{n.sub ? `${n.label}: ${n.sub}` : n.label}</title>
                <rect x={p.x} y={p.y} width={W} height={BOX} rx="8" fill={n.strong ? "rgba(232,185,92,0.12)" : "var(--line-soft)"} stroke={n.strong ? "var(--gold)" : "var(--line)"} strokeWidth={n.strong ? 1.5 : 1} />
                <text x={p.x + 10} y={p.y + (n.sub ? 16 : 24)} fill="var(--ink)" fontSize="12" fontWeight="600">{clip(n.label, 28)}</text>
                {n.sub ? <text x={p.x + 10} y={p.y + 31} fill="var(--ink2)" fontSize="10.5">{clip(n.sub, 36)}</text> : null}
              </g>
            );
            return n.href ? <a key={n.id} href={n.href}>{box}</a> : <g key={n.id}>{box}</g>;
          })}
        </svg>
      </div>
      <figcaption className="sr-only">{summary}</figcaption>
    </figure>
  );
}
