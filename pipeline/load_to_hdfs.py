"""Layer 2 — Upload the validated raw CSV into HDFS and verify it there."""
from __future__ import annotations

from pipeline import evidence, hdfs
from pipeline.config import settings


def main() -> dict:
    if not hdfs.is_available():
        raise SystemExit("HDFS is not running. Start it with ./scripts/start.sh")
    if not hdfs.safemode_off():
        raise SystemExit("HDFS NameNode is still in safe mode; wait a few seconds and retry.")

    local = settings.raw_csv
    print(f"1. Creating HDFS directories under {settings.hdfs_project_dir}")
    for sub in ("raw/customer_data", "exports"):
        hdfs.mkdir(f"{settings.hdfs_project_dir}/{sub}")

    print(f"2. Uploading {local.name} -> hdfs://{settings.hdfs_raw_dir}")
    remote = hdfs.put(local, settings.hdfs_raw_dir)

    print("3. Verifying the uploaded file")
    local_lines = len(local.read_text().splitlines())
    hdfs_lines = hdfs.line_count(remote)
    local_size, hdfs_size = local.stat().st_size, hdfs.file_size(remote)
    listing = hdfs.ls(settings.hdfs_project_dir, recursive=True)
    first_lines = hdfs.head(remote, 3)
    result = {
        "timestamp": evidence.now(),
        "hdfs_uri": hdfs.uri(remote),
        "local_bytes": local_size, "hdfs_bytes": hdfs_size,
        "local_lines": local_lines, "hdfs_lines": hdfs_lines,
        "size_match": local_size == hdfs_size, "line_count_match": local_lines == hdfs_lines,
        "directory_count": hdfs.count(settings.hdfs_project_dir),
        "first_lines_read_from_hdfs": first_lines,
    }
    print(listing)
    print("\n".join(first_lines))
    if not (result["size_match"] and result["line_count_match"]):
        raise SystemExit(f"HDFS verification failed: {result}")
    print(f"   OK: {hdfs_lines:,} lines / {hdfs_size:,} bytes stored in HDFS")
    evidence.write("hdfs_upload.json", result)
    evidence.write("hdfs_listing.txt", listing + "\n" + hdfs.fsck(remote))
    return result


if __name__ == "__main__":
    main()
