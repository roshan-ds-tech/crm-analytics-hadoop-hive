# Dashboard (Streamlit)

The project has two front ends that show the same real results: this Streamlit dashboard
(http://localhost:8501) and the custom React + FastAPI website (http://localhost:8600, see
[website.md](website.md)). Both start with `./scripts/start.sh`.

**Themes.** Light theme: white canvas, grey surfaces, black text and a black sidebar with yellow
highlights. Dark theme: near-black with yellow accents. Switch in the sidebar (**Appearance**) or with
⋮ → Settings. Colours, fonts (bundled in `app/static/fonts`) and chart palettes are set in
`.streamlit/config.toml` and `app/components/theme.py`.

Start with `./scripts/start.sh` and open http://localhost:8501. The app lives in `app/`
(`main.py` + one file per page in `app/views/`, shared code in `app/components/`). It calls the
project's Python modules directly, so there is no separate backend server.

| Page | Shows | Data source |
|---|---|---|
| **Home** | Objective, headline numbers, six-step architecture, dataset, technology stack | Hive evidence + model report |
| **Customer Dataset** | Row/column count, preview, data types, unknown-value summary, numeric statistics, raw validation report | `customer_data` exported from Hive |
| **Hive Analytics** | KPIs, class distribution, 14 tabs of HiveQL results (age, job, marital, education, contact, previous outcome, calls per campaign, month, loan segments, yes-vs-no profile, top segments, data quality, numeric stats, model check). Each tab shows the chart, the table, **the HiveQL source**, its execution time and a **Re-run on Hive** button | `data/exports/hive_analytics/*.csv` + live HiveServer2 |
| **ML Models** | Selected model KPIs, how it was chosen, comparison table, grouped metric chart, ROC and PR curves, 3 confusion matrices, permutation importance, excluded fields, versions | `models/model_report.json` |
| **Customer Prediction** | Form with the model's 19 input features (defaults = training medians/modes), prediction, probability gauge with threshold, explanation, session history + CSV download | `models/crm_subscription_model.joblib` |
| **Reports** | Downloads: all Hive results (ZIP), Hive customer export, model comparison, feature importance, test predictions, full model report (JSON), reporting dataset ZIP | files in `data/exports/` |

## Live vs offline

The sidebar shows whether the NameNode and HiveServer2 are reachable.

- **Live mode** (green banner): saved results are shown instantly, and any query can be re-executed on
  HiveServer2 with **Re-run on Hive**. The live result and its execution time are displayed. A
  MapReduce query takes ~1–17 s.
- **Offline report mode** (yellow banner): the services are stopped. The page shows the results
  exported by the last real Hive run, with its timestamp and Hive version, and the re-run buttons
  are disabled. No other SQL engine is used.

## Design choices

- Rates and counts are separate charts (no dual axes). Bars carry their value labels, and a dotted line
  marks the overall 11.3% rate.
- Colours: one blue for the measure, grey for counts; a fixed colour per model on the ML page;
  a single-hue blue scale for confusion matrices.
- Everything is cached (`st.cache_data`); the model is loaded once (`lru_cache`) and never retrained.

## Tests

`tests/test_dashboard.py` uses Streamlit's `AppTest` to render every page headlessly. It checks the
numbers against the Hive output files, submits the prediction form, checks downloads, simulates a
Hive outage (offline banner shown, buttons disabled), and clicks **Re-run on Hive** against the live
server.
