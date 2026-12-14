import Link from "next/link";
import { governed, questions } from "@/lib/admin";
import { catalog } from "@/lib/catalog";
import { loadReal } from "@/lib/real";
import { href } from "@/lib/params";
import ScreenHeader from "@/components/ScreenHeader";
import Kpi from "@/components/Kpi";
import { Sankey } from "@/components/Viz";

const PATH = "/admin/governance";
const TONE: Record<string, string> = { Yes: "tag ok", Partly: "tag warn", No: "tag risk" };
const LEFT_OUT = [
  ["Access requests: pending, approved, denied", "Users and a sign-in. The prototype has neither, so there is nothing to request or approve."],
  ["An approval policy enforced by the system", "Roles and scopes per business unit. The rules below are followed by the project team, not enforced by software."],
  ["Retention periods and deletion dates", "A decision per data set by its owner. None has been made."],
  ["Consent records", "Real customers. There are none."],
];

export default function Governance() {
  const rows = governed(catalog(loadReal())), qs = questions(rows), pub = rows.filter((r) => r.origin === "Real public"), flagged = rows.filter((r) => r.issues.length);
  // Data sets by kind, then by sensitivity, then by whether a decision is still needed.
  const sens = (s: string) => (s === "Made-up personal reference" ? "Made-up references" : s === "Public" ? "Public totals" : s), DECIDE = "Decision needed", CLEAR = "Nothing flagged";
  const tally = (pairs: [string, string][]) => { const m = new Map<string, { from: string; to: string; value: number }>(); for (const [from, to] of pairs) { const k = `${from}|${to}`, x = m.get(k); if (x) x.value++; else m.set(k, { from, to, value: 1 }); } return [...m.values()]; };
  const flowA = tally(rows.map((r) => [r.origin, sens(r.sensitivity)])), flowB = tally(rows.map((r) => [sens(r.sensitivity), r.issues.length ? DECIDE : CLEAR]));
  const uniq = (xs: string[]) => [...new Set(xs)], sets = (v: number) => `${v} data set${v === 1 ? "" : "s"}`;

  return (
    <>
      <ScreenHeader path={PATH} sub={<>May this data be used, who owns it, and what is not yet decided? A register of what the project knows about each data set, and the governance questions it cannot answer.</>} />

      <div className="kpis">
        <Kpi label="Data sets" value={String(rows.length)} change={`${rows.length - pub.length} sample, ${pub.length} real public`} tone="flat" />
        <Kpi label="Public files with a licence" value={`${pub.filter((r) => r.licence !== "Not recorded").length} of ${pub.length}`} change={[...new Set(pub.map((r) => r.licence))].join(", ")} tone="good" note="Reuse allowed with credit" />
        <Kpi label="Real personal data held" value="None" change={`${rows.filter((r) => r.sensitivity === "Made-up personal reference").length} files hold made-up references`} tone="good" />
        <Kpi label="Need a decision before real data" value={String(flagged.length)} change="Would hold personal data if real" tone={flagged.length ? "bad" : "good"} />
        <Kpi label="Questions with no answer" value={`${qs.filter((q) => q.state === "No").length} of ${qs.length}`} change="Retention, consent, access" tone="bad" />
      </div>

      <div className="card">
        <h2>Governance questions</h2>
        <p className="hint">Whether anything in the project records an answer. &ldquo;No&rdquo; is not a fault in a prototype with no real data, but each must be settled before real data is loaded.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Question</th><th scope="col">Answered?</th><th scope="col">What the project has</th></tr></thead>
          <tbody>{qs.map((q) => <tr key={q.q}><td>{q.q}</td><td><span className={TONE[q.state]}>{q.state}</span></td><td>{q.detail}</td></tr>)}</tbody>
        </table></div>
      </div>

      <div className="card">
        <p className="eyebrow"><span>Flow chart</span><span className="tag">Sample and real public data</span></p>
        <h2>Which data sets carry a governance question</h2>
        <p className="hint">Left to right: all {rows.length} data sets by kind, then by how sensitive their content is, then by whether a decision is needed before real data is loaded. The width of a band is the number of data sets.</p>
        <Sankey height={260} columns={[uniq(rows.map((r) => r.origin)), uniq(rows.map((r) => sens(r.sensitivity))), uniq([...(flagged.length ? [DECIDE] : []), ...(flagged.length < rows.length ? [CLEAR] : [])])]}
          links={[...flowA, ...flowB].map((l) => ({ ...l, text: sets(l.value) }))}
          summary={`${rows.length} data sets: ${rows.length - pub.length} sample and ${pub.length} real public. ${flagged.length} need a decision before real data is loaded; ${rows.length - flagged.length} have nothing flagged.`} />
      </div>

      <div className="card">
        <h2>Register of data sets</h2>
        <p className="hint">Owner, licence and sensitivity come from the Data Catalog (S26). &ldquo;Fields about people&rdquo; lists columns whose names refer to a customer, an employee or an owner group.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Data set</th><th scope="col">Kind</th><th scope="col">Owner or publisher</th><th scope="col">Licence</th><th scope="col">Sensitivity</th><th scope="col">Fields about people</th><th scope="col">Period held</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.table}><td><Link href={href("/data/catalog", { asset: r.table })}><code>{r.file}</code></Link>{r.issues.map((i) => <span key={i}><br /><span className="tag warn">Decision needed</span> <span className="hint">{i}</span></span>)}</td>
              <td><span className="tag">{r.origin}</span></td><td>{r.owner}</td><td>{r.licence}</td><td>{r.sensitivity}</td><td>{r.personal.length ? <code>{r.personal.join(", ")}</code> : "–"}</td><td>{r.held}</td></tr>
          ))}</tbody>
        </table></div>
      </div>

      <div className="grid2">
        <div className="card">
          <h2>Rules the project follows today</h2>
          <ul className="notes" style={{ color: "var(--ink)" }}>
            <li>No Alfardan data is used anywhere. Dealership figures are generated; market and hotel figures are public.</li>
            <li>No competitor price view is built.</li>
            <li>Every screen says which kind of data it shows: sample, real public, or read from the model run.</li>
            <li>People in the sample are made-up references, never names.</li>
            <li>Public data is credited to its publisher on the screens that use it and in the catalog.</li>
          </ul>
          <p className="hint">These are kept by the project team. Nothing in the software enforces them.</p>
        </div>
        <div className="card">
          <h2>What it leaves out</h2>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">In the design, not on this screen</th><th scope="col">What it would need</th></tr></thead>
            <tbody>{LEFT_OUT.map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody>
          </table></div>
        </div>
      </div>
    </>
  );
}
