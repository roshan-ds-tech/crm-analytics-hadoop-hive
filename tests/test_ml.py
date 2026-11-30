"""ML tests: metrics are computed correctly, preprocessing is fitted on train only,
saved artifacts load, and inference validates its input schema."""
import json

import numpy as np
import pandas as pd
import pytest
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline

from ml import evaluate
from ml.predict import load_bundle, predict
from ml.preprocess import FEATURES, SchemaError, build_preprocessor, load_dataset, split
from pipeline.config import settings


@pytest.fixture(scope="module")
def data():
    return split(load_dataset(settings.ml_dataset_csv))


def test_metrics_match_hand_computation():
    y = [0, 0, 1, 1, 1, 0]
    p = [0.1, 0.6, 0.7, 0.4, 0.9, 0.2]
    m = evaluate.compute_metrics(y, p, 0.5)   # preds 0 1 1 0 1 0 -> TP2 FP1 FN1 TN2
    assert m["confusion_matrix"] == {"tn": 2, "fp": 1, "fn": 1, "tp": 2}
    assert m["precision"] == pytest.approx(2 / 3) and m["recall"] == pytest.approx(2 / 3)
    assert m["accuracy"] == pytest.approx(4 / 6)


def test_threshold_search_returns_value_in_range():
    rng = np.random.default_rng(0)
    y = rng.integers(0, 2, 500)
    t = evaluate.best_f1_threshold(y, np.clip(y * 0.6 + rng.random(500) * 0.4, 0, 1))
    assert 0.05 <= t <= 0.95


def test_preprocessing_fitted_on_training_data_only(data):
    X_train, X_test, *_ = data
    prep = build_preprocessor(scale_numeric=True).fit(X_train)
    scaler = prep.named_transformers_["num"]
    assert np.allclose(scaler.mean_[0], X_train["age"].mean())
    assert not np.isclose(scaler.mean_[0], pd.concat([X_train, X_test])["age"].mean(), rtol=0, atol=1e-9)


def test_small_pipeline_trains_and_predicts(data):
    X_train, X_test, y_train, y_test, *_ = data
    pipe = Pipeline([("prep", build_preprocessor(True)), ("clf", LogisticRegression(max_iter=500))])
    pipe.fit(X_train.head(3000), y_train.head(3000))
    prob = pipe.predict_proba(X_test)[:, 1]
    assert prob.shape == (len(X_test),) and ((prob >= 0) & (prob <= 1)).all()


def test_saved_model_artifact_loads_and_matches_report(data):
    bundle = load_bundle()
    report = json.loads(settings.model_report_path.read_text())
    assert bundle["model_name"] == report["selected_model"]
    assert bundle["feature_schema"]["order"] == FEATURES
    _, X_test, _, y_test, *_ = data
    prob = bundle["pipeline"].predict_proba(X_test)[:, 1]
    recomputed = evaluate.compute_metrics(y_test, prob, bundle["threshold"])
    assert recomputed["roc_auc"] == pytest.approx(bundle["test_metrics"]["roc_auc"], abs=1e-9)
    assert recomputed["confusion_matrix"] == bundle["test_metrics"]["confusion_matrix"]


def test_model_selected_by_cross_validation_not_test():
    report = json.loads(settings.model_report_path.read_text())
    best_cv = max(report["models"], key=lambda m: m["cv_mean"]["average_precision"])
    assert report["selected_model"] == best_cv["model"]
    for m in report["models"]:
        assert 0.5 < m["test"]["roc_auc"] < 0.99, "implausible score - check for leakage"


def example_record():
    schema = load_bundle()["feature_schema"]
    rec = {c: v["median"] for c, v in schema["numeric"].items()}
    rec.update(schema["categorical_mode"])
    return rec


def test_predict_returns_probability_and_label():
    out = predict(example_record()).iloc[0]
    assert 0 <= out["probability_yes"] <= 1
    assert out["prediction"] in {"yes", "no"}
    assert (out["prediction"] == "yes") == (out["probability_yes"] >= out["decision_threshold"])


def test_predict_rejects_schema_violations():
    rec = example_record()
    with pytest.raises(SchemaError):
        predict({k: v for k, v in rec.items() if k != "age"})
    with pytest.raises(SchemaError):
        predict({**rec, "job": "astronaut"})
    with pytest.raises(SchemaError):
        predict({**rec, "duration": 300})
    with pytest.raises(SchemaError):
        predict({**rec, "age": "old"})


def test_out_of_range_input_is_flagged():
    out = predict({**example_record(), "age": 120}).iloc[0]
    assert "outside the training range" in out["warnings"]
