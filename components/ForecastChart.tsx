"use client";
import { Area, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AMBER, BLUE } from "@/lib/colors";
import type { ChartEvent } from "@/lib/events";
import { EventKey, eventMarks } from "./EventMarks";

export type ForecastDatum = { label: string; actual: number | null; forecast: number | null; range: [number, number] | null };
const axis = { fontSize: 12, fill: "#9aa8c7" };
const whole = (v: number) => Math.round(v).toLocaleString("en-US");

/** Actual sales as a solid line, the forecast dashed, and its range shaded. `todayLabel` marks where the forecast starts. */
export function ForecastChart({ data, todayLabel, unit, summary, height = 300, events }: { data: ForecastDatum[]; todayLabel: string; unit: string; summary: string; height?: number; events?: ChartEvent[] }) {
  return (
    <figure className="chart" role="img" aria-label={summary}>
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={data} margin={{ top: 22, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#1c2a4d" vertical={false} />
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={{ stroke: "#2a3a63" }} minTickGap={24} />
          <YAxis tick={axis} tickLine={false} axisLine={false} width={48} tickFormatter={whole} domain={[0, "auto"]} />
          <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #2a3a63", background: "#0b1430", color: "#eef2fb", fontSize: 12 }}
            formatter={(v: number | [number, number], name: string) => [Array.isArray(v) ? `${whole(v[0])} to ${whole(v[1])} ${unit}` : `${whole(v)} ${unit}`, name]} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {eventMarks(events)}
          <Area dataKey="range" name="Likely range" stroke="none" fill={AMBER} fillOpacity={0.18} isAnimationActive={false} legendType="rect" />
          <ReferenceLine x={todayLabel} stroke="#eef2fb" label={{ value: "Forecast starts", position: "insideTopLeft", fill: "#c3cde3", fontSize: 11, dx: 4, dy: 2 }} />
          <Line dataKey="actual" name="Actual" stroke={BLUE} strokeWidth={2} dot={false} isAnimationActive={false} legendType="plainline" />
          <Line dataKey="forecast" name="Forecast" stroke={AMBER} strokeWidth={2} strokeDasharray="6 4" dot={false} isAnimationActive={false} legendType="plainline" />
        </ComposedChart>
      </ResponsiveContainer>
      <EventKey events={events} />
    </figure>
  );
}
