-- title: Previous campaign outcome analysis
-- description: Customers who said yes in an earlier campaign are far more likely to say yes again.
SELECT
  poutcome                                  AS previous_outcome,
  COUNT(*)                                  AS customers,
  SUM(subscribed)                           AS subscribed,
  ROUND(100.0 * AVG(subscribed), 2)         AS subscription_rate_pct,
  ROUND(AVG(previous), 2)                   AS avg_previous_contacts
FROM customer_data
GROUP BY poutcome
ORDER BY subscription_rate_pct DESC;
