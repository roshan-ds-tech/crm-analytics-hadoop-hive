import pandas as pd
import streamlit as st

from components import ui
from components.data import customer_data, hive_chip, raw_validation
from pipeline.config import settings

ui.page_header("Customer Dataset",
               f"Source: Hive table <code>{settings.hive_database}.customer_data</code> (ORC on HDFS), "
               "exported through HiveServer2. All statistics below are computed from that export.",
               eyebrow="Layer 1 · Data collection", chips=[hive_chip()])

df = customer_data()
if df is None:
    ui.banner("error", "<b>The Hive export is missing.</b> Run <code>./scripts/run_pipeline.sh</code>.")
    st.stop()

val = raw_validation()
ui.kpis([
    {"label": "Rows", "value": f"{len(df):,}", "sub": "one row per customer contact", "hl": True},
    {"label": "Columns", "value": df.shape[1], "sub": "21 source + 3 derived in Hive"},
    {"label": "Null values", "value": int(df.isna().sum().sum()), "sub": "missing values are coded 'unknown'"},
    {"label": "Exact duplicates", "value": val["exact_duplicate_rows"] if val else "–",
     "sub": "removed only from the ML feature table"},
])

tab_preview, tab_schema, tab_missing, tab_stats = st.tabs(["Preview", "Schema", "Unknown values", "Statistics"])
with tab_preview:
    st.dataframe(df.head(300), width="stretch", height=440, hide_index=True,
                 column_config={"customer_id": st.column_config.NumberColumn("id", format="%d"),
                                "subscribed": st.column_config.CheckboxColumn("subscribed")})
with tab_schema:
    schema = pd.DataFrame({"column": df.columns, "dtype": df.dtypes.astype(str).values,
                           "distinct values": [df[c].nunique() for c in df.columns],
                           "example": [str(df[c].iat[0]) for c in df.columns]})
    st.dataframe(schema, hide_index=True, width="stretch", height=440)
with tab_missing:
    cat_cols = df.select_dtypes(exclude="number").columns
    unknown = pd.DataFrame({"column": cat_cols, "unknown": [(df[c] == "unknown").sum() for c in cat_cols]})
    unknown["share"] = 100 * unknown["unknown"] / len(df)
    unknown = unknown[unknown["unknown"] > 0].sort_values("unknown", ascending=False)
    st.caption("There are no NULLs. Missing categorical values are the string **unknown**, and the model "
               "keeps **unknown** as its own category.")
    st.dataframe(unknown, hide_index=True, width="stretch", column_config={
        "share": st.column_config.ProgressColumn("share of rows", format="%.2f%%", min_value=0,
                                                 max_value=float(unknown["share"].max()))})
with tab_stats:
    st.dataframe(df.drop(columns=["customer_id"]).describe().T.round(3), width="stretch")
    if val:
        with st.expander("Raw file validation report (before HDFS upload)"):
            st.json(val)
