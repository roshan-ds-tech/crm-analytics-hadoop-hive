#!/usr/bin/env bash
# Full pipeline: dataset -> HDFS -> Hive tables -> HiveQL analytics -> export -> ML -> publish results.
# Requires HDFS and HiveServer2 to be running (./scripts/start.sh --services-only).
#   ./scripts/run_pipeline.sh            run everything
#   ./scripts/run_pipeline.sh --skip-ml  stop after the Hive steps
source "$(dirname "$0")/common.sh"
cd "$PROJECT_ROOT"
PY="$VENV/bin/python"
port_open localhost 9000 || die "HDFS is not running. Run ./scripts/start.sh --services-only"
port_open "$HIVE_HOST" "$HIVE_PORT" || die "HiveServer2 is not running. Run ./scripts/start.sh --services-only"
START=$(date +%s)

log "Step 1/6  Collect + validate dataset";     "$PY" -m pipeline.download_dataset >/dev/null && ok "dataset valid"
log "Step 2/6  Store raw data in HDFS";         "$PY" -m pipeline.load_to_hdfs
log "Step 3/6  Build Hive tables (HiveQL)";     "$PY" -m pipeline.hive_tables
log "Step 4/6  Run HiveQL analytics";           "$PY" -m pipeline.hive_analytics
log "Step 5/6  Export ML dataset from Hive";    "$PY" -m pipeline.hive_export
if [[ "${1:-}" != "--skip-ml" ]]; then
  log "Step 6/6  Train + evaluate models";      "$PY" -m ml.train
  log "Publish results (Hive write-back + CSVs)"; "$PY" -m pipeline.publish_results
  log "Regenerating result docs";               "$PY" -m pipeline.generate_docs
fi
ok "Pipeline finished in $(( $(date +%s) - START ))s"
