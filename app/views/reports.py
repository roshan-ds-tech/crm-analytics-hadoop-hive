import io
import json
import zipfile

import streamlit as st

from components import ui
from components.data import fmt_time, manifest, model_report
from pipeline.config import settings

ui.page_header("Reports & Exports",
               "Downloads of real pipeline outputs. CSVs are UTF-8 and comma-separated with a header row, "
               "so Excel, Google Sheets or any BI tool can open them.", eyebrow="Layer 5 · Outputs")


def zip_of(paths) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for p in paths:
            z.write(p, p.name)
    return buf.getvalue()


def file_button(label: str, path, help_text: str = "") -> None:
    if path.exists():
        st.download_button(label, path.read_bytes(), path.name, "text/csv", help=help_text,
                           icon=":material/download:", width="stretch", key=f"dl_{path.name}")
    else:
        st.button(f"{label} (not generated yet)", disabled=True, width="stretch", key=f"na_{path.name}")


m, r = manifest(), model_report()
a, b, c = st.columns(3, gap="medium")
with a, st.container(border=True, height="stretch"):
    st.markdown("##### :material/hive: Hive analytics")
    if m:
        st.caption(f"{len(m['queries'])} HiveQL results · {fmt_time(m['generated_at'])}")
        st.download_button("All Hive results (ZIP)", zip_of(sorted(settings.hive_analytics_dir.glob("*"))),
                           "hive_analytics.zip", "application/zip", icon=":material/folder_zip:",
                           width="stretch", type="primary")
    file_button("Customer data from Hive", settings.customer_data_csv)
with b, st.container(border=True, height="stretch"):
    st.markdown("##### :material/model_training: Model evaluation")
    st.caption("Metrics, importance and held-out predictions")
    file_button("Model comparison", settings.exports_dir / "model_comparison.csv")
    file_button("Feature importance", settings.exports_dir / "feature_importance.csv")
    file_button("Test-set predictions", settings.exports_dir / "test_predictions.csv",
                "Held-out customers: actual outcome, predicted probability and label")
    if r:
        st.download_button("Full model report (JSON)", json.dumps(r, indent=2), "model_report.json",
                           "application/json", icon=":material/download:", width="stretch")
with c, st.container(border=True, height="stretch"):
    st.markdown("##### :material/table_chart: Reporting dataset")
    files = sorted(settings.reporting_dir.glob("*.csv")) if settings.reporting_dir.exists() else []
    if files:
        st.caption(f"{len(files)} CSVs: scored customer fact table, Hive aggregates, metrics, dictionary")
        st.download_button("Reporting dataset (ZIP)", zip_of(files), "crm_reporting_dataset.zip",
                           "application/zip", icon=":material/folder_zip:", width="stretch", type="primary")
    else:
        st.caption("Run `./scripts/run_pipeline.sh` to generate it.")

if files:
    ui.section("Reporting files", number="→")
    st.dataframe([{"file": p.name, "size_kb": round(p.stat().st_size / 1024, 1)} for p in files],
                 hide_index=True, width="stretch")
