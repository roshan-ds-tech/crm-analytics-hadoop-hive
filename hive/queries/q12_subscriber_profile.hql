-- title: Customer segment comparison - subscribers vs non-subscribers
-- description: Average profile of each outcome group.
SELECT
  y                                                          AS subscribed_term_deposit,
  COUNT(*)                                                   AS customers,
  ROUND(AVG(age), 1)                                         AS avg_age,
  ROUND(AVG(campaign), 2)                                    AS avg_calls_this_campaign,
  ROUND(100.0 * AVG(CASE WHEN pdays <> 999 THEN 1 ELSE 0 END), 2) AS pct_previously_contacted,
  ROUND(100.0 * AVG(CASE WHEN contact = 'cellular' THEN 1 ELSE 0 END), 2) AS pct_cellular,
  ROUND(AVG(euribor3m), 3)                                   AS avg_euribor3m,
  ROUND(AVG(emp_var_rate), 3)                                AS avg_emp_var_rate,
  ROUND(AVG(duration), 1)                                    AS avg_call_duration_sec
FROM customer_data
GROUP BY y;
