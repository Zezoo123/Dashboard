const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const pct = (v: number, digits = 1) => `${(v * 100).toFixed(digits)}%`;
export const qar = (v: number) => Math.round(v).toLocaleString("en-US");
export const millions = (v: number) => (Math.abs(v) >= 1e9 ? `QAR ${(v / 1e9).toFixed(2)}bn` : `QAR ${(v / 1e6).toFixed(1)}m`);
export const monthLabel = (ym: number) => `${MONTHS[ym % 12]} ${String(Math.floor(ym / 12)).slice(2)}`;

/** Text and direction for a change between two periods. `points` reports percentage points. */
export function delta(current: number, previous: number | null, goodWhenUp: boolean, points: boolean): { text: string; tone: "good" | "bad" | "flat" } {
  if (previous === null) return { text: "No earlier period to compare", tone: "flat" };
  const diff = current - previous;
  const small = points ? Math.abs(diff) < 0.0005 : Math.abs(diff) < 0.005 * Math.abs(previous);
  if (small) return { text: "No change", tone: "flat" };
  const up = diff > 0;
  const size = points ? `${Math.abs(diff * 100).toFixed(1)} points` : `${Math.abs((diff / previous) * 100).toFixed(1)}%`;
  return { text: `${up ? "Up" : "Down"} ${size}`, tone: up === goodWhenUp ? "good" : "bad" };
}

const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** 2026 * 12 + 0 -> "January 2026" */
export const monthLong = (ym: number) => `${MONTHS_LONG[ym % 12]} ${Math.floor(ym / 12)}`;
/** Signed percentage, e.g. "+4.2%" or "−3.0%". */
export const signedPct = (v: number, digits = 1) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v * 100).toFixed(digits)}%`;
/** Signed change in millions of riyals, e.g. "+QAR 12.4m" or "−QAR 3.0m". */
export const signedMillions = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}QAR ${(Math.abs(v) / 1e6).toFixed(1)}m`;

/** A difference between two percentages, in percentage points: 0.021 -> "+2.1 pts". */
export const signedPts = (v: number, digits = 1) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v * 100).toFixed(digits)} pts`;
