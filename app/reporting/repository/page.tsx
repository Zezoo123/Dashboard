import Link from "next/link";
import { loadDb } from "@/lib/data";
import { ALL, DATASETS, datasetOf, FIELD_LABEL, measureOf, multiplesOf, run, specParams, title, type Spec } from "@/lib/report";
import { downloads, find, latest, load, reports, specOf, STORE_LABEL, storeBytes, type Event, type Report, HOSTED } from "@/lib/repository";
import { millions, pct, qar } from "@/lib/format";
import { href, one, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import { ChipGroup } from "@/components/Filters";
import Kpi from "@/components/Kpi";
import { Dumbbell, SmallMultiples, Treemap } from "@/components/Viz";

export const dynamic = "force-dynamic";

const PATH = "/reporting/repository", BUILDER = "/reporting/builder";
const DONE: Record<string, string> = {
  saved: "Saved as a new report.", version: "Saved as a new version of this report.", same: "Nothing had changed since the last version, so no new version was added.",
  deleted: "The report was deleted. The record of it stays in the activity log.", kept: "That report cannot be deleted.",
};
const LEFT_OUT = [
  ["Owner, My reports, Shared with me, Favourites", "A sign-in, so the store knows who saved what. That is User Management (S32), which is not built."],
  ["PDF, Excel and PowerPoint files", "A document service. A stored report here is its recipe, and the download is a CSV worked out from today's data."],
  ["File size per report and a storage quota", "Stored files. Recipes are a few hundred bytes each, so the only size shown is the store file itself."],
  ["Categories such as Performance, Operations, Forecasting", "Someone to assign them. Reports are grouped by the data set they read, which is known for certain."],
  ["Hundreds of reports with paging", "The repository holds the starter reports and whatever is saved on this machine."],
  ["Restoring an old version as the current one", "Open the old version in the Report Builder and save it again under the same name; it becomes the newest version."],
];
const when = (iso: string | null) => (iso ? `${new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Qatar" })}` : "Shipped with the prototype");
const size = (b: number) => (b === 0 ? "0 KB" : b < 1024 ? `${b} bytes` : `${(b / 1024).toFixed(1)} KB`);
const EVENT_WORD: Record<Event["kind"], string> = { saved: "Saved", downloaded: "Downloaded", deleted: "Deleted" };

export default function Repository({ searchParams }: { searchParams: Search }) {
  const db = loadDb(), store = load(), everything = reports(store);
  const data = DATASETS.find((d) => d.key === one(searchParams.data))?.key ?? "", q = (one(searchParams.q) ?? "").trim().slice(0, 60), done = DONE[one(searchParams.done) ?? ""];
  const big = (spec: Spec, v: number | null) => { const m = measureOf(spec); return v === null ? "–" : m.unit === "percent" ? pct(v) : m.unit === "money" ? (Math.abs(v) >= 1e6 ? millions(v) : `QAR ${qar(v)}`) : qar(v); };
  const rows = everything.map((r) => { const spec = specOf(db, latest(r)); return { r, spec, what: title(spec), set: datasetOf(spec) }; });
  const shown = rows.filter((x) => (!data || x.set.key === data) && (!q || `${x.r.name} ${x.what} ${x.set.label}`.toLowerCase().includes(q.toLowerCase())));
  const picked = find(store, one(searchParams.report)) ?? shown[0]?.r ?? everything[0];
  const link = (over: Record<string, string>) => href(PATH, { data, q, report: picked.id, ...over });
  const builder = (spec: Spec) => href(BUILDER, specParams(spec));
  const get = (r: Report, n?: number) => href(`${PATH}/download`, n ? { report: r.id, v: n } : { report: r.id });
  const saved = store.reports.length, versions = everything.reduce((t, r) => t + r.versions.length, 0), sets = new Set(rows.map((x) => x.set.key)).size;
  const pSpec = specOf(db, latest(picked)), pRun = run(db, pSpec), pEvents = store.events.filter((e) => e.report === picked.id).reverse();
  const recent = [...store.events].reverse().slice(0, 8);
  // A picture of the picked report's result today. Which form fits depends on the report's own layout.
  const pM = measureOf(pSpec), pFmt = pM.unit === "percent" ? "pct" as const : pM.unit === "money" ? "qar" as const : "int" as const, pBy = FIELD_LABEL[pSpec.by].toLowerCase(), pTitle = title(pSpec).charAt(0).toUpperCase() + title(pSpec).slice(1);
  const pMulti = multiplesOf(pSpec, pRun), overTime = pSpec.by === "month";
  const pLine = overTime && !pMulti && pRun.rows.length > 1 ? [{ title: pM.label, text: big(pSpec, pRun.total), values: pRun.rowTotals.map((v) => (pM.den ? v : v ?? 0)) }] : null;
  const pTiles = !overTime && !pM.den ? pRun.rows.map((label, i) => ({ label, value: pRun.rowTotals[i] ?? 0, text: big(pSpec, pRun.rowTotals[i]) })).filter((t) => t.value > 0) : [];
  const pBefore = !overTime && pM.den && pSpec.months ? run(db, pSpec, 12) : null;
  const pPairs = pBefore ? pRun.rows.map((label, i) => ({ label, b: pRun.rowTotals[i], a: pBefore.rowTotals[pBefore.rows.indexOf(label)] ?? null })).filter((x): x is { label: string; a: number; b: number } => x.a !== null && x.b !== null).slice(0, 12) : [];

  return (
    <>
      <ScreenHeader path={PATH} sub={<>Every stored report in one place: open it, download it, see its versions and what has been done with it. A report is stored as its recipe, so opening it always shows today&apos;s figures.</>} />

      {done ? <div className="card" role="status"><p style={{ margin: 0 }}><span className="tag ok">Done</span> {done}</p></div> : null}

      <div className="kpis">
        <Kpi label="Reports" value={String(everything.length)} change={`${everything.length - saved} starter, ${saved} saved here`} tone="flat" note={saved ? undefined : "Save one from the Report Builder"} />
        <Kpi label="Versions kept" value={String(versions)} change="Every changed save is a version" tone="flat" />
        <Kpi label="Data sets covered" value={`${sets} of ${DATASETS.length}`} change={DATASETS.map((d) => d.label).join(", ")} tone="flat" />
        <Kpi label="Downloads" value={qar(downloads(store))} change="Counted from the activity log" tone="flat" note="Since the store was first written" />
        <Kpi label="Store size" value={size(storeBytes())} change={STORE_LABEL} tone="flat" note="Recipes and the log, not report files" />
      </div>

      <div className="card">
        <h2>Reports</h2>
        <div className="filters" style={{ marginBottom: 12, alignItems: "center" }}>
          <ChipGroup id="r-data" label="Data set" items={[{ key: "all", text: "All", href: href(PATH, { q }), on: !data }, ...DATASETS.map((d) => ({ key: d.key, text: d.label, href: href(PATH, { data: d.key, q }), on: d.key === data }))]} />
          <form className="inline-form" method="get" action={PATH} role="search" style={{ flex: 1, minWidth: 260 }}>
            {data ? <input type="hidden" name="data" value={data} /> : null}
            <input type="search" name="q" defaultValue={q} placeholder="Search by name, measure or data set" aria-label="Search reports" />
            <button type="submit">Search</button>
          </form>
        </div>
        {shown.length ? <div className="table-wrap"><table>
          <thead><tr><th scope="col">Report</th><th scope="col">Data set</th><th scope="col">Kind</th><th scope="col" className="num">Version</th><th scope="col">Last saved</th><th scope="col" className="num">Downloads</th><th scope="col">Actions</th></tr></thead>
          <tbody>{shown.map(({ r, spec, what, set }) => (
            <tr key={r.id} className={r.id === picked.id ? "picked" : undefined}>
              <td><Link href={`${link({ report: r.id })}#details`} scroll={false} style={{ fontWeight: 600 }}>{r.name}</Link><br /><span className="hint">{what.charAt(0).toUpperCase() + what.slice(1)}</span></td>
              <td><span className="tag">{set.label}</span></td><td>{r.starter ? "Starter" : "Saved here"}</td><td className="num">v{latest(r).n}</td><td>{when(latest(r).at)}</td><td className="num">{downloads(store, r.id)}</td>
              <td style={{ whiteSpace: "nowrap" }}><Link href={builder(spec)} style={{ textDecoration: "underline" }}>Open</Link> · <a href={get(r)} download style={{ textDecoration: "underline" }}>CSV</a></td>
            </tr>
          ))}</tbody>
        </table></div> : <p className="hint">No report matches. <Link href={PATH} style={{ textDecoration: "underline" }}>Clear the search</Link>.</p>}
        <p className="hint" style={{ marginTop: 10 }}>To add a report, build it in the <Link href={BUILDER} style={{ textDecoration: "underline" }}>Report Builder (S42)</Link> and press Save. Saving again under the same name adds a version.</p>
      </div>

      <div className="grid2" id="details">
        <div className="card">
          <p className="eyebrow"><span>Report details</span><span className="tag">{picked.starter ? "Starter" : "Saved here"}</span></p>
          <h2>{picked.name}</h2>
          <div className="table-wrap"><table><tbody>
            <tr><td>What it shows</td><td>{title(pSpec).charAt(0).toUpperCase() + title(pSpec).slice(1)}</td></tr>
            <tr><td>Data set</td><td>{datasetOf(pSpec).label} (<code>{datasetOf(pSpec).table}</code>)</td></tr>
            <tr><td>Measure</td><td>{measureOf(pSpec).label}. {measureOf(pSpec).meaning}</td></tr>
            <tr><td>Grouped by</td><td>{FIELD_LABEL[pSpec.by]}{pSpec.split ? `, split by ${FIELD_LABEL[pSpec.split].toLowerCase()}` : ""}</td></tr>
            <tr><td>Period and filters</td><td>{pSpec.months ? `Last ${pSpec.months} months` : "All history"}; {pSpec.brand === ALL ? "all brands" : pSpec.brand}; {pSpec.location === ALL ? "all locations" : pSpec.location}</td></tr>
            <tr><td>Current version</td><td>v{latest(picked).n}, {when(latest(picked).at).toLowerCase() === "shipped with the prototype" ? "shipped with the prototype" : `saved ${when(latest(picked).at)}`}</td></tr>
            <tr><td>Result today</td><td><strong>{big(pSpec, pRun.total)}</strong> across {pRun.rows.length} {FIELD_LABEL[pSpec.by].toLowerCase()}s, from {qar(pRun.read)} rows</td></tr>
            <tr><td>Downloads</td><td>{downloads(store, picked.id)}</td></tr>
          </tbody></table></div>
          <div className="inline-form" style={{ marginTop: 14 }}>
            <Link className="chip on" href={builder(pSpec)}>Open in the Report Builder</Link>
            <a className="chip" href={get(picked)} download>Download CSV</a>
            {picked.starter ? null : <form method="post" action={`${PATH}/delete`} className="inline-form"><input type="hidden" name="report" value={picked.id} /><button type="submit" className="quiet">Delete this report</button></form>}
          </div>
          {picked.starter ? <p className="hint" style={{ marginTop: 10 }}>Starter reports ship with the prototype and cannot be deleted. To change one, open it, adjust it and save it under a name of your own.</p> : null}
        </div>

        <div className="card">
          <h2>Version history ({picked.versions.length})</h2>
          <p className="hint">Each version keeps the choices made and the total at the moment it was saved. &ldquo;Today&rdquo; runs the same choices on the data as it is now.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Version</th><th scope="col">Saved</th><th scope="col">What it shows</th><th scope="col" className="num">When saved</th><th scope="col" className="num">Today</th><th scope="col">Actions</th></tr></thead>
            <tbody>{[...picked.versions].reverse().map((v) => { const spec = specOf(db, v), now = run(db, spec).total; return (
              <tr key={v.n}><td>v{v.n}</td><td>{when(v.at)}</td><td>{title(spec)}</td><td className="num">{v.at ? big(spec, v.total) : "–"}</td><td className="num">{big(spec, now)}{v.at && v.total !== now ? <> <span className="tag warn">Changed</span></> : null}</td>
                <td style={{ whiteSpace: "nowrap" }}><Link href={builder(spec)} style={{ textDecoration: "underline" }}>Open</Link> · <a href={get(picked, v.n)} download style={{ textDecoration: "underline" }}>CSV</a></td></tr>
            ); })}</tbody>
          </table></div>
          <h2 style={{ marginTop: 18 }}>Audit trail for this report</h2>
          {pEvents.length ? <div className="table-wrap"><table>
            <thead><tr><th scope="col">When (Qatar time)</th><th scope="col">What happened</th><th scope="col" className="num">Version</th></tr></thead>
            <tbody>{pEvents.slice(0, 8).map((e, i) => <tr key={i}><td>{when(e.at)}</td><td>{EVENT_WORD[e.kind]}</td><td className="num">v{e.version}</td></tr>)}</tbody>
          </table></div> : <p className="hint">Nothing has been recorded for this report yet. Download it and the entry appears here.</p>}
          {pEvents.length > 8 ? <p className="hint" style={{ marginTop: 6 }}>Showing the latest 8 of {pEvents.length} entries.</p> : null}
        </div>
      </div>

      <div className="card">
        <p className="eyebrow"><span>{pRun.read === 0 ? "Preview" : overTime ? "Small multiples" : pTiles.length ? "Treemap" : pPairs.length ? "Dumbbell chart" : "Preview"}</span><span className="tag">Sample data</span></p>
        <h2>{picked.name}: the result today</h2>
        {pRun.read === 0 ? <p className="hint">No rows match this report&apos;s choices in today&apos;s data, so there is nothing to draw.</p>
          : pMulti ? <>
            <p className="hint">{pTitle}. One small chart per {pSpec.split ? FIELD_LABEL[pSpec.split].toLowerCase() : "series"}, all on one scale. The figure beside each name is its {pMulti.ratio ? "overall value" : "total"} for the period.</p>
            <SmallMultiples panels={pMulti.panels} labels={pMulti.labels} fmt={pMulti.fmt} columns={3} summary={`${pTitle}: ${pMulti.panels.map((p) => `${p.title} ${p.text}`).join("; ")}.`} />
          </> : pLine ? <>
            <p className="hint">{pTitle}. One point per month, worked out from today&apos;s data. Hover for a month&apos;s value.</p>
            <SmallMultiples panels={pLine} labels={pRun.rows} fmt={pFmt} columns={1} summary={`${pTitle}: ${big(pSpec, pRun.total)} over ${pRun.rows.length} months.`} />
          </> : pTiles.length ? <>
            <p className="hint">{pTitle}. Each tile is one {pBy}; its area is its share of the total of {big(pSpec, pRun.total)}.</p>
            <Treemap height={260} items={pTiles} summary={`${pTitle}: total ${big(pSpec, pRun.total)} across ${pTiles.length} ${pBy}s. The largest is ${pTiles[0].label} with ${pTiles[0].text}.`} />
          </> : pPairs.length ? <>
            <p className="hint">{pTitle}. One row per {pBy}: grey is the same months a year earlier, blue is today, and the line between them is the change.</p>
            <Dumbbell rows={pPairs} aName="A year earlier" bName="Today" fmt={pFmt} summary={`${pTitle}, today against a year earlier: ${pPairs.map((x) => `${x.label} ${big(pSpec, x.b)} against ${big(pSpec, x.a)}`).join("; ")}.`} />
          </> : <p className="hint">This report&apos;s layout has no picture here. Open it in the Report Builder to see its chart.</p>}
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Recent activity, all reports</h2>
          {recent.length ? <div className="table-wrap"><table>
            <thead><tr><th scope="col">When (Qatar time)</th><th scope="col">What happened</th><th scope="col">Report</th><th scope="col" className="num">Version</th></tr></thead>
            <tbody>{recent.map((e, i) => <tr key={i}><td>{when(e.at)}</td><td>{EVENT_WORD[e.kind]}</td><td>{e.name}</td><td className="num">v{e.version}</td></tr>)}</tbody>
          </table></div> : <p className="hint">No saves, downloads or deletes have been recorded on this machine yet.</p>}
          <p className="hint" style={{ marginTop: 8 }}>{store.events.length} entries in the log. The log records what happened and when, not who: there is no sign-in.</p>
        </div>
        <div className="card">
          <h2>How it works</h2>
          <ul className="notes" style={{ color: "var(--ink)" }}>
            <li>A stored report is a name and a recipe: the data set, period, filters, measure and layout chosen in the Report Builder. No figures are stored except the total at the moment of saving.</li>
            <li>Opening or downloading a report runs its recipe on the data as it is now. If the data has changed since a version was saved, that version is marked &ldquo;Changed&rdquo;.</li>
            <li>Saved reports and the activity log live in one small file, <code>{STORE_LABEL}</code>{HOSTED ? ". On this hosted copy that storage is short-lived: saved reports can disappear when the host restarts the site, and the five starter reports always remain" : ", on this machine"}. It is the only file the site writes; the data tables are never changed.</li>
            <li>Starter reports are defined in the code, so the repository is never empty and a fresh copy of the project shows the same five.</li>
          </ul>
        </div>
      </div>

      <div className="card">
        <h2>What it leaves out</h2>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">In the design, not on this screen</th><th scope="col">Why, and what it would need</th></tr></thead>
          <tbody>{LEFT_OUT.map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody>
        </table></div>
      </div>
    </>
  );
}
