# Methodology

The project follows a five-layer pipeline. Each step is a Python module that can be run on its own,
and `scripts/run_pipeline.sh` runs them in order.

```mermaid
flowchart LR
  S1[1 Collect<br>and validate] --> S2[2 Store<br>in HDFS] --> S3[3 Hive tables<br>schema-on-read, ORC] --> S4[4 HiveQL<br>analytics] --> S5[5 Export from Hive] --> S6[6 Train, select,<br>evaluate] --> S7[7 Predict, write back,<br>publish CSVs] --> S8[8 React website<br>+ Streamlit]
```

## Step 1 — Data collection and validation (`pipeline/download_dataset.py`)

Download the official UCI zip, extract `bank-additional-full.csv` and check: exact column list and
order, 41,188 rows, target labels exactly {yes, no}, numeric columns numeric, every categorical value
inside the domain documented by UCI. Any failure stops the pipeline. A validation report (with a
SHA-256 checksum) is saved.

## Step 2 — Storage in HDFS (`pipeline/load_to_hdfs.py`)

1. Check the NameNode is reachable and out of safe mode.
2. `hdfs dfs -mkdir -p /crm_project/raw/customer_data /crm_project/exports`
3. `hdfs dfs -put -f bank-additional-full.csv /crm_project/raw/customer_data`
4. Verify: byte size (`hdfs dfs -stat %b`) and line count (`hdfs dfs -cat`) equal the local file;
   list the tree (`hdfs dfs -ls -R`), read the first lines back from HDFS, run `hdfs fsck` for the
   block report. Evidence: `docs/evidence/hdfs_upload.json`, `hdfs_listing.txt`.

## Step 3 — Hive tables (`pipeline/hive_tables.py`, `hive/schema/*.hql`)

1. `CREATE DATABASE crm_analytics`.
2. `customer_raw`: **EXTERNAL** table over the HDFS raw directory with `OpenCSVSerde`
   (separator `;`, quote `"`, skip 1 header line). Schema-on-read: no data is copied.
3. `customer_data`: **CTAS** into a **managed ORC** table. Types are cast (INT/DOUBLE), columns renamed
   (`default` → `credit_default`, dots → underscores), and `customer_id`, `age_group` and `subscribed`
   are derived. Hive runs this as a MapReduce job that writes ORC files to the warehouse on HDFS.
4. `customer_ml_features`: model-ready table. Exact duplicates are removed with GROUP BY over all
   source columns, `duration` and raw `pdays` are dropped, and `previously_contacted` is added.
5. Verify: database exists; the tables exist; COUNT(*) is 41,188 for raw and curated; every table
   location starts with `hdfs://`. Evidence: `docs/evidence/hive_tables.json`.

## Step 4 — HiveQL analytics (`pipeline/hive_analytics.py`, `hive/queries/q*.hql`)

15 queries cover: totals, class distribution, age group, job, marital, education, contact method,
previous outcome, calls-per-campaign behaviour, monthly pattern, loan segments, subscriber vs
non-subscriber profile, ranked age×job segments (window function `RANK()`), data quality and numeric
statistics (`STDDEV_SAMP`, `PERCENTILE_APPROX`). Each result is saved as CSV, and a manifest records
the Hive version, timings and row counts. A 16th query (after training) joins predictions with
customers inside Hive. All results are listed in [hive_queries.md](hive_queries.md).

## Step 5 — Export from Hive (`pipeline/hive_export.py`)

`SELECT * FROM crm_analytics.customer_ml_features` through HiveServer2 (PyHive/Thrift) →
`data/processed/customer_ml_dataset_from_hive.csv`. The model is trained **only** on data that went
CSV → HDFS → Hive → HiveServer2.

## Step 6 — Machine learning (`ml/`)

1. Load and validate the export (required columns, no NULLs, target in {0, 1}).
2. **Stratified 80/20 split**, `random_state=42`. The test set is not looked at again until the end.
3. Preprocessing inside a `Pipeline`: `ColumnTransformer` = `StandardScaler` (for Logistic
   Regression only) on 9 numeric features + `OneHotEncoder(handle_unknown="ignore")` on 10 categorical
   features. Because it sits inside the pipeline, it is re-fitted on each training fold. Test data
   never influences the scaling or the categories.
4. For each of **Logistic Regression, Decision Tree, Random Forest**: a small `GridSearchCV` with
   **5-fold stratified CV on the training split**, refit on **average precision (PR-AUC)**.
5. Decision threshold: the value that maximises F1 on **out-of-fold** training predictions
   (`cross_val_predict`). The default 0.5 would find only ~23% of subscribers.
6. **Model selection = highest CV PR-AUC.** Test scores play no part in the choice.
7. Evaluate every model once on the test set: accuracy, precision, recall, F1, ROC-AUC, PR-AUC,
   confusion matrix, ROC/PR curves; plus a majority-class baseline.
8. Permutation importance of the selected model on the test set.
9. Save the whole fitted pipeline (preprocessing + model + threshold + feature schema + library
   versions) with joblib. The dashboard only loads it and **never retrains** it.

## Step 7 — Prediction, write-back and exports (`ml/predict.py`, `pipeline/publish_results.py`)

- Inference validates every input against the saved feature schema (unknown fields, invalid categories
  and non-numeric values are rejected; values outside the training range raise a warning).
- All customers are scored, written to HDFS `/crm_project/exports/customer_predictions/` and exposed
  as the Hive external table `customer_predictions`. A HiveQL join then checks the subscription rate by
  predicted score band on the test set.
- Reporting CSVs (scored fact table, aggregates, metrics, dictionary) are written to `data/exports/reporting/`.

## Step 8 — Presentation (`frontend/` + `api/`, `app/`)

Two front ends read the saved Hive results, the Hive export and the model report, run live HiveQL
on demand, and run predictions with the saved pipeline: the **React website** served by **FastAPI**
([website.md](website.md)) and the **Streamlit dashboard** ([dashboard.md](dashboard.md)).

## Reproducibility

Fixed seeds (`random_state=42` for split, CV folds and models), pinned dataset checksum, recorded
library versions, deterministic `customer_id` (row order by byte offset in the HDFS file). Three
complete pipeline runs gave identical row counts, Hive results and model metrics.
