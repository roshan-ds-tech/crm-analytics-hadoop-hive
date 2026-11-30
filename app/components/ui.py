"""Reusable, theme-aware UI building blocks for the dashboard."""
from __future__ import annotations

import html
import json
from pathlib import Path

import streamlit as st

from components.theme import Palette, current

STATIC = Path(__file__).resolve().parent.parent / "static"
PAGE_PATHS = ["/", "/home", "/dataset", "/hive_analytics", "/models", "/prediction", "/reports"]


def _css(p: Palette) -> str:
    return f"""
<style>
:root {{
  --ci-bg:{p.bg}; --ci-surface:{p.surface}; --ci-surface-2:{p.surface_2}; --ci-border:{p.border};
  --ci-text:{p.text}; --ci-muted:{p.muted}; --ci-faint:{p.faint};
  --ci-accent:{p.accent}; --ci-accent-ink:{p.accent_ink}; --ci-accent-soft:{p.accent_soft};
  --ci-accent-text:{p.accent_text}; --ci-good:{p.good}; --ci-bad:{p.bad};
  --ci-shadow:{'0 1px 2px rgba(0,0,0,.04), 0 4px 16px rgba(0,0,0,.04)' if p.name == 'light' else '0 1px 2px rgba(0,0,0,.4)'};
  --ci-head:'Space Grotesk', Inter, sans-serif;
}}
/* ---------- layout ---------- */
.block-container {{ padding-top: 2.2rem; padding-bottom: 4rem; max-width: 1320px; }}
h1, h2, h3, h4 {{ letter-spacing: -0.02em; }}
[data-testid="stHeader"] {{ background: transparent; }}
hr {{ margin: 1.6rem 0 !important; }}

/* ---------- buttons: yellow primary with black text in both themes ---------- */
button[kind="primary"], button[kind="primaryFormSubmit"],
[data-testid="stBaseButton-primary"], [data-testid="stBaseButton-primaryFormSubmit"] {{
  background: var(--ci-accent) !important; color: var(--ci-accent-ink) !important;
  border: 1px solid var(--ci-accent) !important; font-weight: 600 !important;
}}
button[kind="primary"]:hover, button[kind="primaryFormSubmit"]:hover,
[data-testid="stBaseButton-primary"]:hover, [data-testid="stBaseButton-primaryFormSubmit"]:hover {{
  filter: brightness(0.94);
}}
button[kind="primary"] p, button[kind="primaryFormSubmit"] p {{ color: var(--ci-accent-ink) !important; }}

/* ---------- tabs ---------- */
[data-baseweb="tab-highlight"] {{ background-color: var(--ci-accent) !important; height: 3px !important; }}
[data-baseweb="tab"] p {{ font-weight: 500; }}
[data-baseweb="tab"][aria-selected="true"] p {{ font-weight: 650; }}

/* ---------- containers / expanders ---------- */
[data-testid="stExpander"] details {{ border-radius: 10px; }}
[data-testid="stExpander"] summary p {{ font-size: .88rem; color: var(--ci-muted); }}
[data-testid="stVerticalBlockBorderWrapper"] {{ border-radius: 12px; }}

/* ---------- sidebar navigation ---------- */
[data-testid="stSidebarNav"] a, [data-testid="stSidebarNavLink"] {{ border-radius: 8px; }}
[data-testid="stSidebarNavLink"][aria-current="page"],
[data-testid="stSidebarNav"] a[aria-current="page"] {{
  background: var(--ci-accent) !important;
}}
[data-testid="stSidebarNavLink"][aria-current="page"] span,
[data-testid="stSidebarNav"] a[aria-current="page"] span {{ color: #111111 !important; font-weight: 650; }}
[data-testid="stSidebar"] [data-testid="stLogo"] {{ height: 2.6rem; max-width: 13rem; }}

/* ---------- custom components ---------- */
.ci-header {{ display:flex; justify-content:space-between; align-items:flex-end; gap:1.5rem;
  padding: 0 0 1.25rem 0; margin-bottom: 1.25rem; border-bottom: 1px solid var(--ci-border); flex-wrap: wrap; }}
.ci-eyebrow {{ display:inline-flex; align-items:center; gap:.45rem; font: 600 .72rem/1 Inter, sans-serif;
  letter-spacing:.14em; text-transform:uppercase; color: var(--ci-muted); margin-bottom:.7rem; }}
.ci-eyebrow::before {{ content:""; width:18px; height:4px; border-radius:2px; background: var(--ci-accent); }}
.ci-title {{ font: 700 2.15rem/1.1 var(--ci-head); letter-spacing:-0.03em; color: var(--ci-text); margin:0; }}
.ci-sub {{ color: var(--ci-muted); font-size: .98rem; margin:.55rem 0 0 0; max-width: 62rem; line-height:1.55; }}
.ci-header-aside {{ display:flex; gap:.5rem; flex-wrap:wrap; }}

.ci-chip {{ display:inline-flex; align-items:center; gap:.45rem; padding:.34rem .7rem; border-radius:999px;
  font: 600 .76rem/1 Inter, sans-serif; border:1px solid var(--ci-border); background: var(--ci-surface-2);
  color: var(--ci-text); white-space:nowrap; }}
.ci-chip .dot {{ width:8px; height:8px; border-radius:50%; background: var(--ci-faint); }}
.ci-chip.live .dot {{ background: var(--ci-good); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ci-good) 25%, transparent); }}
.ci-chip.off .dot {{ background: var(--ci-faint); }}
.ci-chip.accent {{ background: var(--ci-accent); border-color: var(--ci-accent); color: var(--ci-accent-ink); }}

.ci-kpis {{ display:grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: .9rem; margin: .25rem 0 1.4rem; }}
.ci-kpi {{ position:relative; background: var(--ci-surface); border:1px solid var(--ci-border); border-radius:12px;
  padding: 1rem 1.1rem .95rem; box-shadow: var(--ci-shadow); overflow:hidden; }}
.ci-kpi::before {{ content:""; position:absolute; left:0; top:0; bottom:0; width:4px; background: var(--ci-border); }}
.ci-kpi.hl::before {{ background: var(--ci-accent); }}
.ci-kpi-label {{ font: 600 .72rem/1.2 Inter, sans-serif; letter-spacing:.08em; text-transform:uppercase; color: var(--ci-muted); }}
.ci-kpi-value {{ font: 700 1.9rem/1.15 var(--ci-head); letter-spacing:-0.02em; color: var(--ci-text); margin-top:.45rem;
  white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }}
.ci-kpi-sub {{ font-size:.8rem; color: var(--ci-faint); margin-top:.3rem; line-height:1.35; }}

.ci-section {{ display:flex; align-items:baseline; gap:.75rem; margin: 1.9rem 0 .35rem; }}
.ci-section h3 {{ font: 650 1.25rem/1.2 var(--ci-head); margin:0; padding:0; color: var(--ci-text); }}
.ci-section .num {{ font: 600 .72rem/1 'JetBrains Mono', monospace; color: var(--ci-accent-ink); background: var(--ci-accent);
  padding:.28rem .42rem; border-radius:6px; }}
.ci-section-cap {{ color: var(--ci-muted); font-size:.9rem; margin: 0 0 .9rem; }}

.ci-banner {{ display:block; padding:.85rem 1rem; border-radius:12px; margin: 0 0 1.3rem;
  border:1px solid var(--ci-border); background: var(--ci-surface-2); color: var(--ci-text); font-size:.9rem; line-height:1.5; }}
.ci-banner.live {{ border-left: 4px solid var(--ci-good); }}
.ci-banner.offline {{ border-left: 4px solid var(--ci-accent); background: var(--ci-accent-soft); }}
.ci-banner.error {{ border-left: 4px solid var(--ci-bad); }}
.ci-banner b {{ font-weight:650; }}
.ci-banner code {{ font-size:.82rem; }}

.ci-steps {{ display:grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap:.75rem; margin:.4rem 0 1rem; }}
.ci-step {{ background: var(--ci-surface); border:1px solid var(--ci-border); border-radius:12px; padding: .95rem 1rem; position:relative; }}
.ci-step .n {{ display:inline-grid; place-items:center; width:26px; height:26px; border-radius:7px; background: var(--ci-accent);
  color: var(--ci-accent-ink); font: 700 .8rem/1 'JetBrains Mono', monospace; }}
.ci-step .t {{ font: 650 .98rem/1.25 var(--ci-head); margin:.65rem 0 .3rem; color: var(--ci-text); }}
.ci-step .d {{ font-size:.82rem; color: var(--ci-muted); line-height:1.45; }}
.ci-step .tech {{ display:inline-block; margin-top:.55rem; font: 500 .72rem/1 'JetBrains Mono', monospace; color: var(--ci-accent-text);
  background: var(--ci-accent-soft); padding:.25rem .45rem; border-radius:5px; }}

.ci-card {{ background: var(--ci-surface); border:1px solid var(--ci-border); border-radius:12px; padding:1.1rem 1.2rem; box-shadow: var(--ci-shadow); }}
.ci-card h4 {{ font: 650 1rem/1.3 var(--ci-head); margin:0 0 .5rem; color: var(--ci-text); }}
.ci-card p, .ci-card li {{ color: var(--ci-muted); font-size:.9rem; line-height:1.55; }}

.ci-stack {{ width:100%; border-collapse: collapse; font-size:.88rem; }}
.ci-stack td {{ padding:.55rem .2rem; border-bottom:1px solid var(--ci-border); color: var(--ci-text); vertical-align: top; }}
.ci-stack td:first-child {{ color: var(--ci-muted); width: 34%; font-weight:500; }}
.ci-stack tr:last-child td {{ border-bottom:none; }}

.ci-result {{ border-radius:14px; padding:1.3rem 1.4rem; border:1px solid var(--ci-border); background: var(--ci-surface); box-shadow: var(--ci-shadow); }}
.ci-result.yes {{ border-top: 5px solid var(--ci-accent); }}
.ci-result.no {{ border-top: 5px solid var(--ci-faint); }}
.ci-result .verdict {{ font: 700 1.55rem/1.2 var(--ci-head); color: var(--ci-text); margin:.6rem 0 .2rem; }}
.ci-result .prob {{ font: 700 3.1rem/1 var(--ci-head); letter-spacing:-0.03em; color: var(--ci-text); margin:.9rem 0 .2rem; }}
.ci-result .meta {{ color: var(--ci-muted); font-size:.88rem; }}
.ci-result .bar {{ position:relative; height:10px; border-radius:999px; background: var(--ci-surface-2); margin:1rem 0 .45rem; overflow:visible; border:1px solid var(--ci-border); }}
.ci-result .bar .fill {{ position:absolute; left:0; top:0; bottom:0; border-radius:999px; background: var(--ci-accent); }}
.ci-result .bar .thr {{ position:absolute; top:-6px; bottom:-6px; width:2px; background: var(--ci-text); }}
.ci-result .scale {{ display:flex; justify-content:space-between; font-size:.75rem; color: var(--ci-faint); }}

.ci-sidebar-label {{ font: 600 .68rem/1 Inter, sans-serif; letter-spacing:.14em; text-transform:uppercase; color:#8A8A84; margin: .4rem 0 .6rem; }}
.ci-svc {{ display:flex; justify-content:space-between; align-items:center; padding:.5rem .65rem; border-radius:8px;
  background: rgba(255,255,255,.04); border:1px solid rgba(255,255,255,.07); margin-bottom:.4rem; font-size:.84rem; color:#EDEDED; }}
.ci-svc .st {{ display:inline-flex; align-items:center; gap:.4rem; font-size:.74rem; color:#A8A8A2; }}
.ci-svc .st i {{ width:7px; height:7px; border-radius:50%; background:#6E6E69; display:inline-block; }}
.ci-svc.up .st i {{ background:#5BD17E; box-shadow: 0 0 0 3px rgba(91,209,126,.18); }}
.ci-svc.up .st {{ color:#CFEFD8; }}
.ci-foot {{ font-size:.74rem; color:#85857F; line-height:1.5; margin-top:.8rem; }}
</style>
"""


def inject_css() -> Palette:
    p = current()
    st.html(_css(p))
    return p


# ---------------------------------------------------------------- components
def esc(text) -> str:
    return html.escape(str(text))


def page_header(title: str, subtitle: str = "", eyebrow: str = "", chips: list[tuple[str, str]] | None = None) -> None:
    """chips: list of (label, kind) where kind is 'live' | 'off' | 'accent' | ''."""
    chip_html = "".join(
        f'<span class="ci-chip {k}">{"<span class=dot></span>" if k in ("live", "off") else ""}{esc(lbl)}</span>'
        for lbl, k in (chips or []))
    st.html(f"""
<div class="ci-header">
  <div>
    {f'<div class="ci-eyebrow">{esc(eyebrow)}</div>' if eyebrow else ''}
    <h1 class="ci-title">{esc(title)}</h1>
    {f'<p class="ci-sub">{subtitle}</p>' if subtitle else ''}
  </div>
  <div class="ci-header-aside">{chip_html}</div>
</div>""")


def kpis(items: list[dict]) -> None:
    """items: dicts with label, value, optional sub and hl (highlight with the accent bar)."""
    cards = []
    for i in items:
        sub = f'<div class="ci-kpi-sub">{i["sub"]}</div>' if i.get("sub") else ""
        cards.append(
            f'<div class="ci-kpi{" hl" if i.get("hl") else ""}">'
            f'<div class="ci-kpi-label">{esc(i["label"])}</div>'
            f'<div class="ci-kpi-value" title="{esc(i["value"])}">{esc(i["value"])}</div>{sub}</div>')
    st.html(f'<div class="ci-kpis">{"".join(cards)}</div>')


def section(title: str, caption: str = "", number: str | None = None) -> None:
    num = f'<span class="num">{esc(number)}</span>' if number else ""
    st.html(f'<div class="ci-section">{num}<h3>{esc(title)}</h3></div>'
            + (f'<p class="ci-section-cap">{caption}</p>' if caption else ""))


def banner(kind: str, body_html: str) -> None:
    st.html(f'<div class="ci-banner {kind}">{body_html}</div>')


def steps(items: list[tuple[str, str, str]]) -> None:
    """items: (title, description, technology)."""
    cards = "".join(
        f'<div class="ci-step"><span class="n">{n:02d}</span><div class="t">{esc(t)}</div>'
        f'<div class="d">{d}</div><span class="tech">{esc(tech)}</span></div>'
        for n, (t, d, tech) in enumerate(items, 1))
    st.html(f'<div class="ci-steps">{cards}</div>')


def card(title: str, body_html: str) -> None:
    st.html(f'<div class="ci-card"><h4>{esc(title)}</h4>{body_html}</div>')


def kv_table(rows: list[tuple[str, str]]) -> str:
    return '<table class="ci-stack">' + "".join(
        f"<tr><td>{esc(k)}</td><td>{v}</td></tr>" for k, v in rows) + "</table>"


# ---------------------------------------------------------------- sidebar
def sidebar(status: dict) -> None:
    st.logo(str(STATIC / "logo.svg"), size="large", icon_image=str(STATIC / "logo_icon.svg"))
    with st.sidebar:
        st.html('<div class="ci-sidebar-label">Services</div>' + "".join(
            f'<div class="ci-svc {"up" if up else ""}"><span>{esc(name)}</span>'
            f'<span class="st"><i></i>{"online" if up else "offline"}</span></div>'
            for name, up in (("HDFS NameNode", status["hdfs"]), ("HiveServer2", status["hive"]))))
        refresh = st.button("Refresh status", icon=":material/refresh:", width="stretch", key="refresh_status")
        theme_switch()
        st.html('<div class="ci-foot">Hadoop 3.3.6 · Hive 4.0.1 · scikit-learn<br>'
                'UCI Bank Marketing (CC BY 4.0)</div>')
    if refresh:
        from components.data import service_status
        service_status.clear()
        st.rerun()


def theme_switch() -> None:
    """Light/Dark switch. Streamlit keeps the chosen theme in localStorage
    (key stActiveTheme-<path>-v2); we set it for every page path and reload."""
    active = "Dark" if current().name == "dark" else "Light"
    st.html('<div class="ci-sidebar-label" style="margin-top:1.1rem">Appearance</div>')
    choice = st.segmented_control(
        "Appearance", ["Light", "Dark"], default=active, key="theme_choice",
        format_func=lambda o: {"Light": ":material/light_mode: Light", "Dark": ":material/dark_mode: Dark"}[o],
        label_visibility="collapsed", width="stretch")
    if choice and choice != active:
        keys = json.dumps([f"stActiveTheme-{p}-v2" for p in PAGE_PATHS])
        st.html(f"""<script>
          (function() {{
            const value = JSON.stringify({json.dumps(choice)});
            for (const k of {keys}) {{ window.localStorage.setItem(k, value); }}
            window.localStorage.setItem("stActiveTheme-" + window.location.pathname + "-v2", value);
            window.location.reload();
          }})();
        </script>""", unsafe_allow_javascript=True)
