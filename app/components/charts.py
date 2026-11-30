"""Plotly chart helpers that follow the active theme (light: yellow/black/grey, dark: yellow/grey)."""
from __future__ import annotations

import pandas as pd
import plotly.express as px
import plotly.graph_objects as go

from components.theme import current

MODEL_ORDER = ["Logistic Regression", "Decision Tree", "Random Forest"]


def model_colors() -> dict[str, str]:
    return dict(zip(MODEL_ORDER, current().series))


def _style(fig: go.Figure, height: int = 360) -> go.Figure:
    p = current()
    fig.update_layout(
        height=height, margin=dict(l=8, r=16, t=40, b=8), bargap=0.38,
        paper_bgcolor="rgba(0,0,0,0)", plot_bgcolor="rgba(0,0,0,0)",
        font=dict(family="Inter, sans-serif", size=13, color=p.text),
        title_font=dict(family="Space Grotesk, Inter, sans-serif", size=15, color=p.text),
        hoverlabel=dict(font_size=13, font_family="Inter, sans-serif", bgcolor=p.surface,
                        bordercolor=p.border, font_color=p.text),
        legend=dict(title_text="", font=dict(color=p.muted)),
    )
    fig.update_xaxes(showgrid=False, linecolor=p.border, tickfont=dict(color=p.muted),
                     title_font=dict(color=p.muted), zeroline=False)
    fig.update_yaxes(gridcolor=p.grid, linecolor=p.border, tickfont=dict(color=p.muted),
                     title_font=dict(color=p.muted), zeroline=False)
    return fig


def rate_bars(df: pd.DataFrame, category: str, overall_rate: float | None = None,
              title: str = "", sort: bool = True) -> go.Figure:
    """Subscription rate per group: accent bars, value labels, dotted overall-rate reference."""
    p = current()
    data = df.sort_values("subscription_rate_pct") if sort else df.iloc[::-1]
    hover = {k: f for k, f in (("customers", ":,"), ("subscribed", ":,"),
                               ("subscription_rate_pct", ":.2f")) if k in data}
    fig = px.bar(data, x="subscription_rate_pct", y=category, orientation="h", title=title,
                 text=data["subscription_rate_pct"].map(lambda v: f"{v:.1f}%"), hover_data=hover,
                 labels={"subscription_rate_pct": "Subscription rate (%)", category: ""})
    fig.update_traces(marker_color=p.series[0], marker_line_color=p.mark_outline, marker_line_width=1,
                      textposition="outside", cliponaxis=False, marker_cornerradius=4,
                      textfont=dict(color=p.text, size=12))
    fig.update_xaxes(range=[0, data["subscription_rate_pct"].max() * 1.18])
    if overall_rate is not None:
        fig.add_vline(x=overall_rate, line_dash="dot", line_color=p.muted, line_width=1.5,
                      annotation_text=f"overall {overall_rate:.1f}%", annotation_position="top",
                      annotation_font=dict(color=p.muted, size=11))
    return _style(fig, height=max(260, 34 * len(data) + 90))


def count_bars(df: pd.DataFrame, category: str, title: str = "", sort: bool = True) -> go.Figure:
    p = current()
    data = df.sort_values("customers") if sort else df.iloc[::-1]
    fig = px.bar(data, x="customers", y=category, orientation="h", title=title,
                 hover_data={"customers": ":,"}, labels={"customers": "Customers", category: ""})
    fig.update_traces(marker_color=p.faint, marker_cornerradius=4)
    return _style(fig, height=max(260, 34 * len(data) + 90))


def donut(labels, values, title: str = "") -> go.Figure:
    p = current()
    colors = [p.accent if str(l) == "yes" else p.border for l in labels]
    fig = go.Figure(go.Pie(labels=labels, values=values, hole=0.68, sort=False,
                           marker=dict(colors=colors, line=dict(width=3, color=p.bg)),
                           textinfo="label+percent", textfont=dict(color=p.text),
                           hovertemplate="%{label}: %{value:,} customers<extra></extra>"))
    fig.update_layout(title=title, showlegend=False)
    return _style(fig, height=300)


def confusion_matrix(cm: dict, title: str = "") -> go.Figure:
    p = current()
    z = [[cm["tn"], cm["fp"]], [cm["fn"], cm["tp"]]]
    hi = max(max(r) for r in z)
    fig = go.Figure(go.Heatmap(
        z=z, x=["Predicted no", "Predicted yes"], y=["Actual no", "Actual yes"], showscale=False,
        colorscale=[[0, p.sequential[0]], [0.5, p.sequential[2]], [1, p.sequential[4]]],
        xgap=4, ygap=4, hovertemplate="%{y}, %{x}: %{z:,}<extra></extra>"))
    for i, row in enumerate(z):
        for j, v in enumerate(row):
            label = [["TN", "FP"], ["FN", "TP"]][i][j]
            strong = v / hi > 0.45
            color = ("#FFFFFF" if p.name == "light" else "#111111") if strong else p.text
            fig.add_annotation(x=j, y=i, text=f"<b>{label}</b><br>{v:,}", showarrow=False,
                               font=dict(size=15, color=color))
    fig.update_yaxes(autorange="reversed")
    fig.update_layout(title=title)
    return _style(fig, height=320)


def roc_curves(models: list[dict]) -> go.Figure:
    p, colors = current(), model_colors()
    fig = go.Figure()
    for m in models:
        fig.add_trace(go.Scatter(x=m["curves"]["roc"]["fpr"], y=m["curves"]["roc"]["tpr"], mode="lines",
                                 name=f"{m['model']} (AUC {m['test']['roc_auc']:.3f})",
                                 line=dict(width=2.5, color=colors.get(m["model"], p.accent))))
    fig.add_trace(go.Scatter(x=[0, 1], y=[0, 1], mode="lines", name="Random guess",
                             line=dict(dash="dot", color=p.faint, width=1)))
    fig.update_layout(title="ROC curve · test set", xaxis_title="False positive rate",
                      yaxis_title="True positive rate", hovermode="x unified",
                      legend=dict(orientation="h", y=-0.28))
    return _style(fig, height=410)


def pr_curves(models: list[dict], base_rate: float) -> go.Figure:
    p, colors = current(), model_colors()
    fig = go.Figure()
    for m in models:
        fig.add_trace(go.Scatter(x=m["curves"]["pr"]["recall"], y=m["curves"]["pr"]["precision"], mode="lines",
                                 name=f"{m['model']} (AP {m['test']['average_precision']:.3f})",
                                 line=dict(width=2.5, color=colors.get(m["model"], p.accent))))
    fig.add_hline(y=base_rate, line_dash="dot", line_color=p.faint,
                  annotation_text=f"base rate {base_rate:.1%}", annotation_font=dict(color=p.muted))
    fig.update_layout(title="Precision–recall curve · test set", xaxis_title="Recall",
                      yaxis_title="Precision", hovermode="x unified", legend=dict(orientation="h", y=-0.28))
    return _style(fig, height=410)


def metric_comparison(rows: pd.DataFrame) -> go.Figure:
    p = current()
    fig = px.bar(rows, x="metric", y="value", color="model", barmode="group",
                 color_discrete_map=model_colors(), category_orders={"model": MODEL_ORDER},
                 text=rows["value"].map(lambda v: f"{v:.2f}"),
                 labels={"value": "Score (0–1)", "metric": ""}, title="Test-set metrics by model")
    fig.update_traces(textposition="outside", cliponaxis=False, marker_cornerradius=4,
                      textfont=dict(color=p.text, size=11), marker_line_width=0)
    fig.update_yaxes(range=[0, 1.08])
    fig.update_layout(legend=dict(orientation="h", y=-0.2), bargroupgap=0.08)
    return _style(fig, height=410)


def importance_bars(df: pd.DataFrame) -> go.Figure:
    p = current()
    data = df.sort_values("importance_mean")
    colors = [p.accent if i >= len(data) - 6 else p.faint for i in range(len(data))]
    fig = px.bar(data, x="importance_mean", y="feature", orientation="h", error_x="importance_std",
                 title="Permutation importance · drop in test PR-AUC",
                 labels={"importance_mean": "Mean drop in average precision", "feature": ""})
    fig.update_traces(marker_color=colors, marker_cornerradius=4,
                      error_x=dict(color=p.muted, thickness=1.2, width=3))
    return _style(fig, height=max(300, 26 * len(data) + 90))


def probability_gauge(prob: float, threshold: float) -> go.Figure:
    p = current()
    fig = go.Figure(go.Indicator(
        mode="gauge+number", value=prob * 100,
        number=dict(suffix="%", valueformat=".1f", font=dict(family="Space Grotesk", color=p.text, size=44)),
        gauge=dict(axis=dict(range=[0, 100], ticksuffix="%", tickcolor=p.faint, tickfont=dict(color=p.muted)),
                   bgcolor=p.surface_2, borderwidth=0,
                   bar=dict(color=p.accent if prob >= threshold else p.faint, thickness=0.32),
                   threshold=dict(line=dict(color=p.text, width=3), thickness=0.85, value=threshold * 100))))
    fig.update_layout(height=260, margin=dict(l=30, r=30, t=30, b=20), paper_bgcolor="rgba(0,0,0,0)",
                      font=dict(family="Inter, sans-serif", color=p.text))
    return fig
