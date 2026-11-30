"""Layer 1 — Data collection: download and validate the UCI Bank Marketing dataset."""
from __future__ import annotations

import hashlib
import io
import json
import ssl
import sys
import urllib.request
import zipfile

import pandas as pd

from pipeline.config import settings
from pipeline.schema import CATEGORICAL_DOMAINS, EXPECTED_ROWS, NUMERIC_COLUMNS, RAW_COLUMNS, TARGET, TARGET_LABELS

INNER_ZIP = "bank-additional.zip"
INNER_CSV = "bank-additional/bank-additional-full.csv"


def download(force: bool = False) -> None:
    out = settings.raw_csv
    if out.exists() and not force:
        print(f"Dataset already present: {out}")
        return
    print(f"Downloading {settings.dataset_url}")
    try:  # python.org builds on macOS ship without CA certificates; certifi provides them
        import certifi
        context = ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        context = ssl.create_default_context()
    with urllib.request.urlopen(settings.dataset_url, timeout=120, context=context) as resp:
        outer = zipfile.ZipFile(io.BytesIO(resp.read()))
    inner = zipfile.ZipFile(io.BytesIO(outer.read(INNER_ZIP)))
    settings.raw_dir.mkdir(parents=True, exist_ok=True)
    out.write_bytes(inner.read(INNER_CSV))
    print(f"Saved {out} ({out.stat().st_size:,} bytes)")


def validate() -> dict:
    """Validate the raw CSV against the documented schema. Raises ValueError on failure."""
    path = settings.raw_csv
    df = pd.read_csv(path, sep=";", on_bad_lines="error")
    problems = []
    if list(df.columns) != RAW_COLUMNS:
        problems.append(f"Unexpected columns: {list(df.columns)}")
    if len(df) != EXPECTED_ROWS:
        problems.append(f"Expected {EXPECTED_ROWS} rows, found {len(df)}")
    labels = set(df[TARGET].unique())
    if labels != TARGET_LABELS:
        problems.append(f"Unexpected target labels: {labels}")
    for col in NUMERIC_COLUMNS:
        if not pd.api.types.is_numeric_dtype(df[col]):
            problems.append(f"Column {col} is not numeric")
    for col, domain in CATEGORICAL_DOMAINS.items():
        extra = set(df[col].unique()) - domain
        if extra:
            problems.append(f"Column {col} has undocumented values {extra}")
    if problems:
        raise ValueError("; ".join(problems))

    report = {
        "file": str(path.relative_to(settings.raw_dir.parent.parent)),
        "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        "rows": int(len(df)),
        "columns": int(df.shape[1]),
        "null_values": int(df.isna().sum().sum()),
        "unknown_values": {c: int((df[c] == "unknown").sum()) for c in CATEGORICAL_DOMAINS
                           if (df[c] == "unknown").any()},
        "exact_duplicate_rows": int(df.duplicated().sum()),
        "target_distribution": {k: int(v) for k, v in df[TARGET].value_counts().items()},
        "status": "valid",
    }
    settings.processed_dir.mkdir(parents=True, exist_ok=True)
    (settings.processed_dir / "raw_validation_report.json").write_text(json.dumps(report, indent=2))
    return report


if __name__ == "__main__":
    download(force="--force" in sys.argv)
    rep = validate()
    print(json.dumps(rep, indent=2))
