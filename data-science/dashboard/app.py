"""
Dasbor Analisis Pemakaian Ayam - StokSarjana (Tim A26-CS281)
Mitra UMKM: Ayam Geprek Sarjana (AGS) - Unit Usaha Kopma UNY
PIC Data Science: Muhamad Anggara Ramadhan (DS318B6Y1913) & Afzaal Mawla Syamsher Ulhaq (DS015B6Y0067)

Selaras penuh 1:1 dengan sistem desain aplikasi web StokSarjana (ai-fullstack/web-client):
- Kanvas krem hangat #F8F7F4 dengan pendar ambient halus, kartu putih #FFFFFF radius 22px, aksen brand-ember #EA580C, logo resmi AGS
- Visualisasi interaktif berbasis Apache ECharts SVG (st.echarts_chart) dengan hierarki warna terukur, garis patokan, zona wajar,
  serta kurva harian Aktual (#1D1D1F) vs Prediksi AI (#EA580C) vs Safety Stock (#15803D)
- Setiap grafik ditutup dengan kotak 'Temuan analisis' (#F8F7F4 + ikon lampu) persis AnalyticsDashboardPage.jsx
"""

from __future__ import annotations

import base64
from html import escape
from pathlib import Path
import sys
from typing import Any
import warnings

import numpy as np
import openpyxl
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
import streamlit as st

DASH_DIR = Path(__file__).resolve().parent
DS_DIR = DASH_DIR.parents[0]
_REPO_LOGO = DS_DIR.parent / "ai-fullstack" / "web-client" / "public" / "logo-ags.jpg"
_LOCAL_LOGO = DASH_DIR / "logo-ags.jpg"
LOGO_PATH = _REPO_LOGO if _REPO_LOGO.exists() else _LOCAL_LOGO
PROC_DIR = DS_DIR / "data" / "processed"
if str(DS_DIR) not in sys.path:
    sys.path.insert(0, str(DS_DIR))
from src.ds_config import (  # noqa: E402
    LABEL_TOTAL,
    NAMA_HARI_ID,
    ORDER_POTONGAN,
    POTONG_PER_EKOR_KARKAS,
    POTONG_PER_PACK_DADA_LEMBUT,
    POTONGAN_KARKAS,
    RANDOM_STATE,
    TANGGAL_PENUTUPAN_GERBANG,
    label_periode,
)

warnings.filterwarnings("ignore", category=UserWarning)

st.set_page_config(
    page_title="StokSarjana · Dasbor Analisis Pemakaian Ayam",
    page_icon=str(LOGO_PATH) if LOGO_PATH.exists() else ":material/monitoring:",
    layout="wide",
    initial_sidebar_state="expanded",
)

# Token warna & tipografi persis dari ai-fullstack/web-client (tailwind.config.js & globals.css)
FONT_STACK = "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', Inter, 'Segoe UI', sans-serif"
C_BLUE = "#EA580C"          # brand.ember (aksen utama StokSarjana web-client)
C_BLUE_MID = "#C2410C"      # brand.ember-deep
C_BLUE_SKY = "#FB923C"      # oranye hangat pendukung (di atas rata-rata)
C_BLUE_PASTEL = "#FED7AA"   # persik hangat lembut (Shift 2 / RMSE / hari melandai)
C_BLUE_SOFT = "#FFF7ED"     # latar aksen lembut
C_INK = "#1D1D1F"           # brand.ink
C_MUTED = "#6E6E73"         # teks sekunder Apple/web-client
C_SLATE = "#A8A29E"         # stone-400 hangat untuk pembanding baseline
C_SLATE_LIGHT = "#D6D3D1"   # stone-300 hangat untuk batang paket standar
C_CLOSED = "#E7E5DF"        # warna hari tutup/akhir pekan di web-client
C_CANVAS = "#F8F7F4"        # surface.canvas
C_BORDER = "#EAE8E2"        # border hangat halus
C_GRID = "#EAE8E2"          # CartesianGrid stroke di AnalyticsDashboardPage.jsx
C_GREEN = "#15803D"         # emerald Safety Stock Aktif di AnalyticsDashboardPage.jsx
C_GREEN_BG = "#F0FDF4"
C_AMBER = "#F59E0B"         # brand.gold
C_AMBER_BAR = "#F59E0B"
C_AMBER_TEXT = "#B45309"
C_AMBER_BG = "#FFFBEB"
C_RED = "#DC2626"           # brand.chili

PERIODE_LABEL = {
    "pkkmb_awal_gasal": "PKKMB & Awal Kuliah",
    "kuliah_aktif": "Kuliah Aktif",
    "libur_semester": "Libur Semester",
    "ramadhan_lebaran": "Ramadhan & Lebaran",
    "tutup_operasional": "Toko Tutup",
}

ANOMALI_LABEL = {
    "outlier_pencatatan_shift1": "Buku dapur: salah tulis keluar Shift 1 di kertas (3 Nov)",
    "fisik_so_kosong_di_spreadsheet": "Spreadsheet: kolom hitung stok akhir 14 Nov kosong '-' (memantul di 16 Nov)",
    "selisih_catat_dada_lembut": "Buku dapur: tertulis keluar 20 potong tanpa catatan masuk, stok kulkas tetap 20 (23 Nov)",
    "bug_referensi_stok_awal": "Spreadsheet: rumus Stok Awal bergeser ke 2 hari sebelumnya / H-2 (26-29 Nov)",
    "bug_referensi_stok_awal_spreadsheet": "Spreadsheet: rumus Stok Awal bergeser ke 2 hari sebelumnya / H-2 (26-29 Nov)",
    "selisih_kecil_harian": "Selisih kecil harian wajar (<= 6 potong)",
    "normal": "Cocok dengan stok nyata di kulkas",
}

SEGMEN_EVAL_LABEL = {
    "test_aktual_nov2026 (30 hari)": "Nov 2026 (Catatan stok dapur, 30 hari)",
    "test (Okt-Des 2026, 62 hari)": "Okt - 1 Des 2026 (Periode uji 2 bulan, 62 hari)",
    "val (Jul-Sep 2026, 92 hari)": "Jul - Sep 2026 (Periode uji awal, 92 hari)",
}

MODEL_RAMAH_LABEL = {
    "Random Forest (Dengan Fitur Kalender & Penutupan Gerbang)": "AI Random Forest + Kalender UNY",
    "Baseline Hari dalam Seminggu (28 hari terakhir)": "Rata-rata Hari Sama (4 Minggu)",
    "Random Forest (Tanpa Fitur Kalender Akademik)": "AI Random Forest Tanpa Kalender",
    "Fallback Rata-rata 7 Hari Buka Terakhir": "Rata-rata 7 Hari Buka (Cadangan)",
    "Baseline Hari dalam Seminggu (train)": "Rata-rata Hari Sama (2024-Jun 2026)",
}

FEAT_FULL = [
    "hari_ke",
    "bulan",
    "lag_1",
    "lag_2",
    "lag_3",
    "lag_7",
    "lag_14",
    "lag_28",
    "rolling_mean_7",
    "rolling_std_7",
    "rolling_mean_14",
    "rolling_mean_30",
    "dow_sin",
    "dow_cos",
    "month_sin",
    "month_cos",
    "is_akhir_pekan",
    "is_ramadhan_lebaran",
    "is_pkkmb_awal_gasal",
    "is_libur_semester",
    "is_setelah_penutupan_gerbang",
]

DOW_ORDER = [NAMA_HARI_ID[i] for i in range(7)]
OUTLIER_SHIFT1 = "2026-11-03"


@st.cache_data(max_entries=1)
def get_logo_data_uri() -> str:
    """Muat logo resmi Ayam Geprek Sarjana sebagai data URI agar tampil stabil di lokal maupun Streamlit Cloud."""
    if LOGO_PATH.exists():
        b64 = base64.b64encode(LOGO_PATH.read_bytes()).decode("ascii")
        return f"data:image/jpeg;base64,{b64}"
    return ""


def inject_figma_styles() -> None:
    """Selaraskan permukaan kanvas #F8F7F4, kartu putih radius 22px, pill tab, dan header frosted dengan web-client."""
    st.html(
        """
        <style>
          html, body, [class*="css"] {
            font-feature-settings: "cv02", "cv03", "cv04", "cv11";
            -webkit-font-smoothing: antialiased;
          }

          /* Pendar ambient hangat halus di bagian atas kanvas persis globals.css web-client */
          .stApp {
            background-color: #F8F7F4 !important;
            background-image: radial-gradient(
              ellipse 80% 42% at 50% -10%,
              rgba(245, 158, 11, 0.08),
              transparent 70%
            ) !important;
            background-attachment: fixed !important;
          }

          /* Semua kartu berbingkai (key ss_card_*) mengikuti Card.jsx web-client (rounded-[22px] + shadow-card) */
          div[class*="st-key-ss_card_"] {
            background-color: #FFFFFF !important;
            border: 1px solid rgba(0, 0, 0, 0.06) !important;
            border-radius: 22px !important;
            padding: 22px 24px !important;
            box-shadow: 0 2px 12px -3px rgba(28, 25, 23, 0.05), 0 1px 2px rgba(28, 25, 23, 0.03) !important;
          }

          /* Baris tab pill mengikuti TimeframeTabs.jsx web-client (bg-[#F2F1EC] + pill putih aktif) */
          div[data-baseweb="tab-list"] {
            gap: 4px !important;
            background: #F2F1EC !important;
            border: 1px solid rgba(0, 0, 0, 0.04) !important;
            border-radius: 999px !important;
            padding: 5px !important;
            margin-bottom: 14px !important;
          }
          button[data-baseweb="tab"] {
            border-radius: 999px !important;
            padding: 8px 16px !important;
            font-size: 13px !important;
            font-weight: 600 !important;
            color: #6E6E73 !important;
            border: none !important;
            background: transparent !important;
            transition: all 150ms ease !important;
          }
          button[data-baseweb="tab"]:hover {
            color: #1D1D1F !important;
          }
          button[data-baseweb="tab"][aria-selected="true"] {
            background: #FFFFFF !important;
            color: #C2410C !important;
            font-weight: 600 !important;
            box-shadow: 0 1px 3px rgba(28, 25, 23, 0.10) !important;
          }
          button[data-baseweb="tab"]:focus-visible {
            outline: 2px solid #EA580C !important;
            outline-offset: -2px !important;
          }
          div[data-baseweb="tab-highlight"], div[data-baseweb="tab-border"] {
            display: none !important;
          }

          /* Identitas merek sidebar persis BrandLogo.jsx & SidebarContent.jsx web-client */
          .ss-brand {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 4px 2px 18px 2px;
            border-bottom: 1px solid rgba(28, 25, 23, 0.07);
            margin-bottom: 16px;
          }
          .ss-brand-logo {
            width: 40px;
            height: 40px;
            border-radius: 12px;
            background: linear-gradient(135deg, #FBBF24, #EA580C);
            box-shadow: 0 4px 12px -2px rgba(234, 88, 12, 0.32), inset 0 0 0 1px rgba(0, 0, 0, 0.10);
            overflow: hidden;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
          }
          .ss-brand-logo img {
            width: 100%;
            height: 100%;
            object-fit: cover;
            display: block;
          }
          .ss-brand-name {
            font-size: 16px;
            font-weight: 700;
            color: #1D1D1F;
            line-height: 20px;
            letter-spacing: -0.02em;
            margin: 0;
          }
          .ss-brand-sub {
            font-size: 11px;
            font-weight: 600;
            color: #EA580C;
            line-height: 16px;
            margin: 2px 0 0 0;
          }
          .ss-sidebar-sec {
            font-size: 10.5px;
            font-weight: 600;
            letter-spacing: 0.08em;
            text-transform: uppercase;
            color: #86868B;
            margin: 8px 0 8px 0;
          }

          /* Bilah PageHeader frosted glass persis PageHeader.jsx web-client */
          .ss-header {
            position: relative;
            overflow: hidden;
            background: rgba(255, 255, 255, 0.86);
            backdrop-filter: blur(16px);
            border: 1px solid rgba(0, 0, 0, 0.06);
            border-radius: 22px;
            padding: 18px 22px;
            box-shadow: 0 2px 10px -4px rgba(28, 25, 23, 0.05), 0 1px 2px rgba(28, 25, 23, 0.025);
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 16px;
            margin-bottom: 16px;
          }
          .ss-header-left {
            display: flex;
            align-items: center;
            gap: 14px;
            min-width: 0;
          }
          .ss-header-icon {
            width: 46px;
            height: 46px;
            border-radius: 14px;
            background: linear-gradient(135deg, #FFF7ED, #FFEDD5);
            color: #EA580C;
            box-shadow: inset 0 0 0 1px rgba(234, 88, 12, 0.15), 0 2px 8px -2px rgba(234, 88, 12, 0.16);
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
          }
          .ss-header-eyebrow {
            font-size: 10.5px;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 0.09em;
            color: #EA580C;
            margin: 0 0 2px 0;
          }
          .ss-header-title {
            font-size: 25px;
            font-weight: 700;
            color: #1D1D1F;
            line-height: 32px;
            letter-spacing: -0.028em;
            margin: 0;
          }
          .ss-header-sub {
            font-size: 13px;
            font-weight: 400;
            color: #6E6E73;
            line-height: 19px;
            margin: 3px 0 0 0;
          }
          .ss-status-pill {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            background: rgba(22, 163, 74, 0.11);
            color: #15803D;
            font-size: 12px;
            font-weight: 600;
            padding: 7px 14px;
            border-radius: 999px;
            white-space: nowrap;
          }
          .ss-status-dot {
            width: 8px;
            height: 8px;
            border-radius: 999px;
            background: #16A34A;
          }

          /* Grid KPI putih bersih persis AnalyticsDashboardPage.jsx */
          .ss-kpi-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(215px, 1fr));
            gap: 16px;
            margin-bottom: 18px;
          }
          .ss-kpi-card {
            background: #FFFFFF;
            border: 1px solid rgba(0, 0, 0, 0.06);
            border-radius: 22px;
            padding: 20px;
            box-shadow: 0 2px 12px -3px rgba(28, 25, 23, 0.05), 0 1px 2px rgba(28, 25, 23, 0.03);
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            min-height: 130px;
          }
          .ss-kpi-top {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            gap: 10px;
          }
          .ss-kpi-badge {
            width: 34px;
            height: 34px;
            border-radius: 11px;
            background: rgba(234, 88, 12, 0.10);
            color: #EA580C;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
          }
          .ss-kpi-label {
            font-size: 13px;
            font-weight: 500;
            color: #6E6E73;
            line-height: 19px;
            margin: 0;
          }
          .ss-kpi-value {
            font-size: 28px;
            font-weight: 700;
            color: #1D1D1F;
            line-height: 35px;
            letter-spacing: -0.028em;
            font-variant-numeric: tabular-nums;
            margin: 10px 0 6px 0;
          }
          .ss-kpi-foot {
            font-size: 12px;
            font-weight: 400;
            color: #6E6E73;
            line-height: 17px;
            margin: 0;
          }
          .ss-pill-blue {
            display: inline-block;
            background: rgba(234, 88, 12, 0.10);
            color: #C2410C;
            font-size: 11px;
            font-weight: 600;
            padding: 3px 10px;
            border-radius: 999px;
          }
          .ss-pill-amber {
            display: inline-block;
            background: #FEF2F2;
            color: #DC2626;
            font-size: 11px;
            font-weight: 600;
            padding: 3px 10px;
            border-radius: 999px;
          }

          /* Header kartu grafik + kotak 'Temuan analisis' berlampu persis AnalyticsDashboardPage.jsx baris 314 */
          .ss-card-head {
            display: flex;
            flex-wrap: wrap;
            align-items: baseline;
            justify-content: space-between;
            gap: 8px;
            margin-bottom: 4px;
          }
          .ss-card-title {
            font-size: 17px;
            font-weight: 600;
            color: #1D1D1F;
            line-height: 24px;
            letter-spacing: -0.015em;
            margin: 0;
          }
          .ss-card-meta {
            font-size: 12px;
            color: #6E6E73;
          }
          .ss-card-desc {
            font-size: 13px;
            color: #6E6E73;
            line-height: 19px;
            margin: 0 0 10px 0;
          }
          .ss-insight-box {
            background: #F8F7F4;
            border: 1px solid rgba(0, 0, 0, 0.05);
            border-radius: 16px;
            padding: 13px 16px;
            margin-top: 10px;
            display: flex;
            align-items: flex-start;
            gap: 12px;
          }
          .ss-insight-icon {
            width: 32px;
            height: 32px;
            border-radius: 10px;
            background: rgba(245, 158, 11, 0.16);
            color: #B45309;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
            margin-top: 1px;
          }
          .ss-insight-title {
            font-size: 12px;
            font-weight: 600;
            color: #1D1D1F;
            line-height: 18px;
            margin: 0 0 2px 0;
          }
          .ss-insight-text {
            font-size: 12.5px;
            font-weight: 400;
            color: #52525B;
            line-height: 19px;
            margin: 0;
          }
          .ss-insight-text strong {
            color: #1D1D1F;
            font-weight: 600;
          }

          /* Kartu Sorotan Saran Beli & Rumus Belanja */
          .ss-order-hero {
            display: grid;
            grid-template-columns: minmax(220px, 1fr) minmax(320px, 2fr);
            gap: 24px;
            align-items: center;
            margin: 8px 0 12px 0;
          }
          @media (max-width: 840px) {
            .ss-order-hero {
              grid-template-columns: 1fr;
            }
          }
          .ss-order-big {
            font-size: 46px;
            font-weight: 700;
            color: #1D1D1F;
            line-height: 54px;
            letter-spacing: -0.03em;
            font-variant-numeric: tabular-nums;
            margin: 8px 0 6px 0;
          }
          .ss-formula-strip {
            background: #F8F7F4;
            border: 1px solid rgba(0, 0, 0, 0.05);
            border-radius: 16px;
            padding: 18px 20px;
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
          }
          .ss-formula-step {
            display: flex;
            flex-direction: column;
            gap: 4px;
            min-width: 90px;
          }
          .ss-formula-lbl {
            font-size: 12px;
            color: #6E6E73;
            line-height: 16px;
          }
          .ss-formula-num {
            font-size: 22px;
            font-weight: 600;
            color: #1D1D1F;
            font-variant-numeric: tabular-nums;
            line-height: 28px;
          }
          .ss-formula-num-bold {
            font-size: 22px;
            font-weight: 700;
            color: #EA580C;
            font-variant-numeric: tabular-nums;
            line-height: 28px;
          }
          .ss-formula-op {
            font-size: 20px;
            color: #6E6E73;
            font-weight: 400;
            padding: 0 4px;
          }

          /* Banner peringatan stok menipis selaras alert web-client */
          .ss-warn-banner {
            background: #FFFBEB;
            border: 1px solid rgba(245, 158, 11, 0.45);
            border-radius: 16px;
            padding: 14px 18px;
            margin-top: 12px;
          }
          .ss-warn-title {
            font-size: 13.5px;
            font-weight: 600;
            color: #1D1D1F;
            margin: 0 0 4px 0;
          }
          .ss-warn-body {
            font-size: 12.5px;
            color: #B45309;
            line-height: 19px;
            margin: 0;
          }
        </style>
        """
    )


def angka_id(x: float, desimal: int = 1) -> str:
    """Format angka gaya Indonesia: 1.234,5."""
    if pd.isna(x):
        return "0"
    teks = f"{x:,.{desimal}f}"
    return teks.replace(",", "_").replace(".", ",").replace("_", ".")


def rupiah_singkat(x: float) -> str:
    """Format rupiah mudah baca: Rp3,14 juta atau Rp1,25 miliar."""
    if pd.isna(x) or x == 0:
        return "Rp0"
    if abs(x) >= 1_000_000_000:
        return f"Rp{angka_id(x / 1_000_000_000, 2)} miliar"
    if abs(x) >= 1_000_000:
        return f"Rp{angka_id(x / 1_000_000, 2)} juta"
    return f"Rp{angka_id(x, 0)}"


def svg_img(inner_paths: str, stroke: str, size: int = 17) -> str:
    """Render ikon SVG sebagai data URI <img> agar tidak disaring oleh DOMPurify di dalam st.html()."""
    raw = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" '
        f'viewBox="0 0 24 24" fill="none" stroke="{stroke}" stroke-width="2" '
        f'stroke-linecap="round" stroke-linejoin="round">{inner_paths}</svg>'
    )
    b64 = base64.b64encode(raw.encode("utf-8")).decode("ascii")
    return f'<img src="data:image/svg+xml;base64,{b64}" width="{size}" height="{size}" alt="" style="display:block;" />'


def render_kpi_row(items: list[tuple[str, str, str]]) -> None:
    """Render baris kartu indikator putih bersih radius 22px dengan lencana ikon hangat seperti AnalyticsDashboardPage.jsx."""
    badge_tones = [
        ("rgba(234, 88, 12, 0.10)", "#EA580C"),
        ("rgba(245, 158, 11, 0.15)", "#B45309"),
        ("rgba(22, 163, 74, 0.11)", "#15803D"),
        ("rgba(28, 25, 23, 0.06)", "#1D1D1F"),
    ]
    badge_paths = [
        '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
        '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
        '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="m9 12 2 2 4-4"/>',
        '<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/>',
    ]
    cards_html = []
    for idx, (label, value, foot) in enumerate(items):
        bg, fg = badge_tones[idx % len(badge_tones)]
        icon_html = svg_img(badge_paths[idx % len(badge_paths)], fg, 17)
        cards_html.append(
            f'<div class="ss-kpi-card">'
            f'<div class="ss-kpi-top">'
            f'<p class="ss-kpi-label">{escape(label)}</p>'
            f'<span class="ss-kpi-badge" style="background:{bg};" aria-hidden="true">{icon_html}</span>'
            f"</div>"
            f'<p class="ss-kpi-value">{escape(value)}</p>'
            f'<p class="ss-kpi-foot">{escape(foot)}</p>'
            f"</div>"
        )
    st.html(f'<div class="ss-kpi-grid">{"".join(cards_html)}</div>')


def render_card_header(title: str, desc: str = "", right_meta: str = "") -> None:
    meta_html = f'<span class="ss-card-meta">{escape(right_meta)}</span>' if right_meta else ""
    desc_html = f'<p class="ss-card-desc">{escape(desc)}</p>' if desc else ""
    st.html(
        f'<div class="ss-card-head"><h3 class="ss-card-title">{escape(title)}</h3>{meta_html}</div>{desc_html}'
    )


def render_temuan_box(judul: str, isi_html: str) -> None:
    """Kotak krem lembut #F8F7F4 dengan ikon lampu persis AnalyticsDashboardPage.jsx baris 314-328."""
    bulb_html = svg_img(
        '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/>'
        '<path d="M9 18h6"/><path d="M10 22h4"/>',
        "#B45309",
        16,
    )
    st.html(
        f'<div class="ss-insight-box">'
        f'<span class="ss-insight-icon" aria-hidden="true">{bulb_html}</span>'
        f'<div style="min-width:0;">'
        f'<p class="ss-insight-title">{escape(judul)}</p>'
        f'<p class="ss-insight-text">{isi_html}</p>'
        f"</div>"
        f"</div>"
    )


# ==============================================================================
# SISTEM VISUALISASI APACHE ECHARTS (SVG TAJAM · GAYA FIGMA 28:103 & 18:62)
# ==============================================================================
def echarts_tooltip(trigger: str = "axis", pointer_type: str = "line") -> dict[str, Any]:
    """Kartu tooltip putih melayang dengan bayangan halus persis Figma 18:73."""
    tip: dict[str, Any] = {
        "trigger": trigger,
        "confine": True,
        "backgroundColor": "rgba(255, 255, 255, 0.98)",
        "borderColor": C_BORDER,
        "borderWidth": 1,
        "padding": [10, 14],
        "textStyle": {
            "color": C_INK,
            "fontSize": 12,
            "fontFamily": FONT_STACK,
        },
        "extraCssText": "border-radius: 12px; box-shadow: 0 8px 24px rgba(29, 29, 31, 0.08);",
    }
    if trigger == "axis":
        if pointer_type == "shadow":
            tip["axisPointer"] = {
                "type": "shadow",
                "shadowStyle": {"color": "rgba(234, 88, 12, 0.05)"},
            }
        else:
            tip["axisPointer"] = {
                "type": "line",
                "lineStyle": {"color": "#D6D3D1", "width": 1.2, "type": "dashed"},
            }
    return tip


def echarts_blue_gradient(top_alpha: float = 0.20, bottom_alpha: float = 0.01) -> dict[str, Any]:
    """Gradasi area vertikal brand-ember (#EA580C) lembut selaras grafik web-client."""
    return {
        "type": "linear",
        "x": 0,
        "y": 0,
        "x2": 0,
        "y2": 1,
        "colorStops": [
            {"offset": 0, "color": f"rgba(234, 88, 12, {top_alpha})"},
            {"offset": 1, "color": f"rgba(234, 88, 12, {bottom_alpha})"},
        ],
    }


def nice_axis_max(val: float, pad_ratio: float = 1.10) -> int:
    """Bulatkan batas maksimum sumbu ke angka kelipatan bulat agar tidak muncul label ujung ganjil seperti 93 atau 67."""
    target = max(10.0, float(val) * pad_ratio)
    if target <= 60:
        step = 10
    elif target <= 160:
        step = 20
    elif target <= 450:
        step = 50
    elif target <= 1200:
        step = 100
    else:
        step = 200
    return int(np.ceil(target / step) * step)


def dummy_right_yaxis_series(count: int) -> dict[str, Any]:
    """Seri bayangan tak terlihat untuk mengunci perataan baris kolom angka di sumbu Y kanan tanpa ikut tampil di tooltip."""
    return {
        "type": "bar",
        "yAxisIndex": 1,
        "data": [None] * count,
        "barWidth": 0,
        "silent": True,
        "tooltip": {"show": False},
        "itemStyle": {"opacity": 0},
    }


def render_echart(spec: dict[str, Any], height: int, key: str, alt: str) -> None:
    """Render Apache ECharts berformat SVG vektor tajam dengan tipografi Inter seragam."""
    base_spec: dict[str, Any] = {
        "backgroundColor": "transparent",
        "textStyle": {
            "fontFamily": FONT_STACK,
            "color": C_INK,
        },
        "animationDuration": 420,
        "animationEasing": "cubicOut",
    }
    base_spec.update(spec)
    st.echarts_chart(
        base_spec,
        height=height,
        width="stretch",
        theme=None,
        renderer="svg",
        key=key,
        alt=alt,
    )


# ==============================================================================
# PEMUATAN DATA & PREDIKSI HARIAN BEBAS LEAKAGE
# ==============================================================================
@st.cache_data(max_entries=4)
def load_base_data() -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    df_daily = pd.read_csv(PROC_DIR / "pemakaian_ayam_harian.csv")
    df_daily["dt"] = pd.to_datetime(df_daily["tanggal"])
    df_stok = pd.read_csv(PROC_DIR / "stok_harian_per_potongan_nov2026.csv")
    df_buy = pd.read_csv(PROC_DIR / "pembelian_supplier_bersih.csv")
    df_ss = pd.read_csv(PROC_DIR / "rekomendasi_safety_stock.csv")
    df_eval = pd.read_csv(PROC_DIR / "evaluasi_baseline_dan_fitur.csv")
    return df_daily, df_stok, df_buy, df_ss, df_eval


@st.cache_data(max_entries=4)
def hitung_parameter(df_daily: pd.DataFrame, df_stok: pd.DataFrame, df_buy: pd.DataFrame) -> dict[str, Any]:
    """Turunkan angka kalibrasi, proporsi shift, dan jam input nota langsung dari CSV."""
    nov = df_daily[df_daily["sumber_pemakaian"] == "aktual_so_nov2026"]
    rp_per_potong = float(nov["omset"].sum() / nov["pemakaian_ayam"].sum())
    est = (nov["omset"] / rp_per_potong).round()
    mape = float((np.abs(nov["pemakaian_ayam"] - est) / nov["pemakaian_ayam"]).mean() * 100)
    bersih = df_stok[df_stok["tanggal"] != OUTLIER_SHIFT1]
    s1, s2 = float(bersih["keluar_shift_1"].sum()), float(bersih["keluar_shift_2"].sum())
    jam_nota = df_buy.loc[df_buy["is_ayam"] == 1, "jam_desimal"].median()
    return {
        "rp_per_potong": rp_per_potong,
        "corr": float(nov["omset"].corr(nov["pemakaian_ayam"])),
        "mape": mape,
        "total_nov": int(nov["pemakaian_ayam"].sum()),
        "porsi_shift1": s1 / (s1 + s2),
        "porsi_shift2": s2 / (s1 + s2),
        "jam_nota": f"{int(jam_nota):02d}:{int((jam_nota % 1) * 60):02d}",
    }


@st.cache_data(max_entries=2)
def hitung_prediksi_harian_eval() -> pd.DataFrame:
    """Hitung kurva harian Aktual vs Prediksi AI + Kalender UNY (bebas leakage, identik W3/W4)."""
    df = pd.read_csv(PROC_DIR / "pemakaian_ayam_harian.csv")
    df["dt"] = pd.to_datetime(df["tanggal"])

    train = df[df["split_set"] == "train"]
    val = df[df["split_set"] == "val"].copy()
    train_val = df[df["split_set"].isin(["train", "val"])]
    test = df[df["split_set"] == "test"].copy()

    rf_val = RandomForestRegressor(
        n_estimators=200,
        max_depth=10,
        min_samples_leaf=3,
        random_state=RANDOM_STATE,
    )
    rf_val.fit(train[FEAT_FULL], train["pemakaian_ayam"])
    pred_v = np.clip(rf_val.predict(val[FEAT_FULL]), 0.0, None)
    pred_v[val["hari_ke"].to_numpy() == 6] = 0.0
    val["pred_rf_kalender"] = np.round(pred_v, 1)

    rf_test = RandomForestRegressor(
        n_estimators=200,
        max_depth=10,
        min_samples_leaf=3,
        random_state=RANDOM_STATE,
    )
    rf_test.fit(train_val[FEAT_FULL], train_val["pemakaian_ayam"])
    pred_t = np.clip(rf_test.predict(test[FEAT_FULL]), 0.0, None)
    pred_t[test["hari_ke"].to_numpy() == 6] = 0.0
    test["pred_rf_kalender"] = np.round(pred_t, 1)

    gabung = pd.concat([val, test], ignore_index=True)
    return gabung[[
        "tanggal",
        "dt",
        "nama_hari",
        "is_buka",
        "split_set",
        "pemakaian_ayam",
        "pred_rf_kalender",
        "baseline_dow_recent28",
    ]]


def lengkapi_kolom_unggahan(df_new: pd.DataFrame, rp_per_potong: float) -> pd.DataFrame:
    """Isi kolom kalender, is_buka, dan periode akademik untuk baris unggahan baru."""
    df_new = df_new.copy()
    df_new["tanggal"] = pd.to_datetime(df_new["tanggal"]).dt.strftime("%Y-%m-%d")
    df_new["dt"] = pd.to_datetime(df_new["tanggal"])
    for col in ["omset", "jumlah_transaksi", "avg_sales"]:
        if col not in df_new:
            df_new[col] = 0.0
    if "pemakaian_ayam" not in df_new:
        df_new["pemakaian_ayam"] = (df_new["omset"] / rp_per_potong).round()
    df_new["pemakaian_ayam"] = df_new["pemakaian_ayam"].fillna(0).clip(lower=0).astype(int)
    df_new["is_buka"] = ((df_new["pemakaian_ayam"] > 0) | (df_new["omset"] > 0)).astype(int)
    df_new["tahun"] = df_new["dt"].dt.year
    df_new["bulan"] = df_new["dt"].dt.month
    df_new["hari_ke"] = df_new["dt"].dt.dayofweek
    df_new["nama_hari"] = df_new["hari_ke"].map(NAMA_HARI_ID)
    df_new["periode_akademik"] = [
        label_periode(t, b) for t, b in zip(df_new["tanggal"], df_new["is_buka"], strict=True)
    ]
    df_new["is_setelah_penutupan_gerbang"] = (df_new["tanggal"] >= TANGGAL_PENUTUPAN_GERBANG).astype(int)
    if "sumber_pemakaian" not in df_new:
        df_new["sumber_pemakaian"] = "unggahan_baru"
    return df_new


def parse_uploaded_file(uploaded_file: Any, rp_per_potong: float) -> pd.DataFrame | None:
    """Proses unggahan file D'Retail Summary Sales (.xlsx) atau CSV pemakaian harian secara aman."""
    name = uploaded_file.name.lower()
    if name.endswith(".csv"):
        try:
            up = pd.read_csv(uploaded_file)
        except Exception:
            st.sidebar.error("File CSV tidak dapat dibaca. Pastikan format CSV valid dan tidak kosong.")
            return None
        if up.empty or not {"tanggal", "pemakaian_ayam"}.issubset(up.columns):
            st.sidebar.error("CSV harus memiliki kolom minimal: 'tanggal' dan 'pemakaian_ayam'.")
            return None
        parsed_dt = pd.to_datetime(up["tanggal"], errors="coerce")
        parsed_qty = pd.to_numeric(up["pemakaian_ayam"], errors="coerce")
        if parsed_dt.isna().any() or parsed_qty.isna().any():
            st.sidebar.error("Kolom 'tanggal' harus berformat tanggal valid dan 'pemakaian_ayam' berupa angka.")
            return None
        up = up.copy()
        up["tanggal"] = parsed_dt.dt.strftime("%Y-%m-%d")
        up["pemakaian_ayam"] = parsed_qty
        for col in ("omset", "jumlah_transaksi", "avg_sales"):
            if col in up.columns:
                up[col] = pd.to_numeric(up[col], errors="coerce").fillna(0.0)
        up["sumber_pemakaian"] = "unggahan_baru_csv"
        return lengkapi_kolom_unggahan(up, rp_per_potong)

    if name.endswith(".xlsx"):
        try:
            wb = openpyxl.load_workbook(uploaded_file, data_only=True)
            ws = wb.active
            if ws is None:
                wb.close()
                st.sidebar.error("Sheet aktif pada file Excel tidak ditemukan.")
                return None
            rows = list(ws.iter_rows(values_only=True))
            wb.close()
        except Exception:
            st.sidebar.error("File Excel tidak dapat dibuka. Pastikan berkas .xlsx tidak rusak.")
            return None
        hdr_idx = next((i for i, r in enumerate(rows) if r and str(r[0]).strip() == "Date"), None)
        if hdr_idx is None or len(rows[hdr_idx]) < 12:
            st.sidebar.error(
                "Format Excel belum sesuai Summary Sales D'Retail (kolom 'Date', 'Omset', dan 'Average Sales' tidak ditemukan)."
            )
            return None
        recs = []
        for r in rows[hdr_idx + 1:]:
            if not r or not r[0] or str(r[0]).strip().upper() == "TOTAL":
                continue
            if len(r) < 12:
                st.sidebar.error("Struktur baris data pada Excel tidak lengkap (< 12 kolom Summary Sales D'Retail).")
                return None
            dt_parsed = pd.to_datetime(str(r[0])[:10], errors="coerce")
            if pd.isna(dt_parsed):
                st.sidebar.error(f"Format tanggal tidak dikenali pada baris Excel: `{r[0]}`.")
                return None
            try:
                omset = float(r[10] or 0)
                avg_sales = float(r[11] or 0)
            except (TypeError, ValueError):
                st.sidebar.error("Kolom Omset atau Average Sales pada Excel mengandung nilai selain angka.")
                return None
            recs.append({
                "tanggal": dt_parsed.strftime("%Y-%m-%d"),
                "omset": omset,
                "avg_sales": avg_sales,
                "jumlah_transaksi": round(omset / avg_sales) if avg_sales > 0 else 0,
                "sumber_pemakaian": "unggahan_baru_dretail",
            })
        if not recs:
            st.sidebar.error("Tidak ada baris transaksi harian pada file Excel tersebut.")
            return None
        return lengkapi_kolom_unggahan(pd.DataFrame(recs), rp_per_potong)

    st.sidebar.error("Format file tidak didukung. Gunakan file .xlsx D'Retail atau .csv.")
    return None


def sidebar_filter_dan_unggah(
    df_daily: pd.DataFrame, df_ss: pd.DataFrame, rp_per_potong: float
) -> tuple[pd.DataFrame, pd.DataFrame, pd.Series, str, tuple[pd.Timestamp, pd.Timestamp]]:
    logo_uri = get_logo_data_uri()
    logo_inner = (
        f'<img src="{logo_uri}" alt="Logo Ayam Geprek Sarjana" />'
        if logo_uri
        else '<span style="color:#FFFFFF; font-weight:700; font-size:15px;">AGS</span>'
    )
    st.sidebar.html(
        f"""
        <div class="ss-brand">
          <div class="ss-brand-logo" aria-hidden="true">
            {logo_inner}
          </div>
          <div>
            <p class="ss-brand-name">StokSarjana</p>
            <p class="ss-brand-sub">Ayam Geprek Sarjana</p>
          </div>
        </div>
        <p class="ss-sidebar-sec">Filter Analisis</p>
        """
    )

    sel_potongan = st.sidebar.selectbox(
        "Bagian ayam",
        [LABEL_TOTAL, *ORDER_POTONGAN],
        help="Pilih Semua Potongan untuk total toko, atau pilih satu potongan untuk melihat kebutuhannya sendiri.",
    )

    min_d, max_d = df_daily["dt"].min().date(), df_daily["dt"].max().date()
    date_range = st.sidebar.date_input(
        "Filter rentang tanggal",
        value=(min_d, max_d),
        min_value=min_d,
        max_value=max_d,
    )
    if isinstance(date_range, (list, tuple)) and len(date_range) == 2:
        start_d, end_d = pd.Timestamp(date_range[0]), pd.Timestamp(date_range[1])
    else:
        start_d, end_d = pd.Timestamp(min_d), pd.Timestamp(max_d)

    tahun_opts = sorted(df_daily["tahun"].astype(int).unique().tolist())
    sel_tahun = st.sidebar.pills(
        "Tahun",
        options=tahun_opts,
        default=tahun_opts,
        selection_mode="multi",
    )
    if not sel_tahun:
        sel_tahun = tahun_opts

    periode_opts = [p for p in PERIODE_LABEL if p in set(df_daily["periode_akademik"])]
    sel_periode = st.sidebar.multiselect(
        "Musim kampus UNY",
        periode_opts,
        default=periode_opts,
        format_func=lambda k: PERIODE_LABEL.get(k, k),
    )
    if not sel_periode:
        sel_periode = periode_opts

    hanya_buka = st.sidebar.toggle("Hanya hari saat toko buka", value=True)

    st.sidebar.html('<p class="ss-sidebar-sec" style="margin-top:14px;">Pembaruan Data</p>')
    with st.sidebar.expander("Unggah data kasir (.xlsx / .csv)"):
        uploaded = st.file_uploader(
            "Summary Sales D'Retail (.xlsx) atau CSV harian",
            type=["xlsx", "csv"],
            help=f"Omzet otomatis dikonversi ke potong ayam dengan patokan Rp{angka_id(rp_per_potong, 0)}/potong.",
        )
        if uploaded is not None:
            df_new = parse_uploaded_file(uploaded, rp_per_potong)
            if df_new is not None and not df_new.empty:
                df_new = df_new[~df_new["tanggal"].isin(set(df_daily["tanggal"].astype(str)))]
                if df_new.empty:
                    st.info("Seluruh tanggal pada file tersebut sudah tercatat.")
                else:
                    st.success(f"{len(df_new)} tanggal baru berhasil ditambahkan.")
                    df_daily = (
                        pd.concat([df_daily, df_new], ignore_index=True)
                        .sort_values("tanggal")
                        .reset_index(drop=True)
                    )

    st.sidebar.html(
        """
        <div style="border-top:1px solid #E5E5EA; margin-top:16px; padding-top:14px; font-size:12px; color:#6E6E73; line-height:18px;">
          <div style="font-weight:600; color:#1D1D1F; margin-bottom:4px;">Koordinator AGS · Kopma UNY</div>
          <div>1 ekor ayam potong 9 = 9 potong</div>
          <div>Dada Lembut = 20 potong/pack</div>
          <div>Order H+1 · Tiba 10.00-12.00 WIB</div>
        </div>
        """
    )

    mask = (
        (df_daily["dt"] >= start_d)
        & (df_daily["dt"] <= end_d)
        & (df_daily["tahun"].isin(sel_tahun))
        & (df_daily["periode_akademik"].isin(sel_periode))
    )
    if hanya_buka:
        mask &= df_daily["is_buka"] == 1
    df_f = df_daily[mask].copy()

    ss_row = df_ss[df_ss["nama_bahan"] == sel_potongan].iloc[0]
    df_f["pemakaian_terfilter"] = (df_f["pemakaian_ayam"] * float(ss_row["proporsi_persen"]) / 100.0).round(1)
    return df_daily, df_f, ss_row, sel_potongan, (start_d, end_d)


# ==============================================================================
# TAB 1: RINGKASAN & TREN (GRAFIK AREA GRADASI + BENCHMARK + DATAZOOM)
# ==============================================================================
def tab_ringkasan(
    df_f: pd.DataFrame,
    df_daily: pd.DataFrame,
    ss_row: pd.Series,
    sel_potongan: str,
    par: dict[str, Any],
) -> None:
    open_f = df_f[df_f["is_buka"] == 1].copy()
    if open_f.empty:
        st.info(
            "Tidak ada hari buka pada filter yang dipilih. Perluas rentang tanggal atau aktifkan semua tahun di panel kiri.",
            title="Tidak ada data untuk ditampilkan",
        )
        return

    rata_pakai = float(open_f["pemakaian_terfilter"].mean())
    rata_ekor = rata_pakai / POTONG_PER_EKOR_KARKAS
    dow_means = open_f.groupby("nama_hari")["pemakaian_terfilter"].mean()
    hari_ramai = str(dow_means.idxmax())
    nilai_ramai = float(dow_means.max())

    kaki_pakai = (
        f"Setara ~{angka_id(rata_ekor, 1)} ekor/hari ({len(open_f)} hari buka)"
        if sel_potongan == LABEL_TOTAL
        else f"{angka_id(float(ss_row['proporsi_persen']), 1)}% dari total pemakaian ayam di toko"
    )

    render_kpi_row([
        ("Rata-rata Pemakaian Ayam Harian", f"{angka_id(rata_pakai, 1)} potong/hari", kaki_pakai),
        ("Hari Pemakaian Ayam Teramai", f"{hari_ramai} ({angka_id(nilai_ramai, 0)} potong)", "Minggu toko tutup rutin"),
        (
            "Batas Minimum Stok Ayam (Safety Stock)",
            f"{int(ss_row['safety_stock_rekomendasi'])} potong",
            f"Stok ayam siap buka pagi: {int(ss_row['rop_pagi_pra_supplier'])} potong (sebelum kurir datang)",
        ),
        (
            "Rata-rata Omzet Kasir Harian",
            rupiah_singkat(float(open_f["omset"].mean())),
            f"Patokan Rp{angka_id(par['rp_per_potong'], 0)}/potong ayam · Akurasi {angka_id(100 - par['mape'], 1)}%",
        ),
    ])

    with st.container(border=True, key="ss_card_tren_utama"):
        c_head, c_ctrl = st.columns([3, 2], vertical_alignment="center")
        with c_head:
            render_card_header(
                "Tren Pemakaian Ayam Bulanan & Harian",
                "Arahkan kursor untuk melihat rincian potong & ekor ayam; gunakan penggeser bawah pada mode bulanan untuk memperbesar periode.",
            )
        with c_ctrl:
            mode_tren = st.segmented_control(
                "Skala waktu grafik",
                options=["Tren Bulanan (2024-2026)", "Harian Nov 2026 (Catatan Dapur)"],
                default="Tren Bulanan (2024-2026)",
                label_visibility="collapsed",
                key="mode_tren_utama",
            )

        if mode_tren == "Harian Nov 2026 (Catatan Dapur)":
            prop = float(ss_row["proporsi_persen"]) / 100.0
            nov_df = df_daily[
                (df_daily["tanggal"] >= "2026-11-01") & (df_daily["tanggal"] <= "2026-11-30")
            ].copy()
            nov_df["potong_harian"] = (nov_df["pemakaian_ayam"] * prop).round(0)
            nov_df["tgl_pendek"] = nov_df["dt"].dt.strftime("%d Nov")
            x_labels = nov_df["tgl_pendek"].tolist()
            y_vals = [float(v) for v in nov_df["potong_harian"].tolist()]

            buka_nov = nov_df[nov_df["is_buka"] == 1]
            rata_nov_buka = round(float(buka_nov["potong_harian"].mean()), 1) if not buka_nov.empty else 0.0
            ss_target = float(ss_row["safety_stock_rekomendasi"])

            # Blok vertikal krem-abu pada hari Minggu/tutup persis AnalyticsDashboardPage.jsx (#EFECE6)
            sunday_areas = []
            for idx, row in enumerate(nov_df.itertuples()):
                if int(row.is_buka) == 0:
                    left_lbl = x_labels[max(0, idx - 1)] if idx == 0 else x_labels[idx]
                    sunday_areas.append([
                        {"xAxis": left_lbl, "itemStyle": {"color": "rgba(239, 236, 230, 0.85)"}},
                        {"xAxis": x_labels[idx]},
                    ])

            spec_nov: dict[str, Any] = {
                "legend": {
                    "top": 2,
                    "right": 8,
                    "itemWidth": 14,
                    "itemHeight": 8,
                    "textStyle": {"color": C_MUTED, "fontSize": 12},
                    "data": ["Pemakaian Ayam Aktual Harian"],
                },
                "tooltip": echarts_tooltip("axis", "line"),
                "grid": {"top": 44, "right": 26, "bottom": 30, "left": 48, "containLabel": True},
                "xAxis": {
                    "type": "category",
                    "boundaryGap": False,
                    "data": x_labels,
                    "axisLine": {"show": False},
                    "axisTick": {"show": False},
                    "axisLabel": {"color": C_MUTED, "fontSize": 11, "interval": 3},
                },
                "yAxis": {
                    "type": "value",
                    "max": nice_axis_max(max(y_vals) if y_vals else 10.0, 1.16),
                    "name": "Potong ayam / hari",
                    "nameTextStyle": {"color": C_MUTED, "fontSize": 11, "padding": [0, 0, 6, 0]},
                    "axisLabel": {"color": C_MUTED, "fontSize": 11},
                    "splitLine": {"lineStyle": {"color": C_GRID, "width": 1}},
                },
                "series": [
                    {
                        "name": "Pemakaian Ayam Aktual Harian",
                        "type": "line",
                        "smooth": 0.22,
                        "symbol": "circle",
                        "symbolSize": 7,
                        "showSymbol": True,
                        "lineStyle": {"color": C_BLUE, "width": 2.5},
                        "itemStyle": {"color": C_BLUE, "borderColor": "#FFFFFF", "borderWidth": 2},
                        "areaStyle": {"color": echarts_blue_gradient(0.20, 0.01)},
                        "data": y_vals,
                        "markArea": {"silent": True, "data": sunday_areas},
                        "markPoint": {
                            "symbol": "roundRect",
                            "symbolSize": [82, 24],
                            "symbolOffset": [0, -18],
                            "itemStyle": {"color": C_INK},
                            "label": {"color": "#FFFFFF", "fontSize": 11, "fontWeight": "bold", "formatter": "{c} potong"},
                            "data": [{"type": "max", "name": "Puncak"}],
                        },
                        "markLine": {
                            "symbol": "none",
                            "silent": True,
                            "data": [
                                {
                                    "yAxis": rata_nov_buka,
                                    "lineStyle": {"color": C_INK, "type": "dashed", "width": 1.4},
                                    "label": {
                                        "formatter": f"Rata-rata hari buka: {angka_id(rata_nov_buka, 0)} potong",
                                        "position": "insideEndTop",
                                        "color": C_INK,
                                        "fontSize": 11,
                                        "fontWeight": 600,
                                    },
                                },
                                {
                                    "yAxis": ss_target,
                                    "lineStyle": {"color": C_GREEN, "type": "dashed", "width": 1.7},
                                    "label": {
                                        "formatter": f"Safety stock: {int(ss_target)} potong",
                                        "position": "insideStartTop",
                                        "color": C_GREEN,
                                        "backgroundColor": C_GREEN_BG,
                                        "padding": [2, 7],
                                        "borderRadius": 5,
                                        "fontSize": 11,
                                        "fontWeight": 600,
                                    },
                                },
                            ],
                        },
                    }
                ],
            }
            render_echart(
                spec_nov,
                height=345,
                key="ec_tren_nov2026",
                alt="Grafik pemakaian ayam harian selama 30 hari pada November 2026 beserta garis rata-rata dan safety stock",
            )
            puncak_nov = nov_df.loc[nov_df["potong_harian"].idxmax()]
            render_temuan_box(
                "Temuan analisis (Catatan stok dapur November 2026)",
                f"Titik nol pada jalur abu-abu adalah hari Minggu saat outlet tutup rutin. Rata-rata hari buka tercatat "
                f"<strong>{angka_id(rata_nov_buka, 0)} potong/hari</strong> dengan puncak <strong>{angka_id(float(puncak_nov['potong_harian']), 0)} potong</strong> "
                f"pada {escape(str(puncak_nov['nama_hari']))}, {escape(str(puncak_nov['tanggal']))}, sedangkan batas minimum aman dijaga di "
                f"<strong>{int(ss_target)} potong</strong>.",
            )
        else:
            open_f["bulan_tahun"] = open_f["dt"].dt.to_period("M").dt.to_timestamp()
            m_chart = (
                open_f.groupby("bulan_tahun", as_index=False)
                .agg(
                    rata_potong=("pemakaian_terfilter", "mean"),
                    rata_omzet=("omset", "mean"),
                    hari_buka=("is_buka", "sum"),
                )
                .sort_values("bulan_tahun")
            )
            m_chart["bulan_label"] = m_chart["bulan_tahun"].dt.strftime("%b %Y")
            m_chart["rata_potong"] = m_chart["rata_potong"].round(1)
            m_chart["tren_3bln"] = m_chart["rata_potong"].rolling(3, min_periods=1).mean().round(1)

            x_m = m_chart["bulan_label"].tolist()
            y_m = [float(v) for v in m_chart["rata_potong"].tolist()]
            y_roll = [float(v) for v in m_chart["tren_3bln"].tolist()]

            mark_lines_m: list[dict[str, Any]] = []
            mark_areas_m: list[list[dict[str, Any]]] = []
            if "Jun 2026" in x_m:
                mark_lines_m.append({
                    "xAxis": "Jun 2026",
                    "lineStyle": {"color": C_RED, "type": "dashed", "width": 1.7},
                    "label": {
                        "formatter": "Jun 2026 · Gerbang kampus ditutup",
                        "position": "insideEndTop",
                        "color": C_RED,
                        "backgroundColor": "#FEF2F2",
                        "borderColor": "#FECACA",
                        "borderWidth": 1,
                        "padding": [3, 8],
                        "borderRadius": 6,
                        "fontSize": 11,
                        "fontWeight": 600,
                    },
                })
                mark_areas_m.append([
                    {"xAxis": "Jun 2026", "itemStyle": {"color": "rgba(220, 38, 38, 0.04)"}},
                    {"xAxis": x_m[-1]},
                ])

            spec_bulanan: dict[str, Any] = {
                "legend": {
                    "top": 2,
                    "right": 8,
                    "itemGap": 18,
                    "textStyle": {"color": C_MUTED, "fontSize": 12},
                    "data": ["Rata-rata Pemakaian Ayam Bulanan", "Tren Pemakaian Ayam 3 Bulan"],
                },
                "tooltip": echarts_tooltip("axis", "line"),
                "grid": {"top": 46, "right": 26, "bottom": 58, "left": 48, "containLabel": True},
                "dataZoom": [
                    {"type": "inside", "start": 0, "end": 100},
                    {
                        "type": "slider",
                        "height": 18,
                        "bottom": 8,
                        "borderColor": C_BORDER,
                        "fillerColor": "rgba(234, 88, 12, 0.12)",
                        "handleStyle": {"color": C_BLUE, "borderColor": C_BLUE},
                        "textStyle": {"color": C_MUTED, "fontSize": 10},
                    },
                ],
                "xAxis": {
                    "type": "category",
                    "boundaryGap": False,
                    "data": x_m,
                    "axisLine": {"show": False},
                    "axisTick": {"show": False},
                    "axisLabel": {"color": C_MUTED, "fontSize": 11, "hideOverlap": True},
                },
                "yAxis": {
                    "type": "value",
                    "name": "Rata-rata potong ayam / hari buka",
                    "nameTextStyle": {"color": C_MUTED, "fontSize": 11, "padding": [0, 0, 6, 0]},
                    "axisLabel": {"color": C_MUTED, "fontSize": 11},
                    "splitLine": {"lineStyle": {"color": C_GRID, "width": 1}},
                },
                "series": [
                    {
                        "name": "Rata-rata Pemakaian Ayam Bulanan",
                        "type": "line",
                        "smooth": 0.28,
                        "symbol": "circle",
                        "symbolSize": 7,
                        "lineStyle": {"color": C_BLUE, "width": 2.6},
                        "itemStyle": {"color": C_BLUE, "borderColor": "#FFFFFF", "borderWidth": 2},
                        "areaStyle": {"color": echarts_blue_gradient(0.22, 0.01)},
                        "data": y_m,
                        "markLine": {"symbol": "none", "silent": True, "data": mark_lines_m},
                        "markArea": {"silent": True, "data": mark_areas_m},
                        "markPoint": {
                            "symbol": "roundRect",
                            "symbolSize": [84, 23],
                            "symbolOffset": [0, -16],
                            "itemStyle": {"color": C_BLUE},
                            "label": {"color": "#FFFFFF", "fontSize": 10.5, "fontWeight": 600, "formatter": "{c} potong"},
                            "data": [{"type": "max", "name": "Tertinggi"}],
                        },
                    },
                    {
                        "name": "Tren Pemakaian Ayam 3 Bulan",
                        "type": "line",
                        "smooth": 0.35,
                        "symbol": "none",
                        "lineStyle": {"color": C_INK, "width": 1.9, "type": "dashed"},
                        "itemStyle": {"color": C_INK},
                        "data": y_roll,
                    },
                ],
            }
            render_echart(
                spec_bulanan,
                height=365,
                key="ec_tren_bulanan",
                alt="Grafik tren rata-rata pemakaian ayam bulanan dan garis tren 3 bulan dari 2024 sampai 2026",
            )
            render_temuan_box(
                "Temuan analisis (Perubahan kebutuhan 2024 - 2026)",
                "Garis putus-putus hitam memperlihatkan penurunan tren struktural dari <strong>266,9 potong/hari</strong> (2024) ke "
                "<strong>229,6 potong/hari</strong> (2025) dan <strong>202,2 potong/hari</strong> (2026), terutama pada zona arsir setelah "
                "penutupan gerbang kampus dekat outlet di Juni 2026. Patokan belanja wajib memakai pola terbaru 2026.",
            )

    with st.container(border=True, key="ss_card_tabel_tahunan"):
        render_card_header(
            "Tabel Rekap Pemakaian Ayam & Omzet Tahunan (2024 - 2026)",
            f"Omzet berasal langsung dari laporan kasir D'Retail; jumlah potong ayam di luar November 2026 dihitung dari omzet harian (patokan Rp{angka_id(par['rp_per_potong'], 0)}/potong).",
        )
        yr_tbl = (
            open_f.groupby("tahun", as_index=False)
            .agg(
                hari_buka=("is_buka", "sum"),
                rata_potong=("pemakaian_terfilter", "mean"),
                total_potong=("pemakaian_terfilter", "sum"),
                rata_omzet=("omset", "mean"),
                total_omzet=("omset", "sum"),
                total_struk=("jumlah_transaksi", "sum"),
            )
            .sort_values("tahun")
        )
        yr_tbl["setara_ekor_hari"] = (yr_tbl["rata_potong"] / POTONG_PER_EKOR_KARKAS).round(1)
        yr_tbl["rata_potong"] = yr_tbl["rata_potong"].round(1)
        yr_tbl["total_potong"] = yr_tbl["total_potong"].round(0)
        yr_tbl["rata_omzet_juta"] = (yr_tbl["rata_omzet"] / 1_000_000).round(2)
        yr_tbl["total_omzet_miliar"] = (yr_tbl["total_omzet"] / 1_000_000_000).round(3)
        max_rata_yr = max(10.0, float(yr_tbl["rata_potong"].max()) * 1.1)

        st.dataframe(
            yr_tbl[[
                "tahun",
                "hari_buka",
                "rata_potong",
                "setara_ekor_hari",
                "total_potong",
                "rata_omzet_juta",
                "total_omzet_miliar",
                "total_struk",
            ]],
            width="stretch",
            hide_index=True,
            alt="Tabel perbandingan pemakaian ayam dan omzet tahunan 2024 sampai 2026",
            column_config={
                "tahun": st.column_config.NumberColumn("Tahun", format="%d", pinned=True),
                "hari_buka": st.column_config.NumberColumn(
                    "Hari toko buka",
                    format="%d hari",
                    help="Jumlah hari outlet melayani transaksi pada tahun tersebut.",
                ),
                "rata_potong": st.column_config.ProgressColumn(
                    "Rata-rata pemakaian ayam / hari",
                    format="%.1f potong",
                    min_value=0,
                    max_value=max_rata_yr,
                    help="Rata-rata jumlah potong ayam yang habis per hari toko buka.",
                ),
                "setara_ekor_hari": st.column_config.NumberColumn(
                    "Setara ayam utuh / hari",
                    format="~%.1f ekor",
                    help="Konversi rata-rata pemakaian ayam harian ke paket Ayam Potong 9 (1 ekor = 9 potong).",
                ),
                "total_potong": st.column_config.NumberColumn(
                    "Total pemakaian ayam setahun",
                    format="%,.0f potong",
                    help="Total keseluruhan potong ayam yang terpakai sepanjang tahun.",
                ),
                "rata_omzet_juta": st.column_config.NumberColumn(
                    "Rata-rata omzet / hari",
                    format="Rp %.2f juta",
                    help="Rata-rata pemasukan kasir per hari toko buka.",
                ),
                "total_omzet_miliar": st.column_config.NumberColumn(
                    "Total omzet setahun",
                    format="Rp %.3f miliar",
                    help="Total pemasukan kotor kasir sepanjang tahun pada D'Retail.",
                ),
                "total_struk": st.column_config.NumberColumn(
                    "Total struk transaksi",
                    format="%,d struk",
                    help="Perkiraan jumlah struk pembayaran pelanggan sepanjang tahun.",
                ),
            },
        )


# ==============================================================================
# TAB 2: POLA HARI, MUSIM KAMPUS & PROPORSI SHIFT (DONUT + RINCIAN POTONGAN)
# ==============================================================================
def tab_pola(
    df_f: pd.DataFrame,
    df_stok: pd.DataFrame,
    sel_potongan: str,
    par: dict[str, Any],
) -> None:
    col_a, col_b = st.columns(2)

    with col_a:
        with st.container(border=True, key="ss_card_pola_hari"):
            render_card_header(
                "Rata-rata Pemakaian Ayam menurut Hari",
                "Warna oranye pekat menandai hari dengan pemakaian ayam tertinggi, sedangkan garis hitam putus-putus adalah rata-rata hari buka.",
            )
            if not df_f.empty:
                dow_df = (
                    df_f.groupby("nama_hari", as_index=False)["pemakaian_terfilter"]
                    .mean()
                    .set_index("nama_hari")
                    .reindex(DOW_ORDER)
                    .fillna(0)
                    .reset_index()
                    .rename(columns={"pemakaian_terfilter": "rata_potong"})
                )
                dow_df["rata_potong"] = dow_df["rata_potong"].round(1)
                buka_vals = dow_df.loc[dow_df["rata_potong"] > 0, "rata_potong"]
                rata_buka_dow = round(float(buka_vals.mean()), 1) if not buka_vals.empty else 0.0
                max_dow_val = float(dow_df["rata_potong"].max())

                bar_items_dow = []
                for r in dow_df.itertuples():
                    val = float(r.rata_potong)
                    if val == 0:
                        warna = C_CLOSED
                        lbl = "Tutup"
                    elif val == max_dow_val:
                        warna = C_BLUE
                        lbl = angka_id(val, 0)
                    elif val >= rata_buka_dow:
                        warna = C_BLUE_SKY
                        lbl = angka_id(val, 0)
                    else:
                        warna = C_BLUE_PASTEL
                        lbl = angka_id(val, 0)
                    bar_items_dow.append({
                        "value": val,
                        "itemStyle": {"color": warna, "borderRadius": [8, 8, 0, 0]},
                        "label": {
                            "show": True,
                            "position": "top",
                            "formatter": lbl,
                            "color": C_MUTED if val == 0 else C_INK,
                            "fontWeight": 700 if val == max_dow_val else 600,
                            "fontSize": 11.5,
                        },
                    })

                spec_dow: dict[str, Any] = {
                    "tooltip": echarts_tooltip("axis", "shadow"),
                    "grid": {"top": 34, "right": 18, "bottom": 24, "left": 42, "containLabel": True},
                    "xAxis": {
                        "type": "category",
                        "data": DOW_ORDER,
                        "axisLine": {"show": False},
                        "axisTick": {"show": False},
                        "axisLabel": {"color": C_INK, "fontSize": 11.5, "interval": 0},
                    },
                    "yAxis": {
                        "type": "value",
                        "max": nice_axis_max(max_dow_val, 1.18),
                        "name": "Potong ayam / hari",
                        "nameTextStyle": {"color": C_MUTED, "fontSize": 11},
                        "axisLabel": {"color": C_MUTED, "fontSize": 11},
                        "splitLine": {"lineStyle": {"color": C_GRID}},
                    },
                    "series": [
                        {
                            "name": "Rata-rata Pemakaian Ayam (Potong)",
                            "type": "bar",
                            "barMaxWidth": 36,
                            "data": bar_items_dow,
                            "markLine": {
                                "symbol": "none",
                                "silent": True,
                                "data": [
                                    {
                                        "yAxis": rata_buka_dow,
                                        "lineStyle": {"color": C_INK, "type": "dashed", "width": 1.5},
                                        "label": {
                                            "formatter": f"Rata-rata: {angka_id(rata_buka_dow, 0)} potong",
                                            "position": "insideEndTop",
                                            "color": C_INK,
                                            "backgroundColor": "#F3F2EE",
                                            "padding": [2, 6],
                                            "borderRadius": 5,
                                            "fontSize": 10.5,
                                            "fontWeight": 600,
                                        },
                                    }
                                ],
                            },
                        }
                    ],
                }
                render_echart(
                    spec_dow,
                    height=305,
                    key="ec_pola_hari",
                    alt="Grafik batang rata-rata pemakaian ayam dari Senin sampai Minggu dengan garis patokan rata-rata",
                )
            render_temuan_box(
                "Temuan analisis",
                "<strong>Senin</strong> menyerap permintaan tertinggi (melampaui garis rata-rata), disusul Selasa-Rabu, lalu melandai pada "
                "<strong>Jumat-Sabtu</strong> dan tutup di hari Minggu. Order Sabtu sore wajib disiapkan untuk lonjakan Senin pagi.",
            )

    with col_b:
        with st.container(border=True, key="ss_card_pola_kampus"):
            render_card_header(
                "Rata-rata Pemakaian Ayam menurut Musim Kampus UNY",
                "Garis putus-putus tegak adalah patokan pemakaian ayam saat masa kuliah aktif normal (1,00x).",
            )
            open_acad = df_f[df_f["is_buka"] == 1]
            if not open_acad.empty:
                acad_keys = ["pkkmb_awal_gasal", "kuliah_aktif", "libur_semester", "ramadhan_lebaran"]
                acad_df = (
                    open_acad[open_acad["periode_akademik"].isin(acad_keys)]
                    .groupby("periode_akademik", as_index=False)
                    .agg(rata_potong=("pemakaian_terfilter", "mean"), hari_buka=("is_buka", "sum"))
                )
                if not acad_df.empty:
                    acad_df["musim"] = acad_df["periode_akademik"].map(PERIODE_LABEL)
                    patokan = (
                        float(acad_df.loc[acad_df["periode_akademik"] == "kuliah_aktif", "rata_potong"].iloc[0])
                        if "kuliah_aktif" in set(acad_df["periode_akademik"])
                        else float(acad_df["rata_potong"].mean())
                    )
                    acad_df["skala"] = (acad_df["rata_potong"] / max(1e-6, patokan)).round(2)
                    acad_df["rata_potong"] = acad_df["rata_potong"].round(1)
                    # Urutkan dari bawah ke atas agar tertinggi berada paling atas di ECharts yAxis
                    acad_df = acad_df.sort_values("rata_potong", ascending=True)

                    warna_musim = {
                        "pkkmb_awal_gasal": C_BLUE,
                        "kuliah_aktif": C_BLUE_SKY,
                        "libur_semester": C_SLATE,
                        "ramadhan_lebaran": C_SLATE_LIGHT,
                    }
                    y_musim = acad_df["musim"].tolist()
                    bar_acad_data = []
                    right_acad_labels = []
                    for r in acad_df.itertuples():
                        val = float(r.rata_potong)
                        sk = float(r.skala)
                        bar_acad_data.append({
                            "value": val,
                            "itemStyle": {
                                "color": warna_musim.get(str(r.periode_akademik), C_BLUE_SKY),
                                "borderRadius": [0, 8, 8, 0],
                            },
                        })
                        right_acad_labels.append(f"{angka_id(val, 0)} potong ({angka_id(sk, 2)}x)")

                    max_acad = float(acad_df["rata_potong"].max())
                    spec_acad: dict[str, Any] = {
                        "tooltip": echarts_tooltip("axis", "shadow"),
                        "grid": {"top": 28, "right": 14, "bottom": 24, "left": 12, "containLabel": True},
                        "xAxis": {
                            "type": "value",
                            "max": nice_axis_max(max_acad, 1.12),
                            "name": "Potong ayam / hari buka",
                            "nameLocation": "middle",
                            "nameGap": 24,
                            "nameTextStyle": {"color": C_MUTED, "fontSize": 11},
                            "axisLabel": {"color": C_MUTED, "fontSize": 11},
                            "splitLine": {"lineStyle": {"color": C_GRID}},
                        },
                        "yAxis": [
                            {
                                "type": "category",
                                "data": y_musim,
                                "axisLine": {"show": False},
                                "axisTick": {"show": False},
                                "axisLabel": {"color": C_INK, "fontSize": 11.5},
                            },
                            {
                                "type": "category",
                                "position": "right",
                                "data": right_acad_labels,
                                "axisLine": {"show": False},
                                "axisTick": {"show": False},
                                "axisLabel": {"color": C_INK, "fontSize": 11.5, "fontWeight": 600, "margin": 12},
                            },
                        ],
                        "series": [
                            {
                                "name": "Rata-rata Pemakaian Ayam (Potong/Hari)",
                                "type": "bar",
                                "barMaxWidth": 26,
                                "data": bar_acad_data,
                                "markLine": {
                                    "symbol": "none",
                                    "silent": True,
                                    "data": [
                                        {
                                            "xAxis": round(patokan, 1),
                                            "lineStyle": {"color": C_INK, "type": "dashed", "width": 1.4},
                                            "label": {
                                                "formatter": "Kuliah aktif (1,00x)",
                                                "position": "end",
                                                "color": C_MUTED,
                                                "fontSize": 10.5,
                                            },
                                        }
                                    ],
                                },
                            },
                            dummy_right_yaxis_series(len(y_musim)),
                        ],
                    }
                    render_echart(
                        spec_acad,
                        height=305,
                        key="ec_pola_kampus",
                        alt="Grafik perbandingan kebutuhan ayam antar empat musim kalender akademik UNY",
                    )
            render_temuan_box(
                "Temuan analisis",
                "Kebutuhan melonjak ke <strong>1,13x</strong> saat penyambutan mahasiswa baru (PKKMB), namun turun separuh menjadi "
                "<strong>0,51x</strong> saat libur semester dan <strong>0,40x</strong> saat Ramadhan.",
            )

    with st.container(border=True, key="ss_card_shift"):
        s_all_clean = df_stok[df_stok["tanggal"] != OUTLIER_SHIFT1]
        s_sub_clean = s_all_clean if sel_potongan == LABEL_TOTAL else s_all_clean[s_all_clean["bahan"] == sel_potongan]
        s1_val, s2_val = int(s_sub_clean["keluar_shift_1"].sum()), int(s_sub_clean["keluar_shift_2"].sum())
        tot_s = max(1, s1_val + s2_val)
        p1, p2 = round(s1_val / tot_s * 100, 1), round(s2_val / tot_s * 100, 1)

        render_card_header(
            "Pembagian Pemakaian Ayam Shift Pagi vs Shift Sore (November 2026)",
            f"Shift 1 (08.00-15.00) menyerap {angka_id(p1, 1)}% ({angka_id(s1_val, 0)} potong ayam), sedangkan Shift 2 (15.00-20.00) menyerap {angka_id(p2, 1)}% ({angka_id(s2_val, 0)} potong ayam).",
            right_meta=f"Kurir pemasok ayam tiba 10.00-12.00 WIB · Input nota ~{par['jam_nota']} WIB",
        )

        c_donut, c_per_cut = st.columns([5, 7], vertical_alignment="center")
        with c_donut:
            spec_donut: dict[str, Any] = {
                "tooltip": {
                    **echarts_tooltip("item"),
                    "formatter": "{b}<br/><b>{c} potong ayam</b> ({d}%)",
                },
                "legend": {
                    "bottom": 0,
                    "left": "center",
                    "itemWidth": 12,
                    "itemHeight": 12,
                    "textStyle": {"color": C_MUTED, "fontSize": 11.5},
                },
                "title": {
                    "text": f"{angka_id(p1, 1)}%",
                    "subtext": "Ayam Habis di Shift 1",
                    "left": "center",
                    "top": "36%",
                    "textStyle": {"fontSize": 25, "fontWeight": 700, "color": C_INK, "fontFamily": FONT_STACK},
                    "subtextStyle": {"fontSize": 11.5, "color": C_MUTED, "fontFamily": FONT_STACK},
                },
                "series": [
                    {
                        "name": "Porsi Pemakaian Ayam per Shift",
                        "type": "pie",
                        "radius": ["56%", "78%"],
                        "center": ["50%", "45%"],
                        "avoidLabelOverlap": True,
                        "itemStyle": {"borderRadius": 8, "borderColor": "#FFFFFF", "borderWidth": 3},
                        "label": {"show": False},
                        "data": [
                            {"value": s1_val, "name": "Shift 1 Pagi-Siang", "itemStyle": {"color": C_BLUE}},
                            {"value": s2_val, "name": "Shift 2 Sore-Malam", "itemStyle": {"color": C_BLUE_PASTEL}},
                        ],
                    }
                ],
            }
            render_echart(
                spec_donut,
                height=260,
                key="ec_shift_donut",
                alt="Diagram cincin proporsi pemakaian Shift 1 sebesar 76 persen dan Shift 2 sebesar 24 persen",
            )

        with c_per_cut:
            cut_shift = (
                s_all_clean.groupby("bahan", as_index=False)
                .agg(s1=("keluar_shift_1", "sum"), s2=("keluar_shift_2", "sum"))
                .set_index("bahan")
                .reindex(list(reversed(ORDER_POTONGAN)))
                .reset_index()
            )
            spec_cut_shift: dict[str, Any] = {
                "tooltip": echarts_tooltip("axis", "shadow"),
                "legend": {
                    "top": 0,
                    "right": 8,
                    "itemWidth": 12,
                    "itemHeight": 10,
                    "textStyle": {"color": C_MUTED, "fontSize": 11.5},
                },
                "grid": {"top": 30, "right": 22, "bottom": 26, "left": 10, "containLabel": True},
                "xAxis": {
                    "type": "value",
                    "name": "Total pemakaian ayam (potong)",
                    "nameLocation": "middle",
                    "nameGap": 22,
                    "nameTextStyle": {"color": C_MUTED, "fontSize": 11},
                    "axisLabel": {"color": C_MUTED, "fontSize": 11},
                    "splitLine": {"lineStyle": {"color": C_GRID}},
                },
                "yAxis": {
                    "type": "category",
                    "data": cut_shift["bahan"].tolist(),
                    "axisLine": {"show": False},
                    "axisTick": {"show": False},
                    "axisLabel": {"color": C_INK, "fontSize": 11.5},
                },
                "series": [
                    {
                        "name": "Shift 1 (08.00-15.00)",
                        "type": "bar",
                        "stack": "total",
                        "barMaxWidth": 20,
                        "itemStyle": {"color": C_BLUE, "borderRadius": [4, 0, 0, 4]},
                        "data": [int(v) for v in cut_shift["s1"].tolist()],
                    },
                    {
                        "name": "Shift 2 (15.00-20.00)",
                        "type": "bar",
                        "stack": "total",
                        "barMaxWidth": 20,
                        "itemStyle": {"color": C_BLUE_PASTEL, "borderRadius": [0, 6, 6, 0]},
                        "data": [int(v) for v in cut_shift["s2"].tolist()],
                    },
                ],
            }
            render_echart(
                spec_cut_shift,
                height=260,
                key="ec_shift_per_potongan",
                alt="Grafik batang bertumpuk pemakaian Shift 1 dan Shift 2 untuk enam potongan ayam",
            )

        render_temuan_box(
            "Temuan analisis",
            "Pola <strong>76% Shift 1 vs 24% Shift 2</strong> terjadi merata di keenam potongan ayam. Karena kurir pemasok baru tiba pukul "
            "<strong>10.00-12.00 WIB</strong>, stok siap masak di <em>freezer</em> sejak pagi perlu dijaga sekitar <strong>269 potong</strong>.",
        )


# ==============================================================================
# TAB 3: KESESUAIAN PAKET PEMASOK & AUDIT SELISIH BUKU DAPUR
# ==============================================================================
def tab_audit(df_stok: pd.DataFrame, sel_potongan: str, par: dict[str, Any]) -> None:
    col1, col2 = st.columns(2)

    with col1:
        with st.container(border=True, key="ss_card_komposisi"):
            render_card_header(
                "Pemakaian Ayam di Dapur vs Isi Paket Pemasok (November 2026)",
                f"Perbandingan {angka_id(par['total_nov'], 0)} potong ayam yang terpakai di dapur dengan isi standar paket Ayam Potong 9 (2:2:2:2:1) + Dada Lembut.",
            )
            part_df = (
                df_stok.groupby("bahan", as_index=False)
                .agg(pemakaian_fisik=("pemakaian_aktual_fisik", "sum"))
                .set_index("bahan")
                .reindex(ORDER_POTONGAN)
                .reset_index()
            )
            total_karkas = float(part_df.loc[part_df["bahan"].isin(POTONGAN_KARKAS), "pemakaian_fisik"].sum())
            ekor_setara = round(total_karkas / POTONG_PER_EKOR_KARKAS)
            dl_aktual = int(part_df.loc[part_df["bahan"] == "Dada Lembut", "pemakaian_fisik"].iloc[0])
            pack_dl = round(dl_aktual / POTONG_PER_PACK_DADA_LEMBUT)

            jatah_paket = []
            for b in part_df["bahan"]:
                if b == "Menthok":
                    jatah_paket.append(int(ekor_setara * 1))
                elif b == "Dada Lembut":
                    jatah_paket.append(int(pack_dl * POTONG_PER_PACK_DADA_LEMBUT))
                else:
                    jatah_paket.append(int(ekor_setara * 2))
            part_df["jatah_standar"] = jatah_paket
            part_df["persen"] = (part_df["pemakaian_fisik"] / part_df["pemakaian_fisik"].sum() * 100).round(1)
            part_plot = part_df.iloc[::-1].reset_index(drop=True)

            max_part = float(max(part_plot["pemakaian_fisik"].max(), part_plot["jatah_standar"].max()))
            right_part_labels = [
                f"{angka_id(float(r.pemakaian_fisik), 0)} potong ({angka_id(float(r.persen), 1)}%)"
                for r in part_plot.itertuples()
            ]
            spec_part: dict[str, Any] = {
                "tooltip": echarts_tooltip("axis", "shadow"),
                "legend": {
                    "top": 0,
                    "left": 0,
                    "itemWidth": 12,
                    "itemHeight": 10,
                    "textStyle": {"color": C_MUTED, "fontSize": 11.5},
                },
                "grid": {"top": 34, "right": 14, "bottom": 26, "left": 10, "containLabel": True},
                "xAxis": {
                    "type": "value",
                    "max": nice_axis_max(max_part, 1.08),
                    "name": "Total pemakaian ayam (potong)",
                    "nameLocation": "middle",
                    "nameGap": 22,
                    "nameTextStyle": {"color": C_MUTED, "fontSize": 11},
                    "axisLabel": {"color": C_MUTED, "fontSize": 11},
                    "splitLine": {"lineStyle": {"color": C_GRID}},
                },
                "yAxis": [
                    {
                        "type": "category",
                        "data": part_plot["bahan"].tolist(),
                        "axisLine": {"show": False},
                        "axisTick": {"show": False},
                        "axisLabel": {"color": C_INK, "fontSize": 11.5},
                    },
                    {
                        "type": "category",
                        "position": "right",
                        "data": right_part_labels,
                        "axisLine": {"show": False},
                        "axisTick": {"show": False},
                        "axisLabel": {"color": C_INK, "fontSize": 11, "fontWeight": 600, "margin": 12},
                    },
                ],
                "series": [
                    {
                        "name": "Pemakaian Ayam Aktual di Dapur",
                        "type": "bar",
                        "barMaxWidth": 13,
                        "barGap": "22%",
                        "itemStyle": {"color": C_BLUE, "borderRadius": [0, 5, 5, 0]},
                        "data": [int(v) for v in part_plot["pemakaian_fisik"].tolist()],
                    },
                    {
                        "name": f"Isi Paket Ayam Pemasok ({ekor_setara} ekor + {pack_dl} pack)",
                        "type": "bar",
                        "barMaxWidth": 13,
                        "itemStyle": {"color": C_SLATE_LIGHT, "borderRadius": [0, 5, 5, 0]},
                        "data": [int(v) for v in part_plot["jatah_standar"].tolist()],
                    },
                    dummy_right_yaxis_series(len(part_plot)),
                ],
            }
            render_echart(
                spec_part,
                height=320,
                key="ec_komposisi_paket",
                alt="Grafik perbandingan pemakaian aktual enam potongan ayam dengan isi paket standar pemasok",
            )
            render_temuan_box(
                "Temuan analisis",
                f"Batang oranye dan abu-abu hampir sama persis di setiap potongan (selisih maksimal hanya 6-9 potong selama sebulan penuh dari "
                f"<strong>{ekor_setara} ekor AYAM POTONG 9 SARJANA BEKU</strong> + <strong>{pack_dl} pack Dada Lembut</strong>). "
                f"Artinya koordinator cukup memesan paket ekor utuh tanpa takut ada satu bagian ayam yang menumpuk.",
            )

    with col2:
        with st.container(border=True, key="ss_card_selisih_so"):
            render_card_header(
                "Selisih Catatan Stok Ayam di Buku Dapur vs Hitungan Nyata",
                "Pita hijau di sekitar garis 0 adalah batas wajar harian (±6 potong); batang merah menandai salah catat/rumus.",
            )
            stok_sub = df_stok if sel_potongan == LABEL_TOTAL else df_stok[df_stok["bahan"] == sel_potongan]
            so_daily = (
                stok_sub[stok_sub["is_so_tercatat"] == 1]
                .groupby("tanggal", as_index=False)
                .agg(
                    selisih_so=("selisih_so_raw", "sum"),
                    ada_flag=("flag_anomali", lambda s: int((s != "normal").any())),
                )
                .sort_values("tanggal")
            )
            so_daily["tgl_pendek"] = pd.to_datetime(so_daily["tanggal"]).dt.strftime("%d Nov")

            x_so = so_daily["tgl_pendek"].tolist()
            bars_so = []
            callouts_so = []
            last_pos_idx = -10
            last_neg_idx = -10
            for idx, r in enumerate(so_daily.itertuples()):
                v = float(r.selisih_so)
                is_anom = bool(r.ada_flag) or abs(v) >= 15
                if is_anom and v != 0:
                    warna = C_RED
                elif v == 0:
                    warna = C_GREEN
                else:
                    warna = C_AMBER_BAR
                radius = [5, 5, 0, 0] if v >= 0 else [0, 0, 5, 5]
                bars_so.append({
                    "value": v,
                    "itemStyle": {"color": warna, "borderRadius": radius},
                })
                if v >= 20 and (idx - last_pos_idx >= 2):
                    callouts_so.append({
                        "coord": [str(r.tgl_pendek), v],
                        "value": f"+{int(v)}",
                        "symbolOffset": [0, -14],
                    })
                    last_pos_idx = idx
                elif v <= -15 and (idx - last_neg_idx >= 2):
                    callouts_so.append({
                        "coord": [str(r.tgl_pendek), v],
                        "value": f"{int(v)}",
                        "symbolOffset": [0, 14],
                    })
                    last_neg_idx = idx

            spec_so: dict[str, Any] = {
                "tooltip": echarts_tooltip("axis", "shadow"),
                "grid": {"top": 36, "right": 18, "bottom": 26, "left": 42, "containLabel": True},
                "xAxis": {
                    "type": "category",
                    "data": x_so,
                    "axisLine": {"lineStyle": {"color": C_BORDER}},
                    "axisTick": {"show": False},
                    "axisLabel": {"color": C_MUTED, "fontSize": 11, "interval": 3, "rotate": 0},
                },
                "yAxis": {
                    "type": "value",
                    "name": "Selisih stok ayam (potong)",
                    "nameTextStyle": {"color": C_MUTED, "fontSize": 11},
                    "axisLabel": {"color": C_MUTED, "fontSize": 11},
                    "splitLine": {"lineStyle": {"color": C_GRID}},
                },
                "series": [
                    {
                        "name": "Selisih Stok Ayam Nyata vs Buku (Potong)",
                        "type": "bar",
                        "barMaxWidth": 16,
                        "data": bars_so,
                        "markArea": {
                            "silent": True,
                            "data": [
                                [
                                    {
                                        "yAxis": -6,
                                        "itemStyle": {"color": "rgba(30, 126, 52, 0.08)"},
                                        "label": {
                                            "show": True,
                                            "position": "insideRight",
                                            "formatter": "Zona wajar ±6 potong",
                                            "color": C_GREEN,
                                            "fontSize": 10,
                                        },
                                    },
                                    {"yAxis": 6},
                                ]
                            ],
                        },
                        "markPoint": {
                            "symbol": "roundRect",
                            "symbolSize": [42, 20],
                            "itemStyle": {"color": C_RED},
                            "label": {"color": "#FFFFFF", "fontSize": 10, "fontWeight": 700, "formatter": "{c}"},
                            "data": callouts_so[:6],
                        },
                    }
                ],
            }
            render_echart(
                spec_so,
                height=320,
                key="ec_selisih_so",
                alt="Grafik selisih stock opname harian selama November 2026 beserta zona toleransi wajar",
            )
            render_temuan_box(
                "Temuan analisis",
                "Lonjakan merah bukan karena ayam hilang di dapur, melainkan <strong>4 kejadian (2 di buku dapur &amp; 2 di rumus/sel spreadsheet)</strong>: "
                "(1) salah tulis keluar Shift 1 di kertas pada <strong>3 Nov (+171 potong)</strong>; "
                "(2) Dada Lembut tertulis keluar 20 potong tanpa catatan masuk padahal stok kulkas tetap utuh pada <strong>23 Nov (+20 potong)</strong>; "
                "(3) kolom hitung stok akhir Dada Lembut dikosongkan pada <strong>14 Nov (-20 potong)</strong> sehingga memantul pada <strong>16 Nov (+20 potong, bersih 0)</strong>; serta "
                "(4) rumus Stok Awal spreadsheet bergeser ke stok 2 hari sebelumnya (H-2) pada <strong>26-28 Nov (-5, +43, dan +29 = bersih +67 potong)</strong>. "
                "Ditambah selisih kecil harian wajar (<strong>+10 potong</strong>), seluruh selisih SO laporan (<strong>+268 potong</strong>) terjawab tuntas.",
            )

    with st.container(border=True, key="ss_card_tabel_anomali"):
        anom = stok_sub[stok_sub["flag_anomali"] != "normal"][[
            "tanggal",
            "bahan",
            "stok_awal_buku",
            "stok_awal_bersih",
            "keluar_buku",
            "pemakaian_aktual_fisik",
            "selisih_so_raw",
            "flag_anomali",
        ]].copy()
        anom["penjelasan"] = anom["flag_anomali"].map(lambda k: ANOMALI_LABEL.get(k, k))
        render_card_header(
            "Tabel Rincian Catatan Stok Ayam di Buku Dapur yang Dikoreksi (November 2026)",
            f"Menampilkan {len(anom)} baris pada pilihan '{sel_potongan}' yang memiliki selisih antara catatan stok ayam di buku dapur dan hasil hitung nyata di kulkas.",
        )
        st.dataframe(
            anom.drop(columns=["flag_anomali"]),
            width="stretch",
            hide_index=True,
            alt="Tabel rincian baris laporan stok ayam November 2026 yang memiliki selisih pencatatan",
            column_config={
                "tanggal": st.column_config.TextColumn("Tanggal", pinned=True),
                "bahan": st.column_config.TextColumn("Bagian potongan ayam"),
                "stok_awal_buku": st.column_config.NumberColumn(
                    "Stok ayam awal di buku",
                    format="%d potong",
                    help="Angka stok ayam awal pagi yang tertulis pada file laporan stok asli.",
                ),
                "stok_awal_bersih": st.column_config.NumberColumn(
                    "Stok ayam awal sebenarnya",
                    format="%d potong",
                    help="Stok ayam awal pagi yang benar sesuai sisa stok di kulkas malam sebelumnya.",
                ),
                "keluar_buku": st.column_config.NumberColumn(
                    "Ayam tercatat keluar di buku",
                    format="%d potong",
                    help="Jumlah ayam keluar Shift 1 + Shift 2 yang ditulis staf di buku dapur.",
                ),
                "pemakaian_aktual_fisik": st.column_config.NumberColumn(
                    "Pemakaian ayam sebenarnya",
                    format="%d potong",
                    help="Jumlah potong ayam yang benar-benar terpakai berdasarkan stok awal + kiriman masuk − sisa stok malam.",
                ),
                "selisih_so_raw": st.column_config.NumberColumn(
                    "Selisih stok ayam nyata vs buku",
                    format="%+d potong",
                    help="Selisih antara jumlah hitung stok ayam di kulkas malam hari (Stock Opname) dengan sisa tertulis di buku.",
                ),
                "penjelasan": st.column_config.TextColumn(
                    "Penyebab selisih",
                    help="Hasil penelusuran sumber ketidakcocokan catatan pada tanggal tersebut.",
                ),
            },
        )


# ==============================================================================
# TAB 4: SIMULASI RUMUS W11 & BULLET CHART SISA MALAM VS SAFETY STOCK
# ==============================================================================
@st.fragment
def render_kalkulator_belanja(df_daily: pd.DataFrame, df_ss: pd.DataFrame, par: dict[str, Any]) -> None:
    """Kartu Sorotan Saran Beli & Rumus W11 persis tata letak Figma 18:61."""
    with st.container(border=True, key="ss_card_kalkulator_w11"):
        render_card_header(
            "Kalkulator Rekomendasi Jumlah Beli Ayam (Pesanan untuk Besok)",
            "Sesuaikan sisa stok di kulkas sore/malam ini untuk menghitung jumlah potong dan ekor ayam yang perlu dipesan ke pemasok.",
        )

        total = df_ss[df_ss["nama_bahan"] == LABEL_TOTAL].iloc[0]
        f_pkkmb, f_libur = float(total["faktor_pkkmb"]), float(total["faktor_libur_ramadhan"])
        pilihan_periode = {
            "Kuliah aktif normal (1,00x)": 1.0,
            f"PKKMB / awal kuliah ({angka_id(f_pkkmb, 2)}x)": f_pkkmb,
            f"Libur semester / Ramadhan ({angka_id(f_libur, 2)}x)": f_libur,
        }

        pilihan_hari_belanja = {
            "1 hari buka (besok saja)": 1,
            "2 hari buka sekaligus": 2,
            "3 hari buka sekaligus": 3,
        }

        k1, k2, k3, k4 = st.columns(4)
        sim_bahan = k1.selectbox("Bagian ayam", [LABEL_TOTAL, *ORDER_POTONGAN], key="sim_b")
        label_musim = k2.selectbox("Kondisi kampus besok", list(pilihan_periode), key="sim_musim")
        mult = pilihan_periode[label_musim]
        label_hari = k3.selectbox(
            "Belanja untuk berapa hari?",
            list(pilihan_hari_belanja),
            key="sim_h",
            help="Pilih 1 hari untuk pesanan harian normal, atau 2-3 hari sekaligus bila pemasok akan libur.",
        )
        sim_horizon = pilihan_hari_belanja[label_hari]
        sim_sisa = k4.number_input(
            "Sisa stok ayam saat ini (potong)",
            min_value=0,
            max_value=1500,
            value=120,
            step=5,
            key="sim_sisa",
        )

        opsi_waktu = [
            "Pukul 20.00 WIB (toko tutup)",
            "Pukul 16.00 WIB (akhir Shift 1)",
        ]
        waktu_pilihan = st.segmented_control(
            "Waktu cek stok",
            options=opsi_waktu,
            default=opsi_waktu[0],
            key="sim_waktu",
        )
        waktu_hitung = waktu_pilihan or opsi_waktu[0]

        sim_row = df_ss[df_ss["nama_bahan"] == sim_bahan].iloc[0]
        pred_harian = float(sim_row["rata_rata_harian"]) * mult
        pred_demand = round(pred_harian * sim_horizon)
        ss_val = round(float(sim_row["safety_stock_rekomendasi"]) * mult)
        est_shift2 = round(pred_harian * par["porsi_shift2"]) if "16.00" in waktu_hitung else 0
        stok_efektif = max(0, int(sim_sisa) - est_shift2)
        rekom_beli = max(0, pred_demand + ss_val - stok_efektif)

        rata_7_buka = float(df_daily[df_daily["is_buka"] == 1].tail(7)["pemakaian_ayam"].mean())
        fallback_7d = round(rata_7_buka * float(sim_row["proporsi_persen"]) / 100.0 * sim_horizon)
        rekom_fallback = max(0, fallback_7d + ss_val - stok_efektif)

        if sim_bahan == LABEL_TOTAL:
            porsi_dl = float(df_ss.loc[df_ss["nama_bahan"] == "Dada Lembut", "proporsi_persen"].iloc[0]) / 100.0
            beli_dl = round(rekom_beli * porsi_dl)
            beli_karkas = max(0, rekom_beli - beli_dl)
            ekor_pesan = round(beli_karkas / POTONG_PER_EKOR_KARKAS)
            pack_dl = round(beli_dl / POTONG_PER_PACK_DADA_LEMBUT, 1)
            sub_terjemahan = f"Setara ~{ekor_pesan} ekor Ayam Potong 9 + ~{angka_id(pack_dl, 1)} pack Dada Lembut"
        elif sim_bahan == "Dada Lembut":
            ekor_pesan = 0
            sub_terjemahan = f"Setara ~{angka_id(rekom_beli / POTONG_PER_PACK_DADA_LEMBUT, 1)} pack (@20 potong)"
        else:
            ekor_pesan = 0
            sub_terjemahan = f"Termasuk paket Ayam Potong 9 · Hitungan rata-rata 7 hari: {rekom_fallback} potong"

        badge_cls = "ss-pill-amber" if stok_efektif < ss_val else "ss-pill-blue"
        badge_txt = "Stok Ayam di Bawah Batas Minimum" if stok_efektif < ss_val else "Simulasi Saran Beli Ayam Aktif"
        label_sisa = "Perkiraan Sisa Stok Malam" if est_shift2 > 0 else "Sisa Stok Ayam"

        st.html(
            f"""
            <div class="ss-order-hero">
              <div>
                <span class="{badge_cls}">{escape(badge_txt)}</span>
                <p style="font-size:13.5px; font-weight:500; color:#6E6E73; margin:12px 0 0 0;">Saran Beli Ayam Berikutnya</p>
                <p class="ss-order-big">{angka_id(rekom_beli, 0)} potong</p>
                <p style="font-size:12.5px; color:#6E6E73; margin:0;">{escape(sub_terjemahan)}</p>
              </div>
              <div class="ss-formula-strip" aria-label="Rincian rumus rekomendasi jumlah beli ayam">
                <div class="ss-formula-step">
                  <span class="ss-formula-lbl">Perkiraan Pemakaian Ayam</span>
                  <span class="ss-formula-num">{angka_id(pred_demand, 0)} potong</span>
                </div>
                <span class="ss-formula-op">+</span>
                <div class="ss-formula-step">
                  <span class="ss-formula-lbl">Safety Stock Ayam</span>
                  <span class="ss-formula-num">{angka_id(ss_val, 0)} potong</span>
                </div>
                <span class="ss-formula-op">−</span>
                <div class="ss-formula-step">
                  <span class="ss-formula-lbl">{escape(label_sisa)}</span>
                  <span class="ss-formula-num">{angka_id(stok_efektif, 0)} potong</span>
                </div>
                <span class="ss-formula-op">=</span>
                <div class="ss-formula-step">
                  <span class="ss-formula-lbl">Saran Beli Ayam</span>
                  <span class="ss-formula-num-bold">{angka_id(rekom_beli, 0)} potong</span>
                </div>
              </div>
            </div>
            """
        )

        if stok_efektif < ss_val:
            st.html(
                f"""
                <div class="ss-warn-banner">
                  <p class="ss-warn-title">Stok Ayam di Bawah Batas Minimum</p>
                  <p class="ss-warn-body">
                    Sisa efektif malam ini ({stok_efektif} potong) berada di bawah safety stock ({ss_val} potong).
                    Segera siapkan pemesanan H+1 agar kiriman tiba besok pukul 10.00-12.00 WIB.
                  </p>
                </div>
                """
            )

        catatan_sore = (
            f" Karena stok dicek pukul 16.00 WIB ({sim_sisa} potong), sistem otomatis mengurangi perkiraan pemakaian Shift 2 sore ini ({est_shift2} potong) menjadi sisa malam {stok_efektif} potong."
            if est_shift2 > 0
            else ""
        )
        if sim_bahan == LABEL_TOTAL and rekom_beli > 0:
            ek_b = max(1, ekor_pesan)
            render_temuan_box(
                "Rincian konversi pesanan ke pemasok (PT. Saliman Riyanto Raharjo)",
                f"Pesan sekitar <strong>{ek_b} ekor AYAM POTONG 9 SARJANA BEKU</strong> (= <strong>{ek_b * 9} potong</strong>: "
                f"{2 * ek_b} Dada Tulang, {2 * ek_b} Paha Atas, {2 * ek_b} Paha Bawah, {2 * ek_b} Sayap, dan {ek_b} Menthok), "
                f"ditambah <strong>Dada Lembut</strong> kelipatan 1 pack (20 potong) bila stok menipis.{escape(catatan_sore)} "
                f"Pembanding cadangan rata-rata 7 hari buka: <strong>{rekom_fallback} potong</strong>.",
            )
        else:
            render_temuan_box(
                "Catatan perhitungan",
                f"Pembanding cadangan rata-rata 7 hari buka terakhir menghasilkan <strong>{rekom_fallback} potong</strong>.{escape(catatan_sore)}",
            )


def tab_safety_stock(df_daily: pd.DataFrame, df_ss: pd.DataFrame, par: dict[str, Any]) -> None:
    render_kalkulator_belanja(df_daily, df_ss, par)

    with st.container(border=True, key="ss_card_ss_perbandingan"):
        render_card_header(
            "Perbandingan Sisa Stok Ayam Malam vs Batas Stok Aman & Stok Siap Pagi",
            "Batang menunjukkan rata-rata sisa stok ayam malam di kulkas (Nov 2026), palang hijau adalah batas minimum stok ayam, dan titik hitam adalah stok ayam siap buka pagi.",
        )

        pot_rows = (
            df_ss[df_ss["nama_bahan"] != LABEL_TOTAL]
            .set_index("nama_bahan")
            .reindex(list(reversed(ORDER_POTONGAN)))
            .reset_index()
        )
        y_cuts = pot_rows["nama_bahan"].tolist()

        bar_sisa = []
        right_ss_labels = []
        for r in pot_rows.itertuples():
            sisa_v = float(r.rata_rata_stok_akhir_nov2026)
            ss_v = float(r.safety_stock_rekomendasi)
            rop_v = float(r.rop_pagi_pra_supplier)
            rasio = sisa_v / max(1.0, ss_v)
            warna_bar = "rgba(234, 88, 12, 0.22)" if sisa_v > rop_v else "rgba(22, 163, 74, 0.16)"
            tepi_bar = C_BLUE if sisa_v > rop_v else C_GREEN
            bar_sisa.append({
                "value": sisa_v,
                "itemStyle": {
                    "color": warna_bar,
                    "borderColor": tepi_bar,
                    "borderWidth": 1.4,
                    "borderRadius": [0, 7, 7, 0],
                },
            })
            right_ss_labels.append(f"Sisa {angka_id(sisa_v, 1)} potong ({angka_id(rasio, 1)}x batas aman)")

        ss_gates = [int(v) for v in pot_rows["safety_stock_rekomendasi"].tolist()]
        rop_dots = [int(v) for v in pot_rows["rop_pagi_pra_supplier"].tolist()]
        max_ss_x = float(
            max(
                pot_rows["rata_rata_stok_akhir_nov2026"].max(),
                pot_rows["rop_pagi_pra_supplier"].max(),
            )
        )

        spec_bullet: dict[str, Any] = {
            "tooltip": echarts_tooltip("axis", "shadow"),
            "legend": {
                "top": 0,
                "left": 0,
                "itemGap": 18,
                "textStyle": {"color": C_MUTED, "fontSize": 12},
                "data": [
                    "Rata-rata Sisa Stok Ayam Malam (Nov 2026)",
                    "Batas Minimum Stok Ayam (Safety Stock)",
                    "Stok Ayam Siap Buka Pagi (Shift 1)",
                ],
            },
            "grid": {"top": 38, "right": 14, "bottom": 24, "left": 12, "containLabel": True},
            "xAxis": {
                "type": "value",
                "max": nice_axis_max(max_ss_x, 1.08),
                "name": "Jumlah stok ayam (potong)",
                "nameLocation": "middle",
                "nameGap": 24,
                "nameTextStyle": {"color": C_MUTED, "fontSize": 11},
                "axisLabel": {"color": C_MUTED, "fontSize": 11},
                "splitLine": {"lineStyle": {"color": C_GRID}},
            },
            "yAxis": [
                {
                    "type": "category",
                    "data": y_cuts,
                    "axisLine": {"show": False},
                    "axisTick": {"show": False},
                    "axisLabel": {"color": C_INK, "fontSize": 12},
                },
                {
                    "type": "category",
                    "position": "right",
                    "data": right_ss_labels,
                    "axisLine": {"show": False},
                    "axisTick": {"show": False},
                    "axisLabel": {"color": C_INK, "fontSize": 11.5, "fontWeight": 600, "margin": 14},
                },
            ],
            "series": [
                {
                    "name": "Rata-rata Sisa Stok Ayam Malam (Nov 2026)",
                    "type": "bar",
                    "barWidth": 20,
                    "z": 2,
                    "itemStyle": {"color": "rgba(234, 88, 12, 0.22)", "borderColor": C_BLUE, "borderWidth": 1.4},
                    "data": bar_sisa,
                },
                {
                    "name": "Batas Minimum Stok Ayam (Safety Stock)",
                    "type": "scatter",
                    "symbol": "rect",
                    "symbolSize": [5, 26],
                    "z": 5,
                    "itemStyle": {"color": C_GREEN},
                    "data": ss_gates,
                },
                {
                    "name": "Stok Ayam Siap Buka Pagi (Shift 1)",
                    "type": "scatter",
                    "symbol": "circle",
                    "symbolSize": 12,
                    "z": 6,
                    "itemStyle": {"color": C_INK, "borderColor": "#FFFFFF", "borderWidth": 2.2},
                    "data": rop_dots,
                },
                dummy_right_yaxis_series(len(y_cuts)),
            ],
        }
        render_echart(
            spec_bullet,
            height=345,
            key="ec_ss_bullet",
            alt="Grafik target safety stock, batas siap buka pagi, dan rata-rata sisa stok malam aktual untuk enam potongan ayam",
        )
        render_temuan_box(
            "Temuan analisis",
            "Pada 5 potongan paket ayam utuh (batang oranye), rata-rata sisa stok malam mencapai <strong>~69-71 potong</strong>—melampaui "
            "baik palang hijau <strong>Safety Stock (~21-23 potong)</strong> maupun titik hitam <strong>stok siap buka pagi (~55-59 potong)</strong>. "
            "Secara total toko, sisa malam <strong>338,4 potong</strong> setara <strong>3,38 kali lipat</strong> batas aman <strong>100 potong</strong>, "
            "sehingga pemesanan berbasis prediksi AI membantu mengurangi stok mengendap di <em>freezer</em>.",
        )

        with st.expander("Lihat Tabel Rincian Batas Stok Ayam Aman & Stok Siap Pagi per Potongan"):
            st.dataframe(
                df_ss[[
                    "nama_bahan",
                    "proporsi_persen",
                    "rata_rata_harian",
                    "safety_stock_rekomendasi",
                    "rop_pagi_pra_supplier",
                    "rata_rata_stok_akhir_nov2026",
                ]],
                width="stretch",
                hide_index=True,
                alt="Tabel angka safety stock ayam dan stok ayam siap buka pagi untuk enam potongan ayam",
                column_config={
                    "nama_bahan": st.column_config.TextColumn("Bagian potongan ayam", pinned=True),
                    "proporsi_persen": st.column_config.ProgressColumn(
                        "Porsi pemakaian ayam",
                        format="%.1f%%",
                        min_value=0,
                        max_value=100,
                        help="Persentase pemakaian potongan ayam ini terhadap seluruh pemakaian ayam di AGS.",
                    ),
                    "rata_rata_harian": st.column_config.NumberColumn(
                        "Rata-rata pemakaian ayam / hari",
                        format="%.1f potong",
                        help="Rata-rata pemakaian ayam per hari toko buka pada catatan dapur November 2026.",
                    ),
                    "safety_stock_rekomendasi": st.column_config.NumberColumn(
                        "Batas minimum stok ayam (Safety Stock)",
                        format="%d potong",
                        help="Cadangan minimum stok ayam di kulkas/freezer agar toko aman dari lonjakan pembeli mendadak.",
                    ),
                    "rop_pagi_pra_supplier": st.column_config.NumberColumn(
                        "Stok ayam siap buka pagi (08.00 WIB)",
                        format="%d potong",
                        help="Jumlah stok ayam yang ideal tersedia saat buka pagi sebelum kurir pemasok tiba pukul 10.00-12.00 WIB.",
                    ),
                    "rata_rata_stok_akhir_nov2026": st.column_config.NumberColumn(
                        "Rata-rata sisa stok ayam malam (Nov 2026)",
                        format="%.1f potong",
                        help="Rata-rata sisa stok ayam di kulkas saat toko tutup malam sepanjang November 2026.",
                    ),
                },
            )


# ==============================================================================
# TAB 5: KURVA AKTUAL VS PREDIKSI AI (FIGMA 18:62) & PERINGKAT ERROR (MAE/RMSE)
# ==============================================================================
def tab_evaluasi(df_eval: pd.DataFrame, df_ss: pd.DataFrame) -> None:
    def ambil_mae(segmen_prefix: str, kata_model: str) -> float:
        baris = df_eval[
            df_eval["segmen_evaluasi"].str.startswith(segmen_prefix)
            & df_eval["model"].str.contains(kata_model, regex=False)
        ]
        return float(baris["mae"].iloc[0])

    rf_test, bl_test = ambil_mae("test (", "Dengan Fitur"), ambil_mae("test (", "28 hari")
    rf_nov, bl_nov = ambil_mae("test_aktual", "Dengan Fitur"), ambil_mae("test_aktual", "28 hari")
    selisih_nov = bl_nov - rf_nov
    pct_hemat_nov = (selisih_nov / bl_nov) * 100.0

    render_kpi_row([
        (
            "Rata-rata Meleset Prediksi Pemakaian Ayam (Nov 2026)",
            f"{angka_id(rf_nov, 2)} potong/hari",
            f"Setara ~{angka_id(rf_nov / POTONG_PER_EKOR_KARKAS, 1)} ekor · {angka_id(pct_hemat_nov, 1)}% lebih akurat dari rata-rata 4 minggu",
        ),
        (
            "Rata-rata Meleset Prediksi Pemakaian Ayam (Uji 62 Hari)",
            f"{angka_id(rf_test, 2)} potong/hari",
            f"Lebih tepat dibanding rata-rata 4 minggu terakhir ({angka_id(bl_test, 2)} potong/hari)",
        ),
        (
            "Hitungan Manual Pemakaian Ayam Terkuat (Tanpa AI)",
            f"{angka_id(bl_nov, 2)} potong/hari",
            "Rata-rata pemakaian ayam pada hari yang sama dalam 4 minggu terakhir (Nov 2026)",
        ),
    ])

    seg_opts = [
        "test_aktual_nov2026 (30 hari)",
        "test (Okt-Des 2026, 62 hari)",
        "val (Jul-Sep 2026, 92 hari)",
    ]
    seg_opts = [s for s in seg_opts if s in set(df_eval["segmen_evaluasi"])]

    # Kartu Utama 5A: Kurva Harian Aktual vs Prediksi AI persis Figma 18:62
    with st.container(border=True, key="ss_card_kurva_prediksi"):
        c_title, c_pick = st.columns([3, 2], vertical_alignment="center")
        with c_title:
            render_card_header(
                "Pemakaian Ayam Aktual vs Prediksi AI Harian (Potong Ayam / Hari)",
                "Garis hitam pekat adalah pemakaian ayam nyata di toko, sedangkan garis oranye putus-putus adalah hasil prediksi pemakaian ayam AI + kalender UNY.",
            )
        with c_pick:
            sel_seg = st.selectbox(
                "Periode pengujian",
                options=seg_opts,
                index=0,
                format_func=lambda s: SEGMEN_EVAL_LABEL.get(s, s),
                label_visibility="collapsed",
                key="seg_eval_sel",
            )

        pred_df = hitung_prediksi_harian_eval()
        if sel_seg.startswith("test_aktual"):
            sub_p = pred_df[(pred_df["tanggal"] >= "2026-11-01") & (pred_df["tanggal"] <= "2026-11-30")].copy()
        elif sel_seg.startswith("test ("):
            sub_p = pred_df[pred_df["split_set"] == "test"].copy()
        else:
            sub_p = pred_df[pred_df["split_set"] == "val"].copy()

        sub_p["tgl_lbl"] = sub_p["dt"].dt.strftime("%d %b")
        x_p = sub_p["tgl_lbl"].tolist()
        y_act = [int(v) for v in sub_p["pemakaian_ayam"].tolist()]
        y_rf = [round(float(v), 1) for v in sub_p["pred_rf_kalender"].tolist()]
        y_bl = [round(float(v), 1) for v in sub_p["baseline_dow_recent28"].tolist()]
        ss_total = float(df_ss.loc[df_ss["nama_bahan"] == LABEL_TOTAL, "safety_stock_rekomendasi"].iloc[0])

        tutup_p = []
        for idx, row in enumerate(sub_p.itertuples()):
            if int(row.is_buka) == 0:
                tutup_p.append([
                    {"xAxis": x_p[idx], "itemStyle": {"color": "rgba(229, 229, 234, 0.45)"}},
                    {"xAxis": x_p[idx]},
                ])

        spec_kurva: dict[str, Any] = {
            "legend": {
                "top": 0,
                "right": 8,
                "itemGap": 18,
                "textStyle": {"color": C_MUTED, "fontSize": 12},
                "data": ["Pemakaian Ayam Aktual", "Prediksi Pemakaian Ayam (AI + Kalender UNY)", "Rata-rata Pemakaian Ayam 4 Minggu"],
            },
            "tooltip": echarts_tooltip("axis", "line"),
            "grid": {"top": 42, "right": 26, "bottom": 30, "left": 48, "containLabel": True},
            "xAxis": {
                "type": "category",
                "boundaryGap": False,
                "data": x_p,
                "axisLine": {"show": False},
                "axisTick": {"show": False},
                "axisLabel": {"color": C_MUTED, "fontSize": 11, "hideOverlap": True},
            },
            "yAxis": {
                "type": "value",
                "name": "Potong ayam / hari",
                "nameTextStyle": {"color": C_MUTED, "fontSize": 11},
                "axisLabel": {"color": C_MUTED, "fontSize": 11},
                "splitLine": {"lineStyle": {"color": C_GRID}},
            },
            "series": [
                {
                    "name": "Pemakaian Ayam Aktual",
                    "type": "line",
                    "smooth": 0.16,
                    "symbol": "circle",
                    "symbolSize": 6,
                    "lineStyle": {"color": C_INK, "width": 2.3},
                    "itemStyle": {"color": C_INK, "borderColor": "#FFFFFF", "borderWidth": 1.5},
                    "data": y_act,
                    "markArea": {"silent": True, "data": tutup_p},
                    "markLine": {
                        "symbol": "none",
                        "silent": True,
                        "data": [
                            {
                                "yAxis": ss_total,
                                "lineStyle": {"color": C_GREEN, "type": "dashed", "width": 1.6},
                                "label": {
                                    "formatter": f"Batas Minimum Stok Ayam: {int(ss_total)} potong",
                                    "position": "insideStartTop",
                                    "color": C_GREEN,
                                    "backgroundColor": C_GREEN_BG,
                                    "padding": [2, 7],
                                    "borderRadius": 5,
                                    "fontSize": 10.5,
                                    "fontWeight": 600,
                                },
                            }
                        ],
                    },
                },
                {
                    "name": "Prediksi Pemakaian Ayam (AI + Kalender UNY)",
                    "type": "line",
                    "smooth": 0.16,
                    "symbol": "circle",
                    "symbolSize": 6,
                    "lineStyle": {"color": C_BLUE, "width": 2.4, "type": "dashed"},
                    "itemStyle": {"color": C_BLUE, "borderColor": "#FFFFFF", "borderWidth": 1.5},
                    "areaStyle": {"color": echarts_blue_gradient(0.11, 0.0)},
                    "data": y_rf,
                },
                {
                    "name": "Rata-rata Pemakaian Ayam 4 Minggu",
                    "type": "line",
                    "smooth": 0.16,
                    "symbol": "none",
                    "lineStyle": {"color": C_SLATE, "width": 1.6, "type": "dotted"},
                    "itemStyle": {"color": C_SLATE},
                    "data": y_bl,
                },
            ],
        }
        render_echart(
            spec_kurva,
            height=345,
            key="ec_kurva_aktual_vs_prediksi",
            alt="Grafik garis pemakaian ayam aktual harian dibandingkan prediksi AI dan batas safety stock",
        )
        render_temuan_box(
            "Cara membaca kesesuaian kurva",
            "Garis oranye putus-putus (<strong>Prediksi Pemakaian Ayam AI + Kalender UNY</strong>) mengikuti naik-turunnya garis hitam (<strong>Pemakaian Ayam Aktual</strong>) "
            "termasuk pola puncak awal pekan dan tutup rutin hari Minggu, sehingga pesanan esok hari jauh lebih presisi dibanding taksiran rata-rata biasa.",
        )

    # Kartu Pendamping 5B: Peringkat Error Rata-rata Harian (MAE & RMSE berpasangan tanpa tabrakan label)
    with st.container(border=True, key="ss_card_eval_model"):
        render_card_header(
            f"Perbandingan Tingkat Meleset Prediksi Pemakaian Ayam — {SEGMEN_EVAL_LABEL.get(sel_seg, sel_seg)}",
            "Semakin pendek batang, semakin tepat prediksi pemakaian ayamnya. Batang atas adalah rata-rata meleset harian (MAE), batang tipis di bawahnya adalah selisih saat hari lonjakan (RMSE).",
        )

        eval_sub = df_eval[df_eval["segmen_evaluasi"] == sel_seg].copy()
        eval_sub["nama_ramah"] = eval_sub["model"].map(lambda m: MODEL_RAMAH_LABEL.get(m, m))
        eval_sub["setara_ekor"] = (eval_sub["mae"] / POTONG_PER_EKOR_KARKAS).round(1)
        eval_sub = eval_sub.sort_values("mae", ascending=False).reset_index(drop=True)

        y_models = eval_sub["nama_ramah"].tolist()
        mae_bars = []
        rmse_bars = []
        right_eval_labels = []
        for r in eval_sub.itertuples():
            is_winner = "Dengan Fitur" in str(r.model)
            mae_v = float(r.mae)
            rmse_v = float(r.rmse)
            ek_v = float(r.setara_ekor)
            mae_bars.append({
                "value": round(mae_v, 2),
                "itemStyle": {
                    "color": C_BLUE if is_winner else C_SLATE,
                    "borderRadius": [0, 6, 6, 0],
                },
            })
            rmse_bars.append({
                "value": round(rmse_v, 2),
                "itemStyle": {
                    "color": C_BLUE_PASTEL if is_winner else "#E2E8F0",
                    "borderRadius": [0, 5, 5, 0],
                },
            })
            right_eval_labels.append({
                "value": f"Meleset {angka_id(mae_v, 2)} potong (~{angka_id(ek_v, 1)} ekor)",
                "textStyle": {
                    "color": C_BLUE_MID if is_winner else C_INK,
                    "fontWeight": 700 if is_winner else 500,
                    "fontSize": 11.5,
                },
            })
        max_err = float(max(eval_sub["mae"].max(), eval_sub["rmse"].max()))

        spec_eval: dict[str, Any] = {
            "tooltip": echarts_tooltip("axis", "shadow"),
            "legend": {
                "top": 0,
                "left": 0,
                "itemGap": 18,
                "itemWidth": 14,
                "itemHeight": 10,
                "textStyle": {"color": C_MUTED, "fontSize": 12},
                "data": ["Rata-rata Meleset Harian (MAE)", "Selisih di Hari Lonjakan (RMSE)"],
            },
            "grid": {"top": 36, "right": 14, "bottom": 24, "left": 12, "containLabel": True},
            "xAxis": {
                "type": "value",
                "max": nice_axis_max(max_err, 1.08),
                "name": "Potong ayam / hari (makin kecil makin akurat)",
                "nameLocation": "middle",
                "nameGap": 24,
                "nameTextStyle": {"color": C_MUTED, "fontSize": 11},
                "axisLabel": {"color": C_MUTED, "fontSize": 11},
                "splitLine": {"lineStyle": {"color": C_GRID}},
            },
            "yAxis": [
                {
                    "type": "category",
                    "data": y_models,
                    "axisLine": {"show": False},
                    "axisTick": {"show": False},
                    "axisLabel": {"color": C_INK, "fontSize": 11.5},
                },
                {
                    "type": "category",
                    "position": "right",
                    "data": right_eval_labels,
                    "axisLine": {"show": False},
                    "axisTick": {"show": False},
                    "axisLabel": {"margin": 14},
                },
            ],
            "series": [
                {
                    "name": "Rata-rata Meleset Harian (MAE)",
                    "type": "bar",
                    "barWidth": 13,
                    "barGap": "26%",
                    "itemStyle": {"color": C_BLUE},
                    "data": mae_bars,
                },
                {
                    "name": "Selisih di Hari Lonjakan (RMSE)",
                    "type": "bar",
                    "barWidth": 8,
                    "itemStyle": {"color": C_BLUE_PASTEL},
                    "data": rmse_bars,
                },
                dummy_right_yaxis_series(len(y_models)),
            ],
        }
        render_echart(
            spec_eval,
            height=305,
            key="ec_peringkat_mae",
            alt="Grafik perbandingan tingkat meleset harian antara lima metode prediksi pemakaian ayam",
        )
        render_temuan_box(
            "Temuan analisis",
            "Menambahkan fitur <strong>kalender akademik UNY dan penanda penutupan gerbang</strong> menurunkan rata-rata meleset tebakan "
            "menjadi <strong>16,49 potong/hari</strong> (~1,8 ekor) pada catatan pemakaian nyata dapur November 2026. "
            "Pengujian ini membuktikan manfaat jadwal kampus pada akurasi prediksi sebelum diterapkan ke layanan AI utama StokSarjana.",
        )

        with st.expander("Lihat Tabel Rincian Akurasi Prediksi Pemakaian Ayam (5 Metode)"):
            eval_tbl = eval_sub.sort_values("mae", ascending=True)[
                ["nama_ramah", "mae", "setara_ekor", "rmse"]
            ].copy()
            st.dataframe(
                eval_tbl,
                width="stretch",
                hide_index=True,
                alt="Tabel perbandingan angka akurasi MAE dan RMSE untuk lima metode prediksi pemakaian ayam",
                column_config={
                    "nama_ramah": st.column_config.TextColumn("Metode prediksi pemakaian ayam", pinned=True),
                    "mae": st.column_config.NumberColumn(
                        "Rata-rata meleset pemakaian ayam / hari (MAE)",
                        format="%.2f potong",
                        help="Rata-rata selisih harian antara angka prediksi dengan pemakaian ayam sebenarnya (makin kecil makin akurat).",
                    ),
                    "setara_ekor": st.column_config.NumberColumn(
                        "Setara ayam utuh / hari",
                        format="~%.1f ekor",
                        help="Konversi rata-rata meleset pemakaian ayam harian ke satuan ekor Ayam Potong 9 (1 ekor = 9 potong).",
                    ),
                    "rmse": st.column_config.NumberColumn(
                        "Selisih prediksi saat hari lonjakan (RMSE)",
                        format="%.2f potong",
                        help="Ukuran kesalahan yang memberi bobot lebih besar bila prediksi pemakaian ayam meleset jauh pada hari ramai.",
                    ),
                },
            )


def main() -> None:
    inject_figma_styles()
    df_daily, df_stok, df_buy, df_ss, df_eval = load_base_data()
    par = hitung_parameter(df_daily, df_stok, df_buy)

    df_daily, df_f, ss_row, sel_potongan, (start_d, end_d) = sidebar_filter_dan_unggah(
        df_daily, df_ss, par["rp_per_potong"]
    )

    rentang_teks = f"{start_d.strftime('%d %b %Y')} - {end_d.strftime('%d %b %Y')}"
    header_icon_html = svg_img('<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>', "#EA580C", 22)
    st.html(
        f"""
        <div class="ss-header">
          <div class="ss-header-left">
            <span class="ss-header-icon" aria-hidden="true">
              {header_icon_html}
            </span>
            <div>
              <p class="ss-header-eyebrow">Wawasan Data Science</p>
              <h1 class="ss-header-title">Dasbor Analisis Pemakaian Ayam</h1>
              <p class="ss-header-sub">
                Visualisasi pola pemakaian ayam dan indikator stok Ayam Geprek Sarjana ·
                Menampilkan <strong style="color:#1D1D1F; font-weight:600;">{angka_id(len(df_f), 0)} hari</strong>
                ({escape(rentang_teks)}) · Fokus: <strong style="color:#1D1D1F; font-weight:600;">{escape(sel_potongan)}</strong>
              </p>
            </div>
          </div>
          <div class="ss-status-pill">
            <span class="ss-status-dot"></span>
            <span>Terhubung · Selisih kasir 0,00%</span>
          </div>
        </div>
        """
    )

    tab1, tab2, tab3, tab4, tab5 = st.tabs([
        "Ringkasan & Tren Pemakaian Ayam",
        "Pola Hari & Musim Kampus",
        "Potongan Ayam & Cek Buku Dapur",
        "Stok Aman & Hitung Belanja Ayam",
        "Akurasi Prediksi Pemakaian Ayam",
    ])
    with tab1:
        tab_ringkasan(df_f, df_daily, ss_row, sel_potongan, par)
    with tab2:
        tab_pola(df_f, df_stok, sel_potongan, par)
    with tab3:
        tab_audit(df_stok, sel_potongan, par)
    with tab4:
        tab_safety_stock(df_daily, df_ss, par)
    with tab5:
        tab_evaluasi(df_eval, df_ss)


if __name__ == "__main__":
    main()
