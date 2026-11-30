-- title: Target class distribution (term deposit subscription)
-- description: How many customers said yes or no. Shows the class imbalance the model must handle.
SELECT
  y                                                         AS subscribed_term_deposit,
  COUNT(*)                                                  AS customers,
  ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 2)        AS share_pct
FROM customer_data
GROUP BY y
ORDER BY customers DESC;
