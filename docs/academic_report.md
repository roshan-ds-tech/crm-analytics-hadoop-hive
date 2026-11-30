# Customer Relationship Management Data Analytics: An Apache Hive Approach to Predictive Analytics

**Subject:** Big Data Technology (BDT) · **Type:** Big Data Analytics + Machine Learning + Data Visualisation
· **Budget:** ₹0 (all open-source / free software) · **Platform:** single laptop

All numbers in this report come from real runs of the project pipeline (see `docs/evidence/`,
`docs/hive_queries.md` and `docs/model_evaluation.md`).

---

## 1. Abstract

Banks run marketing campaigns that call thousands of customers, but only a small share of them buy
the product. This project builds a customer analytics platform on Big Data technology. A public
dataset of 41,188 bank marketing contacts is stored in **Hadoop HDFS** and organised into **Apache
Hive** tables (an external CSV table and an ORC table). It is then analysed with **15 HiveQL
queries** covering demographics, contact channel, campaign behaviour and customer segments. The
Hive-prepared data trains three classifiers (Logistic Regression, Decision Tree, Random Forest) that
estimate, *before a call*, whether a customer will subscribe to a term deposit. The call-duration
field is excluded to avoid target leakage. The Random Forest was selected by cross-validated PR-AUC
and reached a test ROC-AUC of 0.811 and PR-AUC of 0.485. At a tuned threshold it finds 59.6% of
subscribers with 47.3% precision, compared with an 11.3% base rate. Results, predictions and a
prediction form are presented in a custom **React website backed by a FastAPI** service and in a
**Streamlit** dashboard, both with light and dark themes. The whole stack runs on one laptop using
about 1.5 GB of RAM.

## 2. Problem Statement

A bank's telemarketing team has limited time and many customers. Calling everyone is expensive and
annoys customers who are not interested; on this dataset only **11.27%** of contacted customers
subscribed. The bank needs to (a) **understand** which customer groups and campaign practices lead
to subscriptions, and (b) **predict**, before calling, which customers are most likely to subscribe.
The customer data should be handled with scalable Big Data tools so the same solution can grow to
much larger data.

## 3. Objectives

1. Collect a real, legitimately licensed customer dataset and validate it.
2. Store it in Hadoop HDFS.
3. Create Hive tables and analyse the data with HiveQL.
4. Prepare a model-ready dataset in Hive without leakage.
5. Train and compare Logistic Regression, Decision Tree and Random Forest, and evaluate them correctly
   for an imbalanced problem.
6. Provide a prediction form for new customers.
7. Present analytics and predictions in interactive front ends (React + FastAPI website and Streamlit), with downloadable exports.
8. Keep everything free and runnable on a laptop with 8 GB of RAM.

## 4. Existing System

In many organisations, campaign data sits in spreadsheets or a single relational database:

- Analysis is manual (Excel pivot tables), slow, and repeated for each campaign.
- A single machine and a traditional RDBMS do not scale cheaply to very large data, such as years of
  call logs, clickstreams or transactions.
- Target lists are built by rules of thumb (e.g. "call everyone under 30"), not by measured
  probabilities.
- Reports are static, and analytics and prediction live in separate tools.

## 5. Proposed System

An integrated pipeline: **Dataset → HDFS → Hive → HiveQL analytics → Python ML → Website / Dashboard**.

- **HDFS** stores raw and processed data in a distributed, fault-tolerant file system (scalable by
  adding DataNodes).
- **Hive** provides SQL-style analytics over HDFS files (schema-on-read, ORC columnar storage)
  without writing MapReduce code.
- **scikit-learn** learns a probability of subscription from customer attributes and is evaluated
  with metrics suitable for imbalanced data.
- A **React website** (served by a **FastAPI** JSON API) presents the Hive findings with custom
  animated charts, a Hive Lab that re-runs HiveQL live, a model explorer with a draggable decision
  threshold, and live customer scoring. A **Streamlit** dashboard offers the same results in a simpler
  analyst-style interface. Reporting CSVs can be downloaded from both.
- Predictions are written back to HDFS and queried in Hive, which closes the loop.

## 6. Methodology

See [methodology.md](methodology.md) for full detail. In short:

1. Download and validate the UCI CSV (schema, row count, label set, category domains).
2. Upload to HDFS `/crm_project/raw/customer_data/` and verify size, line count and blocks.
3. Create Hive external table → ORC managed table (typed, derived columns) → ML feature table
   (deduplicated; `duration` removed).
4. Run 15 HiveQL analytics queries via HiveServer2; save results.
5. Export the feature table from Hive; stratified 80/20 split (seed 42).
6. Pipeline (scaling + one-hot) + grid search with 5-fold CV; select by CV PR-AUC; tune the threshold
   for F1 on out-of-fold training predictions; evaluate once on the test set.
7. Save the pipeline; score customers; write predictions back to HDFS/Hive; export CSVs.
8. Website, dashboard and tests.

## 7. System Architecture

```mermaid
flowchart LR
  A[UCI Bank Marketing CSV] -->|validate| B[(HDFS<br>/crm_project/raw)]
  B -->|EXTERNAL TABLE| C[Hive customer_raw]
  C -->|CTAS ORC| D[Hive customer_data]
  D --> E[HiveQL analytics]
  D -->|dedupe + features| F[Hive customer_ml_features]
  F -->|HiveServer2| G[scikit-learn<br>LR / DT / RF]
  G --> H[Predictions]
  H -->|write back| B
  E --> API[FastAPI]
  H --> API
  API --> W[React website]
  E --> I[Streamlit dashboard]
  H --> I
```

Runtime components on the laptop: HDFS NameNode, HDFS DataNode, HiveServer2 (with embedded Derby
metastore and local MapReduce), FastAPI (serving the React website) and Streamlit. YARN is not started. See
[architecture.md](architecture.md) for versions, ports, configuration and measured RAM.

## 8. System Design

**Storage layout (HDFS)**

```
/crm_project/raw/customer_data/bank-additional-full.csv      raw zone (external table)
/crm_project/exports/customer_predictions/                   model output (external table)
/user/hive/warehouse/crm_analytics.db/customer_data/         ORC (managed)
/user/hive/warehouse/crm_analytics.db/customer_ml_features/  ORC (managed)
```

**Hive tables**

| Table | Type | Format | Rows | Purpose |
|---|---|---|---|---|
| customer_raw | EXTERNAL | CSV (OpenCSVSerde) | 41,188 | Raw zone, schema-on-read |
| customer_data | MANAGED | ORC | 41,188 | Typed, curated table for analytics |
| customer_ml_features | MANAGED | ORC | 41,176 | Model features (no duplicates, no leakage) |
| customer_predictions | EXTERNAL | CSV | 41,176 | Model scores written back from Python |

**Code modules:** `pipeline/` (data, HDFS, Hive), `ml/` (preprocess, train, evaluate, predict),
`api/` (FastAPI), `frontend/` (React website), `app/` (Streamlit), `scripts/` (setup/start/stop/run), `tests/`. Configuration comes from `.env`.

**Use cases:** (1) analyst views segment analytics; (2) analyst re-runs a HiveQL query live;
(3) user enters a customer and gets a prediction; (4) manager downloads reports and data exports.

```mermaid
sequenceDiagram
  actor U as User
  participant S as React website
  participant A as FastAPI /api/predict
  participant P as predict.py
  participant M as Saved pipeline
  U->>S: edit the customer form
  S->>A: POST features (debounced, live)
  A->>P: predict(record)
  P->>P: validate fields, categories, numbers
  P->>M: predict_proba(record)
  M-->>P: probability
  P-->>A: probability, yes/no (threshold), warnings
  A-->>S: JSON (422 if a field is invalid)
  S-->>U: verdict, animated gauge, explanation
```

## 9. Dataset Description

UCI **Bank Marketing** (`bank-additional-full.csv`, CC BY 4.0): 41,188 phone contacts of a Portuguese
bank (May 2008–Nov 2010), 20 inputs plus the target `y` (term deposit subscribed: 4,640 yes /
36,548 no). Inputs cover client data (age, job, marital, education, credit default, housing loan,
personal loan), the current contact (channel, month, weekday, number of calls), previous campaigns
(previous contacts, days since, outcome) and five economic indicators. There are no NULLs, but
"unknown" appears in six categorical columns (e.g. 20.9% for credit default), and there are 12 exact
duplicates. `duration` is excluded from the model (leakage). Full table: [dataset.md](dataset.md).

## 10. Data Flow Diagram

**Level 0**

```mermaid
flowchart LR
  UCI[(UCI repository)] -->|CSV| SYS((CRM Analytics System))
  SYS -->|analytics, predictions| USER[User]
  USER -->|customer details| SYS
  SYS -->|CSV exports| EXP[Downloads]
```

**Level 1**

```mermaid
flowchart LR
  D1[(Raw CSV)] --> P1[1 Validate] --> P2[2 Store in HDFS] --> D2[(HDFS)]
  D2 --> P3[3 Hive tables] --> D3[(Hive warehouse)]
  D3 --> P4[4 HiveQL analytics] --> D4[(Analytics results)]
  D3 --> P5[5 Train model] --> D5[(Saved model)]
  D5 --> P6[6 Predict] --> D6[(Predictions in HDFS/Hive)]
  D4 --> P7[7 Website, dashboard and exports]
  D5 --> P7
```

## 11. Hadoop / HDFS Explanation

Hadoop stores and processes big data on clusters of commodity machines. **HDFS** splits files into
large blocks (128 MB by default) stored on **DataNodes**, while the **NameNode** keeps the namespace
(directories, file → block mapping). Blocks are replicated so that a failed machine does not lose
data. Clients ask the NameNode *where* the blocks are and then read them directly from the
DataNodes.

In this project HDFS runs in **pseudo-distributed mode**: one NameNode and one DataNode on the laptop
(replication = 1), started with `hdfs --daemon start namenode|datanode`. The dataset (5.8 MB) fits
in one block. The project demonstrates `mkdir`, `put`, `ls -R`, `cat`, `stat`, `count`, `fsck` and
`dfsadmin -report`. Evidence is in `docs/evidence/hdfs_listing.txt`:
`hdfs://localhost:9000/crm_project/raw/customer_data/bank-additional-full.csv`, 5,834,924 bytes,
41,189 lines, identical to the local file.

## 12. Apache Hive Explanation

Hive is a data warehouse on Hadoop. Users write **HiveQL**, Hive's SQL dialect. The **driver**
parses and compiles it using table metadata from the **metastore**, optimises the plan and runs it on
an execution engine (MapReduce here) that reads table files from HDFS. **HiveServer2** lets remote
clients (Beeline, JDBC, Python) submit queries.

Concepts demonstrated:

- **Schema-on-read / external table**: `customer_raw` is only a schema placed over the CSV already
  in HDFS.
- **Managed table + ORC**: `customer_data` was created with CTAS. Hive ran a MapReduce job and wrote
  compressed columnar ORC files into its warehouse on HDFS.
- **SerDe**: `OpenCSVSerde` parses the quoted, semicolon-separated file.
- **Metastore**: Derby database holding table definitions and HDFS locations (verified with
  `DESCRIBE FORMATTED`).
- HiveQL features: GROUP BY, CASE, window functions (`SUM() OVER()`, `RANK() OVER()`, `ROW_NUMBER()`),
  HAVING, UNION ALL, joins, `PERCENTILE_APPROX`, `STDDEV_SAMP`, virtual column
  `BLOCK__OFFSET__INSIDE__FILE`.

Two real Hive 4.0.1 issues were found and fixed while building the project: the header line was
counted in MapReduce jobs (fixed with `hive.input.format=HiveInputFormat`), and the child-JVM
map-join task crashed (fixed with `hive.exec.submit.local.task.via.child=false`).

## 13. HiveQL Query Examples

Creating the raw external table over HDFS:

```sql
CREATE EXTERNAL TABLE crm_analytics.customer_raw (
  age STRING, job STRING, marital STRING, education STRING, credit_default STRING, ...)
ROW FORMAT SERDE 'org.apache.hadoop.hive.serde2.OpenCSVSerde'
WITH SERDEPROPERTIES ('separatorChar' = ';', 'quoteChar' = '"')
STORED AS TEXTFILE
LOCATION 'hdfs://localhost:9000/crm_project/raw/customer_data'
TBLPROPERTIES ('skip.header.line.count' = '1');
```

Subscription rate by job:

```sql
SELECT job, COUNT(*) AS customers, SUM(subscribed) AS subscribed,
       ROUND(100.0 * AVG(subscribed), 2) AS subscription_rate_pct
FROM customer_data GROUP BY job ORDER BY customers DESC;
```

Class share with a window function:

```sql
SELECT y, COUNT(*) AS customers,
       ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 2) AS share_pct
FROM customer_data GROUP BY y;
```

Joining model predictions (written back to HDFS) with customers:

```sql
SELECT p.score_band, COUNT(*) AS customers,
       ROUND(100.0 * AVG(c.subscribed), 2) AS actual_subscription_rate_pct
FROM customer_predictions p JOIN customer_data c ON p.customer_id = c.customer_id
WHERE p.model_split LIKE 'test%' GROUP BY p.score_band ORDER BY p.score_band;
```

All 16 queries with their actual outputs: [hive_queries.md](hive_queries.md).

## 14. Machine Learning Algorithms

- **Logistic Regression**: computes a weighted sum of the (scaled, one-hot encoded) features and
  converts it to a probability with the sigmoid function `1 / (1 + e^-z)`. Best `C = 1.0`.
- **Decision Tree**: splits the data with yes/no questions on one feature at a time (for example a threshold on `nr_employed`) to make groups as
  pure as possible (Gini impurity). Limited to `max_depth = 8`, `min_samples_leaf = 50` to avoid
  overfitting.
- **Random Forest**: 200 trees, each trained on a bootstrap sample with random feature subsets; the
  probabilities are averaged. Best `max_depth = 12`, `min_samples_leaf = 5`.

Preprocessing: one-hot encoding for 10 categorical features (`unknown` kept as a category),
standard scaling of 9 numeric features for Logistic Regression, all inside a scikit-learn Pipeline
fitted on training data only.

## 15. Model Evaluation

Test set: 8,236 customers (20%, stratified), never used for choosing the model.

| Model | CV PR-AUC | Test accuracy | Precision | Recall | F1 | ROC-AUC | PR-AUC |
|---|---|---|---|---|---|---|---|
| Logistic Regression | 0.451 ± 0.014 | 0.872 | 0.448 | 0.586 | 0.508 | 0.801 | 0.453 |
| Decision Tree | 0.428 ± 0.013 | 0.875 | 0.458 | 0.598 | 0.518 | 0.808 | 0.471 |
| **Random Forest (selected)** | **0.467 ± 0.015** | 0.880 | 0.473 | 0.596 | 0.527 | 0.811 | 0.485 |
| Always "no" baseline | – | 0.887 | 0 | 0 | 0 | – | – |

Random Forest confusion matrix (threshold 0.22): TN 6,691 · FP 617 · FN 375 · TP 553.

Key observations:

- The accuracy of every model is at or just below the trivial baseline. **Accuracy is the wrong
  metric here.** Recall rose from 0% to ~60%.
- Among customers the model flags as "yes", 47% subscribe, versus 11% if customers were called at
  random: about **4.2× better targeting**.
- Ranking check inside Hive (test set): customers scored 60–100% subscribed at **72.7%**, those
  scored 0–10% at **4.7%**.
- Most important features (permutation importance): contact type, number of employees, Euribor rate,
  employment variation rate, month, previous outcome.

Details: [model_evaluation.md](model_evaluation.md).

## 16. Website and Dashboard Explanation

**React + FastAPI website** (http://localhost:8600, see [website.md](website.md)). Navigation is a
floating bottom dock plus a ⌘K command palette. Its six pages are **Overview** (animated pipeline hero,
count-up numbers, six Hive findings each drawn as a different chart), **Data journey** (CSV → HDFS →
Hive tables timeline with real paths, column cards, row browser), **Hive Lab** (query deck, highlighted
HiveQL, *Run on HiveServer2* with a live session log, per-query charts), **Models** (podium, ROC/PR
curves, a threshold explorer that re-scores the held-out set in the browser, feature importance),
**Predict** (three-step form scored live as you type, animated gauge, example customers) and
**Exports**. Light theme: cream, white, black, grey and yellow; dark theme: near-black with yellow.

**Streamlit dashboard** (http://localhost:8501). Six Streamlit pages: **Home** (overview), **Customer Dataset** (preview, types, unknowns,
statistics), **Hive Analytics** (charts + tables + HiveQL source + live re-run on HiveServer2),
**ML Models** (comparison, ROC/PR curves, confusion matrices, feature importance), **Customer
Prediction** (form → probability, yes/no, explanation), **Reports** (CSV/ZIP downloads). It has its own light
(white/grey/black/yellow) and dark themes. The sidebar shows service status. If Hive is down, the dashboard switches to a clearly labelled
offline report mode that uses the last Hive results. See [dashboard.md](dashboard.md).

## 17. Results and Discussion

Findings from HiveQL (41,188 customers):

| Finding | Evidence (Hive) |
|---|---|
| Strong class imbalance | 11.27% subscribed |
| Age is U-shaped | Under 25: 23.97%; 35–54: 8.65%; 65+: 47.21% |
| Students and retired respond best | students 31.43%, retired 25.23%; blue-collar lowest at 6.89% |
| Cellular phones work better | cellular 14.74% vs telephone 5.23% |
| Past success predicts future success | previous outcome = success: 65.11% vs 8.83% for never contacted |
| More calls ≠ more sales | 1 call 13.04% → 11+ calls 3.11% |
| Strong seasonality | May has the most calls (13,769) but the lowest rate (6.43%); Mar/Sep/Oct/Dec 44–51% with few calls |
| ORC compression | `customer_data` ORC = 246 KB on HDFS vs 5.8 MB raw CSV (≈24× smaller) |
| Loans barely matter | all housing/personal-loan segments between 10.7% and 11.7% |
| Best segment | 65+ retired: 47.14% (560 customers) |

**Discussion.** The analytics suggest concrete actions: prioritise customers with a previous
success, prefer mobile numbers, and stop after 3–4 unsuccessful calls. Analytics alone describe
groups; the model combines all attributes to rank *individual* customers. The model gives a useful
ranking (ROC-AUC 0.81) but is far from perfect. Customer attributes available before the call carry
limited information, and much of the predictive power comes from economic indicators, which describe
the period of the call more than the person. The small differences between the three algorithms
(about 0.01–0.04) mean the choice of features and evaluation method matters more than the algorithm.

## 18. Advantages

- Real Big Data stack (HDFS + Hive) with the same HiveQL that would run on a large cluster.
- Schema-on-read and ORC columnar storage; a raw zone and a curated zone.
- Leakage-free, reproducible ML with honest evaluation for imbalanced data.
- Analytics are traceable: every chart shows the HiveQL that produced it and can be re-run live.
- Lightweight: ~1.5 GB RAM, no Docker, no cloud, ₹0.
- One-command scripts, 56 automated tests, and docs generated from real results.

## 19. Limitations

- **Small data**: 41,188 rows (5.8 MB) do not show Hive's scalability; on this size pandas would be
  faster. Performance at scale was not measured.
- **Single node**: replication 1, no fault tolerance, local MapReduce instead of YARN; Hive-on-MR
  is deprecated in Hive 4 (Tez is recommended).
- **Embedded Derby metastore**: one HiveServer2 only; not for multi-user production.
- **No security**: NOSASL authentication, localhost only.
- **Model**: moderate accuracy; trained on 2008–2010 Portuguese data, so economic indicators may not
  generalise to other periods or countries; probabilities are estimates, not guarantees; random
  (not time-based) split.
- **Front ends**: the React code has no automated browser tests (it was checked visually in headless
  Chrome); Power BI, part of the original plan, was dropped in favour of the React website.
- Tested on macOS (Apple silicon, 16 GB). Linux should work but was not tested; memory use on an
  actual 8 GB machine was not measured.

## 20. Future Enhancements

- Multi-node Hadoop cluster with YARN and Hive on **Tez**; MySQL/PostgreSQL metastore.
- **Partitioning** (e.g. by month) and **bucketing** of Hive tables for larger data.
- Incremental ingestion of new campaign data (e.g. Apache NiFi or scheduled loads).
- Time-based validation (train on earlier months, test on later) and probability calibration.
- Gradient boosting models (e.g. HistGradientBoosting) and cost-sensitive thresholds based on call cost
  vs deposit value.
- Explanations per prediction (e.g. SHAP values).
- Kerberos/LDAP authentication; deployment with Docker on a server.
- Automated browser tests for the React website (e.g. Playwright) and user testing with analysts.

## 21. Conclusion

The project shows the full Big Data analytics lifecycle on a laptop. Real customer data is stored in
HDFS, organised and analysed with Apache Hive (external and ORC tables, 16 HiveQL queries run through
HiveServer2) and used to train a leakage-free classifier. The results are presented in a custom React +
FastAPI website and a Streamlit dashboard. The Hive analytics revealed clear behavioural patterns (age,
channel, previous outcome, call frequency, seasonality). The selected Random Forest ranks customers
about four times better than random calling. These results are honest, verified and reproducible,
and the architecture can scale to much larger data by adding nodes without changing the HiveQL.

## 22. References

1. Apache Hadoop, https://hadoop.apache.org/ (single-node setup and HDFS architecture guides, v3.3.6).
2. Apache Hive, https://hive.apache.org/ and https://hive.apache.org/docs/latest/ .
3. Apache Hive — Setting up Hive with Docker, https://hive.apache.org/docs/latest/admin/setting-up-hive-with-docker/ .
4. scikit-learn: Machine Learning in Python, https://scikit-learn.org/stable/ .
5. Streamlit documentation, https://docs.streamlit.io/ ; Plotly Python, https://plotly.com/python/ ;
   FastAPI, https://fastapi.tiangolo.com/ ; React, https://react.dev/ ; Motion, https://motion.dev/ .
6. Moro, S., Rita, P., & Cortez, P. (2014). *Bank Marketing* [Dataset]. UCI Machine Learning
   Repository. https://doi.org/10.24432/C5K306 (CC BY 4.0).
7. Moro, S., Cortez, P., & Rita, P. (2014). A Data-Driven Approach to Predict the Success of Bank
   Telemarketing. *Decision Support Systems*, 62, 22–31.
8. Saito, T., & Rehmsmeier, M. (2015). The Precision-Recall Plot Is More Informative than the ROC Plot
   When Evaluating Binary Classifiers on Imbalanced Datasets. *PLoS ONE*, 10(3).
