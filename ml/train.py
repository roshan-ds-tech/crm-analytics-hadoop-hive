"""Train, compare and select the term-deposit subscription classifier.

Procedure
1. Load the feature table exported from Hive and validate its schema.
2. Stratified 80/20 train/test split (random_state=42). The test set is not touched until step 6.
3. For each algorithm, a small grid search with 5-fold stratified cross-validation on the
   TRAINING split only, scored by average precision (PR-AUC), which suits the ~11% positive class
   better than accuracy does.
4. The model with the best cross-validated average precision is selected.
5. A decision threshold is chosen per model by maximising F1 on out-of-fold training predictions
   (the default 0.5 would predict almost everyone as "no" on this imbalanced data).
6. Every model is evaluated once on the held-out test set; the selected pipeline is saved.
"""
from __future__ import annotations

import json
import platform
import time

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.base import clone
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.inspection import permutation_importance
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GridSearchCV, StratifiedKFold, cross_val_predict
from sklearn.pipeline import Pipeline
from sklearn.tree import DecisionTreeClassifier

from ml import evaluate
from ml.preprocess import (CATEGORICAL_FEATURES, FEATURE_DESCRIPTIONS, FEATURES, NUMERIC_FEATURES,
                           RANDOM_STATE, TARGET, TEST_SIZE, build_preprocessor, load_dataset, split)
from pipeline.config import settings
from pipeline.schema import EXCLUDED_FROM_MODEL

N_JOBS = 2  # keep memory use modest on an 8 GB laptop
CV = StratifiedKFold(n_splits=5, shuffle=True, random_state=RANDOM_STATE)
CV_SCORING = {"average_precision": "average_precision", "roc_auc": "roc_auc",
              "accuracy": "accuracy", "f1": "f1", "precision": "precision", "recall": "recall"}

CANDIDATES = {
    "Logistic Regression": (
        LogisticRegression(max_iter=2000, random_state=RANDOM_STATE), True,
        {"clf__C": [0.1, 1.0]}),
    "Decision Tree": (
        DecisionTreeClassifier(random_state=RANDOM_STATE), False,
        {"clf__max_depth": [4, 6, 8], "clf__min_samples_leaf": [50]}),
    "Random Forest": (
        RandomForestClassifier(n_estimators=200, random_state=RANDOM_STATE, n_jobs=N_JOBS), False,
        {"clf__max_depth": [8, 12], "clf__min_samples_leaf": [5]}),
}


def make_pipeline(estimator, scale: bool) -> Pipeline:
    return Pipeline([("prep", build_preprocessor(scale_numeric=scale)), ("clf", estimator)])


def main() -> dict:
    t0 = time.perf_counter()
    df = load_dataset(settings.ml_dataset_csv)
    X_train, X_test, y_train, y_test, id_train, id_test = split(df)
    print(f"Dataset from Hive: {len(df):,} rows | train {len(X_train):,} | test {len(X_test):,} | "
          f"positive rate train {y_train.mean():.3%}, test {y_test.mean():.3%}")

    results, fitted = [], {}
    for name, (estimator, scale, grid) in CANDIDATES.items():
        start = time.perf_counter()
        search = GridSearchCV(make_pipeline(estimator, scale), grid, scoring=CV_SCORING,
                              refit="average_precision", cv=CV, n_jobs=N_JOBS)
        search.fit(X_train, y_train)
        i = search.best_index_
        cv = {m: float(search.cv_results_[f"mean_test_{m}"][i]) for m in CV_SCORING}
        cv_std = {m: float(search.cv_results_[f"std_test_{m}"][i]) for m in CV_SCORING}

        # Threshold from out-of-fold training predictions of the tuned configuration
        oof = cross_val_predict(clone(search.best_estimator_), X_train, y_train, cv=CV,
                                method="predict_proba", n_jobs=N_JOBS)[:, 1]
        threshold = evaluate.best_f1_threshold(y_train, oof)

        prob_test = search.best_estimator_.predict_proba(X_test)[:, 1]
        test = evaluate.compute_metrics(y_test, prob_test, threshold)
        test_default = evaluate.compute_metrics(y_test, prob_test, 0.5)
        secs = time.perf_counter() - start
        print(f"  {name:<20} CV AP {cv['average_precision']:.3f}±{cv_std['average_precision']:.3f} "
              f"AUC {cv['roc_auc']:.3f} | thr {threshold:.2f} | test F1 {test['f1']:.3f} "
              f"AUC {test['roc_auc']:.3f} | {secs:.1f}s")
        fitted[name] = (search.best_estimator_, threshold, prob_test)
        results.append({"model": name, "best_params": {k.replace("clf__", ""): v for k, v in search.best_params_.items()},
                        "cv_mean": cv, "cv_std": cv_std, "threshold": threshold,
                        "test": test, "test_at_0_5": test_default,
                        "curves": evaluate.curve_points(y_test, prob_test), "train_seconds": round(secs, 1)})

    # Model selection uses cross-validation results only (never test scores)
    selected = max(results, key=lambda r: r["cv_mean"]["average_precision"])
    sel_name = selected["model"]
    sel_pipe, sel_thr, sel_prob = fitted[sel_name]
    print(f"Selected model: {sel_name} (highest CV average precision)")

    dummy = DummyClassifier(strategy="most_frequent").fit(X_train, y_train)
    baseline = {"model": "Majority-class baseline (always 'no')",
                "accuracy": float((dummy.predict(X_test) == y_test).mean()), "recall": 0.0, "f1": 0.0}

    print("Computing permutation importance on the test set ...")
    perm = permutation_importance(sel_pipe, X_test, y_test, scoring="average_precision",
                                  n_repeats=5, random_state=RANDOM_STATE, n_jobs=N_JOBS)
    importance = (pd.DataFrame({"feature": FEATURES, "importance_mean": perm.importances_mean,
                                "importance_std": perm.importances_std})
                  .sort_values("importance_mean", ascending=False))

    # Training-data reference ranges and defaults for the prediction form
    feature_schema = {
        "numeric": {c: {"min": float(X_train[c].min()), "max": float(X_train[c].max()),
                        "median": float(X_train[c].median()),
                        "integer": bool(np.all(np.mod(X_train[c], 1) == 0))} for c in NUMERIC_FEATURES},
        "categorical": {c: sorted(X_train[c].unique().tolist()) for c in CATEGORICAL_FEATURES},
        "categorical_mode": {c: X_train[c].mode().iat[0] for c in CATEGORICAL_FEATURES},
        "order": FEATURES, "descriptions": FEATURE_DESCRIPTIONS,
    }
    versions = {"python": platform.python_version(), "scikit-learn": sklearn.__version__,
                "pandas": pd.__version__, "numpy": np.__version__}
    report = {
        "trained_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "data_source": f"Hive table {settings.hive_database}.customer_ml_features via HiveServer2 "
                       f"-> {settings.ml_dataset_csv.relative_to(settings.processed_dir.parent.parent)}",
        "rows": len(df), "train_rows": len(X_train), "test_rows": len(X_test),
        "test_size": TEST_SIZE, "random_state": RANDOM_STATE,
        "positive_rate": {"train": float(y_train.mean()), "test": float(y_test.mean())},
        "features": {"numeric": NUMERIC_FEATURES, "categorical": CATEGORICAL_FEATURES},
        "excluded_fields": EXCLUDED_FROM_MODEL,
        "selection_metric": "5-fold CV average precision (PR-AUC) on the training split",
        "threshold_rule": "F1-maximising threshold on out-of-fold training predictions",
        "selected_model": sel_name, "models": results, "baseline": baseline,
        "permutation_importance": importance.round(5).to_dict(orient="records"),
        "versions": versions, "total_seconds": round(time.perf_counter() - t0, 1),
    }

    settings.models_dir.mkdir(parents=True, exist_ok=True)
    joblib.dump({"pipeline": sel_pipe, "threshold": sel_thr, "model_name": sel_name,
                 "feature_schema": feature_schema, "versions": versions,
                 "test_metrics": selected["test"], "trained_at": report["trained_at"]},
                settings.model_path, compress=3)
    settings.model_report_path.write_text(json.dumps(report, indent=2))

    # CSV exports for the dashboards
    exp = settings.exports_dir
    exp.mkdir(parents=True, exist_ok=True)
    pd.DataFrame([{"model": r["model"], "selected": r["model"] == sel_name,
                   "params": json.dumps(r["best_params"]), "decision_threshold": r["threshold"],
                   **{f"cv_{k}": round(v, 4) for k, v in r["cv_mean"].items()},
                   **{f"test_{k}": round(v, 4) for k, v in r["test"].items() if k not in ("confusion_matrix", "threshold")},
                   **{f"test_{k}": v for k, v in r["test"]["confusion_matrix"].items()}}
                  for r in results]).to_csv(exp / "model_comparison.csv", index=False)
    importance.to_csv(exp / "feature_importance.csv", index=False)
    pd.DataFrame({"customer_id": id_test.values, "actual_subscribed": y_test.values,
                  "predicted_probability": np.round(sel_prob, 4),
                  "predicted_subscribed": (sel_prob >= sel_thr).astype(int),
                  "model": sel_name}).to_csv(exp / "test_predictions.csv", index=False)
    print(f"Saved {settings.model_path.relative_to(settings.models_dir.parent)} and model_report.json "
          f"({report['total_seconds']}s)")
    return report


if __name__ == "__main__":
    main()
