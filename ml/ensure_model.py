"""Make sure the saved model loads with the installed library versions.

The repository ships the model trained in the last real pipeline run. A model pickled with one
scikit-learn version may not load under another. In that case, retrain it from the committed Hive
export (data/processed/customer_ml_dataset_from_hive.csv); no Hadoop/Hive is needed for that.
"""
from __future__ import annotations

import warnings

from pipeline.config import settings


def model_ok() -> bool:
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error")  # treat sklearn's InconsistentVersionWarning as a failure
            from ml.predict import load_bundle, predict
            bundle = load_bundle()
            rec = {c: v["median"] for c, v in bundle["feature_schema"]["numeric"].items()}
            rec.update(bundle["feature_schema"]["categorical_mode"])
            predict(rec)
        return True
    except Exception as exc:  # missing file, unpickling error, version warning
        print(f"  saved model not usable here: {type(exc).__name__}: {str(exc)[:160]}")
        return False


def main() -> None:
    if model_ok():
        print("  ✔ saved model loads and predicts with the installed libraries")
        return
    if not settings.ml_dataset_csv.exists():
        raise SystemExit("No Hive export to retrain from. Run the full pipeline: ./scripts/run_pipeline.sh")
    print("  retraining from the committed Hive export (about 30 s)…")
    from ml import train
    train.main()
    from ml.predict import load_bundle
    load_bundle.cache_clear()
    print("  ✔ model retrained" if model_ok() else "  ✘ model still not usable")


if __name__ == "__main__":
    main()
