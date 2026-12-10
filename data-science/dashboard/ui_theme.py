"""
Tema visual, palet warna, komponen kartu HTML/SVG, dan helper Apache ECharts
untuk Dasbor Analisis Pemakaian Ayam StokSarjana (selaras 1:1 dengan web-client).
"""

from __future__ import annotations

import base64
from html import escape
from pathlib import Path
import re
import sys
from typing import Any

import numpy as np
import pandas as pd
import streamlit as st

DASH_DIR = Path(__file__).resolve().parent
DS_DIR = DASH_DIR.parents[0]
if str(DS_DIR) not in sys.path:
    sys.path.insert(0, str(DS_DIR))

from src.ds_config import NAMA_HARI_ID  # noqa: E402

_REPO_LOGO = DS_DIR.parent / "ai-fullstack" / "web-client" / "public" / "logo-ags.jpg"
_LOCAL_LOGO = DASH_DIR / "logo-ags.jpg"
LOGO_PATH = _REPO_LOGO if _REPO_LOGO.exists() else _LOCAL_LOGO
PROC_DIR = DS_DIR / "data" / "processed"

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
C_GRID = "#E7E5DF"          # CartesianGrid stroke di AnalyticsDashboardPage.jsx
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
    "outlier_pencatatan_shift1": "Buku dapur: salah tulis jumlah ayam keluar Shift 1 di kertas (3 Nov)",
    "fisik_so_kosong_di_spreadsheet": "Spreadsheet: kolom fisik SO Dada Lembut 14 Nov dibiarkan kosong '-' sehingga memantul di 16 Nov",
    "selisih_catat_dada_lembut": "Buku dapur: Dada Lembut tertulis keluar 20 potong tanpa catatan stok masuk, padahal stok ayam di kulkas masih utuh 20 potong (23 Nov)",
    "bug_referensi_stok_awal": "Spreadsheet: rumus Stok Awal ayam bergeser ke stok fisik ayam 2 hari sebelumnya / H-2 (26 sampai 29 Nov)",
    "normal": "Sesuai hitung fisik stok ayam di kulkas",
}

SEGMEN_EVAL_LABEL = {
    "test_aktual_nov2026 (30 hari)": "Nov 2026 (Stok dapur, 30 hari)",
    "test (Okt-Des 2026, 62 hari)": "Okt sampai 1 Des 2026 (Data uji, 62 hari)",
    "val (Jul-Sep 2026, 92 hari)": "Jul sampai Sep 2026 (Validasi, 92 hari)",
}

MODEL_RAMAH_LABEL = {
    "Random Forest (Dengan Fitur Kalender & Penutupan Gerbang)": "Random Forest + Kalender UNY",
    "Baseline Hari dalam Seminggu (28 hari terakhir)": "Rata-rata Hari Sama (4 Minggu)",
    "Random Forest (Tanpa Fitur Kalender Akademik)": "Random Forest Tanpa Kalender",
    "Fallback Rata-rata 7 Hari Buka Terakhir": "Rata-rata 7 Hari Buka Terakhir",
    "Baseline Hari dalam Seminggu (train)": "Rata-rata Hari Sama (Data Latih)",
}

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
    """Selaraskan kanvas max-w-[1260px], sidebar putih bersih, pill tab ringkas, dan kartu radius 22px dengan web-client."""
    st.html(
        """
        <style>
          html, body, [class*="css"] {
            font-feature-settings: "cv02", "cv03", "cv04", "cv11";
            -webkit-font-smoothing: antialiased;
            -moz-osx-font-smoothing: grayscale;
          }

          /* Sembunyikan dekorasi bar atas bawaan Streamlit namun pertahankan tombol buka/tutup sidebar */
          header[data-testid="stHeader"] {
            background: transparent !important;
            backdrop-filter: none !important;
            height: 2.5rem !important;
          }
          [data-testid="stDecoration"] {
            display: none !important;
          }

          /* Kanvas krem hangat #F8F7F4 + batas lebar 1260px persis AppLayout.jsx web-client */
          .stApp {
            background-color: #F8F7F4 !important;
            background-image: radial-gradient(
              ellipse 80% 42% at 50% -10%,
              rgba(245, 158, 11, 0.08),
              transparent 70%
            ) !important;
            background-attachment: fixed !important;
          }
          [data-testid="stMainBlockContainer"] {
            max-width: 1260px !important;
            margin: 0 auto !important;
            padding-top: 1.5rem !important;
            padding-left: 2.25rem !important;
            padding-right: 2.25rem !important;
            padding-bottom: 3.5rem !important;
          }
          [data-testid="stMainBlockContainer"] > [data-testid="stVerticalBlock"] {
            gap: 1.15rem !important;
          }

          /* Sidebar putih bersih; efek blur dibatasi hanya pada kartu header utama sesuai batas dosis R-10 */
          section[data-testid="stSidebar"] {
            background-color: #FFFFFF !important;
            border-right: 1px solid rgba(0, 0, 0, 0.06) !important;
          }
          section[data-testid="stSidebar"] [data-testid="stSidebarUserContent"] {
            padding-top: 1.1rem !important;
            padding-left: 1.15rem !important;
            padding-right: 1.15rem !important;
            padding-bottom: 1.25rem !important;
          }
          section[data-testid="stSidebar"] [data-testid="stWidgetLabel"] p {
            font-size: 12.5px !important;
            font-weight: 500 !important;
            color: #52525B !important;
          }
          /* Lembutkan chip/tag multiselect agar tidak menjadi balok oranye terang yang mendominasi sidebar */
          span[data-baseweb="tag"] {
            background-color: rgba(234, 88, 12, 0.10) !important;
            color: #C2410C !important;
            border-radius: 999px !important;
            font-size: 11.5px !important;
            font-weight: 600 !important;
            padding: 2px 8px !important;
          }
          span[data-baseweb="tag"] span,
          span[data-baseweb="tag"] svg {
            color: #C2410C !important;
            fill: #C2410C !important;
          }

          /* Semua kartu utama mengikuti Card.jsx web-client (rounded-[22px] + border halus + shadow lembut) */
          div[class*="st-key-ss_card_"] {
            background-color: #FFFFFF !important;
            border: 1px solid rgba(0, 0, 0, 0.06) !important;
            border-radius: 22px !important;
            padding: 22px 24px !important;
            box-shadow: 0 2px 12px -3px rgba(28, 25, 23, 0.045), 0 1px 2px rgba(28, 25, 23, 0.025) !important;
            transition: box-shadow 180ms ease !important;
          }
          div[class*="st-key-ss_card_"] [data-testid="stVerticalBlock"] {
            gap: 0.65rem !important;
          }

          /* Expander di dalam kartu dibuat tenang dan menyatu (#FAF9F6), bukan kotak bergaris tebal bertumpuk */
          div[data-testid="stExpander"] details {
            background: #FAF9F6 !important;
            border: 1px solid rgba(28, 25, 23, 0.06) !important;
            border-radius: 14px !important;
          }
          div[data-testid="stExpander"] summary {
            font-size: 12.5px !important;
            font-weight: 600 !important;
            color: #52525B !important;
            padding: 0.55rem 0.9rem !important;
          }
          section[data-testid="stSidebar"] div[data-testid="stExpander"] details {
            background: #F8F7F4 !important;
            border-radius: 14px !important;
          }

          /* Baris tab pill ringkas (inline fit-content) persis TimeframeTabs.jsx web-client */
          div[data-baseweb="tab-list"] {
            display: inline-flex !important;
            width: fit-content !important;
            max-width: 100% !important;
            gap: 3px !important;
            background: #F2F1EC !important;
            border: 1px solid rgba(0, 0, 0, 0.04) !important;
            border-radius: 999px !important;
            padding: 4px !important;
            margin-bottom: 16px !important;
            overflow-x: auto !important;
            overflow-y: hidden !important;
            flex-wrap: nowrap !important;
            -webkit-overflow-scrolling: touch !important;
            scrollbar-width: none !important;
          }
          div[data-baseweb="tab-list"]::-webkit-scrollbar {
            display: none !important;
          }
          button[data-baseweb="tab"] {
            flex: 0 0 auto !important;
            white-space: nowrap !important;
            border-radius: 999px !important;
            padding: 7px 15px !important;
            height: auto !important;
            min-height: 33px !important;
            font-size: 12.5px !important;
            font-weight: 600 !important;
            color: #52525B !important;
            border: none !important;
            background: transparent !important;
            transition: all 150ms ease !important;
          }
          button[data-baseweb="tab"]:hover {
            color: #1D1D1F !important;
          }
          button[data-baseweb="tab"][aria-selected="true"] {
            background: #FFFFFF !important;
            color: #1D1D1F !important;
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

          /* Identitas merek & kartu akun koordinator di sidebar persis SidebarContent.jsx */
          .ss-brand {
            display: flex;
            align-items: center;
            gap: 11px;
            padding: 2px 2px 16px 2px;
            border-bottom: 1px solid rgba(28, 25, 23, 0.06);
            margin-bottom: 14px;
          }
          .ss-brand-logo {
            width: 38px;
            height: 38px;
            border-radius: 11px;
            background: linear-gradient(135deg, #FBBF24, #EA580C);
            box-shadow: 0 4px 10px -2px rgba(234, 88, 12, 0.28), inset 0 0 0 1px rgba(0, 0, 0, 0.08);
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
            font-size: 15.5px;
            font-weight: 700;
            color: #1D1D1F;
            line-height: 19px;
            letter-spacing: -0.02em;
            margin: 0;
          }
          .ss-brand-sub {
            font-size: 11.5px;
            font-weight: 600;
            color: #C2410C;
            line-height: 15px;
            margin: 2px 0 0 0;
          }
          .ss-sidebar-sec {
            font-size: 11.5px;
            font-weight: 600;
            letter-spacing: -0.01em;
            color: #52525B;
            margin: 8px 0 6px 2px;
          }
          .ss-account-card {
            background: #F8F7F4;
            border: 1px solid rgba(0, 0, 0, 0.05);
            border-radius: 16px;
            padding: 12px;
            margin-top: 14px;
          }
          .ss-account-row {
            display: flex;
            align-items: center;
            gap: 10px;
          }
          .ss-account-avatar {
            width: 34px;
            height: 34px;
            border-radius: 999px;
            background: #C2410C;
            color: #FFFFFF;
            font-size: 11.5px;
            font-weight: 700;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
          }
          .ss-account-meta {
            margin-top: 9px;
            padding-top: 8px;
            border-top: 1px solid rgba(28, 25, 23, 0.06);
            font-size: 11px;
            color: #6E6E73;
            line-height: 16px;
          }

          /* Bilah PageHeader frosted glass persis PageHeader.jsx web-client (lengkap dengan pendar hangat kiri atas) */
          .ss-header {
            position: relative;
            overflow: hidden;
            background: rgba(255, 255, 255, 0.82);
            backdrop-filter: blur(20px);
            border: 1px solid rgba(0, 0, 0, 0.06);
            border-radius: 22px;
            padding: 18px 22px;
            box-shadow: 0 2px 10px -4px rgba(28, 25, 23, 0.05), 0 1px 2px rgba(28, 25, 23, 0.025);
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 16px;
            margin-bottom: 2px;
          }
          .ss-header-glow {
            pointer-events: none;
            position: absolute;
            left: -40px;
            top: -48px;
            width: 240px;
            height: 140px;
            border-radius: 999px;
            background: radial-gradient(circle, rgba(245, 158, 11, 0.13) 0%, rgba(234, 88, 12, 0.05) 45%, transparent 72%);
            filter: blur(18px);
          }
          .ss-header-left {
            position: relative;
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
            font-size: 12px;
            font-weight: 600;
            color: #C2410C;
            margin: 0 0 2px 0;
          }
          .ss-header-title {
            font-size: 25px;
            font-weight: 700;
            color: #1D1D1F;
            line-height: 31px;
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
          .ss-header-pills {
            position: relative;
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 8px;
          }
          .ss-status-pill {
            display: inline-flex;
            align-items: center;
            gap: 7px;
            background: rgba(22, 163, 74, 0.11);
            color: #166534;
            font-size: 12px;
            font-weight: 600;
            padding: 6px 13px;
            border-radius: 999px;
            white-space: nowrap;
          }
          .ss-status-dot {
            width: 7px;
            height: 7px;
            border-radius: 999px;
            background: #16A34A;
          }
          .ss-btn-outline {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            background: #FFFFFF;
            color: #1D1D1F !important;
            text-decoration: none !important;
            font-size: 12px;
            font-weight: 600;
            padding: 6px 13px;
            border-radius: 999px;
            border: 1px solid rgba(28, 25, 23, 0.09);
            box-shadow: 0 1px 2px rgba(28, 25, 23, 0.04);
            transition: background 150ms ease, border-color 150ms ease;
            white-space: nowrap;
          }
          .ss-btn-outline:hover {
            background: #F8F7F4;
            border-color: rgba(28, 25, 23, 0.16);
          }

          /* Grid KPI putih bersih dengan pemisahan ukuran angka utama & satuan persis AnalyticsDashboardPage.jsx */
          .ss-kpi-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
            gap: 16px;
            margin-bottom: 16px;
          }
          .ss-kpi-card {
            background: #FFFFFF;
            border: 1px solid rgba(0, 0, 0, 0.06);
            border-radius: 22px;
            padding: 20px;
            box-shadow: 0 2px 12px -3px rgba(28, 25, 23, 0.045), 0 1px 2px rgba(28, 25, 23, 0.025);
            display: flex;
            flex-direction: column;
            justify-content: flex-start;
            transition: box-shadow 180ms ease;
          }
          .ss-kpi-card:hover {
            box-shadow: 0 6px 18px -4px rgba(28, 25, 23, 0.075), 0 2px 4px rgba(28, 25, 23, 0.03);
          }
          .ss-kpi-top {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            gap: 10px;
          }
          .ss-kpi-badge {
            width: 35px;
            height: 35px;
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
            line-height: 18px;
            margin: 0;
          }
          .ss-kpi-value {
            font-size: 29px;
            font-weight: 700;
            color: #1D1D1F;
            line-height: 35px;
            letter-spacing: -0.03em;
            font-variant-numeric: tabular-nums;
            margin: 10px 0 8px 0;
          }
          .ss-kpi-unit {
            font-size: 15px;
            font-weight: 600;
            color: #6E6E73;
            letter-spacing: -0.01em;
            margin-left: 1px;
          }
          .ss-kpi-unit-accent {
            font-size: 16px;
            font-weight: 600;
            color: #C2410C;
            letter-spacing: -0.01em;
            margin-left: 1px;
          }
          .ss-kpi-foot {
            font-size: 12px;
            font-weight: 400;
            color: #6E6E73;
            line-height: 17px;
            margin: auto 0 0 0;
          }
          .ss-pill-blue {
            display: inline-flex;
            align-items: center;
            gap: 5px;
            background: rgba(234, 88, 12, 0.10);
            color: #C2410C;
            font-size: 11px;
            font-weight: 600;
            padding: 3.5px 11px;
            border-radius: 999px;
          }
          .ss-pill-amber {
            display: inline-flex;
            align-items: center;
            gap: 5px;
            background: #FEF2F2;
            color: #B91C1C;
            font-size: 11px;
            font-weight: 600;
            padding: 3.5px 11px;
            border-radius: 999px;
          }

          /* Header kartu grafik + kotak 'Temuan analisis' persis AnalyticsDashboardPage.jsx */
          .ss-card-head {
            display: flex;
            flex-wrap: wrap;
            align-items: baseline;
            justify-content: space-between;
            gap: 8px;
            margin-bottom: 2px;
          }
          .ss-card-title {
            font-size: 16.5px;
            font-weight: 600;
            color: #1D1D1F;
            line-height: 23px;
            letter-spacing: -0.015em;
            margin: 0;
          }
          .ss-card-meta {
            font-size: 12px;
            font-weight: 500;
            color: #6E6E73;
            line-height: 17.5px;
            text-align: right;
          }
          @media (max-width: 640px) {
            .ss-card-meta {
              text-align: left;
            }
          }
          .ss-card-desc {
            font-size: 12px;
            color: #6E6E73;
            line-height: 18.5px;
            margin: 0 0 8px 0;
          }
          .ss-insight-box {
            background: #F8F7F4;
            border: 1px solid rgba(0, 0, 0, 0.05);
            border-radius: 16px;
            padding: 13px 16px;
            margin-top: 8px;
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
          }
          .ss-insight-title {
            font-size: 12px;
            font-weight: 600;
            color: #1D1D1F;
            line-height: 17px;
            margin: 0 0 2px 0;
          }
          .ss-insight-text {
            font-size: 12px;
            font-weight: 400;
            color: #52525B;
            line-height: 19.5px;
            margin: 0;
          }
          .ss-insight-text strong {
            color: #1D1D1F;
            font-weight: 600;
          }

          /* Kartu Sorotan Saran Beli & Rumus Belanja persis RecommendationPage.jsx web-client */
          .ss-order-hero {
            display: grid;
            grid-template-columns: minmax(210px, 1fr) minmax(320px, 1.85fr);
            gap: 22px;
            align-items: center;
            margin: 10px 0 10px 0;
          }
          @media (max-width: 900px) {
            .ss-order-hero {
              grid-template-columns: 1fr;
              gap: 14px;
            }
          }
          .ss-order-big {
            font-size: 48px;
            font-weight: 700;
            color: #1D1D1F;
            line-height: 50px;
            letter-spacing: -0.035em;
            font-variant-numeric: tabular-nums;
            margin: 6px 0 8px 0;
          }
          .ss-order-unit {
            font-size: 25px;
            font-weight: 600;
            color: #6E6E73;
            letter-spacing: -0.015em;
            margin-left: 4px;
          }
          .ss-formula-strip {
            background: #F8F7F4;
            border: 1px solid rgba(0, 0, 0, 0.05);
            border-radius: 20px;
            padding: 16px 18px;
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 11px;
          }
          .ss-formula-step {
            background: #FFFFFF;
            border: 1px solid rgba(28, 25, 23, 0.045);
            box-shadow: 0 1px 2px rgba(28, 25, 23, 0.04);
            border-radius: 12px;
            padding: 10px 14px;
            display: flex;
            flex-direction: column;
            gap: 2px;
            flex: 1 1 108px;
            min-width: 0;
          }
          .ss-formula-step-highlight {
            background: linear-gradient(135deg, #FFF7ED, #FFEDD5);
            border: 1px solid rgba(234, 88, 12, 0.20);
          }
          .ss-formula-lbl {
            font-size: 11px;
            font-weight: 500;
            color: #6E6E73;
            line-height: 15px;
          }
          .ss-formula-step-highlight .ss-formula-lbl {
            color: #9A3412;
            font-weight: 600;
          }
          .ss-formula-op-inline {
            display: none;
          }
          .ss-formula-num {
            font-size: 18px;
            font-weight: 700;
            color: #1D1D1F;
            font-variant-numeric: tabular-nums;
            line-height: 23px;
          }
          .ss-formula-num-bold {
            font-size: 18px;
            font-weight: 700;
            color: #C2410C;
            font-variant-numeric: tabular-nums;
            line-height: 23px;
          }
          .ss-formula-op {
            font-size: 16px;
            color: #6E6E73;
            font-weight: 600;
            padding: 0 1px;
          }
          .ss-mobile-filter-hint {
            display: none;
          }

          /* Banner peringatan stok menipis selaras alert RecommendationPage.jsx */
          .ss-warn-banner {
            background: #FFFBEB;
            border: 1px solid rgba(245, 158, 11, 0.35);
            border-radius: 16px;
            padding: 12px 16px;
            margin-top: 10px;
          }
          .ss-scope-note {
            background: #FFF7ED;
            border: 1px solid rgba(234, 88, 12, 0.18);
            color: #7C2D12;
            border-radius: 13px;
            padding: 8px 13px;
            margin: 0 0 12px 0;
            font-size: 12px;
            line-height: 17.5px;
          }
          .ss-warn-title {
            font-size: 13px;
            font-weight: 600;
            color: #1D1D1F;
            margin: 0 0 2px 0;
          }
          .ss-warn-body {
            font-size: 12px;
            color: #B45309;
            line-height: 18px;
            margin: 0;
          }

          /* Kursor interaksi & pengurangan gerak sesuai R-39 */
          a[href], button, summary, [role="tab"], [role="button"] {
            cursor: pointer;
          }
          @media (prefers-reduced-motion: reduce) {
            *, *::before, *::after {
              animation-duration: 0.01ms !important;
              transition-duration: 0.01ms !important;
            }
          }

          /* Penyesuaian tata letak layar tablet (<= 960px) dan layar ponsel (<= 640px) */
          @media (max-width: 960px) {
            [data-testid="stMainBlockContainer"] {
              padding-left: 1.15rem !important;
              padding-right: 1.15rem !important;
            }
          }
          @media (max-width: 768px) {
            .stApp {
              background-attachment: scroll !important;
            }
          }
          @media (max-width: 640px) {
            [data-testid="stMainBlockContainer"] {
              padding-left: 14px !important;
              padding-right: 14px !important;
              padding-top: 2.6rem !important;
              padding-bottom: 2.5rem !important;
              max-width: 100vw !important;
              overflow-x: hidden !important;
            }
            div[class*="st-key-ss_card_"] {
              padding: 16px 15px !important;
              border-radius: 18px !important;
            }
            div[class*="st-key-ss_card_"] [data-testid="stVerticalBlock"] {
              gap: 0.5rem !important;
            }
            div[data-baseweb="tab-list"] {
              width: 100% !important;
              border-radius: 14px !important;
              padding: 4px !important;
              margin-bottom: 10px !important;
            }
            button[data-baseweb="tab"] {
              padding: 8px 14px !important;
              font-size: 12.5px !important;
              min-height: 44px !important;
            }
            .ss-header {
              padding: 15px 16px;
              border-radius: 18px;
              gap: 10px;
            }
            .ss-header-left {
              align-items: flex-start;
              gap: 11px;
            }
            .ss-header-icon {
              width: 40px;
              height: 40px;
              border-radius: 12px;
              margin-top: 1px;
            }
            .ss-header-eyebrow {
              font-size: 10px;
            }
            .ss-header-title {
              font-size: 20px;
              line-height: 25px;
            }
            .ss-header-sub {
              font-size: 12px;
              line-height: 17px;
            }
            .ss-header-pills {
              width: 100%;
              gap: 6px;
            }
            .ss-btn-outline {
              font-size: 12px;
              min-height: 44px;
              padding: 8px 13px;
            }
            .ss-status-pill {
              font-size: 11.5px;
              min-height: 36px;
              padding: 6px 12px;
            }
            .ss-mobile-filter-hint {
              display: inline-flex;
              align-items: center;
              gap: 5px;
              background: #F2F1EC;
              color: #52525B;
              font-size: 11px;
              font-weight: 600;
              padding: 5px 11px;
              border-radius: 999px;
            }
            .ss-kpi-grid {
              grid-template-columns: repeat(2, minmax(0, 1fr));
              gap: 10px;
              margin-bottom: 10px;
            }
            .ss-kpi-grid > .ss-kpi-card:nth-child(3):last-child {
              grid-column: 1 / -1;
            }
            .ss-kpi-card {
              padding: 13px 14px;
              border-radius: 16px;
            }
            .ss-kpi-badge {
              width: 28px;
              height: 28px;
              border-radius: 9px;
            }
            .ss-kpi-label {
              font-size: 11.5px;
              line-height: 15px;
            }
            .ss-kpi-value {
              font-size: 20px;
              line-height: 24px;
              margin: 6px 0 4px 0;
              overflow-wrap: anywhere;
            }
            .ss-kpi-unit, .ss-kpi-unit-accent {
              font-size: 12.5px;
            }
            .ss-kpi-foot {
              font-size: 11px;
              line-height: 14.5px;
            }
            .ss-card-title {
              font-size: 15.5px;
              line-height: 21px;
            }
            .ss-insight-box {
              padding: 11px 12px;
              border-radius: 14px;
              gap: 10px;
            }
            .ss-insight-icon {
              width: 28px;
              height: 28px;
              border-radius: 9px;
            }
            .ss-order-big {
              font-size: 34px;
              line-height: 38px;
            }
            .ss-order-unit {
              font-size: 18px;
            }
            .ss-formula-strip {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 8px;
              padding: 10px;
              border-radius: 16px;
            }
            .ss-formula-op {
              display: none;
            }
            .ss-formula-op-inline {
              display: inline;
              font-weight: 700;
            }
            .ss-formula-step {
              padding: 9px 11px;
              border-radius: 11px;
            }
            .ss-formula-num,
            .ss-formula-num-bold {
              font-size: 16px;
              line-height: 21px;
            }
          }
          @media (max-width: 355px) {
            .ss-kpi-grid {
              grid-template-columns: 1fr;
            }
          }
        </style>
        """
    )


_BULAN_EN_ID = (
    ("May", "Mei"),
    ("Aug", "Agu"),
    ("Oct", "Okt"),
    ("Dec", "Des"),
)


def bulan_id(teks: str) -> str:
    """Ubah singkatan bulan bahasa Inggris dari strftime('%b') menjadi Bahasa Indonesia (Mei, Agu, Okt, Des)."""
    for en, idn in _BULAN_EN_ID:
        teks = teks.replace(en, idn)
    return teks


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


def _format_kpi_value_html(value: str) -> str:
    """Pisahkan angka utama (29px tebal) dan satuan pendamping (15px abu/aksen) persis AnalyticsDashboardPage.jsx."""
    m_paren = re.match(r"^(.+?)\s+(\([^)]+\))$", value.strip())
    if m_paren:
        return f'{escape(m_paren.group(1))} <span class="ss-kpi-unit-accent">{escape(m_paren.group(2))}</span>'
    m_unit = re.match(r"^(Rp[\d.,]+|[\d.,]+)\s+(.+)$", value.strip())
    if m_unit:
        return f'{escape(m_unit.group(1))} <span class="ss-kpi-unit">{escape(m_unit.group(2))}</span>'
    return escape(value)


def render_kpi_row(items: list[tuple[str, str, str]]) -> None:
    """Render baris kartu indikator putih bersih radius 22px dengan tipografi bertingkat seperti AnalyticsDashboardPage.jsx."""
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
        val_html = _format_kpi_value_html(value)
        foot_lines = "<br/>".join(escape(ln.strip()) for ln in foot.splitlines() if ln.strip())
        foot_block = f'<p class="ss-kpi-foot">{foot_lines}</p>' if foot_lines else ""
        cards_html.append(
            f'<div class="ss-kpi-card">'
            f'<div class="ss-kpi-top">'
            f'<p class="ss-kpi-label">{escape(label)}</p>'
            f'<span class="ss-kpi-badge" style="background:{bg};" aria-hidden="true">{icon_html}</span>'
            f"</div>"
            f'<p class="ss-kpi-value">{val_html}</p>'
            f"{foot_block}"
            f"</div>"
        )
    st.html(f'<div class="ss-kpi-grid">{"".join(cards_html)}</div>')


def render_card_header(title: str, desc: str = "", right_meta: str = "") -> None:
    meta_lines = "<br/>".join(escape(ln.strip()) for ln in right_meta.splitlines() if ln.strip())
    desc_lines = "<br/>".join(escape(ln.strip()) for ln in desc.splitlines() if ln.strip())
    meta_html = f'<span class="ss-card-meta">{meta_lines}</span>' if meta_lines else ""
    desc_html = f'<p class="ss-card-desc">{desc_lines}</p>' if desc_lines else ""
    st.html(
        f'<div class="ss-card-head"><h3 class="ss-card-title">{escape(title)}</h3>{meta_html}</div>{desc_html}'
    )


def render_scope_note(isi_html: str) -> None:
    """Catatan cakupan data yang muncul otomatis bila filter tanggal berada di luar bulan audit fisik Nov 2026."""
    baris_html = "<br/>".join(ln.strip() for ln in isi_html.splitlines() if ln.strip())
    st.html(f'<div class="ss-scope-note">{baris_html}</div>')


def render_temuan_box(judul: str, isi_html: str) -> None:
    """Kotak krem lembut #F8F7F4 dengan ikon lampu persis AnalyticsDashboardPage.jsx baris 325-339."""
    bulb_html = svg_img(
        '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/>'
        '<path d="M9 18h6"/><path d="M10 22h4"/>',
        "#B45309",
        16,
    )
    baris_html = "<br/>".join(ln.strip() for ln in isi_html.splitlines() if ln.strip())
    st.html(
        f'<div class="ss-insight-box">'
        f'<span class="ss-insight-icon" aria-hidden="true">{bulb_html}</span>'
        f'<div style="min-width:0;">'
        f'<p class="ss-insight-title">{escape(judul)}</p>'
        f'<p class="ss-insight-text">{baris_html}</p>'
        f"</div>"
        f"</div>"
    )


def echarts_tooltip(trigger: str = "axis", pointer_type: str = "line") -> dict[str, Any]:
    """Kartu tooltip putih melayang dengan bayangan halus persis AnalyticsDashboardPage.jsx."""
    tip: dict[str, Any] = {
        "trigger": trigger,
        "confine": True,
        "backgroundColor": "rgba(255, 255, 255, 0.97)",
        "borderColor": "rgba(0, 0, 0, 0.07)",
        "borderWidth": 1,
        "padding": [10, 14],
        "textStyle": {
            "color": C_INK,
            "fontSize": 12,
            "fontFamily": FONT_STACK,
        },
        "extraCssText": "border-radius: 14px; box-shadow: 0 8px 24px rgba(28, 25, 23, 0.08);",
    }
    if trigger == "axis":
        if pointer_type == "shadow":
            tip["axisPointer"] = {
                "type": "shadow",
                "shadowStyle": {"color": "rgba(234, 88, 12, 0.045)"},
            }
        else:
            tip["axisPointer"] = {
                "type": "line",
                "lineStyle": {"color": "#D6D3D1", "width": 1.2, "type": "dashed"},
            }
    return tip


def echarts_blue_gradient(top_alpha: float = 0.16, bottom_alpha: float = 0.0) -> dict[str, Any]:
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


def echarts_legend(items: list[str] | None = None) -> dict[str, Any]:
    """Legenda seragam di kiri atas kartu grafik dengan ikon kapsul kecil dan tipografi tenang."""
    leg: dict[str, Any] = {
        "top": 0,
        "left": 0,
        "icon": "roundRect",
        "itemWidth": 12,
        "itemHeight": 8,
        "itemGap": 16,
        "textStyle": {"color": C_MUTED, "fontSize": 12},
    }
    if items is not None:
        leg["data"] = items
    return leg


def echarts_datazoom(idx_start: int, idx_end: int) -> list[dict[str, Any]]:
    """Bilah geser rentang harian bertema krem-oranye hangat (tanpa pita biru default ECharts & tanpa label kanan terpotong)."""
    return [
        {"type": "inside", "startValue": idx_start, "endValue": idx_end},
        {
            "type": "slider",
            "startValue": idx_start,
            "endValue": idx_end,
            "height": 16,
            "bottom": 6,
            "left": 70,
            "right": 70,
            "moveHandleSize": 0,
            "brushSelect": False,
            "borderColor": "rgba(28, 25, 23, 0.08)",
            "backgroundColor": "#F5F4F0",
            "fillerColor": "rgba(234, 88, 12, 0.12)",
            "dataBackground": {
                "lineStyle": {"color": "#D6D3D1", "width": 1},
                "areaStyle": {"color": "#E7E5DF", "opacity": 0.5},
            },
            "selectedDataBackground": {
                "lineStyle": {"color": C_BLUE, "width": 1.2},
                "areaStyle": {"color": C_BLUE, "opacity": 0.20},
            },
            "handleSize": "100%",
            "handleStyle": {
                "color": "#FFFFFF",
                "borderColor": C_BLUE,
                "borderWidth": 1.5,
            },
            "textStyle": {"color": C_MUTED, "fontSize": 10.5},
        },
    ]


def nice_axis_max(val: float, pad_ratio: float = 1.10) -> int:
    """Bulatkan batas maksimum sumbu ke kelipatan interval bulat (4-5 ruas) agar tidak muncul garis ujung ganda tanpa label."""
    scale = nice_axis_scale(val, pad_ratio)
    return scale["max"]


def nice_axis_scale(val: float, pad_ratio: float = 1.10) -> dict[str, int]:
    """Hitung pasangan `max` dan `interval` yang habis dibagi rata (3-5 ruas) tanpa garis sisa di tepi grafik."""
    target = max(6.0, float(val) * pad_ratio)
    candidates = [2, 5, 10, 20, 25, 50, 100, 150, 200, 250, 300, 400, 500, 1000]
    for step in candidates:
        for n_ticks in (3, 4, 5):
            top = step * n_ticks
            if top >= target:
                return {"min": 0, "max": int(top), "interval": int(step)}
    step = int(np.ceil(target / 500.0) * 100)
    return {"min": 0, "max": step * 5, "interval": step}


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


def render_echart(
    spec: dict[str, Any],
    height: int,
    key: str,
    alt: str,
    mobile_option: dict[str, Any] | None = None,
    mobile_max_width: int = 500,
) -> None:
    """Render Apache ECharts berformat SVG vektor tajam dengan mode responsif otomatis saat lebar kartu sempit (layar HP)."""
    base_spec: dict[str, Any] = {
        "backgroundColor": "transparent",
        "textStyle": {
            "fontFamily": FONT_STACK,
            "color": C_INK,
        },
        "animationDuration": 360,
        "animationEasing": "cubicOut",
    }
    base_spec.update(spec)
    if mobile_option:
        desktop_restore = {k: base_spec[k] for k in mobile_option if k in base_spec}
        final_spec: dict[str, Any] = {
            "baseOption": base_spec,
            "media": [
                {"query": {"maxWidth": mobile_max_width}, "option": mobile_option},
                {"query": {"minWidth": mobile_max_width + 1}, "option": desktop_restore},
            ],
        }
    else:
        final_spec = base_spec
    st.echarts_chart(
        final_spec,
        height=height,
        width="stretch",
        theme=None,
        renderer="svg",
        key=key,
        alt=alt,
    )
