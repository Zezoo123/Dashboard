# Specification coverage

Checked on 14 December 2026 against the pack `Alfardan_40_Screen_Reconciliation_V2_DRAFT`
(Screen Registry, Menu Hierarchy, Route Mapping, Access Control, Cross-Screen Workflows, ten HTML mock-ups, 40 images).

The site has 50 screens: 39 built on data, 11 labelled mock-ups ("Concept: illustrative figures").
The pack numbers its screens differently from the site, so both numbers are given.

**Built** = computed from the sample data, real public data or the model run.
**Mock-up** = the screen exists and shows what it would answer, with hand-written figures labelled as illustrative.

## 1. Every pack screen and its match

| Pack | Pack title | Site screen | Site code | State |
|---|---|---|---|---|
| S01 | Executive Command Center | `/` Group Executive Command Center | S01 | Built |
| S02 | KPI Drilldown & Performance Analysis | `/group/kpi-analysis` | S02 | Built |
| S03 | AI Copilot & Decision Support | `/group/copilot` | S03 | Built |
| S04 | KPI Explorer | `/group/kpi-explorer` | S45 | Built (added in this check) |
| S05 | Automotive Executive Intelligence | `/automotive` | S04 | Built |
| S06 | Sales Intelligence (lead pipeline) | `/automotive/sales-pipeline` | S46 | Mock-up (added in this check): no lead or order records exist |
| S07 | After-sales Service Operations | `/automotive/aftersales` | S07 | Built |
| S08 | Spare Parts & Supply Chain Intelligence | `/automotive/parts` | S08 | Built |
| S09 | Warranty & Anomaly Detection | `/automotive/warranty` | S09 | Built |
| S10 | Automotive Customer 360 | `/automotive/customers` | S10 | Built |
| S11 | Hospitality Executive Dashboard | `/hospitality/overview` | S11 | Built on real public data (national market, not Alfardan's hotels) |
| S12 | Rooms & Occupancy Intelligence | `/hospitality/forecast` Revenue & Occupancy Forecasting | S12 | Built on real public data |
| S13 | Food & Beverage Intelligence | `/hospitality/food-beverage` | S14 | Mock-up |
| S14 | Property Asset & Predictive Maintenance | `/hospitality/assets` | S15 | Mock-up |
| S15 | Hospitality Revenue & Finance | `/hospitality/finance` | S47 | Mock-up (added in this check): needs Alfardan's hotel revenue and budget |
| S16 | Global Event Monitoring & Geospatial Risk | `/risk/events` | S16 | Built |
| S17 | Event Impact Assessment | `/risk/impact` | S18 | Built |
| S18 | Predictive Insights & Forecasting | `/risk/insights` | S48 | Mock-up (added in this check). The automotive part is built on `/risk/predictive` |
| S19 | Risk Mitigation & Business Resilience | `/risk/mitigation` | S19 | Mock-up |
| S20 | Advanced Predictive Analytics & Forecasting | `/risk/predictive` | S20 | Built from the model run |
| S21 | What-if Scenario & Monte Carlo Simulation | `/risk/scenarios` | S21 | Built |
| S22 | Forecast Assumptions & Sensitivity Analysis | `/risk/sensitivity` | S22 | Built |
| S23 | Data Engineering Control Center | `/data/control-center` | S23 | Built |
| S24 | Interactive Data Lineage & Pipeline Visualization | `/data/lineage` | S24 | Built |
| S25 | Data Quality & Anomaly Monitoring | `/data/quality` | S25 | Built |
| S26 | Enterprise Data Catalog & Data Source Explorer | `/data/catalog` | S26 | Built |
| S27 | Infrastructure Performance & FinOps | `/data/finops` | S27 | Mock-up: no infrastructure or cost data |
| S28 | ML Model Registry & Performance Dashboard | `/mlops/registry` | S28 | Built from the model run |
| S29 | Model Drift & Prediction Monitoring | `/mlops/drift` | S29 | Built |
| S30 | Feature Store & Feature Engineering Explorer | `/mlops/features` | S30 | Built |
| S31 | Explainable AI & Prediction Attribution | `/mlops/explainability` | S31 | Built |
| S32 | User Management & Role-Based Access Control | `/admin/users` | S32 | Mock-up: the prototype has no sign-in |
| S33 | Security & Audit Trail | `/admin/security` | S33 | Mock-up: no sign-in, so no access events |
| S34 | Data Governance & Access Approvals | `/admin/governance` | S34 | Built |
| S35 | System Configuration & Integration Management | `/admin/configuration` | S35 | Built |
| S36 | Web Data Acquisition & Knowledge Extraction | `/synthetic/web-data` | S36 | Built |
| S37 | AI Conversational Reporting Assistant | `/reporting/assistant` | S41 | Built (rule-based reader, not an AI model) |
| S38 | Advanced Custom Report Builder | `/reporting/builder` | S42 | Built |
| S39 | Report Repository & Management | `/reporting/repository` | S43 | Built |
| S40 | AI Report Orchestrator & Scheduling | `/reporting/scheduling` | S44 | Mock-up: needs a scheduler and a mail service |

Result: 40 of 40 pack screens have a site screen. 29 are built, 11 are labelled mock-ups.

## 2. Site screens that are not in the pack

These came from the earlier 40-screen design and were kept: Vehicle Sales Forecasting (S05), Vehicle Inventory (S06),
Price History, Qatar Fleet & Market, Guest 360° (S13, mock-up), Business Exposure (S17), and the synthetic data screens
Domain Model (S37), Generation Studio (S38), Event Simulation (S39), Validation (S40).

## 3. The nine menu groups

All nine pack menu groups exist in the side menu, in the pack's order, with AI Reporting & Automation as its own group.
The site uses longer names for some (for example "Risk, Events & Scenario Planning" for the pack's "Forecasting & Risk").

## 4. Screen-to-screen workflows

Each workflow in the pack is a "Next step" link under the title of the screen it starts on (`lib/workflows.ts`).

| Pack workflow | On the site |
|---|---|
| S01 to S22: Generate contextual report | "Generate report" on every executive, automotive, hospitality and risk screen. On the automotive screens it opens the assistant with a starting question for that screen |
| KPI Explorer: View drilldown | Link, and a button on each definition that opens the drilldown on that measure |
| Control Center: Inspect pipeline lineage | Link |
| Lineage: Inspect failed validation | Link to Data Quality |
| Catalog: Request dataset access | Link to Data Governance |
| Registry: Monitor deployed model | Link to Model Drift |
| Drift: Inspect affected features | Link to Feature Store |
| Registry: Explain prediction | Link to Explainable AI |
| Users: Review access events | Link between the two mock-ups |
| Web data: Publish validated dataset | Link to the Catalog |
| Assistant: Refine report | Link, and a button that carries the report into the builder |
| Assistant or Builder: Save report | Save form on both screens |
| Repository: Schedule report | Link to the scheduling mock-up |
| Scheduling: Open generated report | Link back to the Repository |

The pack also asks each link to carry a context key (for example `pipeline_id`). The reporting links carry the full
report definition. The others open the target screen without a pre-selected item.

## 5. What the pack asks for that the prototype does not do

| Requirement | State | Why |
|---|---|---|
| Access control: server-side role and business-unit scope, deny by default, on every screen | Not built | The prototype has no sign-in or users. Screens S32 and S33 show the intended design |
| Approval steps (dataset access, steward approval before publishing) | Shown, not enforced | Needs users and roles |
| Scheduling and sending reports | Mock-up | Needs a scheduler and a mail service |
| Group totals across divisions (revenue QAR 720M, forecast, variance) | Not shown | No Alfardan hotel, retail or real-estate figures are held, and none are invented |
| Hotel screens on Alfardan's own properties | Shown on the national market | Real public Qatar Tourism figures are used and labelled |
| The pack's route names (for example `/executive/kpi-explorer`) | Different addresses | The site kept its earlier addresses. Each pack screen is reachable from the menu |

## 6. Data labels

Every screen carries one of four labels in its header: Synthetic (demo), Real public, From the model run, or Concept: illustrative figures.
No Alfardan data is used anywhere, and there is no competitor price view.
