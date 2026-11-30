-- title: Customers by job category
-- description: Which occupations are most common and which respond best.
SELECT
  job,
  COUNT(*)                                  AS customers,
  SUM(subscribed)                           AS subscribed,
  ROUND(100.0 * AVG(subscribed), 2)         AS subscription_rate_pct,
  ROUND(AVG(age), 1)                        AS avg_age
FROM customer_data
GROUP BY job
ORDER BY customers DESC;
