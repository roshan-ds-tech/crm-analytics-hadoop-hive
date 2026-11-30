-- title: Customer segment comparison - loan profile
-- description: Segments built from housing loan and personal loan status.
SELECT
  CONCAT('housing=', housing, ', personal=', loan) AS loan_segment,
  COUNT(*)                                  AS customers,
  SUM(subscribed)                           AS subscribed,
  ROUND(100.0 * AVG(subscribed), 2)         AS subscription_rate_pct,
  ROUND(AVG(age), 1)                        AS avg_age
FROM customer_data
GROUP BY housing, loan
ORDER BY customers DESC;
