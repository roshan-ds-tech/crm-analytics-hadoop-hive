-- title: Customers by marital status
-- description: Note that "divorced" in this dataset means divorced or widowed.
SELECT
  marital,
  COUNT(*)                                  AS customers,
  SUM(subscribed)                           AS subscribed,
  ROUND(100.0 * AVG(subscribed), 2)         AS subscription_rate_pct
FROM customer_data
GROUP BY marital
ORDER BY customers DESC;
