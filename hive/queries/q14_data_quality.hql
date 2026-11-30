-- title: Data quality - "unknown" values per categorical column
-- description: The dataset codes missing categorical values as "unknown" (there are no NULLs).
SELECT 'job' AS column_name, SUM(CASE WHEN job = 'unknown' THEN 1 ELSE 0 END) AS unknown_count, COUNT(*) AS total FROM customer_data
UNION ALL SELECT 'marital', SUM(CASE WHEN marital = 'unknown' THEN 1 ELSE 0 END), COUNT(*) FROM customer_data
UNION ALL SELECT 'education', SUM(CASE WHEN education = 'unknown' THEN 1 ELSE 0 END), COUNT(*) FROM customer_data
UNION ALL SELECT 'credit_default', SUM(CASE WHEN credit_default = 'unknown' THEN 1 ELSE 0 END), COUNT(*) FROM customer_data
UNION ALL SELECT 'housing', SUM(CASE WHEN housing = 'unknown' THEN 1 ELSE 0 END), COUNT(*) FROM customer_data
UNION ALL SELECT 'loan', SUM(CASE WHEN loan = 'unknown' THEN 1 ELSE 0 END), COUNT(*) FROM customer_data;
