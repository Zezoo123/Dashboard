// Every screen in the platform, in menu order. `live` screens are computed from data: the sample data, or, when `real`
// is also set, real public data (see lib/real.ts). `model` screens are read from the forecasting notebook's latest run
// (see lib/model.ts). The rest are concept screens with illustrative figures (lib/concepts.ts).
export type Screen = { code: string; title: string; path: string; live: boolean; real: boolean; model: boolean };
export type Area = { id: string; title: string; short: string; screens: Screen[] };

const s = (code: string, title: string, path: string, live = false, real = false, model = false): Screen => ({ code, title, path, live, real, model });

export const AREAS: Area[] = [
  { id: "group", title: "Executive & Enterprise Intelligence", short: "Executive", screens: [
    s("S01", "Group Executive Command Center", "/", true),
    s("S02", "KPI Drilldown & Performance Analysis", "/group/kpi-analysis", true),
    s("S03", "Executive AI Copilot", "/group/copilot", true),
    s("S45", "KPI Explorer", "/group/kpi-explorer", true),
  ] },
  { id: "automotive", title: "Automotive Operations & Intelligence", short: "Automotive", screens: [
    s("S04", "Automotive Executive Dashboard", "/automotive", true),
    s("S05", "Vehicle Sales Forecasting", "/automotive/forecast", true),
    s("S06", "Vehicle Inventory Intelligence", "/automotive/inventory", true),
    s("S07", "After-sales & Workshop", "/automotive/aftersales", true),
    s("S08", "Spare Parts Intelligence", "/automotive/parts", true),
    s("S09", "Warranty Intelligence", "/automotive/warranty", true),
    s("S10", "Automotive Customer 360°", "/automotive/customers", true),
    s("S46", "Sales Pipeline Intelligence", "/automotive/sales-pipeline"),
    s("", "Price History", "/automotive/pricing", true),
    s("", "Qatar Fleet & Market", "/automotive/fleet", true, true),
  ] },
  { id: "hospitality", title: "Hospitality Operations & Intelligence", short: "Hospitality", screens: [
    s("S11", "Hospitality Executive Dashboard", "/hospitality/overview", true, true),
    s("S12", "Revenue & Occupancy Forecasting", "/hospitality/forecast", true, true),
    s("S13", "Guest 360°", "/hospitality/guests"),
    s("S14", "Food & Beverage Intelligence", "/hospitality/food-beverage"),
    s("S15", "Property Asset Intelligence", "/hospitality/assets"),
    s("S47", "Hospitality Revenue & Finance", "/hospitality/finance"),
  ] },
  { id: "risk", title: "Risk, Events & Scenario Planning", short: "Risk & scenarios", screens: [
    s("S16", "Global Event Monitoring", "/risk/events", true, true, true),
    s("S17", "Business Exposure Dashboard", "/risk/exposure", true, true, true),
    s("S18", "Event Impact Analysis", "/risk/impact", true, true, true),
    s("S48", "Predictive Insights & Forecasting", "/risk/insights"),
    s("S19", "Risk Mitigation Tracker", "/risk/mitigation"),
    s("S20", "Predictive Analytics", "/risk/predictive", true, false, true),
    s("S21", "What-if Scenario & Monte Carlo Simulation", "/risk/scenarios", true, false, true),
    s("S22", "Forecast Assumptions & Sensitivity Analysis", "/risk/sensitivity", true, false, true),
  ] },
  { id: "data", title: "Data Engineering & Governance", short: "Data engineering", screens: [
    s("S23", "Data Engineering Control Center", "/data/control-center", true, true, true),
    s("S24", "Interactive Data Lineage & Pipeline Visualization", "/data/lineage", true, true, true),
    s("S25", "Data Quality & Anomaly Monitoring", "/data/quality", true, true),
    s("S26", "Enterprise Data Catalog & Data Source Explorer", "/data/catalog", true, true),
    s("S27", "FinOps", "/data/finops"),
  ] },
  { id: "mlops", title: "Machine Learning & AI Operations", short: "MLOps", screens: [
    s("S28", "ML Model Registry", "/mlops/registry", true, false, true),
    s("S29", "Model Drift", "/mlops/drift", true, false, true),
    s("S30", "Feature Store", "/mlops/features", true, false, true),
    s("S31", "Explainable AI", "/mlops/explainability", true, false, true),
  ] },
  { id: "synthetic", title: "Synthetic Data & Knowledge Extraction", short: "Synthetic data", screens: [
    s("S36", "Web Data Acquisition & Knowledge Extraction", "/synthetic/web-data", true, true),
    s("S37", "Domain Modeling & Schema Explorer", "/synthetic/domain-model", true),
    s("S38", "Synthetic Data Generation Studio", "/synthetic/generation", true),
    s("S39", "External Event & Business Impact Simulation", "/synthetic/event-simulation", true, true, true),
    s("S40", "Synthetic Data Validation & Quality Intelligence", "/synthetic/validation", true, true),
  ] },
  { id: "reporting", title: "AI Reporting & Automation", short: "AI reporting", screens: [
    s("S41", "AI Conversational Reporting Assistant", "/reporting/assistant", true),
    s("S42", "Advanced Custom Report Builder", "/reporting/builder", true),
    s("S43", "Report Repository & Management", "/reporting/repository", true),
    s("S44", "AI Report Orchestrator & Scheduling", "/reporting/scheduling"),
  ] },
  { id: "admin", title: "Platform Administration & Security", short: "Administration", screens: [
    s("S32", "User Management", "/admin/users"),
    s("S33", "Security & Audit", "/admin/security"),
    s("S34", "Data Governance", "/admin/governance", true, true),
    s("S35", "System Configuration", "/admin/configuration", true, false, true),
  ] },
];

export const ALL_SCREENS = AREAS.flatMap((a) => a.screens.map((screen) => ({ ...screen, area: a })));
export const screenByPath = (path: string) => ALL_SCREENS.find((x) => x.path === path);
/** The screen a URL belongs to: the longest screen path that the URL starts with (so sub-tabs keep their parent lit). */
export function screenForUrl(pathname: string) {
  return ALL_SCREENS.filter((x) => x.path === "/" ? pathname === "/" : pathname === x.path || pathname.startsWith(x.path + "/"))
    .sort((a, b) => b.path.length - a.path.length)[0];
}
