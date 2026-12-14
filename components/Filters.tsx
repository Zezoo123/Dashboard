import Link from "next/link";
import { ALL } from "@/lib/metrics";
import { href } from "@/lib/params";

type Props = { path: string; brands: string[]; brand: string; months?: number };

/** A labelled group of link chips; the selected one carries aria-current so screen readers announce it. */
export function ChipGroup({ id, label, items }: { id: string; label: string; items: { key: string | number; text: string; href: string; on: boolean }[] }) {
  return (
    <div className="chips" role="group" aria-labelledby={id}>
      <span className="chip-label" id={id}>{label}</span>
      {items.map((i) => (
        <Link key={i.key} href={i.href} scroll={false} className={i.on ? "chip on" : "chip"} aria-current={i.on ? "true" : undefined}>{i.text}</Link>
      ))}
    </div>
  );
}

export default function Filters({ path, brands, brand, months }: Props) {
  const extra: Record<string, number> = months ? { months } : {};
  return (
    <div className="filters">
      <ChipGroup id="f-brand" label="Brand" items={[ALL, ...brands].map((b) => ({ key: b, text: b, href: href(path, { brand: b, ...extra }), on: b === brand }))} />
      {months ? (
        <ChipGroup id="f-period" label="Period" items={[3, 6, 12].map((m) => ({ key: m, text: `Last ${m} months`, href: href(path, { brand, months: m }), on: m === months }))} />
      ) : null}
    </div>
  );
}
