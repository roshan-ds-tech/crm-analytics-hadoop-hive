"""FastAPI backend tests (TestClient, no network)."""
import pytest
from fastapi.testclient import TestClient

from api.main import app
from conftest import requires_hive
from pipeline.config import settings

client = TestClient(app)


def test_status_reports_services():
    r = client.get("/api/status")
    assert r.status_code == 200 and set(r.json()) >= {"hdfs", "hive", "hive_endpoint"}


def test_overview_uses_hive_results():
    data = client.get("/api/overview").json()
    total = data["totals"]["rows"][0][data["totals"]["columns"].index("total_customers")]
    assert total == 41188
    assert data["model"]["selected"] in {"Logistic Regression", "Decision Tree", "Random Forest"}
    assert data["storage"]["hdfs_file"].startswith("hdfs://")


def test_query_list_and_detail():
    queries = client.get("/api/queries").json()["queries"]
    assert len(queries) >= 15
    detail = client.get("/api/queries/q04_job").json()
    assert "GROUP BY job" in detail["sql"] and len(detail["result"]["rows"]) == 12


def test_unknown_query_404():
    assert client.get("/api/queries/q99_nope").status_code == 404


def test_dataset_pagination_and_search():
    page = client.get("/api/dataset", params={"offset": 10, "limit": 5}).json()
    assert page["total"] == 41188 and len(page["rows"]) == 5 and page["rows"][0][0] == 11
    hits = client.get("/api/dataset", params={"search": "student", "limit": 3}).json()
    assert 0 < hits["total"] < 41188


def test_model_endpoints():
    assert client.get("/api/model").json()["selected_model"]
    tp = client.get("/api/model/test-predictions").json()
    assert len(tp["probability"]) == len(tp["actual"]) == 8236
    schema = client.get("/api/model/schema").json()["schema"]
    assert "age" in schema["numeric"] and "job" in schema["categorical"]


def _example():
    s = client.get("/api/model/schema").json()["schema"]
    rec = {k: v["median"] for k, v in s["numeric"].items()}
    rec.update(s["categorical_mode"])
    return rec


def test_predict_valid_and_invalid():
    r = client.post("/api/predict", json={"features": _example()})
    assert r.status_code == 200 and 0 <= r.json()["probability"] <= 1
    bad = client.post("/api/predict", json={"features": {**_example(), "job": "astronaut"}})
    assert bad.status_code == 422
    leak = client.post("/api/predict", json={"features": {**_example(), "duration": 900}})
    assert leak.status_code == 422


def test_exports_list_and_download_safe():
    groups = client.get("/api/exports").json()
    assert any(f["name"] == "fact_customers.csv" for f in groups["reporting"])
    ok = client.get("/api/exports/model/model_comparison.csv")
    assert ok.status_code == 200 and ok.text.startswith("model,")
    assert client.get("/api/exports/model/..%2F..%2F.env").status_code == 404
    assert client.get("/api/exports/nope/x.csv").status_code == 404


@requires_hive
def test_live_query_runs_on_hive():
    r = client.post("/api/queries/q07_contact_method/run")
    assert r.status_code == 200 and r.json()["source"] == "live"
    assert len(r.json()["result"]["rows"]) == 2


def test_live_query_503_when_hive_down(monkeypatch):
    from pipeline import hive_client
    monkeypatch.setattr(hive_client, "is_available", lambda timeout=2.0: False)
    assert client.post("/api/queries/q01_total_customers/run").status_code == 503


DIST = settings.processed_dir.parent.parent / "frontend" / "dist"


@pytest.mark.skipif(not (DIST / "index.html").exists(), reason="React app not built (cd frontend && npm run build)")
def test_react_app_served_with_spa_fallback():
    home = client.get("/")
    assert home.status_code == 200 and '<div id="root">' in home.text
    deep = client.get("/hive/q04_job")  # client-side route -> index.html
    assert deep.status_code == 200 and '<div id="root">' in deep.text
    asset = next((DIST / "assets").glob("*.js")).name
    assert client.get(f"/assets/{asset}").status_code == 200
    assert client.get("/fonts/Inter.woff2").headers["content-type"].startswith("font/")
    assert client.get("/%2e%2e/.env").status_code in (200, 404) and "HIVE_PORT" not in client.get("/%2e%2e/.env").text
