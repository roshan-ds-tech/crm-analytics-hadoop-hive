import pandas as pd
import streamlit as st

from components import charts, ui
from components.data import fmt_time, model_report

r = model_report()
if not r:
    ui.page_header("Machine Learning Models")
    ui.banner("error", "<b>No trained model yet.</b> Run <code>./scripts/run_pipeline.sh</code>.")
    st.stop()

sel = next(m for m in r["models"] if m["model"] == r["selected_model"])
ui.page_header("Machine Learning Models",
               f"Trained {fmt_time(r['trained_at'])} on {r['rows']:,} rows exported from Hive. Train "
               f"{r['train_rows']:,} / test {r['test_rows']:,} (stratified, random_state={r['random_state']}).",
               eyebrow="Layer 4 · Prediction", chips=[(f"Selected: {r['selected_model']}", "accent")])
t = sel["test"]
ui.kpis([
    {"label": "ROC-AUC", "value": f"{t['roc_auc']:.3f}", "sub": "0.5 = random guessing", "hl": True},
    {"label": "PR-AUC", "value": f"{t['average_precision']:.3f}",
     "sub": f"random guessing = base rate {r['positive_rate']['test']:.3f}"},
    {"label": "Recall", "value": f"{t['recall']:.1%}", "sub": "share of real subscribers found"},
    {"label": "Precision", "value": f"{t['precision']:.1%}", "sub": "predicted 'yes' that subscribed"},
    {"label": "F1", "value": f"{t['f1']:.3f}", "sub": f"threshold {sel['threshold']:.2f}"},
])
ui.banner("live", f"<b>How it was chosen.</b> {r['selection_metric']}. The decision threshold "
          f"({sel['threshold']:.2f}) is the {r['threshold_rule']}. The test set was used only for the final "
          "scores. Accuracy is shown, but it is not used to choose: always predicting <i>no</i> scores "
          f"{r['baseline']['accuracy']:.1%} accuracy and finds no subscribers.")

ui.section("Model comparison", number="01")
rows = pd.DataFrame([{
    "Model": m["model"], "Best params": ", ".join(f"{k}={v}" for k, v in m["best_params"].items()),
    "CV PR-AUC": f"{m['cv_mean']['average_precision']:.3f} ± {m['cv_std']['average_precision']:.3f}",
    "CV ROC-AUC": round(m["cv_mean"]["roc_auc"], 3), "Threshold": m["threshold"],
    "Test accuracy": round(m["test"]["accuracy"], 3), "Test precision": round(m["test"]["precision"], 3),
    "Test recall": round(m["test"]["recall"], 3), "Test F1": round(m["test"]["f1"], 3),
    "Test ROC-AUC": round(m["test"]["roc_auc"], 3), "Test PR-AUC": round(m["test"]["average_precision"], 3),
    "Train time (s)": m["train_seconds"]} for m in r["models"]])
st.dataframe(rows, hide_index=True, width="stretch")
st.caption(f"Reference: {r['baseline']['model']} has test accuracy {r['baseline']['accuracy']:.3f}, "
           "recall 0 and F1 0. All three models beat it on recall, F1 and PR-AUC, while their accuracy is "
           "about the same or slightly lower, which shows why accuracy alone is misleading here.")

long = pd.DataFrame([{"model": m["model"], "metric": k.replace("average_precision", "PR-AUC")
                      .replace("roc_auc", "ROC-AUC").capitalize() if k in ("accuracy", "precision", "recall")
                      else k.replace("average_precision", "PR-AUC").replace("roc_auc", "ROC-AUC").upper(),
                      "value": m["test"][k]}
                     for m in r["models"] for k in ("accuracy", "precision", "recall", "f1", "roc_auc", "average_precision")])
st.plotly_chart(charts.metric_comparison(long), width="stretch", config={"displayModeBar": False})

a, b = st.columns(2)
a.plotly_chart(charts.roc_curves(r["models"]), width="stretch")
b.plotly_chart(charts.pr_curves(r["models"], r["positive_rate"]["test"]), width="stretch")

ui.section("Confusion matrices", "Test set, each model at its own tuned threshold.", "02")
cols = st.columns(len(r["models"]))
for col, m in zip(cols, r["models"]):
    col.plotly_chart(charts.confusion_matrix(m["test"]["confusion_matrix"],
                                             f"{m['model']}{' (selected)' if m is sel else ''} · thr {m['threshold']:.2f}"),
                     width="stretch")
st.caption("TN = correctly predicted no · FP = predicted yes but did not subscribe · "
           "FN = missed subscriber · TP = correctly found subscriber.")

ui.section("Important features", number="03")
imp = pd.DataFrame(r["permutation_importance"])
st.plotly_chart(charts.importance_bars(imp), width="stretch")
st.caption("Permutation importance: how much the selected model's test PR-AUC drops when one input "
           "column is randomly shuffled. Economic indicators (nr_employed, euribor3m, emp_var_rate) "
           "and contact type carry most of the signal.")

with st.expander("Excluded fields (leakage prevention)"):
    for k, v in r["excluded_fields"].items():
        st.markdown(f"- **{k}**: {v}")
with st.expander("Features, parameters and library versions"):
    st.json({"features": r["features"], "selected_params": sel["best_params"], "versions": r["versions"]})
