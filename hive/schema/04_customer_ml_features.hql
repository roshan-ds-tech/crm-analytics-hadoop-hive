-- Feature table for machine learning, prepared in Hive.
--  * Removes exact duplicate records: rows identical in all 21 original fields, including the
--    call duration in seconds, are almost certainly repeated entries, and a copy in both the
--    train and test sets would inflate scores. The lowest customer_id is kept.
--  * Excludes `duration` (target leakage: only known after the call) and raw `pdays`
--    (999 = "never contacted"), replaced by the flag previously_contacted.
DROP TABLE IF EXISTS crm_analytics.customer_ml_features;

CREATE TABLE crm_analytics.customer_ml_features
STORED AS ORC
AS
SELECT
  MIN(customer_id)                           AS customer_id,
  age, job, marital, education, credit_default, housing, loan,
  contact, month, day_of_week, campaign,
  CASE WHEN pdays <> 999 THEN 1 ELSE 0 END   AS previously_contacted,
  previous, poutcome,
  emp_var_rate, cons_price_idx, cons_conf_idx, euribor3m, nr_employed,
  subscribed
FROM crm_analytics.customer_data
GROUP BY age, job, marital, education, credit_default, housing, loan, contact, month,
         day_of_week, duration, campaign, pdays, previous, poutcome, emp_var_rate,
         cons_price_idx, cons_conf_idx, euribor3m, nr_employed, subscribed;
