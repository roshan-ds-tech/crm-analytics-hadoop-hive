"""Layer 4 input — Export the curated tables from Hive for the Python ML pipeline.

The ML model is trained only on data that has gone through HDFS -> Hive (ORC) -> HiveServer2.
"""
from __future__ import annotations

from pipeline import evidence, hive_client
from pipeline.config import settings


def main() -> dict:
    db = settings.hive_database
    settings.processed_dir.mkdir(parents=True, exist_ok=True)
    out = {}
    for table, path in (("customer_ml_features", settings.ml_dataset_csv),
                        ("customer_data", settings.customer_data_csv)):
        df, secs = hive_client.query(f"SELECT * FROM {db}.{table} ORDER BY customer_id")
        df.to_csv(path, index=False)
        print(f"  {db}.{table}: {len(df):,} rows x {df.shape[1]} cols in {secs:.1f}s -> "
              f"{path.relative_to(settings.processed_dir.parent.parent)}")
        out[table] = {"rows": len(df), "columns": list(df.columns), "seconds": round(secs, 2),
                      "file": str(path.relative_to(settings.processed_dir.parent.parent))}
    evidence.write("hive_export.json", {"timestamp": evidence.now(), "exports": out})
    return out


if __name__ == "__main__":
    main()
