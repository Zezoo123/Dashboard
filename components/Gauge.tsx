import { useId } from "react";

const R = 62, LEN = Math.PI * R;
/** A half-ring that fills to `value` (0 to 1). The optional target is a tick on the ring and a line of text, never colour alone. */
export default function Gauge({ label, value, target, note }: { label: string; value: number; target?: number; note?: string }) {
  const id = useId().replace(/:/g, ""), v = Math.max(0, Math.min(1, value)), below = target !== undefined && value < target;
  const tick = target === undefined ? null : { x: 80 - Math.cos(Math.PI * target) * R, y: 78 - Math.sin(Math.PI * target) * R, dx: -Math.cos(Math.PI * target), dy: -Math.sin(Math.PI * target) };
  return (
    <div className="gauge">
      <svg viewBox="0 0 160 92" role="img" aria-label={`${label}: ${(value * 100).toFixed(1)}%${target === undefined ? "" : `, ${below ? "below" : "at or above"} the ${(target * 100).toFixed(0)}% target`}`}>
        <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor={below ? "#f5c05a" : "#22c7a9"} /><stop offset="100%" stopColor={below ? "#cf8f14" : "#3b8bff"} /></linearGradient></defs>
        <path d={`M ${80 - R} 78 A ${R} ${R} 0 0 1 ${80 + R} 78`} fill="none" stroke="#1c2a4d" strokeWidth="12" strokeLinecap="round" />
        <path className="gauge-fill" d={`M ${80 - R} 78 A ${R} ${R} 0 0 1 ${80 + R} 78`} fill="none" stroke={`url(#${id})`} strokeWidth="12" strokeLinecap="round" strokeDasharray={`${(LEN * v).toFixed(1)} ${LEN.toFixed(1)}`} style={{ ["--len" as string]: LEN.toFixed(1) }} />
        {tick ? <line x1={tick.x - tick.dx * 9} y1={tick.y - tick.dy * 9} x2={tick.x + tick.dx * 9} y2={tick.y + tick.dy * 9} stroke="#eef2fb" strokeWidth="2" /> : null}
        <text x="80" y="72" textAnchor="middle" fontSize="24" fontWeight="700" fill="#eef2fb">{(value * 100).toFixed(1)}%</text>
      </svg>
      <div className="gauge-label">{label}</div>
      {note ? <div className="gauge-note">{note}</div> : null}
    </div>
  );
}
