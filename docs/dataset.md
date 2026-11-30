# Dataset

## Source and licence

**UCI Bank Marketing**, file `bank-additional/bank-additional-full.csv`
— https://archive.ics.uci.edu/dataset/222/bank+marketing — licence **CC BY 4.0** (free to use with
attribution). Moro, S., Rita, P., & Cortez, P. (2014). DOI 10.24432/C5K306.

It records direct-marketing **phone campaigns of a Portuguese bank** (May 2008 – November 2010). The
goal is to predict whether the client will **subscribe to a term deposit** (`y` = yes/no).

The file is downloaded automatically by `scripts/setup.sh` (`pipeline/download_dataset.py`).

## Verified schema

Checked by `pipeline/download_dataset.py` before upload (see `data/processed/raw_validation_report.json`):

- **41,188 rows**, **21 columns**, separator `;`, text values in double quotes
- **0 NULL values**; missing categorical values are coded as the string `unknown`
- **12 exact duplicate rows** (identical in all 21 columns)
- Target: **4,640 yes (11.27%)**, 36,548 no
- SHA-256 `74adfc578bf77a7ff4bb1ba4a9f8709d9e3c6907342959c2c8416847e0afb4d8`

| # | Source column | Hive column | Type | Meaning | Used in model? |
|---|---|---|---|---|---|
| 1 | age | age | int | Age in years (17–98) | ✅ |
| 2 | job | job | cat (12) | Type of job | ✅ |
| 3 | marital | marital | cat (4) | Marital status (divorced = divorced or widowed) | ✅ |
| 4 | education | education | cat (8) | Education level | ✅ |
| 5 | default | credit_default | cat (3) | Has credit in default? (renamed: DEFAULT is reserved in Hive) | ✅ |
| 6 | housing | housing | cat (3) | Has a housing loan? | ✅ |
| 7 | loan | loan | cat (3) | Has a personal loan? | ✅ |
| 8 | contact | contact | cat (2) | cellular / telephone | ✅ |
| 9 | month | month | cat (10) | Month of last contact (no jan/feb in data) | ✅ |
| 10 | day_of_week | day_of_week | cat (5) | Weekday of last contact | ✅ |
| 11 | duration | duration | int | Last call duration (seconds) | ❌ **leakage** |
| 12 | campaign | campaign | int | Contacts in this campaign, including the last one | ✅ |
| 13 | pdays | pdays | int | Days since contact in previous campaign; 999 = never | ❌ → `previously_contacted` |
| 14 | previous | previous | int | Contacts before this campaign | ✅ |
| 15 | poutcome | poutcome | cat (3) | Outcome of previous campaign | ✅ |
| 16 | emp.var.rate | emp_var_rate | double | Employment variation rate (quarterly) | ✅ |
| 17 | cons.price.idx | cons_price_idx | double | Consumer price index (monthly) | ✅ |
| 18 | cons.conf.idx | cons_conf_idx | double | Consumer confidence index (monthly) | ✅ |
| 19 | euribor3m | euribor3m | double | Euribor 3-month rate (daily) | ✅ |
| 20 | nr.employed | nr_employed | double | Number of employees, thousands (quarterly) | ✅ |
| 21 | y | y / subscribed | yes/no, 0/1 | **Target**: subscribed to a term deposit? | target |

Columns added in Hive: `customer_id` (row position in the file), `age_group`, `subscribed` (1 if y = yes),
`previously_contacted` (1 if pdays ≠ 999).

## "unknown" values

| Column | unknown | share |
|---|---|---|
| credit_default | 8,597 | 20.9% |
| education | 1,731 | 4.2% |
| housing | 990 | 2.4% |
| loan | 990 | 2.4% |
| job | 330 | 0.8% |
| marital | 80 | 0.2% |

**Handling:** `unknown` is kept as its own category. Deleting those rows would lose about a quarter of
the data, and "unknown credit default status" may itself be informative. Imputing the most common
value would invent facts.

## Leakage prevention (excluded fields)

- **duration**: the UCI documentation says this attribute "highly affects the output target (e.g.,
  if duration=0 then y='no'). Yet, the duration is not known before a call is performed." In the
  Hive results the average call lasted **553 s for subscribers vs 221 s for non-subscribers**.
  Including it would give inflated scores for a model that cannot be used before the call. It is
  shown in analytics but **never** used by the model (a test checks this).
- **pdays**: not leakage, but the value 999 means "never contacted", which would distort a numeric
  feature. It is replaced by the flag `previously_contacted` (computed in Hive).

Kept but worth noting: the five **economic indicators** are known at contact time, so they are not
leakage. They do, however, encode *when* the call happened (2008–2010 economic conditions).

## Duplicates

12 rows are identical in all 21 fields, including call duration to the second. They are kept in
`customer_data` (so the analytics counts match the source, 41,188) and removed in
`customer_ml_features` (41,176 rows), so that a copy cannot land in both the training and test set.

## Data used at each stage

| Stage | Location | Rows |
|---|---|---|
| Raw file | `data/raw/bank-additional-full.csv` | 41,188 + header |
| HDFS raw zone | `hdfs://localhost:9000/crm_project/raw/customer_data/` | 41,189 lines (incl. header) |
| Hive `customer_raw` (external) | same HDFS dir | 41,188 |
| Hive `customer_data` (ORC) | `/user/hive/warehouse/crm_analytics.db/customer_data` | 41,188 |
| Hive `customer_ml_features` (ORC) | `/user/hive/warehouse/crm_analytics.db/customer_ml_features` | 41,176 |
| ML train / test | `data/processed/customer_ml_dataset_from_hive.csv` | 32,940 / 8,236 |
