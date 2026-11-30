"""Preprocessing for the term-deposit subscription classifier.

Input: the feature table exported from Hive (crm_analytics.customer_ml_features).
All fitted statistics (scaler means, one-hot categories) are learned inside a scikit-learn
Pipeline, so they are computed from the training split only, never from the test set.
"""
from __future__ import annotations

from pathlib import Path

import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import OneHotEncoder, StandardScaler

RANDOM_STATE = 42
TEST_SIZE = 0.20
TARGET = "subscribed"
ID_COLUMN = "customer_id"

CATEGORICAL_FEATURES = ["job", "marital", "education", "credit_default", "housing", "loan",
                        "contact", "month", "day_of_week", "poutcome"]
NUMERIC_FEATURES = ["age", "campaign", "previous", "previously_contacted", "emp_var_rate",
                    "cons_price_idx", "cons_conf_idx", "euribor3m", "nr_employed"]
FEATURES = NUMERIC_FEATURES + CATEGORICAL_FEATURES

FEATURE_DESCRIPTIONS = {
    "age": "Customer age in years",
    "job": "Type of job",
    "marital": "Marital status (divorced includes widowed)",
    "education": "Education level",
    "credit_default": "Has credit in default?",
    "housing": "Has a housing loan?",
    "loan": "Has a personal loan?",
    "contact": "Contact communication type",
    "month": "Month of the contact",
    "day_of_week": "Weekday of the contact",
    "campaign": "Number of contacts in this campaign (including this one)",
    "previous": "Number of contacts before this campaign",
    "previously_contacted": "1 if contacted in an earlier campaign (derived in Hive from pdays != 999)",
    "poutcome": "Outcome of the previous campaign",
    "emp_var_rate": "Employment variation rate (quarterly economic indicator)",
    "cons_price_idx": "Consumer price index (monthly)",
    "cons_conf_idx": "Consumer confidence index (monthly)",
    "euribor3m": "Euribor 3-month rate (daily)",
    "nr_employed": "Number of employees in the economy, thousands (quarterly)",
}


class SchemaError(ValueError):
    pass


def validate_frame(df: pd.DataFrame, require_target: bool = True) -> None:
    required = FEATURES + ([TARGET] if require_target else [])
    missing = [c for c in required if c not in df.columns]
    if missing:
        raise SchemaError(f"Missing columns: {missing}")
    nulls = df[required].isna().sum()
    if nulls.any():
        raise SchemaError(f"Null values found: {nulls[nulls > 0].to_dict()}")
    if require_target and not set(df[TARGET].unique()) <= {0, 1}:
        raise SchemaError(f"Target must be 0/1, found {sorted(df[TARGET].unique())}")


def load_dataset(path: Path) -> pd.DataFrame:
    df = pd.read_csv(path)
    validate_frame(df)
    for col in CATEGORICAL_FEATURES:
        df[col] = df[col].astype(str)
    return df


def split(df: pd.DataFrame):
    """Reproducible stratified 80/20 split. Returns X_train, X_test, y_train, y_test, ids_train, ids_test."""
    X, y = df[FEATURES], df[TARGET].astype(int)
    return train_test_split(X, y, df[ID_COLUMN], test_size=TEST_SIZE,
                            stratify=y, random_state=RANDOM_STATE)


def build_preprocessor(scale_numeric: bool) -> ColumnTransformer:
    """'unknown' is kept as its own category: it is informative (e.g. credit_default=unknown)
    and dropping those rows would lose ~25% of customers. Unseen categories at prediction
    time are ignored (all-zero one-hot) rather than raising an error."""
    numeric = StandardScaler() if scale_numeric else "passthrough"
    return ColumnTransformer(
        [("num", numeric, NUMERIC_FEATURES),
         ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), CATEGORICAL_FEATURES)],
        verbose_feature_names_out=False,
    )
