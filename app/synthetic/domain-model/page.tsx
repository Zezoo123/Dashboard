import Link from "next/link";
import { catalog } from "@/lib/catalog";
import { loadReal } from "@/lib/real";
import { coverage, ERD_FILE, links, loadErd, MAPPING, mirrors, STATUSES, type Status } from "@/lib/schema";
import { href, one, type Search } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import { ChipGroup } from "@/components/Filters";
import Kpi from "@/components/Kpi";
import LineageGraph from "@/components/LineageGraph";
import { Sankey, Treemap } from "@/components/Viz";

const PATH = "/synthetic/domain-model";
const TONE: Record<Status, string> = { Held: "tag ok", Partly: "tag warn", "Computed, not stored": "tag", "Not held": "tag risk" };
const MEANING: Record<Status, string> = {
  Held: "A file in the project holds rows for it.", Partly: "Some of it is held, in a different or smaller shape.",
  "Computed, not stored": "The site works it out when a screen is opened; nothing is saved.", "Not held": "Nothing in the prototype corresponds to it.",
};
const AREA_WORDS: Record<string, string> = {
  core: "Business units, locations, currencies", security: "Users, roles, permissions, audit", integration: "Sources, datasets, pipelines, lineage, quality", business: "Customers, products, sales, service, hotels",
  analytics: "Financial facts, measures, forecasts", ml: "Models, versions, features, predictions", risk: "Events, mitigations, simulations", reporting: "Conversations, reports, schedules, deliveries",
};
const LEFT_OUT = [
  ["An interactive diagram of the whole design", "Not built: 68 entities do not fit one readable picture. The design's own diagrams are in the ERD pack; this screen lists every entity by area."],
  ["Automatic matching of project files to design entities", "Shared names. The sample tables follow an older star-schema workbook, so the match is written by hand and stated entity by entity."],
  ["A check that the design is a valid database", "A database to load it into. The design's own README says no validation was performed."],
  ["Business rules attached to each entity", "A rule register in the design. The rules the sample follows are on the Generation Studio (S38) and Validation (S40)."],
];
const cap = (s: string) => (s === "ml" ? "Machine learning" : s[0].toUpperCase() + s.slice(1));

export default function SchemaExplorer({ searchParams }: { searchParams: Search }) {
  const erd = loadErd(), assets = catalog(loadReal()), cover = coverage(erd), mirror = mirrors(erd), ls = links(assets);
  const area = erd.areas.find((a) => a === one(searchParams.area)) ?? "business", shown = erd.entities.filter((e) => e.area === area);
  const total = (s: Status) => cover.reduce((t, r) => t + r[s], 0), something = erd.entities.length - total("Not held");
  const sample = assets.filter((a) => a.origin === "sample"), parents = new Set(ls.map((l) => l.to)), children = new Set(ls.map((l) => l.from));
  const node = (t: string) => { const a = assets.find((x) => x.table === t)!; return { id: t, label: a.file, sub: `${a.kind}, ${a.rows.toLocaleString("en-US")} rows`, href: href("/data/catalog", { asset: t }) }; };
  const columns = [
    { title: "Events and links", nodes: sample.filter((a) => !parents.has(a.table)).map((a) => node(a.table)) },
    { title: "Linked both ways", nodes: sample.filter((a) => parents.has(a.table) && children.has(a.table)).map((a) => node(a.table)) },
    { title: "Reference tables", nodes: sample.filter((a) => parents.has(a.table) && !children.has(a.table)).map((a) => node(a.table)) },
  ];
  const label = (t: string) => assets.find((a) => a.table === t)!.label;
  const fieldsIn = (a: string) => erd.entities.filter((e) => e.area === a).reduce((t, e) => t + e.fields.length, 0), allFields = erd.entities.reduce((t, e) => t + e.fields.length, 0);
  const widest = [...erd.areas].sort((x, y) => fieldsIn(y) - fieldsIn(x))[0], usedStatuses = STATUSES.filter((s) => total(s) > 0);
  const summary = `The ${sample.length} sample tables and the ${ls.length} links between them.`;

  return (
    <>
      <ScreenHeader path={PATH} sub={<>What tables does the prototype really have, and how far is that from the proposed central database? The design is read from its source file; each of its {erd.entities.length} entities is marked with what the prototype holds for it.</>} />

      <div className="kpis">
        <Kpi label="Design entities" value={String(erd.entities.length)} change={`${erd.areas.length} areas, ${erd.relations.length} relationships`} tone="flat" note="Proposed v0.1" />
        <Kpi label="Prototype has something for" value={`${something} of ${erd.entities.length}`} change={`${total("Held")} held, ${total("Partly")} partly, ${total("Computed, not stored")} computed`} tone="flat" />
        <Kpi label="Not held" value={String(total("Not held"))} change={`${cover.filter((r) => r["Not held"] === r.entities).map((r) => cap(r.area)).join(" and ")} entirely`} tone="flat" />
        <Kpi label="Prototype tables" value={String(assets.length)} change={`${sample.length} sample, ${assets.length - sample.length} public`} tone="flat" note={`${ls.length} links between them`} />
        <Kpi label="Files in the design's shape" value={String(mirror.length)} change={`${mirror.reduce((t, m) => t + m.matched, 0)} of ${mirror.reduce((t, m) => t + m.fields.length, 0)} fields present`} tone="flat" note="Written by the notebook" />
      </div>

      <div>
        <div className="card">
          <h2>How much of the design the prototype covers</h2>
          <p className="hint">Entities in each area of the design, by what the prototype has for them. Pick an area to see its entities below.</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Area</th><th scope="col" className="num">Entities</th><th scope="col" className="num">Held</th><th scope="col" className="num">Partly</th><th scope="col" className="num">Computed</th><th scope="col" className="num">Not held</th></tr></thead>
            <tbody>{cover.map((r) => (
              <tr key={r.area}><td><Link href={href(PATH, { area: r.area })} scroll={false}>{cap(r.area)}</Link><br /><span className="hint">{AREA_WORDS[r.area]}</span></td><td className="num">{r.entities}</td><td className="num">{r.Held || "–"}</td><td className="num">{r.Partly || "–"}</td><td className="num">{r["Computed, not stored"] || "–"}</td><td className="num">{r["Not held"] || "–"}</td></tr>
            ))}</tbody>
          </table></div>
          <ul className="notes" style={{ marginTop: 12 }}>{STATUSES.map((s) => <li key={s}><span className={TONE[s]}>{s}</span> {MEANING[s]}</li>)}</ul>
        </div>
      </div>

      <div className="grid2">
        <div className="card">
          <p className="eyebrow"><span>Treemap</span><span className="tag">Read from the design file</span></p>
          <h2>How big each area of the design is</h2>
          <p className="hint">Each tile is one area of the design; its area is its share of all {allFields} fields. An area with many fields is more work to fill than its entity count suggests.</p>
          <Treemap height={300} items={cover.map((r) => ({ label: cap(r.area), value: fieldsIn(r.area), text: `${fieldsIn(r.area)} fields, ${r.entities} entities`, note: `${AREA_WORDS[r.area]}. ${r.entities - r["Not held"]} of ${r.entities} entities have something in the prototype.` }))}
            summary={`The design has ${allFields} fields in ${erd.entities.length} entities across ${erd.areas.length} areas. The largest area is ${cap(widest)} with ${fieldsIn(widest)} fields.`} />
        </div>
        <div className="card">
          <p className="eyebrow"><span>Flow chart</span><span className="tag">Read from the design file</span></p>
          <h2>Where the held and the missing entities are</h2>
          <p className="hint">Left: all {erd.entities.length} entities by what the prototype has for them. Right: the area of the design they belong to. The width of a band is the number of entities.</p>
          <Sankey height={340} columns={[usedStatuses, erd.areas.map(cap)]}
            links={usedStatuses.flatMap((s) => cover.filter((r) => r[s] > 0).map((r) => ({ from: s, to: cap(r.area), value: r[s], text: `${r[s]} of ${r.entities} entities in ${cap(r.area)}` })))}
            summary={`Of ${erd.entities.length} design entities: ${usedStatuses.map((s) => `${total(s)} ${s.toLowerCase()}`).join(", ")}.`} />
        </div>
      </div>

      <div className="card">
        <h2>Entities in the design</h2>
        <div className="filters" style={{ marginBottom: 10 }}>
          <ChipGroup id="f-area" label="Area" items={erd.areas.map((a) => ({ key: a, text: `${cap(a)} (${erd.entities.filter((e) => e.area === a).length})`, href: href(PATH, { area: a }), on: a === area }))} />
        </div>
        <p className="hint">{AREA_WORDS[area]}. Fields marked with a star are required in the design. &ldquo;Held by&rdquo; is the file or code in this project; the last column says how it differs.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Entity</th><th scope="col">Fields in the design</th><th scope="col">Links to</th><th scope="col">Prototype</th><th scope="col">Held by, and how it differs</th></tr></thead>
          <tbody>{shown.map((e) => { const m = MAPPING[e.name], parentsOf = [...new Set(erd.relations.filter((r) => r.child === e.name).map((r) => r.parent))]; return (
            <tr key={e.name}><td><code>{e.name}</code><br /><span className="hint">{e.fields.length} fields</span></td>
              <td><span className="hint">{e.fields.filter((f) => !f.pk).map((f) => `${f.name}${f.required ? "*" : ""}`).join(", ")}</span></td>
              <td><span className="hint">{parentsOf.length ? parentsOf.join(", ") : "–"}</span></td>
              <td><span className={TONE[m.status]}>{m.status}</span></td><td>{m.by ? <><code>{m.by}</code><br /></> : null}<span className="hint">{m.note}</span></td></tr>
          ); })}</tbody>
        </table></div>
      </div>

      <div className="card">
        <p className="eyebrow"><span>The prototype&apos;s own model</span><span className="tag">Sample data</span></p>
        <h2>The sample tables and how they link</h2>
        <p className="hint">A line runs from a table to the table it points at. A workshop visit points at a sold car, which points at its model and its centre. Boxes open the table in the Data Catalog (S26). The six public files stand alone and are not drawn.</p>
        <LineageGraph columns={columns} edges={ls.map((l): [string, string] => [l.from, l.to])} summary={summary} />
        <div className="table-wrap" style={{ marginTop: 14 }}><table>
          <thead><tr><th scope="col">From</th><th scope="col">Column</th><th scope="col">To</th><th scope="col">In words</th></tr></thead>
          <tbody>{ls.map((l) => <tr key={l.from + l.column}><td><code>{l.from}</code></td><td><code>{l.column}</code></td><td><code>{l.to}</code></td><td>{label(l.from)} → {label(l.to).toLowerCase()}</td></tr>)}</tbody>
        </table></div>
      </div>

      <div className="card">
        <h2>Files already in the design&apos;s shape</h2>
        <p className="hint">The forecasting notebook writes five files named after design entities. Each design field is looked up in the file&apos;s header. The notebook uses a readable code where the design uses a numeric key (for example <code>model_code</code> for <code>model_id</code>).</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Design entity</th><th scope="col">File</th><th scope="col" className="num">Rows</th><th scope="col" className="num">Fields present</th><th scope="col">Missing from the file</th><th scope="col">Extra in the file</th></tr></thead>
          <tbody>{mirror.map((m) => (
            <tr key={m.entity}><td><code>{m.entity}</code></td><td><code>{m.file}</code></td><td className="num">{m.rows.toLocaleString("en-US")}</td><td className="num"><span className={m.matched === m.fields.length ? "tag ok" : "tag warn"}>{m.matched} of {m.fields.length}</span></td>
              <td>{m.fields.filter((f) => !f.column).map((f) => `${f.name}${f.required ? " (required)" : " (optional)"}`).join(", ") || "–"}</td><td>{m.extra.join(", ") || "–"}</td></tr>
          ))}</tbody>
        </table></div>
      </div>

      <div className="card">
        <h2>How it works, and what it leaves out</h2>
        <ul className="notes" style={{ color: "var(--ink)" }}>
          <li>The design is the proposed central database, version 0.1, copied into the project as <code>{ERD_FILE}</code> and parsed from that text. It counts {erd.relations.length} relationship lines; the design&apos;s own README says 115.</li>
          <li>What the prototype holds for each entity is written by hand, one line per entity, with the difference stated. A test fails if an entity has no line or names a file that does not exist.</li>
          <li>The sample tables follow an earlier star-schema workbook (names like <code>dim_vehicle</code>), not this design, which is why most business entities are &ldquo;Partly&rdquo;: the facts are there in a different shape.</li>
          <li>&ldquo;Not held&rdquo; is expected for a prototype: security, reporting and most of the pipeline area describe a running platform, not data.</li>
        </ul>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">In the concept, not on this screen</th><th scope="col">What it would need</th></tr></thead>
          <tbody>{LEFT_OUT.map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody>
        </table></div>
      </div>
    </>
  );
}
