"""Publish results: reporting CSVs (star-style layout) + predictions written back to HDFS/Hive.

data/exports/reporting/
  fact_customers.csv          one row per customer (from Hive) + model score
  agg_<query>.csv             every HiveQL analytics result
  model_metrics.csv           long format: model, dataset, metric, value
  feature_importance.csv      permutation importance of the selected model
  data_dictionary.csv         column descriptions

The scored customer file is also written back to HDFS and registered as the Hive external table
crm_analytics.customer_predictions, so predictions can be queried with HiveQL too.
"""
from __future__ import annotations

import json
import shutil

import pandas as pd

from ml.predict import load_bundle
from ml.preprocess import FEATURE_DESCRIPTIONS, FEATURES, load_dataset, split
from pipeline import evidence, hdfs, hive_client
from pipeline.config import settings

HDFS_PRED_DIR = f"{settings.hdfs_project_dir}/exports/customer_predictions"


def build_fact_table() -> pd.DataFrame:
    customers = pd.read_csv(settings.customer_data_csv)
    ml = load_dataset(settings.ml_dataset_csv)
    _, _, _, _, id_train, id_test = split(ml)
    bundle = load_bundle()
    ml["predicted_probability"] = bundle["pipeline"].predict_proba(ml[FEATURES])[:, 1].round(4)
    ml["predicted_subscribed"] = (ml["predicted_probability"] >= bundle["threshold"]).astype(int)
    ml["model_split"] = "excluded"
    ml.loc[ml["customer_id"].isin(id_train), "model_split"] = "train (in-sample score)"
    ml.loc[ml["customer_id"].isin(id_test), "model_split"] = "test (held-out score)"
    fact = customers.merge(ml[["customer_id", "predicted_probability", "predicted_subscribed", "model_split"]],
                           on="customer_id", how="left")
    fact["model_split"] = fact["model_split"].fillna("duplicate record (not scored)")
    fact["score_band"] = pd.cut(fact["predicted_probability"], [0, 0.1, 0.2, 0.4, 0.6, 1.0001],
                                labels=["0-10%", "10-20%", "20-40%", "40-60%", "60-100%"], right=False)
    return fact


def write_back_to_hive(fact: pd.DataFrame) -> dict:
    """Upload the scored customers to HDFS and expose them as a Hive external table."""
    tmp = settings.processed_dir / "customer_predictions.csv"
    cols = ["customer_id", "predicted_probability", "predicted_subscribed", "model_split", "score_band"]
    fact[cols].dropna(subset=["predicted_probability"]).to_csv(tmp, index=False, header=False)
    hdfs.mkdir(HDFS_PRED_DIR)
    hdfs.put(tmp, HDFS_PRED_DIR)
    db = settings.hive_database
    with hive_client.connect(db) as conn:
        cur = conn.cursor()
        cur.execute("DROP TABLE IF EXISTS customer_predictions")
        cur.execute(f"""
            CREATE EXTERNAL TABLE customer_predictions (
              customer_id BIGINT, predicted_probability DOUBLE, predicted_subscribed INT,
              model_split STRING, score_band STRING)
            ROW FORMAT DELIMITED FIELDS TERMINATED BY ','
            STORED AS TEXTFILE
            LOCATION '{hdfs.uri(HDFS_PRED_DIR)}'""")
    check_sql = """
        SELECT p.score_band, COUNT(*) AS customers,
               ROUND(100.0 * AVG(c.subscribed), 2) AS actual_subscription_rate_pct
        FROM customer_predictions p JOIN customer_data c ON p.customer_id = c.customer_id
        WHERE p.model_split LIKE 'test%'
        GROUP BY p.score_band ORDER BY p.score_band"""
    df, secs = hive_client.query(check_sql)
    df.to_csv(settings.hive_analytics_dir / "q16_score_band_validation.csv", index=False)
    manifest_path = settings.hive_analytics_dir / "manifest.json"
    manifest = json.loads(manifest_path.read_text())
    manifest["queries"] = [q for q in manifest["queries"] if q["id"] != "q16_score_band_validation"]
    manifest["queries"].append({
        "id": "q16_score_band_validation",
        "title": "Model check in Hive - actual subscription rate by predicted score band (test set)",
        "description": "Joins the predictions table (written back to HDFS) with customer_data.",
        "file": "pipeline/publish_results.py", "sql": " ".join(check_sql.split()),
        "rows": len(df), "seconds": round(secs, 2), "csv": "q16_score_band_validation.csv"})
    manifest_path.write_text(json.dumps(manifest, indent=2))
    print(df.to_string(index=False))
    return {"hdfs_path": hdfs.uri(HDFS_PRED_DIR), "hive_table": f"{db}.customer_predictions",
            "score_band_check": df.to_dict(orient="records")}


def main() -> None:
    out = settings.reporting_dir
    out.mkdir(parents=True, exist_ok=True)
    fact = build_fact_table()
    fact.to_csv(out / "fact_customers.csv", index=False)
    print(f"  fact_customers.csv: {len(fact):,} rows")

    for csv in sorted(settings.hive_analytics_dir.glob("q*.csv")):
        shutil.copy(csv, out / f"agg_{csv.stem}.csv")

    report = json.loads(settings.model_report_path.read_text())
    rows = []
    for m in report["models"]:
        for k, v in m["cv_mean"].items():
            rows.append({"model": m["model"], "selected": m["model"] == report["selected_model"],
                         "dataset": "cross-validation (train)", "metric": k, "value": round(v, 4)})
        for k, v in m["test"].items():
            if k == "confusion_matrix":
                for ck, cv in v.items():
                    rows.append({"model": m["model"], "selected": m["model"] == report["selected_model"],
                                 "dataset": "test", "metric": f"cm_{ck}", "value": cv})
            else:
                rows.append({"model": m["model"], "selected": m["model"] == report["selected_model"],
                             "dataset": "test", "metric": k, "value": round(v, 4)})
    pd.DataFrame(rows).to_csv(out / "model_metrics.csv", index=False)
    shutil.copy(settings.exports_dir / "feature_importance.csv", out / "feature_importance.csv")

    dictionary = {**FEATURE_DESCRIPTIONS,
                  "customer_id": "Row number in the source file (assigned in Hive)",
                  "age_group": "Age band computed in Hive", "duration": "Last call duration in seconds "
                  "(analytics only; excluded from the model because it leaks the outcome)",
                  "pdays": "Days since previous campaign contact (999 = never)",
                  "y": "Subscribed to a term deposit (yes/no) - actual outcome",
                  "subscribed": "1 if y = yes", "predicted_probability": "Model-estimated probability of yes",
                  "predicted_subscribed": "1 if probability >= decision threshold",
                  "model_split": "Whether the score is held-out (test) or in-sample (train)",
                  "score_band": "Predicted probability band"}
    pd.DataFrame([{"column": k, "description": v} for k, v in dictionary.items()]).to_csv(
        out / "data_dictionary.csv", index=False)

    result = {"timestamp": evidence.now(), "files": sorted(p.name for p in out.glob("*.csv"))}
    if hive_client.is_available() and hdfs.is_available():
        result["write_back"] = write_back_to_hive(fact)
    else:
        print("  Hive/HDFS not running: skipped writing predictions back to HDFS/Hive")
    evidence.write("publish_results.json", result)
    print(f"  {len(result['files'])} CSV files in {out.relative_to(settings.exports_dir.parent.parent)}")


if __name__ == "__main__":
    main()
