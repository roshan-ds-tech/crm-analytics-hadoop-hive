-- Curated MANAGED table in ORC (columnar, compressed) format with proper data types.
-- Built from the raw external table with CREATE TABLE AS SELECT (runs as a Hive job and
-- writes ORC files into the warehouse directory on HDFS).
-- customer_id is the row's position in the source file (ordered by its byte offset).
DROP TABLE IF EXISTS crm_analytics.customer_data;

CREATE TABLE crm_analytics.customer_data
STORED AS ORC
TBLPROPERTIES ('orc.compress' = 'ZLIB')
AS
SELECT
  ROW_NUMBER() OVER (ORDER BY src.line_offset)   AS customer_id,
  CAST(src.age AS INT)                            AS age,
  CASE
    WHEN CAST(src.age AS INT) < 25 THEN '1. Under 25'
    WHEN CAST(src.age AS INT) < 35 THEN '2. 25-34'
    WHEN CAST(src.age AS INT) < 45 THEN '3. 35-44'
    WHEN CAST(src.age AS INT) < 55 THEN '4. 45-54'
    WHEN CAST(src.age AS INT) < 65 THEN '5. 55-64'
    ELSE '6. 65+'
  END                                             AS age_group,
  src.job, src.marital, src.education, src.credit_default, src.housing, src.loan,
  src.contact, src.month, src.day_of_week,
  CAST(src.duration AS INT)                       AS duration,
  CAST(src.campaign AS INT)                       AS campaign,
  CAST(src.pdays AS INT)                          AS pdays,
  CAST(src.previous AS INT)                       AS previous,
  src.poutcome,
  CAST(src.emp_var_rate AS DOUBLE)                AS emp_var_rate,
  CAST(src.cons_price_idx AS DOUBLE)              AS cons_price_idx,
  CAST(src.cons_conf_idx AS DOUBLE)               AS cons_conf_idx,
  CAST(src.euribor3m AS DOUBLE)                   AS euribor3m,
  CAST(src.nr_employed AS DOUBLE)                 AS nr_employed,
  src.y,
  CASE WHEN src.y = 'yes' THEN 1 ELSE 0 END       AS subscribed
FROM (
  SELECT r.*, r.BLOCK__OFFSET__INSIDE__FILE AS line_offset
  FROM crm_analytics.customer_raw r
) src
-- defensive: never let a CSV header line become a customer
WHERE src.age <> 'age';
