import Link from "next/link";
import { megabytes as kb } from "@/lib/control";
import { loadModel } from "@/lib/model";
import { loadReal } from "@/lib/real";
import { citedSites, collected, facts, steps } from "@/lib/webdata";
import { href, one, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import { ChipGroup } from "@/components/Filters";
import Kpi from "@/components/Kpi";
import { Sankey, Treemap } from "@/components/Viz";

const PATH = "/synthetic/web-data";
const LEFT_OUT = [
  ["Switches to turn sources on and off, add a source, run or schedule a collection", "A collection service. Here two scripts are run by hand, so the screen is a record, not a control panel."],
  ["Competitor sites, social media and reviews", "Not collected. The project has no competitor price view by decision, and no social or review data."],
  ["Extraction accuracy, entities extracted, items in review or failed", "An automatic extractor and people reviewing its output. Here the datasets are tables already, and the facts were written by hand."],
  ["Trends and sentiment pulled from articles", "Text analysis of articles. The site stores only a link to each article, not its text."],
  ["A knowledge base with total and new records by division", "A store that keeps every run. Files here are overwritten on each download."],
];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export default function WebData({ searchParams }: { searchParams: Search }) {
  const model = loadModel(), real = loadReal(), items = collected(real, model), fs = facts(model), sites = citedSites(fs), flow = steps(items, model);
  const asked = one(searchParams.show), show = asked === "uncited" || asked === "cited" ? asked : "all";
  const shown = fs.filter((f) => show === "all" || (show === "cited") === !!f.source), cited = fs.filter((f) => f.source).length;
  const unused = items.filter((i) => !i.used), idle = unused.filter((i) => i.use.startsWith("Read by nothing"));
  const rows = items.reduce((t, i) => t + i.rows, 0), bytes = items.reduce((t, i) => t + i.bytes, 0);
  const publishers = new Set(items.map((i) => i.publisher)), dates = items.map((i) => i.fetched ?? "").sort();
  const groups = ["Files for the screens", "Downloads for the model"] as const;
  // Facts by kind, and the kind of website each one's article comes from (or none).
  const NO_LINK = "No link recorded", flowMap = new Map<string, { from: string; to: string; value: number }>();
  for (const x of fs) { const to = x.sourceKind ?? NO_LINK, k = `${x.kind}|${to}`, hit = flowMap.get(k); if (hit) hit.value++; else flowMap.set(k, { from: x.kind, to, value: 1 }); }
  const flows = [...flowMap.values()], count = (side: "from" | "to", name: string) => flows.filter((l) => l[side] === name).reduce((t, l) => t + l.value, 0);
  const kinds = [...new Set(flows.map((l) => l.from))].sort((a, b) => count("from", b) - count("from", a)), ends = [...new Set(flows.map((l) => l.to))].sort((a, b) => Number(a === NO_LINK) - Number(b === NO_LINK) || count("to", b) - count("to", a));
  const biggest = [...items].sort((a, b) => b.rows - a.rows)[0];

  return (
    <>
      <ScreenHeader path={PATH} sub={<>What has this project actually taken from the web, when, and what is it used for? A record of every dataset downloaded and every dated fact the site states, with the article behind it or a plain note that there is none.</>} />

      <div className="kpis">
        <Kpi label="Files collected" value={String(items.length)} change={`${rows.toLocaleString("en-US")} rows, ${kb(bytes)}`} tone="flat" note={`Last download ${dates[dates.length - 1]}`} />
        <Kpi label="Websites downloaded from" value={String(new Set(items.map((i) => i.origin)).size)} change={`${publishers.size} publishers named`} tone="flat" note="Both official" />
        <Kpi label="Collected but not used" value={String(unused.length)} change={`${idle.length} read by nothing, ${unused.length - idle.length} tried and dropped`} tone={unused.length ? "bad" : "good"} />
        <Kpi label="Dated facts on the site" value={String(fs.length)} change={`${cited} cite an article`} tone="flat" note="Events shown on the charts" />
        <Kpi label="Facts with no source link" value={String(fs.length - cited)} change="Widely known events, still uncited" tone={fs.length - cited ? "bad" : "good"} />
      </div>

      <div className="card">
        <h2>How web data gets into the project</h2>
        <p className="hint">Four steps, each with a real count from the latest downloads. Nothing runs from this screen: <code>scripts/fetch-real-data.mjs</code> and the forecasting notebook do the collecting when someone runs them.</p>
        <div className="kpis" style={{ marginTop: 10 }}>
          {flow.map((s, i) => <Kpi key={s.name} label={`${i + 1}. ${s.name}`} value={String(s.count)} change={s.unit} tone="flat" note={`${cap(s.what)}. ${cap(s.detail)}.`} />)}
        </div>
      </div>

      {groups.map((g) => { const list = items.filter((i) => i.group === g); return (
        <div className="card" key={g}>
          <p className="eyebrow"><span>Collected datasets</span><span className="tag">Real public data</span></p>
          <h2>{g} ({list.length})</h2>
          <p className="hint">{g === "Files for the screens" ? "Fetched by scripts/fetch-real-data.mjs into data/real. The portal supplies the title, publisher and licence (CC BY for all six)." : "Fetched by the forecasting notebook into data/real/raw and kept as a cache, so a failed download falls back to the last good copy."}</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">File</th><th scope="col">Publisher</th><th scope="col">Downloaded</th><th scope="col" className="num">Rows</th><th scope="col" className="num">Size</th><th scope="col">What it is for</th><th scope="col">Used</th></tr></thead>
            <tbody>{list.map((i) => (
              <tr key={i.name}><td>{i.url ? <a href={i.url} target="_blank" rel="noreferrer"><code>{i.name}</code></a> : <code>{i.name.length > 44 ? `${i.name.slice(0, 42)}…` : i.name}</code>}</td><td>{i.publisher}</td><td>{i.fetched}</td><td className="num">{i.rows.toLocaleString("en-US")}</td><td className="num">{kb(i.bytes)}</td><td><span className="hint">{i.use}</span></td>
                <td><span className={i.used ? "tag ok" : "tag warn"}>{i.used ? "Yes" : "No"}</span></td></tr>
            ))}</tbody>
          </table></div>
        </div>
      ); })}

      <div className="card">
        <p className="eyebrow"><span>Treemap</span><span className="tag">Real public data</span></p>
        <h2>Where the collected rows sit</h2>
        <p className="hint">Each tile is one downloaded file; its area is its share of all {rows.toLocaleString("en-US")} rows collected. Hover a tile for its publisher and what it is used for.</p>
        <Treemap height={260} items={items.map((i) => ({ label: i.name, value: i.rows, text: `${i.rows.toLocaleString("en-US")} rows`, note: `${i.publisher}. ${i.use}. ${i.used ? "Used" : "Not used"}.` }))}
          summary={`${items.length} files hold ${rows.toLocaleString("en-US")} rows. The largest is ${biggest.name} with ${biggest.rows.toLocaleString("en-US")} rows.`} />
      </div>

      <div className="card">
        <p className="eyebrow"><span>Facts taken from the web</span><span className="tag">Written by hand</span></p>
        <h2>Dated facts the site states</h2>
        <div className="filters" style={{ marginBottom: 10 }}>
          <ChipGroup id="f-show" label="Show" items={[["all", `All (${fs.length})`], ["cited", `With a source (${cited})`], ["uncited", `No source (${fs.length - cited})`]].map(([k, text]) => ({ key: k, text, href: k === "all" ? PATH : href(PATH, { show: k }), on: show === k }))} />
        </div>
        <p className="hint">These are the events drawn on the forecast charts and listed on Event Monitoring (S16). &ldquo;In the model&rdquo; means the forecasting model was told about that period. Ramadan is left out: it comes from the calendar, not the web.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Fact</th><th scope="col">When</th><th scope="col">Kind</th><th scope="col">Affects</th><th scope="col">In the model</th><th scope="col">Source</th></tr></thead>
          <tbody>{shown.map((f) => (
            <tr key={f.name + f.when}><td>{f.name}<br /><span className="hint">{f.detail}</span></td><td>{f.when}</td><td>{f.kind}</td><td>{f.scope}</td><td>{f.inModel ? "Yes" : "–"}</td>
              <td>{f.source ? <><a href={f.source} target="_blank" rel="noreferrer">{f.host}</a><br /><span className="hint">{f.sourceKind}</span></> : <span className="tag warn">No link recorded</span>}</td></tr>
          ))}</tbody>
        </table></div>
      </div>

      {flows.length ? (
        <div className="card">
          <p className="eyebrow"><span>Flow chart</span><span className="tag">Written by hand</span></p>
          <h2>What kind of fact rests on what kind of source</h2>
          <p className="hint">Left: all {fs.length} dated facts by kind. Right: the kind of website the cited article is on, or no link. The width of a band is the number of facts.</p>
          <Sankey height={Math.max(240, Math.max(kinds.length, ends.length) * 46)} columns={[kinds, ends]} links={flows.map((l) => ({ ...l, text: `${l.value} fact${l.value === 1 ? "" : "s"}` }))}
            summary={`${fs.length} dated facts by the kind of source behind them: ${ends.map((e) => `${e} ${count("to", e)}`).join(", ")}.`} />
        </div>
      ) : null}

      <div className="grid2">
        <div className="card">
          <h2>Where the cited facts come from</h2>
          <p className="hint">Each cited fact rests on a single article. None has a second source recorded.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Website</th><th scope="col">Kind</th><th scope="col" className="num">Facts</th></tr></thead>
            <tbody>{sites.map((s) => <tr key={s.host}><td>{s.host}</td><td>{s.kind}</td><td className="num">{s.facts}</td></tr>)}</tbody>
          </table></div>
        </div>
        <div className="card">
          <h2>What to do about it</h2>
          <ul className="notes" style={{ color: "var(--ink)" }}>
            <li>{fs.length - cited} facts have no link. They are well known (the blockade, Covid, the World Cup), but a link should be added to <code>lib/events.ts</code> for each.</li>
            <li>{idle.length} downloads are read by nothing. They were fetched for the hotel work that is set aside.</li>
            <li>{unused.length - idle.length} downloads were tried as model inputs and no forecast kept them.</li>
            <li>Where each file is used further on is on <Link href="/data/lineage">Data Lineage (S24)</Link>; licences and fields are on the <Link href="/data/catalog">Data Catalog (S26)</Link>.</li>
          </ul>
        </div>
      </div>

      <div className="card">
        <h2>How it works, and what it leaves out</h2>
        <ul className="notes" style={{ color: "var(--ink)" }}>
          <li>Every row in the dataset tables is a file on disk: its size and row count are read from the file, its download date from the file itself or the fetch record.</li>
          <li>&ldquo;Used&rdquo; means the latest model run read it and, for a model input, at least one forecast kept it. The six screen files are all read by screens.</li>
          <li>No Alfardan data and no competitor prices are collected. Everything here is public.</li>
        </ul>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">In the design, not on this screen</th><th scope="col">What it would need</th></tr></thead>
          <tbody>{LEFT_OUT.map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody>
        </table></div>
      </div>
    </>
  );
}
