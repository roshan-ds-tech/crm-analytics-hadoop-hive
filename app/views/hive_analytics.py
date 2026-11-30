import streamlit as st

from components import charts, ui
from components.data import hive_chip, hive_result, manifest, mode_banner, query_sql, run_live, service_status

ui.page_header("Hive Analytics",
               "Every table and chart on this page is the output of a HiveQL query executed by Apache "
               "Hive (HiveServer2) over the ORC table <code>crm_analytics.customer_data</code> on HDFS.",
               eyebrow="Layer 3 · HiveQL processing", chips=[hive_chip()])
mode_banner()

m = manifest()
if not m:
    st.stop()
meta = {q["id"]: q for q in m["queries"]}
overall = hive_result("q01_total_customers")
overall_rate = float(overall["subscription_rate_pct"].iat[0]) if overall is not None else None


def rate_table(df):
    cfg = {}
    for col in df.columns:
        if col.endswith("rate_pct"):
            cfg[col] = st.column_config.ProgressColumn(col.replace("_", " "), format="%.2f%%", min_value=0,
                                                       max_value=float(df[col].max()))
        elif col in ("customers", "subscribed"):
            cfg[col] = st.column_config.NumberColumn(col, format="localized")
    st.dataframe(df, hide_index=True, width="stretch", column_config=cfg)


def query_panel(qid: str) -> None:
    """HiveQL source, execution facts, and a button that executes it live on HiveServer2."""
    q = meta.get(qid, {})
    with st.expander(f"HiveQL  ·  {q.get('file', qid)}  ·  {q.get('rows', '?')} rows in {q.get('seconds', '?')} s",
                     icon=":material/code:"):
        st.code(query_sql(qid), language="sql")
        if st.button("Re-run on Hive", key=f"run_{qid}", icon=":material/play_arrow:", type="primary",
                     disabled=not service_status()["hive"], help="Executes this query on HiveServer2 now"):
            with st.spinner("Hive is executing the query (MapReduce, local mode)…"):
                try:
                    live, secs = run_live(qid)
                    st.success(f"Executed live on HiveServer2 in {secs:.1f} s · {len(live)} rows.")
                    st.dataframe(live, hide_index=True, width="stretch")
                except Exception as exc:  # show the Hive error, keep the page alive
                    st.error(f"Hive query failed: {exc}")


def breakdown(qid: str, category: str, sort: bool = True) -> None:
    df = hive_result(qid)
    if df is None:
        st.info("Result not available.")
        return
    ui.section(meta[qid]["title"], meta[qid]["description"])
    a, b = st.columns([3, 2], gap="medium")
    a.plotly_chart(charts.rate_bars(df, category, overall_rate, "Subscription rate", sort=sort),
                   width="stretch", config={"displayModeBar": False})
    b.plotly_chart(charts.count_bars(df, category, "Number of customers", sort=sort),
                   width="stretch", config={"displayModeBar": False})
    rate_table(df)
    query_panel(qid)


# ---------------------------------------------------------------- headline
if overall is not None:
    o = overall.iloc[0]
    ui.kpis([
        {"label": "Total customers", "value": f"{int(o.total_customers):,}", "sub": "COUNT(*) on customer_data"},
        {"label": "Subscribed", "value": f"{int(o.subscribed_customers):,}", "sub": "y = 'yes'"},
        {"label": "Subscription rate", "value": f"{o.subscription_rate_pct:.2f}%", "sub": "about 1 in 9", "hl": True},
        {"label": "Average age", "value": f"{o.avg_age:.1f}", "sub": f"{int(o.distinct_job_categories)} job categories"},
    ])
dist = hive_result("q02_target_distribution")
left, right = st.columns([1, 2], gap="large")
with left:
    if dist is not None:
        d = dist.sort_values("subscribed_term_deposit")
        st.plotly_chart(charts.donut(d["subscribed_term_deposit"], d["customers"], "Term deposit subscription"),
                        width="stretch", config={"displayModeBar": False})
with right:
    ui.card("Class imbalance", "<p>Only about <b>1 in 9</b> customers subscribed. A model that always "
            "answers <i>no</i> would already be ~89% accurate, so this project judges models by "
            "precision, recall, F1 and PR-AUC rather than accuracy.</p>")
    query_panel("q01_total_customers")
    query_panel("q02_target_distribution")

# ---------------------------------------------------------------- explorer
GROUPS = {
    "Demographics": {"Age group": ("q03_age_group", "age_group", False), "Job": ("q04_job", "job", True),
                     "Marital status": ("q05_marital", "marital", True),
                     "Education": ("q06_education", "education", True)},
    "Campaign behaviour": {"Contact method": ("q07_contact_method", "contact", True),
                           "Previous outcome": ("q08_previous_campaign_outcome", "previous_outcome", True),
                           "Calls per campaign": ("q09_contact_frequency", "contact_bucket", False),
                           "Contact month": ("q10_monthly_pattern", "month", False)},
    "Segments": {"Loan profile": "q11", "Yes vs No profile": "q12", "Top segments": "q13"},
    "Quality & model": {"Data quality": "q14", "Numeric statistics": "q15", "Model check": "q16"},
}
ui.section("Explore the analyses", "Pick a group, then an analysis.", "→")
tabs = st.tabs(list(GROUPS))
for tab, (group, items) in zip(tabs, GROUPS.items()):
    with tab:
        pick = st.pills("Analysis", list(items), default=list(items)[0], key=f"pick_{group}",
                        label_visibility="collapsed")
        target = items.get(pick or list(items)[0])
        if isinstance(target, tuple):
            breakdown(*target)
        elif target == "q11":
            breakdown("q11_financial_segments", "loan_segment")
        elif target == "q12":
            ui.section(meta["q12_subscriber_profile"]["title"], meta["q12_subscriber_profile"]["description"])
            prof = hive_result("q12_subscriber_profile")
            st.dataframe(prof.set_index("subscribed_term_deposit").T, width="stretch")
            st.caption("Subscribers were called fewer times, far more often on a mobile phone, and had more "
                       "often been contacted before. The huge gap in average call duration is exactly why "
                       "`duration` would leak the answer into the model.")
            query_panel("q12_subscriber_profile")
        elif target == "q13":
            q = meta["q13_age_job_segments"]
            ui.section(q["title"], q["description"])
            seg = hive_result("q13_age_job_segments").copy()
            seg["segment"] = seg["age_group"].str[3:] + " · " + seg["job"]
            st.plotly_chart(charts.rate_bars(seg, "segment", overall_rate, "Best-converting segments"),
                            width="stretch", config={"displayModeBar": False})
            rate_table(seg.drop(columns="segment"))
            query_panel("q13_age_job_segments")
        elif target == "q14":
            ui.section(meta["q14_data_quality"]["title"], meta["q14_data_quality"]["description"])
            dq = hive_result("q14_data_quality").sort_values("unknown_count", ascending=False)
            dq["unknown_rate_pct"] = (100 * dq["unknown_count"] / dq["total"]).round(2)
            rate_table(dq)
            query_panel("q14_data_quality")
        elif target == "q15":
            ui.section(meta["q15_numeric_summary"]["title"], meta["q15_numeric_summary"]["description"])
            st.dataframe(hive_result("q15_numeric_summary"), hide_index=True, width="stretch")
            query_panel("q15_numeric_summary")
        elif target == "q16":
            q16 = meta.get("q16_score_band_validation")
            if not q16:
                st.info("Run the full pipeline to write predictions back to Hive.")
                continue
            ui.section(q16["title"], f"{q16['description']} If the model ranks customers well, the actual "
                       "rate should rise with the predicted band.")
            sb = hive_result("q16_score_band_validation").rename(
                columns={"actual_subscription_rate_pct": "subscription_rate_pct"})
            st.plotly_chart(charts.rate_bars(sb, "score_band", overall_rate,
                                             "Actual subscription rate by predicted band", sort=False),
                            width="stretch", config={"displayModeBar": False})
            rate_table(sb)
            query_panel("q16_score_band_validation")
