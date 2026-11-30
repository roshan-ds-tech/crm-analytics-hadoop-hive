"""FastAPI backend for the React website.

Serves the real pipeline outputs (HiveQL results exported from HiveServer2, the Hive customer export,
the trained model report), runs HiveQL live on HiveServer2, scores customers with the saved
scikit-learn pipeline, and serves the built React app (frontend/dist) on the same port.

Run:  .venv/bin/uvicorn api.main:app --host 127.0.0.1 --port 8600   (or ./scripts/start.sh)
"""
from __future__ import annotations

import json
import math
from functools import lru_cache
from pathlib import Path

import pandas as pd
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from ml.predict import load_bundle, predict
from ml.preprocess import SchemaError
from pipeline import hdfs, hive_client
from pipeline.config import PROJECT_ROOT, settings

app = FastAPI(title="CRM Insight API", version="1.0.0",
              description="Hive analytics, model results and predictions for the CRM project.")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
                   allow_methods=["GET", "POST"], allow_headers=["*"])

DIST = PROJECT_ROOT / "frontend" / "dist"
EXPORT_GROUPS = {
    "hive": settings.hive_analytics_dir,
    "model": settings.exports_dir,
    "reporting": settings.reporting_dir,
    "processed": settings.processed_dir,
}


# ------------------------------------------------------------------ helpers
def clean(value):
    """Make pandas/numpy values JSON-safe (NaN -> None)."""
    if isinstance(value, float) and (math.isnan(value) or math.isinf(value)):
        return None
    if hasattr(value, "item"):
        return clean(value.item())
    return value


def frame(df: pd.DataFrame) -> dict:
    return {"columns": list(df.columns),
            "rows": [[clean(v) for v in row] for row in df.itertuples(index=False)]}


def read_json(path: Path) -> dict:
    if not path.exists():
        raise HTTPException(404, f"{path.name} not found. Run ./scripts/run_pipeline.sh")
    return json.loads(path.read_text())


def manifest() -> dict:
    return read_json(settings.hive_analytics_dir / "manifest.json")


def query_meta(query_id: str) -> dict:
    meta = next((q for q in manifest()["queries"] if q["id"] == query_id), None)
    if meta is None:
        raise HTTPException(404, f"Unknown query {query_id}")
    return meta


def query_sql(query_id: str, meta: dict) -> str:
    path = settings.hive_queries_dir / f"{query_id}.hql"
    return path.read_text() if path.exists() else meta.get("sql", "")


def hive_rows(query_id: str) -> dict:
    path = settings.hive_analytics_dir / f"{query_id}.csv"
    if not path.exists():
        raise HTTPException(404, f"No saved result for {query_id}")
    return frame(pd.read_csv(path))


@lru_cache(maxsize=1)
def customers() -> pd.DataFrame:
    return pd.read_csv(settings.customer_data_csv)


# ------------------------------------------------------------------ status & overview
@app.get("/api/status")
def status() -> dict:
    return {"hdfs": hdfs.is_available(), "hive": hive_client.is_available(),
            "hive_endpoint": f"{settings.hive_host}:{settings.hive_port}", "hdfs_uri": settings.hdfs_uri}


@app.get("/api/overview")
def overview() -> dict:
    m = manifest()
    report = read_json(settings.model_report_path)
    tables = read_json(settings.evidence_dir / "hive_tables.json")
    upload = read_json(settings.evidence_dir / "hdfs_upload.json")
    selected = next(x for x in report["models"] if x["model"] == report["selected_model"])
    return {
        "engine": m["engine"], "generated_at": m["generated_at"], "query_count": len(m["queries"]),
        "totals": hive_rows("q01_total_customers"),
        "findings": {qid: hive_rows(qid) for qid in (
            "q02_target_distribution", "q03_age_group", "q07_contact_method",
            "q08_previous_campaign_outcome", "q09_contact_frequency", "q10_monthly_pattern",
            "q16_score_band_validation") if (settings.hive_analytics_dir / f"{qid}.csv").exists()},
        "model": {"selected": report["selected_model"], "test": selected["test"],
                  "threshold": selected["threshold"], "baseline": report["baseline"],
                  "positive_rate": report["positive_rate"]["test"]},
        "storage": {"hdfs_file": upload["hdfs_uri"], "hdfs_bytes": upload["hdfs_bytes"],
                    "hdfs_lines": upload["hdfs_lines"], "tables": tables["storage"],
                    "row_counts": tables["row_counts"], "hive_version": tables["hive_version"]},
    }


# ------------------------------------------------------------------ Hive
@app.get("/api/queries")
def list_queries() -> dict:
    m = manifest()
    return {"engine": m["engine"], "generated_at": m["generated_at"], "queries": m["queries"]}


@app.get("/api/queries/{query_id}")
def get_query(query_id: str) -> dict:
    meta = query_meta(query_id)
    return {"meta": meta, "sql": query_sql(query_id, meta), "result": hive_rows(query_id), "source": "saved"}


@app.post("/api/queries/{query_id}/run")
def run_query(query_id: str) -> dict:
    """Execute the query on HiveServer2 now (blocking; FastAPI runs it in a worker thread)."""
    meta = query_meta(query_id)
    if not hive_client.is_available():
        raise HTTPException(503, "HiveServer2 is not running. Start it with ./scripts/start.sh")
    try:
        df, secs = hive_client.query(query_sql(query_id, meta))
    except Exception as exc:  # surface Hive's own error message
        raise HTTPException(502, f"Hive error: {exc}") from exc
    return {"meta": meta, "result": frame(df), "seconds": round(secs, 2), "source": "live"}


# ------------------------------------------------------------------ dataset
@app.get("/api/dataset")
def dataset(offset: int = Query(0, ge=0), limit: int = Query(50, ge=1, le=500),
            search: str | None = None) -> dict:
    df = customers()
    if search:
        mask = df.astype(str).apply(lambda col: col.str.contains(search, case=False, regex=False)).any(axis=1)
        df = df[mask]
    page = df.iloc[offset:offset + limit]
    return {"total": len(df), "offset": offset, "limit": limit, **frame(page)}


@app.get("/api/dataset/summary")
def dataset_summary() -> dict:
    df = customers()
    validation = read_json(settings.processed_dir / "raw_validation_report.json")
    columns = []
    for c in df.columns:
        s = df[c]
        info = {"name": c, "dtype": str(s.dtype), "distinct": int(s.nunique())}
        if pd.api.types.is_numeric_dtype(s):
            info.update(min=clean(s.min()), max=clean(s.max()), mean=clean(round(s.mean(), 3)))
        else:
            info.update(unknown=int((s == "unknown").sum()),
                        top=[[k, int(v)] for k, v in s.value_counts().head(5).items()])
        columns.append(info)
    return {"rows": len(df), "columns": columns, "validation": validation,
            "evidence": {"hdfs": read_json(settings.evidence_dir / "hdfs_upload.json"),
                         "hive": read_json(settings.evidence_dir / "hive_tables.json")}}


# ------------------------------------------------------------------ model
@app.get("/api/model")
def model() -> dict:
    return read_json(settings.model_report_path)


@app.get("/api/model/test-predictions")
def test_predictions() -> dict:
    """Held-out probabilities and labels, so the UI can recompute metrics for any threshold."""
    path = settings.exports_dir / "test_predictions.csv"
    if not path.exists():
        raise HTTPException(404, "No test predictions. Run ./scripts/run_pipeline.sh")
    df = pd.read_csv(path)
    return {"model": str(df["model"].iat[0]), "probability": df["predicted_probability"].round(4).tolist(),
            "actual": df["actual_subscribed"].astype(int).tolist()}


@app.get("/api/model/schema")
def model_schema() -> dict:
    try:
        bundle = load_bundle()
    except FileNotFoundError as exc:
        raise HTTPException(404, str(exc)) from exc
    return {"model": bundle["model_name"], "threshold": bundle["threshold"],
            "trained_at": bundle["trained_at"], "schema": bundle["feature_schema"],
            "test_metrics": bundle["test_metrics"]}


class PredictRequest(BaseModel):
    features: dict


@app.post("/api/predict")
def predict_customer(body: PredictRequest) -> dict:
    try:
        row = predict(body.features).iloc[0]
    except SchemaError as exc:
        raise HTTPException(422, str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(404, str(exc)) from exc
    return {"probability": float(row["probability_yes"]), "prediction": row["prediction"],
            "threshold": float(row["decision_threshold"]), "model": row["model"],
            "warnings": [w for w in str(row["warnings"]).split("; ") if w]}


# ------------------------------------------------------------------ exports
@app.get("/api/exports")
def exports() -> dict:
    groups = {}
    for name, folder in EXPORT_GROUPS.items():
        files = sorted(p for p in folder.glob("*") if p.is_file() and p.suffix in (".csv", ".json"))
        groups[name] = [{"name": p.name, "bytes": p.stat().st_size} for p in files]
    return groups


@app.get("/api/exports/{group}/{name}")
def download(group: str, name: str):
    folder = EXPORT_GROUPS.get(group)
    if folder is None:
        raise HTTPException(404, "Unknown export group")
    path = (folder / name).resolve()
    if path.parent != folder.resolve() or not path.is_file():  # blocks ../ traversal
        raise HTTPException(404, "File not found")
    return FileResponse(path, filename=path.name)


# ------------------------------------------------------------------ React app
if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def spa(full_path: str):
        if full_path.startswith("api/"):  # unknown API routes are real 404s, not the web page
            raise HTTPException(404, "Not found")
        candidate = (DIST / full_path).resolve()
        if full_path and candidate.is_file() and DIST.resolve() in candidate.parents:
            return FileResponse(candidate)
        return FileResponse(DIST / "index.html")
