#!/usr/bin/env bash
# One-time setup. Safe to re-run: every step is skipped when already done.
#   ./scripts/setup.sh             full: JDK 8 + Hadoop 3.3.6 + Hive 4.0.1 (no root, no Docker),
#                                  Python venv, React build, dataset   (~1.2 GB download)
#   ./scripts/setup.sh --web-only  only Python venv, React build and dataset: enough to open both
#                                  dashboards on the committed results of the last real Hive run
source "$(dirname "$0")/common.sh"
WEB_ONLY=0; [[ "${1:-}" == "--web-only" ]] && WEB_ONLY=1
PY="${PYTHON:-python3}"

APACHE="https://archive.apache.org/dist"
DL="$BDT_STACK_HOME/downloads"

log "1/7 Checking prerequisites"
[[ "$(uname -s)" == "Darwin" || "$(uname -s)" == "Linux" ]] || die "Unsupported OS $(uname -s)"
for cmd in curl tar unzip "$PY"; do
  command -v "$cmd" >/dev/null || die "'$cmd' is required but missing (see README → Prerequisites)"
done
"$PY" -c 'import sys; assert sys.version_info >= (3, 11)' 2>/dev/null \
  || die "Python >= 3.11 required (found $("$PY" --version 2>&1)). Set PYTHON=/path/to/python3.12 if needed"
ok "OS $(uname -sm), $("$PY" --version), RAM $(( $(sysctl -n hw.memsize 2>/dev/null || free -b | awk '/Mem/{print $2}') / 1073741824 )) GB"
FREE_GB=$(df -g "$HOME" 2>/dev/null | awk 'NR==2{print $4}' || echo 99)
[[ "${FREE_GB:-99}" -ge 4 ]] || die "Need >= 4 GB free disk in $HOME"
mkdir -p "$DL" "$BDT_STACK_HOME"/{conf/hadoop,conf/hive,data,logs/hadoop,logs/hive,run,tmp/hive}

fetch() {  # url dest
  if [[ -s "$2" ]]; then ok "cached $(basename "$2")"; return; fi
  log "Downloading $(basename "$2")"
  curl -fL --retry 3 -o "$2.part" "$1" && mv "$2.part" "$2"
}
verify_checksum() {  # file url_of_checksum_file bits(256|512)
  local bits=$3 hexlen expected actual
  hexlen=$((bits / 4))
  expected=$(curl -fsL "$2" | tr -d ' \n' | grep -oE "[0-9a-fA-F]{$hexlen}" | sed -n 1p | tr 'A-F' 'a-f' || true)
  if command -v shasum >/dev/null; then actual=$(shasum -a "$bits" "$1" | awk '{print $1}')
  else actual=$("sha${bits}sum" "$1" | awk '{print $1}'); fi
  [[ -n "$expected" && "$expected" == "$actual" ]] || die "SHA-$bits checksum mismatch for $1"
  ok "SHA-$bits verified: $(basename "$1")"
}

if [[ $WEB_ONLY == 0 ]]; then
log "2/7 Java (Azul Zulu JDK 8 — Hive 4.0.1's supported runtime)"
if [[ ! -x "$JAVA_HOME/bin/java" ]]; then
  if [[ -z "${JDK_URL:-}" ]]; then
    case "$(uname -s)" in Darwin) os=macos ;; *) os=linux ;; esac
    case "$(uname -m)" in arm64|aarch64) arch=aarch64 ;; *) arch=x64 ;; esac
    JDK_URL=$(curl -fsL "https://api.azul.com/metadata/v1/zulu/packages/?java_version=8&os=$os&arch=$arch&archive_type=tar.gz&java_package_type=jdk&javafx_bundled=false&latest=true&release_status=ga&availability_types=CA" \
      | python3 -c 'import json,sys; print(json.load(sys.stdin)[0]["download_url"])') \
      || die "Could not look up a JDK 8 build for $os/$arch; set JDK_URL in .env"
    ok "JDK 8 for $os/$arch: $(basename "$JDK_URL")"
  fi
  fetch "$JDK_URL" "$DL/jdk8.tar.gz"
  rm -rf "$BDT_STACK_HOME/jdk-extract" && mkdir -p "$BDT_STACK_HOME/jdk-extract"
  tar -xzf "$DL/jdk8.tar.gz" -C "$BDT_STACK_HOME/jdk-extract"
  home=$(dirname "$(dirname "$(find "$BDT_STACK_HOME/jdk-extract" -path '*/bin/javac' | head -1)")")
  rm -rf "$JAVA_HOME" && mv "$home" "$JAVA_HOME" && rm -rf "$BDT_STACK_HOME/jdk-extract"
fi
ok "$("$JAVA_HOME/bin/java" -version 2>&1 | head -1)"

log "3/7 Apache Hadoop $HADOOP_VERSION"
if [[ ! -x "$HADOOP_HOME/bin/hdfs" ]]; then
  f="$DL/hadoop-$HADOOP_VERSION.tar.gz"
  fetch "$APACHE/hadoop/common/hadoop-$HADOOP_VERSION/hadoop-$HADOOP_VERSION.tar.gz" "$f"
  verify_checksum "$f" "$APACHE/hadoop/common/hadoop-$HADOOP_VERSION/hadoop-$HADOOP_VERSION.tar.gz.sha512" 512
  tar -xzf "$f" -C "$BDT_STACK_HOME"
fi
ok "$(hadoop version 2>/dev/null | head -1)"

log "4/7 Apache Hive $HIVE_VERSION"
if [[ ! -x "$HIVE_HOME/bin/hive" ]]; then
  f="$DL/apache-hive-$HIVE_VERSION-bin.tar.gz"
  fetch "$APACHE/hive/hive-$HIVE_VERSION/apache-hive-$HIVE_VERSION-bin.tar.gz" "$f"
  verify_checksum "$f" "$APACHE/hive/hive-$HIVE_VERSION/apache-hive-$HIVE_VERSION-bin.tar.gz.sha256" 256
  tar -xzf "$f" -C "$BDT_STACK_HOME"
fi
ok "Hive installed at $HIVE_HOME"

log "5/7 Rendering configuration"
cp "$HADOOP_HOME/etc/hadoop/"* "$HADOOP_CONF_DIR/" 2>/dev/null || true
for f in core-site hdfs-site mapred-site; do
  render "$PROJECT_ROOT/hadoop/config/$f.xml.template" "$HADOOP_CONF_DIR/$f.xml"
done
render "$PROJECT_ROOT/hive/conf/hive-site.xml.template" "$HIVE_CONF_DIR/hive-site.xml"
cp "$HIVE_HOME/conf/hive-log4j2.properties.template" "$HIVE_CONF_DIR/hive-log4j2.properties" 2>/dev/null || true
sed -i.bak "s|^property.hive.log.dir = .*|property.hive.log.dir = $BDT_STACK_HOME/logs/hive|" "$HIVE_CONF_DIR/hive-log4j2.properties" 2>/dev/null || true
cat > "$HADOOP_CONF_DIR/hadoop-env.sh" <<ENV
export JAVA_HOME="$JAVA_HOME"
export HADOOP_LOG_DIR="$HADOOP_LOG_DIR"
export HADOOP_PID_DIR="$HADOOP_PID_DIR"
export HDFS_NAMENODE_OPTS="-Xms64m -Xmx${NAMENODE_HEAP_MB}m"
export HDFS_DATANODE_OPTS="-Xms64m -Xmx${DATANODE_HEAP_MB}m"
ENV
ok "Configs in $BDT_STACK_HOME/conf"

if [[ ! -d "$BDT_STACK_HOME/data/hdfs/namenode/current" ]]; then
  log "Formatting the HDFS NameNode (first run only)"
  hdfs namenode -format -nonInteractive -force >"$BDT_STACK_HOME/logs/namenode-format.log" 2>&1 \
    || die "NameNode format failed, see logs/namenode-format.log"
  ok "NameNode formatted"
fi
if [[ ! -d "$BDT_STACK_HOME/data/metastore_db" ]]; then
  log "Initialising the Hive metastore schema in Derby (first run only)"
  (cd "$BDT_STACK_HOME" && schematool -dbType derby -initSchema >"$BDT_STACK_HOME/logs/schematool.log" 2>&1) \
    || die "schematool failed, see $BDT_STACK_HOME/logs/schematool.log"
  ok "Metastore schema created"
fi
else
  warn "--web-only: skipping JDK, Hadoop and Hive (steps 2-5)"
fi

log "6/7 Python virtual environment"
[[ -d "$VENV" ]] || "$PY" -m venv "$VENV"
"$VENV/bin/pip" install -q --upgrade pip
"$VENV/bin/pip" install -q -r "$PROJECT_ROOT/requirements.txt"
ok "Python packages installed in .venv"

log "React frontend"
if command -v npm >/dev/null; then
  (cd "$PROJECT_ROOT/frontend" && npm ci --silent && npm run build >/dev/null) && ok "frontend/dist built" \
    || die "Frontend build failed (Node.js >= 20 required: node --version)"
else
  warn "Node.js/npm not found: install it to build the React website (Streamlit works without it)"
fi

log "7/7 Dataset (UCI Bank Marketing, CC BY 4.0)"
"$VENV/bin/python" -m pipeline.download_dataset >/dev/null && ok "dataset downloaded and validated"

log "Model compatibility"
"$VENV/bin/python" -m ml.ensure_model

if [[ $WEB_ONLY == 1 ]]; then
  ok "Setup complete (web-only). Next: ./scripts/start.sh --web-only"
else
  ok "Setup complete. Next: ./scripts/start.sh --services-only, ./scripts/run_pipeline.sh, ./scripts/start.sh"
fi
