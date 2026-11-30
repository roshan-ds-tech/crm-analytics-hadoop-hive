# Third-party notices

## Dataset

**Bank Marketing** — Moro, S., Rita, P., & Cortez, P. (2014). UCI Machine Learning Repository.
https://doi.org/10.24432/C5K306 — licensed under **CC BY 4.0**.
The raw file is downloaded by `scripts/setup.sh`. The files in `data/processed/` and `data/exports/`
are derived from it (via HDFS/Hive and the ML pipeline) and are redistributed under the same licence,
with this attribution.

## Fonts (bundled in `app/static/fonts/` and `frontend/public/fonts/`)

All licensed under the **SIL Open Font License 1.1** (https://openfontlicense.org), obtained from
Google Fonts:

| Font | Copyright |
|---|---|
| Inter | © The Inter Project Authors |
| Space Grotesk | © The Space Grotesk Project Authors |
| JetBrains Mono | © The JetBrains Mono Project Authors |
| Instrument Serif | © The Instrument Serif Project Authors |

## Software (installed by the setup scripts, not stored in this repository)

Apache Hadoop and Apache Hive (Apache License 2.0); Azul Zulu OpenJDK 8 (GPLv2 with Classpath
Exception); Python and npm packages under their own licences (see `requirements.txt` and
`frontend/package.json`).
