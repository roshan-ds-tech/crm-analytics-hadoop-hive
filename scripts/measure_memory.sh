#!/usr/bin/env bash
# Sample resident memory (RSS) of the project's JVMs + Python every 2 s while a command runs.
#   ./scripts/measure_memory.sh ./scripts/run_pipeline.sh
source "$(dirname "$0")/common.sh"
OUT="$PROJECT_ROOT/docs/evidence/memory_profile.csv"
echo "time,namenode_mb,datanode_mb,hiveserver2_mb,python_mb,total_mb" >"$OUT"
rss() { local p; p=$(pgrep -f "$1" | tr '\n' ',' | sed 's/,$//'); [[ -n "$p" ]] && ps -o rss= -p "$p" | awk '{s+=$1} END {printf "%.0f", s/1024}' || echo 0; }
(
  while true; do
    nn=$(rss hdfs.server.namenode.NameNode); dn=$(rss hdfs.server.datanode.DataNode)
    hs=$(rss org.apache.hive.service.server.HiveServer2); py=$(rss "[Pp]ython.* -m (pipeline|ml)[.]")
    echo "$(date +%H:%M:%S),$nn,$dn,$hs,$py,$((nn + dn + hs + py))" >>"$OUT"
    sleep 2
  done
) &
SAMPLER=$!
status=0; "$@" || status=$?
kill $SAMPLER; wait $SAMPLER 2>/dev/null || true
awk -F, 'NR>1 { for (i=2;i<=6;i++) if ($i>m[i]) m[i]=$i } END {
  printf "Peak RSS (MB): NameNode %d, DataNode %d, HiveServer2 %d, Python %d, total %d\n", m[2],m[3],m[4],m[5],m[6] }' "$OUT"
echo "Samples written to docs/evidence/memory_profile.csv"
exit $status
