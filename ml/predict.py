"""Inference with the saved pipeline (preprocessing + model in one object, never retrained here)."""
from __future__ import annotations

from functools import lru_cache

import joblib
import pandas as pd

from ml.preprocess import CATEGORICAL_FEATURES, FEATURES, NUMERIC_FEATURES, SchemaError
from pipeline.config import settings


@lru_cache(maxsize=1)
def load_bundle(path: str | None = None) -> dict:
    p = path or settings.model_path
    try:
        return joblib.load(p)
    except FileNotFoundError as exc:
        raise FileNotFoundError(f"No trained model at {p}. Run ./scripts/run_pipeline.sh") from exc


def validate_input(record: dict, schema: dict) -> pd.DataFrame:
    missing = [f for f in FEATURES if f not in record]
    if missing:
        raise SchemaError(f"Missing fields: {missing}")
    extra = [k for k in record if k not in FEATURES]
    if extra:
        raise SchemaError(f"Unknown fields: {extra}")
    for c in CATEGORICAL_FEATURES:
        if record[c] not in schema["categorical"][c]:
            raise SchemaError(f"{c}={record[c]!r} is not one of {schema['categorical'][c]}")
    for c in NUMERIC_FEATURES:
        try:
            float(record[c])
        except (TypeError, ValueError) as exc:
            raise SchemaError(f"{c} must be numeric, got {record[c]!r}") from exc
    return pd.DataFrame([{f: record[f] for f in FEATURES}])


def out_of_range(record: dict, schema: dict) -> list[str]:
    """Numeric inputs outside the range seen in training (prediction is an extrapolation)."""
    notes = []
    for c, info in schema["numeric"].items():
        v = float(record[c])
        if v < info["min"] or v > info["max"]:
            notes.append(f"{c}={v:g} is outside the training range [{info['min']:g}, {info['max']:g}]")
    return notes


def predict(records: list[dict] | dict) -> pd.DataFrame:
    bundle = load_bundle()
    records = [records] if isinstance(records, dict) else records
    schema = bundle["feature_schema"]
    X = pd.concat([validate_input(r, schema) for r in records], ignore_index=True)
    prob = bundle["pipeline"].predict_proba(X)[:, 1]
    out = X.copy()
    out["probability_yes"] = prob.round(4)
    out["prediction"] = ["yes" if p >= bundle["threshold"] else "no" for p in prob]
    out["decision_threshold"] = bundle["threshold"]
    out["model"] = bundle["model_name"]
    out["warnings"] = ["; ".join(out_of_range(r, schema)) for r in records]
    return out


if __name__ == "__main__":
    b = load_bundle()
    example = {c: v["median"] for c, v in b["feature_schema"]["numeric"].items()}
    example.update(b["feature_schema"]["categorical_mode"])
    print(predict(example).T)
