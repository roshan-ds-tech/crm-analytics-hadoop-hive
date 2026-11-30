#!/usr/bin/env bash
# Download/validate the dataset (if needed) and upload it to HDFS.
source "$(dirname "$0")/common.sh"
cd "$PROJECT_ROOT"
log "Dataset download + validation"
"$VENV/bin/python" -m pipeline.download_dataset
log "Uploading to HDFS"
"$VENV/bin/python" -m pipeline.load_to_hdfs
