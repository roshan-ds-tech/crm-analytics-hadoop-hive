-- title: Customer segment comparison - top segments by age group and job
-- description: Segments with at least 200 customers, ranked by conversion (window function RANK).
SELECT * FROM (
  SELECT
    age_group, job,
    COUNT(*)                                AS customers,
    ROUND(100.0 * AVG(subscribed), 2)       AS subscription_rate_pct,
    RANK() OVER (ORDER BY AVG(subscribed) DESC) AS conversion_rank
  FROM customer_data
  GROUP BY age_group, job
  HAVING COUNT(*) >= 200
) ranked
WHERE conversion_rank <= 15
ORDER BY conversion_rank;
