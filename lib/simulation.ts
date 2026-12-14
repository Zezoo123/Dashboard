import { impact, type Impact, type ImpactEvent, type Measure } from "./impact";

// S39 External Event & Business Impact Simulation. A made-up event is written into a copy of a measure's history
// (the months are multiplied down or up), and the project's own event test (lib/impact.ts, used by S18 and S17) is
// run on the copy as if the event were real. Because the true size is known, this shows whether the screens would
// have caught it. Repeating it at every calm point in history gives a catch rate, not one lucky example.
// Nothing is saved: the data files are never changed.

export type Shape = "sudden" | "gradual";
export const SHAPES: Record<Shape, string> = { sudden: "Full size from the first month", gradual: "Builds up month by month to full size" };
/** How much of the full size applies in month i (0-based) of an event lasting `length` months. */
export const weight = (shape: Shape, i: number, length: number) => (shape === "sudden" ? 1 : (i + 1) / length);

/** A copy of the measure with the made-up event written in. `size` is a share: -0.1 lowers each month by 10%. */
export function inject(m: Measure, start: number, length: number, size: number, shape: Shape): Measure {
  const values = m.values.slice();
  for (let i = 0; i < length; i++) { const k = start + i - m.from; if (k >= 0 && k < values.length) values[k] *= 1 + size * weight(shape, i, length); }
  return { ...m, values };
}

/** Start months where an event of this length can be tested: the data covers it and the year before, and no real event is in either. */
export function placements(m: Measure, length: number, events: ImpactEvent[]): number[] {
  const end = m.from + m.values.length - 1, out: number[] = [];
  for (let s = m.from + 12; s + length - 1 <= end; s++) if (!events.some((e) => e.to >= s - 12 && e.from <= s + length - 1)) out.push(s);
  return out;
}

export const madeUp = (start: number, length: number): ImpactEvent => ({ key: "made-up", name: "Made-up event", from: start, to: start + length - 1, planned: false });

/** One made-up event at one point in history, measured by the project's event test. Null when it cannot be measured there. */
export function trial(m: Measure, start: number, length: number, size: number, shape: Shape, events: ImpactEvent[]): Impact | null {
  const e = madeUp(start, length), r = impact(inject(m, start, length, size, shape), e, [...events, e]);
  return r && r.usual !== null ? r : null;
}

export type Rate = { tested: number; caught: number; rate: number | null };
/** How often the test flags the event, over every calm point in history. With size 0 this is the false-alarm rate. */
export function catchRate(m: Measure, length: number, size: number, shape: Shape, events: ImpactEvent[]): Rate {
  const rs = placements(m, length, events).map((s) => trial(m, s, length, size, shape, events)).filter((r): r is Impact => r !== null);
  // A catch must also point the right way: a fall flagged as a rise is not a catch.
  const caught = rs.filter((r) => r.clear && (size === 0 || Math.sign(r.effect) === Math.sign(size))).length;
  return { tested: rs.length, caught, rate: rs.length ? caught / rs.length : null };
}

export const RELIABLE = 0.8, MIN_TRIALS = 5;
/** The smallest fall (as a positive share) caught at least four times in five. Null if never within 60%, or too few points to test. */
export function smallestCaught(m: Measure, length: number, shape: Shape, events: ImpactEvent[]): number | null {
  if (catchRate(m, length, 0, shape, events).tested < MIN_TRIALS) return null;
  for (let p = 1; p <= 60; p++) { const r = catchRate(m, length, -p / 100, shape, events); if ((r.rate ?? 0) >= RELIABLE) return p / 100; }
  return null;
}

/** For an event that keeps going: the first month count at which it is caught at least four times in five. */
export function monthsToCatch(m: Measure, size: number, events: ImpactEvent[], upTo = 6): number | null {
  for (let L = 1; L <= upTo; L++) { const r = catchRate(m, L, size, "sudden", events); if (r.tested >= MIN_TRIALS && (r.rate ?? 0) >= RELIABLE) return L; }
  return null;
}

/** The typical year-on-year swing of this measure over calm windows of this length (the middle one across placements). */
export function usualSwing(m: Measure, length: number, events: ImpactEvent[]): number | null {
  const us = placements(m, length, events).map((s) => trial(m, s, length, 0, "sudden", events)?.usual).filter((u): u is number => u != null).sort((a, b) => a - b);
  return us.length ? us[Math.floor(us.length / 2)] : null;
}
