# Viva Question Bank (with simple answers)

Numbers quoted are from this project's actual run.

## Big Data and Hadoop

**1. What is Big Data?**
Data that is too large, too fast or too varied for one normal computer and traditional tools to
handle. It is described by the V's: Volume, Velocity, Variety (plus Veracity and Value).

**2. Why Hadoop?**
Hadoop stores and processes huge data on many cheap computers working together. If data grows, you
add machines (horizontal scaling) instead of buying one very expensive server. It also keeps copies
of data, so one failed machine does not lose data.

**3. What are the main parts of Hadoop?**
HDFS (storage), YARN (resource management), MapReduce (processing model) and Hadoop Common
(shared libraries).

**4. Why HDFS? How is it different from my laptop's file system?**
HDFS spreads big files over many machines in large blocks (128 MB) and keeps replicas. Many machines
can read different blocks in parallel. A normal file system is limited to one disk on one machine.

**5. What do the NameNode and DataNode do?**
The NameNode is the "index": it knows the folder structure and which blocks make up each file and
where they are. DataNodes store the actual blocks. In our project both run on the laptop.

**6. What is replication? What is it in your project?**
Keeping several copies of each block on different machines (default 3). We use 1 because there is
only one DataNode.

**7. Did you really use HDFS, or just a folder?**
Real HDFS. The file was uploaded with `hdfs dfs -put` to
`hdfs://localhost:9000/crm_project/raw/customer_data/`. We verified it through the NameNode: same
size (5,834,924 bytes) and same line count, and `hdfs fsck` shows its block. Hive table locations
also start with `hdfs://`.

**8. What is MapReduce?**
A way to process data in parallel. *Map* processes each piece separately (e.g. emit job → 1), and
*Reduce* combines the results (e.g. sum per job). Hive turns our SQL into such jobs.

**9. Why didn't you start YARN?**
To save memory (~1–1.5 GB). Hive's MapReduce jobs run with the *local* job runner inside HiveServer2
but still read and write data on HDFS. On a real cluster YARN would distribute the jobs.

## Hive

**10. What is Apache Hive?**
A data warehouse tool on top of Hadoop that lets us query data in HDFS using SQL-like language
(HiveQL) instead of writing Java MapReduce programs.

**11. What is HiveQL?**
Hive's query language. It is very similar to SQL (SELECT, GROUP BY, JOIN, window functions) and has
extras for big data, such as external tables, file formats, partitions and SerDes.

**12. Why use Hive instead of normal SQL (MySQL)?**
MySQL stores data in its own database on one server and is built for many small transactions
(OLTP). Hive queries huge files directly in HDFS on a cluster and is built for big analytical
scans (OLAP). It scales by adding machines, and schema-on-read means the raw files can be queried
without loading them first. *Honest note:* for our 41k rows MySQL or pandas would be faster. We use
Hive to show the architecture that works at large scale.

**13. Explain the Hive architecture.**
Client (Beeline/JDBC/Python) → HiveServer2 → Driver → Compiler (uses the Metastore for table
info) → Optimizer → Execution engine (MapReduce/Tez) → reads and writes data in HDFS.

**14. What is the Metastore? What does it store?**
A database of *metadata*: database names, table names, columns, types, file formats and HDFS
locations. It does not store the table data. We use embedded Apache Derby.

**15. What is HiveServer2?**
The Hive server that accepts queries from remote clients over Thrift/JDBC. Our Python code and the
dashboard connect to it on port 10000.

**16. Managed vs external table?**
Managed: Hive owns the data in its warehouse folder, and DROP TABLE deletes the data. External: Hive
only stores the schema for files that live elsewhere, and DROP TABLE keeps the files. Our raw CSV is
external (`customer_raw`); the cleaned ORC tables are managed.

**17. What is schema-on-read?**
The structure is applied when data is read, not when it is stored. We created `customer_raw` on top
of an already uploaded CSV without loading or converting anything.

**18. What is ORC and why did you use it?**
Optimized Row Columnar, a compressed column-oriented file format with built-in statistics. Queries
read only the columns they need, so they are faster and use less disk than CSV. In our project the
ORC table is 246 KB on HDFS versus 5.8 MB for the same rows as CSV (about 24× smaller).

**19. What is a SerDe?**
Serializer/Deserializer: it tells Hive how to turn file bytes into rows and columns. We used
`OpenCSVSerde` because the file uses `;` separators and quoted values.

**20. What is CTAS?**
CREATE TABLE AS SELECT: creates a table and fills it from a query in one step. We used it to build
the ORC table `customer_data` from `customer_raw` with proper types.

**21. Give an example HiveQL query from your project and its result.**
`SELECT contact, COUNT(*), ROUND(100*AVG(subscribed),2) FROM customer_data GROUP BY contact;`
→ cellular 26,144 customers at 14.74%; telephone 15,044 at 5.23%.

**22. Did you face any Hive problems?**
Yes, two real ones. (1) `COUNT(*)` gave 41,189 instead of 41,188 because the CSV header was counted
in MapReduce jobs; setting `hive.input.format=HiveInputFormat` fixed it. (2) A join failed because
Hive 4.0.1's map-join helper task crashed in a separate JVM; running it in-process
(`hive.exec.submit.local.task.via.child=false`) fixed it. Our tests compare Hive counts with pandas,
so this kind of problem would be caught again.

**23. What are partitioning and bucketing?**
Partitioning splits a table into folders by a column value (e.g. month=may), so a query on May reads
only that folder. Bucketing hashes rows into a fixed number of files, which helps joins and sampling.
We did not need them for 41k rows; they are listed as future work.

## Data and ML

**24. Which dataset did you use?**
The UCI Bank Marketing dataset (bank-additional-full): 41,188 phone contacts of a Portuguese bank,
2008–2010, 20 inputs, target "subscribed to term deposit" (yes 4,640 / no 36,548). Licence CC BY 4.0.

**25. Why did you remove the `duration` column?**
It is the length of the call, known only after the call. The outcome is known at the same time.
Using it would be "cheating" (target leakage): the model would look excellent but could not be used
before calling anyone. UCI's own documentation says to discard it for a realistic model.

**26. What is data leakage? How did you prevent it?**
When the model sees information during training that it would not have in real use. We (1) dropped
`duration`, (2) fitted scaling and encoding only on training data inside a scikit-learn Pipeline,
(3) removed exact duplicates so a copy cannot appear in both train and test, (4) chose the model and
threshold using only training data (cross-validation).

**27. How did you handle missing values?**
There were no NULLs. Missing categories are written as "unknown", and we kept "unknown" as its own
category, because deleting those rows would remove about a quarter of the data.

**28. What is predictive analytics?**
Using historical data and statistical/ML models to estimate future or unknown outcomes. Here: the
probability that a customer will subscribe if called.

**29. What is the difference between analytics and prediction in your project?**
Analytics (HiveQL) *describes* groups: e.g. "students subscribe at 31%". Prediction (ML) *estimates
for one specific customer*, combining all their attributes: e.g. "this customer: 63%".

**30. What is classification?**
Supervised learning where the answer is a category. Ours is binary: yes or no.

**31. Which algorithms did you use and which was selected?**
Logistic Regression, Decision Tree and Random Forest. **Random Forest** was selected because it had
the best 5-fold cross-validated PR-AUC (0.467). On the test set: ROC-AUC 0.811, precision 0.473,
recall 0.596, F1 0.527.

**32. Explain Random Forest simply.**
Many decision trees, each trained on a random sample of rows and features, voting together. The
average of many varied trees is more accurate and less overfitted than one tree.

**33. Why not choose the model with the best accuracy?**
Only 11% said yes. A model that always says "no" is 88.7% accurate but useless. Our models' accuracy
(~88%) is about the same as that baseline, while they find ~60% of subscribers. So we used PR-AUC,
F1, precision and recall.

**34. What is a confusion matrix? Explain yours.**
A 2×2 table of correct and wrong predictions. Random Forest on 8,236 test customers: 6,691 true
negatives, 617 false positives (called but did not buy), 375 false negatives (missed buyers), 553
true positives (found buyers).

**35. What are precision and recall?**
Precision: of the customers we predicted "yes", how many really subscribed (47.3%). Recall: of all
real subscribers, how many we found (59.6%).

**36. What is ROC-AUC?**
The probability that the model gives a randomly chosen subscriber a higher score than a randomly
chosen non-subscriber. 0.5 = random guessing, 1.0 = perfect. Ours is 0.811.

**37. Why is your threshold 0.22 and not 0.5?**
Because "yes" is rare, probabilities are mostly low. At 0.5 the model found only 23% of
subscribers. We chose the threshold that gives the best F1 on cross-validated training predictions.

**38. What is cross-validation?**
Splitting the training data into 5 parts and training 5 times, each time validating on a different
part. The average score is more reliable than one split, and the test set stays untouched.

**39. Is your model's probability guaranteed to be correct?**
No. It is an estimate learned from 2008–2010 Portuguese data. In Hive we checked that the ranking is
sensible: test customers scored 60–100% actually subscribed at 72.7%, those scored 0–10% at 4.7%.
For other banks or years it could be off.

**40. Which features matter most?**
By permutation importance: contact type, number of employees (nr_employed), Euribor rate, employment
variation rate, month and previous campaign outcome.

## Dashboard and project

**41. Why Streamlit?**
It turns Python scripts into an interactive web app without HTML/JavaScript or a separate backend.
The analytics, the model and the dashboard are all Python, so it is simple and light.

**42. Why did you also build a React + FastAPI website?**
Streamlit is limited to its own widgets and layouts. The website gives a custom, animated interface:
a Hive Lab that re-runs queries live, a threshold explorer, and live scoring as you type. FastAPI is
a thin JSON layer over the same Python modules, so no analytics logic is duplicated. Power BI was
dropped because Power BI Desktop needs Windows and a website runs anywhere.

**42a. What is FastAPI and what does it do here?**
A Python web framework for building APIs. Our API (`api/main.py`) has endpoints such as
`/api/queries/{id}/run` (runs HiveQL on HiveServer2), `/api/predict` (scores a customer with the saved
model) and `/api/model`. It also serves the built React files. It automatically generates interactive
documentation at `/docs`.

**42b. What is React? How do the website and the backend talk?**
React is a JavaScript library for building user interfaces from components (Dock, Gauge, UCurve…). The
browser calls the FastAPI endpoints with `fetch` and receives JSON. For example, on the Predict page
every form change sends `POST /api/predict` and the gauge animates to the returned probability.

**42c. How does the threshold explorer work?**
The API sends the model's probability for each of the 8,236 held-out customers. When you drag the
line, the browser recounts TP/FP/FN/TN at that threshold and recomputes precision, recall, F1 and
accuracy instantly. This shows the trade-off between calling more people and wasting calls.

**43. How do you prove the dashboard numbers came from Hive?**
Each chart shows its HiveQL and execution time. The "Re-run on Hive" button executes it live on
HiveServer2. A manifest records the Hive version and run time, and automated tests compare Hive
results with an independent pandas calculation.

**44. What happens if Hive is not running?**
The dashboard shows "Offline report mode" and displays the results saved from the last real Hive run.
It never pretends to be live and never substitutes another SQL engine.

**45. How much memory does your system use?**
About 1.4–1.6 GB at peak during the full pipeline (HiveServer2 ~1.2 GB, NameNode and DataNode
~0.1–0.2 GB each, Python ~0.35–0.5 GB), measured on the laptop.

**46. Is 41,188 rows "big data"?**
No. It is a demonstration dataset. The project demonstrates the big-data *architecture and tools*.
The same HiveQL would run on billions of rows on a cluster, but we did not measure large-scale
performance.

**47. What would you improve?**
Multi-node cluster with YARN and Tez, partitioned tables, time-based validation, gradient boosting,
per-customer explanations, authentication, and automated browser tests for the website.
