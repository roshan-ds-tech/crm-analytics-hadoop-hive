"""Layer 3 — Data processing: executes HiveQL on HiveServer2 over Thrift (PyHive).

All analytics in this project are computed by Hive. The dashboard falls back to the last
exported Hive results ("offline report mode") only when HiveServer2 is not reachable.
"""
from __future__ import annotations

import re
import socket
import time
from contextlib import contextmanager
from pathlib import Path

import pandas as pd

from pipeline.config import settings


class HiveUnavailable(RuntimeError):
    pass


def is_available(timeout: float = 2.0) -> bool:
    try:
        with socket.create_connection((settings.hive_host, settings.hive_port), timeout=timeout):
            return True
    except OSError:
        return False


@contextmanager
def connect(database: str = "default"):
    if not is_available():
        raise HiveUnavailable(
            f"HiveServer2 is not reachable at {settings.hive_host}:{settings.hive_port}. "
            "Start it with ./scripts/start.sh")
    from pyhive import hive  # imported lazily so offline mode works without a server
    conn = hive.connect(host=settings.hive_host, port=settings.hive_port,
                        auth="NOSASL", database=database)
    try:
        yield conn
    finally:
        conn.close()


def _strip_comments(sql: str) -> str:
    return "\n".join(line for line in sql.splitlines() if not line.strip().startswith("--"))


def split_statements(sql: str) -> list[str]:
    """Split a .hql script on semicolons that end a line (our scripts keep one statement per block)."""
    body = _strip_comments(sql)
    return [s.strip() for s in re.split(r";\s*(?:\n|$)", body) if s.strip()]


def execute(statement: str, database: str = "default") -> None:
    with connect(database) as conn:
        cur = conn.cursor()
        cur.execute(statement)


def run_script(path: Path, database: str = "default", verbose: bool = True) -> None:
    """Run every statement of a .hql file in one HiveServer2 session."""
    with connect(database) as conn:
        cur = conn.cursor()
        for stmt in split_statements(path.read_text()):
            if verbose:
                first = stmt.splitlines()[0][:90]
                print(f"  hive> {first}{' ...' if len(stmt) > 90 else ''}")
            cur.execute(stmt)


def query(sql: str, database: str | None = None) -> tuple[pd.DataFrame, float]:
    """Run a SELECT and return (DataFrame, seconds). Column prefixes like `t.` are removed."""
    sql = _strip_comments(sql).strip().rstrip(";")
    started = time.perf_counter()
    with connect(database or settings.hive_database) as conn:
        cur = conn.cursor()
        cur.execute(sql)
        rows = cur.fetchall()
        cols = [d[0].split(".")[-1] for d in cur.description]
    return pd.DataFrame(rows, columns=cols), time.perf_counter() - started


def server_version() -> str:
    df, _ = query("SELECT version()", database="default")
    return str(df.iat[0, 0])
