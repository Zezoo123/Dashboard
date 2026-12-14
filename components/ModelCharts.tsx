"use client";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AMBER, BLUE, GREY } from "@/lib/colors";

const axis = { fontSize: 12, fill: "#9aa8c7" };
const tooltipStyle = { borderRadius: 8, border: "1px solid #2a3a63", background: "#0b1430", color: "#eef2fb", fontSize: 12 };
const short = (v: number) => (Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(0)}m` : Math.round(v).toLocaleString("en-US"));
const full = (v: number) => (Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1)}m` : Math.round(v).toLocaleString("en-US"));

/** Each model's own forecast as a thin grey line, the median that is used in amber, and "same month last year" dotted for reference. */
export function MemberLines({ data, members, summary, height = 260 }: { data: Record<string, string | number | null>[]; members: { key: string; name: string }[]; summary: string; height?: number }) {
  return (
    <figure className="chart" role="img" aria-label={summary}>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#1c2a4d" vertical={false} />
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={{ stroke: "#2a3a63" }} />
          <YAxis tick={axis} tickLine={false} axisLine={false} width={52} tickFormatter={short} domain={["auto", "auto"]} />
          <Tooltip formatter={(v: number) => full(v)} contentStyle={tooltipStyle} itemSorter={(i) => -(i.value as number)} />
          <Legend iconType="plainline" wrapperStyle={{ fontSize: 12 }} payload={[{ value: "Forecast used (middle of the six)", type: "plainline", color: AMBER, id: "median", payload: { strokeDasharray: "" } }, { value: "Each of the six models", type: "plainline", color: GREY, id: "members", payload: { strokeDasharray: "" } }, { value: "Same month last year", type: "plainline", color: BLUE, id: "lastYear", payload: { strokeDasharray: "2 4" } }]} />
          {members.map((m) => <Line key={m.key} type="monotone" dataKey={m.key} name={m.name} stroke={GREY} strokeWidth={1.25} strokeOpacity={0.8} dot={false} activeDot={{ r: 3 }} isAnimationActive={false} />)}
          <Line type="monotone" dataKey="lastYear" name="Same month last year" stroke={BLUE} strokeWidth={2} strokeDasharray="2 4" dot={false} isAnimationActive={false} />
          <Line type="monotone" dataKey="median" name="Forecast used" stroke={AMBER} strokeWidth={3} dot={{ r: 3, fill: AMBER }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </figure>
  );
}
