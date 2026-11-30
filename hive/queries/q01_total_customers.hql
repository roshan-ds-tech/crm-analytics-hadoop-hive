-- title: Total customers and overall subscription rate
-- description: Headline numbers for the whole customer base.
SELECT
  COUNT(*)                                  AS total_customers,
  SUM(subscribed)                           AS subscribed_customers,
  COUNT(*) - SUM(subscribed)                AS not_subscribed_customers,
  ROUND(100.0 * AVG(subscribed), 2)         AS subscription_rate_pct,
  ROUND(AVG(age), 1)                        AS avg_age,
  COUNT(DISTINCT job)                       AS distinct_job_categories
FROM customer_data;
