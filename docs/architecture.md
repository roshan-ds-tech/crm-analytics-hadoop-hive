# System Architecture

## 1. Overview

```mermaid
flowchart TB
  subgraph L1[Layer 1 - Data collection]
    A[UCI Bank Marketing<br>bank-additional-full.csv] --> V[pipeline/download_dataset.py<br>schema + domain validation]
  end
  subgraph L2[Layer 2 - Storage: Hadoop HDFS]
    V -->|hdfs dfs -put| R[(/crm_project/raw/customer_data/)]
    W[(/user/hive/warehouse/crm_analytics.db/)]
    P[(/crm_project/exports/customer_predictions/)]
  end
  subgraph L3[Layer 3 - Processing: Apache Hive 4.0.1]
    R --> T1[customer_raw<br>EXTERNAL, OpenCSVSerde]
    T1 -->|CTAS| T2[customer_data<br>MANAGED, ORC]
    T2 -->|GROUP BY dedupe| T3[customer_ml_features<br>MANAGED, ORC]
    T2 --> Q[16 HiveQL analytics queries]
    T2 -.stored in.-> W
    T3 -.stored in.-> W
    P --> T4[customer_predictions<br>EXTERNAL]
  end
  subgraph L4[Layer 4 - Prediction: Python]
    T3 -->|HiveServer2 / PyHive| E[data/processed/*.csv]
    E --> M[scikit-learn Pipeline<br>LR / DT / RF, 5-fold CV]
    M --> J[models/crm_subscription_model.joblib]
    J -->|score all customers| P
  end
  subgraph L5[Layer 5 - Visualisation]
    Q --> X[data/exports/hive_analytics/*.csv]
    X --> API[FastAPI api/main.py]
    J --> API
    API --> WEB[React website :8600]
    X --> S[Streamlit dashboard :8501]
    J --> S
    X --> REP[data/exports/reporting/*.csv]
  end
```

## 2. Chosen local stack (and why)

| Component | Version | Notes |
|---|---|---|
| Java | Azul Zulu **JDK 8** (8.0.514, arm64) | Hive 4.0.1 targets Java 8; Temurin has no macOS arm64 build of JDK 8 |
| Hadoop | **3.3.6** | Hive 4.0.1 is built against Hadoop 3.3.6, so the versions match exactly |
| Hive | **4.0.1** | Latest Hive release built for Hadoop 3.3.x / Java 8 |
| Metastore DB | Apache Derby (embedded, ships with Hive) | No extra database server |
| Python | 3.14 | pandas 3.1, scikit-learn 1.9, Streamlit 1.67, Plotly 7.2, PyHive 0.7, FastAPI 0.165 |
| Web frontend | Node 26 | React 19, Motion 14, Tailwind CSS 4, Vite 8, TypeScript 7 |

**Decision: native single-node install, no Docker.** The target machine had no Docker. Docker Desktop
alone reserves 2+ GB of RAM on macOS, and the official Hive Docker quick start keeps its warehouse on
the container's local filesystem, not HDFS. Adding HDFS would need extra containers. A native
install under `~/bdt-stack` needs no root, runs real HDFS and real Hive, and uses less memory.

### What runs (and what deliberately does not)

| Process | Runs? | Why |
|---|---|---|
| HDFS NameNode | ✅ (heap 256 MB) | Metadata of the file system |
| HDFS DataNode | ✅ (heap 256 MB) | Stores the blocks |
| HiveServer2 + embedded metastore | ✅ (heap 1 GB) | Accepts HiveQL over Thrift/JDBC; the metastore runs inside it with Derby |
| YARN ResourceManager / NodeManager | ❌ | Not needed: MapReduce uses the **local job runner** (`mapreduce.framework.name=local`) inside HiveServer2. This saves ~1–1.5 GB |
| Standalone metastore service | ❌ | Embedded mode is enough for one HiveServer2 |
| Tez, Spark, Kafka, ZooKeeper | ❌ | Not needed at this scale |
| Secondary NameNode | ❌ | Checkpointing is not needed for a demo |

The MapReduce jobs run inside the HiveServer2 JVM, but they still read the tables' blocks from HDFS
and write their output to HDFS. Only the *job scheduling* is local.

### Ports

| Port | Service |
|---|---|
| 9000 | HDFS NameNode RPC (`fs.defaultFS = hdfs://localhost:9000`) |
| 9870 | NameNode web UI |
| 9864 / 9866 / 9867 | DataNode HTTP / data transfer / IPC |
| 10000 | HiveServer2 Thrift (JDBC `jdbc:hive2://localhost:10000/default;auth=noSasl`) |
| 10002 | HiveServer2 web UI |
| 8600 | FastAPI: React website + JSON API (`/docs` = Swagger) |
| 8501 | Streamlit dashboard |
| 5173 | Vite dev server (development only) |

All services bind to `localhost` only.

## 3. Configuration highlights

Templates live in `hadoop/config/*.xml.template` and `hive/conf/hive-site.xml.template`;
`scripts/setup.sh` renders them into `$BDT_STACK_HOME/conf/`.

| Setting | Value | Reason |
|---|---|---|
| `dfs.replication` | 1 | One DataNode |
| `mapreduce.framework.name` | local | No YARN |
| `hive.metastore.warehouse.dir` | `hdfs://localhost:9000/user/hive/warehouse` | Warehouse explicitly on HDFS |
| `hive.execution.engine` | mr | Tez is not installed; MR runs in local mode |
| `hive.server2.authentication` | NOSASL | Local single-user demo (not for production) |
| `hive.server2.enable.doAs` | false | Queries run as the HiveServer2 user |
| `hive.input.format` | `HiveInputFormat` | On Hive 4.0.1, the default `CombineHiveInputFormat` ignored `skip.header.line.count` in MR jobs (COUNT gave 41,189 instead of 41,188). Found and fixed during testing |
| `hive.exec.submit.local.task.via.child` | false | The child-JVM map-join local task fails with an NPE on Hive 4.0.1 + MR; in-process also saves a JVM |
| `hive.compute.query.using.stats` | false | `COUNT(*)` really scans the data instead of reading statistics |

## 4. Data flow diagram

**Level 0 (context)**

```mermaid
flowchart LR
  UCI[(UCI repository)] -->|CSV| SYS((CRM Analytics<br>System))
  SYS -->|analytics, predictions| USER[Analyst / Student]
  USER -->|customer details| SYS
  SYS -->|CSV exports| EXP[Downloads]
```

**Level 1**

```mermaid
flowchart LR
  D1[(Raw CSV)] --> P1[1.0 Validate] --> P2[2.0 Store in HDFS] --> D2[(HDFS raw zone)]
  D2 --> P3[3.0 Build Hive tables] --> D3[(Hive warehouse - ORC)]
  D3 --> P4[4.0 HiveQL analytics] --> D4[(Analytics CSVs)]
  D3 --> P5[5.0 Export features] --> P6[6.0 Train and evaluate] --> D5[(Model + report)]
  D5 --> P7[7.0 Predict] --> D6[(Predictions in HDFS/Hive)]
  D4 --> P8[8.0 Dashboard / exports]
  D5 --> P8
  U[User] -->|form input| P7 -->|probability| U
```

## 5. Software design (modules)

| Module | Responsibility |
|---|---|
| `pipeline/config.py` | Reads `.env`; all hosts, ports and paths (no hard-coded machine paths) |
| `pipeline/download_dataset.py` | Download + validate the raw CSV |
| `pipeline/hdfs.py` | Wrapper around the real `hdfs dfs` CLI |
| `pipeline/load_to_hdfs.py` | Create HDFS dirs, upload, verify size/lines, write evidence |
| `pipeline/hive_client.py` | HiveServer2 connection (PyHive, Thrift), run queries → DataFrame |
| `pipeline/hive_tables.py` | Run `hive/schema/*.hql`, verify database/tables/counts/locations |
| `pipeline/hive_analytics.py` | Run `hive/queries/q*.hql`, save CSVs + manifest |
| `pipeline/hive_export.py` | Export Hive tables for ML |
| `ml/preprocess.py` | Feature lists, schema validation, split, ColumnTransformer |
| `ml/train.py` | Grid search + CV, threshold tuning, test evaluation, save artifacts |
| `ml/evaluate.py` | Metric and curve calculations |
| `ml/predict.py` | Load saved pipeline, validate input, predict |
| `pipeline/publish_results.py` | Reporting CSVs; write predictions back to HDFS/Hive |
| `pipeline/generate_docs.py` | Regenerate result docs from the last run |
| `api/main.py` | FastAPI backend for the React website (reuses the modules above) |
| `frontend/` | React website (see [website.md](website.md)) |
| `app/` | Streamlit UI (calls the modules above directly) |

## 6. Measured resource usage

Machine: Apple M5 MacBook Air, 16 GB RAM, macOS 26.4. Measured with `scripts/status.sh` and
`scripts/measure_memory.sh` (RSS sampled every 2 s) during a full `run_pipeline.sh`:

| Process | Idle after start | Peak during pipeline |
|---|---|---|
| NameNode | ~80–180 MB | 110–223 MB |
| DataNode | ~140–210 MB | 106–194 MB |
| HiveServer2 (incl. metastore + local MR) | ~660–710 MB | 1,156–1,237 MB |
| Python pipeline / training | – | 348 MB sampled (488 MB peak footprint measured with `/usr/bin/time -l` for `ml.train`) |
| FastAPI (website) | ~200 MB | – |
| Streamlit | ~90 MB | – |
| **Total** | **~1.3 GB with both web apps** | **~1.4–1.6 GB** (pipeline run, web apps not included) |

The figures vary between runs (JVM garbage collection timing). The stack needs roughly **1.5 GB**
plus the browser. That is well within an 8 GB laptop, though this was measured on a 16 GB machine,
not on an actual 8 GB one. If memory is tight, lower `HIVESERVER2_HEAP_MB` in `.env` (512 is likely
enough for this dataset, but that setting was not tested).

Timing: services start in ~12 s; the full pipeline (upload → Hive tables → 15 queries → export →
training → publish results) takes ~106–110 s; model training ~14 s.

## 7. Offline report mode

If HiveServer2 is not running, the dashboard still opens and shows the results **exported from the
last real Hive run** (`data/exports/hive_analytics/manifest.json` records the engine version and
timestamp). A yellow banner says "Offline report mode", and the "Re-run on Hive" buttons are
disabled. Nothing in offline mode is computed by a substitute SQL engine.
