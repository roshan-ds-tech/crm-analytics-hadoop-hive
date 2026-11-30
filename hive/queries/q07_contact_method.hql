-- title: Customers by contact method
-- description: Cellular versus landline telephone contact.
SELECT
  contact,
  COUNT(*)                                  AS customers,
  SUM(subscribed)                           AS subscribed,
  ROUND(100.0 * AVG(subscribed), 2)         AS subscription_rate_pct,
  ROUND(AVG(campaign), 2)                   AS avg_contacts_this_campaign
FROM customer_data
GROUP BY contact
ORDER BY customers DESC;
