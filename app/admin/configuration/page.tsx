import Link from "next/link";
import { connectors, settings } from "@/lib/admin";
import { loadModel } from "@/lib/model";
import { loadReal } from "@/lib/real";
import { ALL_SCREENS } from "@/lib/screens";
import ScreenHeader from "@/components/ScreenHeader";
import Kpi from "@/components/Kpi";
import { Treemap } from "@/components/Viz";

const PATH = "/admin/configuration";
const LEFT_OUT = [
  ["Changing a setting from this screen", "A settings store and a sign-in. Here each value lives in the code beside the calculation, and changing it means editing that file."],
  ["Who agreed each setting, and when", "A change record. Nothing in the project records who chose a value."],
  ["Test connection buttons and stored credentials", "Systems that need a login. The only connections are public downloads that need none."],
  ["Connectors to the dealer and hotel systems", "Access to Alfardan systems. No Alfardan data is used."],
];

export default function Configuration() {
  const model = loadModel(), real = loadReal(), ss = settings(model), cs = connectors(model, real.fetched);
  const groups = [...new Set(ss.map((s) => s.group))], on = cs.filter((c) => c.state === "Connected");
  const screen = (code: string) => ALL_SCREENS.find((s) => s.code === code);
  // How many of the listed settings each screen depends on.
  const reach = [...new Set(ss.flatMap((s) => s.screens))].map((code) => ({ code, on: ss.filter((s) => s.screens.includes(code)) })).sort((a, b) => b.on.length - a.on.length || a.code.localeCompare(b.code));
  const links = reach.reduce((t, x) => t + x.on.length, 0);

  return (
    <>
      <ScreenHeader path={PATH} sub={<>Which settings do the calculations depend on, and what is the site connected to? Every value here is read from the code that uses it, so this page cannot disagree with the screens.</>} />

      <div className="kpis">
        <Kpi label="Settings listed" value={String(ss.length)} change={`In ${groups.length} groups`} tone="flat" note="Read from the code" />
        <Kpi label="Files they live in" value={String(new Set(ss.map((s) => s.where)).size)} change="One place per setting" tone="flat" />
        <Kpi label="Screens that depend on one" value={String(new Set(ss.flatMap((s) => s.screens)).size)} change={`Of ${ALL_SCREENS.length} screens`} tone="flat" />
        <Kpi label="Outside connections" value={`${on.length} of ${cs.length}`} change="Both public, no login" tone="flat" note="Dealer and hotel systems not connected" />
        <Kpi label="Stored passwords or keys" value="0" change="Nothing needs one" tone="good" />
      </div>

      <div className="card">
        <h2>Connections</h2>
        <p className="hint">The outside systems the project talks to. &ldquo;Last used&rdquo; is the date of the latest download.</p>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">System</th><th scope="col">Used for</th><th scope="col">Address</th><th scope="col">Login</th><th scope="col">Last used</th><th scope="col">State</th></tr></thead>
          <tbody>{cs.map((c) => (
            <tr key={c.name}><td>{c.name}<br /><span className="hint">{c.note}</span></td><td>{c.scope}</td><td>{c.address ? <code>{c.address.replace("https://www.", "")}</code> : "–"}</td><td>{c.credential}</td><td>{c.lastUsed ?? "–"}</td><td><span className={c.state === "Connected" ? "tag ok" : "tag"}>{c.state}</span></td></tr>
          ))}</tbody>
        </table></div>
      </div>

      {reach.length ? (
        <div className="card">
          <p className="eyebrow"><span>Treemap</span><span className="tag">Read from the code</span></p>
          <h2>Which screens lean most on these settings</h2>
          <p className="hint">Each tile is one screen; its area is the number of listed settings it depends on. Changing a setting matters most for the large tiles. Hover a tile to see which settings.</p>
          <Treemap height={280} items={reach.map((x) => ({ label: `${x.code} ${screen(x.code)?.title ?? ""}`.trim(), value: x.on.length, text: `${x.on.length} setting${x.on.length === 1 ? "" : "s"}`, note: x.on.map((s) => s.name).join(", ") }))}
            summary={`${reach.length} screens depend on at least one of the ${ss.length} settings, ${links} links in all. ${reach[0].code} depends on the most: ${reach[0].on.length}.`} />
        </div>
      ) : null}

      {groups.map((g) => (
        <div className="card" key={g}>
          <h2>{g}</h2>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Setting</th><th scope="col">Value now</th><th scope="col">What it means</th><th scope="col">Set in</th><th scope="col">Screens that depend on it</th></tr></thead>
            <tbody>{ss.filter((s) => s.group === g).map((s) => (
              <tr key={s.name}><td>{s.name}</td><td><strong>{s.value}</strong></td><td><span className="hint">{s.means}</span></td><td><code>{s.where}</code></td>
                <td>{s.screens.map((c, i) => { const x = screen(c); return <span key={c}>{i ? ", " : ""}{x ? <Link href={x.path} title={x.title}>{c}</Link> : c}</span>; })}</td></tr>
            ))}</tbody>
          </table></div>
        </div>
      ))}

      <div className="card">
        <h2>How it works, and what it leaves out</h2>
        <ul className="notes" style={{ color: "var(--ink)" }}>
          <li>Each value is imported from the file named in &ldquo;Set in&rdquo;. Change it there and both the calculation and this page change together.</li>
          <li>The meaning and the list of screens are written by hand. A test checks that every file and screen named exists.</li>
          <li>This is not every number in the code: it is the settings a business reader would want to question. Rules for the data are on <Link href="/data/quality">Data Quality (S25)</Link>; measure definitions are on the <Link href="/data/catalog">Data Catalog (S26)</Link>.</li>
        </ul>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">In the design, not on this screen</th><th scope="col">What it would need</th></tr></thead>
          <tbody>{LEFT_OUT.map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody>
        </table></div>
      </div>
    </>
  );
}
