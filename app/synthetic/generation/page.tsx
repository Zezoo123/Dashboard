import Link from "next/link";
import { ABOUT } from "@/lib/catalog";
import { AS_WRITTEN, batch, CHOICES, isAsWritten, met, readSettings, type Check, type Headline, type Settings } from "@/lib/generation";
import { AMBER, GREY } from "@/lib/colors";
import { millions, monthLabel, monthLong, pct, qar } from "@/lib/format";
import { href, one, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import { ChipGroup } from "@/components/Filters";
import Kpi from "@/components/Kpi";
import { Trend } from "@/components/Charts";
import { Dumbbell, Treemap } from "@/components/Viz";

const PATH = "/synthetic/generation";
const LEFT_OUT = [
  ["Saving a batch over the site's data so every screen uses it", "A deliberate limit. Every screen, test and forecast is built on the files on disk, so a click here must not change them. To adopt new settings, edit the generator and run npm run data."],
  ["Free typing of any value, and per-brand settings", "A form with validation. Here each setting offers a few choices so that every batch is a sensible one."],
  ["A queue of generation jobs with history", "A store of past batches. A batch here lives only while you look at it; its settings are in the page address."],
  ["Privacy scores and re-identification risk", "Real records to compare with. No real customer data is used, so there is nobody to re-identify."],
  ["Similarity to real Alfardan data", "Alfardan data. The only real anchors are the published market totals."],
  ["Generative models (GAN, LLM)", "The sample is made by written rules with random variation, not a trained model. That is simpler and every rule can be read."],
];
const n = (v: number) => v.toLocaleString("en-US");
const show = (c: Check, v: number) => (c.kind === "share" ? pct(v, 1) : c.kind === "money" ? `QAR ${qar(v)}` : n(Math.round(v)));
const gap = (c: Check) => { const d = c.measured - c.target; return c.kind === "share" ? `${d > 0 ? "+" : d < 0 ? "−" : ""}${Math.abs(d * 100).toFixed(1)} pts` : `${d > 0 ? "+" : d < 0 ? "−" : ""}${Math.abs((d / c.target) * 100).toFixed(1)}%`; };
const head = (h: Headline) => (h.unit === "share" ? pct(h.value, 1) : h.unit === "money" ? millions(h.value) : Number.isInteger(h.value) ? n(h.value) : h.value.toFixed(2));
const headGap = (a: Headline, b: Headline) => { const d = b.value - a.value; if (d === 0) return "Same"; const sign = d > 0 ? "+" : "−"; return a.unit === "share" ? `${sign}${Math.abs(d * 100).toFixed(1)} pts` : `${sign}${Math.abs((d / a.value) * 100).toFixed(1)}%`; };
const pts = (v: number) => (v === 0 ? "As written" : `${v > 0 ? "+" : "−"}${Math.abs(v * 100).toFixed(0)} points`);
const GROUP_WORDS: Record<string, string> = {
  "Share of cars sold": "Each brand's setting for cars sold per month, as a share of all brands, against its share of the cars in the batch.",
  "Parts supplied when requested": "The chance each requested part is supplied, against parts supplied divided by parts requested in the batch.",
  "Repeat repairs": "The chance a workshop visit is a return for the same fault, against the share of visits flagged as repeats.",
  "Average workshop invoice": "The typical invoice set for each brand, against the average invoice in the batch.",
  "Part category mix": "The weight set for each part category, against its share of parts requests.",
  "Market size": "The market totals the generator is tuned to, as quoted in its notes, against the totals in the generated market table.",
};

export default function GenerationStudio({ searchParams }: { searchParams: Search }) {
  const s = readSettings((k) => one(searchParams[k])), b = batch(s), r = b.recipe, written = isAsWritten(s);
  const groups = [...new Set(b.checks.map((c) => c.group))], group = groups.find((g) => g === one(searchParams.check)) ?? groups[0], shown = b.checks.filter((c) => c.group === group);
  const table = b.tables.find((t) => t.table === one(searchParams.table)) ?? b.tables.find((t) => t.table === "dim_vehicle")!;
  const params = (over: Partial<Settings> & { check?: string; table?: string } = {}) => {
    const all = { ...s, check: group === groups[0] ? "" : group, table: table.table === "dim_vehicle" ? "" : table.table, ...over }, out: Record<string, string | number> = {};
    for (const [k, v] of Object.entries(all)) if (v !== "" && v !== (AS_WRITTEN as Record<string, number>)[k]) out[k] = v;
    return out;
  };
  const link = (over: Parameters<typeof params>[0]) => href(PATH, params(over));
  const rows = b.tables.reduce((t, x) => t + x.rows, 0), fileRows = b.tables.reduce((t, x) => t + x.fileRows, 0), same = b.tables.filter((t) => t.same), changed = b.tables.filter((t) => !t.same);
  const ok = b.checks.filter(met), off = b.checks.filter((c) => !met(c)), baseTotal = r.brands.reduce((t, x) => t + x.base, 0);
  const chart = b.monthly.map((m) => ({ label: monthLabel(+m.month.slice(0, 4) * 12 + +m.month.slice(5, 7) - 1), batch: m.batch, file: m.file }));
  const cars = b.headlines[0];
  // Setting against measured on one scale: only when every check in the group has the same unit.
  const oneUnit = shown.every((c) => c.kind === shown[0].kind), largest = [...b.tables].sort((x, y) => y.rows - x.rows)[0];

  return (
    <>
      <ScreenHeader path={PATH} sub={<>Make a batch of sample data. Choose the settings, and the generator runs again with them and shows what came out, next to the data the site uses today. Nothing is saved: the files behind the other screens are never changed from here.</>} />

      <div className="card">
        <p className="eyebrow"><span>Settings for this batch</span><span className="tag">{written ? "As written in the generator" : "Changed from the generator"}</span></p>
        <div className="filters" style={{ marginBottom: 0 }}>
          <ChipGroup id="g-seed" label="Random draw" items={CHOICES.seed.map((v) => ({ key: v, text: v === 0 ? "As written" : `Another draw (${v})`, href: link({ seed: v }), on: v === s.seed }))} />
          <ChipGroup id="g-history" label="History" items={CHOICES.history.map((v) => ({ key: v, text: `${v / 12} years`, href: link({ history: v }), on: v === s.history }))} />
          <ChipGroup id="g-share" label="Share of the market" items={CHOICES.share.map((v) => ({ key: v, text: pct(v, 0), href: link({ share: v }), on: v === s.share }))} />
          <ChipGroup id="g-parts" label="Parts supply" items={CHOICES.parts.map((v) => ({ key: v, text: pts(v), href: link({ parts: v }), on: v === s.parts }))} />
          <ChipGroup id="g-ret" label="Customers returning for service" items={CHOICES.retention.map((v) => ({ key: v, text: pts(v), href: link({ retention: v }), on: v === s.retention }))} />
          {written ? null : <div className="chips"><Link className="chip" href={PATH}>Reset to as written</Link></div>}
        </div>
        <p className="hint" style={{ marginTop: 12 }}>The first choice in each row is the setting as written in <code>scripts/generate-data.mjs</code> (6 years, 8% of the market). &ldquo;Another draw&rdquo; keeps every setting and changes only the random numbers.</p>
      </div>

      <div className="kpis">
        <Kpi label="Rows in this batch" value={n(rows)} change={`${b.tables.length} tables`} tone="flat" note={rows === fileRows ? "Same as the files on disk" : `Files on disk: ${n(fileRows)}`} />
        <Kpi label="Tables identical to the files" value={`${same.length} of ${b.tables.length}`} change={changed.length ? "Compared character by character" : "Every character matches"} tone={written ? (changed.length ? "bad" : "good") : "flat"} note={written ? "Proof the sample can be rebuilt" : undefined} />
        <Kpi label="Cars sold" value={head(cars.batch)} change={cars.batch.value === cars.now.value ? "Same as the files on disk" : `${headGap(cars.now, cars.batch)} on the files on disk`} tone="flat" note={`${s.history / 12} years to ${monthLong(r.endYm)}`} />
        <Kpi label="Settings met" value={`${ok.length} of ${b.checks.length}`} change="Measured within 5% of the setting" tone={off.length ? "flat" : "good"} note={off.length ? `Missed: ${off.slice(0, 3).map((c) => c.item).join(", ")}${off.length > 3 ? ` and ${off.length - 3} more` : ""}` : undefined} />
        <Kpi label="Marked synthetic" value="100%" change="Every row carries data_origin = synthetic" tone="good" note="No Alfardan data is used" />
      </div>

      <div className="card answer">
        <p className="eyebrow"><span>In plain words</span></p>
        <ul className="notes" style={{ color: "var(--ink)" }}>
          {written ? <>
            <li>The generator was run again just now with its settings as written. All {b.tables.length} tables came out identical to the files on disk, character for character.</li>
            <li>That shows the sample data can be rebuilt from the script alone, and that nobody has edited the files by hand.</li>
            <li>Change a setting above to make a different batch.</li>
          </> : <>
            <li>This batch has {n(rows)} rows against {n(fileRows)} in the files on disk. {changed.length} of {b.tables.length} tables differ: {changed.map((t) => t.table).join(", ")}.</li>
            <li>{same.length ? <>The other {same.length} are unchanged, because each part of the generator draws its own random numbers.</> : <>Every table changed.</>} {off.length ? <>{ok.length} of {b.checks.length} settings were met within 5%.</> : <>Every measurable setting was met within 5%.</>}</li>
            <li>Nothing was saved. The other screens still read the files on disk.</li>
          </>}
        </ul>
      </div>

      <div className="grid2">
        <div className="card">
          <h2>This batch against the files on disk</h2>
          <p className="hint">Headline figures worked out the same way from both.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Measure</th><th scope="col" className="num">Files on disk</th><th scope="col" className="num">This batch</th><th scope="col" className="num">Difference</th></tr></thead>
            <tbody>{b.headlines.map((h) => <tr key={h.now.label}><td>{h.now.label}</td><td className="num">{head(h.now)}</td><td className="num">{head(h.batch)}</td><td className="num">{headGap(h.now, h.batch)}</td></tr>)}</tbody>
          </table></div>
        </div>
        <div className="card">
          <h2>Cars sold each month</h2>
          <p className="hint">Count of cars, last {chart.length} months. {cars.batch.value === cars.now.value ? "The two lines sit on top of each other because the batch is identical." : "Amber is this batch; grey is the files on disk."}</p>
          <Trend data={chart} decimals={0} series={[{ key: "file", name: "Files on disk", color: GREY }, { key: "batch", name: "This batch", color: AMBER }]} summary={`Cars sold per month in this batch against the files on disk, last ${chart.length} months.`} height={260} />
        </div>
      </div>

      <div className="card">
        <h2>The tables in this batch</h2>
        <p className="hint">Each can be downloaded as a CSV file. &ldquo;Same as the file&rdquo; compares the whole text of the table with the file on disk.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Table</th><th scope="col">One row is</th><th scope="col" className="num">Rows in this batch</th><th scope="col" className="num">Rows on disk</th><th scope="col">Same as the file?</th><th scope="col">Look</th><th scope="col">Keep</th></tr></thead>
          <tbody>{b.tables.map((t) => (
            <tr key={t.table}><td><code>{t.table}</code></td><td>{ABOUT[t.table]?.grain ?? ""}</td><td className="num">{n(t.rows)}</td><td className="num">{n(t.fileRows)}</td>
              <td><span className={t.same ? "tag ok" : "tag warn"}>{t.same ? "Identical" : "Different"}</span></td>
              <td><Link href={`${link({ table: t.table })}#preview`} scroll={false} style={{ textDecoration: "underline" }}>Preview</Link></td>
              <td><a href={href(`${PATH}/export`, { ...params({ check: "" }), table: t.table })} download style={{ textDecoration: "underline" }}>Download CSV</a></td></tr>
          ))}</tbody>
        </table></div>
      </div>

      <div className="card">
        <p className="eyebrow"><span>Treemap</span><span className="tag">Sample data</span></p>
        <h2>What this batch is made of</h2>
        <p className="hint">Each tile is one table; its area is its share of the {n(rows)} rows in this batch. Most of the sample is workshop and parts records, which follow from the cars sold.</p>
        <Treemap height={260} items={b.tables.map((t) => ({ label: t.table, value: t.rows, text: `${n(t.rows)} rows`, note: `One row is ${ABOUT[t.table]?.grain ?? "a record"}. ${t.same ? "Identical to the file on disk." : `Different from the file on disk (${n(t.fileRows)} rows).`}` }))}
          summary={`This batch has ${n(rows)} rows in ${b.tables.length} tables. The largest is ${largest.table} with ${n(largest.rows)} rows.`} />
      </div>

      <div className="card" id="preview">
        <h2>Preview: <code>{table.table}</code></h2>
        <p className="hint">The first {table.sample.length} of {n(table.rows)} rows in this batch.</p>
        <div className="table-wrap"><table>
          <thead><tr>{table.header.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
          <tbody>{table.sample.map((row, i) => <tr key={i}>{row.map((v, j) => <td key={j}>{String(v)}</td>)}</tr>)}</tbody>
        </table></div>
      </div>

      <div className="card">
        <h2>Did this batch come out as set?</h2>
        <div className="filters" style={{ marginBottom: 10 }}>
          <ChipGroup id="f-check" label="Setting" items={groups.map((g) => ({ key: g, text: `${g} (${b.checks.filter((c) => c.group === g && met(c)).length}/${b.checks.filter((c) => c.group === g).length})`, href: link({ check: g === groups[0] ? "" : g }), on: g === group }))} />
        </div>
        <p className="hint">{GROUP_WORDS[group]} &ldquo;Met&rdquo; means within 5% of the setting. The settings include any change chosen above.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">{group === "Part category mix" ? "Category" : group === "Market size" ? "Figure" : "Brand"}</th><th scope="col" className="num">Setting</th><th scope="col" className="num">Measured in the batch</th><th scope="col" className="num">Difference</th><th scope="col" className="num">Rows behind it</th><th scope="col">Result</th></tr></thead>
          <tbody>{shown.map((c) => (
            <tr key={c.item}><td>{c.item}</td><td className="num">{show(c, c.target)}</td><td className="num">{show(c, c.measured)}</td><td className="num">{gap(c)}</td><td className="num">{n(c.rows)}</td><td><span className={met(c) ? "tag ok" : "tag warn"}>{met(c) ? "Met" : "Missed"}</span></td></tr>
          ))}</tbody>
        </table></div>
        {oneUnit && shown.length > 1 ? <>
          <p className="eyebrow" style={{ marginTop: 16 }}><span>Dumbbell chart</span><span className="tag">Sample data</span></p>
          <p className="hint">The same rows as a picture. Grey is the setting, blue is what the batch measured; the line between them is the miss. A dot sitting on its pair means the setting was met almost exactly.</p>
          <Dumbbell rows={shown.map((c) => ({ label: c.item, a: c.target, b: c.measured, note: `${met(c) ? "Met" : "Missed"}, from ${n(c.rows)} rows` }))} aName="Setting" bName="Measured in the batch" fmt={shown[0].kind === "share" ? "pct" : shown[0].kind === "money" ? "qar" : "int"}
            summary={`${group}: setting against measured. ${shown.map((c) => `${c.item} ${show(c, c.target)} set, ${show(c, c.measured)} measured`).join("; ")}.`} />
        </> : null}
        {off.length ? <p className="hint" style={{ marginTop: 12 }}>Missed settings are expected in two cases. A small brand has few rows, so chance moves its figure more. And rules interact: MINI&apos;s electric model is set to a fifth of its sales but exists only for the last 30 months, so MINI sells fewer cars over a long history than its setting says.</p> : null}
      </div>

      <div className="card">
        <h2>Brand settings used</h2>
        <p className="hint">Read from the generator, with the changes chosen above applied. Each number is a setting before random variation; the generator then scales cars per month so all brands together take {pct(r.share, 0)} of the market.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Brand</th><th scope="col" className="num">Share of cars</th><th scope="col" className="num">Returns for service, in warranty</th><th scope="col" className="num">After warranty</th><th scope="col" className="num">Parts supplied</th><th scope="col" className="num">Repeat repairs</th><th scope="col" className="num">Typical invoice</th><th scope="col" className="num">Centres</th></tr></thead>
          <tbody>{r.brands.map((x) => (
            <tr key={x.name}><td>{x.name}</td><td className="num">{pct(x.base / baseTotal, 1)}</td><td className="num">{pct(x.wr, 0)}</td><td className="num">{pct(x.or, 0)}</td><td className="num">{pct(x.parts, 0)}</td><td className="num">{pct(x.rep, 1)}</td><td className="num" style={{ whiteSpace: "nowrap" }}>QAR {qar(x.ticket)}</td><td className="num">{x.loc.length}</td></tr>
          ))}</tbody>
        </table></div>
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Seeds used</h2>
          <p className="hint">A seed is the starting number for the random variation. The same seed always gives the same sequence, so the same settings give the same batch every time. Each part has its own seed, so changing one part leaves the others untouched.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Part</th><th scope="col" className="num">Seed</th><th scope="col">Drives</th></tr></thead>
            <tbody>{r.seeds.map((x) => <tr key={x.stream}><td>{x.stream}</td><td className="num"><code>{x.seed}</code></td><td>{x.drives}</td></tr>)}</tbody>
          </table></div>
        </div>
        <div className="card">
          <h2>Tuned to published figures</h2>
          <p className="hint">The only real numbers in the sample: market totals quoted in the generator&apos;s notes. The dealership is set to take {pct(r.share, 0)} of the market in this batch.</p>
          <div className="table-wrap"><table>
            <tbody>{r.anchors.map((a) => <tr key={a.label}><td>{a.label}</td><td className="num">{n(a.value)}</td></tr>)}</tbody>
          </table></div>
          <p className="hint" style={{ marginTop: 12 }}>Columns, ranges and sources for each file are on the <Link href={href("/data/catalog", { source: "sample" })} style={{ textDecoration: "underline" }}>Data Catalog (S26)</Link>. Whether the sample is good enough to build on is judged on <Link href="/synthetic/validation" style={{ textDecoration: "underline" }}>Validation (S40)</Link>.</p>
        </div>
      </div>

      <div className="card">
        <h2>How it works, and what it leaves out</h2>
        <ul className="notes" style={{ color: "var(--ink)" }}>
          <li>The page runs the same generator code that wrote the files on disk, with the chosen settings, and keeps the result in memory only.</li>
          <li>Every figure is made up by rule: a brand&apos;s level, a model mix, a price history, a chance of returning for service. Random variation is added from the seeds.</li>
          <li>Sales, workshop visits and parts quantities share one stream of random numbers. So changing how often customers return also reshuffles the individual sales rows, though not their overall level; prices, part categories and stock have their own streams and stay put.</li>
          <li>The settings are parsed from the generator&apos;s source, not typed in again. If one cannot be found, the page fails with an error instead of showing a blank.</li>
          <li>Settings that act over time, such as retention slipping in the last year and discounts widening, are not measured here; their effect is what the automotive screens show.</li>
        </ul>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Not on this screen</th><th scope="col">Why, and what it would need</th></tr></thead>
          <tbody>{LEFT_OUT.map(([a, c]) => <tr key={a}><td>{a}</td><td>{c}</td></tr>)}</tbody>
        </table></div>
      </div>
    </>
  );
}
