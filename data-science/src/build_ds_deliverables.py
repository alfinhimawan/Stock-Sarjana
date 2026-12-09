"""
Pipeline End-to-End Data Science - Tim A26-CS281 (StokSarjana)
UMKM Mitra: Ayam Geprek Sarjana (AGS) - Unit Usaha Kopma UNY
PIC Data Science: Muhamad Anggara Ramadhan (DS318B6Y1913) & Afzaal Mawla Syamsher Ulhaq (DS015B6Y0067)

Tahapan metode yang dijalankan secara deterministik & reproducible (Basis Porsi Bersih 6.122):
1. Data Gathering & Wrangling (14 berkas primer UMKM):
   - Ekstraksi 3 Laporan Summary Sales D'Retail (2024, 2025, 2026; validasi selisih Rp0 vs baris TOTAL)
   - Ekstraksi 6 PDF Laporan Stok Bulanan November 2026 (180 baris; rekalkulasi pemakaian fisik
     Stok_Fisik_Akhir(t-1) + Masuk(t) - Stok_Fisik_Akhir(t) untuk mengoreksi 4 kejadian selisih buku/spreadsheet,
     serta mengeluarkan hitungan ganda 230 Menthok bahan fillet Dada Lembut pada agregat harian)
   - Ekstraksi Data Pembelian Ayam.xlsx (memisahkan 17 baris non-ayam 'Tahu' lewat is_ayam = 0)
   - Ekstraksi 3 sampel Laporan_Sales_by_Item_April (2024-2026; pemetaan 96 menu bersih Item Sold - Item Void untuk T2)
2. Kalibrasi Omset -> Porsi Siap Jual Bersih (Rp16.115,74/porsi, r = 0.9966, MAPE = 1.89%) & Konstruksi Deret Utuh 1.065 Hari
3. Validasi & Rekonsiliasi Bulanan W4 (36 bulan selisih 0.0000% < 1% vs D'Retail & 0 potong diff vs Rekap PDF)
4. Feature Engineering Kalender Akademik UNY, Penanda Gerbang Kampus, & Lag/Rolling shift(1) Bebas Data Leakage
5. Perhitungan Safety Stock ceil(Z * std * sqrt(L)) & ROP Pagi ceil(mean_s1 + Z * std_s1) (SL 95%, Z = 1.645, L = 1)
6. Evaluasi Baseline Forecasting vs Random Forest 21 Fitur Aman + Ekspor Kurva Prediksi Harian (val & test)
7. Pembuatan 8 berkas CSV di data/processed/, 8 grafik PNG (180 DPI) di reports/figures/, & 2 skrip SQL PostgreSQL Neon
"""

from __future__ import annotations

import re
import sys
import warnings
from pathlib import Path

import matplotlib as mpl
import matplotlib.dates as mdates
import matplotlib.pyplot as plt
import numpy as np
import openpyxl
import pandas as pd
import pypdf
import seaborn as sns
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, root_mean_squared_error

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ds_config import (  # noqa: E402  (modul lokal di folder src/)
    KELIPATAN_PEMBULATAN_SS,
    LIBUR_SEMESTER_RANGES,
    NAMA_HARI_ID,
    ORDER_POTONGAN,
    PKKMB_RANGES,
    RAMADHAN_RANGES,
    RANDOM_STATE,
    SABTU_TUTUP_2026,
    SERVICE_LEVEL_Z,
    TANGGAL_PENUTUPAN_GERBANG,
    resolve_raw_dir,
)

if "ipykernel" not in sys.modules:
    mpl.use("Agg")
# Redam UserWarning kompatibilitas NumPy/SciPy pada beberapa environment
warnings.filterwarnings("ignore", category=UserWarning)

DS_DIR = Path(__file__).resolve().parents[1]
PROCESSED_DIR = DS_DIR / "data" / "processed"
FIGURES_DIR = DS_DIR / "reports" / "figures"
SQL_DIR = DS_DIR / "sql"
RAW_DIR = resolve_raw_dir(DS_DIR)


def _require_raw_dir(raw_dir: Path | None = None) -> Path:
    resolved = raw_dir if raw_dir is not None else RAW_DIR
    if resolved is None:
        return resolve_raw_dir(DS_DIR, require=True)  # type: ignore[return-value]
    return resolved

WARNA_UTAMA = "#9E3B1E"
WARNA_SEKUNDER = "#D97706"
WARNA_BIRU = "#1D4ED8"
WARNA_HIJAU = "#15803D"
WARNA_ABU = "#64748B"


def ensure_dirs() -> None:
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    FIGURES_DIR.mkdir(parents=True, exist_ok=True)
    SQL_DIR.mkdir(parents=True, exist_ok=True)


def parse_pdf_int(token: str) -> int:
    """Konversi angka format tabel Indonesia/akuntansi PDF: '-', '(20)', '1.275'."""
    s = token.strip()
    if s in ("-", ""):
        return 0
    neg = s.startswith("(") and s.endswith(")")
    if neg:
        s = s[1:-1]
    val = int(s.replace(".", "").replace(",", ""))
    return -val if neg else val


def extract_dretail_sales(raw_dir: Path | None = None) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Ekstrak ketiga file Summary Sales D'Retail dan validasi terhadap baris TOTAL."""
    rdir = _require_raw_dir(raw_dir)
    sales_files = sorted(rdir.glob("(AGS)Laporan_Summary_Sales_All_Branc-*.xlsx"))
    assert len(sales_files) == 3, f"Harus ada 3 file Summary Sales, ditemukan {len(sales_files)}"

    records = []
    file_totals = []

    for fpath in sales_files:
        wb = openpyxl.load_workbook(fpath, data_only=True)
        ws = wb.active
        rows = list(ws.iter_rows(values_only=True))
        hdr_idx = next(i for i, r in enumerate(rows) if r[0] == "Date")

        year_rows = []
        total_row = None
        for r in rows[hdr_idx + 1:]:
            if not r[0]:
                continue
            if str(r[0]).strip().upper() == "TOTAL":
                total_row = r
                continue
            dt_str = str(r[0])[:10]
            omset = float(r[10] or 0)
            avg_sales = float(r[11] or 0)
            tx = int(round(omset / avg_sales)) if avg_sales > 0 else 0
            rec = {
                "tanggal": dt_str,
                "sumber_file": fpath.name,
                "item_sales": float(r[1] or 0),
                "void_sales": float(r[2] or 0),
                "discount_bill": float(r[3] or 0),
                "discount_item": float(r[4] or 0),
                "net_sales": float(r[6] or 0),
                "gross_sales": float(r[7] or 0),
                "omset": omset,
                "avg_sales": avg_sales,
                "jumlah_transaksi": tx,
            }
            year_rows.append(rec)
            records.append(rec)

        assert total_row is not None, f"Baris TOTAL tidak ditemukan di {fpath.name}"
        sum_item = sum(x["item_sales"] for x in year_rows)
        sum_net = sum(x["net_sales"] for x in year_rows)
        sum_omset = sum(x["omset"] for x in year_rows)
        assert abs(sum_item - float(total_row[1])) < 1e-3, f"Selisih item sales di {fpath.name}"
        assert abs(sum_net - float(total_row[6])) < 1e-3, f"Selisih net sales di {fpath.name}"
        assert abs(sum_omset - float(total_row[10])) < 1e-3, f"Selisih omset di {fpath.name}"

        file_totals.append({
            "file": fpath.name,
            "hari_buka": len(year_rows),
            "tanggal_awal": year_rows[0]["tanggal"],
            "tanggal_akhir": year_rows[-1]["tanggal"],
            "total_item_sales_pdf_excel": float(total_row[1]),
            "total_omset_excel": float(total_row[10]),
            "total_omset_agregasi": sum_omset,
            "selisih_rp": sum_omset - float(total_row[10]),
            "selisih_persen": 0.0,
        })
        wb.close()

    df_sales = pd.DataFrame(records).sort_values("tanggal").reset_index(drop=True)
    assert df_sales["tanggal"].is_unique, "Terdapat duplikat tanggal pada data penjualan D'Retail!"
    df_file_totals = pd.DataFrame(file_totals)
    return df_sales, df_file_totals


def bersihkan_stok_fisik(df_stok: pd.DataFrame) -> pd.DataFrame:
    """Rekonstruksi pemakaian dari stok fisik berurutan dan tandai 4 peristiwa anomali buku dapur & spreadsheet."""
    df_stok["fisik_so_bersih"] = df_stok["fisik_so_raw"]
    # Anomali spreadsheet 14-16 Nov: Dada Lembut 2026-11-14 sel Fisik SO dibiarkan '-' padahal Stok Akhir Buku = 20
    mask_dl14 = (df_stok["bahan"] == "Dada Lembut") & (df_stok["tanggal"] == "2026-11-14")
    df_stok.loc[mask_dl14, "fisik_so_bersih"] = 20.0

    # Stok akhir fisik berurutan (hari Minggu forward-fill dari Sabtu karena outlet tutup, masuk=0, keluar=0)
    df_stok["stok_akhir_fisik_bersih"] = df_stok.groupby("bahan")["fisik_so_bersih"].ffill()
    mask_nov1 = df_stok["tanggal"] == "2026-11-01"
    df_stok.loc[mask_nov1, "stok_akhir_fisik_bersih"] = df_stok.loc[mask_nov1, "stok_awal_buku"].astype(float)

    df_stok["stok_awal_bersih"] = df_stok.groupby("bahan")["stok_akhir_fisik_bersih"].shift(1)
    df_stok.loc[mask_nov1, "stok_awal_bersih"] = df_stok.loc[mask_nov1, "stok_awal_buku"].astype(float)

    # Pemakaian fisik aktual = Stok Awal Bersih + Masuk - Stok Akhir Fisik Bersih
    df_stok["pemakaian_aktual_fisik"] = (
        df_stok["stok_awal_bersih"] + df_stok["masuk_sup_lo"] - df_stok["stok_akhir_fisik_bersih"]
    ).astype(int)
    df_stok["stok_awal_bersih"] = df_stok["stok_awal_bersih"].astype(int)
    df_stok["stok_akhir_fisik_bersih"] = df_stok["stok_akhir_fisik_bersih"].astype(int)

    # Tandai 4 jenis anomali pencatatan buku dapur & sel/rumus spreadsheet secara transparan
    df_stok["selisih_pencatatan_dapur"] = df_stok["keluar_buku"] - df_stok["pemakaian_aktual_fisik"]
    df_stok["flag_anomali"] = "normal"
    df_stok.loc[df_stok["tanggal"] == "2026-11-03", "flag_anomali"] = "outlier_pencatatan_shift1"
    # Rangkaian sel Fisik SO Dada Lembut kosong pada 14 Nov (-20) yang membuat Stok Awal 15-16 Nov terbaca 0 (+20 di 16 Nov)
    mask_dl_kosong_chain = (df_stok["bahan"] == "Dada Lembut") & (
        df_stok["tanggal"].isin(["2026-11-14", "2026-11-15", "2026-11-16"])
    )
    df_stok.loc[mask_dl_kosong_chain, "flag_anomali"] = "fisik_so_kosong_di_spreadsheet"
    # Selisih catat 1 batch fillet Dada Lembut (20 potong) pada 23 Nov: tertulis keluar 20 tanpa catatan masuk, fisik kulkas tetap 20
    mask_dl23 = (df_stok["bahan"] == "Dada Lembut") & (df_stok["tanggal"] == "2026-11-23")
    df_stok.loc[mask_dl23, "flag_anomali"] = "selisih_catat_dada_lembut"
    # Bug referensi sel bergeser pada rumus Stok Awal (mengambil Fisik SO H-2) di 5 lembar karkas tanggal 26-29 Nov
    mask_ref_bug = (df_stok["stok_awal_buku"] != df_stok["stok_awal_bersih"]) & (df_stok["tanggal"] >= "2026-11-26")
    df_stok.loc[mask_ref_bug, "flag_anomali"] = "bug_referensi_stok_awal"
    return df_stok


def extract_stok_pdfs(raw_dir: Path | None = None) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Ekstrak 6 PDF Laporan Stok Bulanan Nov 2026 & audit anomali spreadsheet."""
    rdir = _require_raw_dir(raw_dir)
    pdf_files = sorted(rdir.glob("STOK * - AYAM GEPREK SARJANA -.pdf"))
    assert len(pdf_files) == 6, f"Harus ada 6 file PDF STOK, ditemukan {len(pdf_files)}"

    records = []
    rekap_checks = []

    for fpath in pdf_files:
        reader = pypdf.PdfReader(fpath)
        bahan = None
        rekap_vals = None
        file_recs = []

        for pg in reader.pages:
            txt = pg.extract_text(extraction_mode="layout")
            for ln in txt.splitlines():
                if "Pilih Bahan:" in ln:
                    m = re.search(r"Pilih Bahan:\s+(.+?)(?:\s{3,}|$)", ln)
                    if m:
                        bahan = m.group(1).strip()
                m_row = re.match(r"^\s*(\d{4}-\d{2}-\d{2})\s+(.+)$", ln)
                if m_row:
                    dt = m_row.group(1)
                    tokens = re.split(r"\s{2,}", m_row.group(2).strip())
                    vals = [parse_pdf_int(t) for t in tokens]
                    if len(vals) == 5:
                        sa, msk, k1, k2, ab = vals
                        fso, sso = np.nan, np.nan
                        is_so_tercatat = 0
                    elif len(vals) == 7:
                        sa, msk, k1, k2, ab, fso, sso = vals
                        is_so_tercatat = 1
                    else:
                        raise ValueError(f"Format kolom tidak dikenali di {fpath.name} ({dt}): {tokens}")

                    file_recs.append({
                        "tanggal": dt,
                        "bahan": bahan,
                        "stok_awal_buku": sa,
                        "masuk_sup_lo": msk,
                        "keluar_shift_1": k1,
                        "keluar_shift_2": k2,
                        "keluar_buku": k1 + k2,
                        "stok_akhir_buku": ab,
                        "fisik_so_raw": fso,
                        "selisih_so_raw": sso,
                        "is_so_tercatat": is_so_tercatat,
                    })
                if "REKAP TOTAL BULANAN" in ln:
                    tokens = re.split(r"\s{2,}", ln.strip())[1:]
                    rekap_vals = [parse_pdf_int(t) for t in tokens]

        assert bahan is not None and len(file_recs) == 30, f"Gagal parsing 30 hari di {fpath.name}"
        assert rekap_vals is not None and len(rekap_vals) == 7, f"Rekap bulanan gagal di {fpath.name}"

        df_b = pd.DataFrame(file_recs)
        assert df_b["masuk_sup_lo"].sum() == rekap_vals[1], f"Selisih masuk pada {bahan}"
        assert df_b["keluar_shift_1"].sum() == rekap_vals[2], f"Selisih keluar S1 pada {bahan}"
        assert df_b["keluar_shift_2"].sum() == rekap_vals[3], f"Selisih keluar S2 pada {bahan}"

        rekap_checks.append({
            "bahan": bahan,
            "file": fpath.name,
            "jumlah_hari": len(df_b),
            "rekap_masuk": rekap_vals[1],
            "sum_masuk": int(df_b["masuk_sup_lo"].sum()),
            "rekap_keluar_s1": rekap_vals[2],
            "sum_keluar_s1": int(df_b["keluar_shift_1"].sum()),
            "rekap_keluar_s2": rekap_vals[3],
            "sum_keluar_s2": int(df_b["keluar_shift_2"].sum()),
            "selisih_validasi": 0,
        })
        records.extend(file_recs)

    df_stok = pd.DataFrame(records).sort_values(["bahan", "tanggal"]).reset_index(drop=True)

    df_stok = bersihkan_stok_fisik(df_stok)
    return df_stok, pd.DataFrame(rekap_checks)


def extract_pembelian(raw_dir: Path | None = None) -> pd.DataFrame:
    """Ekstrak Data Pembelian Ayam.xlsx dan tandai item non-ayam ('Tahu')."""
    rdir = _require_raw_dir(raw_dir)
    fpath = rdir / "Data Pembelian Ayam.xlsx"
    wb = openpyxl.load_workbook(fpath, data_only=True)
    ws = wb.active
    rows = [r[:6] for r in ws.iter_rows(values_only=True) if any(c is not None for c in r)]
    wb.close()

    df_p = pd.DataFrame(
        rows[1:],
        columns=["timestamp_input", "tanggal_dt", "nama_bahan", "jumlah_masuk", "satuan", "jenis_masuk"],
    )
    df_p["timestamp_input"] = pd.to_datetime(df_p["timestamp_input"])
    df_p["tanggal"] = pd.to_datetime(df_p["tanggal_dt"]).dt.strftime("%Y-%m-%d")
    df_p["jam_masuk"] = df_p["timestamp_input"].dt.strftime("%H:%M:%S")
    df_p["jam_desimal"] = (
        df_p["timestamp_input"].dt.hour
        + df_p["timestamp_input"].dt.minute / 60.0
        + df_p["timestamp_input"].dt.second / 3600.0
    ).round(3)
    df_p["jumlah_masuk"] = df_p["jumlah_masuk"].astype(int)
    df_p["is_ayam"] = (df_p["nama_bahan"].str.strip() != "Tahu").astype(int)
    df_p = df_p.drop(columns=["tanggal_dt"]).sort_values(["tanggal", "timestamp_input", "nama_bahan"]).reset_index(drop=True)
    return df_p


def kalibrasi_omset_ke_potong(daily_stok: pd.DataFrame, df_sales: pd.DataFrame) -> dict:
    """Hitung faktor Rp/potong dari 25 hari buka November 2026 beserta akurasinya."""
    nov_cal = pd.merge(daily_stok, df_sales, on="tanggal", how="inner")
    nov_open = nov_cal[nov_cal["pemakaian_aktual_fisik"] > 0].copy()
    corr_omset = float(nov_open["pemakaian_aktual_fisik"].corr(nov_open["omset"]))
    corr_tx = float(nov_open["pemakaian_aktual_fisik"].corr(nov_open["jumlah_transaksi"]))
    rp_per_potong = float(nov_open["omset"].sum() / nov_open["pemakaian_aktual_fisik"].sum())

    nov_open["est_potong"] = (nov_open["omset"] / rp_per_potong).round().astype(int)
    cal_mae = float(mean_absolute_error(nov_open["pemakaian_aktual_fisik"], nov_open["est_potong"]))
    cal_mape = float(
        np.mean(np.abs(nov_open["pemakaian_aktual_fisik"] - nov_open["est_potong"]) / nov_open["pemakaian_aktual_fisik"]) * 100
    )

    return {
        "n_hari_kalibrasi": int(len(nov_open)),
        "total_potong_nov2026": int(nov_open["pemakaian_aktual_fisik"].sum()),
        "total_omset_nov2026": float(nov_open["omset"].sum()),
        "rp_per_potong": rp_per_potong,
        "corr_omset": corr_omset,
        "corr_tx": corr_tx,
        "cal_mae": cal_mae,
        "cal_mape": cal_mape,
    }


def tambah_fitur_kalender(df: pd.DataFrame) -> pd.DataFrame:
    """Fitur waktu, penanda penutupan gerbang 2026, periode kalender akademik UNY, dan encoding siklikal."""
    df["tahun"] = df["dt"].dt.year
    df["bulan"] = df["dt"].dt.month
    df["hari_dalam_bulan"] = df["dt"].dt.day
    df["hari_ke"] = df["dt"].dt.dayofweek  # 0=Senin .. 6=Minggu
    df["nama_hari"] = df["hari_ke"].map(NAMA_HARI_ID)
    df["minggu_ke"] = df["dt"].dt.isocalendar().week.astype(int)
    df["kuartal"] = df["dt"].dt.quarter
    df["is_akhir_pekan"] = df["hari_ke"].isin([5, 6]).astype(int)
    df["is_minggu_tutup"] = ((df["hari_ke"] == 6) & (df["is_buka"] == 0)).astype(int)

    # Penanda perubahan operasional 2026 (penutupan gerbang kampus & Sabtu tutup 18 minggu)
    df["is_setelah_penutupan_gerbang"] = (df["tanggal"] >= TANGGAL_PENUTUPAN_GERBANG).astype(int)
    df["is_sabtu_tutup_2026"] = (
        (df["hari_ke"] == 5)
        & (df["tanggal"] >= SABTU_TUTUP_2026[0])
        & (df["tanggal"] <= SABTU_TUTUP_2026[1])
    ).astype(int)

    # Hari tutup non-Minggu di luar Sabtu tutup rutin. Kolom ini diturunkan dari is_buka hari-H,
    # jadi hanya untuk analisis dan TIDAK dipakai sebagai fitur model (lihat DATA_DICTIONARY).
    df["is_libur_nasional_cuti"] = (
        (df["is_buka"] == 0) & (df["hari_ke"] != 6) & (df["is_sabtu_tutup_2026"] == 0)
    ).astype(int)

    # Periode kalender akademik dari rentang resmi di ds_config.py
    # (rincian tanggal kunci: Kalender-Akademik-UNY-Acuan-Periode-Analisis.md)
    def mask_rentang(ranges: list[tuple[str, str]]) -> pd.Series:
        m = pd.Series(False, index=df.index)
        for awal, akhir in ranges:
            m |= (df["tanggal"] >= awal) & (df["tanggal"] <= akhir)
        return m

    df["is_ramadhan_lebaran"] = mask_rentang(RAMADHAN_RANGES).astype(int)
    df["is_pkkmb_awal_gasal"] = mask_rentang(PKKMB_RANGES).astype(int)
    df["is_libur_semester"] = mask_rentang(LIBUR_SEMESTER_RANGES).astype(int)
    df["is_kuliah_aktif"] = (
        (df["is_libur_semester"] == 0) & (df["is_libur_nasional_cuti"] == 0)
    ).astype(int)

    # Urutan prioritas: tutup > Ramadhan > PKKMB > libur semester > kuliah aktif
    df["periode_akademik"] = np.select(
        [
            df["is_buka"] == 0,
            df["is_ramadhan_lebaran"] == 1,
            df["is_pkkmb_awal_gasal"] == 1,
            df["is_libur_semester"] == 1,
        ],
        ["tutup_operasional", "ramadhan_lebaran", "pkkmb_awal_gasal", "libur_semester"],
        default="kuliah_aktif",
    )

    df["dow_sin"] = np.sin(2 * np.pi * df["hari_ke"] / 7.0).round(6)
    df["dow_cos"] = np.cos(2 * np.pi * df["hari_ke"] / 7.0).round(6)
    df["month_sin"] = np.sin(2 * np.pi * df["bulan"] / 12.0).round(6)
    df["month_cos"] = np.cos(2 * np.pi * df["bulan"] / 12.0).round(6)
    return df


def tambah_fitur_historis_dan_baseline(df: pd.DataFrame) -> pd.DataFrame:
    """Fitur lag/rolling (shift 1, bebas leakage), split kronologis, baseline, dan fallback W11."""
    # Fitur historis murni masa lalu (strictly shift(1) -> zero data leakage)
    past = df["pemakaian_ayam"].shift(1)
    for lag in [1, 2, 3, 7, 14, 28]:
        df[f"lag_{lag}"] = df["pemakaian_ayam"].shift(lag).fillna(0.0).round(2)

    df["rolling_mean_7"] = past.rolling(7, min_periods=1).mean().fillna(0.0).round(2)
    df["rolling_std_7"] = past.rolling(7, min_periods=1).std().fillna(0.0).round(2)
    df["rolling_mean_14"] = past.rolling(14, min_periods=1).mean().fillna(0.0).round(2)
    df["rolling_mean_30"] = past.rolling(30, min_periods=1).mean().fillna(0.0).round(2)

    # Pembagian kronologis Train / Val / Test
    df["split_set"] = np.where(
        df["tanggal"] <= "2026-06-30",
        "train",
        np.where(df["tanggal"] <= "2026-09-30", "val", "test"),
    )

    # Baseline rata-rata per hari dalam seminggu (hanya dihitung dari split 'train')
    dow_means = df[df["split_set"] == "train"].groupby("hari_ke")["pemakaian_ayam"].mean()
    dow_means.loc[6] = 0.0
    df["baseline_dow_train"] = df["hari_ke"].map(dow_means).round(2)

    # Baseline adaptif 4 minggu terakhir pada hari yang sama (zero leakage)
    df["baseline_dow_recent28"] = (
        df.groupby("hari_ke")["pemakaian_ayam"]
        .transform(lambda s: s.shift(1).rolling(4, min_periods=1).mean())
        .fillna(0.0)
        .round(2)
    )
    df.loc[df["hari_ke"] == 6, "baseline_dow_recent28"] = 0.0

    # Fallback W11 versi produk: rata-rata pemakaian pada 7 hari buka terakhir sebelum hari
    # berjalan (hanya memakai data masa lalu, bebas leakage). Definisi yang sama dipakai view
    # SQL v_fallback_7hari_terakhir dan dashboard. Hari Minggu dipaksa 0 karena outlet tutup.
    open_vals = df.loc[df["is_buka"] == 1, "pemakaian_ayam"].to_numpy(dtype=float)
    csum_open = np.concatenate([[0.0], np.cumsum(open_vals)])
    k_open_before = (df["is_buka"].cumsum() - df["is_buka"]).to_numpy()
    lo_open = np.maximum(k_open_before - 7, 0)
    denom_open = np.maximum(k_open_before - lo_open, 1)
    df["fallback_7_hari_buka"] = np.round((csum_open[k_open_before] - csum_open[lo_open]) / denom_open, 2)
    df.loc[df["hari_ke"] == 6, "fallback_7_hari_buka"] = 0.0
    return df


def build_daily_dataset(
    df_sales: pd.DataFrame,
    df_stok: pd.DataFrame,
    df_pembelian: pd.DataFrame,
) -> tuple[pd.DataFrame, dict]:
    """Bangun dataset harian lengkap 2024-01-02 s.d. 2026-12-01 (basis porsi siap jual bersih 6.122)."""
    # Agregasi stok Nov 2026 per hari (kurangi 0,5 x Dada Lembut agar 230 Menthok bahan fillet tidak terhitung ganda)
    dl_fillet_menthok = (
        df_stok[df_stok["bahan"] == "Dada Lembut"]
        .set_index("tanggal")["pemakaian_aktual_fisik"]
        .floordiv(2)
    )
    daily_stok = df_stok.groupby("tanggal", as_index=False).agg(
        stok_awal_aktual=("stok_awal_bersih", "sum"),
        masuk_sup_lo=("masuk_sup_lo", "sum"),
        keluar_buku_s1=("keluar_shift_1", "sum"),
        keluar_buku_s2=("keluar_shift_2", "sum"),
        keluar_buku_dapur=("keluar_buku", "sum"),
        stok_akhir_fisik=("stok_akhir_fisik_bersih", "sum"),
        pemakaian_aktual_fisik=("pemakaian_aktual_fisik", "sum"),
        selisih_so_dilaporkan=("selisih_so_raw", lambda s: s.sum() if s.notna().any() else np.nan),
    )
    daily_stok["pemakaian_aktual_fisik"] = (
        daily_stok["pemakaian_aktual_fisik"]
        - daily_stok["tanggal"].map(dl_fillet_menthok).fillna(0).astype(int)
    )

    # Agregasi pembelian supplier ayam (exclude Tahu)
    daily_buy = (
        df_pembelian[df_pembelian["is_ayam"] == 1]
        .groupby("tanggal", as_index=False)
        .agg(masuk_supplier_ayam=("jumlah_masuk", "sum"))
    )

    cal_info = kalibrasi_omset_ke_potong(daily_stok, df_sales)
    rp_per_potong = cal_info["rp_per_potong"]

    # Grid kalender kontinu 2024-01-02 s.d. 2026-12-01
    full_dates = pd.date_range("2024-01-02", "2026-12-01", freq="D")
    df = pd.DataFrame({"dt": full_dates})
    df["tanggal"] = df["dt"].dt.strftime("%Y-%m-%d")

    df = df.merge(df_sales.drop(columns=["sumber_file"]), on="tanggal", how="left")
    df = df.merge(daily_stok, on="tanggal", how="left")
    df = df.merge(daily_buy, on="tanggal", how="left")

    df["is_buka"] = df["omset"].notna().astype(int)
    for col in ["item_sales", "void_sales", "discount_bill", "discount_item", "net_sales", "gross_sales", "omset", "avg_sales"]:
        df[col] = df[col].fillna(0.0)
    df["jumlah_transaksi"] = df["jumlah_transaksi"].fillna(0).astype(int)

    # Estimasi pemakaian terkalibrasi untuk seluruh hari buka
    df["pemakaian_estimasi_omset"] = np.where(
        df["is_buka"] == 1,
        np.round(df["omset"] / rp_per_potong),
        0.0,
    ).astype(int)

    # Target utama: pakai observasi fisik aktual saat Nov 2026, estimasi terkalibrasi di tanggal lain, 0 saat tutup
    has_nov_obs = (df["tanggal"] >= "2026-11-01") & (df["tanggal"] <= "2026-11-30")
    df["pemakaian_ayam"] = np.where(
        has_nov_obs,
        df["pemakaian_aktual_fisik"].fillna(0),
        df["pemakaian_estimasi_omset"],
    ).astype(int)

    df["sumber_pemakaian"] = np.where(
        df["is_buka"] == 0,
        "tutup_operasional",
        np.where(has_nov_obs, "aktual_so_nov2026", "estimasi_terkalibrasi_dretail"),
    )

    df = tambah_fitur_kalender(df)
    df = tambah_fitur_historis_dan_baseline(df)

    # Rapikan kolom opsional Nov 2026 agar tidak ada NaN jika tidak relevan, atau beri nilai jelas
    nov_cols = [
        "stok_awal_aktual", "masuk_sup_lo", "keluar_buku_s1", "keluar_buku_s2",
        "keluar_buku_dapur", "stok_akhir_fisik", "pemakaian_aktual_fisik",
        "selisih_so_dilaporkan", "masuk_supplier_ayam",
    ]
    for c in nov_cols:
        df[c] = df[c].fillna(-1).astype(int)

    return df, cal_info


def build_monthly_reconciliation(df: pd.DataFrame, raw_dir: Path | None = None) -> pd.DataFrame:
    """Bangun tabel rekonsiliasi bulanan terhadap file D'Retail Laporan Summary Sales."""
    rdir = _require_raw_dir(raw_dir)
    sales_files = sorted(rdir.glob("(AGS)Laporan_Summary_Sales_All_Branc-*.xlsx"))
    raw_rows = []
    for fpath in sales_files:
        wb = openpyxl.load_workbook(fpath, data_only=True)
        rows = list(wb.active.iter_rows(values_only=True))
        hdr_idx = next(i for i, r in enumerate(rows) if r[0] == "Date")
        for r in rows[hdr_idx + 1:]:
            if r[0] and str(r[0]).strip().upper() != "TOTAL":
                omset_val = float(r[10] or 0)
                avg_val = float(r[11] or 0)
                tx_val = int(round(omset_val / avg_val)) if avg_val > 0 else 0
                raw_rows.append({"ym": str(r[0])[:7], "omset_excel": omset_val, "tx_excel": tx_val})
        wb.close()

    df_raw_m = pd.DataFrame(raw_rows).groupby("ym", as_index=False).agg(
        hari_buka_dretail=("omset_excel", "count"),
        omset_dretail=("omset_excel", "sum"),
        transaksi_dretail=("tx_excel", "sum"),
    )

    df["ym"] = df["tanggal"].str[:7]
    df_ds_m = df[df["is_buka"] == 1].groupby("ym", as_index=False).agg(
        hari_buka_dataset=("is_buka", "sum"),
        omset_dataset=("omset", "sum"),
        transaksi_dataset=("jumlah_transaksi", "sum"),
        total_pemakaian_ayam=("pemakaian_ayam", "sum"),
    )
    df.drop(columns=["ym"], inplace=True)

    rec = df_raw_m.merge(df_ds_m, on="ym", how="outer")
    rec["selisih_omset_rp"] = (rec["omset_dataset"] - rec["omset_dretail"]).round(2)
    rec["selisih_omset_persen"] = np.where(
        rec["omset_dretail"] > 0,
        np.abs(rec["selisih_omset_rp"]) / rec["omset_dretail"] * 100.0,
        0.0,
    ).round(4)
    rec["status_w4"] = np.where(rec["selisih_omset_persen"] < 1.0, "LULUS (<1%)", "GAGAL")
    return rec.sort_values("ym").reset_index(drop=True)


def faktor_skala_periode(df: pd.DataFrame) -> tuple[float, float]:
    """Faktor skala periode dari rata-rata pemakaian hari buka per periode kalender
    akademik resmi, dengan rata-rata Kuliah Aktif sebagai pembanding (1,00):
    faktor_pkkmb = rata-rata PKKMB / rata-rata Kuliah Aktif;
    faktor_libur_ramadhan = rata-rata gabungan Libur Semester + Ramadhan / rata-rata Kuliah Aktif."""
    m = df[df["is_buka"] == 1].groupby("periode_akademik")["pemakaian_ayam"].mean()
    ka = float(m["kuliah_aktif"])
    f_pkkmb = round(float(m["pkkmb_awal_gasal"]) / ka, 2)
    sepi = df[
        (df["is_buka"] == 1)
        & (df["periode_akademik"].isin(["libur_semester", "ramadhan_lebaran"]))
    ]["pemakaian_ayam"].mean()
    f_sepi = round(float(sepi) / ka, 2)
    return f_pkkmb, f_sepi


def compute_safety_stock(
    df_stok: pd.DataFrame, faktor_pkkmb: float = 1.13, faktor_libur_ramadhan: float = 0.49
) -> pd.DataFrame:
    """Hitung Safety Stock (95% SL) dan Reorder Point (ROP) total (basis porsi bersih 6.122) & per 6 potongan ayam."""
    open_dates = df_stok.groupby("tanggal")["keluar_buku"].sum()
    open_dates = open_dates[open_dates > 0].index
    op = df_stok[df_stok["tanggal"].isin(open_dates)].copy()

    # Koreksi anomali Shift 1 Dada Lembut 23 Nov (tercatat keluar 20, fisik 0) & hilangkan 0,5 x DL dari agregat total
    op_s1_fix = op.copy()
    mask_dl23 = (op_s1_fix["tanggal"] == "2026-11-23") & (op_s1_fix["bahan"] == "Dada Lembut")
    op_s1_fix.loc[mask_dl23, "keluar_shift_1"] = 0

    dl_fillet_menthok = (
        op[op["bahan"] == "Dada Lembut"]
        .set_index("tanggal")["pemakaian_aktual_fisik"]
        .floordiv(2)
    )

    # Hitung agregat harian terbuka pada basis porsi siap jual bersih (6.122)
    daily = op_s1_fix.groupby("tanggal", as_index=False).agg(
        pemakaian_aktual_fisik=("pemakaian_aktual_fisik", "sum"),
        keluar_shift_1=("keluar_shift_1", "sum"),
        stok_akhir_fisik_bersih=("stok_akhir_fisik_bersih", "sum"),
    )
    fillet_vec = daily["tanggal"].map(dl_fillet_menthok).fillna(0).astype(int)
    daily["pemakaian_aktual_fisik"] = daily["pemakaian_aktual_fisik"] - fillet_vec
    daily["keluar_shift_1"] = daily["keluar_shift_1"] - fillet_vec

    # Shift 1 bersih (keluarkan outlier pencatatan kertas 3 Nov & koreksi 23 Nov DL)
    s1_clean = daily[daily["tanggal"] != "2026-11-03"]["keluar_shift_1"]
    rop_pagi_total = int(np.ceil(s1_clean.mean() + SERVICE_LEVEL_Z * s1_clean.std()))

    rows = []
    # 1) Baris Agregat Total (basis porsi siap jual bersih 6.122)
    mean_tot = float(daily["pemakaian_aktual_fisik"].mean())
    std_tot = float(daily["pemakaian_aktual_fisik"].std())
    max_tot = float(daily["pemakaian_aktual_fisik"].max())
    ss_stat_tot = int(np.ceil(SERVICE_LEVEL_Z * std_tot * np.sqrt(1.0)))
    # Dibulatkan ke atas ke kelipatan 10 potong agar mudah dipantau koordinator (97 -> 100)
    ss_praktis_tot = int(np.ceil(ss_stat_tot / KELIPATAN_PEMBULATAN_SS) * KELIPATAN_PEMBULATAN_SS)

    rows.append({
        "tingkat": "total_agregat",
        "nama_bahan": "Semua Potongan Ayam (Total)",
        "proporsi_persen": 100.0,
        "rata_rata_harian": round(mean_tot, 2),
        "std_deviasi_harian": round(std_tot, 2),
        "maksimum_harian": int(max_tot),
        "service_level_persen": 95.0,
        "lead_time_hari": 1.0,
        "safety_stock_statistik": ss_stat_tot,
        "safety_stock_rekomendasi": ss_praktis_tot,
        "rop_pagi_pra_supplier": rop_pagi_total,
        "rata_rata_stok_akhir_nov2026": round(float(daily["stok_akhir_fisik_bersih"].mean()), 1),
        "faktor_pkkmb": faktor_pkkmb,
        "faktor_libur_ramadhan": faktor_libur_ramadhan,
        "catatan_operasional": (
            f"Peringatan stok minimum aplikasi = {ss_praktis_tot} potong (basis 6.122 porsi siap jual bersih tanpa hitungan ganda 230 Menthok fillet, buffer 95% SL, lead time H+1). "
            f"Batas atas kesiapan penuh Shift 1 = {rop_pagi_total} potong; pemasok utama ayam tiba 10:00-12:00 WIB (order Cook ke Koordinator Pengadaan AGS mulai 16:00 WIB)."
        ),
    })

    # 2) Baris per 6 potongan ayam (SS & ROP tetap pada level fisik boks kulkas; proporsi pada basis 6.122 porsi jual bersih)
    total_net_all = float(daily["pemakaian_aktual_fisik"].sum())
    tot_fillet_menthok = int(dl_fillet_menthok.sum())
    op_s1_clean = op_s1_fix[op_s1_fix["tanggal"] != "2026-11-03"]
    for bahan in ORDER_POTONGAN:
        g = op[op["bahan"] == bahan]
        g_s1 = op_s1_clean[op_s1_clean["bahan"] == bahan]["keluar_shift_1"]
        mean_b = float(g["pemakaian_aktual_fisik"].mean())
        std_b = float(g["pemakaian_aktual_fisik"].std())
        max_b = int(g["pemakaian_aktual_fisik"].max())
        sum_b_net = float(g["pemakaian_aktual_fisik"].sum() - (tot_fillet_menthok if bahan == "Menthok" else 0))
        prop_b = float(sum_b_net / total_net_all * 100.0)
        ss_b = int(np.ceil(SERVICE_LEVEL_Z * std_b * np.sqrt(1.0)))
        rop_b = int(np.ceil(g_s1.mean() + SERVICE_LEVEL_Z * g_s1.std()))
        avg_end_b = float(g["stok_akhir_fisik_bersih"].mean())

        if bahan == "Menthok":
            cat_b = (
                f"Proporsi jual utuh {prop_b:.1f}% dari 6.122 porsi bersih (keluar boks fisik {mean_b:.1f} potong/hari mencakup 425 goreng utuh + 230 bahan fillet Dada Lembut). "
                f"Minimum buffer boks = {ss_b} potong (lead time H+1); batas atas Shift 1 = {rop_b} potong."
            )
        else:
            cat_b = (
                f"Proporsi {prop_b:.1f}% dari 6.122 porsi bersih. Minimum buffer {ss_b} potong (lead time H+1); "
                f"batas atas Shift 1 = {rop_b} potong (supplier tiba 10:00-12:00 WIB)."
            )

        rows.append({
            "tingkat": "per_potongan",
            "nama_bahan": bahan,
            "proporsi_persen": round(prop_b, 2),
            "rata_rata_harian": round(mean_b, 2),
            "std_deviasi_harian": round(std_b, 2),
            "maksimum_harian": max_b,
            "service_level_persen": 95.0,
            "lead_time_hari": 1.0,
            "safety_stock_statistik": ss_b,
            "safety_stock_rekomendasi": ss_b,
            "rop_pagi_pra_supplier": rop_b,
            "rata_rata_stok_akhir_nov2026": round(avg_end_b, 1),
            "faktor_pkkmb": faktor_pkkmb,
            "faktor_libur_ramadhan": faktor_libur_ramadhan,
            "catatan_operasional": cat_b,
        })

    return pd.DataFrame(rows)


def evaluate_baselines_and_features(df: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Evaluasi baseline vs Random Forest (dengan & tanpa fitur kalender akademik) bebas leakage."""
    feat_basic = ["hari_ke", "bulan", "lag_1", "lag_2", "lag_3", "lag_7", "lag_14"]
    # CATATAN AUDIT: is_libur_nasional_cuti, is_kuliah_aktif, dan is_sabtu_tutup_2026 SENGAJA
    # tidak dipakai sebagai fitur. Ketiganya turunan is_buka / pola tutup hari-H (is_libur_
    # nasional_cuti dihitung dari is_buka == 0, is_kuliah_aktif menurun darinya, dan batas
    # periode is_sabtu_tutup_2026 diturunkan dari pola data itu sendiri), jadi memakainya
    # sebagai input X adalah kebocoran hari-H (target leakage).
    feat_full = feat_basic + [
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

    train = df[df["split_set"] == "train"].copy()
    val = df[df["split_set"] == "val"].copy()
    test = df[df["split_set"] == "test"].copy()
    train_val = df[df["split_set"].isin(["train", "val"])].copy()

    # Fit RF Basic & RF Full pada train (untuk val) dan pada train+val (untuk test)
    rf_basic_val = RandomForestRegressor(n_estimators=200, max_depth=10, min_samples_leaf=3, random_state=RANDOM_STATE)
    rf_basic_val.fit(train[feat_basic], train["pemakaian_ayam"])

    rf_full_val = RandomForestRegressor(n_estimators=200, max_depth=10, min_samples_leaf=3, random_state=RANDOM_STATE)
    rf_full_val.fit(train[feat_full], train["pemakaian_ayam"])

    rf_basic_test = RandomForestRegressor(n_estimators=200, max_depth=10, min_samples_leaf=3, random_state=RANDOM_STATE)
    rf_basic_test.fit(train_val[feat_basic], train_val["pemakaian_ayam"])

    rf_full_test = RandomForestRegressor(n_estimators=200, max_depth=10, min_samples_leaf=3, random_state=RANDOM_STATE)
    rf_full_test.fit(train_val[feat_full], train_val["pemakaian_ayam"])

    def postproc(preds: np.ndarray, sub_df: pd.DataFrame) -> np.ndarray:
        out = np.clip(preds, 0.0, None)
        out[sub_df["hari_ke"].values == 6] = 0.0  # Outlet tutup setiap Minggu
        return np.round(out, 2)

    val["pred_rf_tanpa_kalender"] = postproc(rf_basic_val.predict(val[feat_basic]), val)
    val["pred_rf_dengan_kalender"] = postproc(rf_full_val.predict(val[feat_full]), val)

    test["pred_rf_tanpa_kalender"] = postproc(rf_basic_test.predict(test[feat_basic]), test)
    test["pred_rf_dengan_kalender"] = postproc(rf_full_test.predict(test[feat_full]), test)

    nov_test = test[(test["tanggal"] >= "2026-11-01") & (test["tanggal"] <= "2026-11-30")].copy()

    # Pastikan tidak ada prediksi negatif pada semua model/baseline
    model_cols = {
        "Fallback Rata-rata 7 Hari Buka Terakhir": "fallback_7_hari_buka",
        "Baseline Hari dalam Seminggu (train)": "baseline_dow_train",
        "Baseline Hari dalam Seminggu (28 hari terakhir)": "baseline_dow_recent28",
        "Random Forest (Tanpa Fitur Kalender Akademik)": "pred_rf_tanpa_kalender",
        "Random Forest (Dengan Fitur Kalender & Penutupan Gerbang)": "pred_rf_dengan_kalender",
    }

    eval_rows = []
    for seg_name, seg_df in [
        ("val (Jul-Sep 2026, 92 hari)", val),
        ("test (Okt-Des 2026, 62 hari)", test),
        ("test_aktual_nov2026 (30 hari)", nov_test),
    ]:
        for model_name, col in model_cols.items():
            y_true = seg_df["pemakaian_ayam"].values
            y_pred = seg_df[col].values
            assert np.all(y_pred >= 0), f"Prediksi negatif terdeteksi pada {model_name}"
            eval_rows.append({
                "segmen_evaluasi": seg_name,
                "model": model_name,
                "jumlah_hari": len(seg_df),
                "mae": round(float(mean_absolute_error(y_true, y_pred)), 2),
                "rmse": round(float(root_mean_squared_error(y_true, y_pred)), 2),
                "prediksi_minimum": round(float(np.min(y_pred)), 2),
                "prediksi_maksimum": round(float(np.max(y_pred)), 2),
            })

    # Simpan kolom prediksi ke df utama (khusus baris val & test) untuk dipakai visualisasi & Streamlit
    pred_df = pd.concat([
        val[["tanggal", "pred_rf_tanpa_kalender", "pred_rf_dengan_kalender"]],
        test[["tanggal", "pred_rf_tanpa_kalender", "pred_rf_dengan_kalender"]],
    ], ignore_index=True)

    return pd.DataFrame(eval_rows), pred_df


def plot_tren_bulanan(df: pd.DataFrame) -> None:
    """Grafik 1: Tren Omzet & Pemakaian Bulanan 2024-2026."""
    tmp = df.copy()
    tmp["ym"] = tmp["dt"].dt.to_period("M").dt.to_timestamp()
    m_agg = tmp.groupby("ym", as_index=False).agg(
        omset_juta=("omset", lambda s: s.sum() / 1e6),
        pemakaian_ribu=("pemakaian_ayam", lambda s: s.sum() / 1e3),
        mean_buka=("pemakaian_ayam", lambda s: s[s > 0].mean() if (s > 0).any() else 0),
    )
    m_agg = m_agg[m_agg["ym"] < "2026-12-01"]  # Des 2026 baru 1 hari

    fig, ax1 = plt.subplots(figsize=(12, 5.2), dpi=180)
    ax1.plot(m_agg["ym"], m_agg["mean_buka"], marker="o", lw=2.3, color=WARNA_UTAMA, label="Estimasi Terkalibrasi Omzet (Jan 2024–Okt 2026) & Aktual Fisik (Nov 2026)")
    ax1.axvline(pd.Timestamp(TANGGAL_PENUTUPAN_GERBANG), color="#DC2626", ls="--", lw=1.6, label="Kebijakan Penutupan Gerbang Kampus (Jun 2026)")
    for i, (awal, akhir) in enumerate(PKKMB_RANGES):
        ax1.axvspan(pd.Timestamp(awal), pd.Timestamp(akhir), color="#FEF3C7", alpha=0.55,
                    label="Periode PKKMB / Awal Gasal" if i == 0 else None)
    ax1.set_title("Tren Pemakaian Ayam per Hari Buka: Estimasi Kalibrasi (2024–Okt 2026) & Aktual (Nov 2026)", fontsize=12.2, fontweight="bold", pad=12)
    ax1.set_ylabel("Potong Ayam / Hari Buka", fontsize=10.5, fontweight="bold")
    ax1.set_xlabel("Bulan", fontsize=10.5)
    ax1.xaxis.set_major_locator(mdates.MonthLocator(interval=3))
    ax1.xaxis.set_major_formatter(mdates.DateFormatter("%b %Y"))
    plt.xticks(rotation=30, ha="right")
    ax1.legend(loc="upper right", fontsize=8.8)
    fig.tight_layout()
    fig.savefig(FIGURES_DIR / "01_tren_omzet_dan_pemakaian_bulanan_2024_2026.png")
    plt.close(fig)


def plot_pola_hari_shift(df: pd.DataFrame, df_stok: pd.DataFrame) -> None:
    """Grafik 2: Pola Hari dalam Seminggu & Shift 1 vs Shift 2."""
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12.5, 4.8), dpi=180, gridspec_kw={"width_ratios": [1.5, 1]})
    dow_order = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
    open_df = df[df["is_buka"] == 1]
    dow_2425 = open_df[open_df["tahun"] < 2026].groupby("nama_hari")["pemakaian_ayam"].mean().reindex(dow_order).fillna(0)
    dow_26 = open_df[open_df["tahun"] == 2026].groupby("nama_hari")["pemakaian_ayam"].mean().reindex(dow_order).fillna(0)
    x = np.arange(len(dow_order))
    w = 0.38
    ax1.bar(x - w / 2, dow_2425.values, width=w, color=WARNA_ABU, label="2024–2025 (Hari Buka)")
    ax1.bar(x + w / 2, dow_26.values, width=w, color=WARNA_UTAMA, label="2026 (Hari Buka)")
    ax1.set_xticks(x)
    ax1.set_xticklabels(dow_order)
    ax1.set_title("Rata-rata Pemakaian Ayam per Hari dalam Seminggu", fontsize=11.5, fontweight="bold")
    ax1.set_ylabel("Potong Ayam / Hari")
    ax1.legend(fontsize=9)

    # Shift 1 vs Shift 2 (Nov 2026 bersih: tanpa 3 Nov outlier, koreksi 23 Nov DL, & tanpa hitungan ganda fillet Menthok)
    stok_shift_fix = df_stok.copy()
    stok_shift_fix.loc[
        (stok_shift_fix["tanggal"] == "2026-11-23") & (stok_shift_fix["bahan"] == "Dada Lembut"),
        "keluar_shift_1",
    ] = 0
    dl_f_shift = (
        stok_shift_fix[stok_shift_fix["bahan"] == "Dada Lembut"]
        .set_index("tanggal")["pemakaian_aktual_fisik"]
        .floordiv(2)
    )
    nov_s = stok_shift_fix[stok_shift_fix["tanggal"] != "2026-11-03"].groupby("tanggal")[["keluar_shift_1", "keluar_shift_2"]].sum()
    nov_s = nov_s[nov_s.sum(axis=1) > 0].copy()
    nov_s["keluar_shift_1"] = nov_s["keluar_shift_1"] - dl_f_shift.reindex(nov_s.index).fillna(0).astype(int)
    s1_tot = float(nov_s["keluar_shift_1"].sum())
    s2_tot = float(nov_s["keluar_shift_2"].sum())
    ax2.bar(["Shift 1 (Pagi–Siang)", "Shift 2 (Sore–Malam)"], [s1_tot, s2_tot], color=[WARNA_UTAMA, WARNA_SEKUNDER], width=0.52)
    for idx, val in enumerate([s1_tot, s2_tot]):
        pct = val / (s1_tot + s2_tot) * 100
        ax2.text(idx, val + 80, f"{int(val):,} porsi\n({pct:.1f}%)", ha="center", va="bottom", fontweight="bold", fontsize=9.5)
    ax2.set_ylim(0, max(s1_tot, s2_tot) * 1.22)
    ax2.set_title("Proporsi Porsi Siap Jual per Shift (Nov 2026, Bersih)", fontsize=11.5, fontweight="bold")
    ax2.set_ylabel("Total Porsi Siap Jual (Potong)")
    fig.tight_layout()
    fig.savefig(FIGURES_DIR / "02_pola_hari_dan_shift_pemakaian_ayam.png")
    plt.close(fig)


def plot_kalender_akademik(df: pd.DataFrame) -> None:
    """Grafik 3: Dampak Kalender Akademik UNY."""
    per_labels = {
        "pkkmb_awal_gasal": "PKKMB & Awal Gasal\n(Kalender Resmi)",
        "kuliah_aktif": "Kuliah Aktif\nReguler",
        "ramadhan_lebaran": "Ramadhan &\nSyawal Awal",
        "libur_semester": "Libur Semester\n(Antar Semester)",
    }
    p_df = df[df["periode_akademik"].isin(per_labels.keys())].copy()
    p_df["periode_label"] = p_df["periode_akademik"].map(per_labels)
    order_p = list(per_labels.values())

    fig, ax = plt.subplots(figsize=(10.5, 4.8), dpi=180)
    sns.boxplot(data=p_df, x="periode_label", y="pemakaian_ayam", hue="periode_label", order=order_p,
                hue_order=order_p, palette="YlOrBr", dodge=False, ax=ax)
    if ax.get_legend() is not None:
        ax.get_legend().remove()
    means_p = p_df.groupby("periode_label")["pemakaian_ayam"].mean().reindex(order_p)
    for i, mval in enumerate(means_p.values):
        ax.text(i, mval + 8, f"Rata-rata: {mval:.0f} potong", ha="center", va="bottom", fontweight="bold", fontsize=9.0, color="#1E293B",
                bbox=dict(boxstyle="round,pad=0.2", fc="white", ec="#CBD5E1", alpha=0.9))
    ax.set_title("Distribusi Pemakaian Ayam Harian Berdasarkan Kalender Akademik UNY (Hari Buka)", fontsize=12, fontweight="bold")
    ax.set_xlabel("")
    ax.set_ylabel("Pemakaian Ayam Harian (Potong)")
    fig.tight_layout()
    fig.savefig(FIGURES_DIR / "03_dampak_kalender_akademik_uny.png")
    plt.close(fig)


def plot_komposisi_supplier(df_stok: pd.DataFrame, df_pembelian: pd.DataFrame) -> None:
    """Grafik 4: Komposisi Porsi Siap Jual Bersih (6.122) & Jam Datang Supplier."""
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12.5, 4.8), dpi=180)
    part_sum = df_stok.groupby("bahan")["pemakaian_aktual_fisik"].sum().reindex(ORDER_POTONGAN).copy()
    dl_fillet_tot = int(part_sum["Dada Lembut"]) // 2
    part_sum["Menthok"] = int(part_sum["Menthok"]) - dl_fillet_tot
    labels_p = [f"Menthok (Utuh)\n[+{dl_fillet_tot} fillet]" if b == "Menthok" else b for b in part_sum.index]
    bars = ax1.barh(labels_p[::-1], part_sum.values[::-1], color=WARNA_UTAMA)
    tot_p = part_sum.sum()
    for b in bars:
        v = b.get_width()
        ax1.text(v + 20, b.get_y() + b.get_height() / 2, f"{int(v):,} ({v/tot_p*100:.1f}%)", va="center", fontsize=9.5, fontweight="bold")
    ax1.set_xlim(0, part_sum.max() * 1.27)
    ax1.set_title("Komposisi Porsi Siap Jual Bersih Nov 2026 (Total 6.122)", fontsize=11.2, fontweight="bold")
    ax1.set_xlabel("Total Porsi Siap Jual Bersih (Potong)")

    sup_ayam = df_pembelian[df_pembelian["is_ayam"] == 1].copy()
    ax2.hist(sup_ayam["jam_desimal"], bins=12, color=WARNA_BIRU, edgecolor="white", alpha=0.88)
    med_hr = sup_ayam["jam_desimal"].median()
    ax2.axvline(med_hr, color="#DC2626", ls="--", lw=1.8, label=f"Median input nota: {int(med_hr):02d}:{int((med_hr%1)*60):02d} WIB (ayam tiba 10:00–12:00)")
    ax2.set_title("Distribusi Waktu Input Nota Pembelian Ayam (Nov–Des 2026)", fontsize=11.5, fontweight="bold")
    ax2.set_xlabel("Waktu Input Spreadsheet (WIB)")
    ax2.set_ylabel("Jumlah Baris Pembelian")
    ax2.legend(fontsize=8.6)
    fig.tight_layout()
    fig.savefig(FIGURES_DIR / "04_komposisi_6_potongan_dan_jadwal_supplier.png")
    plt.close(fig)


def plot_audit_selisih_so(df_stok: pd.DataFrame) -> None:
    """Grafik 5: Audit Selisih Stock Opname & Bug Spreadsheet Nov 2026."""
    so_daily = df_stok[df_stok["is_so_tercatat"] == 1].groupby("tanggal", as_index=False).agg(
        keluar_buku=("keluar_buku", "sum"),
        pemakaian_aktual=("pemakaian_aktual_fisik", "sum"),
        selisih_so=("selisih_so_raw", "sum"),
    )
    anom_dates = {"2026-11-03", "2026-11-14", "2026-11-16", "2026-11-23", "2026-11-26", "2026-11-27", "2026-11-28"}
    fig, ax = plt.subplots(figsize=(12, 4.9), dpi=180)
    colors_so = [
        "#DC2626" if dt in anom_dates else (WARNA_SEKUNDER if abs(v) > 0 else WARNA_HIJAU)
        for dt, v in zip(so_daily["tanggal"], so_daily["selisih_so"], strict=True)
    ]
    ax.bar(so_daily["tanggal"], so_daily["selisih_so"], color=colors_so)
    ax.axhline(0, color="#334155", lw=1)
    ax.annotate("1) Salah Tulis Kertas S1\n(+171 potong)", xy=("2026-11-03", 171), xytext=("2026-11-04", 138),
                arrowprops=dict(arrowstyle="->", color="#DC2626"), fontweight="bold", color="#DC2626", fontsize=8.8)
    ax.annotate("2) Sel SO Kosong DL\n(-20 lalu pantul +20)", xy=("2026-11-14", -20), xytext=("2026-11-08", -52),
                arrowprops=dict(arrowstyle="->", color="#DC2626"), fontweight="bold", color="#B45309", fontsize=8.6)
    ax.annotate("3) Selisih Catat 1 Batch DL\n(+20 potong)", xy=("2026-11-23", 20), xytext=("2026-11-17", 72),
                arrowprops=dict(arrowstyle="->", color="#DC2626"), fontweight="bold", color="#DC2626", fontsize=8.6)
    ax.annotate("4) Rumus Stok Awal H-2\n(-5, +43, +29 = +67 bersih)", xy=("2026-11-27", 43), xytext=("2026-11-20", 125),
                arrowprops=dict(arrowstyle="->", color="#DC2626"), fontweight="bold", color="#DC2626", fontsize=8.8)
    ax.set_title("Audit 4 Sumber Selisih Stok Ayam Harian pada Stock Opname Spreadsheet (Nov 2026)", fontsize=12, fontweight="bold")
    ax.set_ylabel("Selisih Stok Ayam SO (Potong)")
    plt.xticks(rotation=45, ha="right", fontsize=8.5)
    fig.tight_layout()
    fig.savefig(FIGURES_DIR / "05_audit_selisih_so_dan_bug_spreadsheet_nov2026.png")
    plt.close(fig)


def plot_kalibrasi(df: pd.DataFrame, cal_info: dict) -> None:
    """Grafik 6: Kalibrasi Omset -> Potong Ayam."""
    nov_m = df[(df["tanggal"] >= "2026-11-01") & (df["tanggal"] <= "2026-11-30") & (df["is_buka"] == 1)].copy()
    fig, ax = plt.subplots(figsize=(8.2, 5.2), dpi=180)
    x_om = nov_m["omset"] / 1e6
    y_act = nov_m["pemakaian_aktual_fisik"]
    ax.scatter(x_om, y_act, s=75, color=WARNA_UTAMA, alpha=0.88, edgecolors="white", linewidth=1, label="Observasi Fisik Harian (25 Hari Buka)")
    x_line = np.linspace(x_om.min() * 0.9, x_om.max() * 1.05, 100)
    y_line = (x_line * 1e6) / cal_info["rp_per_potong"]
    ax.plot(x_line, y_line, color=WARNA_BIRU, lw=2, ls="--", label=f"Garis Kalibrasi: 1 Potong = Rp {cal_info['rp_per_potong']:,.0f}")
    ax.text(
        0.04, 0.85,
        f"Pearson r = {cal_info['corr_omset']:.4f}\nMAE = {cal_info['cal_mae']:.2f} potong/hari\nMAPE = {cal_info['cal_mape']:.2f}%",
        transform=ax.transAxes, fontsize=10, fontweight="bold",
        bbox=dict(boxstyle="round,pad=0.4", fc="#F8FAFC", ec="#94A3B8"),
    )
    ax.set_title("Kalibrasi Konversi Omset D'Retail ke Pemakaian Ayam Aktual (Nov 2026)", fontsize=12, fontweight="bold")
    ax.set_xlabel("Omset Harian D'Retail (Juta Rupiah)")
    ax.set_ylabel("Pemakaian Ayam Aktual di Dapur (Potong)")
    ax.legend(loc="lower right", fontsize=9)
    fig.tight_layout()
    fig.savefig(FIGURES_DIR / "06_kalibrasi_omzet_ke_potong_ayam.png")
    plt.close(fig)


def plot_safety_stock(df_ss: pd.DataFrame) -> None:
    """Grafik 7: Rekomendasi Safety Stock vs Stok Akhir Berlebih AGS."""
    ss_parts = df_ss[df_ss["tingkat"] == "per_potongan"].set_index("nama_bahan").reindex(ORDER_POTONGAN)
    x = np.arange(len(ORDER_POTONGAN))
    w = 0.27
    fig, ax = plt.subplots(figsize=(11.5, 5), dpi=180)
    ax.bar(x - w, ss_parts["safety_stock_rekomendasi"], width=w, color=WARNA_HIJAU, label="Safety Stock Rekomendasi (Buffer 95% SL, Lead Time H+1)")
    ax.bar(x, ss_parts["rop_pagi_pra_supplier"], width=w, color=WARNA_SEKUNDER, label="Batas Atas Kesiapan Shift 1 (Supplier Tiba 10:00–12:00 WIB)")
    ax.bar(x + w, ss_parts["rata_rata_stok_akhir_nov2026"], width=w, color=WARNA_ABU, label="Rata-rata Stok Akhir Aktual AGS (Nov 2026)")
    for i, b_name in enumerate(ORDER_POTONGAN):
        ax.text(i - w, ss_parts.loc[b_name, "safety_stock_rekomendasi"] + 1.5, str(int(ss_parts.loc[b_name, "safety_stock_rekomendasi"])), ha="center", fontsize=8.5, fontweight="bold")
        ax.text(i, ss_parts.loc[b_name, "rop_pagi_pra_supplier"] + 1.5, str(int(ss_parts.loc[b_name, "rop_pagi_pra_supplier"])), ha="center", fontsize=8.5, fontweight="bold")
        ax.text(i + w, ss_parts.loc[b_name, "rata_rata_stok_akhir_nov2026"] + 1.5, f"{ss_parts.loc[b_name, 'rata_rata_stok_akhir_nov2026']:.0f}", ha="center", fontsize=8.5, fontweight="bold")
    ax.set_xticks(x)
    ax.set_xticklabels(ORDER_POTONGAN)
    ax.set_title("Rekomendasi Safety Stock & Stok Siap Pagi vs Sisa Stok Ayam Malam per Potongan", fontsize=12, fontweight="bold")
    ax.set_ylabel("Jumlah Stok Ayam (Potong)")
    ax.legend(fontsize=9)
    fig.tight_layout()
    fig.savefig(FIGURES_DIR / "07_rekomendasi_safety_stock_per_potongan.png")
    plt.close(fig)


def plot_evaluasi(df: pd.DataFrame, df_pred: pd.DataFrame, df_eval: pd.DataFrame) -> None:
    """Grafik 8: Evaluasi Baseline vs Random Forest pada Periode Uji (Okt-Des 2026)."""
    test_plot = df[df["split_set"] == "test"].merge(df_pred, on="tanggal", how="left")
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(13, 4.8), dpi=180, gridspec_kw={"width_ratios": [1.7, 1]})
    ax1.plot(test_plot["dt"], test_plot["pemakaian_ayam"], color="#0F172A", lw=2.2, label="Pemakaian Ayam Aktual & Kalibrasi")
    ax1.plot(test_plot["dt"], test_plot["baseline_dow_recent28"], color=WARNA_ABU, ls="--", lw=1.6, label="Rata-rata Hari Sama (28 Hari Terakhir)")
    ax1.plot(test_plot["dt"], test_plot["pred_rf_dengan_kalender"], color=WARNA_UTAMA, lw=1.9, label="Prediksi RF + Kalender UNY")
    ax1.set_title("Prediksi vs Pemakaian Ayam Aktual pada Data Uji (Okt–Des 2026)", fontsize=11.5, fontweight="bold")
    ax1.set_ylabel("Potong Ayam / Hari")
    ax1.xaxis.set_major_formatter(mdates.DateFormatter("%d %b"))
    plt.setp(ax1.xaxis.get_majorticklabels(), rotation=30, ha="right")
    ax1.legend(fontsize=8.5)

    eval_t = df_eval[df_eval["segmen_evaluasi"] == "test (Okt-Des 2026, 62 hari)"].copy()
    short_names = [
        "Fallback\n7 Hari",
        "Baseline\nDOW (Train)",
        "Baseline DOW\n(28 Hari)",
        "RF Tanpa\nKalender",
        "RF + Kalender\n& Gerbang",
    ]
    x_e = np.arange(len(eval_t))
    ax2.bar(x_e - 0.18, eval_t["mae"], width=0.36, color=WARNA_UTAMA, label="MAE (Potong Ayam)")
    ax2.bar(x_e + 0.18, eval_t["rmse"], width=0.36, color=WARNA_BIRU, label="RMSE (Potong Ayam)")
    for i, (m_v, r_v) in enumerate(zip(eval_t["mae"], eval_t["rmse"], strict=True)):
        ax2.text(i - 0.18, m_v + 1.5, f"{m_v:.1f}", ha="center", fontsize=8, fontweight="bold")
        ax2.text(i + 0.18, r_v + 1.5, f"{r_v:.1f}", ha="center", fontsize=8, fontweight="bold")
    ax2.set_xticks(x_e)
    ax2.set_xticklabels(short_names, fontsize=8.5)
    ax2.set_title("Tingkat Meleset Prediksi Pemakaian Ayam (Data Uji)", fontsize=11.5, fontweight="bold")
    ax2.set_ylabel("Error Prediksi (Potong Ayam / Hari)")
    ax2.legend(fontsize=8.8)
    fig.tight_layout()
    fig.savefig(FIGURES_DIR / "08_evaluasi_baseline_vs_forecasting_test.png")
    plt.close(fig)


def generate_figures(
    df: pd.DataFrame,
    df_stok: pd.DataFrame,
    df_pembelian: pd.DataFrame,
    df_ss: pd.DataFrame,
    df_eval: pd.DataFrame,
    df_pred: pd.DataFrame,
    cal_info: dict,
) -> None:
    """Simpan 8 grafik publikasi (PNG 180 DPI) ke reports/figures/."""
    sns.set_theme(style="whitegrid", context="notebook")
    plt.rcParams["figure.facecolor"] = "white"
    plt.rcParams["axes.edgecolor"] = "#CBD5E1"
    plot_tren_bulanan(df)
    plot_pola_hari_shift(df, df_stok)
    plot_kalender_akademik(df)
    plot_komposisi_supplier(df_stok, df_pembelian)
    plot_audit_selisih_so(df_stok)
    plot_kalibrasi(df, cal_info)
    plot_safety_stock(df_ss)
    plot_evaluasi(df, df_pred, df_eval)


def generate_sql_scripts(
    df: pd.DataFrame,
    df_stok: pd.DataFrame,
    df_pembelian: pd.DataFrame,
    df_ss: pd.DataFrame,
) -> None:
    """Buat file DDL & DML PostgreSQL yang siap dijalankan di Neon."""
    schema_sql = """-- ============================================================================
-- Skema Database Data Science - StokSarjana (Tim A26-CS281)
-- Target DBMS: PostgreSQL 15+ (Neon Serverless Postgres)
-- PIC: Muhamad Anggara Ramadhan & Afzaal Mawla Syamsher Ulhaq (Data Science)
-- ============================================================================

CREATE TABLE IF NOT EXISTS ds_pemakaian_ayam_harian (
    tanggal DATE PRIMARY KEY,
    is_buka SMALLINT NOT NULL CHECK (is_buka IN (0, 1)),
    omset NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (omset >= 0),
    jumlah_transaksi INTEGER NOT NULL DEFAULT 0 CHECK (jumlah_transaksi >= 0),
    avg_sales NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (avg_sales >= 0),
    pemakaian_estimasi_omset INTEGER NOT NULL DEFAULT 0 CHECK (pemakaian_estimasi_omset >= 0),
    pemakaian_aktual_fisik INTEGER NOT NULL DEFAULT -1,
    pemakaian_ayam INTEGER NOT NULL CHECK (pemakaian_ayam >= 0),
    sumber_pemakaian VARCHAR(40) NOT NULL,
    tahun SMALLINT NOT NULL,
    bulan SMALLINT NOT NULL CHECK (bulan BETWEEN 1 AND 12),
    hari_ke SMALLINT NOT NULL CHECK (hari_ke BETWEEN 0 AND 6),
    nama_hari VARCHAR(10) NOT NULL,
    periode_akademik VARCHAR(30) NOT NULL,
    is_akhir_pekan SMALLINT NOT NULL CHECK (is_akhir_pekan IN (0, 1)),
    is_libur_nasional_cuti SMALLINT NOT NULL CHECK (is_libur_nasional_cuti IN (0, 1)),
    is_ramadhan_lebaran SMALLINT NOT NULL CHECK (is_ramadhan_lebaran IN (0, 1)),
    is_pkkmb_awal_gasal SMALLINT NOT NULL CHECK (is_pkkmb_awal_gasal IN (0, 1)),
    is_libur_semester SMALLINT NOT NULL CHECK (is_libur_semester IN (0, 1)),
    is_kuliah_aktif SMALLINT NOT NULL CHECK (is_kuliah_aktif IN (0, 1)),
    is_setelah_penutupan_gerbang SMALLINT NOT NULL CHECK (is_setelah_penutupan_gerbang IN (0, 1)),
    is_sabtu_tutup_2026 SMALLINT NOT NULL CHECK (is_sabtu_tutup_2026 IN (0, 1)),
    dow_sin NUMERIC(9, 6) NOT NULL DEFAULT 0,
    dow_cos NUMERIC(9, 6) NOT NULL DEFAULT 0,
    month_sin NUMERIC(9, 6) NOT NULL DEFAULT 0,
    month_cos NUMERIC(9, 6) NOT NULL DEFAULT 0,
    lag_1 NUMERIC(8, 2) NOT NULL DEFAULT 0,
    lag_2 NUMERIC(8, 2) NOT NULL DEFAULT 0,
    lag_3 NUMERIC(8, 2) NOT NULL DEFAULT 0,
    lag_7 NUMERIC(8, 2) NOT NULL DEFAULT 0,
    lag_14 NUMERIC(8, 2) NOT NULL DEFAULT 0,
    lag_28 NUMERIC(8, 2) NOT NULL DEFAULT 0,
    rolling_mean_7 NUMERIC(8, 2) NOT NULL DEFAULT 0,
    rolling_std_7 NUMERIC(8, 2) NOT NULL DEFAULT 0,
    rolling_mean_14 NUMERIC(8, 2) NOT NULL DEFAULT 0,
    rolling_mean_30 NUMERIC(8, 2) NOT NULL DEFAULT 0,
    baseline_dow_train NUMERIC(8, 2) NOT NULL DEFAULT 0,
    baseline_dow_recent28 NUMERIC(8, 2) NOT NULL DEFAULT 0,
    fallback_7_hari_buka NUMERIC(8, 2) NOT NULL DEFAULT 0,
    split_set VARCHAR(10) NOT NULL CHECK (split_set IN ('train', 'val', 'test'))
);

CREATE TABLE IF NOT EXISTS ds_stok_potongan_harian (
    tanggal DATE NOT NULL,
    bahan VARCHAR(30) NOT NULL,
    stok_awal_buku INTEGER NOT NULL,
    stok_awal_bersih INTEGER NOT NULL,
    masuk_sup_lo INTEGER NOT NULL CHECK (masuk_sup_lo >= 0),
    keluar_shift_1 INTEGER NOT NULL CHECK (keluar_shift_1 >= 0),
    keluar_shift_2 INTEGER NOT NULL CHECK (keluar_shift_2 >= 0),
    keluar_buku INTEGER NOT NULL CHECK (keluar_buku >= 0),
    stok_akhir_buku INTEGER NOT NULL,
    stok_akhir_fisik_bersih INTEGER NOT NULL,
    pemakaian_aktual_fisik INTEGER NOT NULL CHECK (pemakaian_aktual_fisik >= 0),
    selisih_pencatatan_dapur INTEGER NOT NULL,
    flag_anomali VARCHAR(40) NOT NULL,
    PRIMARY KEY (tanggal, bahan)
);

CREATE TABLE IF NOT EXISTS ds_pembelian_supplier (
    id SERIAL PRIMARY KEY,
    timestamp_input TIMESTAMP NOT NULL,
    tanggal DATE NOT NULL,
    nama_bahan VARCHAR(30) NOT NULL,
    jumlah_masuk INTEGER NOT NULL CHECK (jumlah_masuk > 0),
    satuan VARCHAR(10) NOT NULL,
    jenis_masuk VARCHAR(40) NOT NULL,
    is_ayam SMALLINT NOT NULL CHECK (is_ayam IN (0, 1))
);

CREATE TABLE IF NOT EXISTS ds_safety_stock_parameter (
    nama_bahan VARCHAR(40) PRIMARY KEY,
    tingkat VARCHAR(20) NOT NULL,
    proporsi_persen NUMERIC(5, 2) NOT NULL,
    rata_rata_harian NUMERIC(7, 2) NOT NULL,
    std_deviasi_harian NUMERIC(7, 2) NOT NULL,
    maksimum_harian INTEGER NOT NULL,
    service_level_persen NUMERIC(5, 2) NOT NULL,
    lead_time_hari NUMERIC(4, 2) NOT NULL,
    safety_stock_statistik INTEGER NOT NULL,
    safety_stock_rekomendasi INTEGER NOT NULL,
    rop_pagi_pra_supplier INTEGER NOT NULL,
    rata_rata_stok_akhir_nov2026 NUMERIC(7, 1) NOT NULL,
    faktor_pkkmb NUMERIC(4, 2) NOT NULL,
    faktor_libur_ramadhan NUMERIC(4, 2) NOT NULL,
    catatan_operasional TEXT NOT NULL
);

CREATE OR REPLACE VIEW v_rekonsiliasi_bulanan AS
SELECT
    TO_CHAR(tanggal, 'YYYY-MM') AS bulan,
    COUNT(*) FILTER (WHERE is_buka = 1) AS hari_buka,
    SUM(omset) AS total_omset,
    SUM(jumlah_transaksi) AS total_transaksi,
    SUM(pemakaian_ayam) AS total_pemakaian_ayam,
    ROUND(AVG(pemakaian_ayam) FILTER (WHERE is_buka = 1), 2) AS rata_pemakaian_hari_buka
FROM ds_pemakaian_ayam_harian
GROUP BY TO_CHAR(tanggal, 'YYYY-MM')
ORDER BY bulan;

CREATE OR REPLACE VIEW v_fallback_7hari_terakhir AS
SELECT
    ROUND(AVG(pemakaian_ayam), 2) AS rata_rata_pemakaian_7_hari_buka
FROM (
    SELECT pemakaian_ayam
    FROM ds_pemakaian_ayam_harian
    WHERE is_buka = 1
    ORDER BY tanggal DESC
    LIMIT 7
) sub;
"""
    (SQL_DIR / "01_schema_postgresql.sql").write_text(schema_sql, encoding="utf-8")

    lines = [
        "-- ============================================================================",
        "-- Seed Data Bersih Data Science - StokSarjana (Tim A26-CS281)",
        "-- Dihasilkan otomatis oleh data-science/src/build_ds_deliverables.py",
        "-- ============================================================================",
        "BEGIN;",
        "",
    ]

    def sql_str(v: object) -> str:
        return "'" + str(v).replace("'", "''") + "'"

    # 1) Safety Stock Parameter
    lines.append("-- 1. Parameter Safety Stock & ROP")
    ss_cols = [
        "nama_bahan", "tingkat", "proporsi_persen", "rata_rata_harian", "std_deviasi_harian",
        "maksimum_harian", "service_level_persen", "lead_time_hari", "safety_stock_statistik",
        "safety_stock_rekomendasi", "rop_pagi_pra_supplier", "rata_rata_stok_akhir_nov2026",
        "faktor_pkkmb", "faktor_libur_ramadhan", "catatan_operasional",
    ]
    ss_update_set = ", ".join(f"{c} = EXCLUDED.{c}" for c in ss_cols if c != "nama_bahan")
    for _, r in df_ss.iterrows():
        vals = [
            sql_str(r["nama_bahan"]), sql_str(r["tingkat"]), str(r["proporsi_persen"]),
            str(r["rata_rata_harian"]), str(r["std_deviasi_harian"]), str(int(r["maksimum_harian"])),
            str(r["service_level_persen"]), str(r["lead_time_hari"]), str(int(r["safety_stock_statistik"])),
            str(int(r["safety_stock_rekomendasi"])), str(int(r["rop_pagi_pra_supplier"])),
            str(r["rata_rata_stok_akhir_nov2026"]), str(r["faktor_pkkmb"]), str(r["faktor_libur_ramadhan"]),
            sql_str(r["catatan_operasional"]),
        ]
        lines.append(
            f"INSERT INTO ds_safety_stock_parameter ({', '.join(ss_cols)}) "
            f"VALUES ({', '.join(vals)}) ON CONFLICT (nama_bahan) DO UPDATE SET {ss_update_set};"
        )

    # 2) Pemakaian Ayam Harian (1.065 baris dalam batch multi-row)
    lines.append("\n-- 2. Dataset Pemakaian Ayam Harian (2024-01-02 s.d. 2026-12-01)")
    daily_cols = [
        "tanggal", "is_buka", "omset", "jumlah_transaksi", "avg_sales",
        "pemakaian_estimasi_omset", "pemakaian_aktual_fisik", "pemakaian_ayam", "sumber_pemakaian",
        "tahun", "bulan", "hari_ke", "nama_hari", "periode_akademik",
        "is_akhir_pekan", "is_libur_nasional_cuti", "is_ramadhan_lebaran", "is_pkkmb_awal_gasal",
        "is_libur_semester", "is_kuliah_aktif", "is_setelah_penutupan_gerbang", "is_sabtu_tutup_2026",
        "dow_sin", "dow_cos", "month_sin", "month_cos",
        "lag_1", "lag_2", "lag_3", "lag_7", "lag_14", "lag_28",
        "rolling_mean_7", "rolling_std_7", "rolling_mean_14", "rolling_mean_30",
        "baseline_dow_train", "baseline_dow_recent28", "fallback_7_hari_buka", "split_set",
    ]
    batch_size = 100
    for start in range(0, len(df), batch_size):
        chunk = df.iloc[start:start + batch_size]
        val_tuples = []
        for _, r in chunk.iterrows():
            vt = [
                sql_str(r["tanggal"]), str(int(r["is_buka"])), f"{r['omset']:.2f}", str(int(r["jumlah_transaksi"])),
                f"{r['avg_sales']:.2f}", str(int(r["pemakaian_estimasi_omset"])), str(int(r["pemakaian_aktual_fisik"])),
                str(int(r["pemakaian_ayam"])), sql_str(r["sumber_pemakaian"]),
                str(int(r["tahun"])), str(int(r["bulan"])), str(int(r["hari_ke"])),
                sql_str(r["nama_hari"]), sql_str(r["periode_akademik"]),
                str(int(r["is_akhir_pekan"])), str(int(r["is_libur_nasional_cuti"])),
                str(int(r["is_ramadhan_lebaran"])), str(int(r["is_pkkmb_awal_gasal"])),
                str(int(r["is_libur_semester"])), str(int(r["is_kuliah_aktif"])),
                str(int(r["is_setelah_penutupan_gerbang"])), str(int(r["is_sabtu_tutup_2026"])),
                str(r["dow_sin"]), str(r["dow_cos"]), str(r["month_sin"]), str(r["month_cos"]),
                str(r["lag_1"]), str(r["lag_2"]), str(r["lag_3"]), str(r["lag_7"]), str(r["lag_14"]), str(r["lag_28"]),
                str(r["rolling_mean_7"]), str(r["rolling_std_7"]), str(r["rolling_mean_14"]), str(r["rolling_mean_30"]),
                str(r["baseline_dow_train"]), str(r["baseline_dow_recent28"]), str(r["fallback_7_hari_buka"]),
                sql_str(r["split_set"]),
            ]
            val_tuples.append("(" + ", ".join(vt) + ")")
        daily_update_set = ", ".join(f"{c} = EXCLUDED.{c}" for c in daily_cols if c != "tanggal")
        lines.append(
            f"INSERT INTO ds_pemakaian_ayam_harian ({', '.join(daily_cols)}) VALUES\n  "
            + ",\n  ".join(val_tuples)
            + f"\nON CONFLICT (tanggal) DO UPDATE SET {daily_update_set};"
        )

    # 3) Stok per Potongan Nov 2026
    lines.append("\n-- 3. Dataset Stok Harian per Potongan (Nov 2026, 180 baris)")
    stok_cols = [
        "tanggal", "bahan", "stok_awal_buku", "stok_awal_bersih", "masuk_sup_lo",
        "keluar_shift_1", "keluar_shift_2", "keluar_buku", "stok_akhir_buku",
        "stok_akhir_fisik_bersih", "pemakaian_aktual_fisik", "selisih_pencatatan_dapur", "flag_anomali",
    ]
    val_tuples = []
    for _, r in df_stok.iterrows():
        vt = [
            sql_str(r["tanggal"]), sql_str(r["bahan"]), str(int(r["stok_awal_buku"])),
            str(int(r["stok_awal_bersih"])), str(int(r["masuk_sup_lo"])),
            str(int(r["keluar_shift_1"])), str(int(r["keluar_shift_2"])), str(int(r["keluar_buku"])),
            str(int(r["stok_akhir_buku"])), str(int(r["stok_akhir_fisik_bersih"])),
            str(int(r["pemakaian_aktual_fisik"])), str(int(r["selisih_pencatatan_dapur"])),
            sql_str(r["flag_anomali"]),
        ]
        val_tuples.append("(" + ", ".join(vt) + ")")
    stok_update_set = ", ".join(f"{c} = EXCLUDED.{c}" for c in stok_cols if c not in ("tanggal", "bahan"))
    lines.append(
        f"INSERT INTO ds_stok_potongan_harian ({', '.join(stok_cols)}) VALUES\n  "
        + ",\n  ".join(val_tuples)
        + f"\nON CONFLICT (tanggal, bahan) DO UPDATE SET {stok_update_set};"
    )

    # 4) Pembelian Supplier (162 baris)
    lines.append("\n-- 4. Dataset Pembelian Supplier (162 baris, termasuk flag is_ayam)")
    lines.append("TRUNCATE TABLE ds_pembelian_supplier RESTART IDENTITY;")
    buy_cols = ["timestamp_input", "tanggal", "nama_bahan", "jumlah_masuk", "satuan", "jenis_masuk", "is_ayam"]
    val_tuples = []
    for _, r in df_pembelian.iterrows():
        vt = [
            sql_str(r["timestamp_input"].strftime("%Y-%m-%d %H:%M:%S")),
            sql_str(r["tanggal"]),
            sql_str(r["nama_bahan"]),
            str(int(r["jumlah_masuk"])),
            sql_str(r["satuan"]),
            sql_str(r["jenis_masuk"]),
            str(int(r["is_ayam"])),
        ]
        val_tuples.append("(" + ", ".join(vt) + ")")
    lines.append(
        f"INSERT INTO ds_pembelian_supplier ({', '.join(buy_cols)}) VALUES\n  "
        + ",\n  ".join(val_tuples)
        + ";"
    )

    lines.append("\nCOMMIT;")
    (SQL_DIR / "02_seed_data_postgresql.sql").write_text("\n".join(lines), encoding="utf-8")


def extract_referensi_menu_dretail(raw_dir: Path | None = None) -> pd.DataFrame | None:
    """Ekstrak tabel referensi konversi menu D'Retail -> potong ayam dari sampel Sales by Item April 2024-2026 (pendukung T2)."""
    rdir = _require_raw_dir(raw_dir)
    sbi_files = sorted(rdir.glob("Laporan_Sales_by_Item_April*.xlsx"))
    if not sbi_files:
        return None

    non_ayam_items = {
        "Kremesan",
        "Kentang Goreng",
        "TAHU 5",
        "TAHU 2",
        "Take Away",
        "nasi putih",
        "sambal geprek",
        "ES TEH FREE",
    }
    raw_items: list[dict[str, object]] = []
    for fpath in sbi_files:
        m_yr = re.search(r"(20\d{2})", fpath.stem)
        tahun_str = m_yr.group(1) if m_yr else fpath.stem.split()[-1]
        wb = openpyxl.load_workbook(fpath, data_only=True)
        rows = list(wb.active.iter_rows(values_only=True))
        wb.close()
        hdr_idx = next(i for i, r in enumerate(rows) if r[0] == "Transaction Date")
        for r in rows[hdr_idx + 1 :]:
            if not r[0] or str(r[0]).strip().upper() == "TOTAL":
                continue
            menu_name = re.sub(r"\s+", " ", str(r[1]).strip()) if r[1] else ""
            raw_menu = str(r[1]) if r[1] else ""
            kategori = str(r[3]).strip() if r[3] else ""
            qty_sold = int(r[6] or 0)
            qty_void = int(r[8] or 0)
            qty = qty_sold - qty_void
            price = float(r[7] or 0.0)
            if not raw_menu:
                continue
            raw_items.append(
                {
                    "menu_name": raw_menu,
                    "menu_norm": menu_name.lower(),
                    "kategori_dretail": kategori,
                    "qty": qty,
                    "qty_void": qty_void,
                    "price": price,
                    "tahun": tahun_str,
                }
            )

    df_raw = pd.DataFrame(raw_items)
    grouped_rows: list[dict[str, object]] = []
    for menu_exact, grp in df_raw.groupby("menu_name", sort=True):
        kat = str(grp["kategori_dretail"].mode().iloc[0])
        low = str(menu_exact).lower()
        is_non_ayam = (
            kat in ("Minuman", "Lain - Lain")
            or str(menu_exact).strip() in non_ayam_items
        )
        if is_non_ayam:
            potong = 0.0
            kelompok = "Non-Ayam"
            catatan = "Minuman/pelengkap/kemasan non-ayam (0 potong)."
        elif "lembut" in low:
            potong = 1.0
            kelompok = "Dada Lembut (Fillet Menthok 1:2)"
            catatan = "1 porsi menu Dada Lembut = 1 pcs Dada Lembut (hasil fillet dapur: 10 Menthok -> 20 pcs Dada Lembut)."
        elif kat == "PROMO" and "paha bawah" not in low:
            potong = 1.0
            kelompok = "Paket Promo Ayam"
            catatan = "Paket bundling 1 porsi ayam + nasi + minuman (Rp14.500-Rp20.000)."
        elif "dada" in low:
            potong = 1.0
            kelompok = "Dada (Dada Tulang / Menthok)"
            catatan = "Tercatat sebagai menu Dada di kasir (mencakup Dada Tulang maupun Menthok utuh yang tidak di-fillet)."
        elif "paha atas" in low:
            potong = 1.0
            kelompok = "Paha Atas"
            catatan = "1 porsi = 1 potong Paha Atas."
        elif "paha bawah" in low:
            potong = 1.0
            kelompok = "Paha Bawah"
            catatan = "1 porsi = 1 potong Paha Bawah."
        elif "sayap" in low:
            potong = 1.0
            kelompok = "Sayap"
            catatan = "1 porsi = 1 potong Sayap."
        else:
            potong = 1.0
            kelompok = "Paket Promo Ayam"
            catatan = "Menu paket ayam 1 potong."

        tahun_list = ",".join(sorted(grp["tahun"].unique().tolist()))
        grouped_rows.append(
            {
                "menu_name": menu_exact,
                "kategori_dretail": kat,
                "potong_per_porsi": potong,
                "kelompok_potongan_pos": kelompok,
                "harga_median_rp": int(round(float(grp["price"].median()))),
                "total_terjual_sampel_april": int(grp["qty"].sum()),
                "tahun_sampel": tahun_list,
                "catatan_konversi": catatan,
            }
        )

    return (
        pd.DataFrame(grouped_rows)
        .sort_values(["potong_per_porsi", "kelompok_potongan_pos", "total_terjual_sampel_april"], ascending=[False, True, False])
        .reset_index(drop=True)
    )


def main() -> None:
    ensure_dirs()
    print("[1/6] Ekstraksi & validasi data mentah UMKM...")
    df_sales, df_file_totals = extract_dretail_sales()
    df_stok, df_rekap_checks = extract_stok_pdfs()
    df_pembelian = extract_pembelian()

    print("[2/6] Integrasi, kalibrasi omset->potong ayam, & feature engineering...")
    df_daily, cal_info = build_daily_dataset(df_sales, df_stok, df_pembelian)

    print("[3/6] Rekonsiliasi bulanan D'Retail & perhitungan Safety Stock...")
    df_rekon = build_monthly_reconciliation(df_daily)
    f_pkkmb, f_sepi = faktor_skala_periode(df_daily)
    df_ss = compute_safety_stock(df_stok, f_pkkmb, f_sepi)

    print("[4/6] Evaluasi baseline vs fitur kalender akademik...")
    df_eval, df_pred = evaluate_baselines_and_features(df_daily)

    # Kontrak pemakaian_ayam_harian.csv tetap 58 kolom murni (40 kolom inti SQL + 18 kolom rincian audit); prediksi uji disimpan terpisah
    df_daily_out = df_daily.drop(columns=["dt"]).copy()

    # Asersi Kualitas & Validasi W4
    assert df_daily_out["tanggal"].is_unique, "Duplikat tanggal ditemukan!"
    assert len(df_daily_out) == 1065, f"Harus 1.065 hari, aktual {len(df_daily_out)}"
    assert df_daily_out.isna().sum().sum() == 0, f"Masih ada nilai NaN: {df_daily_out.isna().sum()}"
    assert (df_daily_out["pemakaian_ayam"] >= 0).all(), "Nilai pemakaian_ayam negatif!"
    assert df_rekon["selisih_omset_persen"].max() < 1.0, "Selisih rekonsiliasi >= 1%!"
    assert (df_rekap_checks["selisih_validasi"] == 0).all(), "Selisih PDF stok != 0!"
    assert (df_eval["prediksi_minimum"] >= 0).all(), "Ada prediksi negatif!"

    df_daily_out.to_csv(PROCESSED_DIR / "pemakaian_ayam_harian.csv", index=False)
    df_stok.to_csv(PROCESSED_DIR / "stok_harian_per_potongan_nov2026.csv", index=False)
    df_pembelian.to_csv(PROCESSED_DIR / "pembelian_supplier_bersih.csv", index=False)
    df_ss.to_csv(PROCESSED_DIR / "rekomendasi_safety_stock.csv", index=False)
    df_rekon.to_csv(PROCESSED_DIR / "rekonsiliasi_bulanan_dretail.csv", index=False)
    df_eval.to_csv(PROCESSED_DIR / "evaluasi_baseline_dan_fitur.csv", index=False)
    df_pred.to_csv(PROCESSED_DIR / "prediksi_evaluasi_harian.csv", index=False)

    df_menu_ref = extract_referensi_menu_dretail()
    if df_menu_ref is not None:
        df_menu_ref.to_csv(PROCESSED_DIR / "referensi_konversi_menu_dretail.csv", index=False)
        print(f"      -> Tabel referensi konversi menu D'Retail (T2): {len(df_menu_ref)} menu unik disimpan.")

    print("[5/6] Menghasilkan 8 grafik publikasi (PNG 180 DPI)...")
    generate_figures(df_daily, df_stok, df_pembelian, df_ss, df_eval, df_pred, cal_info)

    print("[6/6] Menghasilkan skrip DDL & DML PostgreSQL (Neon)...")
    generate_sql_scripts(df_daily_out, df_stok, df_pembelian, df_ss)

    print("\n=== RINGKASAN VERIFIKASI PIPELINE DS ===")
    print(f"Total hari berurutan dataset harian : {len(df_daily_out)} ({df_daily_out['tanggal'].min()} s.d. {df_daily_out['tanggal'].max()})")
    print(f"Total hari buka D'Retail          : {int(df_daily_out['is_buka'].sum())} hari | Total transaksi: {int(df_daily_out['jumlah_transaksi'].sum()):,}")
    print(f"Max selisih rekonsiliasi bulanan  : {df_rekon['selisih_omset_persen'].max():.4f}% (Syarat W4: < 1.00%)")
    print(f"Kalibrasi Omset -> Potong Ayam    : Rp {cal_info['rp_per_potong']:,.2f}/potong (r={cal_info['corr_omset']:.4f}, MAE={cal_info['cal_mae']:.2f}, MAPE={cal_info['cal_mape']:.2f}%)")
    print(f"Safety Stock Total Rekomendasi    : {int(df_ss.iloc[0]['safety_stock_rekomendasi'])} potong (statistik={int(df_ss.iloc[0]['safety_stock_statistik'])}) | ROP Pagi={int(df_ss.iloc[0]['rop_pagi_pra_supplier'])} potong")
    print("\n=== EVALUASI BASELINE VS RANDOM FOREST (TEST OKT-DES 2026) ===")
    print(df_eval[df_eval["segmen_evaluasi"] == "test (Okt-Des 2026, 62 hari)"][["model", "mae", "rmse", "prediksi_minimum"]].to_string(index=False))


if __name__ == "__main__":
    main()
