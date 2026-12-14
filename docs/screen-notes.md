# Screen notes

A running record of every screen that has been built from the design pack: what it is for, what happens on it, where its
figures come from, and what the design shows that was left out. One entry is added each time a screen is built. The final
screen-by-screen document is to be written from this file.

Figures quoted are from the model run of 9 December 2026 and the sample data ending November 2026; they change when the
notebook is run again.

---

## S02 KPI Drilldown & Performance Analysis

- **Route:** `/group/kpi-analysis` · **Menu:** Executive & Enterprise Intelligence · **Design:** pack `screens/M01/S02.png`
- **Code:** `lib/kpi.ts` (calculations, 4 tests), `app/group/kpi-analysis/page.tsx`
- **Data:** sample automotive data; real Qatar hotel market figures (to March 2025); forecasting model run

**Summary.** Takes any headline measure and shows where its change against a year earlier came from.

**Purpose.** The command center (S01) shows the numbers. This screen answers "this figure changed: which brand or segment
caused it, when, and why?"

**What happens on it**

1. **Filters.** Ten measures (automotive revenue, cars sold, after-sales revenue, service retention, parts availability,
   market share, repeat repairs; hotel occupancy, revenue per available room, average daily rate) and a period of 3, 6 or
   12 months. Every comparison is with the same months a year earlier, which keeps Ramadan and seasonal swings out.
2. **Five headline cards** with sparklines: revenue, cars sold, after-sales revenue, service retention, hotel occupancy.
3. **Selected measure.** The figure, its definition, the screen that owns it, and sentences built from the numbers.
4. **Month by month.** This period beside the same months a year earlier, so the reader sees when the gap opened.
5. **Drilldown by brand** (by hotel class for hotel measures). For amounts, each brand's contribution in points; the column
   adds up exactly to the total change. For rates, brands are compared, not added.
6. **What moved it, by brand.** The contributions as bars (amount measures only).
7. **Why revenue changed** (revenue only). Three causes that add up to the change: number of cars sold, average price per
   car, workshop income.
8. **All measures against a year earlier.** One table; each row links to its drilldown and to its owner screen.
9. **Next 6 months.** The model's forecast for five measures with likely range, typical miss and a link to its explanation.
10. **In the design, not on this screen yet.** The measures left out and what each would need.

**Example reading (12 months to Nov 2026).** Revenue QAR 2.19bn, down 13.1%. BMW −6.5 pts and Land Rover −3.4 pts. Causes:
cars sold −14.8 pts, price +1.6 pts, workshop +0.2 pts, so the fall is volume, not discounting.

**Left out of the design, and why.** EBITDA, net profit, operating cost ratio, hospitality revenue, group revenue, customer
growth: no data. "AI-generated factors" replaced by sentences computed from the figures. Hotel figures are the national
market, not Alfardan's hotels.

---

## S16 Global Event Monitoring

- **Route:** `/risk/events` · **Menu:** Risk, Events & Scenario Planning · **Design:** pack `screens/M04/S16.png`
  ("Global Event Monitoring & Geospatial Risk")
- **Code:** `lib/events.ts` (the register; each event now has a kind), `lib/monitor.ts` (calculations, 4 tests),
  `app/risk/events/page.tsx`, timeline styles in `app/globals.css`
- **Data:** the hand-kept register of 22 dated public events (June 2017 to March 2027, 6 with a linked source); the
  model run's event list; measured effects from S18

**Summary.** The register of every dated event the site knows about: its kind, status, role in the forecast and measured effect.

**Purpose.** It is the starting point of the risk menu. It answers "what has happened and what is coming that could move
sales or bookings, which division does it touch, and does the forecast already account for it?" It is a register kept
by hand, not a live feed.

**What happens on it**

1. **Filters.** Touches (all, automotive, hospitality) and kind (conflict and security, health, sport and exhibitions,
   rules and policy, market reports, calendar).
2. **Five headline cards.** Events on record; active now; inside the six-month forecast window; began in the last 12
   months; events with a clear measured effect out of those old enough to test.
3. **Timeline.** One lane per kind, 2017 to 2027, bar length = duration, a dashed line where the forecast starts,
   outlined bars under way. It stands in for the design's world map.
4. **Now and next.** Events under way or inside the forecast window, and how the forecast deals with each.
5. **Events by kind** (shares) and **events per year** (stacked by kind).
6. **Severity, measured afterwards.** For the five events on the model's list, how many measures moved clearly and the
   largest, each linking to S18.
7. **Event register.** Every event, newest first: when, what, kind, divisions touched, status, role in the forecast
   (shock months set aside / planned-event input / Ramadan input / chart marker only) with the model's months, measured
   effect, and source link.
8. **Method and what is left out.**

**Example reading (as of December 2026).** 22 events; 1 active (FIFA U-17 World Cup and Qatar Grand Prix); 2 in the
forecast window (that one and Ramadan from about 8 February 2027, which is a model input); 7 began in the last 12 months,
2 of them conflict and security; all 5 tested events had at least one clear effect, the 2026 war on 2 of 6 measures.

**Left out of the design, and why.** Live 48-hour feed and counts (no news source is read); world map and countries
affected (every event is in Qatar or the Gulf); risk index out of 100 and its forecast (no agreed scoring); QAR impact per
event (no Alfardan revenue); supply-chain disruption levels and recovery days (no supplier records); AI recommended
actions. **Limits:** the register is short and hand-kept, so earlier years look quieter than they were; kinds are assigned
by hand.

---

## S18 Event Impact Analysis

- **Route:** `/risk/impact` · **Menu:** Risk, Events & Scenario Planning · **Design:** pack `screens/M04/S17.png`
  ("Event Impact Assessment"; the pack numbers it S17, the site S18)
- **Code:** `lib/impact.ts` (calculations, 5 tests), `ImpactChart` in `components/SimCharts.tsx`, `app/risk/impact/page.tsx`
- **Data:** real published Qatar figures (car and parts imports to February 2026, hotel market to March 2025); sample
  dealership data (from December 2020); the event list and revenue forecast from the model run

**Summary.** Picks a past event and measures what it did to each measure, against the same months the year before.

**Purpose.** The forecast screens mark events on their charts. This screen answers "how big was the effect of that event,
on what, was it bigger than ordinary noise, and how long until things were back to normal?"

**What happens on it**

1. **Filters.** Event (Gulf blockade 2017, Covid-19 2020 to 2021, World Cup 2022, the 2025 rule allowing personal car
   imports, the 2026 regional war) and measure (cars imported, premium-country car imports, parts imported, hotel
   occupancy, room nights, revenue per available room; sample cars sold, revenue, workshop visits).
2. **The no-event estimate.** For each month of the event, the same calendar month in the year before the event began.
   No trend is carried forward, because a one-year trend swung too widely on these series.
3. **The usual swing.** The same comparison on every stretch of the same length with no event in it; the middle result.
   A difference more than twice the usual swing is called a clear effect, otherwise "within the usual swing".
4. **Headline cards.** The event, then the difference for up to four measures with their verdict and data source.
5. **In plain words.** What the event was, which measures moved clearly, the selected measure, what cannot be measured.
6. **Chart.** Actual against the estimate from six months before to twelve after, with the event shaded.
7. **The reading.** Estimate, actual, difference, usual swing, verdict, how the year before compared with the year before
   that, months of the event the data covers, and months until back at the estimate.
8. **Effect by measure.** One row per measure for the event.
9. **The measure across every event.** Compares the events with each other.
10. **Cars sold by brand** (sample data, only for events inside the sample period).
11. **If an event of this size hit the next six months.** A clear, fully covered difference applied to the model's
    automotive revenue forecast for as many months as the event lasted. This is the design's "estimated downside" table,
    with a measured loss in place of an assumed 2%.
12. **Method and what is left out.**

**Example readings.** Covid: parts imports −52.4% and hotel room nights −6.3% were clear; car imports −27.9% was inside
their usual swing (±15.4% over 16 months). World Cup: revenue per available room +272.9% (QAR 1,142 against QAR 306);
occupancy fell 12.2 points. 2026 war on the sample dealership: cars sold −16.3%, revenue −13.4%, not recovered within
five months; applied to the forecast that is −QAR 123m to −QAR 150m over five months.

**Left out of the design, and why.** Hospitality business-unit revenue (no Alfardan hotel revenue); the "generate report"
button. **Limits stated on the screen:** monthly import figures are lumpy, so many differences are inside the usual swing;
if the year before was already rising or falling, part of the difference is that trend; the 2026 war cannot yet be
measured on the real data, which ends before or just as it began; dealership effects are sample data.

---

## S21 What-if Scenario & Monte Carlo Simulation

- **Route:** `/risk/scenarios` · **Menu:** Risk, Events & Scenario Planning · **Design:** pack `screens/M04/S21.png`
- **Code:** `lib/montecarlo.ts` (simulation, 6 tests), `lib/scenarios.ts` (what-ifs, shared with S05),
  `components/SimCharts.tsx`, `app/risk/scenarios/page.tsx`
- **Data:** forecasting model run only (forecast, tested 80% range and replayed past forecasts)

**Summary.** Replays the next six months 10,000 times to show the spread of possible totals and the chance of meeting a target.

**Purpose.** A forecast gives one figure per month with a range. A range per month does not say what the six-month total
could be, because months tend to go wrong together. This screen answers "what could the total turn out to be, and what are
the odds of hitting a target?"

**What happens on it**

1. **Filters.** Measure (automotive revenue, cars sold, service revenue, workshop visits) and what-if (model forecast,
   Disruption: 18% below forecast within three months; Recovery: building to 5% above by month six).
2. **The simulation.** In each of 10,000 runs every month gets an error the size the model made when tested: partly one
   shared draw for the whole run, partly a separate draw per month. The months are added up and the totals sorted.
3. **Five headline cards.** Expected total, P10 (1 run in 10 below), P50 (middle), P90 (1 run in 10 above), chance of ending
   below the same months last year.
4. **In plain words.** The result as sentences, including why the simulated range is narrower than adding up monthly ranges.
5. **How the runs ended.** Histogram of totals with P10/P50/P90 marked; grey bars are below last year.
6. **Chance of ending at or below a total.** The same runs as a cumulative curve.
7. **Chance of meeting a target.** Three gauges: 90% of last year, matching last year, 10% above.
8. **Key statistics.** Mean, percentiles, standard deviation, the forecast total, last year.
9. **Month by month.** Last 12 months and the simulated band ahead, with real-world events marked.
10. **What-if comparison.** The simulation under all three assumptions.
11. **Why months going wrong together matters.** The link between errors one and three months ahead, measured from the
    replay (0.55 for revenue), and how the total widens as the link strengthens.
12. **Inputs and method.** Forecast, range and typical error per month; the four steps; the limits.

**Example reading (revenue, Dec 2026 to May 2027).** Middle QAR 1.11bn; eight runs in ten between QAR 933m and QAR 1.33bn;
43% chance of ending below last year; targets met in 83%, 57% and 30% of runs. Cars sold under Disruption: chance of
matching last year falls from 60% to 20%.

**Left out of the design, and why.** Sliders for selling price, cost inflation, hotel occupancy with assumed ranges: nothing
in the data sets those ranges. Profit and EBITDA: no cost data. **Limits stated on the screen:** the 80% range held about
70% of the time in testing, so the true spread may be a little wider; unplanned shocks are not in the errors; draws are
fixed so figures repeat until the notebook is rerun.

---

## S22 Forecast Assumptions & Sensitivity Analysis

- **Route:** `/risk/sensitivity` · **Menu:** Risk, Events & Scenario Planning · **Design:** pack `screens/M04/S22.png`
- **Code:** `lib/sensitivity.ts` (calculations, 5 tests), `Tornado` in `components/SimCharts.tsx`,
  `app/risk/sensitivity/page.tsx`
- **Data:** forecasting model run (forecasts, single-model forecasts, history) and the S21 simulation

**Summary.** Lists the assumptions behind the revenue forecast, moves each one on its own, and ranks them by how far revenue shifts.

**Purpose.** S21 says how uncertain the total is. This screen says where that uncertainty comes from: "which assumption
does the forecast lean on most, and how wrong can it be before the result changes?"

**What happens on it**

1. **Filter.** Size of the equal change tested: ±5%, ±10% or ±20%.
2. **The formula.** Revenue = cars sold × average price per car + workshop income, from the model's forecasts for the next
   six months. Workshop income is the automotive forecast less the car-sales forecast, so the parts add up to the base.
3. **Five headline cards.** Base case, all three inputs at their high end, all three at their low end, most sensitive
   assumption, least sensitive.
4. **In plain words.** The base case in parts, the biggest and smallest lever, and the value of a 1% move.
5. **Forecast assumptions table.** Five assumptions with base value, likely range, where the range comes from, and revenue
   at each end: cars sold and workshop income (range = P10 to P90 of the S21 simulation), price per car (range = how far
   the half-year average moved in the past), which model is trusted (lowest and highest of the six models alone), and the
   what-if assumption (Disruption to Recovery).
6. **Tornado: each assumption across its own range.** Widest bar first. The fair comparison.
7. **Tornado: the same ±X% on each input.** Shows how much of revenue each input carries; cars and price tie.
8. **Case comparison.** High end, base and low end of all three inputs together, as outer markers.
9. **How wrong can an assumption be?** The move each input alone needs for revenue to equal last year, and whether that
   move is inside its likely range.
10. **Month by month under each case.** Three lines against the same months last year.
11. **Two inputs at once.** Grid of cars sold × price, each cell revenue against last year.
12. **What the model itself leans on.** Pushes by group of model inputs (recent level, time of year, economy, Ramadan).
13. **If only one model were trusted.** Six-month total from each of the six models.
14. **Method and what is left out.**

**Example reading.** Base QAR 1.11bn (3,014 cars at QAR 351,325, plus QAR 47m workshop income; car sales are 96%). Cars
sold moves revenue from QAR 925m to QAR 1.33bn across its range; price only QAR 1.09bn to 1.13bn; workshop income by QAR 4m
in total. A 1.8% shortfall in cars sold is enough to end level with last year, well inside its range.

**Left out of the design, and why.** Hotel occupancy (no Alfardan hotel revenue), operating cost, profit and margin (no cost
data), interest rate and GDP (not inputs to the sales model), a single "forecast confidence" percentage (no tested figure
means that). **Limit:** one input at a time ignores links between inputs, such as discounts lifting volume.

---

## S25 Data Quality & Anomaly Monitoring

- **Route:** `/data/quality` · **Menu:** Data Engineering & Governance · **Design:** pack `screens/M05/S25.png`
- **Code:** `lib/quality.ts` (rules and checks, 5 tests), `app/data/quality/page.tsx`
- **Data:** the project's own 16 files, read directly: 10 sample tables and 6 real public files (141,915 rows);
  `data/real/sources.json` for publisher dates; the model run's input checks

**Summary.** Runs 94 checks on every data file the site reads and scores them by dimension, file and rule.

**Purpose.** Every other screen depends on the data being sound. This screen answers "can today's numbers be trusted,
which file has problems, and what exactly is wrong?"

**What happens on it**

1. **Filters.** Files (all, sample tables, real public files) and dimension.
2. **The rules.** Each file has a short list: which columns identify a row, which are dates, which are numbers and their
   sensible range, which point to another table, plus a few business rules (a visit is never before its car was sold;
   parts supplied never exceed parts requested; hotel occupancy equals room nights sold over available).
3. **Five dimensions.** Completeness (no empty cell), uniqueness (no record twice), validity (real dates, numbers in
   range), consistency (tables and figures agree), timeliness (no month missing, data reaches the month it should).
4. **Five headline cards.** Overall quality (plain average of the five dimension scores), files checked, rules passing,
   files needing attention, unusual months.
5. **In plain words.** What passed, what failed and why the sample passing is expected.
6. **Quality by dimension.** Rules, failing rules, values checked, values failed, score.
7. **Failing rules.** Worst first, each with the first value that failed as an example.
8. **Quality by file.** Rows, columns, period covered, rules, score, Healthy or Attention.
9. **Rows loaded per month and unusual months.** A month is flagged when its row count moved at least 10% on the month
   before and far more than the twelve changes before it; each is matched against the event register (S16).
10. **Freshness.** Latest month in each file against the latest sample month; publisher's last change for public files.
11. **Second opinion.** The notebook's own input checks beside this screen's counts; they agree on all three inputs.
12. **Method and what is left out.**

**Example reading (as of November 2026).** Overall 99.92%. 87 of 94 rules pass; 333 of 1,924,462 values fail. All 57
sample rules pass (the sample was generated clean). The public files fail 7 of 37: 190 owner rows with a birth decade
outside 1920 to 2000, 122 vehicle rows with a model year before 1950, 13 empty model years, 3 hotel months with
occupancy above 100%, 1 empty total, and the hotel series ending March 2025 (20 months behind). Five unusual months;
one (vehicles sold −25% in January 2026) lines up with the reported fall in the car market.

**Left out of the design, and why.** A 7-day score trend (only one reading exists, no stored history); live monitoring and
freshness in minutes (the project holds files); ERP, CRM, dealer portal and telematics sources (none connected); an
accuracy dimension (no trusted second source); volume in terabytes; AI recommended actions. **Limits:** a clean sample
says nothing about real Alfardan data; the ranges are this project's own judgement, so a failed range rule is a question
for the publisher, not proof of an error.

---

## S26 Enterprise Data Catalog & Data Source Explorer

- **Route:** `/data/catalog` · **Menu:** Data Engineering & Governance · **Design:** pack `screens/M05/S26.png`
- **Code:** `lib/catalog.ts` (descriptions, column profiling, sources, glossary; 4 tests), `app/data/catalog/page.tsx`
- **Data:** the same 16 files as S25, read directly; `data/real/sources.json`; quality scores from S25; measure
  definitions from `lib/kpi.ts`; the model run's list of outside inputs

**Summary.** One entry per data file: what it is, where it came from, how good it is, and every column profiled from the file.

**Purpose.** Before trusting or reusing a figure, someone needs to know what data exists and what each field means.
This screen answers "what data does the site hold, where did it come from, and what is in each column?"

**What happens on it**

1. **Filter.** All files, sample tables, or real public files. Picking a file in the list selects it.
2. **Five headline cards.** Data files (16), fields (78), sources (8), business terms (10), average quality (99.92%).
3. **Catalog.** Every file with its kind (fact, dimension, bridge or published table), subject, data label, sensitivity,
   rows, fields, period covered and quality score.
4. **Selected file.** What one row is, what it feeds, its key, size, sensitivity, source with licence and link, the
   publisher's last change, and its quality with a link to S25.
5. **Where it comes from and where it goes.** Source, file, the loader that reads it, the quality check, the screens.
6. **Fields.** Every column: type (key, link, date, number, category, text) worked out from the values, how full it is,
   how many different values, the range or commonest values, and the table it links to.
7. **Data sources.** Everyone the data comes from: the sample generator, four publishers of files, and three more that
   only supply inputs to the forecasting model.
8. **Model inputs from outside.** Each published series the notebook downloads, the months it covers, and whether a
   forecast kept it.
9. **Business glossary.** The ten measures the site defines, each in one sentence with its owner screen (shared with S02).
10. **Method and what is left out.**

**Example reading.** `dim_vehicle.csv`: one sold car; 39,337 rows, 6 fields, December 2020 to November 2026; key
`vehicle_key`; links to the model and location tables; flagged "made-up personal reference" because of `customer_ref`;
100% quality. `hotel_performance.csv`: Qatar Tourism, CC BY, last changed 27 May 2025; 945 rows, January 2014 to March
2025; occupancy ranges from 17 to 102.8, which is the over-100% fault S25 reports.

**Left out of the design, and why.** Thousands of assets and 42 connected systems (the site reads 16 files); a search box
(not needed for 16); named owner teams (none assigned); Confidential and Restricted classes (no policy; one simple rule
is used); certified assets (no sign-off process); usage counts (no logging). **Limits:** kind, subject and row
description are written by hand; "shown on" lists screens per kind of data (sample or public), not per file, because an
automatic per-file scan of the code proved unreliable and was dropped.

---

## S24 Interactive Data Lineage & Pipeline Visualization

- **Route:** `/data/lineage` · **Menu:** Data Engineering & Governance · **Design:** pack `screens/M05/S24.png`
- **Code:** `lib/lineage.ts` (flows, impact, last run; 5 tests), `components/LineageGraph.tsx` (the diagram),
  `app/data/lineage/page.tsx`
- **Data:** the catalog (S26); the model run's own record (downloads, input checks, which outside series each forecast
  kept, start and finish time); `notebooks/events.csv`; the measure definitions in `lib/kpi.ts`; the page files

**Summary.** Traces any forecast or measure from its suppliers and inputs, through the step that builds it, to the
screens that show it, and shows what depends on each input.

**Purpose.** When a number looks wrong, or a source changes, someone must know what it touches. This screen answers
"where does this number come from, and what breaks if one of its inputs is wrong?"

**What happens on it**

1. **Pick what to trace.** One of the 9 forecasts or the 10 defined measures.
2. **Five headline cards.** Suppliers (10), inputs (29), traced end to end (19), last pipeline run (12 minutes, 9
   December 2026, run by hand), stages in order (6 of 6).
3. **End-to-end lineage diagram.** Five columns read left to right: supplied by, inputs, built by, the forecast or
   measure, shown on. File and screen boxes are links.
4. **Lineage details.** Each input with its kind, supplier and rows, the step that builds the result, and the screens.
5. **If an input fails.** For each input of the traced item: every forecast, measure and screen that depends on it.
6. **Which inputs matter most.** All inputs ranked by how many traced results depend on them, plus the inputs that feed
   nothing traced.
7. **Last pipeline run.** Six stages in the order they must happen (sample tables written, public files fetched, model
   inputs downloaded, inputs checked, models trained, forecasts written) with the date each ran and an in-order check.
8. **Method and what is left out.**

**Example reading.** Cars sold: built by the forecasting notebook from `dim_vehicle.csv`, `dim_vehicle_model.csv`, the
Brent oil price download and `events.csv`; three suppliers; shown on seven screens. If `dim_vehicle.csv` were wrong,
three forecasts, four measures and ten screens would be affected. The Brent oil price and the event list sit behind all
nine forecasts. Two downloads (new driving licences, consumer prices) were fetched and kept by no forecast.

**Left out of the design, and why.** Run history, success rate and runs per day (no scheduler; one run on record);
ingestion, ETL, lake and warehouse stages (the real stages are two scripts, a notebook and the loaders); pipeline health
by stage; owners and freshness in minutes; search; lineage for every figure on every screen. **Limits:** which sample
table sits behind each model input and measure is written by hand (tested against the notebook and files); screens for
a forecast are found by reading page code for its name, so the ML screens that can show any forecast are not listed;
screens for a measure are only its owner screen and S02; the sample tables' date is the file-written date on this
machine; the customs downloads' supplier is given only as the Qatar Open Data portal.

---

## S23 Data Engineering Control Center

- **Route:** `/data/control-center` · **Menu:** Data Engineering & Governance · **Design:** pack `screens/M05/S23.png`
- **Code:** `lib/control.ts` (storage, pipeline flow, attention list; 3 tests), `app/data/control-center/page.tsx`
- **Data:** counts from S24 (`lib/lineage.ts`), S25 (`lib/quality.ts`) and S26 (`lib/catalog.ts`); file sizes read from disk

**Summary.** The one-page health summary of the data side: what is held, how it flows, how good it is, how much space
it takes, and what needs attention, each linking to the screen with the detail.

**Purpose.** A manager should not have to open three screens to learn whether the data is in good shape. This screen
answers "is the data side healthy, and what should I look at?"

**What happens on it**

1. **Five headline cards.** Data sources (10), records held (141,915), stored on disk (10.3 MB in 41 files), data
   quality (99.92%), items needing attention (5).
2. **Data pipeline flow.** Five stages with a real count each: Sources 10, Collected 29 inputs, Checked 94 rules,
   Modelled 23 forecast series, Shown on 27 of 42 screens. Each links to its detail screen.
3. **What needs attention.** A list worked out by fixed rules, worst first: Act (a pipeline stage out of order) or
   Watch (failing quality rules, a file over six months behind, unusual months, data held but unused), then what is fine.
4. **Data quality overview.** The overall gauge and the five kinds of rule with rules failing and score.
5. **Records by the month they describe.** Rows per month in the three dated sample tables over 24 months.
6. **Storage.** Share of bytes by kind of file, with size and file count.
7. **Method and what is left out.**

**Example reading.** Nothing needs action. Five things to watch: 7 of 94 quality rules fail (333 values, all in public
files); hotel performance is 20 months behind (ends March 2025); 5 unusual months in row counts; 2 downloads kept by no
forecast; 2 files shown on no screen. Sample tables take 51% of the 10.3 MB.

**Left out of the design, and why.** Active pipelines, jobs and success rate (no scheduler); terabytes ingested per day
(no load log); lake and warehouse storage; batch and streaming compute; platform utilisation; platform cost; sources by
business unit. **Limits:** the volume chart counts records by the month they describe, not when they were loaded; its
last point for workshop visits is an unfinished month; the attention rules and their Act/Watch levels are the project's
own choice.

---

## S17 Business Exposure Dashboard

- **Route:** `/risk/exposure` · **Menu:** Risk, Events & Scenario Planning · **Design:** none in the pack (the pack's
  S17 is Event Impact Assessment, built as site S18); the screen follows the questions in the site's own concept entry
- **Code:** `lib/exposure.ts` (matrix, ranking, brand risk, co-movement; 4 tests), `app/risk/exposure/page.tsx`;
  reuses the event test in `lib/impact.ts`
- **Data:** real public car-import and hotel series; sample dealership series and brand forecasts from the model run;
  the model's five dated events

**Summary.** Shows where the business is most exposed: every measure against every past event, what a repeat would
cost the forecast, how concentrated revenue is by brand, and whether the car and hotel markets fall together.

**Purpose.** S18 examines one event at a time. This screen turns it round and asks "across everything that has
happened, where are we most exposed, and is that exposure concentrated or spread?"

**What happens on it**

1. **Pick an event to repeat.** World Cup, car import rule, or the 2026 regional war (the three the sample data covers).
2. **Five headline cards.** Revenue at risk if it recurred, the hardest hit on record, clear effects found (8 of 32
   pairs), largest brand share, and concentration expressed as a number of equal-sized brands.
3. **Exposure by event.** A heat table, 9 measures by 5 events. Coloured cells are clear effects (more than twice the
   usual swing); cells ending in a dot are within the usual swing; blank means no data.
4. **Most exposed measures.** Ranked by worst clear fall, with events tested and clear effects.
5. **Do the markets fall together?** Correlation of year-on-year change for five pairs of public series, over all
   months and over calm months (events and the year after left out).
6. **Revenue at risk by brand.** Each brand's forecast, its effect during the chosen event, and the amount at risk
   where the effect was clear; a total row tested on all brands together.
7. **Concentration.** Share of forecast revenue by brand.
8. **Method and what is left out.**

**Example reading.** The hardest hit on record is vehicle parts imports in Covid-19, down 52.4% (public data). If the
2026 regional war recurred for six months, sample revenue at risk is QAR 148m, 13.4% of the QAR 1.11bn forecast. BMW
and Land Rover hold 77% of forecast revenue; the mix is as concentrated as 3.2 equal brands out of 7. Car imports and
hotel room nights show no clear link in calm months (0.19), so the two markets do not usually fall together.

**Left out of the concept, and why.** Revenue at risk for hospitality, properties and exchange (no Alfardan revenue for
them); customers exposed; risk types with no dated event (currency, regulation, shipping); probabilities; mitigation
coverage (S19 is still a concept); change since last quarter. **Limits:** revenue at risk assumes an event of the same
size lasting all six months and carries no probability; QAR amounts are sample data; brand figures do not add up to the
total because each is tested separately and only clear effects are applied; correlation is not cause.

---

## S38 Synthetic Data Generation Studio

- **Route:** `/synthetic/generation` · **Menu:** Synthetic Data & Knowledge Extraction · **Design:** none in the pack
  (the pack's S38 is the report builder, which is S42 on the site)
- **Code:** `scripts/generate-data.mjs` (now also exports `generate(options)`; `npm run data` still writes the files),
  `lib/generation.ts` (settings read from the script, checks, trial batches; 9 tests),
  `app/synthetic/generation/page.tsx`, `app/synthetic/generation/export/route.ts` (CSV download of a batch table)
- **Data:** generated on the spot by the generator; compared with the ten sample tables on disk

**Summary.** Makes a batch of sample data with settings chosen on the screen, shows what came out next to the data
the site uses today, checks it against its settings, and lets each table be previewed and downloaded. Nothing is
saved.

**Purpose.** Every automotive figure on the site rests on made-up data. This screen answers "how is the sample made,
can it be rebuilt, and what would it look like with other settings?"

**What happens on it**

1. **Settings for this batch.** Random draw (as written, or three other draws), history (6, 3 or 8 years), share of
   the market (8%, 6%, 10%, 12%), parts supply (as written, −5, −10, +3 points), customers returning for service
   (as written, −10, −5, +5 points). The first choice in each row is the setting as written in the generator.
2. **Five headline cards.** Rows in the batch, tables identical to the files, cars sold, settings met, marked
   synthetic.
3. **In plain words.** With the settings as written: all 10 tables come out identical to the files on disk,
   character for character, which proves the sample can be rebuilt. With a change: which tables differ.
4. **This batch against the files on disk.** Eight headline measures side by side with the difference.
5. **Cars sold each month.** Batch against files, last 36 months.
6. **The tables in this batch.** Rows in the batch and on disk, identical or different, preview and CSV download.
7. **Preview.** The first six rows of a chosen table.
8. **Did this batch come out as set?** Each measurable setting (with the chosen change applied) against what the
   batch contains; met means within 5%.
9. **Brand settings used, seeds used, published figures it is tuned to.**
10. **How it works and what it leaves out.**

**How to read it.** As written: 122,532 rows, 10 of 10 tables identical, 36 of 38 settings met. Another draw (1):
121,702 rows, only the two fixed tables identical, still 36 of 38 met, which shows the settings hold whatever the
random numbers. Parts supply −10 points: only the parts table changes and supply falls from 90.8% to about 81%.
Returning customers −10 points: workshop visits fall 13.8% (68,896 to 59,360).

**Rules worth knowing.** A click never writes files; the other screens always read the files on disk. Sales, visits
and parts quantities share one random stream, so changing retention reshuffles individual sales rows but not their
level. The default run is tested to match the files exactly.

**Left out, and why.** Saving a batch over the site's data (deliberate); free typing and per-brand settings; a queue
of past batches; privacy scores; similarity to Alfardan data; generative models.

---

## S40 Synthetic Data Validation & Quality Intelligence

- **Route:** `/synthetic/validation` · **Menu:** Synthetic Data & Knowledge Extraction · **Design:** none in the pack
  (the pack's S40 is a report scheduler); the screen follows the questions in the site's own concept entry
- **Code:** `lib/validation.ts` (believability checks, brand mix, seasonal index, comparisons; 4 tests),
  `app/synthetic/validation/page.tsx`; reuses S25 quality rules, S38 setting checks and the S18 event test
- **Data:** the sample tables; Ministry of Interior registrations by make and model year; customs car imports by month
  (from the model run)

**Summary.** Judges whether the sample data is good enough to build and test on: sound as data, believable as a
dealership, and compared with real public figures wherever one exists.

**Purpose.** Everyone using the prototype needs to know how far the sample can be trusted. This screen answers "is the
sample good enough to build and test on, and where must it not be read as real?"

**What happens on it**

1. **Five headline cards.** Sound as data (57 of 57 quality rules), follows its settings (36 of 38), believable
   (10 of 10), close to real figures (2 of 4 comparable), brand mix overlap (91%).
2. **The verdict.** Use it for building screens, testing calculations and exercising the pipeline; do not use it for
   conclusions about Alfardan.
3. **Is it believable as a dealership?** Ten checks, each with the expected range, what was found, rows checked and
   Pass or Fail (price paid against list, no service before sale, warranty visits inside three years, parts supplied,
   repeat repairs, visits per car per year, stock for every model).
4. **How close is it to real figures?** Five comparisons with a verdict (Close, Different, Not comparable) and a reason.
5. **Brand mix, 2021 to 2024.** Sample share against real registrations, with the gap per brand.
6. **Shape of the year.** Seasonal index by month: sample cars sold against real car imports.
7. **Method and what is left out.**

**Example reading.** Customers pay 5.7% below list on average (expected 0 to 15%). Brand mix overlaps real
registrations by 91%, but BMW is 7.6 points too high and Land Rover 5.4 too low. The sample year is almost flat (6%
between weakest and strongest month) while real imports swing 34%, so the sample must not be used to study seasonality.
From 2024 to 2025 sample sales rise 2.2% while real imports rise 38%.

**Left out of the concept, and why.** Similarity scores against company data (none held); privacy and re-identification
tests (no real records); a test that a model trained on the sample works on real data; distribution charts for every
column (ranges are on S26). **Limits:** the believability ranges and the rules for "Close" are the project's own
judgement; registrations count only personally owned cars and imports are not sales, so they are the nearest public
measures, not the same thing; the market-share match is partly circular because the sample was tuned to it; the war
comparison is not possible because the public series ends before the event does.

---

## S37 Domain Modeling & Schema Explorer

- **Route:** `/synthetic/domain-model` · **Menu:** Synthetic Data & Knowledge Extraction · **Design:** no screen image
  in the pack (the pack's S37 is a reporting assistant); the specification used is the ERD the user supplied
- **Code:** `lib/schema.ts` (ERD parser, entity-by-entity mapping, coverage, field check, links; 5 tests),
  `app/synthetic/domain-model/page.tsx`; diagram by `components/LineageGraph.tsx`
- **Data:** `docs/erd/alfardan_central_database_v0.1.puml` (copied from the supplied `Original_Source.puml`); the
  catalog (S26); the headers of the notebook's output files

**Summary.** Sets the tables the prototype really has beside the proposed central database, marking each of the
design's 68 entities as held, partly held, computed but not stored, or not held.

**Purpose.** Before real data arrives, someone must know how far the prototype's data model is from the target design.
This screen answers "what tables do we have, and how far is that from the proposed central database?"

**What happens on it**

1. **Five headline cards.** Design entities (68 in 8 areas, 117 relationships), prototype has something for 32 of 68
   (8 held, 16 partly, 8 computed), not held 36, prototype tables 16, files already in the design's shape 5.
2. **Coverage by area.** A table of the eight areas with counts per status, and what each status means.
3. **Entities in the design.** Pick an area; each entity shows its fields (required ones starred), what it links to,
   its status, the file or code that holds it, and how that differs.
4. **The prototype's own model.** A diagram of the ten sample tables and the 11 links between them, plus the links as
   a table.
5. **Files already in the design's shape.** The five notebook outputs named after design entities, checked field by
   field against their headers (25 of 27 fields present).
6. **Method and what is left out.**

**Example reading.** Business area: 11 entities, 2 held (product, vehicle), 7 partly, 2 not held (hotel room,
reservation). `business.sale` is "partly": the sale date, centre and customer reference sit on the sold car's row
instead of a separate sale. Security and reporting are entirely not held. `ml.model` lacks only the optional `owner_id`.

**Left out of the concept, and why.** An interactive diagram of all 68 entities; automatic matching of files to
entities (names differ, so it is written by hand); validating the design as a database; business rules per entity (on
S38 and S40). **Limits:** the status and note for each entity are the project's judgement, one line each in
`MAPPING`; the file has 117 relationship lines while the design's README says 115; the sample tables follow an earlier
star-schema workbook, not this design.

---

## S36 Web Data Acquisition & Knowledge Extraction

- **Route:** `/synthetic/web-data` · **Menu:** Synthetic Data & Knowledge Extraction · **Design:** pack
  `screens/M08/S36.png`
- **Code:** `lib/webdata.ts` (collected files, facts, cited sites, steps; 4 tests), `app/synthetic/web-data/page.tsx`
- **Data:** `data/real/*.csv` with `sources.json`; `data/real/raw/*` (the notebook's download cache); the model run's
  download log and drivers; the event list in `lib/events.ts`

**Summary.** A record of everything the project has taken from the web: each downloaded dataset with its date, size
and use, and each dated fact the site states with the article behind it, or a note that it has none.

**Purpose.** Anyone relying on outside data must be able to ask "where did this come from, when, and is it used?"
The design imagines a live collection service; the project has two hand-run scripts, so this screen is the honest
register of what they collected.

**What happens on it**

1. **Five headline cards.** 21 files collected (30,676 rows, 2.7 MB), 2 websites, 5 collected but not used, 15 dated
   facts, 9 facts with no source link.
2. **How web data gets in.** Four steps from the design (collect, process, extract, structure) with real counts:
   21 files, 10 downloads read, 9 monthly series, 4 model inputs kept.
3. **Files for the screens (6).** The portal files with publisher, download date, rows, size and a link.
4. **Downloads for the model (15).** The notebook's cache, each marked used or not and what for.
5. **Dated facts the site states.** The events on the charts, filterable by cited or uncited, with kind, what they
   affect, whether the model was told, and the article link.
6. **Where the cited facts come from**, and **what to do about it**.
7. **Method and what is left out.**

**Example reading.** Three downloads (air traffic, airport arrivals, hotel guests and nights) are read by nothing;
they were fetched for the hotel work that is set aside. Consumer prices and new driving licences were tried as model
inputs and no forecast kept them. Six facts cite an article (three from The Peninsula); nine, such as the 2017
blockade and the World Cup, have no link recorded.

**Left out of the design, and why.** Source switches, add source, run and schedule buttons (no collection service);
competitor sites, social and reviews (not collected; no competitor price view by decision); extraction accuracy,
entities, review and failed counts (no automatic extractor); trends and sentiment from article text (only links are
stored); a knowledge base with totals by division (files are overwritten). **Limits:** each cited fact rests on one
article; the kind of each website is a small hand-written list; "used" reflects the latest model run only.

---

## S39 External Event & Business Impact Simulation

- **Route:** `/synthetic/event-simulation` · **Menu:** Synthetic Data & Knowledge Extraction · **Design:** no screen
  image in the pack; built from the questions in the site's concept entry ("would the dashboards have caught this?")
- **Code:** `lib/simulation.ts` (inject, placements, trial, catch rate, smallest fall caught, months to catch; 4
  tests), `app/synthetic/event-simulation/page.tsx`; the test itself is `impact()` in `lib/impact.ts` (S18)
- **Data:** the nine measures S18 uses: six real public (car and hotel market), three sample dealership

**Summary.** Writes a made-up event of known size into a copy of a measure's history and checks whether the project's
own event test would have caught it, repeated at every calm point in history.

**Purpose.** S18 and S17 measure real events. This screen tests the tester: "if something hit the business tomorrow,
would these screens notice, and how big must it be?" It is the only screen that reports false alarms.

**What happens on it**

1. **Controls.** Measure, size (-5% to -40%, or +20%), how long it lasts (1, 3 or 6 months), and whether it arrives
   all at once or gradually.
2. **Five headline cards.** Caught in N of M tries; the smallest fall caught reliably (4 times in 5); the usual swing
   with no event; false alarms (calm periods flagged); the data behind it.
3. **One example.** A chart of the history with the event written in, what really happened, and the test's no-event
   estimate, with the true size, the measured size and the verdict.
4. **Every measure, same event.** A table of usual swing, catch count, smallest fall caught, months until caught and
   false alarms for all nine measures.
5. **What this tells you, how it works, what is left out.**

**Example reading.** Default (cars sold, -10% for 3 months, all at once): caught 5 of 6 times; the smallest fall
caught reliably is 10%; usual swing 2.5%; 2 of 6 calm periods are false alarms. Cars imported into Qatar swing 24% in
calm times, so no fall up to 60% is caught reliably and 12 of 55 calm periods are flagged anyway. Hotel occupancy
needs a fall of about a third.

**Left out of the concept, and why.** Writing the event into the sample files so every screen reacts (would need
regenerating data and re-running the model); which measure moves first (the sample series are generated separately,
no chain to observe); a library of named events such as a rival launch (needs competitor data); a list of events
already injected (the generator injects none). **Limits:** the sample dealership has few calm points (6 or fewer), so
its rates are rough and 6-month events cannot be tested on it; the catch rule is the S18 rule (gap more than twice
the usual swing), and its false-alarm rate is high on noisy series; nothing is saved.

---

## S34 Data Governance

- **Route:** `/admin/governance` · **Menu:** Platform Administration & Security · **Design:** pack
  `screens/M07/S34.png` (access approvals; itself marked illustrative)
- **Code:** `lib/admin.ts` (`governed`, `questions`; tests in `lib/admin.test.ts`), `app/admin/governance/page.tsx`
- **Data:** the catalog (S26): owner, licence, sensitivity and columns of all 16 files

**Summary.** A register of what is known about each data set for governance, and six governance questions with
whether the project can answer them.

**Purpose.** "May this data be used, who owns it, and what is not yet decided?" before any real data is loaded.

**What happens on it.** (1) Five cards: 16 data sets, 6 of 6 public files licensed (CC BY), no real personal data,
3 files needing a decision, 3 of 6 questions unanswered. (2) Governance questions table. (3) Register of data sets
with owner, licence, sensitivity, fields about people and period held. (4) Rules the project follows today.
(5) What is left out.

**Left out of the design, and why.** Access requests and approvals, an enforced approval policy (no sign-in or
users); retention periods; consent records. **Limits:** "fields about people" is found by column name; the rules
listed are kept by the team, not enforced by software.

---

## S35 System Configuration

- **Route:** `/admin/configuration` · **Menu:** Platform Administration & Security · **Design:** pack
  `screens/M07/S35.png` (connectors; itself marked illustrative)
- **Code:** `lib/admin.ts` (`settings`, `connectors`), `app/admin/configuration/page.tsx`
- **Data:** constants imported from the code that uses them, the model run, the generator script

**Summary.** The 15 settings the calculations depend on, each with its current value, where it is set and which
screens depend on it, plus the outside connections.

**Purpose.** "What exactly does this threshold mean, and what would change if we altered it?"

**What happens on it.** (1) Five cards: 15 settings, 8 files, 20 screens depending on one, 2 of 4 connections, 0
stored passwords. (2) Connections: the Qatar Open Data portal and FRED are connected; dealer and hotel systems are
not. (3) Settings in five groups: forecasting model, business definitions, data checks, scenarios and simulation,
sample data. (4) Method and what is left out.

**Left out of the design, and why.** Changing a setting from the screen, who agreed each setting, test-connection
buttons and credentials, connectors to Alfardan systems. **Limits:** not every number in the code is listed; the
meaning and screen list per setting are hand-written.

---

## S42 Advanced Custom Report Builder

- **Route:** `/reporting/builder` · **Menu:** AI Reporting & Automation · **Design:** pack `screens/M09/S38.png`
  (the pack calls this screen S38; the site already used that number, so module 9 is S41 to S44 here)
- **Code:** `lib/report.ts` (data sets, measures, grouping, CSV; 9 tests), `app/reporting/builder/page.tsx`,
  `app/reporting/builder/export/route.ts` (the CSV download)
- **Data:** sample tables `dim_vehicle` (car sales), `fact_auto_service_visit` (workshop visits),
  `fact_auto_parts_request` (parts requests)

**Summary.** A build-your-own report on the sample data: choose the data, filters, measure and layout, and the
figures are added up from the rows on the spot, with a chart, an exact table and a CSV download.

**Purpose.** The other screens each answer a fixed question. This one answers "what if I want a cut nobody built a
screen for?", for example cars sold by model in one location, or parts fill rate by category over time.

**What happens on it**

1. **Start from an example.** Four ready-made reports and a reset.
2. **Step 1, select data.** Data set (car sales, workshop visits, parts requests) and period (last 6, 12 or 24 months,
   or all history).
3. **Step 2, apply filters.** Brand and location.
4. **Step 3, choose what to measure.** Sales: revenue, cars sold, average price. Workshop: revenue, visits, average
   bill, share under warranty, repeat repairs. Parts: requested, supplied, fill rate. The meaning and source table of
   the chosen measure is printed underneath.
5. **Step 4, design the report.** Group by (month, brand, model, segment, location, part category, depending on the
   data set), split by a second field, chart and table or table only, columns or a line.
6. **Step 5, preview and save.** Four cards (total with the change on a year earlier, number of groups, rows read,
   period covered), the chart, and the exact figures with a total line.
7. **Keep or share.** Save to the repository (S43) under a name, CSV download, and the page address, which holds
   every choice and reopens the same report.
8. **How it works** and **what it leaves out.**

**How to read it.** Default report: sales revenue by month, last 12 months, QAR 2.08bn from 5,878 cars. Split by
brand it shows five brands and "Other" (three smaller brands added together). Average workshop bill by location:
QAR 5,958 overall, The Pearl highest at about QAR 15,100. Parts fill rate: 90.7% overall.

**Rules worth knowing.** Averages and rates are worked out from their parts per group, never by averaging averages.
They can be split by a second field only when grouped by month (drawn as lines), because stacking them is
meaningless. A split shows at most five series; the rest become "Other" so totals still match. Anything not allowed
in the address falls back to the default.

**Left out of the design, and why.** Forecast beside actuals (S05 has it); drag and drop and a pivot layout; saving
templates and owners; PDF and Excel export; hospitality; stock and price lists
(snapshots, not monthly records).

---

## S43 Report Repository & Management

- **Route:** `/reporting/repository` · **Menu:** AI Reporting & Automation · **Design:** pack `screens/M09/S39.png`
- **Code:** `lib/repository.ts` (the store: save, versions, downloads, delete, log; 6 tests),
  `app/reporting/repository/page.tsx`, and three routes beside it: `save` (from the Report Builder's form),
  `download` (CSV of a version, logged), `delete`
- **Data:** `data/reports/store.json`, written by the site on this machine (not shared with the code); five starter
  reports defined in `lib/repository.ts`; figures come from the sample tables through `lib/report.ts`

**Summary.** The place where reports made in the Report Builder are kept: a list, the details of one, its versions,
and a log of every save, download and delete.

**Purpose.** A report worth making once is worth finding again. This screen answers "where is that report, which
version is current, and what has been done with it?"

**What happens on it**

1. **Five headline cards.** Reports (starter and saved here), versions kept, data sets covered, downloads, store size.
2. **Reports.** Filter by data set, search by name, and a table: name, what it shows, data set, starter or saved here,
   version, last saved, downloads, Open and CSV.
3. **Report details.** What it shows, data set, measure, grouping, period and filters, current version, result today,
   downloads; buttons to open it in the builder, download it, or delete it.
4. **Version history.** Each version with its total when saved and the total today; a "Changed" tag if they differ.
5. **Audit trail for this report**, and **recent activity for all reports.**
6. **How it works** and **what it leaves out.**

**How to use it.** Build a report in S42, type a name, press "Save to the repository". Change it and save under the
same name to add version 2. Saving with nothing changed adds no version.

**Rules worth knowing.** A stored report is a recipe (the builder's choices), not a file of figures; opening or
downloading it runs the recipe on today's data. The store file is the only file the site writes, and it is left out of
the shared code. Starters cannot be deleted. Deleting a report keeps its entries in the log. The log records what and
when, not who.

**Left out of the design, and why.** Owners, My reports, Shared with me, Favourites (need a sign-in); PDF, Excel and
PowerPoint files; file sizes and a storage quota; hand-assigned categories; paging; one-click restore of an old
version.

---

## S41 AI Conversational Reporting Assistant

- **Route:** `/reporting/assistant` · **Menu:** AI Reporting & Automation · **Design:** pack `screens/M09/S37.png`
- **Code:** `lib/assistant.ts` (reads a question into Report Builder choices, key points, follow-ups; 8 tests),
  `app/reporting/assistant/page.tsx`; figures come from `lib/report.ts`, saving goes to `lib/repository.ts`
- **Data:** the same three sample tables as the Report Builder (car sales, workshop visits, parts requests)

**Summary.** Type a question in plain words and get a report: how the question was read, the main points, a chart and
the exact figures, with buttons to save it, download it or refine it.

**Purpose.** Not everyone wants to click through five steps. This screen answers "can I just ask for it?" It is not an
AI model: it matches known words to the builder's choices and shows its reading so a mistake is visible.

**What happens on it**

1. **Your question.** A text box and seven example questions (one of them deliberately out of scope).
2. **How I read your question.** Measure, grouping, period, brand, location, each with the words it came from, or
   "Assumed, not said". Anything it had to change is tagged "Changed"; topics it cannot cover are tagged "Not included"
   with a link to the right screen.
3. **Key points.** Two to four sentences built from the figures: the total and its change on a year earlier, the
   highest and lowest group or month, the latest month, and the leading series.
4. **Four cards, the chart, the exact figures.**
5. **Ask next.** Follow-up questions that each change one thing.
6. **Keep this report.** Save to the repository, download CSV, refine in the Report Builder.
7. **How it works** and **what it leaves out.**

**Examples.** "Show me sales revenue by brand for the last 6 months": QAR 1.05bn, down 16.3% on a year earlier, BMW
41% of the total. "What is the average service bill at each location?": QAR 5,958 overall, The Pearl highest at
QAR 15,088. "Forecast hotel occupancy for next quarter": no report; it explains why and links to S05 and S11.

**Rules worth knowing.** The period is read before the grouping, so "last 6 months" is not taken as "by month". A
period not on offer goes to the nearest (7 months becomes 6) and says so. A brand or location named in the question
is a filter. The assistant's own follow-up wording is tested to read back to exactly the same report. It cannot
produce a number the Report Builder could not.

**Left out of the design, and why.** A real AI model; a remembered conversation; voice and attachments; hospitality;
forecast beside actuals; recommended actions; PDF and Excel; a history of past questions.


---

## S45 KPI Explorer (`/group/kpi-explorer`) and the pack check, 14 December 2026

**Why it was added.** The specification pack has a KPI Explorer (its S04) and the site had no match. The check also
added three labelled mock-ups for pack screens with no data behind them (S46 Sales Pipeline, S47 Hospitality Revenue
& Finance, S48 Predictive Insights), and "Next step" links on every screen for the pack's screen-to-screen workflows
(`lib/workflows.ts`). The full table is in `docs/spec-coverage.md`.

**What the KPI Explorer does.** One searchable list of every measure: the 10 headline measures from `lib/kpi.ts`
(7 automotive on sample data, 3 hotel on real public data) with value now, a year earlier, change and a 12-month
line; a definition card for the picked measure (meaning, formula, files read, unit, whether it can be added up);
the 11 report measures from `lib/report.ts`; and the measures the design asks for that cannot be shown.

**Left out.** A Group revenue, forecast and variance line (no hotel revenue for Alfardan); owners and approval
status for definitions (no governance process); an export of the catalog.

**Advanced charts, same day.** A shared set of chart components was added in `components/Viz.tsx` (treemap, flow,
bridge, small multiples, dumbbell, box plot, bullet, funnel) and 56 charts were placed across the 38 built screens
(all but the Copilot, whose answers are text only). The list by chart type is in `docs/Alfardan-Screen-Guide.md`.
Rules kept: computed from data the screen already loads, one vertical scale, no pies, exact values on hover.
