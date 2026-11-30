"""Dataset tests: the raw file and the Hive exports have the documented structure."""
import pandas as pd
import pytest

from ml.preprocess import CATEGORICAL_FEATURES, FEATURES, SchemaError, load_dataset, split, validate_frame
from pipeline.config import settings
from pipeline.download_dataset import validate
from pipeline.schema import EXPECTED_ROWS, RAW_COLUMNS


def test_raw_dataset_valid():
    report = validate()
    assert report["status"] == "valid"
    assert report["rows"] == EXPECTED_ROWS and report["columns"] == len(RAW_COLUMNS)
    assert report["null_values"] == 0


def test_target_labels_valid():
    df = pd.read_csv(settings.raw_csv, sep=";")
    assert set(df["y"]) == {"yes", "no"}


def test_hive_ml_export_schema_and_no_leakage():
    df = load_dataset(settings.ml_dataset_csv)
    assert "duration" not in df.columns, "duration leaks the outcome and must not reach the model"
    assert "pdays" not in df.columns
    assert set(df["subscribed"]) == {0, 1}
    assert not df[FEATURES].isna().any().any()
    raw = pd.read_csv(settings.raw_csv, sep=";")
    assert len(df) == len(raw) - raw.duplicated().sum(), "Hive dedupe must drop exactly the exact duplicates"
    assert df["customer_id"].is_unique


def test_unknown_kept_as_category():
    df = load_dataset(settings.ml_dataset_csv)
    assert (df["credit_default"] == "unknown").sum() > 0
    for c in CATEGORICAL_FEATURES:
        assert df[c].map(type).eq(str).all()


def test_validate_frame_rejects_bad_input():
    df = load_dataset(settings.ml_dataset_csv).head(5)
    with pytest.raises(SchemaError):
        validate_frame(df.drop(columns=["age"]))
    bad = df.copy()
    bad.loc[bad.index[0], "subscribed"] = 2
    with pytest.raises(SchemaError):
        validate_frame(bad)


def test_split_is_reproducible_and_stratified():
    df = load_dataset(settings.ml_dataset_csv)
    a, b = split(df), split(df)
    assert a[0].index.equals(b[0].index) and a[1].index.equals(b[1].index)
    X_train, X_test, y_train, y_test, *_ = a
    assert set(X_train.index).isdisjoint(X_test.index)
    assert abs(y_train.mean() - y_test.mean()) < 0.002
    assert len(X_test) / len(df) == pytest.approx(0.2, abs=0.001)
