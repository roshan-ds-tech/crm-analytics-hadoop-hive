"""Light (white / grey / black / yellow) and dark (near-black / grey / yellow) design tokens.

The Streamlit widgets are themed by .streamlit/config.toml; these tokens style the custom HTML
components and the Plotly charts so that both follow the active theme.
"""
from __future__ import annotations

from dataclasses import dataclass, field

import streamlit as st


@dataclass(frozen=True)
class Palette:
    name: str
    bg: str
    surface: str          # cards
    surface_2: str        # subtle fills, table headers
    border: str
    text: str
    muted: str            # secondary text
    faint: str            # tertiary text, axis labels
    accent: str           # brand yellow (fills, highlights)
    accent_ink: str       # text placed on the accent
    accent_soft: str      # tinted background
    accent_text: str      # yellow-family text that is readable on bg
    mark_outline: str     # thin outline that defines yellow marks on the surface
    grid: str
    good: str
    bad: str
    series: list[str] = field(default_factory=list)      # categorical, fixed order
    sequential: list[str] = field(default_factory=list)  # low -> high


LIGHT = Palette(
    name="light", bg="#FFFFFF", surface="#FFFFFF", surface_2="#F3F3F1", border="#E2E2DE",
    text="#111111", muted="#55554F", faint="#8A8A84",
    accent="#F5C400", accent_ink="#111111", accent_soft="#FFF6D6", accent_text="#8A6500",
    mark_outline="#C99400", grid="rgba(17,17,17,0.07)", good="#1F7A3A", bad="#B3261E",
    series=["#F2B300", "#1C1C1C", "#9A9A9A"],
    sequential=["#FFF7D6", "#F9DD70", "#F2B300", "#9E7400", "#4D3900"],
)

DARK = Palette(
    name="dark", bg="#121212", surface="#1A1A1A", surface_2="#202020", border="#2A2A2A",
    text="#EDEDED", muted="#B4B4AE", faint="#85857F",
    accent="#FFD21F", accent_ink="#111111", accent_soft="#2A2410", accent_text="#FFD21F",
    mark_outline="#FFD21F", grid="rgba(255,255,255,0.08)", good="#6BCB8B", bad="#FF8A80",
    series=["#FFD21F", "#7A7A7A", "#E8E8E8"],
    sequential=["#2A2410", "#574818", "#917A1B", "#CCAD1D", "#FFD21F"],
)


def current() -> Palette:
    """Palette for the theme the viewer is currently using (falls back to light)."""
    try:
        kind = (st.context.theme or {}).get("type")
    except Exception:  # outside a Streamlit session (tests, bare mode)
        kind = None
    return DARK if kind == "dark" else LIGHT
