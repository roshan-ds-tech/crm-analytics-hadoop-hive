#!/usr/bin/env bash
# Stop only this project's services: web apps, HiveServer2, DataNode, NameNode.
source "$(dirname "$0")/common.sh"

stop_pidfile() {  # pidfile pattern label
  local pidfile=$1 pattern=$2 label=$3 pid
  [[ -f "$pidfile" ]] || return 0
  pid=$(cat "$pidfile")
  if kill -0 "$pid" 2>/dev/null && ps -o command= -p "$pid" | grep -q "$pattern"; then
    kill "$pid"
    for _ in {1..20}; do kill -0 "$pid" 2>/dev/null || break; sleep 1; done
    kill -0 "$pid" 2>/dev/null && kill -9 "$pid"
    ok "$label stopped (pid $pid)"
  fi
  rm -f "$pidfile"
}

log "Stopping project services"
# HiveServer2: the pidfile holds the launcher shell; the JVM is its child running HiveServer2.
if [[ -f "$HADOOP_PID_DIR/hiveserver2.pid" ]]; then
  for pid in $(pgrep -f "org.apache.hive.service.server.HiveServer2" || true); do
    ps -o command= -p "$pid" | grep -q "$HIVE_HOME" && kill "$pid" && ok "HiveServer2 JVM stopped (pid $pid)"
  done
  rm -f "$HADOOP_PID_DIR/hiveserver2.pid"
fi
stop_pidfile "$HADOOP_PID_DIR/api.pid" "uvicorn api.main:app" "React website API"
stop_pidfile "$HADOOP_PID_DIR/streamlit.pid" "streamlit" "Streamlit dashboard"
hdfs --daemon stop datanode 2>/dev/null && ok "DataNode stopped" || true
hdfs --daemon stop namenode 2>/dev/null && ok "NameNode stopped" || true
ok "Done. Data is kept in $BDT_STACK_HOME/data"
