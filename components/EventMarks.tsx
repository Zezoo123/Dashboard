"use client";
import { ReferenceArea, ReferenceLine } from "recharts";
import type { ChartEvent } from "@/lib/events";

const INK = "#eef2fb";
const tag = (n: number) => ({ value: String(n), position: "insideTop" as const, fill: INK, fontSize: 11, fontWeight: 700, dy: -16 });

/** Chart layers for real-world events: a numbered dashed line (or shaded span) for one-off events, a soft band for repeating ones. Call inside a Recharts chart. */
export function eventMarks(events: ChartEvent[] = []) {
  return events.flatMap((e) => {
    if (e.n === null) return e.months.map((m) => <ReferenceLine key={`band-${m}`} x={m} stroke={INK} strokeOpacity={0.10} strokeWidth={14} />);
    if (e.x2) return [
      <ReferenceArea key={`span-${e.n}`} x1={e.x} x2={e.x2} fill={INK} fillOpacity={0.08} stroke={INK} strokeOpacity={0.35} strokeDasharray="2 3" />,
      <ReferenceLine key={`tag-${e.n}`} x={e.x} stroke="none" label={tag(e.n)} />,
    ];
    return [<ReferenceLine key={`line-${e.n}`} x={e.x} stroke={INK} strokeOpacity={0.55} strokeDasharray="2 3" label={tag(e.n)} />];
  });
}

/** The key under the chart: what each number and band means. Plain text, so screen readers get it too. */
export function EventKey({ events = [] }: { events?: ChartEvent[] }) {
  if (!events.length) return null;
  const numbered = events.filter((e) => e.n !== null), bands = events.filter((e) => e.n === null);
  return (
    <figcaption className="event-key">
      <b>Real-world events</b>
      <ul>
        {numbered.map((e) => (
          <li key={e.n}><span className="event-n">{e.n}</span><span><b>{e.name}</b>, {e.when}. {e.detail}{e.source ? <> <a href={e.source} target="_blank" rel="noreferrer">Source</a></> : null}</span></li>
        ))}
        {bands.length ? <li><span className="event-band" aria-hidden="true" /><span><b>{bands[0].name}</b> (shaded): {bands.map((b) => b.when).join("; ")}. {bands[0].detail}</span></li> : null}
      </ul>
    </figcaption>
  );
}
