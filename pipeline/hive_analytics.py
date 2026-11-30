"""Layer 3 — Run every HiveQL analytics query on HiveServer2 and save the results.

Outputs (read by the dashboards and the API):
  data/exports/hive_analytics/<query>.csv   one CSV per query
  data/exports/hive_analytics/manifest.json query text, timing, row counts, Hive version
"""
from __future__ import annotations

import json
from pathlib import Path

from pipeline import evidence, hive_client
from pipeline.config import settings


def parse_header(sql: str) -> dict:
    meta = {}
    for line in sql.splitlines():
        if line.startswith("-- ") and ":" in line:
            key, value = line[3:].split(":", 1)
            meta[key.strip()] = value.strip()
    return meta


def query_files() -> list[Path]:
    return sorted(settings.hive_queries_dir.glob("q*.hql"))


def run_one(path: Path) -> dict:
    sql = path.read_text()
    df, secs = hive_client.query(sql)
    out = settings.hive_analytics_dir / f"{path.stem}.csv"
    df.to_csv(out, index=False)
    meta = parse_header(sql)
    return {"id": path.stem, "title": meta.get("title", path.stem),
            "description": meta.get("description", ""), "file": f"hive/queries/{path.name}",
            "rows": len(df), "seconds": round(secs, 2), "csv": out.name}


def main() -> dict:
    settings.hive_analytics_dir.mkdir(parents=True, exist_ok=True)
    version = hive_client.server_version()
    results = []
    for path in query_files():
        r = run_one(path)
        print(f"  {r['id']:<34} {r['rows']:>3} rows  {r['seconds']:>6.2f}s  {r['title']}")
        results.append(r)
    manifest = {"generated_at": evidence.now(), "engine": f"Apache Hive {version} (HiveServer2)",
                "database": settings.hive_database,
                "hiveserver2": f"{settings.hive_host}:{settings.hive_port}", "queries": results}
    (settings.hive_analytics_dir / "manifest.json").write_text(json.dumps(manifest, indent=2))
    evidence.write("hive_analytics_run.json", manifest)
    return manifest


if __name__ == "__main__":
    main()
