import { HOTEL_SEGMENTS, hotelMonth, hotelPeriod, hotelSeries, loadReal, segmentLabel } from "@/lib/real";
import { eventsFor } from "@/lib/events";
import { forecastSeries, forecastWithRange } from "@/lib/automotive";
import { monthLabel, pct, signedPct } from "@/lib/format";
import { href, one, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import SourceNote from "@/components/SourceNote";
import { ChipGroup } from "@/components/Filters";
import Kpi from "@/components/Kpi";
import { ForecastChart } from "@/components/ForecastChart";
import { Dumbbell, Waterfall } from "@/components/Viz";

const whole = (v: number) => Math.round(v).toLocaleString("en-US");
const qar = (v: number) => `QAR ${whole(v)}`;
const SHOWN = 36, HORIZON = 12;
/** Published by ValuStrat for all accommodation in Qatar, first quarter of 2026 (The Peninsula, 27 May 2026). */
const REPORTED = { label: "January to March 2026", occupancy: 0.68, adr: 453, revpar: 308 };

export default function HospitalityForecast({ searchParams }: { searchParams: Search }) {
  const real = loadReal();
  const wanted = one(searchParams.segment) ?? "", segment = HOTEL_SEGMENTS.includes(wanted) ? wanted : "5 Star Hotels";
  const series = hotelSeries(real.hotel, segment), last = series[series.length - 1], end = last.ym + 1;
  const demand = forecastWithRange(series.map((r) => r.demand), "baseline", HORIZON), rate = forecastSeries(series.map((r) => r.adr), HORIZON);
  // Rooms are assumed to stay as they were in the same month a year earlier.
  const months = demand.points.map((p, h) => {
    const supply = series[series.length - 12 + h].supply, nights = Math.min(p.value, supply), adr = rate.values[h];
    return { ym: end + h, supply, nights, low: p.low, high: Math.min(p.high, supply), occupancy: nights / supply, adr, revpar: (nights * adr) / supply };
  });
  const lastYear = hotelPeriod(series, end - 12, end);
  const nextSupply = months.reduce((t, m) => t + m.supply, 0), nextNights = months.reduce((t, m) => t + m.nights, 0), nextRevenue = months.reduce((t, m) => t + m.nights * m.adr, 0);
  const next = { occupancy: nextNights / nextSupply, adr: nextRevenue / nextNights, revpar: nextRevenue / nextSupply };
  // Revenue per available room is occupancy x rate, so its change splits exactly into an occupancy step and a rate step.
  const occStep = (next.occupancy - lastYear.occupancy) * lastYear.adr, rateStep = (next.adr - lastYear.adr) * next.occupancy;
  const signedQar = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}QAR ${Math.abs(v).toFixed(1)}`;
  const yearAgo = months.map((m, h) => ({ label: monthLabel(m.ym), a: hotelMonth(series[series.length - 12 + h]).occupancy, b: m.occupancy }));
  const shown = series.slice(-SHOWN);
  const data = [
    ...shown.map((r, i) => ({ label: monthLabel(r.ym), actual: Math.round(r.demand / 1000), forecast: i === shown.length - 1 ? Math.round(r.demand / 1000) : null, range: i === shown.length - 1 ? [Math.round(r.demand / 1000), Math.round(r.demand / 1000)] as [number, number] : null })),
    ...months.map((m) => ({ label: monthLabel(m.ym), actual: null, forecast: Math.round(m.nights / 1000), range: [Math.round(m.low / 1000), Math.round(m.high / 1000)] as [number, number] })),
  ];
  // The last three forecast months are January to March 2026, which a published report covers.
  const q1 = months.slice(-3), q1Supply = q1.reduce((t, m) => t + m.supply, 0), q1Nights = q1.reduce((t, m) => t + m.nights, 0), q1Revenue = q1.reduce((t, m) => t + m.nights * m.adr, 0);
  const check = segment === "Qatar" && months[months.length - 1].ym === 2026 * 12 + 2 ? { occupancy: q1Nights / q1Supply, adr: q1Revenue / q1Nights, revpar: q1Revenue / q1Supply } : null;

  return (
    <>
      <ScreenHeader path="/hospitality/forecast" sub={<>A 12-month forecast for Qatar&apos;s hotel market, {segmentLabel(segment).toLowerCase()}, built on real monthly figures to {monthLabel(last.ym)}. The method is the simple seasonal one used for car sales: the recent average, half of the recent growth, and each month&apos;s usual share of the year.</>} />
      <div className="filters">
        <ChipGroup id="f-segment" label="Segment" items={HOTEL_SEGMENTS.map((s) => ({ key: s, text: segmentLabel(s), href: href("/hospitality/forecast", { segment: s === "5 Star Hotels" ? "" : s }), on: s === segment }))} />
      </div>

      <div className="kpis four">
        <Kpi label="Forecast occupancy, next 12 months" value={pct(next.occupancy)} change={`${pct(lastYear.occupancy)} in the last 12 months`} tone={next.occupancy >= lastYear.occupancy ? "good" : "bad"} />
        <Kpi label="Forecast average daily rate" value={qar(next.adr)} change={`${signedPct(next.adr / lastYear.adr - 1)} on the last 12 months`} tone={next.adr >= lastYear.adr ? "good" : "bad"} />
        <Kpi label="Forecast revenue per available room" value={qar(next.revpar)} change={`${signedPct(next.revpar / lastYear.revpar - 1)} on the last 12 months`} tone={next.revpar >= lastYear.revpar ? "good" : "bad"} />
        <Kpi label="Typical error" value={pct(demand.error)} change="Average miss when the last known year is forecast from the years before" tone="flat" note="Sets the width of the range" />
      </div>

      <div className="card">
        <h2>Room nights sold: {SHOWN} months back, {HORIZON} months ahead</h2>
        <p className="hint">In thousands of room nights. The coloured band is the likely range. Numbers and grey shading mark real-world events, listed under the chart.</p>
        <ForecastChart data={data} todayLabel={monthLabel(last.ym)} unit="thousand room nights" events={eventsFor(end - SHOWN, end + HORIZON - 1, "hotel")}
          summary={`${segmentLabel(segment)} sold ${whole(lastYear.demand)} room nights in the 12 months to ${monthLabel(last.ym)}. The forecast for the next 12 months is ${whole(nextNights)}.`} />
      </div>

      <div className="grid2">
        <div className="card">
          <p className="eyebrow"><span>Dumbbell chart</span><span className="tag">Real public data, with this prototype&apos;s forecast</span></p>
          <h2>Occupancy: each forecast month against a year earlier</h2>
          <p className="hint">Each row is one month ahead. The grey dot is the real occupancy in the same month a year earlier and the blue dot is the forecast; the line between them is the change expected.</p>
          <Dumbbell rows={yearAgo} aName="Same month a year earlier" bName="Forecast" fmt="pct"
            summary={`Forecast occupancy by month against the same month a year earlier: ${yearAgo.map((r) => `${r.label} ${pct(r.a)} to ${pct(r.b)}`).join("; ")}.`} />
        </div>
        <div className="card">
          <p className="eyebrow"><span>Bridge chart</span><span className="tag">Real public data, with this prototype&apos;s forecast</span></p>
          <h2>Why revenue per available room is forecast to change</h2>
          <p className="hint">In riyals. Grey bars are the last 12 months and the next 12; blue steps add and amber steps take away. Revenue per available room is occupancy times the nightly rate, so the two steps add up exactly to the change.</p>
          <Waterfall steps={[{ label: "Last 12\nmonths", value: lastYear.revpar, text: `QAR ${lastYear.revpar.toFixed(1)}`, total: true }, { label: "Occupancy", value: occStep, text: signedQar(occStep) }, { label: "Average\ndaily rate", value: rateStep, text: signedQar(rateStep) }, { label: "Next 12\nmonths", value: next.revpar, text: `QAR ${next.revpar.toFixed(1)}`, total: true }]}
            summary={`Revenue per available room goes from QAR ${lastYear.revpar.toFixed(1)} in the last 12 months to a forecast QAR ${next.revpar.toFixed(1)}: occupancy ${signedQar(occStep)}, average daily rate ${signedQar(rateStep)}.`} />
        </div>
      </div>

      {check ? (
        <div className="card">
          <h2>Checked against what was later published</h2>
          <p className="hint">The publisher&apos;s file stops in {monthLabel(last.ym)}, but a market report has since covered {REPORTED.label}. It comes from a different publisher, so the basis may not match exactly. The quarter also includes the regional war that closed Qatar&apos;s airspace from 28 February 2026, which no forecast made in March 2025 could have known.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">{REPORTED.label}</th><th scope="col" className="num">This forecast</th><th scope="col" className="num">Reported</th><th scope="col" className="num">Forecast miss</th></tr></thead>
            <tbody>
              {([["Occupancy", pct(check.occupancy), pct(REPORTED.occupancy, 0), check.occupancy / REPORTED.occupancy - 1], ["Average daily rate", qar(check.adr), qar(REPORTED.adr), check.adr / REPORTED.adr - 1], ["Revenue per available room", qar(check.revpar), qar(REPORTED.revpar), check.revpar / REPORTED.revpar - 1]] as const).map(([name, mine, theirs, miss]) => (
                <tr key={name}><td>{name}</td><td className="num">{mine}</td><td className="num">{theirs}</td><td className="num"><span className={Math.abs(miss) <= 0.1 ? "tag ok" : "tag risk"}>{signedPct(miss)}</span></td></tr>
              ))}
            </tbody>
          </table></div>
          <p className="hint" style={{ margin: "10px 0 0" }}>Reported figures: ValuStrat, via <a href="https://thepeninsulaqatar.com/article/27/05/2026/qatar-hospitality-sector-remains-resilient-in-q1-2026" target="_blank" rel="noreferrer">The Peninsula, 27 May 2026</a>.</p>
        </div>
      ) : null}

      <div className="card">
        <h2>Month by month</h2>
        <p className="hint">Rooms available are assumed to stay as they were in the same month a year earlier.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Month</th><th scope="col" className="num">Room nights</th><th scope="col" className="num">Likely range</th><th scope="col" className="num">Occupancy</th><th scope="col" className="num">Same month a year earlier</th><th scope="col" className="num">Average daily rate</th><th scope="col" className="num">Revenue per available room</th></tr></thead>
          <tbody>
            {months.map((m, h) => { const before = hotelMonth(series[series.length - 12 + h]); return (
              <tr key={m.ym}><td>{monthLabel(m.ym)}</td><td className="num">{whole(m.nights)}</td><td className="num">{whole(m.low)} to {whole(m.high)}</td><td className="num">{pct(m.occupancy)}</td><td className="num">{pct(before.occupancy)}</td><td className="num">{qar(m.adr)}</td><td className="num">{qar(m.revpar)}</td></tr>
            ); })}
          </tbody>
        </table></div>
      </div>

      <SourceNote files={["hotel_performance"]} note="The history is real; the forecast is this prototype's own calculation." />
    </>
  );
}
