-- EXTERNAL table over the raw CSV already uploaded to HDFS.
-- Hive only stores the schema in the metastore; the data stays at the HDFS location below,
-- and DROP TABLE would not delete it ("schema-on-read").
-- OpenCSVSerde parses the semicolon-separated, double-quoted file; it reads every column as STRING.
-- The source column "default" is renamed credit_default (DEFAULT is a reserved word) and
-- dotted names such as emp.var.rate become emp_var_rate.
DROP TABLE IF EXISTS crm_analytics.customer_raw;

CREATE EXTERNAL TABLE crm_analytics.customer_raw (
  age STRING, job STRING, marital STRING, education STRING, credit_default STRING,
  housing STRING, loan STRING, contact STRING, month STRING, day_of_week STRING,
  duration STRING, campaign STRING, pdays STRING, previous STRING, poutcome STRING,
  emp_var_rate STRING, cons_price_idx STRING, cons_conf_idx STRING, euribor3m STRING,
  nr_employed STRING, y STRING
)
ROW FORMAT SERDE 'org.apache.hadoop.hive.serde2.OpenCSVSerde'
WITH SERDEPROPERTIES ('separatorChar' = ';', 'quoteChar' = '"')
STORED AS TEXTFILE
LOCATION '${HDFS_RAW_LOCATION}'
TBLPROPERTIES ('skip.header.line.count' = '1');
