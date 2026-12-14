// Concept screens: what each screen outside the Automotive module would show once it is built.
// Every figure here is illustrative and typed in by hand. None is computed from data.
//
// Compact notation, to keep the concept screens readable in one file:
//   kpi    [label, value, change, tone]
//   line   series are [name, start, end, wobble]; twelve monthly points are drawn between start and end
//   bars   items are [label, value]
//   table  a column ending in ">" is right-aligned; a cell starting with "+", "!", "?" or "~" is a green, red, amber or grey tag
export type Tone = "good" | "bad" | "flat";
export type ConceptKpi = [label: string, value: string, change: string, tone: Tone];
export type ConceptChart =
  | { kind: "line"; title: string; hint: string; percent?: boolean; series: [name: string, start: number, end: number, wobble: number][] }
  | { kind: "bars"; title: string; hint: string; percent?: boolean; horizontal?: boolean; items: [label: string, value: number][] };
export type ConceptTable = { title: string; hint?: string; columns: string[]; rows: string[][] };
export type Concept = { sub: string; answers: string[]; kpis: ConceptKpi[]; charts: ConceptChart[]; tables: ConceptTable[] };

export const CONCEPTS: Record<string, Concept> = {
  // ---------- Pack screens with no data behind them yet (its S15 and S18) ----------
  "/hospitality/finance": {
    sub: "The hotel division's own revenue against its plan. Pack screen S15. It needs Alfardan's hotel revenue and budget, which the project does not hold: the hotel figures on the built screens are national totals from Qatar Tourism.",
    answers: ["Is hotel revenue ahead of or behind the forecast?", "By how much, in riyals and in percent?", "Which property explains the gap?"],
    kpis: [["Actual revenue", "QAR 300M", "Jun to Nov 2026", "flat"], ["Forecast", "QAR 290M", "Same period", "flat"], ["Variance", "+3.45%", "QAR 10M above forecast", "good"]],
    charts: [{ kind: "bars", title: "Revenue against forecast", hint: "QAR millions", items: [["Actual", 300], ["Forecast", 290]] }],
    tables: [{ title: "Hospitality financial overview", columns: ["Metric", "Actual>", "Forecast>", "Variance>"], rows: [["Revenue (QAR M)", "300", "290", "+10"], ["Revenue variance (%)", "3.45", "0.00", "+3.45 pts"]] }],
  },
  "/risk/insights": {
    sub: "Every forecast in one place: car sales, service demand, hotel occupancy and total revenue for the next six months. Pack screen S18. The automotive forecasts exist on Predictive Analytics (S20); this summary also needs hotel, retail and real-estate forecasts, which need those divisions' own data.",
    answers: ["What does each division expect over the next six months?", "How accurate have the forecasts been?", "What would a campaign add?"],
    kpis: [["Vehicle sales forecast", "3,420", "+14.8% on the previous 6 months", "good"], ["Service demand forecast", "8,950", "+12.6%", "good"], ["Hotel occupancy forecast", "78%", "+6.2 points", "good"], ["Forecast accuracy", "92.7%", "Last 90 days", "flat"]],
    charts: [
      { kind: "line", title: "Revenue forecast", hint: "QAR millions a month", series: [["Revenue", 105, 268, 1]] },
      { kind: "bars", title: "Demand forecast by business unit", hint: "Expected growth, percent", items: [["Automotive", 15.2], ["Retail", 13.5], ["Hospitality", 9.8], ["Real estate", 7.4], ["Other", 6.1]] },
    ],
    tables: [{ title: "Key predictions, next 6 months", columns: ["Area", "Prediction"], rows: [["Vehicle sales", "Expected to grow 14.8%"], ["Hotel occupancy", "To reach about 78%"], ["Service demand", "To increase 12.6%"], ["Total revenue", "QAR 1.46B, up 16.4%"]] }],
  },

  // ---------- Automotive: the pack's "Sales Intelligence" screen (its S06) ----------
  "/automotive/sales-pipeline": {
    sub: "The sales pipeline before a car is sold: enquiries, qualified leads and orders, kept apart from recognised revenue. Pack screen S06. It needs lead and order records from the showroom system, which the sample data does not have: it starts at the sale.",
    answers: ["How many enquiries are open, and how many are qualified?", "What share of qualified leads become orders, and how long does it take?", "Which brand or showroom loses the most leads, and at which stage?"],
    kpis: [["Open leads", "120", "Created enquiries", "flat"], ["Qualified leads", "80", "Meet the criteria", "flat"], ["Orders", "30", "Order recorded", "flat"], ["Qualified to order", "38%", "30 of 80", "flat"]],
    charts: [
      { kind: "bars", title: "Leads at each stage", hint: "Count of leads", items: [["Open leads", 120], ["Qualified", 80], ["Orders", 30]] },
      { kind: "line", title: "Orders by month", hint: "Count of orders", series: [["Orders", 4, 6, 1]] },
    ],
    tables: [{ title: "Stages", columns: ["Stage", "Count>", "Definition", "Next action"], rows: [
      ["Open leads", "120", "Created enquiries", "Qualify"], ["Qualified", "80", "Meets criteria", "Prepare offer"], ["Orders", "30", "Order recorded", "Review fulfilment"]] }],
  },

  // ---------- Hospitality ----------
  "/hospitality/guests": {
    sub: "One record per guest across stays, dining and spa, to see who returns and what they value. References would be pseudonymous, as on the Automotive customer screen.",
    answers: ["Who are the repeat guests and what brings them back?", "Which guests have stopped coming?", "Which Automotive customers are also hotel guests?"],
    kpis: [["Known guests", "184,000", "12% stayed more than once", "flat"], ["Return rate within 12 months", "34%", "Up 0.8 points", "good"], ["Spend per stay", "QAR 3,940", "Up 2.2%", "good"], ["Also an Automotive customer", "2,310", "Link not yet verified", "flat"]],
    charts: [
      { kind: "bars", title: "Guests by segment", hint: "Share of known guests", percent: true, items: [["Business", 0.36], ["Leisure, regional", 0.28], ["Leisure, long-haul", 0.17], ["Residents and dining", 0.13], ["Events", 0.06]] },
      { kind: "line", title: "Return rate by first-stay month", hint: "Guests who came back within 12 months", percent: true, series: [["Return rate", 0.31, 0.35, 0.02]] },
    ],
    tables: [{ title: "Segments", columns: ["Segment", "Guests>", "Stays per year>", "Spend per stay (QAR)>", "Return rate>", "Trend"], rows: [
      ["Business", "66,200", "2.4", "2,870", "46%", "+Rising"], ["Leisure, regional", "51,500", "1.3", "4,460", "31%", "~Flat"], ["Leisure, long-haul", "31,300", "1.1", "6,120", "12%", "~Flat"], ["Residents and dining", "23,900", "5.8", "640", "71%", "+Rising"], ["Events", "11,100", "1.0", "3,310", "9%", "!Falling"]] }],
  },
  "/hospitality/food-beverage": {
    sub: "Restaurants, bars and banqueting: covers, spend, cost and waste for each outlet.",
    answers: ["Which outlets make money and which only look busy?", "Where is food cost drifting above target?", "How much is wasted, and of what?"],
    kpis: [["Food and beverage revenue", "QAR 31m", "Last 3 months, up 5.1%", "good"], ["Covers", "212,000", "Up 3.4%", "good"], ["Food cost", "31.8%", "Target 30%", "bad"], ["Waste", "4.6% of purchases", "Down 0.5 points", "good"]],
    charts: [
      { kind: "line", title: "Food cost against target", hint: "Cost of food as a share of food revenue", percent: true, series: [["Food cost", 0.3, 0.318, 0.008], ["Target", 0.3, 0.3, 0]] },
      { kind: "bars", title: "Spend per cover by outlet", hint: "QAR", horizontal: true, items: [["Fine dining", 412], ["Rooftop lounge", 268], ["All-day dining", 174], ["Pool bar", 121], ["Lobby café", 64]] },
    ],
    tables: [{ title: "By outlet", columns: ["Outlet", "Covers>", "Revenue (QAR m)>", "Food cost>", "Margin>", "Status"], rows: [
      ["All-day dining", "88,400", "15.4", "33.9%", "18%", "!Cost above target"], ["Fine dining", "17,300", "7.1", "29.1%", "24%", "+Healthy"], ["Rooftop lounge", "21,800", "5.8", "24.6%", "31%", "+Healthy"], ["Lobby café", "62,100", "4.0", "27.2%", "22%", "+Healthy"], ["Pool bar", "22,400", "2.7", "30.8%", "15%", "?Watch"]] }],
  },
  "/hospitality/assets": {
    sub: "Buildings and equipment across the properties: condition, energy, maintenance and what needs replacing.",
    answers: ["Which equipment is likely to fail next?", "Where is energy use out of line?", "What capital spend is coming in the next three years?"],
    kpis: [["Assets tracked", "6,420", "Across 4 properties", "flat"], ["Planned against reactive work", "68% planned", "Up 4 points", "good"], ["Energy per occupied room", "71 kWh", "Down 3.2%", "good"], ["Replacement due in 12 months", "QAR 14m", "38 assets", "bad"]],
    charts: [
      { kind: "line", title: "Energy per occupied room", hint: "kWh, last 12 months", series: [["This year", 64, 78, 9], ["Last year", 67, 81, 9]] },
      { kind: "bars", title: "Open work orders by system", hint: "Count", horizontal: true, items: [["Cooling and ventilation", 142], ["Lifts", 37], ["Plumbing", 96], ["Kitchen equipment", 71], ["Fire and safety", 22]] },
    ],
    tables: [{ title: "Assets needing attention", columns: ["Asset", "Property", "Age (years)>", "Condition", "Next action", "Cost (QAR)>"], rows: [
      ["Chiller 2", "City hotel A", "14", "!Poor", "Replace in 2027", "3,800,000"], ["Guest lifts 1 to 4", "Resort B", "11", "?Fair", "Overhaul", "1,200,000"], ["Kitchen extraction", "Business hotel C", "9", "?Fair", "Service overdue", "85,000"], ["Pool plant", "Resort B", "7", "+Good", "Inspect in March", "12,000"]] }],
  },

  // ---------- Risk, events and scenarios ----------
  "/risk/mitigation": {
    sub: "Every action agreed in response to a risk: who owns it, when it is due, and whether it worked.",
    answers: ["Which actions are late?", "Did the actions we approved make a difference?", "Which risks still have no action?"],
    kpis: [["Open actions", "14", "3 overdue", "bad"], ["Approved last quarter", "7", "5 measured", "flat"], ["Measured as effective", "4 of 5", "One had no clear effect", "good"], ["Risks with no action", "2", "Both rated low", "flat"]],
    charts: [
      { kind: "bars", title: "Actions by status", hint: "Count", items: [["Proposed", 4], ["Approved", 6], ["In progress", 8], ["Done", 11], ["Overdue", 3]] },
      { kind: "line", title: "Actions closed per month", hint: "Last 12 months", series: [["Closed", 1, 4, 1.2]] },
    ],
    tables: [{ title: "Action tracker", columns: ["Action", "Risk", "Owner", "Due", "Status", "Measured effect"], rows: [
      ["Bring electric-model training forward for two teams", "Technician shortfall", "Training Academy", "15 Dec", "?In progress", "Gap closes 4 weeks earlier (expected)"], ["Service offer to cars leaving warranty in 90 days", "After-sales loss", "After-sales", "1 Dec", "!Overdue", "Not yet measured"],
      ["Hold slow-moving trims out of the next order", "Aged stock", "Sales planning", "20 Nov", "+Done", "Stock over 90 days down 12%"], ["Second supplier for brake parts", "Late parts", "Parts", "31 Jan", "~Approved", "Not yet measured"]] }],
  },
  // S20 Predictive Analytics is no longer a concept: it lists the forecasting model's real forecasts (app/risk/predictive).

  // ---------- Data engineering and governance ----------
  "/data/finops": {
    sub: "What the platform costs to run, by area, and where the money could be saved.",
    answers: ["What do we spend each month, and on what?", "Which job or model costs the most for what it gives?", "Will we stay inside budget?"],
    kpis: [["Spend this month", "QAR 41,200", "68% of budget with 9 days left", "good"], ["Forecast for the month", "QAR 58,900", "Budget QAR 60,000", "good"], ["Cost per 1,000 Copilot answers", "QAR 86", "Down 12%", "good"], ["Idle resources", "QAR 3,400 a month", "4 to switch off", "bad"]],
    charts: [
      { kind: "line", title: "Monthly spend against budget", hint: "QAR thousand", series: [["Spend", 38, 59, 4], ["Budget", 60, 60, 0]] },
      { kind: "bars", title: "Spend by area", hint: "QAR thousand this month", horizontal: true, items: [["Data storage and loads", 14.1], ["Model training", 9.8], ["Copilot and AI calls", 8.6], ["Dashboards", 5.2], ["Synthetic data runs", 3.5]] },
    ],
    tables: [{ title: "Saving opportunities", columns: ["Item", "Area", "Monthly cost (QAR)>", "Saving (QAR)>", "Action"], rows: [
      ["Test database left running", "Data storage", "1,900", "1,900", "!Switch off"], ["Nightly full reload of visits", "Data loads", "4,200", "2,600", "?Load changes only"], ["Model retrained daily", "Model training", "3,100", "2,200", "?Retrain weekly"], ["Unused dashboard copies", "Dashboards", "700", "700", "~Archive"]] }],
  },

  // ---------- MLOps ----------
  // The four MLOps screens are no longer concepts: they read the forecasting notebook's run (app/mlops/*, lib/model.ts).

  // ---------- Synthetic data and knowledge extraction ----------

  // ---------- AI reporting and automation (module 9 of the specification pack, numbered S37 to S40 there) ----------
  "/reporting/scheduling": {
    sub: "Set a saved report to run on a timetable and be sent to the right people, and see what was delivered and what failed. Pack screen S40. It needs a scheduler, a mail service and a list of recipients.",
    answers: ["Which reports run on a schedule, and when is the next one?", "Was the last run delivered to everyone?", "Who receives each report, and are they allowed to?"],
    kpis: [["Active schedules", "36", "Of 42 set up", "flat"], ["Delivered", "98.4%", "1,263 of 1,284 sends", "good"], ["Failed deliveries", "21", "1.6% of sends", "bad"], ["Recipients", "246", "Across all schedules", "flat"]],
    charts: [
      { kind: "bars", title: "Schedules by status", hint: "Count of schedules", items: [["Active", 36], ["Paused", 3], ["Completed", 2], ["Failed", 1]] },
      { kind: "line", title: "Share of sends delivered", hint: "By month", percent: true, series: [["Delivered", 0.97, 0.984, 0.006]] },
    ],
    tables: [{ title: "Recent runs", columns: ["Run at", "Report", "Recipients>", "Delivered>", "Status"], rows: [
      ["2 Dec 18:00", "Automotive revenue", "24", "24 of 24", "+Delivered"], ["1 Dec 18:00", "Executive performance summary", "12", "12 of 12", "+Delivered"], ["30 Nov 18:00", "Sales and service report", "18", "18 of 18", "+Delivered"], ["30 Nov 09:00", "Demand and revenue forecast", "2", "0 of 2", "!Failed"]] }],
  },

  // ---------- Administration and security ----------
  "/admin/users": {
    sub: "Who can sign in, what role they hold and which divisions they can see.",
    answers: ["Who has access to what?", "Who has not signed in for months?", "Does each manager see only their own division?"],
    kpis: [["Users", "48", "6 administrators", "flat"], ["Active in the last 30 days", "37", "77%", "flat"], ["Not signed in for 90 days", "5", "Review access", "bad"], ["With two-step sign-in", "44 of 48", "", "good"]],
    charts: [{ kind: "bars", title: "Users by role", hint: "Count", horizontal: true, items: [["Division manager", 14], ["Analyst", 12], ["Executive", 9], ["Workshop lead", 7], ["Administrator", 6]] }],
    tables: [{ title: "Roles", columns: ["Role", "Users>", "Sees", "Can approve actions", "Can export"], rows: [
      ["Executive", "9", "All divisions, Group view", "+Yes", "+Yes"], ["Division manager", "14", "Own division", "+Yes", "+Yes"], ["Analyst", "12", "Own division", "~No", "+Yes"], ["Workshop lead", "7", "Own centre, team-level workforce views only", "~No", "~No"], ["Administrator", "6", "Settings, no business data by default", "~No", "~No"]] }],
  },
  "/admin/security": {
    sub: "A record of who did what: sign-ins, exports, approvals and changes to settings.",
    answers: ["Who exported customer data, and when?", "Were there failed sign-in attempts?", "Who changed this setting?"],
    kpis: [["Events logged this week", "3,912", "", "flat"], ["Failed sign-ins", "14", "None repeated from one address", "flat"], ["Data exports", "9", "All by permitted roles", "good"], ["Open security findings", "1", "Shared account in one workshop", "bad"]],
    charts: [
      { kind: "line", title: "Sign-ins per week", hint: "Last 12 months, monthly average", series: [["Successful", 210, 286, 18], ["Failed", 9, 14, 4]] },
      { kind: "bars", title: "Events by kind", hint: "This week", horizontal: true, items: [["Screen viewed", 3410], ["Sign-in", 286], ["Copilot question", 168], ["Action approved", 21], ["Export", 9], ["Setting changed", 4]] },
    ],
    tables: [{ title: "Recent audit entries", columns: ["When", "User", "Event", "Detail", "Result"], rows: [
      ["Today 09:12", "U-0031", "Export", "Overdue customers, BMW, 40 rows", "+Allowed"], ["Today 08:47", "U-0007", "Action approved", "Bring electric-model training forward", "+Recorded"], ["Yesterday 17:20", "U-0044", "Sign-in", "Wrong password, 3 attempts", "?Locked for 15 minutes"], ["Yesterday 11:05", "U-0002", "Setting changed", "Warranty length kept at 36 months", "+Recorded"]] }],
  },
};
