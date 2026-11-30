"""HDFS tests against the running single-node cluster."""
import uuid

from conftest import requires_hdfs
from pipeline import hdfs
from pipeline.config import settings


@requires_hdfs
def test_hdfs_running_and_out_of_safemode():
    assert hdfs.safemode_off()
    report = hdfs.report()
    assert "Live datanodes (1)" in report


@requires_hdfs
def test_mkdir_upload_read_delete(tmp_path):
    d = f"/tmp/pytest_{uuid.uuid4().hex[:8]}"
    f = tmp_path / "sample.csv"
    f.write_text("a,b\n1,2\n3,4\n")
    try:
        hdfs.mkdir(d)
        assert hdfs.exists(d)
        remote = hdfs.put(f, d)
        assert hdfs.exists(remote)
        assert hdfs.head(remote, 10) == ["a,b", "1,2", "3,4"]
        assert hdfs.count(d)["files"] == 1
    finally:
        hdfs._hdfs("dfs", "-rm", "-r", "-f", "-skipTrash", hdfs.uri(d), check=False)
    assert not hdfs.exists(d)


@requires_hdfs
def test_raw_dataset_in_hdfs_matches_local():
    remote = f"{settings.hdfs_raw_dir}/{settings.raw_csv.name}"
    assert hdfs.exists(remote)
    assert hdfs.file_size(remote) == settings.raw_csv.stat().st_size
    assert hdfs.line_count(remote) == len(settings.raw_csv.read_text().splitlines())
    assert hdfs.count(settings.hdfs_raw_dir)["files"] == 1
