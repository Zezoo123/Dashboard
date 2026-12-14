"use client";
import { CartesianGrid, Legend, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AMBER, BLUE } from "@/lib/colors";

export type PriceDatum = { ym: number; label: string; list: number | null; achieved: number | null; discount: number | null; units: number };
type Marker = { ym: number; text: string };
type Shade = { from: number; to: number }; // months as year * 12 + monthIndex, inclusive

const axis = { fontSize: 12, fill: "#9aa8c7" };
const tooltipStyle = { borderRadius: 8, border: "1px solid #2a3a63", background: "#0b1430", color: "#eef2fb", fontSize: 12 };
const thousands = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(2)}m` : `${Math.round(v / 1000)}k`);
const qar = (v: number) => `QAR ${Math.round(v).toLocaleString("en-US")}`;
const shadeFill = "#1c2a4d";

/** Round axis bounds and evenly spaced ticks on 1, 2 or 5 times a power of ten. */
function niceTicks(lo: number, hi: number, count = 4) {
  const raw = (hi - lo) / count || Math.abs(hi) || 1;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const start = Math.floor(lo / step) * step, stop = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= stop + step / 2; v += step) ticks.push(+v.toFixed(6));
  return ticks;
}

/** Numeric month axis: ticks on each January, bands span whole months centred on their points. */
const januaries = (data: PriceDatum[]) => data.filter((d) => d.ym % 12 === 0).map((d) => d.ym);
const timeAxis = (data: PriceDatum[]) => ({
  dataKey: "ym", type: "number" as const, domain: [data[0].ym - 0.5, data[data.length - 1].ym + 0.5], ticks: januaries(data),
  tick: axis, tickLine: false, axisLine: { stroke: "#2a3a63" }, tickFormatter: (ym: number) => String(Math.floor(ym / 12)), allowDataOverflow: true,
});
const labelOf = (data: PriceDatum[]) => (ym: number) => data.find((d) => d.ym === ym)?.label ?? "";

/** Text above a price-change line. Recharts passes `viewBox` with the line's position. */
function MarkerLabel({ viewBox, text, anchor, lift }: { viewBox?: { x: number; y: number }; text: string; anchor: "start" | "middle" | "end"; lift: number }) {
  if (!viewBox) return null;
  return <text x={viewBox.x + (anchor === "end" ? -4 : anchor === "start" ? 4 : 0)} y={viewBox.y - 8 - lift} textAnchor={anchor} fill="#c3cde3" fontSize={11}>{text}</text>;
}

/** List price as a step line, the average price paid as a line, price changes and Ramadan marked. */
export function PriceTrend({ data, markers, shades, summary, height = 300 }: { data: PriceDatum[]; markers: Marker[]; shades: Shade[]; summary: string; height?: number }) {
  const values = data.flatMap((d) => [d.list, d.achieved]).filter((v): v is number => v !== null);
  const yTicks = niceTicks(Math.min(...values), Math.max(...values));
  return (
    <figure className="chart" role="img" aria-label={summary}>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} margin={{ top: 26, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#1c2a4d" vertical={false} />
          {shades.map((s, i) => <ReferenceArea key={`shade-${s.from}`} x1={s.from - 0.5} x2={s.to + 0.5} fill={shadeFill} fillOpacity={1} />)}
          <XAxis {...timeAxis(data)} />
          <YAxis tick={axis} tickLine={false} axisLine={false} width={52} tickFormatter={thousands} ticks={yTicks} domain={[yTicks[0], yTicks[yTicks.length - 1]]} />
          {markers.map((m, i) => {
            // Labels near either edge grow inwards so they are not clipped.
            const at = (m.ym - data[0].ym) / Math.max(1, data[data.length - 1].ym - data[0].ym);
            const anchor = at > 0.75 ? "end" : at < 0.15 ? "start" : "middle";
            return (
              <ReferenceLine key={`marker-${m.ym}-${i}`} x={m.ym} stroke="#6b7ba3" strokeDasharray="3 3"
                label={<MarkerLabel text={m.text} anchor={anchor} lift={(i % 2) * 13} />} />
            );
          })}
          <Tooltip contentStyle={tooltipStyle} labelFormatter={labelOf(data)} formatter={(v: number, name: string) => [qar(v), name]} />
          <Legend wrapperStyle={{ fontSize: 12 }} iconType="plainline" />
          <Line type="stepAfter" dataKey="list" name="List price" stroke={BLUE} strokeWidth={2.5} dot={false} connectNulls={false} isAnimationActive={false} />
          <Line type="linear" dataKey="achieved" name="Average price paid" stroke={AMBER} strokeWidth={1.5} strokeDasharray="5 3" dot={{ r: 1.5 }} activeDot={{ r: 4 }} connectNulls isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </figure>
  );
}

/** Discount off list each month, with Ramadan shaded. */
export function DiscountTrend({ data, shades, summary, height = 220 }: { data: PriceDatum[]; shades: Shade[]; summary: string; height?: number }) {
  const ds = data.map((d) => d.discount ?? 0);
  const yTicks = niceTicks(Math.min(0, ...ds), Math.max(0.01, ...ds)); // Ferrari can sell slightly above list
  return (
    <figure className="chart" role="img" aria-label={summary}>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#1c2a4d" vertical={false} />
          {shades.map((s, i) => <ReferenceArea key={`shade-${s.from}`} x1={s.from - 0.5} x2={s.to + 0.5} fill={shadeFill} fillOpacity={1} />)}
          <XAxis {...timeAxis(data)} />
          <YAxis tick={axis} tickLine={false} axisLine={false} width={44} tickFormatter={(v: number) => `${+(v * 100).toFixed(1)}%`} ticks={yTicks} domain={[yTicks[0], yTicks[yTicks.length - 1]]} />
          <Tooltip contentStyle={tooltipStyle} labelFormatter={labelOf(data)} formatter={(v: number) => [`${(v * 100).toFixed(1)}% ${v < 0 ? "above" : "below"} list`, "Discount"]} />
          <Line type="linear" dataKey="discount" name="Discount" stroke={AMBER} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </figure>
  );
}
