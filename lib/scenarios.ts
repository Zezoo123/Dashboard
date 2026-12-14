// Scenarios are assumptions laid over the model's forecast, not something the model predicts.
// `factor(h)` multiplies the forecast for month h (0 = the first month ahead).
export type Scenario = "baseline" | "disruption" | "recovery";
export const SCENARIOS: Record<Scenario, { label: string; note: string; factor: (h: number) => number }> = {
  baseline: { label: "Model forecast", note: "The model's forecast, with nothing added.", factor: () => 1 },
  disruption: { label: "Disruption", note: "An assumption laid over the model: the figure falls to 18% below its forecast within three months and stays there.", factor: (h) => (h < 3 ? 1 - 0.06 * (h + 1) : 0.82) },
  recovery: { label: "Recovery", note: "An assumption laid over the model: demand builds steadily to 5% above its forecast by month six.", factor: (h) => 1 + (0.05 * (h + 1)) / 6 },
};
export const SCENARIO_KEYS = Object.keys(SCENARIOS) as Scenario[];
