"""Verified schema of the UCI Bank Marketing dataset (bank-additional-full.csv).

Source: https://archive.ics.uci.edu/dataset/222/bank+marketing (CC BY 4.0)
Moro, S., Cortez, P. & Rita, P. (2014). A Data-Driven Approach to Predict the Success
of Bank Telemarketing. Decision Support Systems, 62, 22-31.
"""

# Column names exactly as they appear in the CSV header (dots are not valid in Hive identifiers,
# so the Hive tables rename e.g. "emp.var.rate" -> "emp_var_rate").
RAW_COLUMNS = [
    "age", "job", "marital", "education", "default", "housing", "loan", "contact",
    "month", "day_of_week", "duration", "campaign", "pdays", "previous", "poutcome",
    "emp.var.rate", "cons.price.idx", "cons.conf.idx", "euribor3m", "nr.employed", "y",
]
EXPECTED_ROWS = 41188
TARGET = "y"
TARGET_LABELS = {"yes", "no"}

CATEGORICAL_DOMAINS = {
    "job": {"admin.", "blue-collar", "entrepreneur", "housemaid", "management", "retired",
            "self-employed", "services", "student", "technician", "unemployed", "unknown"},
    "marital": {"divorced", "married", "single", "unknown"},
    "education": {"basic.4y", "basic.6y", "basic.9y", "high.school", "illiterate",
                  "professional.course", "university.degree", "unknown"},
    "default": {"no", "yes", "unknown"},
    "housing": {"no", "yes", "unknown"},
    "loan": {"no", "yes", "unknown"},
    "contact": {"cellular", "telephone"},
    "month": {"jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"},
    "day_of_week": {"mon", "tue", "wed", "thu", "fri"},
    "poutcome": {"failure", "nonexistent", "success"},
}
NUMERIC_COLUMNS = ["age", "duration", "campaign", "pdays", "previous", "emp.var.rate",
                   "cons.price.idx", "cons.conf.idx", "euribor3m", "nr.employed"]

# Fields deliberately excluded from the predictive model, with reasons.
EXCLUDED_FROM_MODEL = {
    "duration": "Call length is only known after the call ends, and the call outcome (y) is "
                "known at the same time. UCI explicitly says to discard it for a realistic "
                "predictive model (duration=0 implies y='no'). Using it would be target leakage.",
    "pdays": "Uses the sentinel 999 for 'never contacted'. Replaced by the binary feature "
             "previously_contacted (pdays != 999), computed in Hive; 'previous' and 'poutcome' "
             "already carry the prior-campaign history.",
}
