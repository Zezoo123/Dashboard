# Alfardan Intelligence: guide to every screen

Written 13 December 2026 and updated 14 December 2026 for the prototype in this repository. It covers all 50 screens: what each one does, how to
use it, and what data it is built on.

## Read this first

**Next-step links.** Under each screen's title is a row of "Next step" links. They are the screen-to-screen steps the
specification asks for, for example "Inspect pipeline lineage" on the Control Center or "Generate report" on every
business screen, which opens the Reporting Assistant with a question for that screen.


**How to open the site.** Start the development server and go to `http://localhost:3000`. The menu on the left
groups the screens into eight areas. Each screen shows its code (S01 to S48) above its title. The specification pack numbers some screens differently: `docs/spec-coverage.md` lists every pack screen beside its match on the site.

**How to tell what data a screen uses.** Every screen has a label at the top right, and a dot beside its name in the
menu. There are four kinds:

| Label on the screen | What it means | Where it comes from |
|---|---|---|
| **Data: Synthetic (Demo)** | Sample data. Made-up dealership records: cars sold, workshop visits, parts, stock, prices. | Written by `scripts/generate-data.mjs` into `data/*.csv`. 122,532 rows, fixed random seeds, so the files are the same every time. |
| **Data: Real public** | Real published figures for Qatar. | Downloaded from the Qatar Open Data portal (`data.gov.qa`) and one oil-price series from the US Federal Reserve. |
| **From the model run** | Forecasts and their test results. | Read from the forecasting notebook's latest run (`notebooks/forecasting.ipynb`, 9 December 2026). The model is trained on both the sample data and the real public data, and each forecast says which. |
| **Concept: illustrative figures** | A mock-up. The numbers are placeholders, not calculated from anything. | Typed into `lib/concepts.ts`. |

**About "web-scraped" data.** Nothing is scraped from web pages. The real data is downloaded through the open data
portal's official download service, under a licence (CC BY) that allows reuse with credit. The only things taken from
news websites are links: six dated events on the charts cite a news article. Screen S36 lists every download and every
cited article.

**The one file the site writes.** Reports saved from the Report Builder go into `data/reports/store.json` on the
machine running the site. Nothing else is ever written: the data tables are never changed by a click.

**What is not in the project.** No Alfardan data of any kind. No competitor prices. No real customers or staff:
people in the sample are made-up references.

**Common controls.** Most screens have a row of rounded buttons under the title (brand, period, measure and so on).
Click one to change what the whole page shows. Underlined names in tables are links to more detail. Hover over a chart
to read exact values.

**Where the screens stand.** 39 screens are built and calculated from data. 11 are still concept mock-ups because the
project holds no data for them (see the end of this guide).

---

## 1. Executive and enterprise intelligence

### S01 Group Executive Command Center (`/`)
- **What it does.** The whole Group on one page for the latest 12 months: automotive revenue with its forecast, the
  health of the automotive business, decisions waiting, and the state of the platform.
- **How to use it.** Start here. Read the headline cards, then follow the links into the area that needs attention.
- **Data.** Automotive: sample. Hospitality: real public figures for Qatar's five-star hotel market, shown as a
  benchmark and not as Alfardan's own results.

### S02 KPI Drilldown & Performance Analysis (`/group/kpi-analysis`)
- **What it does.** Takes one measure (for example automotive revenue or cars sold) and breaks it down: trend, by
  brand, by centre, and what moved it.
- **How to use it.** Pick a measure with the buttons at the top. Read the trend first, then the breakdowns to see
  which brand or centre explains a change.
- **Data.** Sample.

### S03 Executive AI Copilot (`/group/copilot`)
- **What it does.** Answers a question typed in plain words about the automotive business.
- **How to use it.** Type a question, or click one of the suggested questions.
- **Data.** Sample. The answers are scripted from the same calculations as the other screens. It is not connected to
  an AI model.

### S45 KPI Explorer (`/group/kpi-explorer`)
- **What it does.** Lists every measure the platform reports in one searchable table: what it means, how it is worked
  out, which files it reads, and its value now against a year earlier. It is screen S04 in the specification pack.
- **How to use it.** Search for a word such as "rate", or click a measure to read its full definition and its split by
  brand. "View drilldown" opens the same measure on S02. The second table lists the measures the Report Builder offers.
- **Data.** Automotive measures are sample. The three hotel measures are real public figures for the Qatar market.
  The screen also lists the five measures the design asks for that no data here can support.

---

## 2. Automotive operations and intelligence

All screens in this group use **sample data** unless stated, and most have a **Brand** filter (All, BMW, MINI, Land
Rover, Jaguar, Maserati, Ferrari, Aston Martin).

### S04 Automotive Executive Dashboard (`/automotive`)
- **What it does.** Revenue and its forecast, the revenue mix, service retention, cars sold per month, a service
  scorecard, what moved revenue, and a table by brand.
- **How to use it.** Choose a brand and a period. Changes are compared with the period before.

### S05 Vehicle Sales Forecasting (`/automotive/forecast`)
- **What it does.** New-car sales for the next 6 months, with the reasons behind the forecast, the six models that
  feed it, how accurate it would have been in the past, and a forecast by brand.
- **How to use it.** Choose a brand. Use the **Scenario** buttons (Model forecast, Disruption, Recovery) to lay an
  assumption over the forecast. Read "Would it have been right before?" before trusting the number.
- **Data.** Sample history; forecast from the model run.

### S06 Vehicle Inventory Intelligence (`/automotive/inventory`)
- **What it does.** Unsold cars by how long they have been in stock, where the money is tied up, days of supply by
  model, and the oldest cars.
- **How to use it.** Choose a brand. A car is "aged" after 90 days. Look at "Where the stock problem is" first.

### S07 After-sales & Workshop (`/automotive/aftersales`)
- **What it does.** Of the cars due a service, how many came back; how busy each centre is; a workshop-visit
  forecast; and a list of overdue customers to contact. A second tab covers technician readiness.
- **How to use it.** Switch between the two tabs at the top. Choose a brand. The overdue list is the action list.
- **Data.** Sample; the visit forecast is from the model run.

### S08 Spare Parts Intelligence (`/automotive/parts`)
- **What it does.** Parts requested against parts supplied: availability over time, by part category, by centre and
  by brand, with a forecast of parts requested.
- **How to use it.** Choose a brand and period. Low availability is a compliance risk in Qatar, so read the category
  and centre tables to find where the shortfall is.
- **Data.** Sample; the forecast is from the model run.

### S09 Warranty Intelligence (`/automotive/warranty`)
- **What it does.** Cars still inside the 36-month warranty, when they leave it, and which customers to contact
  before it ends.
- **How to use it.** Choose a brand. The "Customers to contact" list is the output.

### S10 Automotive Customer 360° (`/automotive/customers`)
- **What it does.** Every customer with their car, service history and spend, grouped by status (how long since the
  last visit).
- **How to use it.** Choose a brand, read the status mix, then use "Find a customer" to look one up.
- **Data.** Sample. Customer references are made up; no names or contact details exist.

### S46 Sales Pipeline Intelligence (`/automotive/sales-pipeline`)
- **Status.** Concept mock-up of enquiries, qualified leads and orders (pack screen S06). **Why.** The sample data
  starts at the sale, so there are no lead or order records.

### Price History (`/automotive/pricing`)
- **What it does.** List price for each model over time against the price customers actually paid, the discount, and
  the price changes.
- **How to use it.** Choose a brand, then a model. This compares Alfardan with its own past prices only; there is no
  competitor price view.

### Qatar Fleet & Market (`/automotive/fleet`)
- **What it does.** The real cars on Qatar's roads by make and model year, who owns them, Alfardan brands' share, and
  monthly car and parts imports with a 6-month forecast.
- **How to use it.** Read the shares, not the totals: the register extract covers 235,209 personally owned vehicles,
  not every vehicle.
- **Data.** Real public (Ministry of Interior, National Planning Council, customs data); forecasts from the model run.

---

## 3. Hospitality operations and intelligence

### S11 Hospitality Executive Dashboard (`/hospitality/overview`)
- **What it does.** Qatar's hotel market: revenue per available room since 2014, occupancy by class and by month,
  and rooms in the market.
- **How to use it.** Choose a segment (hotel class). Treat it as the benchmark Alfardan's hotels are measured against.
- **Data.** Real public (Qatar Tourism), to March 2025.

### S12 Revenue & Occupancy Forecasting (`/hospitality/forecast`)
- **What it does.** A 12-month forecast of room nights sold in Qatar's hotel market.
- **How to use it.** Choose a segment and read the month-by-month table. The method is a simple seasonal one, not the
  notebook's model.
- **Data.** Real public (Qatar Tourism).

### S13 Guest 360°, S14 Food & Beverage Intelligence, S15 Property Asset Intelligence, S47 Hospitality Revenue & Finance
- **Status.** Concept mock-ups. The figures are illustrative.
- **Why.** They need Alfardan's own guest, outlet, equipment and hotel revenue records. The project holds none.

---

## 4. Risk, events and scenario planning

### S16 Global Event Monitoring (`/risk/events`)
- **What it does.** A timeline of dated real-world events (the 2017 blockade, Covid, the World Cup, the 2026 regional
  war and others) with what each affects.
- **How to use it.** Filter by kind of event and by what it touches. Links lead to each event's measured effect on S18.
- **Data.** Event list written by hand from public knowledge and news articles; drawn against real public and sample
  series from the model run.

### S17 Business Exposure Dashboard (`/risk/exposure`)
- **What it does.** A grid of nine measures against five events showing which were hit and how hard, the revenue at
  risk by brand if an event recurred, and which measures move together.
- **How to use it.** Pick an event. Read the grid for the worst-hit measure, then the brand table for concentration.
- **Data.** Real public and sample, through the model run. Example: parts imports fell 52% during Covid.

### S18 Event Impact Analysis (`/risk/impact`)
- **What it does.** For one event, compares each measure with the same months a year earlier and says whether the
  gap is larger than the measure's usual swing.
- **How to use it.** Pick an event and a measure. "Clear effect" means more than twice the usual swing.
- **Data.** Real public and sample history.

### S48 Predictive Insights & Forecasting (`/risk/insights`)
- **Status.** Concept mock-up of every division's forecast on one page (pack screen S18). **Why.** The automotive
  forecasts are built on S20. The rest needs forecasts for hotels, retail and real estate, from those divisions' data.

### S19 Risk Mitigation Tracker (`/risk/mitigation`)
- **Status.** Concept mock-up. **Why.** It needs a register of agreed actions, owners and due dates. None exists.

### S20 Predictive Analytics (`/risk/predictive`)
- **What it does.** Every forecast the platform makes in one list: what it expects, how sure it is, and how accurate
  it has been.
- **How to use it.** Scan the list for low accuracy before relying on a forecast elsewhere.
- **Data.** From the model run (nine forecasts: six on sample data, three on real public data).

### S21 What-if Scenario & Monte Carlo Simulation (`/risk/scenarios`)
- **What it does.** Runs 10,000 possible futures for a forecast and shows the spread of outcomes and the effect of
  a what-if.
- **How to use it.** Pick a measure and a what-if, then read the range of outcomes and the chances listed below it.
- **Data.** From the model run; the simulation uses the model's own past errors.

### S22 Forecast Assumptions & Sensitivity Analysis (`/risk/sensitivity`)
- **What it does.** Shows how much automotive revenue changes when cars sold, price or workshop activity move, and
  what each would have to be to hit a target.
- **How to use it.** Choose the size of change to test, then read which assumption moves revenue most.
- **Data.** Sample, with the forecast from the model run.

---

## 5. Data engineering and governance

### S23 Data Engineering Control Center (`/data/control-center`)
- **What it does.** One page on the health of the data: how much is held, the five steps it goes through, and a
  short list of things needing attention.
- **How to use it.** Read the attention list (Act, Watch, Fine) and follow its links.
- **Data.** Counts of the project's own files (sample and real public) and the model run's log.

### S24 Interactive Data Lineage & Pipeline Visualization (`/data/lineage`)
- **What it does.** Traces a forecast or measure back to the files and publishers behind it, and forward to the
  screens that show it.
- **How to use it.** Pick a forecast or measure and read the diagram left to right. The "if an input fails" table
  shows what would break.
- **Data.** The project's own files and the model run.

### S25 Data Quality & Anomaly Monitoring (`/data/quality`)
- **What it does.** Runs written rules on every file (complete, unique, valid, consistent, up to date) and lists
  what fails.
- **How to use it.** Filter by kind of file and by dimension. Failing rules are at the top.
- **Data.** Sample and real public files. Overall quality is 99.92%.

### S26 Enterprise Data Catalog & Data Source Explorer (`/data/catalog`)
- **What it does.** Lists all 16 data files with their fields, publisher, licence, quality and the screens that use
  them, plus a glossary of measures.
- **How to use it.** Click a file to see its columns. Use it to answer "where does this number come from?".
- **Data.** Sample and real public files.

### S27 FinOps (`/data/finops`)
- **Status.** Concept mock-up. **Why.** It needs cloud bills and usage records. The prototype runs on one laptop.

---

## 6. Machine learning and AI operations

All four are **from the model run**.

### S28 ML Model Registry (`/mlops/registry`)
- **What it does.** Describes the forecasting model: what it is made of, when and on what it was trained, and how
  each forecast scored.
- **How to use it.** Read it as the model's identity card.

### S29 Model Drift (`/mlops/drift`)
- **What it does.** Checks whether each forecast is still as accurate as before and whether it leans high or low.
- **How to use it.** Read the drift checks table, then pick a forecast to see its miss over time.

### S30 Feature Store (`/mlops/features`)
- **What it does.** Lists the prepared inputs the model may use, where each comes from, and which forecasts use it.
- **How to use it.** Use it to check that no input uses information from the future.

### S31 Explainable AI (`/mlops/explainability`)
- **What it does.** Explains one forecast: what it is anchored to, which inputs push it up or down, and how far the
  six models agree.
- **How to use it.** Pick a forecast and read "In plain words" first.

---

## 7. Synthetic data and knowledge extraction

### S36 Web Data Acquisition & Knowledge Extraction (`/synthetic/web-data`)
- **What it does.** A register of everything taken from the web: 21 downloaded files with date, size and use, and
  15 dated facts with the article behind each.
- **How to use it.** Check the "Used" column for downloads nobody reads, and filter the facts to "No source" to see
  what still needs a citation.
- **Data.** Real public.

### S37 Domain Modeling & Schema Explorer (`/synthetic/domain-model`)
- **What it does.** Sets the prototype's tables beside the proposed central database (68 entities) and marks each
  entity as held, partly held, computed, or not held.
- **How to use it.** Pick an area of the design to see its entities and how the prototype differs.
- **Data.** The supplied database design (`docs/erd/`) and the project's sample tables. 32 of 68 entities have
  something behind them.

### S38 Synthetic Data Generation Studio (`/synthetic/generation`)
- **What it does.** Makes a batch of sample data with settings you choose, and shows it next to the data the site
  uses today. With the settings as written it reproduces all ten files exactly, which proves the sample can be rebuilt.
- **How to use it.** Pick a random draw, history length, market share, parts supply and how often customers return.
  Read the plain-words summary, compare the batch with the files, preview a table, or download it as CSV. Nothing is
  saved; the other screens keep reading the files on disk.
- **Data.** Sample, generated on the spot by the generator script.

### S39 External Event & Business Impact Simulation (`/synthetic/event-simulation`)
- **What it does.** Writes a made-up event of known size into a copy of the history and checks whether the event
  test on S18 would catch it.
- **How to use it.** Choose a measure, size, length and whether it arrives at once or gradually. Read "Would the
  screens catch it?" and the false-alarm count.
- **Data.** Real public and sample history; nothing is saved.

### S40 Synthetic Data Validation & Quality Intelligence (`/synthetic/validation`)
- **What it does.** Asks whether the sample data is believable: sound as data, plausible as a dealership, and how it
  compares with the real Qatar market.
- **How to use it.** Read the three verdicts in order. "Different" is expected in places: the sample is flatter
  through the year than the real market.
- **Data.** Sample compared with real public.

---

## 8. Platform administration and security

### S32 User Management, S33 Security & Audit
- **Status.** Concept mock-ups. **Why.** The prototype has no sign-in, so there are no users, roles or audit records.

### S34 Data Governance (`/admin/governance`)
- **What it does.** A register of each data set's owner, licence and personal content, and six governance questions
  with whether the project can answer them.
- **How to use it.** Read the questions table first; the "No" rows are what must be decided before real data is
  loaded. Three sample files are flagged because they would hold personal data if real.
- **Data.** Real public and sample, from the catalog.

### S35 System Configuration (`/admin/configuration`)
- **What it does.** Lists the 15 settings the calculations depend on (warranty period, aged-stock days, forecast
  horizon and so on) with their current values, and the outside systems the site connects to.
- **How to use it.** Look up a setting to see its value, where it is set, and which screens depend on it. Values
  cannot be changed from the screen.
- **Data.** Read from the code and the model run. Two public connections; no dealer or hotel system is connected.

---

## 9. AI reporting and automation

This is module 9 of the specification pack. The pack numbers these screens S37 to S40; the site had already used
those numbers for the synthetic-data screens, so here they are S41 to S44. All four work on the sample data.

### S41 AI Conversational Reporting Assistant (`/reporting/assistant`)
- **What it does.** Turns a question typed in plain words into a report: how it read the question, the main points, a
  chart and the exact figures. It matches known words; it is not an AI model.
- **How to use it.** Type a question or click an example, such as "sales revenue by brand for the last 6 months".
  Check "How I read your question" first. Use "Ask next" to change one thing, or save, download or refine the report.
- **Data.** Sample (car sales, workshop visits, parts requests).

### S42 Advanced Custom Report Builder (`/reporting/builder`)
- **What it does.** Builds a report by hand in five steps: data set, filters, measure, layout, then preview.
- **How to use it.** Start from an example or pick each choice in turn. Read the chart and the exact table, then save
  it to the repository under a name, or download the CSV. The page address reopens the same report.
- **Data.** Sample (car sales, workshop visits, parts requests).

### S43 Report Repository & Management (`/reporting/repository`)
- **What it does.** Keeps stored reports: a list, the details of one, its versions, and a log of every save, download
  and delete.
- **How to use it.** Click a report to see its details and versions. Open it in the builder, download it, or delete it.
  Five starter reports are always there; saving the same name again in the builder adds a version.
- **Data.** Sample for the figures; the list of saved reports is written by the site on this machine.

### S44 AI Report Orchestrator & Scheduling (`/reporting/scheduling`)
- **Status.** Concept mock-up. **Why.** Nothing in the prototype runs on a timetable or sends email, and there are no
  recipients without a sign-in.

---

## Summary table

| Code | Screen | Data | Status |
|---|---|---|---|
| S01 | Group Executive Command Center | Sample + real public | Built |
| S02 | KPI Drilldown & Performance Analysis | Sample | Built |
| S03 | Executive AI Copilot | Sample (scripted answers) | Built |
| S04 | Automotive Executive Dashboard | Sample | Built |
| S05 | Vehicle Sales Forecasting | Sample + model run | Built |
| S06 | Vehicle Inventory Intelligence | Sample | Built |
| S07 | After-sales & Workshop | Sample + model run | Built |
| S08 | Spare Parts Intelligence | Sample + model run | Built |
| S09 | Warranty Intelligence | Sample | Built |
| S10 | Automotive Customer 360° | Sample | Built |
| – | Price History | Sample | Built |
| – | Qatar Fleet & Market | Real public + model run | Built |
| S11 | Hospitality Executive Dashboard | Real public | Built |
| S12 | Revenue & Occupancy Forecasting | Real public | Built |
| S13 | Guest 360° | Illustrative | Concept |
| S14 | Food & Beverage Intelligence | Illustrative | Concept |
| S15 | Property Asset Intelligence | Illustrative | Concept |
| S16 | Global Event Monitoring | Real public + sample, hand-kept event list | Built |
| S17 | Business Exposure Dashboard | Real public + sample | Built |
| S18 | Event Impact Analysis | Real public + sample | Built |
| S19 | Risk Mitigation Tracker | Illustrative | Concept |
| S20 | Predictive Analytics | Model run | Built |
| S21 | What-if Scenario & Monte Carlo | Model run | Built |
| S22 | Forecast Assumptions & Sensitivity | Sample + model run | Built |
| S23 | Data Engineering Control Center | Sample + real public | Built |
| S24 | Data Lineage | Sample + real public | Built |
| S25 | Data Quality | Sample + real public | Built |
| S26 | Data Catalog | Sample + real public | Built |
| S27 | FinOps | Illustrative | Concept |
| S28 | ML Model Registry | Model run | Built |
| S29 | Model Drift | Model run | Built |
| S30 | Feature Store | Model run | Built |
| S31 | Explainable AI | Model run | Built |
| S32 | User Management | Illustrative | Concept |
| S33 | Security & Audit | Illustrative | Concept |
| S34 | Data Governance | Sample + real public | Built |
| S35 | System Configuration | Code settings + model run | Built |
| S36 | Web Data Acquisition | Real public | Built |
| S37 | Domain Modeling & Schema Explorer | Design file + sample | Built |
| S38 | Synthetic Data Generation Studio | Sample, generated on screen | Built |
| S39 | Event & Business Impact Simulation | Real public + sample | Built |
| S40 | Synthetic Data Validation | Sample vs real public | Built |
| S41 | AI Conversational Reporting Assistant | Sample | Built |
| S42 | Advanced Custom Report Builder | Sample | Built |
| S43 | Report Repository & Management | Sample + reports saved here | Built |
| S44 | AI Report Orchestrator & Scheduling | Illustrative | Concept |
| S45 | KPI Explorer | Sample + real public | Built |
| S46 | Sales Pipeline Intelligence | Illustrative | Concept |
| S47 | Hospitality Revenue & Finance | Illustrative | Concept |
| S48 | Predictive Insights & Forecasting | Illustrative | Concept |

## The eleven screens still to build, and what each needs

| Screen | Needs |
|---|---|
| S13 Guest 360° | Guest and stay records from the hotels |
| S14 Food & Beverage | Covers, spend, cost and waste per outlet |
| S15 Property Asset | An equipment register with condition, energy and maintenance |
| S19 Risk Mitigation | A register of agreed actions with owners and due dates |
| S27 FinOps | Platform cost and usage records |
| S32 User Management | A sign-in with users and roles |
| S33 Security & Audit | A log of sign-ins, exports and changes |
| S44 Report Scheduling | A scheduler, a mail service and a list of recipients |
| S46 Sales Pipeline | Lead and order records from the showroom system |
| S47 Hospitality Revenue & Finance | Alfardan's hotel revenue and budget |
| S48 Predictive Insights | Forecasts for hotels, retail and real estate |

## Advanced charts added on 14 December 2026

Every built screen except the Executive AI Copilot now carries one or two charts beyond lines and bars, 56 in all.
Each is computed from data the screen already used, shows exact values on hover, and has a one-line note on how to read it.

| Chart | What it is for | Examples |
|---|---|---|
| Bridge (waterfall) | How one total became another, step by step | S01 why revenue changed; S12 revenue per room; S17 forecast after an event; S22 base case to low and high case; S31 from an average month to the forecast |
| Treemap | What a whole is made of | S01 revenue by model; S08 parts demand; S09 warranty work; S23 and S36 rows by file; S37 fields by area; S38 rows by table |
| Flow (Sankey) | Where a quantity goes from stage to stage | S04 brand to body type to centre; S06 stock by place and state; S16 events by kind and treatment; S24 rows from supplier to use; S34 data sets to decisions |
| Small multiples | The same trend for many groups, side by side | S02 per brand; S04 cars sold per brand; S11 occupancy per hotel class; reports split by a field (S41 to S43) |
| Dumbbell | Two values per row and the gap between them | S02 and S45 now against a year earlier; S05 forecast against last year; S20 and S28 model against the simple rule; S29 earlier against later; S40 real against sample brand mix |
| Box plot | The spread of many values, not only the average | S05 and S20 forecast misses; S06 days in stock; S07 service bills; S10 spend per customer; S21 simulated outcomes; S29 monthly misses; S39 measured effects; price discounts; fleet age |
| Funnel | How many are left at each stage | S07 sold, due a service, came back; S09 cars leaving warranty |
| Heat table | A rate or count across two dimensions | S08 availability by category and month; S25 checks by file; S26 field types; S28 model by measure; S30 inputs by forecast; S40 brand by setting |

The components are in `components/Viz.tsx`. None uses two vertical scales, and none uses a pie.

## How this was checked

- All 50 screens were loaded on 14 December 2026: every one returned a page, and none showed a broken value.
- The project's 140 automated tests pass. They check the calculations, not the look of the screens.
- Each built screen was compared with its design image from the specification pack where one exists. What a design
  shows but the data cannot support is listed at the bottom of that screen under "what it leaves out".
- More detail on 20 of the screens, with worked examples, is in `docs/screen-notes.md`.
