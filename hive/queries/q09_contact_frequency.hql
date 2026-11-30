-- title: Behaviour pattern - number of calls in this campaign
-- description: Does calling the same customer more often help? Conversion by contact count.
SELECT
  contact_bucket,
  COUNT(*)                                  AS customers,
  SUM(subscribed)                           AS subscribed,
  ROUND(100.0 * AVG(subscribed), 2)         AS subscription_rate_pct
FROM (
  SELECT subscribed,
         CASE WHEN campaign = 1 THEN '1 call'
              WHEN campaign = 2 THEN '2 calls'
              WHEN campaign = 3 THEN '3 calls'
              WHEN campaign <= 5 THEN '4-5 calls'
              WHEN campaign <= 10 THEN '6-10 calls'
              ELSE '11+ calls' END AS contact_bucket,
         CASE WHEN campaign <= 3 THEN campaign WHEN campaign <= 5 THEN 4
              WHEN campaign <= 10 THEN 6 ELSE 11 END AS bucket_order
  FROM customer_data
) t
GROUP BY contact_bucket, bucket_order
ORDER BY bucket_order;
