"""Hive tests: tables exist on HDFS, row counts match, and HiveQL aggregates equal an
independent pandas computation on the raw CSV."""
import pandas as pd
import pytest

from conftest import requires_hive
from pipeline import hive_client
from pipeline.config import settings
from pipeline.hive_analytics import query_files
from pipeline.schema import EXPECTED_ROWS

DB = settings.hive_database


@pytest.fixture(scope="module")
def raw():
    df = pd.read_csv(settings.raw_csv, sep=";")
    df["subscribed"] = (df["y"] == "yes").astype(int)
    return df


@requires_hive
def test_database_and_tables_exist():
    dbs, _ = hive_client.query("SHOW DATABASES", database="default")
    assert DB in set(dbs.iloc[:, 0])
    tables, _ = hive_client.query(f"SHOW TABLES IN {DB}")
    assert {"customer_raw", "customer_data", "customer_ml_features"} <= set(tables.iloc[:, 0])


@requires_hive
@pytest.mark.parametrize("table", ["customer_raw", "customer_data"])
def test_row_counts_match_source(table):
    df, _ = hive_client.query(f"SELECT COUNT(*) FROM {DB}.{table}")
    assert int(df.iat[0, 0]) == EXPECTED_ROWS


@requires_hive
def test_table_data_lives_on_hdfs():
    desc, _ = hive_client.query(f"DESCRIBE FORMATTED {DB}.customer_data")
    flat = " ".join(desc.fillna("").astype(str).values.ravel())
    assert "hdfs://" in flat and "OrcInputFormat" in flat


@requires_hive
def test_job_aggregation_matches_pandas(raw):
    hive, _ = hive_client.query((settings.hive_queries_dir / "q04_job.hql").read_text())
    expected = raw.groupby("job").agg(customers=("y", "size"), subscribed=("subscribed", "sum"))
    got = hive.set_index("job")[["customers", "subscribed"]].astype(int)
    pd.testing.assert_frame_equal(got.sort_index(), expected.sort_index(), check_names=False)


@requires_hive
def test_overall_rate_matches_pandas(raw):
    hive, _ = hive_client.query((settings.hive_queries_dir / "q01_total_customers.hql").read_text())
    assert int(hive["subscribed_customers"].iat[0]) == raw["subscribed"].sum()
    assert float(hive["subscription_rate_pct"].iat[0]) == round(100 * raw["subscribed"].mean(), 2)


@requires_hive
def test_age_groups_cover_all_customers(raw):
    hive, _ = hive_client.query((settings.hive_queries_dir / "q03_age_group.hql").read_text())
    assert hive["customers"].sum() == len(raw)
    under25 = int(hive.loc[hive["age_group"] == "1. Under 25", "customers"].iat[0])
    assert under25 == (raw["age"] < 25).sum()


@requires_hive
def test_every_analytics_query_executes():
    for path in query_files():
        df, _ = hive_client.query(path.read_text())
        assert len(df) > 0, path.name
