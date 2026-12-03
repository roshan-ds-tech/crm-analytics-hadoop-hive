# CRM Data Analytics — An Apache Hive Approach to Predictive Analytics

A college Big Data Technology project:
**Customer dataset → Hadoop HDFS → Apache Hive (HiveQL) → Python machine learning → React + FastAPI
website and Streamlit dashboard**. It runs on one laptop, with free software only.

- **Data:** UCI Bank Marketing (41,188 customers, CC BY 4.0). Task: will a customer subscribe to a
  term deposit? (yes/no)
- **Storage:** real single-node HDFS (Hadoop 3.3.6)
- **Processing:** real Apache Hive 4.0.1 (HiveServer2, Derby metastore, warehouse on HDFS, ORC tables)
- **ML:** scikit-learn: Logistic Regression, Decision Tree, Random Forest (leakage-free)
- **UI:** a custom React website served by FastAPI (http://localhost:8600) and a Streamlit dashboard
  (http://localhost:8501), both with light and dark themes (yellow / black / grey / white / cream)

---

## Choose how to run it

| Option | What you get | Needs | Time |
|---|---|---|---|
| **A. Windows: quick start** | Both dashboards, all analytics, the model and live predictions, using the **saved results of the real Hive run** (labelled *offline report mode*) | Windows 10/11, Python 3.11+, Node.js 22 LTS+, Git | ~5 min |
| **B. Full Big Data pipeline** (Windows via **WSL2**, or macOS / Linux) | Everything in A **plus** real HDFS + Hive: upload, HiveQL, live "Run on HiveServer2" | Same tools inside Ubuntu (WSL2) or macOS/Linux; ~2.5 GB free disk | ~20 min first time |

Hadoop and Hive do not run natively on Windows. That is why option B on Windows uses WSL2
(Microsoft's built-in Linux), where the project's scripts run unchanged.

---

## A. Windows: quick start (no Hadoop needed)

### 1. Install the prerequisites (once)

Open **PowerShell** and run (or install from the websites):

```powershell
winget install -e --id Git.Git
winget install -e --id Python.Python.3.12
winget install -e --id OpenJS.NodeJS.LTS
```

Close and reopen PowerShell, then check the versions:

```powershell
git --version
py -3.12 --version      # Python 3.11 or newer
node --version          # v22.22 or newer
```

> If you install Python from python.org, tick **"Add python.exe to PATH"**.

### 2. Clone and set up

```powershell
git clone https://github.com/roshan-ds-tech/crm-analytics-hadoop-hive.git
cd crm-analytics-hadoop-hive
scripts\windows\setup.cmd
```

`setup.cmd` creates `.venv`, installs the Python packages, builds the React website, downloads and
validates the dataset, and checks that the saved model loads. If the model was saved with a different
scikit-learn version, it retrains from the committed Hive export, which takes about 30 seconds.

### 3. Start / stop

```powershell
scripts\windows\start.cmd     # opens http://localhost:8600 in your browser
scripts\windows\stop.cmd
```

| URL | What |
|---|---|
| http://localhost:8600 | React website (Overview, Data journey, Hive Lab, Models, Predict, Exports) |
| http://localhost:8501 | Streamlit dashboard |
| http://localhost:8600/docs | FastAPI interactive API documentation |

You can also double-click the `.cmd` files in `scripts\windows\`. In this mode, the **Run on
HiveServer2** buttons are disabled and a banner says *offline report mode*. Every chart still shows
the real results that Hive produced in the last full pipeline run, which are committed in
`data/exports/hive_analytics/`.

### Run the tests (optional)

```powershell
.venv\Scripts\python -m pytest
```

HDFS/Hive tests are skipped automatically when Hadoop/Hive are not running.

---

## B. Full pipeline: HDFS + Hive + ML

### B1. On Windows: set up WSL2 first (once)

In **PowerShell as Administrator**:

```powershell
wsl --install -d Ubuntu-24.04
```

Restart when asked, open **Ubuntu** from the Start menu, and create a Linux user. Then, **inside
Ubuntu**, install the tools:

```bash
sudo apt update
sudo apt install -y git curl unzip python3 python3-venv python3-pip
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
python3 --version   # 3.12 on Ubuntu 24.04
node --version      # v22.x
```

> Clone the project **inside the Linux home folder** (`~`), not under `/mnt/c/...`. Hadoop is
> much slower and file permissions break on the Windows drive. Browsers on Windows can open
> `http://localhost:8600` etc. directly; WSL2 forwards the ports.

### B2. On macOS

```bash
brew install git python@3.12 node
```

### B3. Clone, set up, run (WSL2 Ubuntu, macOS or Linux)

```bash
git clone https://github.com/roshan-ds-tech/crm-analytics-hadoop-hive.git
cd crm-analytics-hadoop-hive
./scripts/setup.sh                     # JDK 8 + Hadoop 3.3.6 + Hive 4.0.1 into ~/bdt-stack (no root),
                                       # Python venv, React build, dataset   (~1.2 GB download, once)
./scripts/start.sh --services-only     # start HDFS (NameNode + DataNode) and HiveServer2 (~15 s)
./scripts/run_pipeline.sh              # CSV -> HDFS -> Hive tables -> 15 HiveQL queries -> export
                                       #   -> train 3 models -> write predictions back to Hive (~2 min)
./scripts/start.sh                     # services + website (:8600) + Streamlit (:8501)
./scripts/status.sh                    # what is running and how much RAM it uses
./scripts/stop.sh                      # stop only this project's processes (data is kept)
```

Quick view without Hadoop on macOS/Linux: `./scripts/setup.sh --web-only` then
`./scripts/start.sh --web-only`.

Extra web UIs while running: HDFS NameNode http://localhost:9870 · HiveServer2 http://localhost:10002.
Command-line Hive (Beeline):

```bash
bash -c 'source scripts/common.sh && beeline -u "$BEELINE_URL" -e "SELECT job, COUNT(*) FROM crm_analytics.customer_data GROUP BY job"'
```

Tests: `.venv/bin/python -m pytest` (data, HDFS, Hive, ML, Streamlit `AppTest`, FastAPI).

---

## Requirements summary

| Tool | Version | Used for |
|---|---|---|
| Python | **3.11 or newer** (developed and tested on 3.14) | pipeline, ML, FastAPI, Streamlit (`requirements.txt`) |
| Node.js | **22.22+** (22 LTS or newer) | building the React website (`frontend/package-lock.json`) |
| Git | any | cloning |
| Java 8, Hadoop 3.3.6, Hive 4.0.1 | downloaded automatically by `scripts/setup.sh` (option B only) | HDFS + Hive |
| curl, tar, unzip | system tools (option B only; preinstalled on macOS) | downloads |
| RAM | 8 GB laptop is enough: ~1.5 GB peak for the full stack | |

Settings (ports, heap sizes, install folder) are in `.env`, which is created from `.env.example`.
Change `API_PORT` / `STREAMLIT_PORT` there if a port is already in use.

## Results at a glance (actual run)

| | |
|---|---|
| Rows in HDFS / Hive | 41,188 (raw = ORC = source) |
| HiveQL analytics | 15 queries + 1 prediction-validation join, all via HiveServer2 |
| Selected model | Random Forest (best 5-fold CV PR-AUC 0.467) |
| Test ROC-AUC / PR-AUC | 0.811 / 0.485 (base rate 0.113) |
| Test precision / recall / F1 | 0.473 / 0.596 / 0.527 at threshold 0.22 |
| Peak RAM, full pipeline | ≈1.4–1.6 GB (HiveServer2 ≈1.2 GB) |
| Full pipeline time | ≈110 s; services start in ≈12 s |

Accuracy (0.880) is *not* better than always answering "no" (0.887). See
[docs/model_evaluation.md](docs/model_evaluation.md) for why that is expected and why the model is
still useful.

## What is in the repository

```
frontend/           React website (Vite, TypeScript, Tailwind, Motion; custom SVG charts)
api/                FastAPI backend for the website (also serves frontend/dist)
app/                Streamlit dashboard (+ .streamlit/config.toml light/dark themes)
pipeline/           dataset download/validation, HDFS wrapper, Hive client, Hive table build,
                    HiveQL runner, Hive export, publish_results, doc generator
ml/                 preprocess, train, evaluate, predict, ensure_model
hive/               HiveQL: schema/ (DDL), queries/ (15 analytics queries), conf/ (hive-site template)
hadoop/config/      core-site, hdfs-site, mapred-site templates
scripts/            bash scripts (macOS / Linux / WSL2) and scripts/windows/ (PowerShell + .cmd)
tests/              pytest suites
data/processed/     tables exported from Hive by the last real run      (committed)
data/exports/       HiveQL results, model CSVs, reporting dataset         (committed)
models/             trained pipeline (.joblib) + model_report.json        (committed)
docs/               report, viva Q&A, architecture, dataset, methodology, results, evidence/
```

Not in git (re-created by the setup scripts): `.venv/`, `frontend/node_modules/`, `frontend/dist/`,
`data/raw/` (downloaded from UCI), `.env`, `logs/`, and the Hadoop/Hive install in `~/bdt-stack`.

## Documentation

| Document | Content |
|---|---|
| [docs/academic_report.md](docs/academic_report.md) | Full report: abstract → conclusion (22 sections, Mermaid diagrams) |
| [docs/viva_questions.md](docs/viva_questions.md) | Viva questions with simple answers |
| [docs/research.md](docs/research.md) | Big Data, Hadoop, HDFS, Hive, CRM, ML background + why Hive |
| [docs/architecture.md](docs/architecture.md) | Stack, versions, config, ports, DFDs, measured RAM |
| [docs/dataset.md](docs/dataset.md) | Verified schema, unknowns, leakage exclusions |
| [docs/methodology.md](docs/methodology.md) | Step-by-step pipeline |
| [docs/hive_queries.md](docs/hive_queries.md) | All HiveQL with real results (generated) |
| [docs/model_evaluation.md](docs/model_evaluation.md) | Metrics, confusion matrix, importance (generated) |
| [docs/website.md](docs/website.md) | React + FastAPI website: API, pages, design system |
| [docs/dashboard.md](docs/dashboard.md) | Streamlit dashboard pages, themes, live vs offline mode |
| [docs/evidence/](docs/evidence/) | Machine-written proof of the real run: HDFS upload/fsck, Hive tables, query timings, memory profile |

## Troubleshooting

| Symptom | Fix |
|---|---|
| Windows: `running scripts is disabled on this system` | Use the `.cmd` files; they run PowerShell with `-ExecutionPolicy Bypass` for that script only |
| Windows: `Python 3.11+ not found` | `winget install -e --id Python.Python.3.12`, then open a new terminal |
| Windows: `python` opens the Microsoft Store | Install Python as above; the setup prefers the `py` launcher |
| `Node.js … is too old` | Install Node.js 22 LTS or newer (`winget install -e --id OpenJS.NodeJS.LTS`, or NodeSource on Ubuntu) |
| Port 8600 / 8501 already in use | Change `API_PORT` / `STREAMLIT_PORT` in `.env` |
| WSL2: very slow / permission errors | Clone inside `~` in Ubuntu, not under `/mnt/c` |
| `HiveServer2 did not start` | See `~/bdt-stack/logs/hive/hive.log`; check port 10000 is free |
| NameNode in safe mode | Wait a few seconds; `start.sh` waits automatically |
| Port 9000 already used | Change `HDFS_URI` in `.env`, re-run `./scripts/setup.sh` |
| `CERTIFICATE_VERIFY_FAILED` downloading the dataset | Handled via `certifi`; on macOS also run `Install Certificates.command` |
| Model fails to load after a library upgrade | `.venv/bin/python -m ml.ensure_model` (Windows: `.venv\Scripts\python -m ml.ensure_model`) |
| Start the Hadoop side from scratch | `./scripts/stop.sh && rm -rf ~/bdt-stack/data` then `./scripts/setup.sh` |
| Low memory | Lower `HIVESERVER2_HEAP_MB` in `.env` (default 1024) |

## Honest scope notes

- **Tested on:** macOS 26 (Apple M5), full pipeline and all tests. The Windows PowerShell scripts and
  the WSL2/Linux path were written for those platforms but **have not been run on them yet**. Please
  report problems.
- This is a **single-node** demo: 41k rows do not demonstrate Hive's large-scale performance; the
  project demonstrates the architecture and workflow.
- MapReduce runs in Hadoop's local job runner (no YARN) to save RAM; data still goes through HDFS.
- **Offline report mode** shows the last *exported Hive results*, clearly labelled; no other SQL
  engine stands in for Hive.
- Model probabilities are estimates from 2008–2010 data, not guarantees for real customers.

## Licence and credits

Dataset: Moro, S., Rita, P., & Cortez, P. (2014). Bank Marketing. UCI Machine Learning Repository,
https://doi.org/10.24432/C5K306, CC BY 4.0. Fonts: SIL Open Font License 1.1. See
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
