import { monthLabel } from "./format";

// Real-world events, drawn on the forecast and trend charts so a reader can see what was happening
// when a line moved. These are public facts, not sample data. Months are year * 12 + monthIndex.
// Keep this list short and dated: add an event only with a date and a source.
export type Scope = "auto" | "hotel";
export type Kind = "Conflict and security" | "Health" | "Sport and exhibitions" | "Rules and policy" | "Market reports" | "Calendar";
export const KINDS: Kind[] = ["Conflict and security", "Health", "Sport and exhibitions", "Rules and policy", "Market reports", "Calendar"];
export type WorldEvent = { name: string; kind: Kind; from: number; to: number; when: string; detail: string; scope: Scope[]; band?: boolean; source?: string };

const ym = (y: number, m: number) => y * 12 + (m - 1);
const BOTH: Scope[] = ["auto", "hotel"];
const ramadan = (y: number, m1: number, m2: number, when: string): WorldEvent =>
  ({ name: "Ramadan", kind: "Calendar", from: ym(y, m1), to: ym(y, m2), when, detail: "Dealers run Ramadan offers; hotel stays dip, then Eid follows.", scope: BOTH, band: true });

export const EVENTS: WorldEvent[] = [
  { name: "Gulf blockade begins", kind: "Conflict and security", from: ym(2017, 6), to: ym(2017, 6), when: "5 June 2017", detail: "Neighbouring states cut air, land and sea links with Qatar.", scope: BOTH },
  { name: "Covid-19 border closure", kind: "Health", from: ym(2020, 3), to: ym(2020, 3), when: "March 2020", detail: "Qatar suspends entry for visitors as the pandemic spreads.", scope: BOTH },
  { name: "Blockade ends", kind: "Conflict and security", from: ym(2021, 1), to: ym(2021, 1), when: "5 January 2021", detail: "The Al-Ula declaration reopens borders with Gulf neighbours.", scope: BOTH },
  { name: "FIFA Arab Cup", kind: "Sport and exhibitions", from: ym(2021, 12), to: ym(2021, 12), when: "30 November to 18 December 2021", detail: "Test event for the World Cup stadiums.", scope: ["hotel"] },
  { name: "FIFA World Cup", kind: "Sport and exhibitions", from: ym(2022, 11), to: ym(2022, 12), when: "20 November to 18 December 2022", detail: "Qatar hosts; hotel rates reach their highest on record.", scope: BOTH },
  { name: "Expo 2023 Doha", kind: "Sport and exhibitions", from: ym(2023, 10), to: ym(2024, 3), when: "2 October 2023 to 28 March 2024", detail: "Six-month horticultural expo at Al Bidda Park.", scope: ["hotel"] },
  { name: "AFC Asian Cup", kind: "Sport and exhibitions", from: ym(2024, 1), to: ym(2024, 2), when: "12 January to 10 February 2024", detail: "Qatar hosts and wins the tournament.", scope: ["hotel"] },
  { name: "Personal car imports allowed", kind: "Rules and policy", from: ym(2025, 1), to: ym(2025, 1), when: "January 2025", detail: "The Ministry of Commerce and Industry lets individuals import vehicles directly, with dealers required to honour warranty.",
    scope: ["auto"], source: "https://thepeninsulaqatar.com/article/08/01/2025/ministry-permits-individuals-to-directly-import-vehicles-mandates-warranty-from-dealers" },
  { name: "Airspace briefly closed", kind: "Conflict and security", from: ym(2025, 6), to: ym(2025, 6), when: "23 June 2025", detail: "Qatar closes its airspace for some hours after a missile attack on Al Udeid air base.", scope: ["hotel"] },
  { name: "FIFA Arab Cup", kind: "Sport and exhibitions", from: ym(2025, 12), to: ym(2025, 12), when: "1 to 18 December 2025", detail: "Qatar hosts the tournament again.", scope: ["hotel"] },
  { name: "Car market down 17.4%", kind: "Market reports", from: ym(2026, 1), to: ym(2026, 9), when: "January to September 2026", detail: "New vehicle sales in Qatar reported at 52,913 for nine months, down 17.4% on a year earlier; the first half was down 18.5% (market tracker estimate).",
    scope: ["auto"], source: "https://bestsellingcarsblog.com/2026/11/qatar-january-september-2026-haval-132-4-tank-14-3-chery-7-ignore-sinking-market-17-4/" },
  { name: "Regional war: airspace and Hormuz shut", kind: "Conflict and security", from: ym(2026, 2), to: ym(2026, 2), when: "28 February 2026", detail: "War with Iran begins. Qatar closes its airspace and shipping through the Strait of Hormuz stops, disrupting car shipments and visitor arrivals.",
    scope: BOTH, source: "https://www.thenationalnews.com/travel/2026/04/20/qatar-resumes-flights-for-foreign-airlines-after-weeks-of-disruption/" },
  { name: "Foreign airlines return to Doha", kind: "Conflict and security", from: ym(2026, 4), to: ym(2026, 4), when: "20 April 2026", detail: "Hamad International Airport reopens to foreign carriers in phases, after seven weeks of Qatar Airways-only flights.",
    scope: ["hotel"], source: "https://www.euronews.com/travel/2026/04/20/foreign-airlines-to-gradually-resume-flight-operations-at-qatars-hamad-international-airpo" },
  { name: "Hotel demand slumps", kind: "Market reports", from: ym(2026, 4), to: ym(2026, 6), when: "April to June 2026", detail: "Occupancy 51.9% and revenue per available room down 38.3% on a year earlier; visitor arrivals down 45% (ValuStrat).",
    scope: ["hotel"], source: "http://thepeninsulaqatar.com/article/07/08/2026/gcc-arrivals-jump-11-as-qatar-hospitality-shows-resilience-in-q2" },
  { name: "FIFA U-17 World Cup and Qatar Grand Prix", kind: "Sport and exhibitions", from: ym(2026, 11), to: ym(2026, 12), when: "19 November to 13 December 2026", detail: "The under-17 tournament runs for four weeks; the Formula 1 race weekend at Lusail is 27 to 29 November.",
    scope: ["hotel"], source: "https://thepeninsulaqatar.com/article/02/12/2026/qatar-calendar-unveils-action-packed-december-programme-featuring-sports-culture-and-entertainment" },
  ramadan(2021, 4, 4, "13 April to 12 May 2021"), ramadan(2022, 4, 4, "2 April to 1 May 2022"), ramadan(2023, 3, 4, "23 March to 20 April 2023"),
  ramadan(2024, 3, 3, "11 March to 9 April 2024"), ramadan(2025, 3, 3, "1 to 29 March 2025"), ramadan(2026, 2, 3, "18 February to 19 March 2026"),
  ramadan(2027, 2, 2, "about 8 February to 9 March 2027"),
];

/** What a chart needs to draw one event: `x` and `x2` are the axis labels it starts and ends on. */
export type ChartEvent = { n: number | null; x: string; x2: string | null; months: string[]; name: string; when: string; detail: string; source?: string };

/** Events that touch the months `fromYm` to `toYm` (both included), clipped to that window. One-off events are numbered in date order; repeating bands (Ramadan) are not. */
export function eventsFor(fromYm: number, toYm: number, scope: Scope, opts: { bands?: boolean } = {}): ChartEvent[] {
  let n = 0;
  return EVENTS.filter((e) => e.scope.includes(scope) && e.to >= fromYm && e.from <= toYm && (opts.bands !== false || !e.band))
    .sort((a, b) => a.from - b.from)
    .map((e) => {
      const a = Math.max(e.from, fromYm), b = Math.min(e.to, toYm);
      return { n: e.band ? null : ++n, x: monthLabel(a), x2: b > a ? monthLabel(b) : null, months: Array.from({ length: b - a + 1 }, (_, i) => monthLabel(a + i)), name: e.name, when: e.when, detail: e.detail, source: e.source };
    });
}
