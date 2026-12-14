"use client";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts";

import { AMBER, BLUE, GREY, RED } from "@/lib/colors";

type Series = { key: string; name: string; color: string; dashed?: boolean };
const asPct = (v: number) => `${(v * 100).toFixed(0)}%`;
const tip = (percent?: boolean) => (v: number) => (percent ? `${(v * 100).toFixed(1)}%` : Math.round(v).toLocaleString("en-US"));
const axis = { fontSize: 12, fill: "#9aa8c7" };
const tooltipStyle = { borderRadius: 8, border: "1px solid #2a3a63", background: "#0b1430", color: "#eef2fb", fontSize: 12 };

/** Charts are images to assistive tech; `summary` is the text alternative, so say the key finding in it. */
export function Trend({ data, series, percent, decimals, summary, height = 240 }: { data: Record<string, string | number>[]; series: Series[]; percent?: boolean; decimals?: number; summary: string; height?: number }) {
  const fixed = decimals === undefined ? undefined : (v: number) => v.toFixed(decimals);
  return (
    <figure className="chart" role="img" aria-label={summary}>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#1c2a4d" vertical={false} />
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={{ stroke: "#2a3a63" }} minTickGap={12} />
          <YAxis tick={axis} tickLine={false} axisLine={false} width={44} tickFormatter={percent ? asPct : fixed} domain={percent ? ["auto", "auto"] : [0, "auto"]} />
          <Tooltip formatter={fixed ?? tip(percent)} contentStyle={tooltipStyle} />
          {series.length > 1 ? <Legend iconType="plainline" wrapperStyle={{ fontSize: 12 }} /> : null}
          {series.map((s) => <Line key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} strokeDasharray={s.dashed ? "6 4" : undefined} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />)}
        </LineChart>
      </ResponsiveContainer>
    </figure>
  );
}

export function Bars({ data, valueKey, name, percent, horizontal, flagKey, flagColor = RED, threshold, summary, height = 240 }: { data: Record<string, string | number | boolean>[]; valueKey: string; name: string; percent?: boolean; horizontal?: boolean; flagKey?: string; flagColor?: string; threshold?: { value: number; label: string }; summary: string; height?: number }) {
  const value = { tick: axis, tickLine: false, axisLine: false, tickFormatter: percent ? asPct : undefined } as const;
  const category = { dataKey: "label", tick: axis, tickLine: false, axisLine: { stroke: "#2a3a63" } } as const;
  const ref = threshold ? { stroke: RED, strokeDasharray: "4 3", label: { value: threshold.label, position: horizontal ? "top" : "right", fill: RED, fontSize: 11 } } as const : null;
  return (
    <figure className="chart" role="img" aria-label={summary}>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} layout={horizontal ? "vertical" : "horizontal"} margin={{ top: threshold ? 20 : 8, right: 16, bottom: 0, left: 0 }} barCategoryGap="28%">
          <CartesianGrid stroke="#1c2a4d" vertical={!!horizontal} horizontal={!horizontal} />
          {horizontal ? <XAxis type="number" {...value} /> : <XAxis type="category" {...category} minTickGap={8} />}
          {horizontal ? <YAxis type="category" width={150} {...category} interval={0} /> : <YAxis type="number" width={44} {...value} />}
          <Tooltip formatter={tip(percent)} cursor={{ fill: "rgba(255,255,255,0.05)" }} contentStyle={tooltipStyle} />
          {ref && threshold ? (horizontal ? <ReferenceLine x={threshold.value} {...ref} /> : <ReferenceLine y={threshold.value} {...ref} />) : null}
          <Bar dataKey={valueKey} name={name} radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} isAnimationActive={false}>
            {data.map((d, i) => <Cell key={i} fill={flagKey ? (d[flagKey] ? flagColor : GREY) : BLUE} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}

/** Two series stacked in each bar, e.g. cars leaving warranty split into seen recently and not. */
export function StackedBars({ data, series, summary, height = 240 }: { data: Record<string, string | number>[]; series: Series[]; summary: string; height?: number }) {
  return (
    <figure className="chart" role="img" aria-label={summary}>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }} barCategoryGap="28%">
          <CartesianGrid stroke="#1c2a4d" vertical={false} />
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={{ stroke: "#2a3a63" }} minTickGap={8} />
          <YAxis tick={axis} tickLine={false} axisLine={false} width={44} allowDecimals={false} />
          <Tooltip formatter={tip()} cursor={{ fill: "rgba(255,255,255,0.05)" }} contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: 12 }} iconType="square" />
          {series.map((s, i) => <Bar key={s.key} dataKey={s.key} name={s.name} stackId="a" fill={s.color} radius={i === series.length - 1 ? [4, 4, 0, 0] : 0} isAnimationActive={false} />)}
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}

const INK = "#eef2fb";

/** Change from a baseline, one bar per item: blue to the right for a gain, red to the left for a loss, each labelled with its value. */
export function DivergingBars({ data, name, format, summary }: { data: { label: string; value: number; text: string }[]; name: string; format: "millions" | "whole"; summary: string }) {
  const fmt = (v: number) => (format === "millions" ? `${(v / 1e6).toFixed(0)}m` : Math.round(v).toLocaleString("en-US"));
  // Symmetric axis with round ticks. Each value sits across the zero line from its bar, so a long bar never pushes it off the chart.
  const biggest = Math.max(1, ...data.map((d) => Math.abs(d.value))), pow = 10 ** Math.floor(Math.log10(biggest / 2));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((v) => v * 2 >= biggest) ?? biggest, reach = step * 2.2;
  const label = (props: { x?: number | string; y?: number | string; width?: number | string; height?: number | string; index?: number }) => {
    const d = data[props.index ?? -1]; if (!d) return null;
    const x = Number(props.x ?? 0), w = Number(props.width ?? 0), left = Math.min(x, x + w), right = Math.max(x, x + w);
    return <text x={d.value < 0 ? right + 6 : left - 6} y={Number(props.y ?? 0) + Number(props.height ?? 0) / 2} dy="0.35em" textAnchor={d.value < 0 ? "start" : "end"} fontSize={12} fill={INK}>{d.text}</text>;
  };
  return (
    <figure className="chart" role="img" aria-label={summary}>
      <ResponsiveContainer width="100%" height={Math.max(160, data.length * 38 + 30)}>
        <BarChart data={data} layout="vertical" margin={{ top: 8, right: 16, bottom: 0, left: 0 }} barCategoryGap="28%">
          <CartesianGrid stroke="#1c2a4d" horizontal={false} />
          <XAxis type="number" domain={[-reach, reach]} ticks={[-2 * step, -step, 0, step, 2 * step]} tick={axis} tickLine={false} axisLine={false} tickFormatter={fmt} />
          <YAxis type="category" dataKey="label" width={110} tick={axis} tickLine={false} axisLine={false} interval={0} />
          <Tooltip formatter={(_v: number, _n: string, item: { payload?: { text?: string } }) => item.payload?.text ?? ""} cursor={{ fill: "rgba(255,255,255,0.05)" }} contentStyle={tooltipStyle} />
          <ReferenceLine x={0} stroke="#4a5b86" />
          <Bar dataKey="value" name={name} radius={4} isAnimationActive={false}>
            {data.map((d, i) => <Cell key={i} fill={d.value < 0 ? RED : BLUE} />)}
            <LabelList dataKey="text" content={label} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}

export type Bubble = { label: string; x: number; y: number; size: number; flag: boolean; detail: string };

/** Two measures per item plus a size. Flagged items are red and named on the chart; the rest are named on hover. */
export function Bubbles({ data, xName, yName, xLine, summary, height = 320 }: { data: Bubble[]; xName: string; yName: string; xLine?: { value: number; label: string }; summary: string; height?: number }) {
  const label = (props: { x?: number | string; y?: number | string; width?: number | string; index?: number }) => {
    const d = data[props.index ?? -1];
    if (!d || !d.flag) return null;
    return <text x={Number(props.x ?? 0) + Number(props.width ?? 0) / 2} y={Number(props.y ?? 0) - 6} textAnchor="middle" fontSize={11} fill={INK}>{d.label}</text>;
  };
  return (
    <figure className="chart" role="img" aria-label={summary}>
      <ResponsiveContainer width="100%" height={height}>
        <ScatterChart margin={{ top: 20, right: 24, bottom: 22, left: 0 }}>
          <CartesianGrid stroke="#1c2a4d" />
          <XAxis type="number" dataKey="x" name={xName} tick={axis} tickLine={false} axisLine={{ stroke: "#2a3a63" }} domain={[0, "auto"]} label={{ value: xName, position: "insideBottom", offset: -12, fontSize: 12, fill: "#9aa8c7" }} />
          <YAxis type="number" dataKey="y" name={yName} tick={axis} tickLine={false} axisLine={false} width={44} tickFormatter={asPct} domain={[0, "auto"]} />
          <ZAxis type="number" dataKey="size" range={[80, 900]} />
          {xLine ? <ReferenceLine x={xLine.value} stroke={RED} strokeDasharray="4 3" label={{ value: xLine.label, position: "top", fill: RED, fontSize: 11 }} /> : null}
          <Tooltip cursor={{ strokeDasharray: "3 3" }} content={({ active, payload }) => {
            const d = active && payload && payload[0] ? (payload[0].payload as Bubble) : null;
            return d ? <div style={{ ...tooltipStyle, background: "#0b1430", padding: "8px 10px" }}><b>{d.label}</b><br />{d.detail}</div> : null;
          }} />
          <Scatter data={data} isAnimationActive={false}>
            {data.map((d, i) => <Cell key={i} fill={d.flag ? RED : BLUE} fillOpacity={0.55} stroke="#0e1833" strokeWidth={2} />)}
            <LabelList dataKey="label" content={label} />
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
    </figure>
  );
}

/** Each bar is 100% of one item, split into ordered parts, so mixes can be compared whatever the item's size. */
export function MixBars({ data, series, summary }: { data: Record<string, string | number>[]; series: Series[]; summary: string }) {
  const share = (v: number, _n: string, item: { payload?: Record<string, string | number> }) => {
    const total = series.reduce((t, s) => t + Number(item.payload?.[s.key] ?? 0), 0);
    return `${Math.round(v).toLocaleString("en-US")} (${total ? ((v / total) * 100).toFixed(0) : 0}%)`;
  };
  return (
    <figure className="chart" role="img" aria-label={summary}>
      <ResponsiveContainer width="100%" height={Math.max(180, data.length * 36 + 50)}>
        <BarChart data={data} layout="vertical" stackOffset="expand" margin={{ top: 8, right: 16, bottom: 0, left: 0 }} barCategoryGap="24%">
          <XAxis type="number" tick={axis} tickLine={false} axisLine={false} tickFormatter={asPct} ticks={[0, 0.25, 0.5, 0.75, 1]} />
          <YAxis type="category" dataKey="label" width={110} tick={axis} tickLine={false} axisLine={false} interval={0} />
          <Tooltip formatter={share} cursor={{ fill: "rgba(255,255,255,0.05)" }} contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: 12 }} iconType="square" />
          {series.map((s) => <Bar key={s.key} dataKey={s.key} name={s.name} stackId="a" fill={s.color} stroke="#0e1833" strokeWidth={2} isAnimationActive={false} />)}
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}
