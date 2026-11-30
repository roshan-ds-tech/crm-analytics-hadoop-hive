"""Layer 3 — Create the Hive database and tables, then verify them."""
from __future__ import annotations

from pipeline import evidence, hdfs, hive_client
from pipeline.config import settings
from pipeline.schema import EXPECTED_ROWS

SCRIPTS = [
    "01_create_database.hql",
    "02_customer_raw_external.hql",
    "03_customer_data_orc.hql",
    "04_customer_ml_features.hql",
]


def build() -> None:
    raw_location = hdfs.uri(settings.hdfs_raw_dir)
    for name in SCRIPTS:
        print(f"Running hive/schema/{name}")
        sql = (settings.hive_schema_dir / name).read_text()
        sql = sql.replace("${HDFS_RAW_LOCATION}", raw_location)
        with hive_client.connect() as conn:
            cur = conn.cursor()
            for stmt in hive_client.split_statements(sql):
                cur.execute(stmt)


def verify() -> dict:
    db = settings.hive_database
    tables, _ = hive_client.query(f"SHOW TABLES IN {db}")
    dbs, _ = hive_client.query("SHOW DATABASES", database="default")
    counts = {}
    for table in ("customer_raw", "customer_data", "customer_ml_features"):
        df, secs = hive_client.query(f"SELECT COUNT(*) AS n FROM {db}.{table}")
        counts[table] = {"rows": int(df.iat[0, 0]), "seconds": round(secs, 2)}
    locations = {}
    for table in ("customer_raw", "customer_data", "customer_ml_features"):
        desc, _ = hive_client.query(f"DESCRIBE FORMATTED {db}.{table}")
        flat = desc.fillna("").astype(str).apply(lambda r: " ".join(r).strip(), axis=1)
        locations[table] = {
            "location": next((l.split()[-1] for l in flat if l.startswith("Location:")), None),
            "table_type": next((l.split()[-1] for l in flat if l.startswith("Table Type:")), None),
            "input_format": next((l.split()[-1] for l in flat if l.startswith("InputFormat:")), None),
        }
    schema, _ = hive_client.query(f"DESCRIBE {db}.customer_data")
    result = {
        "timestamp": evidence.now(),
        "hive_version": hive_client.server_version(),
        "database_exists": db in set(dbs.iloc[:, 0]),
        "tables": sorted(tables.iloc[:, 0].tolist()),
        "row_counts": counts,
        "storage": locations,
        "customer_data_schema": schema.iloc[:, :2].values.tolist(),
        "row_count_matches_source": counts["customer_data"]["rows"] == EXPECTED_ROWS
                                    and counts["customer_raw"]["rows"] == EXPECTED_ROWS,
        "all_tables_on_hdfs": all(str(v["location"]).startswith("hdfs://") for v in locations.values()),
    }
    for k in ("hive_version", "database_exists", "tables", "row_counts",
              "row_count_matches_source", "all_tables_on_hdfs"):
        print(f"  {k}: {result[k]}")
    for t, v in locations.items():
        print(f"  {t}: {v['table_type']} @ {v['location']}")
    if not (result["database_exists"] and result["row_count_matches_source"] and result["all_tables_on_hdfs"]):
        raise SystemExit("Hive verification failed")
    evidence.write("hive_tables.json", result)
    return result


if __name__ == "__main__":
    build()
    verify()
