"""
Pemuatan dataset tervalidasi, perhitungan parameter kalibrasi, parser unggahan D'Retail (.xlsx/.csv),
dan kontrol filter sidebar untuk Dasbor Analisis Pemakaian Ayam StokSarjana.
"""

from __future__ import annotations

from typing import Any

import numpy as np
import openpyxl
import pandas as pd
import streamlit as st

from src.ds_config import (
    LABEL_TOTAL,
    NAMA_HARI_ID,
    ORDER_POTONGAN,
    TANGGAL_PENUTUPAN_GERBANG,
    label_periode,
)
from ui_theme import (
    OUTLIER_SHIFT1,
    PERIODE_LABEL,
    PROC_DIR,
    angka_id,
    get_logo_data_uri,
)

MUSIM_KAMPUS_KEYS = [
    "pkkmb_awal_gasal",
    "kuliah_aktif",
    "libur_semester",
    "ramadhan_lebaran",
]


def _tambah_musim_kalender(df: pd.DataFrame) -> pd.DataFrame:
    """Petakan musim kalender murni berdasarkan tanggal (termasuk hari tutup di dalam rentang Ramadhan/libur)."""
    out = df.copy()
    out["dt"] = pd.to_datetime(out["tanggal"])
    out["musim_kalender"] = [label_periode(str(t), 1) for t in out["tanggal"]]
    return out


@st.cache_data(max_entries=2)
def load_base_data() -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """Muat seluruh dataset tervalidasi beserta kurva prediksi evaluasi harian (tanpa melatih ulang model di runtime)."""
    df_daily = pd.read_csv(PROC_DIR / "pemakaian_ayam_harian.csv")
    df_daily = _tambah_musim_kalender(df_daily)
    df_stok = pd.read_csv(PROC_DIR / "stok_harian_per_potongan_nov2026.csv")
    df_buy = pd.read_csv(PROC_DIR / "pembelian_supplier_bersih.csv")
    df_ss = pd.read_csv(PROC_DIR / "rekomendasi_safety_stock.csv")
    df_eval = pd.read_csv(PROC_DIR / "evaluasi_baseline_dan_fitur.csv")

    df_pred_raw = pd.read_csv(PROC_DIR / "prediksi_evaluasi_harian.csv")
    df_pred = df_daily[
        ["tanggal", "dt", "nama_hari", "is_buka", "split_set", "pemakaian_ayam", "baseline_dow_recent28"]
    ].merge(df_pred_raw, on="tanggal", how="inner")
    df_pred["pred_rf_kalender"] = df_pred["pred_rf_dengan_kalender"].round(1)
    return df_daily, df_stok, df_buy, df_ss, df_eval, df_pred


@st.cache_data(max_entries=4)
def hitung_parameter(df_daily: pd.DataFrame, df_stok: pd.DataFrame, df_buy: pd.DataFrame) -> dict[str, Any]:
    """Turunkan angka kalibrasi, proporsi shift, dan jam input nota langsung dari CSV."""
    nov = df_daily[df_daily["sumber_pemakaian"] == "aktual_so_nov2026"]
    if nov.empty:
        buka_all = df_daily[df_daily["is_buka"] == 1]
        rp_per_potong = (
            float(buka_all["omset"].sum() / max(1.0, float(buka_all["pemakaian_ayam"].sum())))
            if not buka_all.empty and float(buka_all["omset"].sum()) > 0
            else 16115.74
        )
        corr = 0.9966
        mape = 1.89
        dl_tot_fallback = int(df_stok.loc[df_stok["bahan"] == "Dada Lembut", "pemakaian_aktual_fisik"].sum())
        total_nov = int(df_stok["pemakaian_aktual_fisik"].sum()) - (dl_tot_fallback // 2)
    else:
        rp_per_potong = float(nov["omset"].sum() / nov["pemakaian_ayam"].sum())
        est = (nov["omset"] / rp_per_potong).round()
        mape = float((np.abs(nov["pemakaian_ayam"] - est) / nov["pemakaian_ayam"]).mean() * 100)
        corr = float(nov["omset"].corr(nov["pemakaian_ayam"]))
        total_nov = int(nov["pemakaian_ayam"].sum())
    bersih = df_stok[df_stok["tanggal"] != OUTLIER_SHIFT1].copy()
    bersih.loc[
        (bersih["tanggal"] == "2026-11-23") & (bersih["bahan"] == "Dada Lembut"),
        "keluar_shift_1",
    ] = 0
    dl_fillet_s1 = int(bersih.loc[bersih["bahan"] == "Dada Lembut", "pemakaian_aktual_fisik"].sum()) // 2
    s1 = max(1.0, float(bersih["keluar_shift_1"].sum()) - dl_fillet_s1)
    s2 = float(bersih["keluar_shift_2"].sum())
    s2_per_bahan: dict[str, float] = {}
    for bahan_nm, grp_b in bersih.groupby("bahan"):
        bs1, bs2 = float(grp_b["keluar_shift_1"].sum()), float(grp_b["keluar_shift_2"].sum())
        s2_per_bahan[str(bahan_nm)] = bs2 / (bs1 + bs2) if (bs1 + bs2) > 0 else 0.0
    tot_dl = int(df_stok.loc[df_stok["bahan"] == "Dada Lembut", "pemakaian_aktual_fisik"].sum())
    tot_net = max(1.0, float(df_stok["pemakaian_aktual_fisik"].sum()) - (tot_dl // 2))
    tot_karkas = float(df_stok.loc[df_stok["bahan"] != "Dada Lembut", "pemakaian_aktual_fisik"].sum())
    jam_nota = df_buy.loc[df_buy["is_ayam"] == 1, "jam_desimal"].median()
    return {
        "rp_per_potong": rp_per_potong,
        "corr": corr,
        "mape": mape,
        "total_nov": total_nov,
        "porsi_karkas": tot_karkas / tot_net,
        "porsi_shift1": s1 / (s1 + s2),
        "porsi_shift2": s2 / (s1 + s2),
        "porsi_shift2_per_bahan": s2_per_bahan,
        "jam_nota": f"{int(jam_nota):02d}:{int((jam_nota % 1) * 60):02d}",
    }


def rasio_skala_potongan(ss_row: pd.Series, df_ss: pd.DataFrame) -> float:
    """Hitung rasio laju keluar boks fisik potongan terhadap total porsi bersih toko (agar Menthok incl. fillet selaras dengan SS & ROP)."""
    if str(ss_row["nama_bahan"]) == LABEL_TOTAL:
        return 1.0
    tot_rows = df_ss.loc[df_ss["nama_bahan"] == LABEL_TOTAL, "rata_rata_harian"]
    tot_mean = float(tot_rows.iloc[0]) if not tot_rows.empty else 0.0
    if tot_mean > 0:
        return float(ss_row["rata_rata_harian"]) / tot_mean
    return float(ss_row["proporsi_persen"]) / 100.0


def lengkapi_kolom_unggahan(df_new: pd.DataFrame, rp_per_potong: float) -> pd.DataFrame:
    """Isi kolom kalender, is_buka, periode akademik, dan musim kalender untuk baris unggahan baru."""
    df_new = df_new.copy()
    df_new["tanggal"] = pd.to_datetime(df_new["tanggal"]).dt.strftime("%Y-%m-%d")
    df_new = df_new.drop_duplicates(subset=["tanggal"], keep="last")
    df_new["dt"] = pd.to_datetime(df_new["tanggal"])
    for col in ["omset", "jumlah_transaksi", "avg_sales"]:
        if col not in df_new:
            df_new[col] = 0.0
        df_new[col] = pd.to_numeric(df_new[col], errors="coerce").fillna(0.0)
    if "pemakaian_ayam" not in df_new:
        df_new["pemakaian_ayam"] = (df_new["omset"] / rp_per_potong).round()
    df_new["pemakaian_ayam"] = pd.to_numeric(df_new["pemakaian_ayam"], errors="coerce").fillna(0).clip(lower=0).round().astype(int)
    if float(df_new["omset"].sum()) == 0.0 and float(df_new["pemakaian_ayam"].sum()) > 0:
        df_new["omset"] = (df_new["pemakaian_ayam"] * rp_per_potong).round(0)
    df_new["is_buka"] = ((df_new["pemakaian_ayam"] > 0) | (df_new["omset"] > 0)).astype(int)
    df_new["tahun"] = df_new["dt"].dt.year
    df_new["bulan"] = df_new["dt"].dt.month
    df_new["hari_ke"] = df_new["dt"].dt.dayofweek
    df_new["nama_hari"] = df_new["hari_ke"].map(NAMA_HARI_ID)
    df_new["periode_akademik"] = [
        label_periode(t, int(b)) for t, b in zip(df_new["tanggal"], df_new["is_buka"], strict=True)
    ]
    df_new["musim_kalender"] = [label_periode(t, 1) for t in df_new["tanggal"]]
    df_new["is_setelah_penutupan_gerbang"] = (df_new["tanggal"] >= TANGGAL_PENUTUPAN_GERBANG).astype(int)
    if "sumber_pemakaian" not in df_new:
        df_new["sumber_pemakaian"] = np.where(df_new["is_buka"] == 1, "unggahan_baru", "tutup_operasional")
    return df_new


def _lengkapi_deret_tanggal(df: pd.DataFrame, rp_per_potong: float) -> pd.DataFrame:
    """Pastikan hari tutup/Minggu yang tidak muncul di ekspor D'Retail tetap tercatat sebagai is_buka = 0."""
    if df.empty:
        return df
    d_min = pd.to_datetime(df["tanggal"]).min()
    d_max = pd.to_datetime(df["tanggal"]).max()
    all_dates = pd.date_range(d_min, d_max, freq="D").strftime("%Y-%m-%d")
    missing = sorted(set(all_dates) - set(df["tanggal"].astype(str)))
    if not missing:
        return _tambah_musim_kalender(df.sort_values("tanggal").reset_index(drop=True))
    gap_df = lengkapi_kolom_unggahan(
        pd.DataFrame({
            "tanggal": missing,
            "omset": 0.0,
            "avg_sales": 0.0,
            "jumlah_transaksi": 0,
            "pemakaian_ayam": 0,
            "sumber_pemakaian": "tutup_operasional",
        }),
        rp_per_potong,
    )
    merged = pd.concat([df, gap_df], ignore_index=True).sort_values("tanggal").reset_index(drop=True)
    return _tambah_musim_kalender(merged)


def parse_uploaded_file(uploaded_file: Any, rp_per_potong: float) -> pd.DataFrame | None:
    """Proses unggahan file D'Retail Summary Sales (.xlsx) atau CSV pemakaian harian secara aman."""
    name = uploaded_file.name.lower()
    if name.endswith(".csv"):
        try:
            up = pd.read_csv(uploaded_file)
        except Exception:
            st.error("File CSV tidak dapat dibaca. Pastikan format CSV valid dan tidak kosong.")
            return None
        if up.empty or not ({"tanggal", "pemakaian_ayam"}.issubset(up.columns) or {"tanggal", "omset"}.issubset(up.columns)):
            st.error("CSV harus memiliki kolom 'tanggal' beserta 'pemakaian_ayam' atau 'omset'.")
            return None
        parsed_dt = pd.to_datetime(up["tanggal"], errors="coerce")
        if parsed_dt.isna().any():
            st.error("Kolom 'tanggal' harus berformat tanggal valid (YYYY-MM-DD).")
            return None
        up = up.copy()
        up["tanggal"] = parsed_dt.dt.strftime("%Y-%m-%d")
        if "pemakaian_ayam" in up.columns:
            parsed_qty = pd.to_numeric(up["pemakaian_ayam"], errors="coerce")
            if parsed_qty.isna().any():
                st.error("Kolom 'pemakaian_ayam' mengandung nilai selain angka.")
                return None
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
                st.error("Sheet aktif pada file Excel tidak ditemukan.")
                return None
            rows = list(ws.iter_rows(values_only=True))
            wb.close()
        except Exception:
            st.error("File Excel tidak dapat dibuka. Pastikan berkas .xlsx tidak rusak.")
            return None
        hdr_idx = next((i for i, r in enumerate(rows) if r and str(r[0]).strip() == "Date"), None)
        if hdr_idx is None or len(rows[hdr_idx]) < 12:
            st.error(
                "Format Excel belum sesuai Summary Sales D'Retail (kolom 'Date', 'Omset', dan 'Average Sales' tidak ditemukan)."
            )
            return None
        recs = []
        for r in rows[hdr_idx + 1 :]:
            if not r or not r[0] or str(r[0]).strip().upper() == "TOTAL":
                continue
            if len(r) < 12:
                st.error("Struktur baris data pada Excel tidak lengkap (< 12 kolom Summary Sales D'Retail).")
                return None
            dt_parsed = pd.to_datetime(str(r[0])[:10], errors="coerce")
            if pd.isna(dt_parsed):
                st.error(f"Format tanggal tidak dikenali pada baris Excel: `{r[0]}`.")
                return None
            try:
                omset = float(r[10] or 0)
                avg_sales = float(r[11] or 0)
            except (TypeError, ValueError):
                st.error("Kolom Omset atau Average Sales pada Excel mengandung nilai selain angka.")
                return None
            recs.append({
                "tanggal": dt_parsed.strftime("%Y-%m-%d"),
                "omset": omset,
                "avg_sales": avg_sales,
                "jumlah_transaksi": round(omset / avg_sales) if avg_sales > 0 else 0,
                "sumber_pemakaian": "unggahan_baru_dretail",
            })
        if not recs:
            st.error("Tidak ada baris transaksi harian pada file Excel tersebut.")
            return None
        return lengkapi_kolom_unggahan(pd.DataFrame(recs), rp_per_potong)

    st.error("Format file tidak didukung. Gunakan file .xlsx D'Retail atau .csv.")
    return None


def sidebar_filter_dan_unggah(
    df_daily: pd.DataFrame, df_ss: pd.DataFrame, rp_per_potong: float
) -> tuple[pd.DataFrame, pd.DataFrame, pd.Series, str, dict[str, Any]]:
    logo_uri = get_logo_data_uri()
    logo_inner = (
        f'<img src="{logo_uri}" alt="Logo Ayam Geprek Sarjana" />'
        if logo_uri
        else '<span style="color:#FFFFFF; font-weight:700; font-size:15px;">AGS</span>'
    )

    # Siapkan urutan slot visual di sidebar agar Filter tetap di atas, namun unggahan diproses lebih dulu
    brand_slot = st.sidebar.container()
    filter_slot = st.sidebar.container()
    upload_slot = st.sidebar.container()
    account_slot = st.sidebar.container()

    with brand_slot:
        st.html(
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

    n_added = 0
    n_updated = 0
    mode_unggah = "Gabung & perbarui"
    upload_active = False

    with upload_slot:
        st.html('<p class="ss-sidebar-sec" style="margin-top:14px;">Pembaruan Data</p>')
        with st.expander("Unggah data kasir (.xlsx / .csv)"):
            uploaded = st.file_uploader(
                "Summary Sales D'Retail (.xlsx) atau CSV harian",
                type=["xlsx", "csv"],
                help=f"Omzet otomatis dikonversi ke potong ayam dengan patokan Rp{angka_id(rp_per_potong, 0)}/potong.",
            )
            if uploaded is not None:
                mode_unggah = st.segmented_control(
                    "Cara pakai data unggahan",
                    options=["Gabung & perbarui", "Khusus file unggahan"],
                    default="Gabung & perbarui",
                    required=True,
                    wrap=True,
                    key="mode_pakai_unggahan",
                ) or "Gabung & perbarui"
                df_new = parse_uploaded_file(uploaded, rp_per_potong)
                if df_new is not None and not df_new.empty:
                    upload_active = True
                    existing_dates = set(df_daily["tanggal"].astype(str))
                    new_dates = set(df_new["tanggal"].astype(str))
                    n_added = len(new_dates - existing_dates)
                    n_updated = len(new_dates & existing_dates)
                    if mode_unggah == "Khusus file unggahan":
                        df_daily = _lengkapi_deret_tanggal(df_new, rp_per_potong)
                        st.success(f"Menampilkan khusus file unggahan ({len(df_new)} baris tanggal).")
                    else:
                        sisa_lama = df_daily[~df_daily["tanggal"].astype(str).isin(new_dates)]
                        df_daily = _lengkapi_deret_tanggal(
                            pd.concat([sisa_lama, df_new], ignore_index=True),
                            rp_per_potong,
                        )
                        info_parts = []
                        if n_added > 0:
                            info_parts.append(f"{n_added} tanggal baru ditambahkan")
                        if n_updated > 0:
                            info_parts.append(f"{n_updated} tanggal diperbarui")
                        st.success(" · ".join(info_parts) + ".")

    min_d, max_d = df_daily["dt"].min().date(), df_daily["dt"].max().date()
    tahun_opts = sorted(df_daily["tahun"].astype(int).unique().tolist())
    periode_opts = [p for p in MUSIM_KAMPUS_KEYS if p in set(df_daily["musim_kalender"])]
    if not periode_opts:
        periode_opts = list(MUSIM_KAMPUS_KEYS)

    # Sinkronkan batas tanggal, tahun, dan musim secara otomatis saat file unggahan berubah
    upload_sig = f"{uploaded.name}:{uploaded.size}:{mode_unggah}" if (uploaded is not None and upload_active) else "base"
    if st.session_state.get("_last_upload_sig") != upload_sig:
        prev_sig = st.session_state.get("_last_upload_sig")
        st.session_state["_last_upload_sig"] = upload_sig
        if prev_sig is not None:
            st.session_state["filter_rentang_tgl"] = (min_d, max_d)
            st.session_state["filter_tahun"] = tahun_opts
            st.session_state["filter_periode"] = periode_opts

    st.session_state.setdefault("filter_rentang_tgl", (min_d, max_d))
    cur_val = st.session_state["filter_rentang_tgl"]
    if isinstance(cur_val, (list, tuple)) and len(cur_val) == 2:
        c0 = min(max(cur_val[0], min_d), max_d)
        c1 = min(max(cur_val[1], min_d), max_d)
        clamped_range = (min(c0, c1), max(c0, c1))
        if clamped_range != tuple(cur_val):
            st.session_state["filter_rentang_tgl"] = clamped_range
    else:
        st.session_state["filter_rentang_tgl"] = (min_d, max_d)

    st.session_state.setdefault("filter_tahun", tahun_opts)
    valid_th = [t for t in st.session_state["filter_tahun"] if t in tahun_opts]
    if valid_th != list(st.session_state["filter_tahun"]):
        st.session_state["filter_tahun"] = valid_th or tahun_opts

    st.session_state.setdefault("filter_periode", periode_opts)
    valid_pr = [p for p in st.session_state["filter_periode"] if p in periode_opts]
    if valid_pr != list(st.session_state["filter_periode"]):
        st.session_state["filter_periode"] = valid_pr or periode_opts

    with filter_slot:
        sel_potongan = st.selectbox(
            "Bagian ayam",
            [LABEL_TOTAL, *ORDER_POTONGAN],
            help="Pilih Semua Potongan untuk total pemakaian ayam toko, atau pilih satu potongan untuk melihat kebutuhannya sendiri.",
        )

        date_range = st.date_input(
            "Rentang tanggal",
            min_value=min_d,
            max_value=max_d,
            key="filter_rentang_tgl",
        )
        if isinstance(date_range, (list, tuple)) and len(date_range) == 2:
            start_d, end_d = pd.Timestamp(date_range[0]), pd.Timestamp(date_range[1])
        else:
            start_d, end_d = pd.Timestamp(min_d), pd.Timestamp(max_d)

        hanya_buka = st.toggle("Hanya hari toko buka", value=True, key="filter_hanya_buka")

        with st.expander("Tahun & musim kampus"):
            sel_tahun = st.pills(
                "Tahun",
                options=tahun_opts,
                selection_mode="multi",
                key="filter_tahun",
            )
            if not sel_tahun:
                sel_tahun = tahun_opts

            sel_periode = st.multiselect(
                "Musim kampus UNY",
                periode_opts,
                format_func=lambda k: PERIODE_LABEL.get(k, k),
                key="filter_periode",
            )
            if not sel_periode:
                sel_periode = periode_opts

    with account_slot:
        st.html(
            """
            <div class="ss-account-card">
              <div class="ss-account-row">
                <span class="ss-account-avatar" aria-hidden="true">KA</span>
                <div style="min-width:0;">
                  <div style="font-size:13px; font-weight:600; color:#1D1D1F; line-height:17px;">Koordinator AGS</div>
                  <div style="font-size:11px; color:#6E6E73; line-height:15px;">Kopma UNY</div>
                </div>
              </div>
              <div class="ss-account-meta">
                1 ekor karkas = 9 potong · Dada Lembut = 20 potong/batch<br/>
                Order ayam H+1 · Kiriman pemasok tiba 10.00–12.00 WIB
              </div>
            </div>
            """
        )

    mask_kalender = (
        (df_daily["dt"] >= start_d)
        & (df_daily["dt"] <= end_d)
        & (df_daily["tahun"].isin(sel_tahun))
        & (df_daily["musim_kalender"].isin(sel_periode))
    )
    df_kalender_f = df_daily[mask_kalender].copy()
    mask = mask_kalender & (df_daily["is_buka"] == 1) if hanya_buka else mask_kalender
    df_f = df_daily[mask].copy()

    ss_row = df_ss[df_ss["nama_bahan"] == sel_potongan].iloc[0]
    prop = rasio_skala_potongan(ss_row, df_ss)
    df_f["pemakaian_terfilter"] = (df_f["pemakaian_ayam"] * prop).round(1)
    df_kalender_f["pemakaian_terfilter"] = (df_kalender_f["pemakaian_ayam"] * prop).round(1)

    musim_dikecualikan = [PERIODE_LABEL[p] for p in periode_opts if p not in set(sel_periode)]
    filter_meta: dict[str, Any] = {
        "start_d": start_d,
        "end_d": end_d,
        "min_d": pd.Timestamp(min_d),
        "max_d": pd.Timestamp(max_d),
        "hanya_buka": bool(hanya_buka),
        "sel_tahun": sorted(int(t) for t in sel_tahun),
        "tahun_opts": tahun_opts,
        "sel_periode": list(sel_periode),
        "periode_opts": periode_opts,
        "musim_dikecualikan": musim_dikecualikan,
        "df_kalender_f": df_kalender_f,
        "upload_active": upload_active,
        "mode_unggah": mode_unggah,
        "n_added": n_added,
        "n_updated": n_updated,
        "rasio_skala": prop,
    }
    return df_daily, df_f, ss_row, sel_potongan, filter_meta
