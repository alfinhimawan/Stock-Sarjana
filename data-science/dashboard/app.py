"""
Dasbor Analisis Pemakaian Ayam - StokSarjana (Tim A26-CS281)
Mitra UMKM: Ayam Geprek Sarjana (AGS) - Unit Usaha Kopma UNY
PIC Data Science: Muhamad Anggara Ramadhan (DS318B6Y1913) & Afzaal Mawla Syamsher Ulhaq (DS015B6Y0067)

Selaras penuh 1:1 dengan sistem desain aplikasi web StokSarjana (ai-fullstack/web-client):
- Kanvas krem hangat #F8F7F4 dengan pendar ambient halus, kartu putih #FFFFFF radius 22px, aksen brand-ember #EA580C, logo resmi AGS
- Visualisasi interaktif berbasis Apache ECharts SVG (st.echarts_chart) yang konsisten di seluruh tab tanpa tabrakan label
- Seluruh KPI, grafik, tabel, kalkulator, dan kotak 'Temuan analisis' bereaksi dinamis terhadap filter potongan, rentang tanggal,
  status hari buka, musim kampus (mis. Ramadhan dimatikan), maupun unggahan berkas kasir baru (.xlsx / .csv)
"""

from __future__ import annotations

from html import escape
import math
from pathlib import Path
import sys
from typing import Any
import warnings

import numpy as np
import pandas as pd
import streamlit as st

DASH_DIR = Path(__file__).resolve().parent
DS_DIR = DASH_DIR.parents[0]
for _p in (str(DASH_DIR), str(DS_DIR)):
    if _p not in sys.path:
        sys.path.insert(0, _p)

from data_utils import (  # noqa: E402
    hitung_parameter,
    load_base_data,
    sidebar_filter_dan_unggah,
)
from src.ds_config import (  # noqa: E402
    LABEL_TOTAL,
    ORDER_POTONGAN,
    POTONG_PER_BATCH_DADA_LEMBUT,
    POTONG_PER_EKOR_KARKAS,
    POTONGAN_KARKAS,
)
from ui_theme import (  # noqa: E402
    ANOMALI_LABEL,
    C_AMBER_BAR,
    C_BLUE,
    C_BLUE_MID,
    C_BLUE_PASTEL,
    C_BLUE_SKY,
    C_BORDER,
    C_CLOSED,
    C_GREEN,
    C_GREEN_BG,
    C_GRID,
    C_INK,
    C_MUTED,
    C_RED,
    C_SLATE,
    C_SLATE_LIGHT,
    DOW_ORDER,
    FONT_STACK,
    LOGO_PATH,
    MODEL_RAMAH_LABEL,
    OUTLIER_SHIFT1,
    PERIODE_LABEL,
    SEGMEN_EVAL_LABEL,
    angka_id,
    bulan_id,
    dummy_right_yaxis_series,
    echarts_blue_gradient,
    echarts_datazoom,
    echarts_legend,
    echarts_tooltip,
    inject_figma_styles,
    nice_axis_scale,
    render_card_header,
    render_echart,
    render_kpi_row,
    render_scope_note,
    render_temuan_box,
    rupiah_singkat,
    svg_img,
)

warnings.filterwarnings("ignore", category=UserWarning)

st.set_page_config(
    page_title="StokSarjana - Dasbor Analisis Pemakaian Ayam",
    page_icon=str(LOGO_PATH) if LOGO_PATH.exists() else ":material/monitoring:",
    layout="wide",
    initial_sidebar_state="expanded",
)


def _catatan_filter_musim(filter_meta: dict[str, Any]) -> str:
    """Ringkas musim yang sedang dikecualikan agar narasi Temuan analisis selalu jujur terhadap filter aktif."""
    dikecualikan = filter_meta.get("musim_dikecualikan", [])
    if not dikecualikan:
        return ""
    return f" (filter menyembunyikan {', '.join(escape(m) for m in dikecualikan)})"


def tab_ringkasan(
    df_f: pd.DataFrame,
    df_daily: pd.DataFrame,
    ss_row: pd.Series,
    sel_potongan: str,
    par: dict[str, Any],
    filter_meta: dict[str, Any],
) -> None:
    hanya_buka = bool(filter_meta["hanya_buka"])
    df_kal = filter_meta["df_kalender_f"]
    open_f = df_kal[df_kal["is_buka"] == 1].copy()

    if df_f.empty or open_f.empty:
        st.info(
            "Tidak ada hari toko buka pada kombinasi filter yang dipilih. Perluas rentang tanggal atau aktifkan kembali musim kampus di panel kiri.",
            title="Tidak ada data pada filter ini",
        )
        return

    basis_f = open_f if hanya_buka else df_f.copy()
    n_tutup_f = int((df_kal["is_buka"] == 0).sum())
    porsi_karkas = float(par.get("porsi_karkas", 5892.0 / 6352.0))
    rata_pakai = float(basis_f["pemakaian_terfilter"].mean())
    rata_ekor = (rata_pakai * porsi_karkas) / POTONG_PER_EKOR_KARKAS

    open_non_minggu = open_f[open_f["nama_hari"] != "Minggu"]
    dow_src = open_non_minggu if not open_non_minggu.empty else open_f
    dow_means = dow_src.groupby("nama_hari")["pemakaian_terfilter"].mean()
    hari_ramai = str(dow_means.idxmax())
    nilai_ramai = float(dow_means.max())

    if sel_potongan == LABEL_TOTAL:
        kaki_pakai = (
            f"Setara ~{angka_id(rata_ekor, 1)} ekor/hari\n{angka_id(len(open_f), 0)} hari buka"
            if hanya_buka
            else (
                f"Setara ~{angka_id(rata_ekor, 1)} ekor/hari\n"
                f"{angka_id(len(open_f), 0)} hari buka\n"
                f"{angka_id(n_tutup_f, 0)} hari tutup"
            )
        )
    else:
        kaki_pakai = (
            f"Porsi toko {angka_id(float(ss_row['proporsi_persen']), 1)}%\n"
            f"{angka_id(len(basis_f), 0)} hari {'buka' if hanya_buka else 'kalender'}"
        )

    # Sesuaikan tampilan Safety Stock Aktif bila pengguna memfilter khusus musim PKKMB atau khusus musim Libur/Ramadhan
    ss_normal = int(ss_row["safety_stock_rekomendasi"])
    rop_normal = int(ss_row["rop_pagi_pra_supplier"])
    sel_periode_set = set(filter_meta["sel_periode"])
    if sel_periode_set == {"pkkmb_awal_gasal"}:
        mult_ss = float(ss_row["faktor_pkkmb"])
        ss_aktif = round(ss_normal * mult_ss)
        kaki_ss = f"Skala PKKMB {angka_id(mult_ss, 2)}x\nSafety stock normal: {ss_normal} potong"
    elif sel_periode_set.issubset({"libur_semester", "ramadhan_lebaran"}):
        mult_ss = float(ss_row["faktor_libur_ramadhan"])
        ss_aktif = round(ss_normal * mult_ss)
        kaki_ss = f"Skala masa sepi {angka_id(mult_ss, 2)}x\nSafety stock normal: {ss_normal} potong"
    else:
        ss_aktif = ss_normal
        kaki_ss = f"ROP siap buka pagi: {rop_normal} potong"

    lbl_pakai = "Rata-rata Pemakaian Ayam" if hanya_buka else "Rata-rata Ayam (Kalender)"
    lbl_omzet = "Rata-rata Omzet Harian" if hanya_buka else "Rata-rata Omzet Kalender"
    omzet_str = rupiah_singkat(float(basis_f["omset"].mean()))
    omzet_hari_str = f"{omzet_str}/hari" if " " in omzet_str else f"{omzet_str} /hari"

    render_kpi_row([
        (lbl_pakai, f"{angka_id(rata_pakai, 1)} potong/hari", kaki_pakai),
        (
            "Hari Teramai",
            f"{hari_ramai} ({angka_id(nilai_ramai, 0)} potong)",
            "Rata-rata pemakaian ayam/hari buka\nMinggu tutup rutin",
        ),
        ("Safety Stock Ayam", f"{ss_aktif} potong", kaki_ss),
        (
            lbl_omzet,
            omzet_hari_str,
            f"Rp{angka_id(par['rp_per_potong'], 0)}/potong\nAkurasi kalibrasi {angka_id(100 - par['mape'], 1)}%",
        ),
    ])

    n_bulan_terfilter = int(basis_f["dt"].dt.to_period("M").nunique())
    sub_basis = (
        "Rata-rata pemakaian ayam per hari toko buka (satuan potong)"
        if hanya_buka
        else "Rata-rata pemakaian ayam semua hari kalender termasuk hari tutup (satuan potong)"
    )

    with st.container(border=True, key="ss_card_tren_utama"):
        c_head, c_ctrl = st.columns([3, 2], vertical_alignment="center")
        with c_head:
            render_card_header(
                "Tren Pemakaian Ayam",
                "Rentang hingga 1 bulan, menampilkan rincian harian otomatis"
                if n_bulan_terfilter <= 1
                else sub_basis,
            )
        with c_ctrl:
            mode_tren = st.segmented_control(
                "Skala waktu grafik",
                options=["Bulanan", "Harian"],
                default="Bulanan",
                required=True,
                wrap=True,
                label_visibility="collapsed",
                key="mode_tren_utama",
            )

        tampilkan_harian = (mode_tren == "Harian") or (n_bulan_terfilter <= 1)

        if tampilkan_harian:
            daily_src = df_kal.sort_values("tanggal").reset_index(drop=True).copy()
            lintas_tahun = daily_src["tahun"].nunique() > 1
            fmt_tgl = "%d %b '%y" if lintas_tahun else "%d %b"
            daily_src["tgl_pendek"] = daily_src["dt"].dt.strftime(fmt_tgl).map(bulan_id)
            x_labels = daily_src["tgl_pendek"].tolist()
            y_vals = [round(float(v), 1) for v in daily_src["pemakaian_terfilter"].tolist()]

            # Tentukan jendela fokus awal bila deret harian panjang (> 45 hari) agar grafik tetap tajam dan mudah dibaca
            pakai_zoom = len(daily_src) > 45
            tgl_set = set(daily_src["tanggal"].astype(str))
            if (
                pakai_zoom
                and "2026-11-01" in tgl_set
                and "2026-11-30" in tgl_set
                and str(daily_src["tanggal"].max()) <= "2026-12-01"
                and not filter_meta["upload_active"]
            ):
                jendela_df = daily_src[
                    (daily_src["tanggal"] >= "2026-11-01") & (daily_src["tanggal"] <= "2026-11-30")
                ].copy()
                idx_start = int(jendela_df.index[0])
                idx_end = int(jendela_df.index[-1])
            elif pakai_zoom:
                jendela_df = daily_src.tail(31).copy()
                idx_start = int(jendela_df.index[0])
                idx_end = int(jendela_df.index[-1])
            else:
                jendela_df = daily_src.copy()
                idx_start = 0
                idx_end = max(0, len(daily_src) - 1)

            buka_jendela = jendela_df[jendela_df["is_buka"] == 1]
            basis_jendela = buka_jendela if hanya_buka else jendela_df
            rata_jendela = (
                round(float(basis_jendela["pemakaian_terfilter"].mean()), 1)
                if not basis_jendela.empty
                else 0.0
            )
            ss_target = float(ss_aktif)

            sunday_areas = []
            if len(daily_src) <= 120:
                for idx, row in enumerate(daily_src.itertuples()):
                    if int(row.is_buka) == 0:
                        sunday_areas.append([
                            {"xAxis": x_labels[idx], "itemStyle": {"color": "rgba(239, 236, 230, 0.85)"}},
                            {"xAxis": x_labels[idx]},
                        ])

            lbl_rata_harian = (
                f"Rata-rata ayam hari buka: {angka_id(rata_jendela, 0)} potong"
                if hanya_buka
                else f"Rata-rata ayam kalender: {angka_id(rata_jendela, 0)} potong"
            )

            spec_harian: dict[str, Any] = {
                "legend": echarts_legend(["Pemakaian Ayam Harian"]),
                "tooltip": echarts_tooltip("axis", "line"),
                "grid": {
                    "top": 42,
                    "right": 28,
                    "bottom": 42 if pakai_zoom else 26,
                    "left": 44,
                    "containLabel": True,
                },
                "xAxis": {
                    "type": "category",
                    "boundaryGap": False,
                    "data": x_labels,
                    "axisLine": {"lineStyle": {"color": C_BORDER}},
                    "axisTick": {"show": False},
                    "axisLabel": {"color": C_MUTED, "fontSize": 11, "hideOverlap": True},
                },
                "yAxis": {
                    "type": "value",
                    **nice_axis_scale(max([*y_vals, ss_target, 10.0]), 1.18),
                    "axisLabel": {"color": C_MUTED, "fontSize": 11},
                    "splitLine": {"lineStyle": {"color": C_GRID, "width": 1, "type": "dashed"}},
                },
                "series": [
                    {
                        "name": "Pemakaian Ayam Harian",
                        "type": "line",
                        "smooth": 0.22,
                        "symbol": "circle",
                        "symbolSize": 6,
                        "showSymbol": len(daily_src) <= 62,
                        "lineStyle": {"color": C_BLUE, "width": 2.5},
                        "itemStyle": {"color": C_BLUE, "borderColor": "#FFFFFF", "borderWidth": 2},
                        "areaStyle": {"color": echarts_blue_gradient(0.20, 0.01)},
                        "data": y_vals,
                        "markArea": {"silent": True, "data": sunday_areas},
                        "markPoint": {
                            "symbol": "roundRect",
                            "symbolSize": [84, 24],
                            "symbolOffset": [0, -18],
                            "itemStyle": {"color": C_INK},
                            "label": {"color": "#FFFFFF", "fontSize": 10.5, "fontWeight": "bold", "formatter": "{c} potong"},
                            "data": [{"type": "max", "name": "Puncak"}],
                        },
                        "markLine": {
                            "symbol": "none",
                            "silent": True,
                            "data": [
                                {
                                    "yAxis": rata_jendela,
                                    "lineStyle": {"color": C_INK, "type": "dashed", "width": 1.4},
                                    "label": {
                                        "formatter": lbl_rata_harian,
                                        "position": "insideEndTop",
                                        "distance": [0, 4],
                                        "color": C_INK,
                                        "backgroundColor": "rgba(255, 255, 255, 0.92)",
                                        "borderColor": "rgba(28, 25, 23, 0.10)",
                                        "borderWidth": 1,
                                        "padding": [2, 7],
                                        "borderRadius": 5,
                                        "fontSize": 10.5,
                                        "fontWeight": 600,
                                    },
                                },
                                {
                                    "yAxis": ss_target,
                                    "lineStyle": {"color": C_GREEN, "type": "dashed", "width": 1.7},
                                    "label": {
                                        "formatter": f"Safety stock: {int(ss_target)} potong",
                                        "position": "insideStartBottom",
                                        "distance": [0, 4],
                                        "color": C_GREEN,
                                        "backgroundColor": C_GREEN_BG,
                                        "borderColor": "rgba(21, 128, 61, 0.18)",
                                        "borderWidth": 1,
                                        "padding": [2, 7],
                                        "borderRadius": 5,
                                        "fontSize": 10.5,
                                        "fontWeight": 600,
                                    },
                                },
                            ],
                        },
                    }
                ],
            }
            if pakai_zoom:
                spec_harian["dataZoom"] = echarts_datazoom(idx_start, idx_end)

            mob_harian: dict[str, Any] = {
                "legend": {"top": 0, "left": 0, "textStyle": {"color": C_MUTED, "fontSize": 10.5}},
                "grid": {
                    "top": 42,
                    "right": 20,
                    "bottom": 40 if pakai_zoom else 22,
                    "left": 6,
                    "containLabel": True,
                },
                "xAxis": {"axisLabel": {"color": C_MUTED, "fontSize": 10, "hideOverlap": True}},
                "yAxis": {"axisLabel": {"color": C_MUTED, "fontSize": 10}},
            }
            if pakai_zoom:
                mob_dz = echarts_datazoom(idx_start, idx_end)
                mob_dz[1].update({"left": 18, "right": 18, "showDetail": False, "height": 14})
                mob_harian["dataZoom"] = mob_dz

            render_echart(
                spec_harian,
                height=355 if pakai_zoom else 345,
                key="ec_tren_harian_dinamis",
                alt="Grafik pemakaian ayam harian sesuai rentang tanggal dan musim kampus yang dipilih beserta garis rata-rata dan safety stock",
                mobile_max_width=480,
                mobile_option=mob_harian,
            )
            puncak_row = jendela_df.loc[jendela_df["pemakaian_terfilter"].idxmax()]
            tgl_awal_j = bulan_id(pd.to_datetime(jendela_df["tanggal"].iloc[0]).strftime("%d %b %Y"))
            tgl_akhir_j = bulan_id(pd.to_datetime(jendela_df["tanggal"].iloc[-1]).strftime("%d %b %Y"))
            tgl_puncak_j = bulan_id(pd.to_datetime(str(puncak_row["tanggal"])).strftime("%d %b %Y"))
            catatan_geser = "\nGeser bilah di bawah grafik untuk melihat tanggal lainnya." if pakai_zoom else ""
            render_temuan_box(
                "Temuan analisis",
                f"Selama {escape(tgl_awal_j)} sampai {escape(tgl_akhir_j)}{_catatan_filter_musim(filter_meta)}, "
                f"rata-rata pemakaian ayam {'per hari buka' if hanya_buka else 'per hari kalender'} tercatat {angka_id(rata_jendela, 1)} potong/hari.\n"
                f"Puncak pemakaian ayam mencapai {angka_id(float(puncak_row['pemakaian_terfilter']), 0)} potong pada "
                f"{escape(str(puncak_row['nama_hari']))}, {escape(tgl_puncak_j)}.\n"
                f"Jaga cadangan safety stock minimal {int(ss_target)} potong di kulkas.{catatan_geser}",
            )
        else:
            basis_f["bulan_tahun"] = basis_f["dt"].dt.to_period("M").dt.to_timestamp()
            m_chart = (
                basis_f.groupby("bulan_tahun", as_index=False)
                .agg(
                    rata_potong=("pemakaian_terfilter", "mean"),
                    rata_omzet=("omset", "mean"),
                    hari_buka=("is_buka", "sum"),
                )
                .sort_values("bulan_tahun")
            )
            m_chart["bulan_label"] = m_chart["bulan_tahun"].dt.strftime("%b %Y").map(bulan_id)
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
                        "formatter": "Jun '26: Gerbang tutup",
                        "position": "end",
                        "distance": 5,
                        "rotate": 0,
                        "color": "#B91C1C",
                        "backgroundColor": "#FEF2F2",
                        "borderColor": "#FECACA",
                        "borderWidth": 1,
                        "padding": [2, 6],
                        "borderRadius": 5,
                        "fontSize": 10,
                        "fontWeight": 600,
                    },
                })
                mark_areas_m.append([
                    {"xAxis": "Jun 2026", "itemStyle": {"color": "rgba(220, 38, 38, 0.04)"}},
                    {"xAxis": x_m[-1]},
                ])

            spec_bulanan: dict[str, Any] = {
                "legend": echarts_legend([
                    "Rata-rata Pemakaian Ayam Bulanan",
                    "Tren Pemakaian Ayam 3 Bulan",
                ]),
                "tooltip": echarts_tooltip("axis", "line"),
                "grid": {"top": 44, "right": 28, "bottom": 24, "left": 44, "containLabel": True},
                "xAxis": {
                    "type": "category",
                    "boundaryGap": False,
                    "data": x_m,
                    "axisLine": {"lineStyle": {"color": C_BORDER}},
                    "axisTick": {"show": False},
                    "axisLabel": {"color": C_MUTED, "fontSize": 11, "hideOverlap": True},
                },
                "yAxis": {
                    "type": "value",
                    **nice_axis_scale(max(y_m) if y_m else 10.0, 1.18),
                    "axisLabel": {"color": C_MUTED, "fontSize": 11},
                    "splitLine": {"lineStyle": {"color": C_GRID, "width": 1, "type": "dashed"}},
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
                            "itemStyle": {"color": C_BLUE_MID},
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
                height=345,
                key="ec_tren_bulanan",
                alt="Grafik tren rata-rata pemakaian ayam bulanan dan garis tren 3 bulan sesuai filter aktif",
                mobile_max_width=480,
                mobile_option={
                    "legend": {
                        "top": 0,
                        "left": 0,
                        "itemGap": 8,
                        "itemWidth": 12,
                        "textStyle": {"color": C_MUTED, "fontSize": 10.5},
                    },
                    "grid": {"top": 58, "right": 20, "bottom": 22, "left": 6, "containLabel": True},
                    "xAxis": {"axisLabel": {"color": C_MUTED, "fontSize": 10, "hideOverlap": True}},
                    "yAxis": {"axisLabel": {"color": C_MUTED, "fontSize": 10}},
                },
            )
            yr_means = basis_f.groupby("tahun")["pemakaian_terfilter"].mean().sort_index()
            basis_kata = "hari buka" if hanya_buka else "hari kalender"
            if len(yr_means) >= 2:
                parts_yr = [f"{angka_id(float(v), 1)} potong/hari ({int(yr)})" for yr, v in yr_means.items()]
                arah_kata = "turun" if float(yr_means.iloc[-1]) < float(yr_means.iloc[0]) else "berubah"
                rangkaian_yr = (
                    f"{arah_kata} dari {parts_yr[0]} menjadi {parts_yr[1]}"
                    if len(parts_yr) == 2
                    else f"{arah_kata} dari {parts_yr[0]} menjadi " + " dan ".join(parts_yr[1:])
                )
                ekor_kalimat = (
                    " setelah akses gerbang kampus di dekat outlet ditutup mulai Juni 2026."
                    if "Jun 2026" in x_m
                    else " pada rentang tanggal yang dipilih."
                )
                teks_temuan_tren = (
                    f"Rata-rata pemakaian ayam per {basis_kata}{_catatan_filter_musim(filter_meta)} {rangkaian_yr}{ekor_kalimat}"
                )
            else:
                yr_only = int(yr_means.index[0])
                val_only = float(yr_means.iloc[0])
                bln_puncak = m_chart.loc[m_chart["rata_potong"].idxmax()]
                teks_temuan_tren = (
                    f"Rata-rata pemakaian ayam ({basis_kata}) pada {yr_only}{_catatan_filter_musim(filter_meta)} tercatat "
                    f"{angka_id(val_only, 1)} potong/hari ({len(basis_f)} {basis_kata}).\n"
                    f"Puncak pemakaian ayam bulanan jatuh pada "
                    f"{escape(str(bln_puncak['bulan_label']))} ({angka_id(float(bln_puncak['rata_potong']), 1)} potong/hari)."
                )
            render_temuan_box("Temuan analisis", teks_temuan_tren)

        th_unik = sorted(df_kal["tahun"].astype(int).unique().tolist())
        lbl_th_exp = f"{th_unik[0]}-{th_unik[-1]}" if len(th_unik) > 1 else str(th_unik[0])
        with st.expander(f"Tabel rekap tahunan ({lbl_th_exp})"):
            tutup_per_th = (
                df_kal.groupby("tahun", as_index=False)
                .agg(hari_tutup=("is_buka", lambda s: int((s == 0).sum())))
            )
            yr_tbl = (
                basis_f.groupby("tahun", as_index=False)
                .agg(
                    hari_buka=("is_buka", "sum"),
                    rata_potong=("pemakaian_terfilter", "mean"),
                    total_potong=("pemakaian_terfilter", "sum"),
                    rata_omzet=("omset", "mean"),
                    total_omzet=("omset", "sum"),
                    total_struk=("jumlah_transaksi", "sum"),
                )
                .merge(tutup_per_th, on="tahun", how="left")
                .sort_values("tahun")
            )
            yr_tbl["hari_tutup"] = yr_tbl["hari_tutup"].fillna(0).astype(int)
            yr_tbl["setara_ekor_hari"] = (
                yr_tbl["rata_potong"] * porsi_karkas / POTONG_PER_EKOR_KARKAS
            ).round(1)
            yr_tbl["rata_potong"] = yr_tbl["rata_potong"].round(1)
            yr_tbl["total_potong"] = yr_tbl["total_potong"].round(0)
            yr_tbl["rata_omzet_juta"] = (yr_tbl["rata_omzet"] / 1_000_000).round(2)
            yr_tbl["total_omzet_miliar"] = (yr_tbl["total_omzet"] / 1_000_000_000).round(3)
            max_rata_yr = max(10.0, float(yr_tbl["rata_potong"].max()) * 1.1)

            yr_cols = [
                "tahun",
                "hari_buka",
                "hari_tutup",
                "rata_potong",
                *(["setara_ekor_hari"] if sel_potongan == LABEL_TOTAL else []),
                "total_potong",
                "rata_omzet_juta",
                "total_omzet_miliar",
                "total_struk",
            ]
            st.dataframe(
                yr_tbl[yr_cols],
                width="stretch",
                hide_index=True,
                alt="Tabel perbandingan pemakaian ayam dan omzet tahunan sesuai filter aktif",
                column_config={
                    "tahun": st.column_config.NumberColumn("Tahun", format="%d"),
                    "hari_buka": st.column_config.NumberColumn(
                        "Hari Buka",
                        format="%d hari",
                        help="Jumlah hari outlet melayani transaksi pada filter aktif.",
                    ),
                    "hari_tutup": st.column_config.NumberColumn(
                        "Hari Tutup",
                        format="%d hari",
                        help="Jumlah hari Minggu/libur operasional pada rentang tanggal & musim yang dipilih.",
                    ),
                    "rata_potong": st.column_config.ProgressColumn(
                        "Rata-rata / Hari",
                        format="%.1f potong",
                        min_value=0,
                        max_value=max_rata_yr,
                        help=f"Rata-rata pemakaian ayam per {'hari buka' if hanya_buka else 'hari kalender'}.",
                    ),
                    "setara_ekor_hari": st.column_config.NumberColumn(
                        "Setara Ekor",
                        format="~%.1f ekor",
                        help="Konversi porsi karkas (di luar Dada Lembut hasil fillet Menthok) ke paket Ayam Potong 9 (1 ekor karkas = 9 potong).",
                    ),
                    "total_potong": st.column_config.NumberColumn(
                        "Total Ayam",
                        format="%,.0f potong",
                    ),
                    "rata_omzet_juta": st.column_config.NumberColumn(
                        "Omzet / Hari",
                        format="Rp %.2f juta",
                        help=f"Rata-rata omzet per {'hari buka' if hanya_buka else 'hari kalender'}.",
                    ),
                    "total_omzet_miliar": st.column_config.NumberColumn(
                        "Total Omzet",
                        format="Rp %.3f miliar",
                    ),
                    "total_struk": st.column_config.NumberColumn(
                        "Total Struk",
                        format="%,d struk",
                    ),
                },
            )


def tab_pola(
    df_f: pd.DataFrame,
    df_daily: pd.DataFrame,
    df_stok: pd.DataFrame,
    ss_row: pd.Series,
    sel_potongan: str,
    par: dict[str, Any],
    filter_meta: dict[str, Any],
) -> None:
    hanya_buka = bool(filter_meta["hanya_buka"])
    df_kal = filter_meta["df_kalender_f"]
    prop = float(ss_row["proporsi_persen"]) / 100.0
    col_a, col_b = st.columns(2)

    dow_summary_tbl: pd.DataFrame | None = None
    acad_summary_tbl: pd.DataFrame | None = None

    with col_a:
        with st.container(border=True, height="stretch", key="ss_card_pola_hari"):
            render_card_header(
                "Pola Pemakaian Ayam per Hari",
                "Rata-rata pemakaian potong ayam per hari toko buka (Senin-Sabtu)\nOutlet tutup rutin setiap hari Minggu"
                if hanya_buka
                else "Rata-rata pemakaian potong ayam semua hari kalender termasuk hari libur/tutup",
            )
            teks_temuan_dow = (
                "Tidak ada data hari buka pada filter yang dipilih. Perluas rentang tanggal atau musim kampus di panel kiri."
            )
            if not df_f.empty:
                dow_df = (
                    df_f.groupby("nama_hari", as_index=False)
                    .agg(rata_potong=("pemakaian_terfilter", "mean"), jumlah_hari=("is_buka", "count"))
                    .set_index("nama_hari")
                    .reindex(DOW_ORDER)
                    .fillna(0)
                    .reset_index()
                )
                # Minggu adalah hari tutup rutin AGS (151 dari 152 Minggu tutup; 1 Minggu anomali 2024-09-01 dikunci ke 0 kecuali unggahan baru rutin buka Minggu)
                minggu_buka_n = int(((df_kal["nama_hari"] == "Minggu") & (df_kal["is_buka"] == 1)).sum())
                if minggu_buka_n <= 1:
                    dow_df.loc[dow_df["nama_hari"] == "Minggu", "rata_potong"] = 0.0
                    df_dow_basis = df_f[df_f["nama_hari"] != "Minggu"]
                else:
                    df_dow_basis = df_f
                dow_df["rata_potong"] = dow_df["rata_potong"].round(1)
                dow_df["jumlah_hari"] = dow_df["jumlah_hari"].astype(int)
                dow_summary_tbl = dow_df.copy()
                buka_dow = dow_df[dow_df["rata_potong"] > 0]
                # Gunakan rata-rata berbobot tingkat observasi harian (bukan rata-rata dari rata-rata 6 hari) agar selaras 100% dengan KPI Tab 1
                rata_buka_dow = (
                    round(float(df_dow_basis["pemakaian_terfilter"].mean()), 1)
                    if not df_dow_basis.empty
                    else 0.0
                )
                max_dow_val = max(10.0, float(dow_df["rata_potong"].max()))

                dow_plot = dow_df.iloc[::-1].reset_index(drop=True)
                y_dow_labels = dow_plot["nama_hari"].tolist()
                bar_items_dow = []
                right_dow_labels = []
                right_dow_mobile = []
                for r in dow_plot.itertuples():
                    val = float(r.rata_potong)
                    if val == 0:
                        warna = C_CLOSED
                        teks_kanan = "Tutup rutin" if str(r.nama_hari) == "Minggu" else "0 potong"
                        teks_hp = "Tutup" if str(r.nama_hari) == "Minggu" else "0"
                        tebal = 500
                        warna_teks = C_MUTED
                    elif val == max_dow_val:
                        warna = C_BLUE
                        teks_kanan = f"{angka_id(val, 0)} potong"
                        teks_hp = f"{angka_id(val, 0)}"
                        tebal = 700
                        warna_teks = C_INK
                    elif val >= rata_buka_dow:
                        warna = C_BLUE_SKY
                        teks_kanan = f"{angka_id(val, 0)} potong"
                        teks_hp = f"{angka_id(val, 0)}"
                        tebal = 600
                        warna_teks = C_INK
                    else:
                        warna = C_BLUE_PASTEL
                        teks_kanan = f"{angka_id(val, 0)} potong"
                        teks_hp = f"{angka_id(val, 0)}"
                        tebal = 600
                        warna_teks = C_INK
                    bar_items_dow.append({
                        "value": val,
                        "itemStyle": {"color": warna, "borderRadius": [0, 6, 6, 0]},
                    })
                    right_dow_labels.append({
                        "value": teks_kanan,
                        "textStyle": {"color": warna_teks, "fontWeight": tebal, "fontSize": 11.5},
                    })
                    right_dow_mobile.append({
                        "value": teks_hp,
                        "textStyle": {"color": warna_teks, "fontWeight": tebal, "fontSize": 10},
                    })

                spec_dow: dict[str, Any] = {
                    "tooltip": echarts_tooltip("axis", "shadow"),
                    "grid": {"top": 36, "right": 14, "bottom": 10, "left": 12, "containLabel": True},
                    "xAxis": {
                        "type": "value",
                        **nice_axis_scale(max_dow_val, 1.12),
                        "axisLabel": {"color": C_MUTED, "fontSize": 11},
                        "splitLine": {"lineStyle": {"color": C_GRID, "type": "dashed"}},
                    },
                    "yAxis": [
                        {
                            "type": "category",
                            "data": y_dow_labels,
                            "axisLine": {"show": False},
                            "axisTick": {"show": False},
                            "axisLabel": {"color": C_INK, "fontSize": 11.5},
                        },
                        {
                            "type": "category",
                            "position": "right",
                            "data": right_dow_labels,
                            "axisLine": {"show": False},
                            "axisTick": {"show": False},
                            "axisLabel": {"margin": 12},
                        },
                    ],
                    "series": [
                        {
                            "name": "Rata-rata Pemakaian Ayam (Potong/Hari)",
                            "type": "bar",
                            "barMaxWidth": 22,
                            "data": bar_items_dow,
                            "markLine": {
                                "symbol": "none",
                                "silent": True,
                                "data": [
                                    {
                                        "xAxis": rata_buka_dow,
                                        "lineStyle": {"color": C_INK, "type": "dashed", "width": 1.4},
                                        "label": {
                                            "formatter": f"Rata-rata: {angka_id(rata_buka_dow, 0)} potong",
                                            "position": "end",
                                            "distance": 6,
                                            "rotate": 0,
                                            "color": C_INK,
                                            "backgroundColor": "#F3F2EE",
                                            "borderColor": "rgba(28, 25, 23, 0.08)",
                                            "borderWidth": 1,
                                            "padding": [2, 7],
                                            "borderRadius": 5,
                                            "fontSize": 10.5,
                                            "fontWeight": 600,
                                        },
                                    }
                                ],
                            },
                        },
                        dummy_right_yaxis_series(len(y_dow_labels)),
                    ],
                }
                render_echart(
                    spec_dow,
                    height=305,
                    key="ec_pola_hari",
                    alt="Grafik batang horizontal rata-rata pemakaian ayam dari Senin sampai Minggu dengan garis patokan rata-rata",
                    mobile_max_width=395,
                    mobile_option={
                        "grid": {"top": 34, "right": 8, "bottom": 18, "left": 6, "containLabel": True},
                        "xAxis": {"axisLabel": {"color": C_MUTED, "fontSize": 10}},
                        "yAxis": [
                            {
                                "type": "category",
                                "data": y_dow_labels,
                                "axisLine": {"show": False},
                                "axisTick": {"show": False},
                                "axisLabel": {"color": C_INK, "fontSize": 10.5},
                            },
                            {
                                "type": "category",
                                "position": "right",
                                "data": right_dow_mobile,
                                "axisLine": {"show": False},
                                "axisTick": {"show": False},
                                "axisLabel": {"margin": 8},
                            },
                        ],
                    },
                )
                if not buka_dow.empty:
                    puncak_row = buka_dow.loc[buka_dow["rata_potong"].idxmax()]
                    landai_row = buka_dow.loc[buka_dow["rata_potong"].idxmin()]
                    cat_kalender = "" if hanya_buka else " (dihitung dari seluruh hari kalender termasuk hari libur)"
                    teks_temuan_dow = (
                        f"Pemakaian ayam paling ramai jatuh pada hari {escape(str(puncak_row['nama_hari']))} "
                        f"({angka_id(float(puncak_row['rata_potong']), 0)} potong/hari, di atas rata-rata pemakaian ayam "
                        f"{angka_id(rata_buka_dow, 0)} potong/hari).\n"
                        f"Pemakaian ayam paling sepi pada hari buka jatuh pada hari {escape(str(landai_row['nama_hari']))} "
                        f"({angka_id(float(landai_row['rata_potong']), 0)} potong/hari).\n"
                        f"Outlet AGS tutup rutin setiap hari Minggu"
                        f"{_catatan_filter_musim(filter_meta)}{cat_kalender}."
                    )
            render_temuan_box("Temuan analisis", teks_temuan_dow)

    with col_b:
        with st.container(border=True, height="stretch", key="ss_card_pola_kampus"):
            render_card_header(
                "Kebutuhan Ayam menurut Kalender Kampus",
                "Perbandingan rata-rata pemakaian ayam hari buka terhadap masa Kuliah Aktif (1,00x)",
            )
            open_acad = df_kal[df_kal["is_buka"] == 1]
            teks_temuan_acad = "Tidak ada hari toko buka pada rentang filter ini untuk membandingkan musim kampus."
            if not open_acad.empty:
                acad_keys = ["pkkmb_awal_gasal", "kuliah_aktif", "libur_semester", "ramadhan_lebaran"]
                acad_df = (
                    open_acad[open_acad["musim_kalender"].isin(acad_keys)]
                    .groupby("musim_kalender", as_index=False)
                    .agg(rata_potong=("pemakaian_terfilter", "mean"), hari_buka=("is_buka", "sum"))
                    .rename(columns={"musim_kalender": "periode_akademik"})
                )
                if not acad_df.empty:
                    acad_df["musim"] = acad_df["periode_akademik"].map(PERIODE_LABEL)
                    if "kuliah_aktif" in set(acad_df["periode_akademik"]):
                        patokan = float(
                            acad_df.loc[acad_df["periode_akademik"] == "kuliah_aktif", "rata_potong"].iloc[0]
                        )
                    else:
                        ref_ka = df_daily[
                            (df_daily["is_buka"] == 1)
                            & (df_daily["musim_kalender"] == "kuliah_aktif")
                            & (df_daily["tahun"].isin(filter_meta["sel_tahun"]))
                        ]
                        if ref_ka.empty:
                            ref_ka = df_daily[
                                (df_daily["is_buka"] == 1) & (df_daily["musim_kalender"] == "kuliah_aktif")
                            ]
                        patokan = (
                            float(ref_ka["pemakaian_ayam"].mean()) * prop
                            if not ref_ka.empty
                            else float(acad_df["rata_potong"].mean())
                        )
                    lbl_patokan = "Patokan 1,00x"

                    acad_df["skala"] = (acad_df["rata_potong"] / max(1e-6, patokan)).round(2)
                    acad_df["rata_potong"] = acad_df["rata_potong"].round(1)
                    acad_summary_tbl = acad_df.sort_values("rata_potong", ascending=False).copy()
                    skala_map = dict(zip(acad_df["periode_akademik"], acad_df["skala"]))
                    rata_map = dict(zip(acad_df["periode_akademik"], acad_df["rata_potong"]))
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
                                "borderRadius": [0, 6, 6, 0],
                            },
                        })
                        right_acad_labels.append(f"{angka_id(val, 0)} potong ({angka_id(sk, 2)}x)")

                    max_acad = max(float(acad_df["rata_potong"].max()), patokan)
                    spec_acad: dict[str, Any] = {
                        "tooltip": echarts_tooltip("axis", "shadow"),
                        "grid": {"top": 36, "right": 14, "bottom": 10, "left": 12, "containLabel": True},
                        "xAxis": {
                            "type": "value",
                            **nice_axis_scale(max_acad, 1.12),
                            "axisLabel": {"color": C_MUTED, "fontSize": 11},
                            "splitLine": {"lineStyle": {"color": C_GRID, "type": "dashed"}},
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
                                "barMaxWidth": 22,
                                "data": bar_acad_data,
                                "markLine": {
                                    "symbol": "none",
                                    "silent": True,
                                    "data": [
                                        {
                                            "xAxis": round(patokan, 1),
                                            "lineStyle": {"color": C_INK, "type": "dashed", "width": 1.4},
                                            "label": {
                                                "formatter": lbl_patokan,
                                                "position": "end",
                                                "distance": 6,
                                                "rotate": 0,
                                                "color": C_INK,
                                                "backgroundColor": "#F3F2EE",
                                                "borderColor": "rgba(28, 25, 23, 0.08)",
                                                "borderWidth": 1,
                                                "padding": [2, 7],
                                                "borderRadius": 5,
                                                "fontSize": 10.5,
                                                "fontWeight": 600,
                                            },
                                        }
                                    ],
                                },
                            },
                            dummy_right_yaxis_series(len(y_musim)),
                        ],
                    }
                    right_acad_mobile = [
                        f"{angka_id(float(r.rata_potong), 0)} ({angka_id(float(r.skala), 2)}x)"
                        for r in acad_df.itertuples()
                    ]
                    render_echart(
                        spec_acad,
                        height=305,
                        key="ec_pola_kampus",
                        alt="Grafik perbandingan kebutuhan ayam antar musim kalender akademik UNY sesuai filter aktif",
                        mobile_max_width=395,
                        mobile_option={
                            "grid": {"top": 34, "right": 8, "bottom": 18, "left": 6, "containLabel": True},
                            "xAxis": {"axisLabel": {"color": C_MUTED, "fontSize": 10}},
                            "yAxis": [
                                {
                                    "type": "category",
                                    "data": y_musim,
                                    "axisLine": {"show": False},
                                    "axisTick": {"show": False},
                                    "axisLabel": {
                                        "color": C_INK,
                                        "fontSize": 10.5,
                                        "width": 96,
                                        "overflow": "break",
                                        "lineHeight": 13,
                                    },
                                },
                                {
                                    "type": "category",
                                    "position": "right",
                                    "data": right_acad_mobile,
                                    "axisLine": {"show": False},
                                    "axisTick": {"show": False},
                                    "axisLabel": {"color": C_INK, "fontSize": 10, "fontWeight": 600, "margin": 8},
                                },
                            ],
                        },
                    )

                    # Susun narasi satu fakta satu baris hanya dari musim yang sedang aktif dan tampil di grafik
                    baris_acad = [
                        f"Rata-rata pemakaian ayam masa Kuliah Aktif tercatat {angka_id(patokan, 0)} potong/hari (patokan 1,00x){_catatan_filter_musim(filter_meta)}."
                    ]
                    if "pkkmb_awal_gasal" in skala_map:
                        baris_acad.append(
                            f"Kebutuhan ayam saat PKKMB &amp; Awal Kuliah naik menjadi {angka_id(float(skala_map['pkkmb_awal_gasal']), 2)}x "
                            f"({angka_id(float(rata_map['pkkmb_awal_gasal']), 0)} potong/hari)."
                        )
                    if "libur_semester" in skala_map:
                        baris_acad.append(
                            f"Kebutuhan ayam saat Libur Semester turun menjadi {angka_id(float(skala_map['libur_semester']), 2)}x "
                            f"({angka_id(float(rata_map['libur_semester']), 0)} potong/hari)."
                        )
                    if "ramadhan_lebaran" in skala_map:
                        baris_acad.append(
                            f"Kebutuhan ayam saat Ramadhan &amp; Lebaran turun menjadi {angka_id(float(skala_map['ramadhan_lebaran']), 2)}x "
                            f"({angka_id(float(rata_map['ramadhan_lebaran']), 0)} potong/hari)."
                        )

                    if len(baris_acad) > 1:
                        teks_temuan_acad = "\n".join(baris_acad)
                    else:
                        row_satu = acad_df.iloc[-1]
                        teks_temuan_acad = (
                            f"Rentang filter terpilih hanya mencakup masa {escape(str(row_satu['musim']))}.\n"
                            f"Rata-rata pemakaian ayam harian tercatat {angka_id(float(row_satu['rata_potong']), 0)} potong/hari "
                            f"({int(row_satu['hari_buka'])} hari buka){_catatan_filter_musim(filter_meta)}."
                        )
            render_temuan_box("Temuan analisis", teks_temuan_acad)

    with st.container(border=True, key="ss_card_shift"):
        nov_irisan = sorted(set(df_kal["tanggal"].astype(str)) & set(df_stok["tanggal"].astype(str)))
        pakai_irisan_nov = len(nov_irisan) > 0
        stok_shift_src = df_stok[df_stok["tanggal"].isin(nov_irisan)] if pakai_irisan_nov else df_stok

        s_all_clean = stok_shift_src[stok_shift_src["tanggal"] != OUTLIER_SHIFT1]
        if s_all_clean.empty:
            s_all_clean = stok_shift_src
        s_sub_clean = (
            s_all_clean
            if sel_potongan == LABEL_TOTAL
            else s_all_clean[s_all_clean["bahan"] == sel_potongan]
        )
        s1_val, s2_val = int(s_sub_clean["keluar_shift_1"].sum()), int(s_sub_clean["keluar_shift_2"].sum())
        tot_s = max(1, s1_val + s2_val)
        p1, p2 = round(s1_val / tot_s * 100, 1), round(s2_val / tot_s * 100, 1)
        n_hari_shift_buka = int(s_all_clean[s_all_clean["keluar_buku"] > 0]["tanggal"].nunique())
        stok_fisik_sub = (
            stok_shift_src
            if sel_potongan == LABEL_TOTAL
            else stok_shift_src[stok_shift_src["bahan"] == sel_potongan]
        )
        n_hari_fisik_buka = int(stok_shift_src[stok_shift_src["pemakaian_aktual_fisik"] > 0]["tanggal"].nunique())
        tot_fisik_sub = int(stok_fisik_sub["pemakaian_aktual_fisik"].sum())
        ada_outlier_3nov = (
            OUTLIER_SHIFT1 in set(stok_shift_src["tanggal"].astype(str))
            and len(stok_shift_src["tanggal"].unique()) > 1
        )

        jam_nota_fmt = str(par["jam_nota"]).replace(":", ".")
        render_card_header(
            "Porsi Pemakaian Ayam Shift Pagi vs Sore",
            (
                f"Shift 1 (pukul 08.00-15.00 WIB): {angka_id(p1, 1)}% ({angka_id(s1_val, 0)} potong)\n"
                f"Shift 2 (pukul 15.00-20.00 WIB): {angka_id(p2, 1)}% ({angka_id(s2_val, 0)} potong)\n"
                f"Basis rincian: {n_hari_shift_buka} hari buku bersih ({angka_id(s1_val + s2_val, 0)} potong)"
            ),
            right_meta=(
                "Kiriman pemasok tiba pukul 10.00-12.00 WIB\n"
                f"Median input nota pukul {jam_nota_fmt} WIB"
            ),
        )
        if not pakai_irisan_nov:
            render_scope_note(
                "Catatan cakupan: Rincian stok fisik ayam per shift mengacu pada buku dapur November 2026.\n"
                "Pencatatan stok ayam per shift baru dimulai Nov 2026 (di luar rentang tanggal filter aktif)."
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
                    "icon": "roundRect",
                    "itemWidth": 12,
                    "itemHeight": 8,
                    "itemGap": 14,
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
                            {"value": s1_val, "name": "Shift 1 (pukul 08.00-15.00 WIB)", "itemStyle": {"color": C_BLUE}},
                            {"value": s2_val, "name": "Shift 2 (pukul 15.00-20.00 WIB)", "itemStyle": {"color": C_BLUE_PASTEL}},
                        ],
                    }
                ],
            }
            render_echart(
                spec_donut,
                height=260,
                key="ec_shift_donut",
                alt=f"Diagram cincin proporsi pemakaian Shift 1 sebesar {angka_id(p1, 1)} persen dan Shift 2 sebesar {angka_id(p2, 1)} persen",
                mobile_max_width=345,
                mobile_option={
                    "title": {
                        "top": "36%",
                        "textStyle": {"fontSize": 21, "fontWeight": 700, "color": C_INK, "fontFamily": FONT_STACK},
                        "subtextStyle": {"fontSize": 10.5, "color": C_MUTED, "fontFamily": FONT_STACK},
                    },
                    "legend": {"bottom": 0, "left": "center", "textStyle": {"color": C_MUTED, "fontSize": 10.5}},
                    "series": [{"type": "pie", "radius": ["52%", "74%"], "center": ["50%", "45%"]}],
                },
            )

        with c_per_cut:
            cut_shift = (
                s_all_clean.groupby("bahan", as_index=False)
                .agg(s1=("keluar_shift_1", "sum"), s2=("keluar_shift_2", "sum"))
                .set_index("bahan")
                .reindex(list(reversed(ORDER_POTONGAN)))
                .fillna(0)
                .reset_index()
            )
            max_cut_tot = max(10.0, float((cut_shift["s1"] + cut_shift["s2"]).max()))
            s1_items = []
            s2_items = []
            for r in cut_shift.itertuples():
                aktif = sel_potongan in (LABEL_TOTAL, str(r.bahan))
                s1_items.append({
                    "value": int(r.s1),
                    "itemStyle": {
                        "color": C_BLUE if aktif else "rgba(234, 88, 12, 0.30)",
                        "borderRadius": [0, 0, 0, 0],
                    },
                })
                s2_items.append({
                    "value": int(r.s2),
                    "itemStyle": {
                        "color": C_BLUE_PASTEL if aktif else "rgba(254, 215, 170, 0.45)",
                        "borderRadius": [0, 6, 6, 0],
                    },
                })

            spec_cut_shift: dict[str, Any] = {
                "tooltip": echarts_tooltip("axis", "shadow"),
                "legend": echarts_legend(["Shift 1 (pukul 08.00-15.00 WIB)", "Shift 2 (pukul 15.00-20.00 WIB)"]),
                "grid": {"top": 34, "right": 18, "bottom": 10, "left": 10, "containLabel": True},
                "xAxis": {
                    "type": "value",
                    **nice_axis_scale(max_cut_tot, 1.08),
                    "axisLabel": {"color": C_MUTED, "fontSize": 11},
                    "splitLine": {"lineStyle": {"color": C_GRID, "type": "dashed"}},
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
                        "name": "Shift 1 (pukul 08.00-15.00 WIB)",
                        "type": "bar",
                        "stack": "total",
                        "barMaxWidth": 20,
                        "itemStyle": {"color": C_BLUE},
                        "data": s1_items,
                    },
                    {
                        "name": "Shift 2 (pukul 15.00-20.00 WIB)",
                        "type": "bar",
                        "stack": "total",
                        "barMaxWidth": 20,
                        "itemStyle": {"color": C_BLUE_PASTEL},
                        "data": s2_items,
                    },
                ],
            }
            render_echart(
                spec_cut_shift,
                height=260,
                key="ec_shift_per_potongan",
                alt="Grafik batang bertumpuk pemakaian Shift 1 dan Shift 2 untuk enam potongan ayam",
                mobile_max_width=395,
                mobile_option={
                    "legend": {"top": 0, "left": 0, "itemGap": 8, "textStyle": {"color": C_MUTED, "fontSize": 10}},
                    "grid": {"top": 48, "right": 12, "bottom": 18, "left": 6, "containLabel": True},
                    "xAxis": {"axisLabel": {"color": C_MUTED, "fontSize": 10}},
                    "yAxis": {"axisLabel": {"color": C_INK, "fontSize": 10.5}},
                },
            )

        rop_fokus = int(ss_row["rop_pagi_pra_supplier"])
        subjek_shift = "keenam potongan ayam" if sel_potongan == LABEL_TOTAL else f"ayam bagian {escape(sel_potongan)}"
        ket_basis_shift = (
            f"Angka per shift dihitung dari buku keluar dapur pada {n_hari_shift_buka} hari buka bersih November 2026 "
            f"(total {angka_id(s1_val + s2_val, 0)} potong, tanpa <em>outlier</em> salah tulis Shift 1 tanggal 3 November), "
            f"sedangkan total pemakaian fisik pada {n_hari_fisik_buka} hari buka tercatat {angka_id(tot_fisik_sub, 0)} potong."
            if ada_outlier_3nov
            else f"Angka per shift dihitung dari buku keluar dapur pada {n_hari_shift_buka} hari buka terpilih "
            f"(total {angka_id(s1_val + s2_val, 0)} potong buku keluar dibanding {angka_id(tot_fisik_sub, 0)} potong pemakaian fisik)."
        )
        render_temuan_box(
            "Temuan analisis",
            f"Sebanyak {angka_id(p1, 1)}% pemakaian {subjek_shift} habis pada Shift 1 (pukul 08.00-15.00 WIB) "
            f"dan {angka_id(p2, 1)}% habis pada Shift 2 (pukul 15.00-20.00 WIB).\n"
            f"Kiriman pemasok tiba pukul 10.00-12.00 WIB sehingga dapur AGS perlu menyiapkan ROP pagi sekitar {rop_fokus} potong sejak buka pukul 08.00 WIB.\n"
            f"{ket_basis_shift}",
        )

        if dow_summary_tbl is not None or acad_summary_tbl is not None:
            with st.expander("Tabel pola pemakaian ayam per hari & musim kampus"):
                t_col1, t_col2 = st.columns(2)
                if dow_summary_tbl is not None:
                    with t_col1:
                        st.dataframe(
                            dow_summary_tbl[["nama_hari", "jumlah_hari", "rata_potong"]],
                            width="stretch",
                            hide_index=True,
                            alt="Tabel rata-rata pemakaian ayam per hari dari Senin sampai Minggu",
                            column_config={
                                "nama_hari": st.column_config.TextColumn("Hari"),
                                "jumlah_hari": st.column_config.NumberColumn("Jumlah Hari", format="%d hari"),
                                "rata_potong": st.column_config.NumberColumn("Rata-rata / Hari", format="%.1f potong"),
                            },
                        )
                if acad_summary_tbl is not None:
                    with t_col2:
                        st.dataframe(
                            acad_summary_tbl[["musim", "hari_buka", "rata_potong", "skala"]],
                            width="stretch",
                            hide_index=True,
                            alt="Tabel rata-rata pemakaian ayam dan rasio skala per musim kalender akademik UNY",
                            column_config={
                                "musim": st.column_config.TextColumn("Musim Kampus"),
                                "hari_buka": st.column_config.NumberColumn("Hari Buka", format="%d hari"),
                                "rata_potong": st.column_config.NumberColumn("Rata-rata / Hari", format="%.1f potong"),
                                "skala": st.column_config.NumberColumn(
                                    "Skala",
                                    format="%.2fx",
                                    help="Rasio rata-rata pemakaian ayam harian terhadap patokan Kuliah Aktif (1,00x).",
                                ),
                            },
                        )


def tab_audit(
    df_stok: pd.DataFrame,
    sel_potongan: str,
    par: dict[str, Any],
    filter_meta: dict[str, Any],
) -> None:
    df_kal = filter_meta["df_kalender_f"]
    nov_irisan = sorted(set(df_kal["tanggal"].astype(str)) & set(df_stok["tanggal"].astype(str)))
    pakai_irisan_nov = len(nov_irisan) > 0
    stok_window = df_stok[df_stok["tanggal"].isin(nov_irisan)].copy() if pakai_irisan_nov else df_stok.copy()
    is_full_nov = len(set(stok_window["tanggal"].astype(str))) == len(set(df_stok["tanggal"].astype(str)))

    if not pakai_irisan_nov:
        render_scope_note(
            "Catatan cakupan: Audit stok fisik 6 potongan ayam &amp; <em>stock opname</em> di bawah mengacu pada laporan buku dapur 1-30 November 2026.\n"
            "Catatan stok ayam harian per potongan baru tersedia pada Nov 2026 (di luar rentang tanggal filter aktif)."
        )

    lbl_cakupan_nov = (
        "Nov 2026"
        if is_full_nov
        else f"{len(set(stok_window['tanggal']))} hari terfilter di Nov 2026"
    )
    total_window = int(stok_window["pemakaian_aktual_fisik"].sum())

    col1, col2 = st.columns(2)

    with col1:
        with st.container(border=True, height="stretch", key="ss_card_komposisi"):
            render_card_header(
                "Komposisi Potongan Ayam vs Paket Pemasok",
                f"Total {angka_id(total_window, 0)} potong ayam ({lbl_cakupan_nov}) dibanding rasio Ayam Potong 9 (2:2:2:2:1)",
            )
            part_df = (
                stok_window.groupby("bahan", as_index=False)
                .agg(pemakaian_fisik=("pemakaian_aktual_fisik", "sum"))
                .set_index("bahan")
                .reindex(ORDER_POTONGAN)
                .fillna(0)
                .reset_index()
            )
            total_karkas = float(part_df.loc[part_df["bahan"].isin(POTONGAN_KARKAS), "pemakaian_fisik"].sum())
            ekor_setara = round(total_karkas / POTONG_PER_EKOR_KARKAS)
            dl_aktual = int(part_df.loc[part_df["bahan"] == "Dada Lembut", "pemakaian_fisik"].iloc[0])
            batch_dl = round(dl_aktual / POTONG_PER_BATCH_DADA_LEMBUT)

            jatah_paket = []
            for b in part_df["bahan"]:
                if b == "Menthok":
                    jatah_paket.append(int(ekor_setara * 1))
                elif b == "Dada Lembut":
                    jatah_paket.append(int(batch_dl * POTONG_PER_BATCH_DADA_LEMBUT))
                else:
                    jatah_paket.append(int(ekor_setara * 2))
            part_df["jatah_standar"] = jatah_paket
            tot_part_sum = max(1.0, float(part_df["pemakaian_fisik"].sum()))
            part_df["persen"] = (part_df["pemakaian_fisik"] / tot_part_sum * 100).round(1)
            part_plot = part_df.iloc[::-1].reset_index(drop=True)

            max_part = max(10.0, float(max(part_plot["pemakaian_fisik"].max(), part_plot["jatah_standar"].max())))
            right_part_labels = [
                f"{angka_id(float(r.pemakaian_fisik), 0)} potong ({angka_id(float(r.persen), 1)}%)"
                for r in part_plot.itertuples()
            ]
            aktual_bar_items = []
            for r in part_plot.itertuples():
                aktif = sel_potongan in (LABEL_TOTAL, str(r.bahan))
                aktual_bar_items.append({
                    "value": int(r.pemakaian_fisik),
                    "itemStyle": {
                        "color": C_BLUE if aktif else "rgba(234, 88, 12, 0.32)",
                        "borderRadius": [0, 6, 6, 0],
                    },
                })

            lbl_leg_aktual = "Pemakaian Ayam Aktual"
            lbl_leg_paket = f"Paket Standar ({ekor_setara} ekor + {batch_dl} batch fillet)"
            spec_part: dict[str, Any] = {
                "tooltip": echarts_tooltip("axis", "shadow"),
                "legend": echarts_legend([lbl_leg_aktual, lbl_leg_paket]),
                "grid": {"top": 40, "right": 14, "bottom": 10, "left": 10, "containLabel": True},
                "xAxis": {
                    "type": "value",
                    **nice_axis_scale(max_part, 1.08),
                    "axisLabel": {"color": C_MUTED, "fontSize": 11},
                    "splitLine": {"lineStyle": {"color": C_GRID, "type": "dashed"}},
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
                        "name": lbl_leg_aktual,
                        "type": "bar",
                        "barMaxWidth": 12,
                        "barGap": "24%",
                        "itemStyle": {"color": C_BLUE},
                        "data": aktual_bar_items,
                    },
                    {
                        "name": lbl_leg_paket,
                        "type": "bar",
                        "barMaxWidth": 12,
                        "itemStyle": {"color": C_SLATE_LIGHT, "borderRadius": [0, 6, 6, 0]},
                        "data": [int(v) for v in part_plot["jatah_standar"].tolist()],
                    },
                    dummy_right_yaxis_series(len(part_plot)),
                ],
            }
            right_part_mobile = [
                f"{angka_id(float(r.pemakaian_fisik), 0)} ({angka_id(float(r.persen), 1)}%)"
                for r in part_plot.itertuples()
            ]
            render_echart(
                spec_part,
                height=320,
                key="ec_komposisi_paket",
                alt="Grafik perbandingan pemakaian aktual enam potongan ayam dengan isi paket standar pemasok",
                mobile_max_width=395,
                mobile_option={
                    "legend": {
                        "top": 0,
                        "left": 0,
                        "itemGap": 6,
                        "itemWidth": 11,
                        "itemHeight": 8,
                        "textStyle": {"color": C_MUTED, "fontSize": 10},
                    },
                    "grid": {"top": 54, "right": 8, "bottom": 18, "left": 6, "containLabel": True},
                    "xAxis": {"axisLabel": {"color": C_MUTED, "fontSize": 10}},
                    "yAxis": [
                        {
                            "type": "category",
                            "data": part_plot["bahan"].tolist(),
                            "axisLine": {"show": False},
                            "axisTick": {"show": False},
                            "axisLabel": {"color": C_INK, "fontSize": 10.5},
                        },
                        {
                            "type": "category",
                            "position": "right",
                            "data": right_part_mobile,
                            "axisLine": {"show": False},
                            "axisTick": {"show": False},
                            "axisLabel": {"color": C_INK, "fontSize": 10, "fontWeight": 600, "margin": 8},
                        },
                    ],
                },
            )
            sorotan_pot = ""
            if sel_potongan != LABEL_TOTAL:
                row_pot = part_df[part_df["bahan"] == sel_potongan].iloc[0]
                sel_jatah = int(row_pot["pemakaian_fisik"]) - int(row_pot["jatah_standar"])
                sorotan_pot = (
                    f"\nPotongan ayam {escape(sel_potongan)} terpakai {angka_id(float(row_pot['pemakaian_fisik']), 0)} potong "
                    f"({angka_id(float(row_pot['persen']), 1)}%), berselisih {sel_jatah:+d} potong dari takaran paket pemasok."
                )
            menthok_fillet = round(dl_aktual / 2)
            porsi_jual_bersih = max(0, total_window - menthok_fillet)
            render_temuan_box(
                "Temuan analisis",
                f"Pemakaian lima potongan karkas ayam ({angka_id(total_karkas, 0)} potong) cocok dengan pasokan "
                f"{ekor_setara} ekor AYAM POTONG 9 SARJANA BEKU (1 ekor karkas = 9 potong, rasio 2:2:2:2:1).\n"
                f"Potongan Dada Lembut ({dl_aktual} potong = {batch_dl} batch fillet) diolah sendiri di dapur AGS dengan mem-<em>fillet</em> "
                f"{menthok_fillet} potong Menthok (Dada Lembut = 20 potong per batch fillet dari 10 potong Menthok).\n"
                f"Total pergerakan keluar 6 buku sebesar {angka_id(total_window, 0)} potong setara {angka_id(porsi_jual_bersih, 0)} porsi ayam siap jual bersih.{sorotan_pot}",
            )

    with col2:
        with st.container(border=True, height="stretch", key="ss_card_selisih_so"):
            sub_fokus_so = "Semua Potongan Ayam" if sel_potongan == LABEL_TOTAL else sel_potongan
            render_card_header(
                "Audit Selisih Stok Ayam: Buku Dapur vs Stock Opname",
                (
                    f"Cakupan: {sub_fokus_so} ({lbl_cakupan_nov})\n"
                    "Zona hijau menandai batas toleransi selisih stok wajar (±6 potong)\n"
                    "Batang merah menandai hari dengan anomali pencatatan buku atau spreadsheet"
                ),
            )
            stok_sub = (
                stok_window
                if sel_potongan == LABEL_TOTAL
                else stok_window[stok_window["bahan"] == sel_potongan]
            )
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
            ambang_callout_pos = 20 if sel_potongan == LABEL_TOTAL else 8
            ambang_callout_neg = -15 if sel_potongan == LABEL_TOTAL else -8
            last_pos_idx = -10
            last_neg_idx = -10
            for idx, r in enumerate(so_daily.itertuples()):
                v = float(r.selisih_so)
                is_anom = bool(r.ada_flag) or abs(v) >= (15 if sel_potongan == LABEL_TOTAL else 7)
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
                if v >= ambang_callout_pos and (idx - last_pos_idx >= 2):
                    callouts_so.append({
                        "coord": [str(r.tgl_pendek), v],
                        "value": f"+{int(v)}",
                        "symbolOffset": [0, -14],
                    })
                    last_pos_idx = idx
                elif v <= ambang_callout_neg and (idx - last_neg_idx >= 2):
                    callouts_so.append({
                        "coord": [str(r.tgl_pendek), v],
                        "value": f"{int(v)}",
                        "symbolOffset": [0, 14],
                    })
                    last_neg_idx = idx

            max_pos_so = max(15.0, float(so_daily["selisih_so"].max()) if not so_daily.empty else 15.0)
            min_neg_so = min(-10.0, float(so_daily["selisih_so"].min()) if not so_daily.empty else -10.0)
            scale_so = nice_axis_scale(max_pos_so, 1.22)
            step_so = scale_so["interval"]
            ymin_so = -int(np.ceil(abs(min_neg_so) * 1.45 / step_so) * step_so)

            spec_so: dict[str, Any] = {
                "tooltip": echarts_tooltip("axis", "shadow"),
                "grid": {"top": 36, "right": 18, "bottom": 16, "left": 42, "containLabel": True},
                "xAxis": {
                    "type": "category",
                    "data": x_so,
                    "axisLine": {"lineStyle": {"color": C_BORDER}},
                    "axisTick": {"show": False},
                    "axisLabel": {"color": C_MUTED, "fontSize": 11, "interval": 3, "rotate": 0},
                },
                "yAxis": {
                    "type": "value",
                    "min": ymin_so,
                    "max": scale_so["max"],
                    "interval": step_so,
                    "axisLabel": {"color": C_MUTED, "fontSize": 11},
                    "splitLine": {"lineStyle": {"color": C_GRID, "type": "dashed"}},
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
                                        "itemStyle": {"color": "rgba(30, 126, 52, 0.09)"},
                                        "label": {"show": False},
                                    },
                                    {"yAxis": 6},
                                ]
                            ],
                        },
                        "markPoint": {
                            "symbol": "roundRect",
                            "symbolSize": [42, 20],
                            "itemStyle": {"color": "#B91C1C"},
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
                alt="Grafik selisih stock opname harian beserta zona toleransi wajar",
                mobile_max_width=395,
                mobile_option={
                    "grid": {"top": 32, "right": 12, "bottom": 18, "left": 6, "containLabel": True},
                    "xAxis": {"axisLabel": {"color": C_MUTED, "fontSize": 10, "interval": 4, "rotate": 0}},
                    "yAxis": {"axisLabel": {"color": C_MUTED, "fontSize": 10}},
                },
            )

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

            if sel_potongan == LABEL_TOTAL and is_full_nov:
                render_temuan_box(
                    "Temuan analisis",
                    "Selisih stok ayam pada SO sebesar +268 potong berasal dari 4 kejadian (2 di buku dapur &amp; 2 di rumus/sel spreadsheet).\n"
                    "Kejadian buku dapur meliputi salah tulis ayam keluar Shift 1 pada 3 Nov (+171 potong) serta catatan keluar Dada Lembut tanpa catatan stok masuk pada 23 Nov (+20 potong).\n"
                    "Kejadian spreadsheet meliputi kolom fisik SO Dada Lembut kosong pada 14-16 Nov (-20/+20 potong) serta rumus Stok Awal ayam yang bergeser ke H-2 pada 26-29 Nov (+67 potong bersih).\n"
                    "Sisanya sebesar +10 potong merupakan selisih pencatatan harian wajar.",
                )
            else:
                tot_selisih_sub = int(round(float(so_daily["selisih_so"].sum()))) if not so_daily.empty else 0
                hari_selisih_sub = int((so_daily["selisih_so"] != 0).sum()) if not so_daily.empty else 0
                jenis_anom = [ANOMALI_LABEL.get(str(k), str(k)).split(":")[0] for k in anom["flag_anomali"].unique()]
                rincian_anom = (
                    f"Terdapat {len(anom)} baris dikoreksi ({', '.join(sorted(set(jenis_anom)))})."
                    if not anom.empty
                    else "Seluruh baris berada dalam batas pencatatan normal."
                )
                render_temuan_box(
                    "Temuan analisis",
                    f"Pada potongan ayam {escape(sub_fokus_so)} ({escape(lbl_cakupan_nov)}), total selisih stok ayam pada SO tercatat "
                    f"{tot_selisih_sub:+d} potong di {hari_selisih_sub} dari {len(so_daily)} hari hitung fisik.\n"
                    f"{rincian_anom}",
                )

    anom["penjelasan"] = anom["flag_anomali"].map(lambda k: ANOMALI_LABEL.get(k, k))
    with st.expander(f"Tabel {len(anom)} baris koreksi stok ayam ({lbl_cakupan_nov})"):
        st.dataframe(
            anom.drop(columns=["flag_anomali"]),
            width="stretch",
            hide_index=True,
            alt="Tabel rincian baris laporan stok ayam November 2026 yang memiliki selisih pencatatan stok ayam",
            column_config={
                "tanggal": st.column_config.TextColumn("Tanggal"),
                "bahan": st.column_config.TextColumn("Potongan"),
                "stok_awal_buku": st.column_config.NumberColumn(
                    "Awal Buku",
                    format="%d potong",
                    help="Stok awal ayam pagi yang tertulis di laporan stok asli.",
                ),
                "stok_awal_bersih": st.column_config.NumberColumn(
                    "Awal Nyata",
                    format="%d potong",
                    help="Stok awal ayam pagi sebenarnya sesuai hitung fisik malam sebelumnya.",
                ),
                "keluar_buku": st.column_config.NumberColumn(
                    "Keluar Buku",
                    format="%d potong",
                    help="Jumlah ayam keluar Shift 1 + Shift 2 yang tertulis di buku dapur.",
                ),
                "pemakaian_aktual_fisik": st.column_config.NumberColumn(
                    "Terpakai Nyata",
                    format="%d potong",
                    help="Pemakaian fisik ayam sebenarnya (stok awal ayam + masuk − sisa stok ayam malam).",
                ),
                "selisih_so_raw": st.column_config.NumberColumn(
                    "Selisih SO",
                    format="%+d potong",
                    help="Selisih antara hitung fisik stok ayam malam (Stock Opname) dan sisa stok di buku dapur.",
                ),
                "penjelasan": st.column_config.TextColumn("Penyebab Selisih"),
            },
        )


@st.fragment
def render_kalkulator_belanja(
    df_daily: pd.DataFrame,
    df_ss: pd.DataFrame,
    sel_potongan: str,
    par: dict[str, Any],
    filter_meta: dict[str, Any],
) -> None:
    """Kartu simulasi saran belanja harian yang tersinkron dengan pilihan potongan, musim, dan data terbaru."""
    with st.container(border=True, key="ss_card_kalkulator_w11"):
        render_card_header(
            "Simulasi Rekomendasi Jumlah Beli Ayam",
            "Hitung saran pesanan ayam besok dari perkiraan pemakaian ayam, safety stock ayam, dan sisa stok ayam hari ini (satuan potong)",
        )

        total = df_ss[df_ss["nama_bahan"] == LABEL_TOTAL].iloc[0]
        f_pkkmb, f_libur = float(total["faktor_pkkmb"]), float(total["faktor_libur_ramadhan"])
        lbl_normal = "Kuliah aktif normal (1,00x)"
        lbl_pkkmb = f"PKKMB / awal kuliah ({angka_id(f_pkkmb, 2)}x)"
        lbl_sepi = f"Libur semester / Ramadhan ({angka_id(f_libur, 2)}x)"
        pilihan_periode = {
            lbl_normal: 1.0,
            lbl_pkkmb: f_pkkmb,
            lbl_sepi: f_libur,
        }

        # Sinkronkan pilihan awal kalkulator setiap kali pengguna mengganti Bagian ayam atau Musim di sidebar
        if st.session_state.get("_prev_sidebar_pot") != sel_potongan:
            st.session_state["_prev_sidebar_pot"] = sel_potongan
            st.session_state["sim_b"] = sel_potongan

        sig_musim = tuple(sorted(filter_meta["sel_periode"]))
        if st.session_state.get("_prev_sidebar_musim") != sig_musim:
            st.session_state["_prev_sidebar_musim"] = sig_musim
            if set(sig_musim) == {"pkkmb_awal_gasal"}:
                st.session_state["sim_musim"] = lbl_pkkmb
            elif set(sig_musim).issubset({"libur_semester", "ramadhan_lebaran"}):
                st.session_state["sim_musim"] = lbl_sepi
            else:
                st.session_state["sim_musim"] = lbl_normal

        pilihan_hari_belanja = {
            "1 hari buka (besok saja)": 1,
            "2 hari buka sekaligus": 2,
            "3 hari buka sekaligus": 3,
        }

        k1, k2 = st.columns(2)
        sim_bahan = k1.selectbox("Bagian ayam", [LABEL_TOTAL, *ORDER_POTONGAN], key="sim_b")
        label_musim = k2.selectbox("Kondisi kampus besok", list(pilihan_periode), key="sim_musim")
        mult = pilihan_periode[label_musim]

        k3, k4 = st.columns(2)
        label_hari = k3.selectbox(
            "Belanja ayam untuk berapa hari?",
            list(pilihan_hari_belanja),
            key="sim_h",
            help="Pilih 1 hari untuk pesanan ayam harian normal, atau 2-3 hari sekaligus bila pemasok ayam akan libur.",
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
            "Pukul 20.00 WIB (Toko tutup)",
            "Pukul 16.00 WIB (Akhir Shift 1)",
        ]
        waktu_pilihan = st.segmented_control(
            "Waktu cek stok ayam",
            options=opsi_waktu,
            default=opsi_waktu[0],
            required=True,
            wrap=True,
            key="sim_waktu",
        )
        waktu_hitung = waktu_pilihan or opsi_waktu[0]

        sim_row = df_ss[df_ss["nama_bahan"] == sim_bahan].iloc[0]
        pred_harian = float(sim_row["rata_rata_harian"]) * mult
        pred_raw = round(pred_harian * sim_horizon, 2)
        pred_demand = math.ceil(pred_raw)
        ss_val = round(float(sim_row["safety_stock_rekomendasi"]) * mult)
        s2_map = par.get("porsi_shift2_per_bahan", {})
        s2_ratio = (
            float(par["porsi_shift2"])
            if sim_bahan == LABEL_TOTAL
            else float(s2_map.get(sim_bahan, par["porsi_shift2"]))
        )
        est_shift2 = round(pred_harian * s2_ratio) if "16.00" in waktu_hitung else 0
        stok_efektif = max(0, int(sim_sisa) - est_shift2)
        rekom_beli = max(0, math.ceil(pred_raw + ss_val - stok_efektif))

        # Ambil pembanding rata-rata 7 hari buka terakhir dari rentang data aktif termasuk unggahan baru
        df_kal = filter_meta["df_kalender_f"]
        open_ref = df_kal[df_kal["is_buka"] == 1].sort_values("tanggal")
        if open_ref.empty:
            open_ref = df_daily[df_daily["is_buka"] == 1].sort_values("tanggal")
        tail_7 = open_ref.tail(7)
        rata_7_buka = float(tail_7["pemakaian_ayam"].mean()) if not tail_7.empty else 0.0
        tgl_ref_7 = str(tail_7["tanggal"].iloc[-1]) if not tail_7.empty else "-"
        fallback_raw = round(rata_7_buka * float(sim_row["proporsi_persen"]) / 100.0 * sim_horizon, 2)
        rekom_fallback = max(0, math.ceil(fallback_raw + ss_val - stok_efektif))

        if sim_bahan == LABEL_TOTAL:
            porsi_dl = float(df_ss.loc[df_ss["nama_bahan"] == "Dada Lembut", "proporsi_persen"].iloc[0]) / 100.0
            beli_dl = round(rekom_beli * porsi_dl)
            beli_karkas = max(0, rekom_beli - beli_dl)
            ekor_pesan = round(beli_karkas / POTONG_PER_EKOR_KARKAS)
            batch_dl = round(beli_dl / POTONG_PER_BATCH_DADA_LEMBUT, 1)
            sub_terjemahan = (
                f"Setara pesanan ~{ekor_pesan} ekor Ayam Potong 9 ke pemasok (1 ekor karkas = 9 potong)\n"
                f"Siapkan ~{angka_id(batch_dl, 1)} batch fillet Dada Lembut di dapur (Dada Lembut = 20 potong per batch fillet)"
            )
        elif sim_bahan == "Dada Lembut":
            ekor_pesan = 0
            sub_terjemahan = (
                f"Diolah di dapur sekitar {angka_id(rekom_beli / POTONG_PER_BATCH_DADA_LEMBUT, 1)} batch fillet\n"
                "Dada Lembut = 20 potong per batch fillet (dari 10 potong Menthok)"
            )
        else:
            ekor_pesan = 0
            sub_terjemahan = (
                "Bagian dari paket Ayam Potong 9 (1 ekor karkas = 9 potong)\n"
                f"Pembanding rata-rata 7 hari buka (s.d. {tgl_ref_7}): {rekom_fallback} potong"
            )

        badge_cls = "ss-pill-amber" if stok_efektif < ss_val else "ss-pill-blue"
        badge_txt = "Stok Ayam di Bawah Batas Aman" if stok_efektif < ss_val else "Simulasi Saran Belanja Ayam"
        label_sisa = "Perkiraan Sisa Stok Ayam Malam" if est_shift2 > 0 else "Sisa Stok Ayam"
        sub_terjemahan_html = "<br/>".join(escape(ln.strip()) for ln in sub_terjemahan.splitlines() if ln.strip())

        st.html(
            f"""
            <div class="ss-order-hero">
              <div>
                <span class="{badge_cls}">{escape(badge_txt)}</span>
                <p style="font-size:13px; font-weight:500; color:#6E6E73; margin:12px 0 0 0;">Saran Beli Ayam ({sim_horizon} Hari Ke Depan)</p>
                <p class="ss-order-big">{angka_id(rekom_beli, 0)}<span class="ss-order-unit">potong</span></p>
                <p style="font-size:12.5px; color:#6E6E73; line-height:18.5px; margin:0;">{sub_terjemahan_html}</p>
              </div>
              <div class="ss-formula-strip" aria-label="Rincian rumus rekomendasi jumlah beli ayam">
                <div class="ss-formula-step">
                  <span class="ss-formula-lbl">Perkiraan Pemakaian Ayam</span>
                  <span class="ss-formula-num">{angka_id(pred_demand, 0)} potong</span>
                </div>
                <span class="ss-formula-op">+</span>
                <div class="ss-formula-step">
                  <span class="ss-formula-lbl"><span class="ss-formula-op-inline">+ </span>Safety Stock Ayam</span>
                  <span class="ss-formula-num">{angka_id(ss_val, 0)} potong</span>
                </div>
                <span class="ss-formula-op">−</span>
                <div class="ss-formula-step">
                  <span class="ss-formula-lbl"><span class="ss-formula-op-inline">− </span>{escape(label_sisa)}</span>
                  <span class="ss-formula-num">{angka_id(stok_efektif, 0)} potong</span>
                </div>
                <span class="ss-formula-op">=</span>
                <div class="ss-formula-step ss-formula-step-highlight">
                  <span class="ss-formula-lbl"><span class="ss-formula-op-inline">= </span>Saran Beli Ayam</span>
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
                    Sisa stok ayam efektif malam ini ({stok_efektif} potong) berada di bawah safety stock ayam ({ss_val} potong).<br/>
                    Segera siapkan order ayam H+1 agar kiriman pemasok tiba besok pukul 10.00-12.00 WIB.
                  </p>
                </div>
                """
            )

        catatan_sore = (
            f"\nKarena sisa stok ayam dicek pukul 16.00 WIB ({sim_sisa} potong), perhitungan otomatis dikurangi perkiraan pemakaian ayam Shift 2 sore ini ({est_shift2} potong) sehingga sisa stok ayam malam diperkirakan {stok_efektif} potong."
            if est_shift2 > 0
            else ""
        )
        if sim_bahan == LABEL_TOTAL and rekom_beli > 0:
            ek_b = max(1, ekor_pesan)
            render_temuan_box(
                "Konversi pesanan pemasok",
                f"Jumlah beli ayam ini setara {ek_b} ekor AYAM POTONG 9 SARJANA BEKU ({ek_b * 9} potong karkas rasio 2:2:2:2:1, 1 ekor karkas = 9 potong).\n"
                f"Potongan Dada Lembut diolah di dapur AGS lewat <em>fillet</em> Menthok (Dada Lembut = 20 potong per batch fillet dari 10 potong Menthok).{escape(catatan_sore)}\n"
                "Order ayam H+1 dengan kiriman pemasok tiba pukul 10.00-12.00 WIB.\n"
                f"Sebagai pembanding, rata-rata pemakaian ayam 7 hari buka terakhir pada filter aktif (s.d. {escape(tgl_ref_7)}) menyarankan beli {rekom_fallback} potong.",
            )
        else:
            render_temuan_box(
                "Catatan perhitungan",
                f"Pembanding rata-rata pemakaian ayam 7 hari buka terakhir pada filter aktif (s.d. {escape(tgl_ref_7)}) menyarankan beli "
                f"{rekom_fallback} potong.{escape(catatan_sore)}\n"
                "Order ayam H+1 dengan kiriman pemasok tiba pukul 10.00-12.00 WIB.",
            )


def tab_safety_stock(
    df_daily: pd.DataFrame,
    df_ss: pd.DataFrame,
    ss_row: pd.Series,
    sel_potongan: str,
    par: dict[str, Any],
    filter_meta: dict[str, Any],
) -> None:
    render_kalkulator_belanja(df_daily, df_ss, sel_potongan, par, filter_meta)

    with st.container(border=True, key="ss_card_ss_perbandingan"):
        render_card_header(
            "Sisa Stok Ayam Malam vs Safety Stock & Stok Ayam Siap Pagi",
            "Perbandingan rata-rata sisa stok ayam malam (Nov 2026) terhadap batas stok tiap potongan ayam",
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
            aktif = sel_potongan in (LABEL_TOTAL, str(r.nama_bahan))
            if not aktif:
                warna_bar = "rgba(168, 162, 158, 0.14)"
                tepi_bar = C_SLATE_LIGHT
            elif sisa_v > rop_v:
                warna_bar = "rgba(234, 88, 12, 0.24)"
                tepi_bar = C_BLUE
            else:
                warna_bar = "rgba(22, 163, 74, 0.18)"
                tepi_bar = C_GREEN
            bar_sisa.append({
                "value": sisa_v,
                "itemStyle": {
                    "color": warna_bar,
                    "borderColor": tepi_bar,
                    "borderWidth": 1.6 if (sel_potongan == str(r.nama_bahan)) else 1.4,
                    "borderRadius": [0, 6, 6, 0],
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
            "legend": echarts_legend([
                "Sisa Stok Ayam Malam (Nov 2026)",
                "Safety Stock Ayam (Batas Minimum)",
                "Stok Ayam Siap Buka Pagi (Shift 1)",
            ]),
            "grid": {"top": 38, "right": 14, "bottom": 10, "left": 12, "containLabel": True},
            "xAxis": {
                "type": "value",
                **nice_axis_scale(max_ss_x, 1.08),
                "axisLabel": {"color": C_MUTED, "fontSize": 11},
                "splitLine": {"lineStyle": {"color": C_GRID, "type": "dashed"}},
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
                    "name": "Sisa Stok Ayam Malam (Nov 2026)",
                    "type": "bar",
                    "barWidth": 20,
                    "z": 2,
                    "itemStyle": {"color": "rgba(234, 88, 12, 0.22)", "borderColor": C_BLUE, "borderWidth": 1.4},
                    "data": bar_sisa,
                },
                {
                    "name": "Safety Stock Ayam (Batas Minimum)",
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
        right_ss_mobile = [
            f"{angka_id(float(r.rata_rata_stok_akhir_nov2026), 1)} ({angka_id(float(r.rata_rata_stok_akhir_nov2026) / max(1.0, float(r.safety_stock_rekomendasi)), 1)}x)"
            for r in pot_rows.itertuples()
        ]
        render_echart(
            spec_bullet,
            height=360,
            key="ec_ss_bullet",
            alt="Grafik target safety stock, batas siap buka pagi, dan rata-rata sisa stok malam aktual untuk enam potongan ayam",
            mobile_max_width=480,
            mobile_option={
                "legend": {
                    "top": 0,
                    "left": 0,
                    "itemGap": 5,
                    "itemWidth": 11,
                    "itemHeight": 9,
                    "textStyle": {"color": C_MUTED, "fontSize": 10},
                },
                "grid": {"top": 74, "right": 6, "bottom": 18, "left": 6, "containLabel": True},
                "xAxis": {"axisLabel": {"color": C_MUTED, "fontSize": 10}},
                "yAxis": [
                    {
                        "type": "category",
                        "data": y_cuts,
                        "axisLine": {"show": False},
                        "axisTick": {"show": False},
                        "axisLabel": {"color": C_INK, "fontSize": 10.5},
                    },
                    {
                        "type": "category",
                        "position": "right",
                        "data": right_ss_mobile,
                        "axisLine": {"show": False},
                        "axisTick": {"show": False},
                        "axisLabel": {"color": C_INK, "fontSize": 10, "fontWeight": 600, "margin": 8},
                    },
                ],
            },
        )
        if sel_potongan == LABEL_TOTAL:
            sisa_t = float(ss_row["rata_rata_stok_akhir_nov2026"])
            ss_t = int(ss_row["safety_stock_rekomendasi"])
            ss_stat_t = int(ss_row["safety_stock_statistik"])
            std_t = float(ss_row["std_deviasi_harian"])
            lt_t = float(ss_row["lead_time_hari"])
            rop_t = int(ss_row["rop_pagi_pra_supplier"])
            rasio_t = sisa_t / max(1.0, float(ss_t))
            render_temuan_box(
                "Temuan analisis",
                f"Angka safety stock ayam {ss_t} potong berasal dari perhitungan statistik W3 pada 25 hari buka November 2026 "
                f"(service level 95%: 1,645 &times; simpangan baku pemakaian harian {angka_id(std_t, 2)} potong &times; &radic;{angka_id(lt_t, 0)} hari lead time = {ss_stat_t} potong, "
                f"dibulatkan ke atas ke kelipatan 10 menjadi {ss_t} potong).\n"
                f"Rata-rata sisa stok ayam malam di kulkas AGS mencapai {angka_id(sisa_t, 1)} potong ({angka_id(rasio_t, 2)}x safety stock ayam {ss_t} potong) "
                f"dan melebihi ROP siap buka pagi ({rop_t} potong).\n"
                "Stok ayam menumpuk karena order ayam H+1 selama ini masih dipatok rata 20-40 ekor ayam utuh tanpa melihat sisa stok ayam malam dan naik-turunnya penjualan.",
            )
        else:
            sisa_p = float(ss_row["rata_rata_stok_akhir_nov2026"])
            ss_p = int(ss_row["safety_stock_rekomendasi"])
            std_p = float(ss_row["std_deviasi_harian"])
            lt_p = float(ss_row["lead_time_hari"])
            rop_p = int(ss_row["rop_pagi_pra_supplier"])
            rasio_p = sisa_p / max(1.0, float(ss_p))
            posisi_txt = (
                f"melebihi ROP siap buka pagi ({rop_p} potong) karena potongan ini ikut terbawa pesanan paket ayam utuh harian"
                if sisa_p > rop_p
                else f"lebih rendah dari ROP siap buka pagi ({rop_p} potong) karena potongan ini baru di-<em>fillet</em> di dapur AGS sesuai kebutuhan harian"
            )
            render_temuan_box(
                "Temuan analisis",
                f"Safety stock potongan {escape(sel_potongan)} sebesar {ss_p} potong dihitung dari rumus W3 pada 25 hari buka November 2026 "
                f"(service level 95%: 1,645 &times; simpangan baku harian {angka_id(std_p, 2)} potong &times; &radic;{angka_id(lt_p, 0)} hari lead time, dibulatkan ke atas).\n"
                f"Rata-rata sisa stok malam potongan {escape(sel_potongan)} tercatat {angka_id(sisa_p, 1)} potong "
                f"({angka_id(rasio_p, 2)}x safety stock {ss_p} potong), {posisi_txt}.",
            )

        with st.expander("Tabel parameter safety stock ayam"):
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
                    "nama_bahan": st.column_config.TextColumn("Bagian Ayam"),
                    "proporsi_persen": st.column_config.ProgressColumn(
                        "Porsi",
                        format="%.1f%%",
                        min_value=0,
                        max_value=100,
                        help="Persentase pemakaian potongan ayam ini terhadap total toko.",
                    ),
                    "rata_rata_harian": st.column_config.NumberColumn(
                        "Rata-rata / Hari",
                        format="%.1f potong",
                        help="Rata-rata pemakaian ayam per hari buka pada November 2026.",
                    ),
                    "safety_stock_rekomendasi": st.column_config.NumberColumn(
                        "Safety Stock",
                        format="%d potong",
                        help="Batas minimum cadangan stok ayam di kulkas/freezer (service level 95%, H+1).",
                    ),
                    "rop_pagi_pra_supplier": st.column_config.NumberColumn(
                        "Siap Pagi",
                        format="%d potong",
                        help="Stok ayam siap buka pukul 08.00 WIB sebelum kurir pemasok tiba pukul 10.00-12.00 WIB.",
                    ),
                    "rata_rata_stok_akhir_nov2026": st.column_config.NumberColumn(
                        "Sisa Malam",
                        format="%.1f potong",
                        help="Rata-rata sisa stok ayam akhir malam sepanjang November 2026.",
                    ),
                },
            )


def tab_evaluasi(
    df_eval: pd.DataFrame,
    df_ss: pd.DataFrame,
    pred_df: pd.DataFrame,
    ss_row: pd.Series,
    sel_potongan: str,
) -> None:
    prop = float(ss_row["proporsi_persen"]) / 100.0
    porsi_karkas_eval = 1.0 - float(df_ss.loc[df_ss["nama_bahan"] == "Dada Lembut", "proporsi_persen"].iloc[0]) / 100.0

    def ambil_mae(segmen_prefix: str, kata_model: str) -> float:
        baris = df_eval[
            df_eval["segmen_evaluasi"].str.startswith(segmen_prefix)
            & df_eval["model"].str.contains(kata_model, regex=False)
        ]
        return float(baris["mae"].iloc[0]) * prop

    rf_test, bl_test = ambil_mae("test (", "Dengan Fitur"), ambil_mae("test (", "28 hari")
    rf_nov, bl_nov = ambil_mae("test_aktual", "Dengan Fitur"), ambil_mae("test_aktual", "28 hari")
    selisih_nov = bl_nov - rf_nov
    pct_hemat_nov = (selisih_nov / max(1e-6, bl_nov)) * 100.0

    kaki_nov = (
        f"Setara ~{angka_id(rf_nov * porsi_karkas_eval / POTONG_PER_EKOR_KARKAS, 1)} ekor/hari\nLebih akurat {angka_id(pct_hemat_nov, 1)}% dari baseline"
        if sel_potongan == LABEL_TOTAL
        else f"Porsi {sel_potongan} ({angka_id(float(ss_row['proporsi_persen']), 1)}%)\nLebih akurat {angka_id(pct_hemat_nov, 1)}% dari baseline"
    )

    render_kpi_row([
        ("MAE Prediksi Nov 2026 (Stok Dapur)", f"{angka_id(rf_nov, 2)} potong/hari", kaki_nov),
        (
            "MAE Prediksi Periode Uji (62 Hari)",
            f"{angka_id(rf_test, 2)} potong/hari",
            f"Lebih akurat dari rata-rata pemakaian ayam 4 minggu ({angka_id(bl_test, 2)} potong/hari)",
        ),
        (
            "Pembanding Manual Terdekat",
            f"{angka_id(bl_nov, 2)} potong/hari",
            "Rata-rata pemakaian ayam hari sama 4 minggu terakhir (Nov 2026)",
        ),
    ])

    seg_opts = [
        "test_aktual_nov2026 (30 hari)",
        "test (Okt-Des 2026, 62 hari)",
        "val (Jul-Sep 2026, 92 hari)",
    ]
    seg_opts = [s for s in seg_opts if s in set(df_eval["segmen_evaluasi"])]
    ket_pot_eval = (
        "Semua Potongan Ayam Toko"
        if sel_potongan == LABEL_TOTAL
        else f"Perkiraan Porsi Ayam {sel_potongan} ({angka_id(float(ss_row['proporsi_persen']), 1)}%)"
    )

    with st.container(border=True, key="ss_card_kurva_prediksi"):
        c_title, c_pick = st.columns([3, 2], vertical_alignment="center")
        with c_title:
            render_card_header(
                "Pemakaian Ayam Aktual vs Prediksi (Potong/Hari)",
                (
                    f"Cakupan: {ket_pot_eval}\n"
                    "Perbandingan pemakaian ayam harian sebenarnya dengan prediksi Random Forest + Kalender UNY"
                ),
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

        if sel_seg.startswith("test_aktual"):
            sub_p = pred_df[(pred_df["tanggal"] >= "2026-11-01") & (pred_df["tanggal"] <= "2026-11-30")].copy()
        elif sel_seg.startswith("test ("):
            sub_p = pred_df[pred_df["split_set"] == "test"].copy()
        else:
            sub_p = pred_df[pred_df["split_set"] == "val"].copy()

        sub_p["tgl_lbl"] = sub_p["dt"].dt.strftime("%d %b").map(bulan_id)
        x_p = sub_p["tgl_lbl"].tolist()
        y_act = [round(float(v) * prop, 1) for v in sub_p["pemakaian_ayam"].tolist()]
        y_rf = [round(float(v) * prop, 1) for v in sub_p["pred_rf_kalender"].tolist()]
        y_bl = [round(float(v) * prop, 1) for v in sub_p["baseline_dow_recent28"].tolist()]
        ss_aktif_eval = float(ss_row["safety_stock_rekomendasi"])

        tutup_p = []
        for idx, row in enumerate(sub_p.itertuples()):
            if int(row.is_buka) == 0:
                tutup_p.append([
                    {"xAxis": x_p[idx], "itemStyle": {"color": "rgba(239, 236, 230, 0.85)"}},
                    {"xAxis": x_p[idx]},
                ])
        max_kurva_y = max([*y_act, *y_rf, *y_bl, ss_aktif_eval, 10.0])

        spec_kurva: dict[str, Any] = {
            "legend": echarts_legend([
                "Pemakaian Ayam Aktual",
                "Prediksi AI + Kalender UNY",
                "Baseline Rata-rata 4 Minggu",
            ]),
            "tooltip": echarts_tooltip("axis", "line"),
            "grid": {"top": 42, "right": 26, "bottom": 28, "left": 44, "containLabel": True},
            "xAxis": {
                "type": "category",
                "boundaryGap": False,
                "data": x_p,
                "axisLine": {"lineStyle": {"color": C_BORDER}},
                "axisTick": {"show": False},
                "axisLabel": {"color": C_MUTED, "fontSize": 11, "hideOverlap": True},
            },
            "yAxis": {
                "type": "value",
                **nice_axis_scale(max_kurva_y, 1.15),
                "axisLabel": {"color": C_MUTED, "fontSize": 11},
                "splitLine": {"lineStyle": {"color": C_GRID, "type": "dashed"}},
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
                                "yAxis": ss_aktif_eval,
                                "lineStyle": {"color": C_GREEN, "type": "dashed", "width": 1.6},
                                "label": {
                                    "formatter": f"Safety stock: {int(ss_aktif_eval)} potong",
                                    "position": "insideStartBottom",
                                    "distance": [0, 4],
                                    "color": C_GREEN,
                                    "backgroundColor": C_GREEN_BG,
                                    "borderColor": "rgba(21, 128, 61, 0.18)",
                                    "borderWidth": 1,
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
                    "name": "Prediksi AI + Kalender UNY",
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
                    "name": "Baseline Rata-rata 4 Minggu",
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
            height=355,
            key="ec_kurva_aktual_vs_prediksi",
            alt="Grafik garis pemakaian ayam aktual harian dibandingkan prediksi AI dan batas safety stock",
            mobile_max_width=480,
            mobile_option={
                "legend": {
                    "top": 0,
                    "left": 0,
                    "itemGap": 5,
                    "itemWidth": 12,
                    "textStyle": {"color": C_MUTED, "fontSize": 10},
                },
                "grid": {"top": 74, "right": 12, "bottom": 22, "left": 6, "containLabel": True},
                "xAxis": {"axisLabel": {"color": C_MUTED, "fontSize": 10, "hideOverlap": True}},
                "yAxis": {"axisLabel": {"color": C_MUTED, "fontSize": 10}},
            },
        )
        render_temuan_box(
            "Temuan analisis",
            f"Pada periode {escape(SEGMEN_EVAL_LABEL.get(sel_seg, sel_seg))} ({escape(ket_pot_eval)}), "
            "prediksi pemakaian ayam dari Random Forest + Kalender UNY mampu mengikuti pola ramai di awal pekan serta jadwal tutup rutin hari Minggu tanpa menghasilkan angka prediksi negatif.",
        )

    with st.container(border=True, key="ss_card_eval_model"):
        render_card_header(
            f"Perbandingan Selisih Prediksi Pemakaian Ayam: {SEGMEN_EVAL_LABEL.get(sel_seg, sel_seg)}",
            (
                f"Cakupan: {ket_pot_eval}\n"
                "Rata-rata selisih prediksi pemakaian ayam harian (MAE) dan selisih hari lonjakan (RMSE) dalam potong/hari"
            ),
        )

        eval_sub = df_eval[df_eval["segmen_evaluasi"] == sel_seg].copy()
        eval_sub["mae"] = (eval_sub["mae"] * prop).round(2)
        eval_sub["rmse"] = (eval_sub["rmse"] * prop).round(2)
        eval_sub["nama_ramah"] = eval_sub["model"].map(lambda m: MODEL_RAMAH_LABEL.get(m, m))
        eval_sub["setara_ekor"] = (eval_sub["mae"] * porsi_karkas_eval / POTONG_PER_EKOR_KARKAS).round(1)
        eval_sub = eval_sub.sort_values("mae", ascending=False).reset_index(drop=True)
        min_mae_seg = float(eval_sub["mae"].min())

        y_models = eval_sub["nama_ramah"].tolist()
        mae_bars = []
        rmse_bars = []
        right_eval_labels = []
        for r in eval_sub.itertuples():
            mae_v = float(r.mae)
            rmse_v = float(r.rmse)
            ek_v = float(r.setara_ekor)
            is_lowest = abs(mae_v - min_mae_seg) < 1e-6
            mae_bars.append({
                "value": round(mae_v, 2),
                "itemStyle": {
                    "color": C_BLUE if is_lowest else C_SLATE,
                    "borderRadius": [0, 6, 6, 0],
                },
            })
            rmse_bars.append({
                "value": round(rmse_v, 2),
                "itemStyle": {
                    "color": C_BLUE_PASTEL if is_lowest else C_SLATE_LIGHT,
                    "borderRadius": [0, 5, 5, 0],
                },
            })
            teks_ek = f" (~{angka_id(ek_v, 1)} ekor)" if sel_potongan == LABEL_TOTAL else ""
            right_eval_labels.append({
                "value": f"Meleset {angka_id(mae_v, 2)} potong{teks_ek}",
                "textStyle": {
                    "color": C_BLUE_MID if is_lowest else C_INK,
                    "fontWeight": 700 if is_lowest else 500,
                    "fontSize": 11.5,
                },
            })
        max_err = max(5.0, float(max(eval_sub["mae"].max(), eval_sub["rmse"].max())))

        spec_eval: dict[str, Any] = {
            "tooltip": echarts_tooltip("axis", "shadow"),
            "legend": echarts_legend([
                "Rata-rata Selisih Prediksi Harian (MAE)",
                "Selisih Prediksi Hari Lonjakan (RMSE)",
            ]),
            "grid": {"top": 36, "right": 14, "bottom": 10, "left": 12, "containLabel": True},
            "xAxis": {
                "type": "value",
                **nice_axis_scale(max_err, 1.08),
                "axisLabel": {"color": C_MUTED, "fontSize": 11},
                "splitLine": {"lineStyle": {"color": C_GRID, "type": "dashed"}},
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
                    "name": "Rata-rata Selisih Prediksi Harian (MAE)",
                    "type": "bar",
                    "barWidth": 13,
                    "barGap": "26%",
                    "itemStyle": {"color": C_BLUE},
                    "data": mae_bars,
                },
                {
                    "name": "Selisih Prediksi Hari Lonjakan (RMSE)",
                    "type": "bar",
                    "barWidth": 8,
                    "itemStyle": {"color": C_BLUE_PASTEL},
                    "data": rmse_bars,
                },
                dummy_right_yaxis_series(len(y_models)),
            ],
        }
        right_eval_mobile = []
        for r in eval_sub.itertuples():
            mae_m = float(r.mae)
            is_lowest_m = abs(mae_m - min_mae_seg) < 1e-6
            teks_m = (
                f"{angka_id(mae_m, 2)} (~{angka_id(float(r.setara_ekor), 1)} ekor)"
                if sel_potongan == LABEL_TOTAL
                else f"{angka_id(mae_m, 2)} potong"
            )
            right_eval_mobile.append({
                "value": teks_m,
                "textStyle": {
                    "color": C_BLUE_MID if is_lowest_m else C_INK,
                    "fontWeight": 700 if is_lowest_m else 500,
                    "fontSize": 10,
                },
            })
        render_echart(
            spec_eval,
            height=320,
            key="ec_peringkat_mae",
            alt="Grafik perbandingan tingkat meleset harian antara lima metode prediksi pemakaian ayam",
            mobile_max_width=480,
            mobile_option={
                "legend": {
                    "top": 0,
                    "left": 0,
                    "itemGap": 8,
                    "itemWidth": 12,
                    "itemHeight": 9,
                    "textStyle": {"color": C_MUTED, "fontSize": 10},
                },
                "grid": {"top": 52, "right": 6, "bottom": 18, "left": 4, "containLabel": True},
                "xAxis": {"axisLabel": {"color": C_MUTED, "fontSize": 10}},
                "yAxis": [
                    {
                        "type": "category",
                        "data": y_models,
                        "axisLine": {"show": False},
                        "axisTick": {"show": False},
                        "axisLabel": {
                            "color": C_INK,
                            "fontSize": 10,
                            "width": 106,
                            "overflow": "break",
                            "lineHeight": 13,
                        },
                    },
                    {
                        "type": "category",
                        "position": "right",
                        "data": right_eval_mobile,
                        "axisLine": {"show": False},
                        "axisTick": {"show": False},
                        "axisLabel": {"margin": 8},
                    },
                ],
            },
        )

        rf_kal_row = eval_sub[eval_sub["model"].str.contains("Dengan Fitur", regex=False)].iloc[0]
        rf_nokal_row = eval_sub[eval_sub["model"].str.contains("Tanpa Fitur", regex=False)].iloc[0]
        bl28_row = eval_sub[eval_sub["model"].str.contains("28 hari", regex=False)].iloc[0]
        seg_lbl_short = SEGMEN_EVAL_LABEL.get(sel_seg, sel_seg)

        if sel_seg.startswith("val ("):
            teks_temuan_eval = (
                f"Pada masa awal setelah penutupan gerbang kampus ({escape(seg_lbl_short)}), fitur kalender memangkas selisih rata-rata prediksi pemakaian ayam (MAE) Random Forest "
                f"dari {angka_id(float(rf_nokal_row['mae']), 2)} menjadi {angka_id(float(rf_kal_row['mae']), 2)} potong/hari.\n"
                f"Pada masa penyesuaian ini, rata-rata pemakaian ayam 4 minggu terakhir ({angka_id(float(bl28_row['mae']), 2)} potong/hari) masih sedikit lebih dekat "
                "karena cepat mengikuti jadwal tutup sementara outlet di hari Sabtu."
            )
        else:
            ek_info = f" (~{angka_id(float(rf_kal_row['setara_ekor']), 1)} ekor)" if sel_potongan == LABEL_TOTAL else ""
            teks_temuan_eval = (
                f"Pada periode {escape(seg_lbl_short)}, model dengan fitur kalender akademik UNY dan penanda penutupan gerbang "
                f"menghasilkan selisih prediksi pemakaian ayam paling kecil dengan MAE {angka_id(float(rf_kal_row['mae']), 2)} potong/hari{ek_info}.\n"
                f"Hasil prediksi ini lebih akurat dibanding rata-rata pemakaian ayam 4 minggu terakhir ({angka_id(float(bl28_row['mae']), 2)} potong/hari) maupun Random Forest tanpa fitur kalender "
                f"({angka_id(float(rf_nokal_row['mae']), 2)} potong/hari)."
            )
        render_temuan_box("Temuan analisis", teks_temuan_eval)

        with st.expander("Tabel metrik evaluasi prediksi (5 metode)"):
            eval_cols = [
                "nama_ramah",
                "mae",
                "rmse",
                *(["setara_ekor"] if sel_potongan == LABEL_TOTAL else []),
            ]
            eval_tbl = eval_sub.sort_values("mae", ascending=True)[eval_cols].copy()
            st.dataframe(
                eval_tbl,
                width="stretch",
                hide_index=True,
                alt="Tabel perbandingan angka akurasi MAE dan RMSE untuk lima metode prediksi pemakaian ayam",
                column_config={
                    "nama_ramah": st.column_config.TextColumn(
                        "Metode Prediksi",
                        help="Lima metode prediksi pemakaian ayam yang diuji pada segmen evaluasi terpilih.",
                    ),
                    "mae": st.column_config.NumberColumn(
                        "MAE / Hari",
                        format="%.2f potong",
                        help="Rata-rata selisih harian antara angka prediksi dan pemakaian ayam sebenarnya (makin kecil makin akurat).",
                    ),
                    "rmse": st.column_config.NumberColumn(
                        "RMSE",
                        format="%.2f potong",
                        help="Ukuran selisih prediksi pemakaian ayam yang memberi bobot lebih besar bila meleset pada hari lonjakan ramai.",
                    ),
                    "setara_ekor": st.column_config.NumberColumn(
                        "Setara Ekor",
                        format="~%.1f ekor",
                        help="Konversi porsi karkas pada MAE prediksi pemakaian ayam harian ke satuan ekor Ayam Potong 9 (1 ekor karkas = 9 potong).",
                    ),
                },
            )


def main() -> None:
    inject_figma_styles()
    df_daily, df_stok, df_buy, df_ss, df_eval, df_pred = load_base_data()
    par = hitung_parameter(df_daily, df_stok, df_buy)

    df_daily, df_f, ss_row, sel_potongan, filter_meta = sidebar_filter_dan_unggah(
        df_daily, df_ss, par["rp_per_potong"]
    )

    start_d: pd.Timestamp = filter_meta["start_d"]
    end_d: pd.Timestamp = filter_meta["end_d"]
    df_kal: pd.DataFrame = filter_meta["df_kalender_f"]
    n_buka_kal = int((df_kal["is_buka"] == 1).sum())
    n_tutup_kal = int((df_kal["is_buka"] == 0).sum())

    rentang_teks = bulan_id(f"{start_d.strftime('%d %b %Y')} sampai {end_d.strftime('%d %b %Y')}")
    fokus_teks = "Semua Potongan Ayam" if sel_potongan == LABEL_TOTAL else sel_potongan
    if filter_meta["hanya_buka"]:
        header_sub_lines = [
            f"Bagian ayam: {fokus_teks}",
            f"Cakupan: {angka_id(len(df_f), 0)} hari buka ({rentang_teks})",
        ]
    else:
        header_sub_lines = [
            f"Bagian ayam: {fokus_teks}",
            f"Cakupan: {angka_id(len(df_f), 0)} hari kalender ({rentang_teks})",
            f"Rincian hari: {angka_id(n_buka_kal, 0)} hari buka dan {angka_id(n_tutup_kal, 0)} hari tutup",
        ]
    if filter_meta["musim_dikecualikan"]:
        header_sub_lines.append(f"Filter menyembunyikan: {', '.join(filter_meta['musim_dikecualikan'])}")
    if filter_meta["upload_active"]:
        if filter_meta["mode_unggah"] == "Khusus file unggahan":
            header_sub_lines.append("Sumber data: Khusus file unggahan")
        else:
            header_sub_lines.append(f"Pembaruan unggahan: +{filter_meta['n_added']} tanggal baru")
    header_sub_html = "<br/>".join(escape(ln) for ln in header_sub_lines)

    header_icon_html = svg_img('<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>', "#EA580C", 21)
    ext_icon_html = svg_img(
        '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
        "#52525B",
        13,
    )
    st.html(
        f"""
        <div class="ss-header">
          <div class="ss-header-glow" aria-hidden="true"></div>
          <div class="ss-header-left">
            <span class="ss-header-icon" aria-hidden="true">
              {header_icon_html}
            </span>
            <div>
              <p class="ss-header-eyebrow">Ayam Geprek Sarjana - Kopma UNY</p>
              <h1 class="ss-header-title">Dasbor Analisis Pemakaian Ayam</h1>
              <p class="ss-header-sub">
                {header_sub_html}
              </p>
            </div>
          </div>
          <div class="ss-header-pills">
            <div class="ss-status-pill">
              <span class="ss-status-dot"></span>
              <span>Rekonsiliasi 0,00%</span>
            </div>
            <a class="ss-btn-outline" href="https://stock-sarjana.vercel.app/dasbor-analisis" target="_blank" rel="noopener noreferrer">
              {ext_icon_html}
              <span>Buka Aplikasi Web</span>
            </a>
            <span class="ss-mobile-filter-hint">Menu kiri (&gt;) untuk filter</span>
          </div>
        </div>
        """
    )

    tab1, tab2, tab3, tab4, tab5 = st.tabs([
        "Ringkasan",
        "Pola & Musim",
        "Potongan & Audit",
        "Safety Stock & Beli",
        "Evaluasi Prediksi",
    ])
    with tab1:
        tab_ringkasan(df_f, df_daily, ss_row, sel_potongan, par, filter_meta)
    with tab2:
        tab_pola(df_f, df_daily, df_stok, ss_row, sel_potongan, par, filter_meta)
    with tab3:
        tab_audit(df_stok, sel_potongan, par, filter_meta)
    with tab4:
        tab_safety_stock(df_daily, df_ss, ss_row, sel_potongan, par, filter_meta)
    with tab5:
        tab_evaluasi(df_eval, df_ss, df_pred, ss_row, sel_potongan)


if __name__ == "__main__":
    main()
