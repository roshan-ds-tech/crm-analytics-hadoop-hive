"""Project configuration loaded from .env (falls back to .env.example)."""
from __future__ import annotations

import os
import re
from dataclasses import dataclass
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent


def _env_default(name: str) -> str:
    # Windows usually has no HOME variable; fall back to the user's home folder.
    if name == "HOME":
        return os.environ.get("HOME", str(Path.home()))
    return os.environ.get(name, "")


def _load_env() -> dict[str, str]:
    env_file = PROJECT_ROOT / ".env"
    if not env_file.exists():
        env_file = PROJECT_ROOT / ".env.example"
    values: dict[str, str] = {}
    for line in env_file.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        # Expand ${VAR} using already-parsed values and the process environment
        value = re.sub(r"\$\{(\w+)\}", lambda m: values.get(m[1], _env_default(m[1])), value)
        values[key.strip()] = os.environ.get(key.strip(), value.strip())
    return values


_ENV = _load_env()


@dataclass(frozen=True)
class Settings:
    stack_home: Path = Path(_ENV["BDT_STACK_HOME"])
    hadoop_version: str = _ENV["HADOOP_VERSION"]
    hive_version: str = _ENV["HIVE_VERSION"]
    hdfs_uri: str = _ENV["HDFS_URI"]
    hdfs_project_dir: str = _ENV["HDFS_PROJECT_DIR"]
    hdfs_raw_dir: str = _ENV["HDFS_RAW_DIR"]
    hive_host: str = _ENV["HIVE_HOST"]
    hive_port: int = int(_ENV["HIVE_PORT"])
    hive_database: str = _ENV["HIVE_DATABASE"]
    dataset_url: str = _ENV["DATASET_URL"]

    # Project paths
    raw_dir: Path = PROJECT_ROOT / "data" / "raw"
    processed_dir: Path = PROJECT_ROOT / "data" / "processed"
    exports_dir: Path = PROJECT_ROOT / "data" / "exports"
    reporting_dir: Path = PROJECT_ROOT / "data" / "exports" / "reporting"
    models_dir: Path = PROJECT_ROOT / "models"
    hive_schema_dir: Path = PROJECT_ROOT / "hive" / "schema"
    hive_queries_dir: Path = PROJECT_ROOT / "hive" / "queries"
    evidence_dir: Path = PROJECT_ROOT / "docs" / "evidence"

    @property
    def raw_csv(self) -> Path:
        return self.raw_dir / "bank-additional-full.csv"

    @property
    def hive_analytics_dir(self) -> Path:
        return self.exports_dir / "hive_analytics"

    @property
    def ml_dataset_csv(self) -> Path:
        return self.processed_dir / "customer_ml_dataset_from_hive.csv"

    @property
    def customer_data_csv(self) -> Path:
        return self.processed_dir / "customer_data_from_hive.csv"

    @property
    def model_path(self) -> Path:
        return self.models_dir / "crm_subscription_model.joblib"

    @property
    def model_report_path(self) -> Path:
        return self.models_dir / "model_report.json"

    @property
    def java_home(self) -> Path:
        return self.stack_home / "jdk"

    @property
    def hadoop_home(self) -> Path:
        return self.stack_home / f"hadoop-{self.hadoop_version}"

    @property
    def hadoop_conf_dir(self) -> Path:
        return self.stack_home / "conf" / "hadoop"

    def hadoop_env(self) -> dict[str, str]:
        """Environment needed to call the `hdfs` CLI from Python."""
        env = dict(os.environ)
        env.update(
            JAVA_HOME=str(self.java_home),
            HADOOP_HOME=str(self.hadoop_home),
            HADOOP_CONF_DIR=str(self.hadoop_conf_dir),
            HADOOP_ROOT_LOGGER="WARN,console",
        )
        env["PATH"] = f"{self.java_home}/bin:{self.hadoop_home}/bin:{env.get('PATH', '')}"
        return env


settings = Settings()
