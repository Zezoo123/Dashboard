import { HOTEL_SEGMENTS, hotelMonth, hotelPeriod, hotelSeries, loadReal, segmentLabel } from "@/lib/real";
import { eventsFor } from "@/lib/events";
import { BLUE, TEAL } from "@/lib/colors";
import { delta, monthLabel, pct } from "@/lib/format";
import { href, one, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import SourceNote from "@/components/SourceNote";
import { ChipGroup } from "@/components/Filters";
import Kpi from "@/components/Kpi";
import Gauge from "@/components/Gauge";
import HeatTable, { HeatLegend } from "@/components/Heat";
import { Bars, Trend } from "@/components/Charts";
import { AreaTrend } from "@/components/Showcase";
import { BoxPlot, SmallMultiples } from "@/components/Viz";
import { boxOf, type Box } from "@/lib/stats";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const whole = (v: number) => Math.round(v).toLocaleString("en-US");
const qar = (v: number) => `QAR ${whole(v)}`;

export default function Hospitality({ searchParams }: { searchParams: Search }) {
  const real = loadReal();
  const wanted = one(searchParams.segment) ?? "", segment = HOTEL_SEGMENTS.includes(wanted) ? wanted : "5 Star Hotels";
  const series = hotelSeries(real.hotel, segment), last = series[series.length - 1], end = last.ym + 1;
  const now = hotelPeriod(series, end - 12, end), prev = hotelPeriod(series, end - 24, end - 12);
  const change = (a: number, b: number, points: boolean) => { const d = delta(a, b, true, points); return { change: `${d.text} on the year before`, tone: d.tone }; };
  const recent = series.slice(-24).map(hotelMonth);
  const firstRooms = series[0].rooms;

  const years = [...new Set(series.map((r) => Math.floor(r.ym / 12)))];
  const occ = series.map((r) => r.demand / r.supply), lo = Math.min(...occ), hi = Math.max(...occ);
  const byYm = new Map(series.map((r) => [r.ym, r]));
  const segments = HOTEL_SEGMENTS.filter((s) => s !== "Qatar").map((s) => { const rows = hotelSeries(real.hotel, s); return { segment: s, now: hotelPeriod(rows, end - 12, end), prev: hotelPeriod(rows, end - 24, end - 12), rooms: rows[rows.length - 1].rooms }; });
  const stars = ["5 Star Hotels", "4 Star Hotels", "3 Star Hotels"].map((s) => segments.find((x) => x.segment === s)!);
  // Every class month by month, over the months the chosen segment covers.
  const span = Array.from({ length: last.ym - series[0].ym + 1 }, (_, i) => series[0].ym + i);
  const classes = HOTEL_SEGMENTS.filter((s) => s !== "Qatar").map((s) => { const rows = hotelSeries(real.hotel, s), at = new Map(rows.map((r) => [r.ym, r])); return { segment: s, rows, occupancy: span.map((ym) => { const r = at.get(ym); return r && r.supply ? r.demand / r.supply : null; }) }; });
  const rateBoxes = classes.map((c) => boxOf(c.segment, c.rows.map((r) => r.adr).filter((v) => Number.isFinite(v) && v > 0))).filter((b): b is Box => b !== null);
  const best = series.reduce((a, b) => (hotelMonth(b).revpar > hotelMonth(a).revpar ? b : a));

  return (
    <>
      <ScreenHeader path="/hospitality/overview" sub={<>Real hotel performance for Qatar from Qatar Tourism, {segmentLabel(segment).toLowerCase()}, for the 12 months to {monthLabel(last.ym)}. These are market figures: the benchmark Alfardan&apos;s hotels are measured against, not the hotels&apos; own results.</>} />
      <div className="filters">
        <ChipGroup id="f-segment" label="Segment" items={HOTEL_SEGMENTS.map((s) => ({ key: s, text: segmentLabel(s), href: href("/hospitality/overview", { segment: s === "5 Star Hotels" ? "" : s }), on: s === segment }))} />
      </div>

      <div className="kpis four">
        <Kpi spark={recent.map((m) => m.occupancy)} label="Occupancy" value={pct(now.occupancy)} {...change(now.occupancy, prev.occupancy, true)} note={`${whole(now.demand)} room nights sold`} />
        <Kpi spark={recent.map((m) => m.adr)} label="Average daily rate" value={qar(now.adr)} {...change(now.adr, prev.adr, false)} />
        <Kpi spark={recent.map((m) => m.revpar)} label="Revenue per available room" value={qar(now.revpar)} {...change(now.revpar, prev.revpar, false)} />
        <Kpi spark={series.slice(-24).map((m) => m.rooms)} label="Rooms in the market" value={whole(last.rooms)} change={`${whole(firstRooms)} in ${monthLabel(series[0].ym)}`} tone="flat" note={`${last.properties} properties`} />
      </div>

      <div className="hero">
        <div className="card">
          <h2>Revenue per available room, every month since {Math.floor(series[0].ym / 12)}</h2>
          <p className="hint">Room revenue divided by rooms available. The highest month was {monthLabel(best.ym)} at {qar(hotelMonth(best).revpar)}.</p>
          <AreaTrend data={series.map((r) => ({ label: monthLabel(r.ym), value: Math.round(hotelMonth(r).revpar) }))} name="Revenue per available room" unit="QAR " events={eventsFor(series[0].ym, last.ym, "hotel", { bands: false })}
            summary={`Revenue per available room for ${segmentLabel(segment)}, monthly from ${monthLabel(series[0].ym)} to ${monthLabel(last.ym)}. Latest 12 months ${qar(now.revpar)}; highest month ${monthLabel(best.ym)} at ${qar(hotelMonth(best).revpar)}.`} />
        </div>
        <div className="card">
          <h2>Occupancy by class</h2>
          <p className="hint">Last 12 months</p>
          <div className="gauges">{stars.map((s) => <Gauge key={s.segment} label={s.segment} value={s.now.occupancy} note={`${qar(s.now.adr)} a night`} />)}</div>
        </div>
      </div>

      <div className="card">
        <h2>Occupancy by month and year</h2>
        <p className="hint">A brighter cell is a fuller month. Winters are full and summers are thin every year; 2020 shows the pandemic and late 2022 the World Cup.</p>
        <HeatTable corner="Year" columns={MONTHS} caption={`Occupancy by month and year, ${segmentLabel(segment)}`}
          rows={years.map((y) => ({ label: String(y), cells: MONTHS.map((m, i) => { const r = byYm.get(y * 12 + i); if (!r) return null; const o = r.demand / r.supply; return { text: `${(o * 100).toFixed(0)}%`, level: (o - lo) / (hi - lo || 1), title: `${m} ${y}: ${pct(o)} occupied at ${qar(r.adr)} a night` }; }) }))} />
        <HeatLegend low={pct(lo, 0)} high={pct(hi, 0)} />
      </div>

      <div className="grid2">
        <div className="card">
          <p className="eyebrow"><span>Small multiples</span><span className="tag">Real public data</span></p>
          <h2>Occupancy month by month, one chart per class</h2>
          <p className="hint">{monthLabel(series[0].ym)} to {monthLabel(last.ym)}, all on one scale, so a higher line is a fuller class. The figure beside each name is the last 12 months.</p>
          <SmallMultiples panels={classes.map((c) => ({ title: c.segment, text: pct(segments.find((x) => x.segment === c.segment)!.now.occupancy), values: c.occupancy }))} labels={span.map(monthLabel)} fmt="pct" columns={3}
            summary={`Occupancy by month for each class, ${monthLabel(series[0].ym)} to ${monthLabel(last.ym)}. Last 12 months: ${segments.map((x) => `${x.segment} ${pct(x.now.occupancy)}`).join(", ")}.`} />
        </div>
        <div className="card">
          <p className="eyebrow"><span>Box plot</span><span className="tag">Real public data</span></p>
          <h2>How much the nightly rate moves, by class</h2>
          <p className="hint">Every month&apos;s average daily rate, in riyals. The box holds the middle half of the months and the white line is the middle month; the whiskers leave out the highest and lowest 5%. A long box is a rate that swings a lot.</p>
          <BoxPlot rows={rateBoxes} fmt="qar"
            summary={`Spread of the monthly average daily rate by class: ${rateBoxes.map((b) => `${b.label} middle month ${qar(b.median)}, middle half ${qar(b.q1)} to ${qar(b.q3)}`).join("; ")}.`} />
        </div>
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Revenue per available room by class</h2>
          <p className="hint">Last 12 months, in riyals</p>
          <Bars data={[...segments].sort((a, b) => b.now.revpar - a.now.revpar).map((s) => ({ label: s.segment, revpar: Math.round(s.now.revpar) }))} valueKey="revpar" name="Revenue per available room" horizontal height={segments.length * 38 + 30}
            summary={`Revenue per available room by class: ${segments.map((s) => `${s.segment} ${qar(s.now.revpar)}`).join(", ")}.`} />
        </div>
        <div className="card">
          <h2>Rooms in the market</h2>
          <p className="hint">Supply for {segmentLabel(segment).toLowerCase()}: from {whole(firstRooms)} rooms to {whole(last.rooms)}. More rooms chasing the same guests is why occupancy is harder to hold.</p>
          <Trend data={series.map((r) => ({ label: monthLabel(r.ym), rooms: r.rooms }))} series={[{ key: "rooms", name: "Rooms", color: TEAL }]} height={segments.length * 38 + 30}
            summary={`Rooms in the market for ${segmentLabel(segment)} grew from ${whole(firstRooms)} in ${monthLabel(series[0].ym)} to ${whole(last.rooms)} in ${monthLabel(last.ym)}.`} />
        </div>
      </div>

      <div className="card">
        <h2>All classes, last 12 months</h2>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Class</th><th scope="col" className="num">Occupancy</th><th scope="col" className="num">Average daily rate</th><th scope="col" className="num">Revenue per available room</th><th scope="col" className="num">Change on the year before</th><th scope="col" className="num">Rooms</th></tr></thead>
          <tbody>
            {segments.map((s) => { const d = s.now.revpar / s.prev.revpar - 1; return (
              <tr key={s.segment}><td>{s.segment}</td><td className="num">{pct(s.now.occupancy)}</td><td className="num">{qar(s.now.adr)}</td><td className="num">{qar(s.now.revpar)}</td>
                <td className="num"><span className={d >= 0 ? "tag ok" : "tag risk"}>{d >= 0 ? "+" : "−"}{Math.abs(d * 100).toFixed(1)}%</span></td><td className="num">{whole(s.rooms)}</td></tr>
            ); })}
          </tbody>
        </table></div>
      </div>

      <SourceNote files={["hotel_performance"]} note={`The publisher's file ends in ${monthLabel(last.ym)}. Period figures are weighted by room nights, not averaged month by month.`} />
    </>
  );
}
