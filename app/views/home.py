import streamlit as st

from components import ui
from components.data import evidence, fmt_time, hive_chip, manifest, model_report

m, r, h = manifest(), model_report(), evidence("hive_tables.json")
ui.page_header(
    "Customer Relationship Management Data Analytics",
    "Bank customer records stored in <b>Hadoop HDFS</b>, analysed with <b>HiveQL</b> on "
    "<b>Apache Hive</b>, and used to train a model that estimates whether a customer will "
    "subscribe to a term deposit <i>before</i> the bank calls them.",
    eyebrow="An Apache Hive approach to predictive analytics",
    chips=[hive_chip(), ("Big Data Technology", "accent")])

sel = next((x for x in r["models"] if x["model"] == r["selected_model"]), None) if r else None
ui.kpis([
    {"label": "Customers in Hive", "value": f"{h['row_counts']['customer_data']['rows']:,}" if h else "–",
     "sub": "crm_analytics.customer_data (ORC)", "hl": True},
    {"label": "HiveQL analyses", "value": len(m["queries"]) if m else "–", "sub": "executed on HiveServer2"},
    {"label": "Selected model", "value": r["selected_model"] if r else "–", "sub": "best 5-fold CV PR-AUC"},
    {"label": "Test ROC-AUC", "value": f"{sel['test']['roc_auc']:.3f}" if sel else "–",
     "sub": f"recall {sel['test']['recall']:.0%} · precision {sel['test']['precision']:.0%}" if sel else ""},
])

ui.section("Pipeline", "Every number in this dashboard has travelled through these six stages.", "01")
ui.steps([
    ("Collect", "UCI Bank Marketing CSV validated: 41,188 rows, 21 columns.", "Python"),
    ("Store", "Raw file uploaded to <code>/crm_project/raw</code>.", "HDFS"),
    ("Process", "External CSV table → typed ORC table on the warehouse.", "Hive DDL"),
    ("Analyse", "15 HiveQL queries + a prediction check join.", "HiveQL"),
    ("Predict", "Hive feature table → LR, Decision Tree, Random Forest.", "scikit-learn"),
    ("Present", "Dashboards; predictions written back to HDFS/Hive.", "Streamlit · React"),
])

ui.section("Dataset & stack", number="02")
left, right = st.columns(2, gap="medium")
with left:
    ui.card("UCI Bank Marketing", """
<p>Phone marketing campaigns of a Portuguese bank, May 2008 – November 2010. Each row is one
customer contact with 20 inputs (profile, contact details, previous campaigns, economic
indicators) and the target <b>y</b>: did the client subscribe to a term deposit?</p>
<p><b>Call duration</b> appears in the analytics but is <b>excluded from the model</b>. It is only
known after the call has ended, so using it would leak the answer.</p>
<p><a href="https://archive.ics.uci.edu/dataset/222/bank+marketing" target="_blank">archive.ics.uci.edu</a> · CC BY 4.0</p>""")
with right:
    ui.card("Technology stack", ui.kv_table([
        ("Storage", "Apache Hadoop 3.3.6 · HDFS"),
        ("Processing", "Apache Hive 4.0.1 · HiveServer2 · ORC"),
        ("Metastore", "Apache Derby (embedded)"),
        ("Machine learning", "scikit-learn Pipeline + ColumnTransformer"),
        ("Dashboards", "Streamlit + Plotly · React + FastAPI"),
        ("Language", "Python · HiveQL · TypeScript"),
    ]))
if m:
    st.caption(f"Last Hive pipeline run: {fmt_time(m['generated_at'])} · {m['engine']}")
