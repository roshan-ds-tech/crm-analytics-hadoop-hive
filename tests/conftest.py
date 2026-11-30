import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from pipeline import hdfs, hive_client  # noqa: E402

requires_hdfs = pytest.mark.skipif(not hdfs.is_available(), reason="HDFS not running (./scripts/start.sh)")
requires_hive = pytest.mark.skipif(not hive_client.is_available(), reason="HiveServer2 not running (./scripts/start.sh)")
