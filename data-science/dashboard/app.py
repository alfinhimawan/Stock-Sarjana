"""
Dasbor Interaktif Data Science - StokSarjana (Tim A26-CS281)
Mitra UMKM: Ayam Geprek Sarjana (AGS) - Unit Usaha Kopma UNY
PIC: Muhamad Anggara Ramadhan (DS318B6Y1913) & Afzaal Mawla Syamsher Ulhaq (DS015B6Y0067)

Memenuhi Deliverable T3 & Side Quest DS:
- Indikator bisnis utama & tren pemakaian ayam (2024-2026)
- Filter interaktif tanggal, tahun, periode akademik, hari, dan potongan ayam
- Audit selisih Stock Opname & temuan anomali spreadsheet (Nov 2026)
- Kalkulator Safety Stock & Simulasi Rekomendasi Beli (rumus W11 + fallback 7 hari buka)
- Evaluasi baseline vs fitur kalender akademik
- Pembaruan data melalui unggahan file (.xlsx D'Retail / .csv)
"""

from __future__ import annotations

import sys
import warnings
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import openpyxl
import pandas as pd
import streamlit as st

DS_DIR = Path(__file__).resolve().parents[1]
PROC_DIR = DS_DIR / "data" / "processed"
sys.path.insert(0, str(DS_DIR / "src"))
from ds_config import (  # noqa: E402  (modul lokal di data-science/src/)
    LABEL_TOTAL,
    NAMA_HARI_ID,
    ORDER_POTONGAN,
    POTONG_PER_EKOR_KARKAS,
    POTONG_PER_PACK_DADA_LEMBUT,
    TANGGAL_PENUTUPAN_GERBANG,
    label_periode,
)

warnings.filterwarnings("ignore", category=UserWarning)

st.set_page_config(
    page_title="StokSarjana - Dasbor Data Science AGS",
    page_icon="🍗",
    layout="wide",
    initial_sidebar_state="expanded",
)

PERIODE_LABEL = {
    "pkkmb_awal_gasal": "PKKMB & Awal Gasal (Agu-Sep)",
    "kuliah_aktif": "Kuliah Aktif Reguler",
    "ramadhan_lebaran": "Ramadhan & Syawal Awal",
    "libur_semester": "Libur Semester",
    "tutup_operasional": "Tutup Operasional",
}
DOW_ORDER = [NAMA_HARI_ID[i] for i in range(7)]
OUTLIER_SHIFT1 = "2026-11-03"  # Kesalahan catat kertas Shift 1 (dikeluarkan dari proporsi shift)


def angka_id(x: float, desimal: int = 1) -> str:
    """Format angka gaya Indonesia: 1.234,5."""
    teks = f"{x:,.{desimal}f}"
    return teks.replace(",", "_").replace(".", ",").replace("_", ".")


@st.cache_data
def load_base_data() -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    df_daily = pd.read_csv(PROC_DIR / "pemakaian_ayam_harian.csv")
    df_daily["dt"] = pd.to_datetime(df_daily["tanggal"])
    df_stok = pd.read_csv(PROC_DIR / "stok_harian_per_potongan_nov2026.csv")
    df_buy = pd.read_csv(PROC_DIR / "pembelian_supplier_bersih.csv")
    df_ss = pd.read_csv(PROC_DIR / "rekomendasi_safety_stock.csv")
    df_eval = pd.read_csv(PROC_DIR / "evaluasi_baseline_dan_fitur.csv")
    return df_daily, df_stok, df_buy, df_ss, df_eval


@st.cache_data
def hitung_parameter(df_daily: pd.DataFrame, df_stok: pd.DataFrame, df_buy: pd.DataFrame) -> dict:
    """Turunkan angka kalibrasi, proporsi shift, dan jam input nota dari CSV (bukan hardcode)."""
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
        "porsi_shift2": s2 / (s1 + s2),
        "jam_nota": f"{int(jam_nota):02d}:{int((jam_nota % 1) * 60):02d}",
    }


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


def parse_uploaded_file(uploaded_file, rp_per_potong: float) -> pd.DataFrame | None:
    """Proses unggahan file D'Retail Summary Sales (.xlsx) atau CSV pemakaian harian."""
    name = uploaded_file.name.lower()
    if name.endswith(".csv"):
        up = pd.read_csv(uploaded_file)
        if not {"tanggal", "pemakaian_ayam"}.issubset(up.columns):
            st.sidebar.error("CSV harus memiliki kolom minimal: 'tanggal' dan 'pemakaian_ayam'.")
            return None
        up["sumber_pemakaian"] = "unggahan_baru_csv"
        return lengkapi_kolom_unggahan(up, rp_per_potong)

    if name.endswith(".xlsx"):
        wb = openpyxl.load_workbook(uploaded_file, data_only=True)
        rows = list(wb.active.iter_rows(values_only=True))
        wb.close()
        hdr_idx = next((i for i, r in enumerate(rows) if r and r[0] == "Date"), None)
        if hdr_idx is None:
            st.sidebar.error("Format Excel tidak sesuai Laporan Summary Sales D'Retail (kolom 'Date' tidak ditemukan).")
            return None
        recs = []
        for r in rows[hdr_idx + 1:]:
            if r[0] and str(r[0]).strip().upper() != "TOTAL":
                omset = float(r[10] or 0)
                avg_sales = float(r[11] or 0)
                recs.append({
                    "tanggal": str(r[0])[:10],
                    "omset": omset,
                    "avg_sales": avg_sales,
                    "jumlah_transaksi": round(omset / avg_sales) if avg_sales > 0 else 0,
                    "sumber_pemakaian": "unggahan_baru_dretail",
                })
        return lengkapi_kolom_unggahan(pd.DataFrame(recs), rp_per_potong) if recs else None

    st.sidebar.error("Format file tidak didukung. Gunakan .xlsx atau .csv.")
    return None


def sidebar_unggah(df_daily: pd.DataFrame, rp_per_potong: float) -> pd.DataFrame:
    st.sidebar.subheader("1. Pembaruan Data (Opsional)")
    uploaded = st.sidebar.file_uploader(
        "Unggah Laporan Summary Sales D'Retail (.xlsx) atau CSV harian",
        type=["xlsx", "csv"],
        help=f"Pembaruan data memakai faktor kalibrasi Rp {angka_id(rp_per_potong, 2)}/potong.",
    )
    if uploaded is None:
        return df_daily
    df_new = parse_uploaded_file(uploaded, rp_per_potong)
    if df_new is None or df_new.empty:
        return df_daily
    # Unggahan hanya MENAMBAH tanggal baru. Baris lama tidak pernah ditimpa, terutama
    # observasi fisik Nov 2026 (aktual_so_nov2026) yang berasal dari stock opname.
    df_new = df_new[~df_new["tanggal"].isin(set(df_daily["tanggal"].astype(str)))]
    if df_new.empty:
        st.sidebar.info("Semua tanggal pada file unggahan sudah ada di dataset; tidak ada baris yang ditimpa atau ditambahkan.")
        return df_daily
    st.sidebar.success(f"Berhasil menambahkan {len(df_new)} baris tanggal baru dari `{uploaded.name}`.")
    return pd.concat([df_daily, df_new], ignore_index=True).sort_values("tanggal").reset_index(drop=True)


def sidebar_filter(df_daily: pd.DataFrame, df_ss: pd.DataFrame) -> tuple[pd.DataFrame, pd.Series, str, tuple]:
    st.sidebar.subheader("2. Filter Analisis")
    min_d, max_d = df_daily["dt"].min().date(), df_daily["dt"].max().date()
    date_range = st.sidebar.date_input("Rentang Tanggal", value=(min_d, max_d), min_value=min_d, max_value=max_d)
    if isinstance(date_range, (list, tuple)) and len(date_range) == 2:
        start_d, end_d = pd.Timestamp(date_range[0]), pd.Timestamp(date_range[1])
    else:
        start_d, end_d = pd.Timestamp(min_d), pd.Timestamp(max_d)

    tahun_opts = sorted(df_daily["tahun"].astype(int).unique().tolist())
    sel_tahun = st.sidebar.multiselect("Tahun", tahun_opts, default=tahun_opts)
    periode_opts = [p for p in PERIODE_LABEL if p in set(df_daily["periode_akademik"])]
    sel_periode = st.sidebar.multiselect(
        "Periode Akademik UNY", periode_opts, default=periode_opts, format_func=lambda k: PERIODE_LABEL.get(k, k)
    )
    hanya_buka = st.sidebar.checkbox("Hanya Tampilkan Hari Buka Outlet", value=True)
    sel_potongan = st.sidebar.selectbox("Fokus Potongan Ayam", [LABEL_TOTAL, *ORDER_POTONGAN])

    mask = (
        (df_daily["dt"] >= start_d)
        & (df_daily["dt"] <= end_d)
        & (df_daily["tahun"].isin(sel_tahun))
        & (df_daily["periode_akademik"].isin(sel_periode))
    )
    if hanya_buka:
        mask &= df_daily["is_buka"] == 1
    df_f = df_daily[mask].copy()

    # Potongan spesifik: skalakan pemakaian harian dengan proporsi empiris Nov 2026
    ss_row = df_ss[df_ss["nama_bahan"] == sel_potongan].iloc[0]
    df_f["pemakaian_terfilter"] = (df_f["pemakaian_ayam"] * float(ss_row["proporsi_persen"]) / 100.0).round(1)
    return df_f, ss_row, sel_potongan, (start_d, end_d)


def tab_ringkasan(df_f: pd.DataFrame, ss_row: pd.Series, par: dict) -> None:
    open_f = df_f[df_f["is_buka"] == 1]
    c1, c2, c3, c4 = st.columns(4)
    c1.metric(
        "Rata-rata Pemakaian / Hari Buka",
        f"{angka_id(open_f['pemakaian_terfilter'].mean())} ptg" if len(open_f) else "0 ptg",
        f"Total: {angka_id(open_f['pemakaian_terfilter'].sum(), 0)} ptg",
    )
    c2.metric(
        "Rata-rata Omzet / Hari Buka",
        f"Rp {angka_id(open_f['omset'].mean(), 0)}" if len(open_f) else "Rp 0",
        f"{angka_id(open_f['jumlah_transaksi'].sum(), 0)} transaksi",
    )
    c3.metric(
        "Safety Stock Rekomendasi (SL 95%)",
        f"{int(ss_row['safety_stock_rekomendasi'])} ptg",
        f"Batas Shift 1: {int(ss_row['rop_pagi_pra_supplier'])} ptg | Lead time H+1",
    )
    c4.metric(
        "Akurasi Kalibrasi Omzet ke Ayam",
        f"r = {angka_id(par['corr'], 4)}",
        f"MAPE {angka_id(par['mape'], 2)}% (Rp {angka_id(par['rp_per_potong'], 0)}/ptg)",
    )

    st.subheader("Tren Pemakaian Ayam Bulanan")
    if df_f.empty:
        st.info("Tidak ada data yang cocok dengan filter saat ini.")
        return
    tmp_m = df_f.assign(Bulan=df_f["dt"].dt.to_period("M").astype(str))
    m_chart = tmp_m.groupby("Bulan", as_index=False).agg(rata_pemakaian=("pemakaian_terfilter", "mean"))
    st.line_chart(m_chart.set_index("Bulan")[["rata_pemakaian"]], width="stretch")

    st.subheader("Ringkasan Tahunan (Hari Buka; Potong Ayam di Luar Nov 2026 adalah Estimasi Kalibrasi)")
    yr_tbl = open_f.groupby("tahun", as_index=False).agg(
        Hari_Buka=("is_buka", "sum"),
        Total_Omzet_Rp=("omset", "sum"),
        Rata_Omzet_Rp=("omset", "mean"),
        Total_Potong=("pemakaian_terfilter", "sum"),
        Rata_Potong_Hari=("pemakaian_terfilter", "mean"),
    ).round(1)
    st.dataframe(yr_tbl, width="stretch", hide_index=True)


def tab_pola(df_f: pd.DataFrame, df_daily: pd.DataFrame, df_stok: pd.DataFrame, df_buy: pd.DataFrame,
             sel_potongan: str, par: dict) -> None:
    col_a, col_b = st.columns(2)
    with col_a:
        st.subheader("Rata-rata Pemakaian per Hari (Senin-Minggu)")
        if not df_f.empty:
            dow_s = df_f.groupby("nama_hari")["pemakaian_terfilter"].mean().reindex(DOW_ORDER).fillna(0)
            st.bar_chart(dow_s, width="stretch")
        st.caption("Minggu tutup rutin. Senin merupakan puncak permintaan mingguan, sedangkan Sabtu terendah.")

    with col_b:
        st.subheader("Rata-rata Pemakaian per Periode Akademik UNY")
        if not df_f.empty:
            acad_s = (
                df_f.groupby("periode_akademik")["pemakaian_terfilter"].mean()
                .rename(index=PERIODE_LABEL).sort_values(ascending=False)
            )
            st.bar_chart(acad_s, width="stretch")
        buka = df_daily[df_daily["is_buka"] == 1].groupby("periode_akademik")["pemakaian_ayam"].mean()
        faktor = (buka / buka["kuliah_aktif"]).round(2)
        st.caption(
            f"Dibanding Kuliah Aktif: PKKMB/Awal Gasal ~{angka_id(faktor['pkkmb_awal_gasal'], 2)}x, "
            f"Libur Semester ~{angka_id(faktor['libur_semester'], 2)}x, "
            f"Ramadhan & Syawal ~{angka_id(faktor['ramadhan_lebaran'], 2)}x."
        )

    st.subheader("Proporsi Pemakaian Antar-Shift & Waktu Input Nota Pembelian (Nov 2026)")
    s_clean = df_stok[df_stok["tanggal"] != OUTLIER_SHIFT1]
    if sel_potongan != LABEL_TOTAL:
        s_clean = s_clean[s_clean["bahan"] == sel_potongan]
    s1_val, s2_val = int(s_clean["keluar_shift_1"].sum()), int(s_clean["keluar_shift_2"].sum())
    tot_s = max(1, s1_val + s2_val)
    c_s1, c_s2, c_s3 = st.columns(3)
    c_s1.metric("Shift 1 (Pagi-Siang)", f"{angka_id(s1_val, 0)} ptg", f"{angka_id(s1_val / tot_s * 100)}% dari total keluar")
    c_s2.metric("Shift 2 (Sore-Malam)", f"{angka_id(s2_val, 0)} ptg", f"{angka_id(s2_val / tot_s * 100)}% dari total keluar")
    c_s3.metric(
        "Median Waktu Input Nota",
        f"{par['jam_nota']} WIB",
        f"{int((df_buy['is_ayam'] == 1).sum())} baris ayam (ayam tiba 10.00-12.00 WIB)",
    )


def tab_audit(df_stok: pd.DataFrame, sel_potongan: str, par: dict) -> None:
    st.subheader(f"Proporsi Pemakaian Aktual per 6 Potongan Ayam (November 2026 = {angka_id(par['total_nov'], 0)} Potong)")
    st.caption(
        "Angka resmi memakai `Pemakaian_Fisik_Aktual`. Kolom `Keluar_Buku_Dapur` hanya pembanding audit "
        "sebelum koreksi kesalahan catat 3 Nov dan bug rumus 26-30 Nov."
    )
    part_df = df_stok.groupby("bahan", as_index=False).agg(
        Masuk=("masuk_sup_lo", "sum"),
        Keluar_Buku_Dapur=("keluar_buku", "sum"),
        Pemakaian_Fisik_Aktual=("pemakaian_aktual_fisik", "sum"),
        Rata_Stok_Akhir=("stok_akhir_fisik_bersih", "mean"),
    )
    part_df["Proporsi (%)"] = (part_df["Pemakaian_Fisik_Aktual"] / part_df["Pemakaian_Fisik_Aktual"].sum() * 100).round(2)
    st.dataframe(part_df.sort_values("Pemakaian_Fisik_Aktual", ascending=False), width="stretch", hide_index=True)

    st.subheader("Audit Anomali Pencatatan Manual & Bug Rumus Spreadsheet (Nov 2026)")
    stok_view = df_stok if sel_potongan == LABEL_TOTAL else df_stok[df_stok["bahan"] == sel_potongan]
    anom = stok_view[stok_view["flag_anomali"] != "normal"][[
        "tanggal", "bahan", "stok_awal_buku", "stok_awal_bersih",
        "keluar_buku", "pemakaian_aktual_fisik", "selisih_so_raw", "flag_anomali",
    ]]
    st.warning(
        f"Ditemukan **{len(anom)} baris anomali** pada filter `{sel_potongan}`: kesalahan catat Shift 1 "
        "3 Nov (+171 ptg), sel Fisik SO kosong 14 Nov, dan bug referensi sel bergeser 26-30 Nov."
    )
    st.dataframe(anom, width="stretch", hide_index=True)


def tab_safety_stock(df_daily: pd.DataFrame, df_ss: pd.DataFrame, par: dict) -> None:
    total = df_ss[df_ss["nama_bahan"] == LABEL_TOTAL].iloc[0]
    dl = df_ss[df_ss["nama_bahan"] == "Dada Lembut"].iloc[0]
    sisa_total = float(total["rata_rata_stok_akhir_nov2026"])
    sisa_dl = float(dl["rata_rata_stok_akhir_nov2026"])
    sisa_karkas = sisa_total - sisa_dl
    st.subheader("Parameter Safety Stock & Kesiapan Shift 1 (Service Level 95%, Lead Time H+1)")
    st.caption(
        f"Safety stock total = {int(total['safety_stock_rekomendasi'])} potong. Cook dan Koordinator Pengadaan AGS "
        "memeriksa stok dan memesan mulai pukul 16.00 WIB (H+1); ayam datang besok pukul 10.00-12.00 WIB. "
        f"Kolom `rop_pagi_pra_supplier` ({int(total['rop_pagi_pra_supplier'])} ptg) adalah batas atas kebutuhan Shift 1. "
        "SOP order AGS (>45 ekor tidak order; 35-44: 20 ekor; 25-34: 30 ekor; <25: 40 ekor) membuat sisa stok malam rata-rata "
        f"{angka_id(sisa_total)} ptg ({angka_id(sisa_karkas)} ptg karkas atau ~{angka_id(sisa_karkas / POTONG_PER_EKOR_KARKAS)} ekor, "
        f"ditambah {angka_id(sisa_dl)} ptg Dada Lembut)."
    )
    st.dataframe(
        df_ss[[
            "nama_bahan", "proporsi_persen", "rata_rata_harian", "std_deviasi_harian",
            "safety_stock_rekomendasi", "rop_pagi_pra_supplier", "rata_rata_stok_akhir_nov2026", "catatan_operasional",
        ]],
        width="stretch",
        hide_index=True,
    )

    st.divider()
    st.subheader("Kalkulator Simulasi Rekomendasi Jumlah Beli (Rumus W11)")
    k1, k2, k3, k4 = st.columns(4)
    sim_bahan = k1.selectbox("Potongan Ayam", [LABEL_TOTAL, *ORDER_POTONGAN], key="sim_b")
    f_pkkmb, f_libur = float(total["faktor_pkkmb"]), float(total["faktor_libur_ramadhan"])
    pilihan_periode = {
        "Kuliah Aktif (1,00x)": 1.0,
        f"PKKMB / Awal Gasal ({angka_id(f_pkkmb, 2)}x)": f_pkkmb,
        f"Libur Semester / Ramadhan ({angka_id(f_libur, 2)}x)": f_libur,
    }
    mult = pilihan_periode[k2.selectbox("Periode Kampus Besok", list(pilihan_periode))]
    sim_horizon = k3.slider("Horizon Belanja (Hari Buka)", min_value=1, max_value=3, value=1)
    sim_sisa = k4.number_input("Sisa Stok Fisik Saat Ini (Potong)", min_value=0, max_value=1000, value=120, step=5)
    waktu_hitung = st.radio(
        "Waktu Pengecekan Sisa Stok",
        options=["Pukul 20.00 WIB (Tutup / Setelah Shift 2)", "Pukul 16.00 WIB (Akhir Shift 1 - Sesuai SOP)"],
        horizontal=True,
        key="sim_waktu",
    )

    sim_row = df_ss[df_ss["nama_bahan"] == sim_bahan].iloc[0]
    pred_harian = float(sim_row["rata_rata_harian"]) * mult
    pred_demand = round(pred_harian * sim_horizon)
    ss_val = round(float(sim_row["safety_stock_rekomendasi"]) * mult)
    # Bila stok dicek pukul 16.00 WIB, kurangi dulu perkiraan pemakaian Shift 2 sore itu
    est_shift2 = round(pred_harian * par["porsi_shift2"]) if "16.00" in waktu_hitung else 0
    stok_efektif = max(0, int(sim_sisa) - est_shift2)
    rekom_beli = max(0, pred_demand + ss_val - stok_efektif)

    # Pembanding fallback W11: rata-rata 7 hari buka terakhir (definisi sama dengan view SQL)
    rata_7_buka = float(df_daily[df_daily["is_buka"] == 1].tail(7)["pemakaian_ayam"].mean())
    fallback_7d = round(rata_7_buka * float(sim_row["proporsi_persen"]) / 100.0 * sim_horizon)
    rekom_fallback = max(0, fallback_7d + ss_val - stok_efektif)

    if sim_bahan == LABEL_TOTAL:
        info_konversi = f"Setara ~{round(rekom_beli / POTONG_PER_EKOR_KARKAS)} ekor (bila karkas, 9 ptg/ekor)"
    elif sim_bahan == "Dada Lembut":
        info_konversi = f"Setara ~{angka_id(rekom_beli / POTONG_PER_PACK_DADA_LEMBUT)} pack (@20 potong)"
    else:
        info_konversi = f"Potongan spesifik ({sim_bahan})"
    info_konversi += f" | Pengurangan est. Shift 2: {est_shift2} ptg"

    m1, m2, m3 = st.columns(3)
    m1.metric("Perkiraan Pemakaian Horizon", f"{pred_demand} ptg", f"Skala {angka_id(mult, 2)}x x {sim_horizon} hari")
    m2.metric(
        "Safety Stock Disesuaikan",
        f"{ss_val} ptg",
        f"Status stok: {'⚠️ Di bawah batas!' if stok_efektif < ss_val else '✅ Aman'}",
    )
    m3.metric("Rekomendasi Jumlah Beli", f"{rekom_beli} ptg", f"{info_konversi} | Fallback 7H: {rekom_fallback} ptg")

    if sim_bahan == LABEL_TOTAL:
        caption_ekor = f"{angka_id(sisa_karkas)} ptg karkas (~{angka_id(sisa_karkas / POTONG_PER_EKOR_KARKAS)} ekor) + {angka_id(sisa_dl)} ptg Dada Lembut"
    elif sim_bahan == "Dada Lembut":
        caption_ekor = "Dipesan per pack (20 potong), di luar karkas"
    else:
        caption_ekor = "Bagian dari karkas (pola kiriman 2:2:2:2:1)"
    st.caption(
        f"Rata-rata stok akhir aktual Nov 2026 ({sim_bahan}): "
        f"{angka_id(float(sim_row['rata_rata_stok_akhir_nov2026']))} ptg. {caption_ekor}."
    )


def tab_evaluasi(df_eval: pd.DataFrame) -> None:
    st.subheader("Uji Ablasi Feature Engineering vs Baseline Terkuat (Side Quest DS)")

    def mae(segmen: str, kata_model: str) -> float:
        baris = df_eval[df_eval["segmen_evaluasi"].str.startswith(segmen) & df_eval["model"].str.contains(kata_model, regex=False)]
        return float(baris["mae"].iloc[0])

    rf_test, bl_test = mae("test (", "Dengan Fitur"), mae("test (", "28 hari")
    rf_nov, bl_nov = mae("test_aktual", "Dengan Fitur"), mae("test_aktual", "28 hari")
    st.info(
        "Random Forest di sini adalah uji pengaruh fitur kalender (Side Quest DS); perbandingan resmi Random Forest vs LSTM (W5) "
        "dikerjakan tim Next-Gen AI. Pembanding terkuat adalah Baseline DOW 28 hari terakhir: pada data uji 62 hari, "
        f"RF + Kalender MAE **{angka_id(rf_test, 2)}** vs **{angka_id(bl_test, 2)}**; pada Nov aktual 30 hari, "
        f"MAE **{angka_id(rf_nov, 2)}** vs **{angka_id(bl_nov, 2)}**."
    )
    seg_opts = df_eval["segmen_evaluasi"].unique().tolist()
    sel_seg = st.selectbox("Pilih Segmen Evaluasi Kronologis", seg_opts, index=1 if len(seg_opts) > 1 else 0)
    eval_sub = df_eval[df_eval["segmen_evaluasi"] == sel_seg].copy()
    st.dataframe(eval_sub, width="stretch", hide_index=True)

    fig, ax = plt.subplots(figsize=(9.5, 3.8))
    x = np.arange(len(eval_sub))
    ax.bar(x - 0.18, eval_sub["mae"], width=0.36, color="#9E3B1E", label="MAE (Potong)")
    ax.bar(x + 0.18, eval_sub["rmse"], width=0.36, color="#1D4ED8", label="RMSE (Potong)")
    ax.set_xticks(x)
    ax.set_xticklabels(["Fallback 7H", "Baseline DOW\n(Train)", "Baseline DOW\n(28 Hari)", "RF Tanpa\nKalender", "RF + Kalender\n& Rezim"], fontsize=9)
    ax.set_ylabel("Error (Potong Ayam)")
    ax.set_title(f"Perbandingan MAE & RMSE - {sel_seg}")
    ax.legend()
    fig.tight_layout()
    st.pyplot(fig, width="stretch")
    plt.close(fig)


def main() -> None:
    df_daily, df_stok, df_buy, df_ss, df_eval = load_base_data()
    par = hitung_parameter(df_daily, df_stok, df_buy)

    st.sidebar.title("🍗 StokSarjana Analytics")
    st.sidebar.caption("Tim **A26-CS281** | Mitra: **Ayam Geprek Sarjana (Kopma UNY)**")
    df_daily = sidebar_unggah(df_daily, par["rp_per_potong"])
    df_f, ss_row, sel_potongan, (start_d, end_d) = sidebar_filter(df_daily, df_ss)

    st.title("Dasbor Pemantauan Stok & Permintaan Ayam - StokSarjana")
    st.markdown(
        f"Menampilkan data terfilter: **{angka_id(len(df_f), 0)} hari** "
        f"({start_d.strftime('%d %b %Y')} - {end_d.strftime('%d %b %Y')}) | "
        f"Fokus Potongan: **{sel_potongan}** ({angka_id(ss_row['proporsi_persen'])}% dari total)"
    )
    st.caption(
        "Sumber data: omzet (Rp) 2024-2026 adalah data primer kasir D'Retail; pemakaian potong ayam di luar Nov 2026 adalah "
        f"**estimasi terkalibrasi** (Rp {angka_id(par['rp_per_potong'], 2)}/potong), sedangkan data fisik aktual adalah "
        f"**Nov 2026 ({angka_id(par['total_nov'], 0)} potong)**."
    )

    tab1, tab2, tab3, tab4, tab5 = st.tabs([
        "1. Ringkasan & Tren",
        "2. Pola Hari, Shift & Akademik",
        "3. Stok 6 Potongan & Audit SO",
        "4. Safety Stock & Simulasi Beli",
        "5. Evaluasi Baseline Forecasting",
    ])
    with tab1:
        tab_ringkasan(df_f, ss_row, par)
    with tab2:
        tab_pola(df_f, df_daily, df_stok, df_buy, sel_potongan, par)
    with tab3:
        tab_audit(df_stok, sel_potongan, par)
    with tab4:
        tab_safety_stock(df_daily, df_ss, par)
    with tab5:
        tab_evaluasi(df_eval)


if __name__ == "__main__":
    main()
