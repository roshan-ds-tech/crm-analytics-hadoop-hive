"""Layer 2 — Data storage: thin wrapper around the real `hdfs dfs` command line.

Every call goes to the HDFS NameNode configured in fs.defaultFS; nothing here touches the
local filesystem as a stand-in for HDFS.
"""
from __future__ import annotations

import subprocess
from pathlib import Path

from pipeline.config import settings


class HDFSError(RuntimeError):
    pass


def _hdfs(*args: str, check: bool = True, timeout: int = 120) -> subprocess.CompletedProcess:
    binary = settings.hadoop_home / "bin" / "hdfs"
    if not binary.exists():
        raise HDFSError(f"Hadoop not installed at {settings.hadoop_home}. Run ./scripts/setup.sh")
    proc = subprocess.run([str(binary), *args], capture_output=True, text=True,
                          env=settings.hadoop_env(), timeout=timeout)
    if check and proc.returncode != 0:
        raise HDFSError(f"hdfs {' '.join(args)} failed: {proc.stderr.strip()[-800:]}")
    return proc


def uri(path: str) -> str:
    return f"{settings.hdfs_uri}{path}"


def is_available() -> bool:
    try:
        return _hdfs("dfs", "-ls", uri("/"), check=False, timeout=30).returncode == 0
    except (HDFSError, subprocess.TimeoutExpired):
        return False


def safemode_off() -> bool:
    return "OFF" in _hdfs("dfsadmin", "-safemode", "get").stdout


def report() -> str:
    return _hdfs("dfsadmin", "-report").stdout


def mkdir(path: str) -> None:
    _hdfs("dfs", "-mkdir", "-p", uri(path))


def put(local: Path, hdfs_dir: str, overwrite: bool = True) -> str:
    args = ["dfs", "-put"] + (["-f"] if overwrite else []) + [str(local), uri(hdfs_dir)]
    _hdfs(*args)
    return f"{hdfs_dir.rstrip('/')}/{local.name}"


def exists(path: str) -> bool:
    return _hdfs("dfs", "-test", "-e", uri(path), check=False).returncode == 0


def ls(path: str, recursive: bool = False) -> str:
    return _hdfs("dfs", "-ls", *(["-R"] if recursive else []), uri(path)).stdout


def head(path: str, lines: int = 5) -> list[str]:
    # `hdfs dfs -cat` streams the file from the DataNode; keep only the first lines.
    out = _hdfs("dfs", "-cat", uri(path)).stdout
    return out.splitlines()[:lines]


def line_count(path: str) -> int:
    return len(_hdfs("dfs", "-cat", uri(path)).stdout.splitlines())


def file_size(path: str) -> int:
    return int(_hdfs("dfs", "-stat", "%b", uri(path)).stdout.strip())


def count(path: str) -> dict[str, int]:
    """`hdfs dfs -count`: directories, files and bytes under a path."""
    dirs, files, size, _ = _hdfs("dfs", "-count", uri(path)).stdout.split()
    return {"directories": int(dirs), "files": int(files), "bytes": int(size)}


def fsck(path: str) -> str:
    return _hdfs("fsck", uri(path), "-files", "-blocks", "-locations").stdout
