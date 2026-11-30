from datetime import datetime

import pandas as pd
import streamlit as st

from components import ui
from ml.predict import load_bundle, predict

try:
    bundle = load_bundle()
except FileNotFoundError as exc:
    ui.page_header("Customer Prediction")
    ui.banner("error", f"<b>No model.</b> {ui.esc(exc)}")
    st.stop()

schema = bundle["feature_schema"]
num, cat, desc = schema["numeric"], schema["categorical"], schema["descriptions"]
mode = schema["categorical_mode"]
ui.page_header("Customer Prediction",
               "Enter what the bank knows <i>before</i> the call. Defaults are the training medians and "
               "most common values. The saved pipeline (preprocessing + model) scores the customer.",
               eyebrow="Layer 4 · Inference", chips=[(bundle["model_name"], "accent")])


def num_input(col, name, label=None):
    info = num[name]
    value = col.number_input(label or name, value=float(info["median"]), step=1.0 if info["integer"] else 0.001,
                             format="%.0f" if info["integer"] else "%.3f", help=desc[name], key=f"in_{name}")
    return int(value) if info["integer"] else float(value)


def cat_input(col, name, label=None):
    options = cat[name]
    return col.selectbox(label or name, options, index=options.index(mode[name]), help=desc[name], key=f"in_{name}")


form_col, result_col = st.columns([3, 2], gap="large")
with form_col, st.form("predict", border=True):
    st.markdown("**Customer profile**")
    a, b = st.columns(2)
    rec = {"age": num_input(a, "age", "Age"), "job": cat_input(b, "job", "Job")}
    a, b = st.columns(2)
    rec |= {"marital": cat_input(a, "marital", "Marital status"), "education": cat_input(b, "education", "Education")}
    st.markdown("**Account**")
    a, b, c = st.columns(3)
    rec |= {"credit_default": cat_input(a, "credit_default", "Credit in default?"),
            "housing": cat_input(b, "housing", "Housing loan?"), "loan": cat_input(c, "loan", "Personal loan?")}
    st.markdown("**Planned contact & history**")
    a, b, c = st.columns(3)
    rec |= {"contact": cat_input(a, "contact", "Contact method"), "month": cat_input(b, "month", "Month"),
            "day_of_week": cat_input(c, "day_of_week", "Weekday")}
    a, b = st.columns(2)
    rec |= {"campaign": num_input(a, "campaign", "Calls in this campaign"),
            "previous": num_input(b, "previous", "Contacts before this campaign")}
    a, b = st.columns(2)
    rec["poutcome"] = cat_input(a, "poutcome", "Previous campaign outcome")
    prev = b.selectbox("Contacted in an earlier campaign?", ["no", "yes"], help=desc["previously_contacted"])
    rec["previously_contacted"] = 1 if prev == "yes" else 0
    with st.expander("Economic context at contact time"):
        a, b = st.columns(2)
        for i, name in enumerate(("emp_var_rate", "cons_price_idx", "cons_conf_idx", "euribor3m", "nr_employed")):
            rec[name] = num_input((a, b)[i % 2], name)
    submitted = st.form_submit_button("Predict subscription", type="primary", icon=":material/bolt:", width="stretch")

with result_col:
    if submitted:
        try:
            res = predict(rec).iloc[0]
        except ValueError as exc:
            ui.banner("error", f"<b>Invalid input.</b> {ui.esc(exc)}")
            st.stop()
        st.session_state["last_prediction"] = res
        st.session_state.setdefault("predictions", []).append(
            {**rec, "probability_yes": float(res["probability_yes"]), "prediction": res["prediction"],
             "model": res["model"], "decision_threshold": float(res["decision_threshold"]),
             "predicted_at": datetime.now().isoformat(timespec="seconds")})
    res = st.session_state.get("last_prediction")
    if res is None:
        ui.card("Waiting for input", "<p>Fill in the form and press <b>Predict subscription</b>. The result "
                "shows the model-estimated probability, the decision threshold and how to read it.</p>")
    else:
        prob, thr, yes = float(res["probability_yes"]), float(res["decision_threshold"]), res["prediction"] == "yes"
        st.html(f"""
<div class="ci-result {'yes' if yes else 'no'}">
  <span class="ci-chip {'accent' if yes else ''}">{'Likely to subscribe' if yes else 'Unlikely to subscribe'}</span>
  <div class="prob">{prob:.1%}</div>
  <div class="meta">model-estimated probability of <b>yes</b></div>
  <div class="bar"><div class="fill" style="width:{prob*100:.1f}%"></div><div class="thr" style="left:{thr*100:.1f}%"></div></div>
  <div class="scale"><span>0%</span><span>threshold {thr:.0%}</span><span>100%</span></div>
  <p class="meta" style="margin-top:1rem">Model: <b>{ui.esc(res['model'])}</b></p>
</div>""")
        if res["warnings"]:
            ui.banner("offline", f"<b>Extrapolation.</b> {ui.esc(res['warnings'])}. Less reliable here.")
        tm = bundle["test_metrics"]
        st.caption(f"The probability is an estimate learned from 2008–2010 campaigns, not a guarantee. "
                   f"The threshold is low ({thr:.0%}) because only ~11% of customers subscribe. On held-out "
                   f"customers, {tm['precision']:.0%} of predicted 'yes' really subscribed and the model "
                   f"found {tm['recall']:.0%} of all subscribers.")

if st.session_state.get("predictions"):
    ui.section("Predictions this session", number="↺")
    hist = pd.DataFrame(st.session_state["predictions"])
    st.dataframe(hist, hide_index=True, width="stretch", column_config={
        "probability_yes": st.column_config.ProgressColumn("probability", format="percent", min_value=0, max_value=1)})
    st.download_button("Download predictions (CSV)", hist.to_csv(index=False), "predictions.csv", "text/csv",
                       icon=":material/download:")
