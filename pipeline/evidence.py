"""Writes timestamped execution evidence under docs/evidence/."""
from __future__ import annotations

import json
from datetime import datetime, timezone

from pipeline.config import settings


def now() -> str:
    return datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")


def write(name: str, data: dict | str) -> None:
    settings.evidence_dir.mkdir(parents=True, exist_ok=True)
    path = settings.evidence_dir / name
    if isinstance(data, str):
        path.write_text(data)
    else:
        path.write_text(json.dumps(data, indent=2, default=str))
    print(f"  evidence -> {path.relative_to(settings.evidence_dir.parent.parent)}")
