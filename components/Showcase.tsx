"use client";
import type { ChartEvent } from "@/lib/events";
import { EventKey, eventMarks } from "./EventMarks";
import { useState } from "react";
// The showpiece charts: richer forms for the screens people open first.
import { Area, CartesianGrid, Cell, ComposedChart, Legend, Line, Pie, PieChart, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ReferenceLine, ResponsiveContainer, Sankey, Tooltip, Treemap, XAxis, YAxis } from "recharts";
import { BLUE, GREY, PURPLE } from "@/lib/colors";

const INK = "#eef2fb", INK2 = "#9aa8c7";
const axis = { fontSize: 12, fill: INK2 };
const tooltipStyle = { borderRadius: 8, border: "1px solid #2a3a63", background: "#0b1430", color: "#eef2fb", fontSize: 12, boxShadow: "0 8px 28px rgba(0,0,0,0.5)" };
const m = (v: number) => `${(v / 1e6).toFixed(0)}m`;
const m1 = (v: number) => `QAR ${(v / 1e6).toFixed(1)}m`;
const whole = (v: number) => Math.round(v).toLocaleString("en-US");

export type RevenuePoint = { label: string; actual: number | null; forecast: number | null; range: [number, number] | null };

/** Revenue as a filled area that fades to the baseline, with the forecast dashed and its range shaded. */
export function RevenueArea({ data, todayLabel, summary, height = 300, events }: { data: RevenuePoint[]; todayLabel: string; summary: string; height?: number; events?: ChartEvent[] }) {
  return (
    <figure className="chart" role="img" aria-label={summary}>
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={data} margin={{ top: 22, right: 16, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="rev-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={BLUE} stopOpacity={0.35} /><stop offset="100%" stopColor={BLUE} stopOpacity={0.02} /></linearGradient>
            <linearGradient id="rev-range" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor={PURPLE} stopOpacity={0.08} /><stop offset="100%" stopColor={PURPLE} stopOpacity={0.28} /></linearGradient>
          </defs>
          <CartesianGrid stroke="#1c2a4d" vertical={false} />
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={{ stroke: "#2a3a63" }} minTickGap={28} />
          <YAxis tick={axis} tickLine={false} axisLine={false} width={48} tickFormatter={m} domain={[0, "auto"]} />
          <Tooltip contentStyle={tooltipStyle} formatter={(v: number | [number, number], name: string) => [Array.isArray(v) ? `${m1(v[0])} to ${m1(v[1])}` : m1(v), name]} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {eventMarks(events)}
          <Area dataKey="range" name="Likely range" stroke="none" fill="url(#rev-range)" legendType="rect" animationDuration={900} />
          <ReferenceLine x={todayLabel} stroke="#4a5b86" strokeDasharray="3 3" label={{ value: "Forecast", position: "insideTopLeft", fill: INK2, fontSize: 11, dx: 4, dy: -18 }} />
          <Area type="monotone" dataKey="actual" name="Actual" stroke={BLUE} strokeWidth={2.5} fill="url(#rev-fill)" dot={false} activeDot={{ r: 5, stroke: "#0e1833", strokeWidth: 2 }} legendType="plainline" animationDuration={900} />
          <Line type="monotone" dataKey="forecast" name="Forecast" stroke={PURPLE} strokeWidth={2.5} strokeDasharray="6 4" dot={false} activeDot={{ r: 5, stroke: "#0e1833", strokeWidth: 2 }} legendType="plainline" animationDuration={900} />
        </ComposedChart>
      </ResponsiveContainer>
      <EventKey events={events} />
    </figure>
  );
}

export type Slice = { name: string; value: number; color: string };

/** Parts of a whole as a ring, with the total in the middle and every share written beside it. */
export function Donut({ data, centreLabel, centreValue, summary }: { data: Slice[]; centreLabel: string; centreValue: string; summary: string }) {
  const total = data.reduce((t, d) => t + d.value, 0) || 1;
  const [hover, setHover] = useState<number | null>(null);
  const on = hover === null ? null : data[hover];
  const share = (d: Slice) => `${((d.value / total) * 100).toFixed(0)}%`;
  return (
    <figure className="chart donut" role="img" aria-label={summary}>
      <div className="donut-ring">
        <ResponsiveContainer width="100%" height={200}>
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={64} outerRadius={92} paddingAngle={2} cornerRadius={5} startAngle={90} endAngle={-270} stroke="none" animationDuration={900} onMouseEnter={(_: unknown, i: number) => setHover(i)} onMouseLeave={() => setHover(null)}>
              {data.map((d, i) => <Cell key={d.name} fill={d.color} opacity={hover === null || hover === i ? 1 : 0.35} />)}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="donut-centre" aria-live="polite">
          <span>{on ? on.name : centreLabel}</span><b>{on ? m1(on.value) : centreValue}</b>{on && <em>{share(on)} of the total</em>}
        </div>
      </div>
      <ul className="donut-legend">
        {data.map((d, i) => <li key={d.name} className={hover === i ? "on" : undefined} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}><i style={{ background: d.color }} /><span>{d.name}</span><b>{share(d)}</b></li>)}
      </ul>
    </figure>
  );
}

/** Several rates on one web, the selection filled and a comparison dashed. Every spoke runs 0 to 100%. */
export function RadarCompare({ data, aName, bName, summary }: { data: { metric: string; a: number; b: number }[]; aName: string; bName: string; summary: string }) {
  return (
    <figure className="chart" role="img" aria-label={summary}>
      <ResponsiveContainer width="100%" height={330}>
        <RadarChart data={data} outerRadius="76%">
          <PolarGrid stroke="#2a3a63" />
          <PolarAngleAxis dataKey="metric" tick={{ fontSize: 12, fill: INK }} />
          <PolarRadiusAxis domain={[0, 100]} tickCount={3} tick={{ fontSize: 10, fill: INK2 }} tickFormatter={(v: number) => `${v}%`} axisLine={false} angle={90} />
          <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => `${v.toFixed(1)}%`} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Radar dataKey="b" name={bName} stroke={GREY} strokeWidth={2} strokeDasharray="5 4" fill="none" dot={false} animationDuration={900} />
          <Radar dataKey="a" name={aName} stroke={BLUE} strokeWidth={2.5} fill={BLUE} fillOpacity={0.22} dot={{ r: 3, fill: BLUE }} animationDuration={900} />
        </RadarChart>
      </ResponsiveContainer>
    </figure>
  );
}

export type FlowNode = { name: string; color: string; column: number };
type NodeProps = { x: number; y: number; width: number; height: number; index: number; payload: { name: string; value: number } };
type LinkProps = { sourceX: number; targetX: number; sourceY: number; targetY: number; sourceControlX: number; targetControlX: number; linkWidth: number; payload: { target: { name: string } } };

/** A flow diagram: the width of every band is a number of customers, followed left to right. */
export function Flow({ nodes, links, lastColumn, summary, height = 380 }: { nodes: FlowNode[]; links: { source: number; target: number; value: number }[]; lastColumn: number; summary: string; height?: number }) {
  const colorOf = new Map(nodes.map((n) => [n.name, n.color]));
  // On a narrow chart the counts are left to the tooltip so the names have room.
  const [wide, setWide] = useState(true);
  const node = ({ x, y, width, height: h, index, payload }: NodeProps) => {
    const n = nodes[index], right = n.column === lastColumn, middle = n.column > 0 && !right;
    // Middle columns are labelled above the bar, so their text never runs into the labels of the last column.
    const at = middle ? { x: x + width / 2, y: y - 7, textAnchor: "middle" as const } : { x: right ? x - 8 : x + width + 8, y: y + h / 2, dy: "0.35em", textAnchor: right ? "end" as const : "start" as const };
    return (
      <g>
        <rect x={x} y={y} width={width} height={Math.max(2, h)} rx={3} fill={n.color} />
        {middle || h >= 9 ? <text {...at} fontSize={12} fill={INK} stroke="#0e1833" strokeWidth={3} paintOrder="stroke" strokeLinejoin="round">{payload.name}{wide ? <tspan fill={INK2}> {whole(payload.value)}</tspan> : null}</text> : null}
      </g>
    );
  };
  const link = ({ sourceX, targetX, sourceY, targetY, sourceControlX, targetControlX, linkWidth, payload }: LinkProps) => (
    <path className="flow-link" d={`M${sourceX},${sourceY} C${sourceControlX},${sourceY} ${targetControlX},${targetY} ${targetX},${targetY}`} fill="none" stroke={colorOf.get(payload.target.name) ?? GREY} strokeWidth={Math.max(1, linkWidth)} />
  );
  return (
    <figure className="chart" role="img" aria-label={summary}>
      <ResponsiveContainer width="100%" height={height} onResize={(w) => setWide(w >= 520)}>
        <Sankey data={{ nodes, links }} nodePadding={22} nodeWidth={12} linkCurvature={0.5} iterations={64} margin={{ top: 24, right: 8, bottom: 8, left: 8 }} node={node} link={link}>
          <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => `${whole(v)} customers`} />
        </Sankey>
      </ResponsiveContainer>
    </figure>
  );
}

export type Tile = { name: string; size: number; share: number; detail: string };
/** One red, dim to bright: the brighter the tile, the larger the share behind it. */
const shade = (share: number, top: number) => { const t = Math.max(0, Math.min(1, share / top)); const mix = (a: number, b: number) => Math.round(a + (b - a) * t); return { fill: `rgb(${mix(64, 235)}, ${mix(34, 84)}, ${mix(52, 76)})`, dark: true }; };

function TileCell(p: { data: Tile[]; top: number; x?: number; y?: number; width?: number; height?: number; index?: number; name?: string; depth?: number }) {
  const d = p.data[p.index ?? -1], x = p.x ?? 0, y = p.y ?? 0, w = p.width ?? 0, h = p.height ?? 0, name = p.name ?? "";
  if (p.depth !== 1 || !d) return <g />;
  const s = shade(d.share, p.top), room = w > 84 && h > 40;
  return (
    <g>
      <rect x={x + 1} y={y + 1} width={Math.max(0, w - 2)} height={Math.max(0, h - 2)} rx={6} fill={s.fill} />
      {room ? <text x={x + 10} y={y + 20} fontSize={12} fontWeight={600} fill="#ffffff">{name.length * 6.6 > w - 16 ? `${name.slice(0, Math.max(3, Math.floor((w - 24) / 6.6)))}…` : name}</text> : null}
      {room ? <text x={x + 10} y={y + 36} fontSize={11} fill="#ffffff">{m1(d.size)} · {(d.share * 100).toFixed(0)}% aged</text> : null}
    </g>
  );
}

/** Area is money: each tile is a model sized by stock value and shaded by how much of it is aged. */
export function StockTreemap({ data, top = 0.5, summary, height = 320 }: { data: Tile[]; top?: number; summary: string; height?: number }) {
  return (
    <figure className="chart" role="img" aria-label={summary}>
      <ResponsiveContainer width="100%" height={height}>
        <Treemap data={data} dataKey="size" nameKey="name" aspectRatio={16 / 9} content={<TileCell data={data} top={top} />} animationDuration={700}>
          <Tooltip content={({ active, payload }) => {
            const d = active && payload && payload[0] ? (payload[0].payload as Tile) : null;
            return d ? <div style={{ ...tooltipStyle, background: "#0b1430", padding: "8px 10px" }}><b>{d.name}</b><br />{d.detail}</div> : null;
          }} />
        </Treemap>
      </ResponsiveContainer>
      <p className="heat-legend" aria-hidden="true"><span>Little aged</span>{[0, 0.25, 0.5, 0.75, 1].map((t) => <i key={t} style={{ background: shade(t * top, top).fill }} />)}<span>{(top * 100).toFixed(0)}% aged or more</span></p>
    </figure>
  );
}

/** One measure over time as a filled area that fades to the baseline. `unit` is written before each value. */
export function AreaTrend({ data, name, unit = "", color = BLUE, summary, height = 300, events }: { data: { label: string; value: number }[]; name: string; unit?: string; color?: string; summary: string; height?: number; events?: ChartEvent[] }) {
  const id = `area-${name.replace(/\W/g, "")}`, fmt = (v: number) => `${unit}${whole(v)}`;
  return (
    <figure className="chart" role="img" aria-label={summary}>
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={data} margin={{ top: 22, right: 16, bottom: 0, left: 0 }}>
          <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={0.35} /><stop offset="100%" stopColor={color} stopOpacity={0.02} /></linearGradient></defs>
          <CartesianGrid stroke="#1c2a4d" vertical={false} />
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={{ stroke: "#2a3a63" }} minTickGap={32} />
          <YAxis tick={axis} tickLine={false} axisLine={false} width={48} tickFormatter={whole} domain={[0, "auto"]} />
          <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [fmt(v), name]} />
          {eventMarks(events)}
          <Area type="monotone" dataKey="value" name={name} stroke={color} strokeWidth={2.5} fill={`url(#${id})`} dot={false} activeDot={{ r: 5, stroke: "#0e1833", strokeWidth: 2 }} animationDuration={900} />
        </ComposedChart>
      </ResponsiveContainer>
      <EventKey events={events} />
    </figure>
  );
}
