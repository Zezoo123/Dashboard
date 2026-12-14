import { ALFARDAN_MAKES, fleetAge, fleetByMake, fleetShareByYear, isAlfardan, loadReal, ownerMix } from "@/lib/real";
import { BLUE, GREY, PALETTE } from "@/lib/colors";
import { pct } from "@/lib/format";
import ScreenHeader from "@/components/ScreenHeader";
import SourceNote from "@/components/SourceNote";
import Kpi from "@/components/Kpi";
import { Bars, MixBars, StackedBars, Trend } from "@/components/Charts";
import { loadModel, shower, totals } from "@/lib/model";
import { ModelForecastCard } from "@/components/ModelBits";
import { monthLabel, pct as pctf } from "@/lib/format";
import { BoxPlot, Dumbbell } from "@/components/Viz";
import type { Box } from "@/lib/stats";

const whole = (v: number) => Math.round(v).toLocaleString("en-US");
const AS_OF = 2025, FROM = 2010;
/** Five colours for seven brands: the three sports brands are drawn as one group. */
const GROUPS: { name: string; brands: string[] }[] = [
  { name: "BMW", brands: ["BMW"] }, { name: "Land Rover", brands: ["Land Rover"] }, { name: "MINI", brands: ["MINI"] }, { name: "Jaguar", brands: ["Jaguar"] },
  { name: "Maserati, Ferrari, Aston Martin", brands: ["Maserati", "Ferrari", "Aston Martin"] },
];
const title = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();
/** The same five numbers as boxOf in lib/stats (5th, 25th, 50th, 75th, 95th percentiles), worked out from counts per value so a large register is not expanded car by car. */
function boxOfCounts(label: string, counts: Map<number, number>): Box | null {
  const sorted = [...counts].filter(([, n]) => n > 0).sort((a, b) => a[0] - b[0]), n = sorted.reduce((t, [, c]) => t + c, 0);
  if (!n) return null;
  const at = (i: number) => { let seen = 0; for (const [v, c] of sorted) { seen += c; if (i < seen) return v; } return sorted[sorted.length - 1][0]; };
  const q = (p: number) => { const i = (n - 1) * p, f = Math.floor(i); return at(f) + (at(Math.min(n - 1, f + 1)) - at(f)) * (i - f); };
  return { label, min: q(0.05), q1: q(0.25), median: q(0.5), q3: q(0.75), max: q(0.95), n };
}

export default function Fleet() {
  const real = loadReal();
  const active = real.fleet.filter((r) => r.status === "ACTIVE");
  const makes = fleetByMake(active), total = makes.reduce((t, m) => t + m.vehicles, 0), ours = makes.filter((m) => m.ours);
  const oursTotal = ours.reduce((t, m) => t + m.vehicles, 0);
  const share = fleetShareByYear(active, FROM, AS_OF), best = [...share.rows].sort((a, b) => b.share - a.share)[0], latestFull = share.rows[share.rows.length - 2];
  const ageOurs = fleetAge(real.fleet, AS_OF, isAlfardan), ageAll = fleetAge(real.fleet, AS_OF);
  const top = makes.slice(0, 15);

  const nationalities = ownerMix(real.owners, "nationality").slice(0, 5).map((n) => n.key);
  const natRow = (label: string, only?: (m: string) => boolean) => {
    const mix = ownerMix(real.owners, "nationality", only), row: Record<string, string | number> = { label };
    nationalities.forEach((n) => (row[n] = mix.find((m) => m.key === n)?.vehicles ?? 0));
    row.Other = mix.filter((m) => !nationalities.includes(m.key)).reduce((t, m) => t + m.vehicles, 0);
    return row;
  };
  const natData = [natRow("Alfardan brands", isAlfardan), natRow("All makes")];
  const natShare = (row: Record<string, string | number>, key: string) => Number(row[key]) / [...nationalities, "Other"].reduce((t, k) => t + Number(row[k]), 0);
  const women = (only?: (m: string) => boolean) => ownerMix(real.owners, "gender", only).find((g) => g.key === "FEMALE")?.share ?? 0;
  const decades = [1950, 1960, 1970, 1980, 1990, 2000];
  const decadeShare = (only?: (m: string) => boolean) => { const mix = ownerMix(real.owners, "decade", only); return decades.map((d) => mix.find((m) => m.key === String(d))?.share ?? 0); };
  const dOurs = decadeShare(isAlfardan), dAll = decadeShare();
  const privateNew = real.newVehicles.filter((r) => r.type === "Private").sort((a, b) => a.year - b.year);
  const model = loadModel(), carImports = model.targets.market_car_imports ?? null, partImports = model.targets.market_parts_imports ?? null;
  const peak = [...privateNew].sort((a, b) => b.total - a.total)[0], lastNew = privateNew[privateNew.length - 1];

  // Age of each car on the road in AS_OF, by brand, with every make as the comparison.
  const ages = (only: (code: string) => boolean) => { const m = new Map<number, number>(); for (const r of active) if (only(r.make)) { const age = Math.max(0, AS_OF - r.year); m.set(age, (m.get(age) ?? 0) + r.vehicles); } return m; };
  const ageBoxes = [...[...new Set(Object.values(ALFARDAN_MAKES))].map((b) => boxOfCounts(b, ages((code) => ALFARDAN_MAKES[code] === b))).filter((b): b is Box => b !== null).sort((a, b) => b.n - a.n), boxOfCounts("All makes", ages(() => true))].filter((b): b is Box => b !== null);

  return (
    <>
      <ScreenHeader path="/automotive/fleet" sub={<>Real registrations from Qatar&apos;s Ministry of Interior: {whole(total)} personally owned vehicles that are on the road, by make and model year. This is an extract of the national register, so read the shares, not the totals. It shows the market Alfardan sells into and the cars its workshops could be servicing.</>} />

      <div className="kpis four">
        <Kpi label="Alfardan brands, share of the fleet" value={pct(oursTotal / total)} change={`${whole(oursTotal)} of ${whole(total)} vehicles in the extract`} tone="flat" />
        <Kpi label={`Share of ${latestFull.year} model-year cars`} value={pct(latestFull.share)} change={`Peak ${pct(best.share)} in model year ${best.year}`} tone={latestFull.share < best.share ? "bad" : "good"} note="A stand-in for market share" />
        <Kpi label="Past a three-year warranty" value={pct(ageOurs.outShare, 0)} change={`${whole(ageOurs.outOfWarranty)} Alfardan-brand cars in the extract`} tone="flat" note="The cars retention has to win back" />
        <Kpi label="Average age, Alfardan brands" value={`${ageOurs.averageAge.toFixed(1)} years`} change={`All makes ${ageAll.averageAge.toFixed(1)} years`} tone="flat" />
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Registered vehicles by make</h2>
          <p className="hint">The fifteen largest makes in the extract. Alfardan&apos;s brands are in blue.</p>
          <Bars data={top.map((m) => ({ label: m.name, vehicles: m.vehicles, ours: m.ours }))} valueKey="vehicles" name="Vehicles" horizontal flagKey="ours" flagColor={BLUE} height={top.length * 30 + 30}
            summary={`Largest makes by registered vehicles: ${top.slice(0, 6).map((m) => `${m.name} ${whole(m.vehicles)}`).join(", ")}. Alfardan brands: ${ours.map((m) => `${m.name} ${whole(m.vehicles)}`).join(", ")}.`} />
        </div>
        <div className="card">
          <h2>Alfardan brands&apos; share, by model year</h2>
          <p className="hint">Of all cars of each model year still registered, the share that carry an Alfardan brand. {AS_OF} is a part year. The sample data in the other Automotive screens is set to about 8% of the market to match.</p>
          <Trend data={share.rows.map((r) => ({ label: String(r.year), share: r.share }))} percent series={[{ key: "share", name: "Share of model year", color: BLUE }]} height={top.length * 30 + 30}
            summary={`Share of registered cars carrying an Alfardan brand, by model year: ${share.rows.filter((r) => r.year % 3 === 0 || r.year === AS_OF).map((r) => `${r.year} ${pct(r.share)}`).join(", ")}.`} />
        </div>
      </div>

      <div className="card">
        <h2>The cars on the road, by model year and brand</h2>
        <p className="hint">Alfardan-brand cars in the extract. Model years {AS_OF - 3} and later are still inside a three-year warranty; everything to the left is the out-of-warranty fleet, where service retention is decided.</p>
        <StackedBars data={share.rows.map((r) => ({ label: String(r.year), ...Object.fromEntries(GROUPS.map((g) => [g.name, g.brands.reduce((t, b) => t + r.byBrand[b], 0)])) }))}
          series={GROUPS.map((g, i) => ({ key: g.name, name: g.name, color: PALETTE[i] }))} height={300}
          summary={`Alfardan-brand cars by model year. Largest years: ${[...share.rows].sort((a, b) => b.ours - a.ours).slice(0, 3).map((r) => `${r.year} with ${whole(r.ours)}`).join(", ")}.`} />
      </div>

      <div className="grid2">
        <div className="card">
          <p className="eyebrow"><span>Box plot</span><span className="tag">Real public data</span></p>
          <h2>How old the cars on the road are, by brand</h2>
          <p className="hint">Age in years in {AS_OF}, from the model year of every registered car. The box holds the middle half of a brand&apos;s cars and the white line is the typical car. Anything right of 3 years is past a three-year warranty.</p>
          <BoxPlot rows={ageBoxes} fmt="num1" summary={`Typical age of registered cars in ${AS_OF}: ${ageBoxes.map((b) => `${b.label} ${b.median.toFixed(1)} years (middle half ${b.q1.toFixed(1)} to ${b.q3.toFixed(1)}, ${whole(b.n)} cars)`).join("; ")}.`} />
        </div>
        <div className="card">
          <p className="eyebrow"><span>Dumbbell chart</span><span className="tag">Real public data</span></p>
          <h2>Owners&apos; age: Alfardan brands against all makes</h2>
          <p className="hint">Share of cars by the decade the owner was born. Grey is all makes, blue is Alfardan brands. A blue dot to the right means that age group owns more of Alfardan&apos;s brands than of cars in general.</p>
          <Dumbbell rows={decades.map((d, i) => ({ label: `Born in the ${d}s`, a: dAll[i], b: dOurs[i] }))} aName="All makes" bName="Alfardan brands" fmt="pct"
            summary={`Share of cars by owner's decade of birth, all makes against Alfardan brands: ${decades.map((d, i) => `${d}s ${pct(dAll[i])} against ${pct(dOurs[i])}`).join("; ")}.`} />
        </div>
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Who owns them</h2>
          <p className="hint">Owners by nationality group. Qatari owners are {pct(natShare(natData[0], "QATAR"), 0)} of Alfardan-brand cars against {pct(natShare(natData[1], "QATAR"), 0)} of all makes. Women own {pct(women(isAlfardan), 0)} against {pct(women(), 0)}.</p>
          <MixBars data={natData.map((row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k === "label" || k === "Other" ? k : title(k), v])))}
            series={[...nationalities.map((n, i) => ({ key: title(n), name: title(n), color: PALETTE[i] })), { key: "Other", name: "Other", color: GREY }]}
            summary={`Owner nationality groups for Alfardan brands: ${nationalities.map((n) => `${title(n)} ${pct(natShare(natData[0], n), 0)}`).join(", ")}.`} />
        </div>
        <div className="card">
          <h2>Owner&apos;s decade of birth</h2>
          <p className="hint">Share of cars by when the owner was born</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Born in the</th><th scope="col" className="num">Alfardan brands</th><th scope="col" className="num">All makes</th><th scope="col" className="num">Difference</th></tr></thead>
            <tbody>
              {decades.map((d, i) => (
                <tr key={d}><td>{d}s</td><td className="num">{pct(dOurs[i])}</td><td className="num">{pct(dAll[i])}</td><td className="num"><span className={dOurs[i] >= dAll[i] ? "tag ok" : "tag"}>{dOurs[i] >= dAll[i] ? "+" : "−"}{Math.abs((dOurs[i] - dAll[i]) * 100).toFixed(1)} pts</span></td></tr>
              ))}
            </tbody>
          </table></div>
        </div>
      </div>

      {carImports ? (
        <ModelForecastCard id="imports" model={model} series={carImports} shown={48} title={`Cars imported into Qatar each month, and the model's ${carImports.forecast.length}-month forecast`}
          hint={<>Real customs data from the Qatar Open Data portal: passenger cars cleared through customs, from every country. The published series ends in {monthLabel(carImports.trainedTo)}, so the forecast covers the months the publisher has not released yet. Imports are cars arriving, not cars sold.{carImports.score ? <> This is the forecast&apos;s hardest test: it missed by {pctf(carImports.score.mape)} in the replay and ran {pctf(Math.abs(carImports.score.bias))} {carImports.score.bias < 0 ? "low" : "high"}, because the market grew faster than any model had seen.</> : null}</>} />
      ) : null}
      {partImports ? (
        <ModelForecastCard model={model} series={partImports} shown={48} title="Vehicle parts imported into Qatar each month, and the forecast"
          hint={<>Real customs data: value of vehicle parts and accessories imported, in QAR million. The model expects {shower(partImports)(totals(partImports).next)} over the {partImports.forecast.length} months after {monthLabel(partImports.trainedTo)}, against {shower(partImports)(totals(partImports).sameMonthsLastYear)} in the same months a year earlier.</>} />
      ) : null}

      <div className="card">
        <h2>New private vehicles registered in Qatar each year</h2>
        <p className="hint">The whole country, official count, {privateNew[0].year} to {lastNew.year}. The peak was {whole(peak.total)} in {peak.year}; {lastNew.year} had {whole(lastNew.total)}. The publisher has not added later years to this file.</p>
        <Bars data={privateNew.map((r) => ({ label: String(r.year), total: r.total }))} valueKey="total" name="New private vehicles"
          summary={`New private vehicles registered per year: ${privateNew.map((r) => `${r.year} ${whole(r.total)}`).join(", ")}.`} />
      </div>

      <SourceNote files={["fleet_by_make_year", "fleet_owners", "new_vehicles_by_licence"]} note={`Makes are stored as three-letter codes; Land Rover and Range Rover are filed separately and added together here (${Object.keys(ALFARDAN_MAKES).join(", ")} are the codes counted as Alfardan brands). Only counts are kept: no row about an individual owner is stored.`} />
    </>
  );
}
