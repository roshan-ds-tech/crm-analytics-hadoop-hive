-- title: Customers by age group
-- description: Customer count and subscription rate for each age band.
SELECT
  age_group,
  COUNT(*)                                  AS customers,
  SUM(subscribed)                           AS subscribed,
  ROUND(100.0 * AVG(subscribed), 2)         AS subscription_rate_pct,
  ROUND(AVG(campaign), 2)                   AS avg_contacts_this_campaign
FROM customer_data
GROUP BY age_group
ORDER BY age_group;
