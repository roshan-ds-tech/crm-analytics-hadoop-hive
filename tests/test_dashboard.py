"""Dashboard tests: every page renders headlessly without exceptions and shows real data."""
import json

import pytest
from streamlit.testing.v1 import AppTest

from conftest import requires_hive
from pipeline.config import settings

PAGES = ["views/home.py", "views/dataset.py", "views/hive_analytics.py", "views/models.py",
         "views/prediction.py", "views/reports.py"]
APP = str(settings.processed_dir.parent.parent / "app" / "main.py")


def html_text(at: AppTest) -> str:
    return " ".join(h.proto.body for h in at.get("html"))


def run_page(page: str) -> AppTest:
    at = AppTest.from_file(APP, default_timeout=60)
    at.run()
    if page != PAGES[0]:
        at.switch_page(page)
        at.run()
    return at


@pytest.mark.parametrize("page", PAGES)
def test_page_renders_without_error(page):
    at = run_page(page)
    assert not at.exception, [e.value for e in at.exception]
    assert 'class="ci-title"' in html_text(at)


def test_hive_page_shows_hive_numbers():
    at = run_page("views/hive_analytics.py")
    q01 = (settings.hive_analytics_dir / "q01_total_customers.csv").read_text().splitlines()[1].split(",")
    page = html_text(at)
    assert f">{int(q01[0]):,}<" in page and f">{int(q01[1]):,}<" in page


def test_models_page_shows_selected_model_from_report():
    report = json.loads(settings.model_report_path.read_text())
    at = run_page("views/models.py")
    assert f"Selected: {report['selected_model']}" in html_text(at)


def test_prediction_form_returns_prediction():
    at = run_page("views/prediction.py")
    at.number_input(key="in_age").set_value(70)
    at.selectbox(key="in_poutcome").set_value("success")
    at.get("form_submit_button")[0].click()
    at.run()
    assert not at.exception
    assert "model-estimated probability" in " ".join(h.proto.body for h in at.get("html"))
    assert len(at.dataframe) >= 1  # session prediction history table


def test_reports_page_offers_downloads():
    at = run_page("views/reports.py")
    assert not at.exception
    labels = [b.label for b in at.get("download_button")]
    assert any("Reporting dataset" in lbl for lbl in labels)
    assert any("Model comparison" in lbl for lbl in labels)


def test_offline_mode_is_labelled_when_hive_is_down(monkeypatch):
    """Connection failure handling: with HiveServer2 unreachable the page still renders from the
    last Hive export and says clearly that it is offline report mode."""
    import streamlit as st

    from pipeline import hdfs, hive_client
    monkeypatch.setattr(hive_client, "is_available", lambda timeout=2.0: False)
    monkeypatch.setattr(hdfs, "is_available", lambda: False)
    st.cache_data.clear()
    try:
        at = run_page("views/hive_analytics.py")
        assert not at.exception
        assert "Offline report mode" in html_text(at)
        assert all(b.disabled for b in at.button if b.label == "Re-run on Hive")
    finally:
        st.cache_data.clear()


def test_live_query_raises_clear_error_when_hive_down(monkeypatch):
    from pipeline import hive_client
    monkeypatch.setattr(hive_client, "is_available", lambda timeout=2.0: False)
    with pytest.raises(hive_client.HiveUnavailable, match="start.sh"):
        hive_client.query("SELECT 1")


@requires_hive
def test_rerun_button_executes_query_live_on_hive():
    at = run_page("views/hive_analytics.py")
    at.button(key="run_q01_total_customers").click()
    at.run(timeout=120)
    assert not at.exception
    assert any("Executed live on HiveServer2" in s.value for s in at.success)


@pytest.mark.parametrize("page", PAGES)
def test_page_runs_standalone_without_main(page):
    """Regression: a page opened directly (fresh server, deep link) must still import pipeline/ml.
    Previously app/pages/ triggered Streamlit's legacy auto-discovery and failed to import."""
    view = settings.processed_dir.parent.parent / "app" / page
    at = AppTest.from_file(str(view), default_timeout=60)
    at.run()
    assert not at.exception, [e.value for e in at.exception]
