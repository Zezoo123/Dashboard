import Link from "next/link";

const TABS = [["retention", "Retention and workshop", "/automotive/aftersales"], ["technicians", "Technician readiness", "/automotive/aftersales/technicians"]];

/** S07 has two views; these links switch between them. */
export default function AftersalesTabs({ current }: { current: "retention" | "technicians" }) {
  return (
    <nav className="tabs" aria-label="After-sales views">
      {TABS.map(([id, label, to]) => <Link key={id} href={to} aria-current={id === current ? "page" : undefined}>{label}</Link>)}
    </nav>
  );
}
