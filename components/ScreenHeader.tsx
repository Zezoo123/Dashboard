import Link from "next/link";
import { screenByPath } from "@/lib/screens";
import { nextSteps } from "@/lib/workflows";

/** Title band for a screen. The pill says whether the numbers are computed or illustrative. */
export default function ScreenHeader({ path, sub, title }: { path: string; sub: React.ReactNode; title?: string }) {
  const screen = screenByPath(path), steps = nextSteps(path);
  return (
    <header className="page-head">
      <div>
        <p className="eyebrow"><span>{screen?.area.short}{screen?.code ? ` · ${screen.code}` : ""}</span></p>
        <h1>{title ?? screen?.title}</h1>
        <p className="sub">{sub}</p>
        {steps.length ? <p className="next-steps"><span>Next step</span>{steps.map((s) => { const to = screenByPath(s.to); return (
          <Link key={s.to + s.action} href={s.q ? `${s.to}?q=${encodeURIComponent(s.q)}` : s.to}>{s.action}<small>{to ? ` · ${to.code || to.title}` : ""}</small></Link>
        ); })}</p> : null}
      </div>
      <span className={screen?.model ? "data-pill model" : screen?.real ? "data-pill real" : screen?.live ? "data-pill" : "data-pill concept"}><i aria-hidden="true" />{screen?.model ? "From the model run" : screen?.real ? "Data: Real public" : screen?.live ? "Data: Synthetic (Demo)" : "Concept: illustrative figures"}</span>
    </header>
  );
}
