#!/usr/bin/env bash
# Show which project services are running and their memory use (resident set size).
source "$(dirname "$0")/common.sh"
row() {  # label pattern port
  local pids rss
  pids=$(pgrep -f "$2" | tr '\n' ' ' || true)
  if [[ -n "$pids" ]]; then
    rss=$(ps -o rss= -p ${pids// /,} | awk '{s+=$1} END {printf "%.0f", s/1024}')
    printf "  %-14s UP    port %-6s RSS %5s MB  pid %s\n" "$1" "$3" "$rss" "$pids"
  else
    printf "  %-14s DOWN  port %-6s\n" "$1" "$3"
  fi
}
log "Service status"
row "NameNode"    "hdfs.server.namenode.NameNode"          9000
row "DataNode"    "hdfs.server.datanode.DataNode"          9866
row "HiveServer2" "org.apache.hive.service.server.HiveServer2" "$HIVE_PORT"
row "Website API" "uvicorn api.main:app"                   "$API_PORT"
row "Streamlit"   "streamlit run app/main.py"              "$STREAMLIT_PORT"
