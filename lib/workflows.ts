// Screen-to-screen steps the specification pack asks for (its Cross-Screen Workflows list), written against the
// site's own addresses. The screen header shows them as "Next step" links, so every workflow in the pack can be
// followed from the screen it starts on.
import { screenByPath } from "./screens";

export type Step = { to: string; action: string; q?: string };

const NEXT: Record<string, Step[]> = {
  "/group/kpi-explorer": [{ to: "/group/kpi-analysis", action: "View drilldown" }],
  "/data/control-center": [{ to: "/data/lineage", action: "Inspect pipeline lineage" }],
  "/data/lineage": [{ to: "/data/quality", action: "Inspect failed validation" }],
  "/data/catalog": [{ to: "/admin/governance", action: "Request dataset access" }],
  "/mlops/registry": [{ to: "/mlops/drift", action: "Monitor deployed model" }, { to: "/mlops/explainability", action: "Explain prediction" }],
  "/mlops/drift": [{ to: "/mlops/features", action: "Inspect affected features" }],
  "/risk/insights": [{ to: "/risk/predictive", action: "Open the computed forecasts" }],
  "/hospitality/finance": [{ to: "/hospitality/forecast", action: "Open the market forecast" }],
  "/admin/users": [{ to: "/admin/security", action: "Review access events" }],
  "/synthetic/web-data": [{ to: "/data/catalog", action: "Publish validated dataset" }],
  "/reporting/assistant": [{ to: "/reporting/builder", action: "Refine report" }, { to: "/reporting/repository", action: "Save generated report" }],
  "/reporting/builder": [{ to: "/reporting/repository", action: "Save report version" }],
  "/reporting/repository": [{ to: "/reporting/scheduling", action: "Schedule report" }],
  "/reporting/scheduling": [{ to: "/reporting/repository", action: "Open generated report" }],
};

/** A starting question for the Reporting Assistant from each screen it can report on (the sample automotive data). */
const REPORT_Q: Record<string, string> = {
  "/": "Sales revenue by month and brand, last 12 months",
  "/group/kpi-analysis": "Sales revenue by brand, last 12 months",
  "/group/kpi-explorer": "Sales revenue by month, last 12 months",
  "/automotive": "Sales revenue by month and brand, last 12 months",
  "/automotive/forecast": "Cars sold by month and brand, last 24 months",
  "/automotive/aftersales": "Service revenue by month and location, last 12 months",
  "/automotive/parts": "Fill rate by month and part category, last 12 months",
  "/automotive/warranty": "Share of visits under warranty by brand, last 12 months",
  "/automotive/customers": "Workshop visits by brand, last 12 months",
  "/automotive/pricing": "Average price by model, last 12 months",
  "/automotive/inventory": "Cars sold by model, last 6 months",
};
/** Menu areas where the pack puts a "Generate report" step on every screen. */
const REPORT_AREAS = new Set(["group", "automotive", "hospitality", "risk"]);

/** The next steps offered from a screen: its workflow links, then "Generate report" where the pack asks for one. */
export function nextSteps(path: string): Step[] {
  const screen = screenByPath(path), steps = [...(NEXT[path] ?? [])];
  if (screen && REPORT_AREAS.has(screen.area.id)) steps.push({ to: "/reporting/assistant", action: "Generate report", q: REPORT_Q[path] });
  return steps;
}
export const ALL_STEPS = NEXT;
