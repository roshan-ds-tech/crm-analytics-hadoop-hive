"""Dashboard data services. Every number shown comes from files produced by the real pipeline
(Hive query exports, the Hive-exported dataset, the trained model report) or from a live
HiveServer2 query. Nothing here invents values."""
from __future__ import annotations

import json
from datetime import datetime

import pandas as pd
import streamlit as st

from pipeline import hdfs, hive_client
from pipeline.config import settings


@st.cache_data(ttl=15, show_spinner=False)
def service_status() -> dict:
    return {"hive": hive_client.is_available(), "hdfs": hdfs.is_available()}


@st.cache_data(show_spinner=False)
def manifest() -> dict | None:
    path = settings.hive_analytics_dir / "manifest.json"
    return json.loads(path.read_text()) if path.exists() else None


@st.cache_data(show_spinner=False)
def hive_result(query_id: str) -> pd.DataFrame | None:
    path = settings.hive_analytics_dir / f"{query_id}.csv"
    return pd.read_csv(path) if path.exists() else None


def query_sql(query_id: str) -> str:
    path = settings.hive_queries_dir / f"{query_id}.hql"
    if path.exists():
        return path.read_text()
    entry = next((q for q in (manifest() or {}).get("queries", []) if q["id"] == query_id), None)
    return (entry or {}).get("sql", "")


def run_live(query_id: str) -> tuple[pd.DataFrame, float]:
    """Execute the query on HiveServer2 right now (not cached)."""
    return hive_client.query(query_sql(query_id))


@st.cache_data(show_spinner=False)
def customer_data() -> pd.DataFrame | None:
    p = settings.customer_data_csv
    return pd.read_csv(p) if p.exists() else None


@st.cache_data(show_spinner=False)
def raw_validation() -> dict | None:
    p = settings.processed_dir / "raw_validation_report.json"
    return json.loads(p.read_text()) if p.exists() else None


@st.cache_data(show_spinner=False)
def model_report() -> dict | None:
    p = settings.model_report_path
    return json.loads(p.read_text()) if p.exists() else None


@st.cache_data(show_spinner=False)
def evidence(name: str) -> dict | None:
    p = settings.evidence_dir / name
    return json.loads(p.read_text()) if p.exists() else None


def fmt_time(iso: str | None) -> str:
    if not iso:
        return "unknown"
    try:
        return datetime.fromisoformat(iso).strftime("%d %b %Y, %H:%M")
    except ValueError:
        return iso


def mode_banner() -> None:
    """Tell the viewer whether Hive is live or the page shows previously exported Hive results."""
    from components import ui
    m = manifest()
    status = service_status()
    if status["hive"]:
        ui.banner("live", f"<b>Live mode.</b> HiveServer2 is running at <code>{settings.hive_host}:"
                  f"{settings.hive_port}</code>. Saved results come from the Hive run of "
                  f"{fmt_time(m and m['generated_at'])}. Use <b>Re-run on Hive</b> to execute a query now.")
    elif m:
        ui.banner("offline", f"<b>Offline report mode.</b> Hive is not running. Showing results exported "
                  f"from {m['engine']} on {fmt_time(m['generated_at'])}. Start the services with "
                  "<code>./scripts/start.sh</code> for live queries.")
    else:
        ui.banner("error", "<b>No Hive results yet.</b> Run <code>./scripts/start.sh --services-only</code> "
                  "then <code>./scripts/run_pipeline.sh</code>.")


def hive_chip() -> tuple[str, str]:
    return ("HiveServer2 live", "live") if service_status()["hive"] else ("Offline report mode", "off")
