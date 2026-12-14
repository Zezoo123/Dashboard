"use client";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Line, LineChart, ReferenceArea, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AMBER, BLUE, GREY } from "@/lib/colors";

const axis = { fontSize: 12, fill: "#9aa8c7" };
const tooltipStyle = { borderRadius: 8, border: "1px solid #2a3a63", background: "#0b1430", color: "#eef2fb", fontSize: 12 };
const mark = (text: string, dy = 0) => ({ value: text, position: "top" as const, fill: "#eef2fb", fontSize: 11, dy });
export type Marker = { x: number; label: string };

/** How often each total came up. Bars left of `threshold` are grey: outcomes below the comparison figure. */
export function OutcomeHistogram({ bins, markers, threshold, unit, decimals, summary, height = 280 }: { bins: { x: number; from: number; to: number; share: number }[]; markers: Marker[]; threshold: number; unit: string; decimals: number; summary: string; height?: number }) {
  const show = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: decimals, minimumFractionDigits: decimals });
  return (
    <figure className="chart" role="img" aria-label={summary}>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={bins} margin={{ top: 26, right: 16, bottom: 0, left: 0 }} barCategoryGap={2}>
          <CartesianGrid stroke="#1c2a4d" vertical={false} />
          <XAxis dataKey="x" type="number" domain={[bins[0].from, bins[bins.length - 1].to]} tick={axis} tickLine={false} axisLine={{ stroke: "#2a3a63" }} tickFormatter={show} tickCount={7} />
          <YAxis tick={axis} tickLine={false} axisLine={false} width={44} tickFormatter={(v: number) => `${(v * 100).toFixed(0)}%`} />
          <Tooltip cursor={{ fill: "rgba(255,255,255,0.05)" }} contentStyle={tooltipStyle} labelFormatter={(_, p) => (p?.[0] ? `${show(p[0].payload.from)} to ${show(p[0].payload.to)} ${unit}` : "")} formatter={(v: number) => [`${(v * 100).toFixed(1)}% of runs`, "Share"]} />
          <Bar dataKey="share" isAnimationActive={false} radius={[3, 3, 0, 0]}>{bins.map((b) => <Cell key={b.x} fill={b.x < threshold ? GREY : BLUE} />)}</Bar>
          {markers.map((m) => <ReferenceLine key={m.label} x={m.x} stroke={AMBER} strokeDasharray="4 3" label={mark(m.label)} />)}
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}

/** The chance of ending at or below each total. Read across from a chance to a total, or up from a total to a chance. */
export function CumulativeCurve({ points, markers, threshold, thresholdLabel, unit, decimals, summary, height = 280 }: { points: { x: number; p: number }[]; markers: (Marker & { p: number })[]; threshold: number; thresholdLabel: string; unit: string; decimals: number; summary: string; height?: number }) {
  const show = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: decimals, minimumFractionDigits: decimals });
  return (
    <figure className="chart" role="img" aria-label={summary}>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={points} margin={{ top: 22, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#1c2a4d" vertical={false} />
          <XAxis dataKey="x" type="number" domain={[points[0].x, points[points.length - 1].x]} tick={axis} tickLine={false} axisLine={{ stroke: "#2a3a63" }} tickFormatter={show} tickCount={7} />
          <YAxis tick={axis} tickLine={false} axisLine={false} width={44} domain={[0, 1]} ticks={[0, 0.25, 0.5, 0.75, 1]} tickFormatter={(v: number) => `${(v * 100).toFixed(0)}%`} />
          <Tooltip contentStyle={tooltipStyle} labelFormatter={(v: number) => `${show(v)} ${unit} or less`} formatter={(v: number) => [`${(v * 100).toFixed(0)}% chance`, "Chance"]} />
          {threshold > points[0].x && threshold < points[points.length - 1].x ? <ReferenceLine x={threshold} stroke={GREY} strokeDasharray="4 3" label={{ value: thresholdLabel, position: "insideTopRight", fill: "#c3cde3", fontSize: 11 }} /> : null}
          <Line dataKey="p" stroke={BLUE} strokeWidth={2} dot={false} isAnimationActive={false} />
          {markers.map((m) => <ReferenceDot key={m.label} x={m.x} y={m.p} r={5} fill={AMBER} stroke="#0e1833" strokeWidth={2} label={{ value: m.label, position: "right", fill: "#eef2fb", fontSize: 11 }} />)}
        </LineChart>
      </ResponsiveContainer>
    </figure>
  );
}

/** One row per assumption: a bar to the left for its low end and to the right for its high end, widest first. Values in QAR million. */
export function Tornado({ data, summary }: { data: { label: string; low: number; high: number; lowText: string; highText: string }[]; summary: string }) {
  // Round ticks on a symmetric axis, with room past the longest bar for its value label.
  const biggest = Math.max(1, ...data.flatMap((d) => [Math.abs(d.low), Math.abs(d.high)])), pow = 10 ** Math.floor(Math.log10(biggest));
  const step = [0.5, 1, 2, 2.5, 5, 10].map((k) => k * pow).find((v) => v >= biggest / 2) ?? biggest, reach = biggest * 2.4;
  const end = (side: "low" | "high") => (props: { x?: number | string; y?: number | string; width?: number | string; height?: number | string; index?: number }) => {
    const d = data[props.index ?? -1]; if (!d) return null;
    const x = Number(props.x ?? 0), w = Number(props.width ?? 0), left = Math.min(x, x + w), right = Math.max(x, x + w);
    return <text x={side === "low" ? left - 6 : right + 6} y={Number(props.y ?? 0) + Number(props.height ?? 0) / 2} dy="0.35em" textAnchor={side === "low" ? "end" : "start"} fontSize={12} fill="#eef2fb">{side === "low" ? d.lowText : d.highText}</text>;
  };
  return (
    <figure className="chart" role="img" aria-label={summary}>
      <ResponsiveContainer width="100%" height={Math.max(160, data.length * 42 + 34)}>
        <BarChart data={data} layout="vertical" stackOffset="sign" margin={{ top: 8, right: 16, bottom: 0, left: 0 }} barCategoryGap="26%">
          <CartesianGrid stroke="#1c2a4d" horizontal={false} />
          <XAxis type="number" domain={[-reach, reach]} tick={axis} tickLine={false} axisLine={false} ticks={[-2 * step, -step, 0, step, 2 * step].filter((v) => Math.abs(v) <= reach)} tickFormatter={(v: number) => v.toLocaleString("en-US")} />
          <YAxis type="category" dataKey="label" width={150} tick={axis} tickLine={false} axisLine={false} interval={0} />
          <Tooltip cursor={{ fill: "rgba(255,255,255,0.05)" }} contentStyle={tooltipStyle} formatter={(_v: number, name: string, item: { payload?: { lowText?: string; highText?: string } }) => [name === "Low end" ? item.payload?.lowText : item.payload?.highText, name]} />
          <ReferenceLine x={0} stroke="#4a5b86" />
          <Bar dataKey="low" name="Low end" stackId="t" fill={GREY} radius={4} isAnimationActive={false}><LabelList content={end("low")} /></Bar>
          <Bar dataKey="high" name="High end" stackId="t" fill={BLUE} radius={4} isAnimationActive={false}><LabelList content={end("high")} /></Bar>
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}

/** Actual against the no-event estimate, month by month, with the months of the event shaded. */
export function ImpactChart({ data, from, to, percent, decimals = 0, unit, summary, height = 300 }: { data: { label: string; actual: number | null; expected: number | null }[]; from: string; to: string; percent?: boolean; decimals?: number; unit: string; summary: string; height?: number }) {
  const show = (v: number) => (percent ? `${(v * 100).toFixed(1)}%` : v.toLocaleString("en-US", { maximumFractionDigits: decimals, minimumFractionDigits: decimals }));
  return (
    <figure className="chart" role="img" aria-label={summary}>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} margin={{ top: 22, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#1c2a4d" vertical={false} />
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={{ stroke: "#2a3a63" }} minTickGap={24} />
          <YAxis tick={axis} tickLine={false} axisLine={false} width={52} domain={[0, "auto"]} tickFormatter={(v: number) => (percent ? `${(v * 100).toFixed(0)}%` : show(v))} />
          <Tooltip contentStyle={tooltipStyle} formatter={(v: number, name: string) => [`${show(v)}${percent ? "" : ` ${unit}`}`, name]} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <ReferenceArea x1={from} x2={to} fill="#9aa8c7" fillOpacity={0.14} stroke="#9aa8c7" strokeOpacity={0.35} strokeDasharray="3 3" label={{ value: "Event", position: "insideTop", fill: "#c3cde3", fontSize: 11 }} />
          <Line dataKey="expected" name="No-event estimate" stroke={GREY} strokeWidth={2} strokeDasharray="6 4" dot={false} isAnimationActive={false} connectNulls legendType="plainline" />
          <Line dataKey="actual" name="Actual" stroke={BLUE} strokeWidth={2} dot={{ r: 3, fill: BLUE, strokeWidth: 0 }} isAnimationActive={false} legendType="plainline" />
        </LineChart>
      </ResponsiveContainer>
    </figure>
  );
}
