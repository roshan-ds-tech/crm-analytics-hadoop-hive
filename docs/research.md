# Research Report

A short summary of the background used to design this project. Primary sources are the official
documentation listed under References.

## 1. Big Data

Big Data means datasets that are too large, too fast-moving or too varied to store and process
comfortably on one machine with traditional tools. It is usually described with the **V's**:
**Volume** (size), **Velocity** (speed of arrival), **Variety** (structured, semi-structured,
unstructured), plus **Veracity** (quality) and **Value** (usefulness).

## 2. Apache Hadoop

Hadoop is an open-source framework for storing and processing large data on clusters of ordinary
computers. Its core modules are:

| Module | Role |
|---|---|
| **HDFS** | Distributed file system: stores data in blocks across machines |
| **YARN** | Cluster resource manager: schedules jobs on machines |
| **MapReduce** | Programming model: *map* (process pieces in parallel) then *reduce* (combine results) |
| **Common** | Shared libraries and utilities |

## 3. HDFS (Hadoop Distributed File System)

- A **NameNode** keeps the *metadata*: the directory tree and which blocks make up each file.
- **DataNodes** store the actual *blocks* (128 MB by default) and serve them to clients.
- Each block is **replicated** (default 3 copies) on different DataNodes for fault tolerance.
- HDFS is designed for **write-once, read-many**, large sequential reads, not for small random
  updates.

In this project HDFS runs as a **single-node "pseudo-distributed" cluster**: one NameNode and one
DataNode on the laptop, replication factor 1. It is still the real HDFS protocol: files are written
as blocks through the DataNode, and Hive reads them through `hdfs://localhost:9000/...` URIs.

## 4. Apache Hive

Hive is a **data warehouse system on top of Hadoop**. It lets users query files in HDFS with
**HiveQL**, a SQL-like language, instead of writing Java MapReduce code. Hive translates each query
into a plan of jobs (MapReduce, Tez or Spark) that run over the data in HDFS.

Key ideas:

- **Schema-on-read**: the table schema is applied when data is *read*, not when it is loaded. An
  `EXTERNAL TABLE` simply points at files already in HDFS.
- **Managed vs external tables**: Hive owns the data of a managed table (stored under the warehouse
  directory; `DROP TABLE` deletes it). For an external table, Hive owns only the metadata.
- **File formats**: TEXTFILE/CSV for raw data; **ORC** (columnar, compressed, with min/max
  statistics) for fast analytical queries.
- **SerDe** (Serializer/Deserializer): tells Hive how to parse a file format (e.g. `OpenCSVSerde`).

### Hive architecture

```mermaid
flowchart LR
  C[Clients<br>Beeline / JDBC / Python PyHive] --> HS2[HiveServer2<br>Thrift service]
  HS2 --> D[Driver]
  D --> COMP[Compiler<br>parse, analyse, plan]
  COMP <--> MS[(Metastore<br>table schemas, locations)]
  D --> OPT[Optimizer]
  OPT --> EX[Execution engine<br>MapReduce / Tez]
  EX <--> HDFS[(HDFS<br>table data)]
```

- **HiveServer2 (HS2)**: the server that accepts queries from many clients over Thrift
  (JDBC/ODBC/Python).
- **Metastore**: a relational database (Derby, MySQL, PostgreSQL ...) that stores *metadata*
  (databases, tables, columns, partitions, HDFS locations). Table *data* never goes in the metastore.
- **Driver / Compiler / Optimizer**: parses HiveQL, checks it against the metastore, builds and
  optimises an execution plan (a DAG of stages).
- **Execution engine**: runs the stages. Hive 4 recommends Tez; classic MapReduce is deprecated but
  still included. This project uses MapReduce in **local mode** (explained in architecture.md).

### How Hive accesses Hadoop data

1. A query refers to a table, e.g. `crm_analytics.customer_data`.
2. The compiler asks the metastore for the table's schema, file format, SerDe and HDFS location
   (`hdfs://localhost:9000/user/hive/warehouse/crm_analytics.db/customer_data`).
3. The execution engine lists the files at that location through the NameNode, reads the blocks from
   the DataNode(s), applies the SerDe to turn bytes into rows, and executes the operators
   (filter, group-by, join ...).
4. Results are written to a scratch directory and fetched by HiveServer2 for the client.

## 5. Customer Relationship Management (CRM) and analytics

CRM is how a business manages its interactions with customers and prospects, including sales,
marketing and service. **Customer behaviour analytics** studies data about customers (demographics,
account status, past contacts and responses) to understand who responds, when, and through which
channel. **Predictive analytics** goes one step further and uses historical data to estimate
*future* outcomes, for example "how likely is this customer to accept our offer?". Marketing teams use
this to call the most promising customers first and to avoid annoying unlikely ones.

## 6. Classification and model evaluation

**Classification** is supervised learning where the output is a category, here *yes/no* (binary).

| Algorithm | Idea | Strength | Weakness |
|---|---|---|---|
| Logistic Regression | Weighted sum of inputs passed through the sigmoid function → probability | Fast, explainable coefficients | Only linear decision boundaries (unless features are engineered) |
| Decision Tree | Series of if/else splits that make groups as "pure" as possible | Easy to visualise and explain | Overfits easily; unstable |
| Random Forest | Many decision trees on random samples/features, votes averaged | Accurate, robust, handles interactions | Less interpretable, larger model |

**Preprocessing**: categorical text must be turned into numbers (**one-hot encoding**), and numeric
features often need **scaling** (for Logistic Regression). The preprocessing must be **fitted only on
training data**. Otherwise information from the test set "leaks" into training and the scores are too
optimistic. A scikit-learn `Pipeline` + `ColumnTransformer` enforces this.

**Evaluation metrics** (TP = true positive, FP = false positive, FN = false negative, TN = true negative):

| Metric | Formula | Meaning here |
|---|---|---|
| Accuracy | (TP+TN)/all | Share of correct predictions. Misleading with imbalance |
| Precision | TP/(TP+FP) | Of customers predicted "yes", how many really subscribed |
| Recall | TP/(TP+FN) | Of real subscribers, how many we found |
| F1 | 2·P·R/(P+R) | Balance of precision and recall |
| ROC-AUC | Area under TPR-vs-FPR curve | Probability a random subscriber is ranked above a random non-subscriber |
| PR-AUC (average precision) | Area under precision-recall curve | Better summary than ROC-AUC when positives are rare |
| Confusion matrix | 2×2 table of TN/FP/FN/TP | Shows exactly which mistakes are made |

**Class imbalance**: only 11.3% of customers subscribed, so a model that always says "no" is 88.7%
accurate and useless. This project therefore selects models with PR-AUC and tunes the decision
threshold for F1.

**Cross-validation**: the training data is split into *k* folds (here 5); each fold is used once as
a validation set. This gives a more reliable estimate than a single split and keeps the test set
untouched for the final evaluation.

## 7. Dashboard visualisation

Streamlit turns a Python script into an interactive web app (widgets, tables, charts) without writing
HTML/JavaScript, and Plotly provides interactive charts with hover tooltips. This suits a data
project where the analytics and the model are already in Python. For a fully custom interface, a
**React** single-page application talks to a **FastAPI** backend: FastAPI exposes the Python results
as a JSON API (with automatic OpenAPI documentation), and React renders them as interactive,
animated components in the browser. (Power BI was considered but dropped: Power BI Desktop runs only
on Windows.)

## 8. Why Apache Hive is appropriate for this project, and what it does not prove

**Why Hive fits:**

- The subject is Big Data Technology. Hive is the standard way to run SQL analytics over data stored
  in HDFS, and it shows the core ideas: distributed storage, schema-on-read, metastore,
  query-to-job compilation, columnar formats (ORC).
- CRM questions such as "conversion rate by segment" are naturally **aggregations** (GROUP BY, window
  functions, joins), which is exactly what Hive is built for.
- The same HiveQL would run unchanged on a multi-node cluster with billions of rows. Only the cluster
  size would change.

**Honest limitation:** the demonstration dataset has 41,188 rows (5.8 MB). It is small enough for
pandas on a laptop, and a single-node Hive takes 1–17 seconds per query, slower than pandas would be.
**This project demonstrates the Hive/HDFS architecture and workflow; it does not demonstrate or
measure large-scale performance.** Hive's advantages (parallelism across machines, data larger than
memory, fault tolerance) appear only at a scale that a single laptop cannot show.

## References

1. Apache Hadoop — https://hadoop.apache.org/ ; Single-node setup guide:
   https://hadoop.apache.org/docs/r3.3.6/hadoop-project-dist/hadoop-common/SingleCluster.html ;
   HDFS architecture: https://hadoop.apache.org/docs/r3.3.6/hadoop-project-dist/hadoop-hdfs/HdfsDesign.html
2. Apache Hive — https://hive.apache.org/ ; Hive documentation: https://hive.apache.org/docs/latest/ ;
   Hive with Docker: https://hive.apache.org/docs/latest/admin/setting-up-hive-with-docker/
3. scikit-learn — https://scikit-learn.org/stable/ (Pipeline, ColumnTransformer, model evaluation guide)
4. Streamlit — https://docs.streamlit.io/
5. Moro, S., Rita, P., & Cortez, P. (2014). Bank Marketing [Dataset]. UCI Machine Learning Repository.
   https://doi.org/10.24432/C5K306 — https://archive.ics.uci.edu/dataset/222/bank+marketing (CC BY 4.0)
6. Moro, S., Cortez, P., & Rita, P. (2014). A Data-Driven Approach to Predict the Success of Bank
   Telemarketing. *Decision Support Systems*, 62, 22–31.
