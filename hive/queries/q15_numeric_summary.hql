-- title: Numeric column statistics
-- description: Minimum, maximum, mean, standard deviation and approximate median from Hive.
SELECT 'age' AS feature, MIN(age) AS min_value, MAX(age) AS max_value, ROUND(AVG(age), 3) AS mean, ROUND(STDDEV_SAMP(age), 3) AS std_dev, PERCENTILE_APPROX(CAST(age AS DOUBLE), 0.5) AS median_approx FROM customer_data
UNION ALL SELECT 'campaign', MIN(campaign), MAX(campaign), ROUND(AVG(campaign), 3), ROUND(STDDEV_SAMP(campaign), 3), PERCENTILE_APPROX(CAST(campaign AS DOUBLE), 0.5) FROM customer_data
UNION ALL SELECT 'previous', MIN(previous), MAX(previous), ROUND(AVG(previous), 3), ROUND(STDDEV_SAMP(previous), 3), PERCENTILE_APPROX(CAST(previous AS DOUBLE), 0.5) FROM customer_data
UNION ALL SELECT 'duration (excluded from model)', MIN(duration), MAX(duration), ROUND(AVG(duration), 3), ROUND(STDDEV_SAMP(duration), 3), PERCENTILE_APPROX(CAST(duration AS DOUBLE), 0.5) FROM customer_data
UNION ALL SELECT 'emp_var_rate', MIN(emp_var_rate), MAX(emp_var_rate), ROUND(AVG(emp_var_rate), 3), ROUND(STDDEV_SAMP(emp_var_rate), 3), PERCENTILE_APPROX(emp_var_rate, 0.5) FROM customer_data
UNION ALL SELECT 'cons_price_idx', MIN(cons_price_idx), MAX(cons_price_idx), ROUND(AVG(cons_price_idx), 3), ROUND(STDDEV_SAMP(cons_price_idx), 3), PERCENTILE_APPROX(cons_price_idx, 0.5) FROM customer_data
UNION ALL SELECT 'cons_conf_idx', MIN(cons_conf_idx), MAX(cons_conf_idx), ROUND(AVG(cons_conf_idx), 3), ROUND(STDDEV_SAMP(cons_conf_idx), 3), PERCENTILE_APPROX(cons_conf_idx, 0.5) FROM customer_data
UNION ALL SELECT 'euribor3m', MIN(euribor3m), MAX(euribor3m), ROUND(AVG(euribor3m), 3), ROUND(STDDEV_SAMP(euribor3m), 3), PERCENTILE_APPROX(euribor3m, 0.5) FROM customer_data
UNION ALL SELECT 'nr_employed', MIN(nr_employed), MAX(nr_employed), ROUND(AVG(nr_employed), 3), ROUND(STDDEV_SAMP(nr_employed), 3), PERCENTILE_APPROX(nr_employed, 0.5) FROM customer_data;
