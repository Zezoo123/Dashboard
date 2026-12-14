import { SparkArea } from "./Sparkline";

type Tone = "good" | "bad" | "flat";

const SR: Record<Tone, string> = { good: " (improvement)", bad: " (worsening)", flat: "" };

/** Arrow follows the direction of the change; colour and the hidden text say whether that is good or bad. */
function Arrow({ change }: { change: string }) {
  const dir = change.startsWith("Up") ? "up" : change.startsWith("Down") ? "down" : null;
  if (!dir) return null;
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <path d={dir === "up" ? "M5 1 L9 7 H1 Z" : "M5 9 L9 3 H1 Z"} fill="currentColor" />
    </svg>
  );
}

const P: [RegExp, string][] = [
  [/revenue|price|value|adr|revpar|spend|margin|cost|qar/i, "M12 3v18M16.5 7.5c-.8-1.4-2.4-2-4.5-2-2.5 0-4 1.2-4 3s1.500 2.700 4 3.200 4.500 1.300 4.500 3.300-1.800 3.200-4.500 3.200c-2.300 0-4-.800-4.800-2.300"],
  [/share|mix|%|rate|occupancy/i, "M12 3a9 9 0 1 0 9 9h-9z M14 3.300A9 9 0 0 1 20.700 10H14z"],
  [/forecast|next|trend|growth|error/i, "M3 17l6-6 4 4 8-8M15 7h6v6"],
  [/stock|supply|days|age|aged|warranty/i, "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z"],
  [/customer|guest|owner|visit/i, "M16 19v-1.500a3.500 3.500 0 0 0-3.500-3.500h-5A3.500 3.500 0 0 0 4 17.500V19M10 10.500a3.300 3.300 0 1 0 0-6.600 3.300 3.300 0 0 0 0 6.600zM20 19v-1.500a3.500 3.500 0 0 0-2.600-3.400M15.500 4.100a3.300 3.300 0 0 1 0 6.300"],
  [/room|hotel|night/i, "M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5M7 11.500a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3z"],
];
const CAR = "M5 16h14M6.500 16v2M17.500 16v2M4 16v-3.500l2-5h12l2 5V16M7 12.500h.010M17 12.500h.010M5.500 11h13";
const iconFor = (label: string) => (P.find(([re]) => re.test(label))?.[1] ?? CAR).replace(/(\d)00\b/g, "$1");

export default function Kpi({ label, value, change, tone, note, spark }: { label: string; value: string; change: string; tone: Tone; note?: string; spark?: number[] }) {
  return (
    <div className={spark ? "kpi has-spark" : "kpi"}>
      <div className="kpi-top">
        <span className={`kpi-ico ${tone === "flat" ? "" : tone}`} aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={iconFor(label)} /></svg></span>
        <div className="kpi-label">{label}</div>
      </div>
      <div className="kpi-value">{value}</div>
      <div className={`kpi-change ${tone}`}><Arrow change={change} />{change}<span className="sr-only">{SR[tone]}</span></div>
      {note ? <div className="kpi-note">{note}</div> : null}
      {spark ? <SparkArea values={spark} tone={tone} /> : null}
    </div>
  );
}
