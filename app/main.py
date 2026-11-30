"""CRM Insight - Streamlit dashboard entry point.  Run: ./scripts/start.sh"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
for p in (ROOT, ROOT / "app"):
    if str(p) not in sys.path:
        sys.path.insert(0, str(p))

import streamlit as st  # noqa: E402

from components import ui  # noqa: E402
from components.data import service_status  # noqa: E402

st.set_page_config(page_title="CRM Insight · Hive + ML", page_icon=str(ui.STATIC / "logo_icon.svg"),
                   layout="wide", initial_sidebar_state="expanded")
ui.inject_css()

pages = [
    st.Page("views/home.py", title="Overview", icon=":material/space_dashboard:", default=True),
    st.Page("views/dataset.py", title="Customer Dataset", icon=":material/table_rows:"),
    st.Page("views/hive_analytics.py", title="Hive Analytics", icon=":material/hive:"),
    st.Page("views/models.py", title="ML Models", icon=":material/model_training:"),
    st.Page("views/prediction.py", title="Customer Prediction", icon=":material/person_search:"),
    st.Page("views/reports.py", title="Reports", icon=":material/download:"),
]
nav = st.navigation(pages)
ui.sidebar(service_status())
nav.run()
