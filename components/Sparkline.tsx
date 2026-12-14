import { useId } from "react";

/** Tiny list-price line for tables. Decorative: the numbers sit in the cells beside it. */
export default function Sparkline({ values, width = 96, height = 24 }: { values: number[]; width?: number; height?: number }) {
  if (values.length < 2) return null;
  const lo = Math.min(...values), hi = Math.max(...values), span = hi - lo || 1;
  const x = (i: number) => (i / (values.length - 1)) * (width - 4) + 2;
  const y = (v: number) => height - 2 - ((v - lo) / span) * (height - 4);
  // Step shape, matching how list prices move.
  let d = `M${x(0)},${y(values[0])}`;
  for (let i = 1; i < values.length; i++) d += ` H${x(i)} V${y(values[i])}`;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="spark">
      <path d={d} fill="none" stroke="#3b8bff" strokeWidth="1.5" />
      <circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r="2" fill="#3b8bff" />
    </svg>
  );
}

/** A filled trend line across the foot of a metric card. Decorative: the card states the value and the change in words. */
export function SparkArea({ values, tone = "flat" }: { values: number[]; tone?: "good" | "bad" | "flat" }) {
  const id = useId().replace(/:/g, "");
  if (values.length < 2) return null;
  const W = 200, H = 40, lo = Math.min(...values), hi = Math.max(...values), span = hi - lo || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, H - 4 - ((v - lo) / span) * (H - 10)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const color = tone === "bad" ? "#f87171" : tone === "good" ? "#34d399" : "#3b8bff";
  return (
    <svg className="spark-area" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity="0.35" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      <path d={`${line} L${W},${H} L0,${H} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
