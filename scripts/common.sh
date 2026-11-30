#!/usr/bin/env bash
# Shared environment for all project scripts. Source it; do not execute it.
set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export PROJECT_ROOT

if [[ ! -f "$PROJECT_ROOT/.env" ]]; then
  cp "$PROJECT_ROOT/.env.example" "$PROJECT_ROOT/.env"
fi
set -a
# shellcheck disable=SC1091
source "$PROJECT_ROOT/.env"
set +a

export BDT_STACK_HOME
export JAVA_HOME="$BDT_STACK_HOME/jdk"
export HADOOP_HOME="$BDT_STACK_HOME/hadoop-$HADOOP_VERSION"
export HIVE_HOME="$BDT_STACK_HOME/apache-hive-$HIVE_VERSION-bin"
export HADOOP_CONF_DIR="$BDT_STACK_HOME/conf/hadoop"
export HIVE_CONF_DIR="$BDT_STACK_HOME/conf/hive"
export HADOOP_LOG_DIR="$BDT_STACK_HOME/logs/hadoop"
export HADOOP_PID_DIR="$BDT_STACK_HOME/run"
export PATH="$JAVA_HOME/bin:$HADOOP_HOME/bin:$HADOOP_HOME/sbin:$HIVE_HOME/bin:$PATH"
export VENV="$PROJECT_ROOT/.venv"
export BEELINE_URL="jdbc:hive2://${HIVE_HOST}:${HIVE_PORT}/default;auth=noSasl"

log()  { printf '\033[1;34m[%s]\033[0m %s\n' "$(date +%H:%M:%S)" "$*"; }
ok()   { printf '\033[1;32m  ✔\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m  !\033[0m %s\n' "$*"; }
die()  { printf '\033[1;31m  ✘ %s\033[0m\n' "$*" >&2; exit 1; }

port_open() { (exec 3<>"/dev/tcp/$1/$2") 2>/dev/null; }  # pure bash, no netcat needed

wait_for_port() {  # host port seconds label
  local host=$1 port=$2 secs=$3 label=$4 i
  for ((i = 0; i < secs; i++)); do
    port_open "$host" "$port" && { ok "$label is listening on $host:$port"; return 0; }
    sleep 1
  done
  return 1
}

# Render a template, replacing @VAR@ placeholders with environment values.
render() {  # template output
  local content
  content="$(cat "$1")"
  for var in BDT_STACK_HOME HDFS_URI HIVE_HOST HIVE_PORT USER; do
    content="${content//@$var@/${!var}}"
  done
  printf '%s\n' "$content" > "$2"
}
