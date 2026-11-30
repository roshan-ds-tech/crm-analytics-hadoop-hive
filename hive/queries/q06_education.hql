-- title: Customers by education level
-- description: Education level against response rate.
SELECT
  education,
  COUNT(*)                                  AS customers,
  SUM(subscribed)                           AS subscribed,
  ROUND(100.0 * AVG(subscribed), 2)         AS subscription_rate_pct
FROM customer_data
GROUP BY education
ORDER BY subscription_rate_pct DESC;
