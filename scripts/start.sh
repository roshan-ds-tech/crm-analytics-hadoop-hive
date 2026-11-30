#!/usr/bin/env bash
# Start HDFS (NameNode + DataNode) and HiveServer2, then the React website (FastAPI) and Streamlit.
#   ./scripts/start.sh                 everything (web apps run in the background; stop with ./scripts/stop.sh)
#   ./scripts/start.sh --services-only HDFS + Hive only
#   ./scripts/start.sh --web-only      web apps only (no Hadoop/Hive needed): dashboards show the
#                                      committed results of the last real Hive run ("offline report mode")
source "$(dirname "$0")/common.sh"
MODE="${1:-}"
[[ -x "$VENV/bin/python" ]] || die "Python environment missing. Run ./scripts/setup.sh (or --web-only) first"
if [[ "$MODE" != "--web-only" ]]; then
[[ -x "$HADOOP_HOME/bin/hdfs" && -x "$HIVE_HOME/bin/hive" ]] \
  || die "Hadoop/Hive not installed. Run ./scripts/setup.sh, or use ./scripts/start.sh --web-only"

log "Starting HDFS"
if ! port_open localhost 9000; then
  hdfs --daemon start namenode
  wait_for_port localhost 9000 60 "NameNode" || die "NameNode did not start; see $HADOOP_LOG_DIR"
else ok "NameNode already running"; fi
if ! port_open localhost 9866; then
  hdfs --daemon start datanode
  wait_for_port localhost 9866 60 "DataNode" || die "DataNode did not start; see $HADOOP_LOG_DIR"
else ok "DataNode already running"; fi
hdfs dfsadmin -safemode wait >/dev/null 2>&1 && ok "HDFS out of safe mode"
hdfs dfs -mkdir -p /tmp/hive /user/hive/warehouse "$HDFS_PROJECT_DIR" 2>/dev/null
hdfs dfs -chmod 1777 /tmp /tmp/hive 2>/dev/null || true
ok "HDFS ready (web UI: http://localhost:9870)"

log "Starting HiveServer2 (heap ${HIVESERVER2_HEAP_MB} MB)"
if ! port_open "$HIVE_HOST" "$HIVE_PORT"; then
  mkdir -p "$BDT_STACK_HOME/logs/hive" "$BDT_STACK_HOME/tmp/hive"
  cd "$BDT_STACK_HOME"   # Derby/derby.log are created relative to the working directory
  HADOOP_HEAPSIZE="$HIVESERVER2_HEAP_MB" HADOOP_CLIENT_OPTS="-Xmx${HIVESERVER2_HEAP_MB}m" \
    nohup hive --service hiveserver2 </dev/null >"$BDT_STACK_HOME/logs/hive/hiveserver2.out" 2>&1 &
  echo $! >"$HADOOP_PID_DIR/hiveserver2.pid"
  cd "$PROJECT_ROOT"
  wait_for_port "$HIVE_HOST" "$HIVE_PORT" 240 "HiveServer2" \
    || die "HiveServer2 did not start; see $BDT_STACK_HOME/logs/hive/"
else ok "HiveServer2 already running"; fi
ok "Hive ready (JDBC: $BEELINE_URL, web UI: http://localhost:10002)"

[[ -f "$PROJECT_ROOT/models/crm_subscription_model.joblib" ]] \
  || warn "No trained model yet: run ./scripts/run_pipeline.sh"

[[ "$MODE" == "--services-only" ]] && exit 0
else
  warn "--web-only: HDFS and Hive are not started; dashboards run in offline report mode"
fi

start_web() {  # name port pidfile command...
  local name=$1 port=$2 pidfile=$3; shift 3
  if port_open 127.0.0.1 "$port"; then ok "$name already running on port $port"; return; fi
  nohup "$@" </dev/null >"$PROJECT_ROOT/logs/$name.log" 2>&1 &
  echo $! >"$pidfile"
  wait_for_port 127.0.0.1 "$port" 60 "$name" || die "$name did not start; see logs/$name.log"
}
mkdir -p "$PROJECT_ROOT/logs"
cd "$PROJECT_ROOT"
if [[ ! -f frontend/dist/index.html ]]; then
  if command -v npm >/dev/null; then
    log "Building the React frontend (first run)"
    (cd frontend && npm ci --silent && npm run build >/dev/null) || die "Frontend build failed"
  else
    warn "npm not found: the React website needs a build (frontend/dist). Install Node.js and re-run."
  fi
fi
log "Starting the web apps"
start_web api "$API_PORT" "$HADOOP_PID_DIR/api.pid" \
  "$VENV/bin/uvicorn" api.main:app --host 127.0.0.1 --port "$API_PORT"
start_web streamlit "$STREAMLIT_PORT" "$HADOOP_PID_DIR/streamlit.pid" \
  "$VENV/bin/streamlit" run app/main.py --server.port "$STREAMLIT_PORT" --server.address 127.0.0.1
echo
ok "React website (FastAPI):  http://localhost:$API_PORT"
ok "Streamlit dashboard:      http://localhost:$STREAMLIT_PORT"
ok "API docs (Swagger):       http://localhost:$API_PORT/docs"
echo "  Stop everything with ./scripts/stop.sh"
