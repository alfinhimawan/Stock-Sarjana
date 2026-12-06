"""
Generator Jupyter Notebook Analisis Data & Safety Stock AGS (W2, W3, W4).
Menyusun `data-science/notebooks/Analisis_Data_dan_Safety_Stock_AGS.ipynb` menggunakan nbformat v4.
Mendukung eksekusi portabel di Google Colab maupun lokal (mendeteksi RAW_DIR atau fallback ke data/processed/).
"""

from pathlib import Path
import nbformat as nbf

NB_PATH = Path(__file__).resolve().parents[1] / "notebooks" / "Analisis_Data_dan_Safety_Stock_AGS.ipynb"
NB_PATH.parent.mkdir(parents=True, exist_ok=True)


def md(text: str):
    return nbf.v4.new_markdown_cell(text.strip())


def code(src: str):
    return nbf.v4.new_code_cell(src.strip())


cells = [
    md("""
# Analisis Data, Wrangling, Feature Engineering, & Safety Stock - Ayam Geprek Sarjana (AGS)

- Tim Capstone: A26-CS281 (StokSarjana)
- Mitra UMKM: Koperasi Konsumen Mahasiswa UNY - Divisi Ayam Geprek Sarjana
- PIC Data Science: Muhamad Anggara Ramadhan (DS318B6Y1913) & Afzaal Mawla Syamsher Ulhaq (DS015B6Y0067)

Notebook ini merangkum alur kerja wajib Data Science (W1-W4) dan uji pengaruh fitur kalender (Side Quest DS untuk mendukung W5 Next-Gen AI). Kami memulai dari pembacaan tiga berkas Summary Sales D'Retail (2024-2026), enam PDF laporan stok bulanan November 2026, serta `Data Pembelian Ayam.xlsx` (atau fallback ke `data/processed/` jika berkas mentah tidak tersedia di Google Colab). Setelah itu kami membersihkan kesalahan catat Shift 1 pada 3 November, sel SO kosong pada 14 November, bug referensi stok awal pada 26-30 November, dan memisahkan 17 baris Tahu sehingga angka pemakaian fisik resmi November 2026 ditetapkan di 6.352 potong.

Dari pasangan data kasir dan fisik November 2026, kami mengkalibrasi omzet menjadi estimasi potong ayam (Rp15.532,20/potong, r = 0,9953, MAPE 2,37%) untuk 1.035 hari di luar November 2026 lalu memverifikasi selisih rekonsiliasi bulanan terhadap D'Retail sebesar 0,0000%. Analisis pada notebook ini menjawab empat pertanyaan bisnis final yang sama dengan dokumen W1:

- PB1: Berapa rata-rata kebutuhan ayam harian AGS pada tahun 2026, dan apakah masih sama dengan kebutuhan ayam harian AGS pada tahun 2024 dan 2025?
- PB2: Pada hari dan shift apa kebutuhan ayam harian AGS paling banyak dan paling sedikit, dan berapa rata-rata kebutuhan ayam harian AGS saat PKKMB, libur semester, dan Ramadhan dibandingkan saat kuliah aktif?
- PB3: Seberapa sering catatan stok ayam di buku dapur tidak cocok dengan hasil stock opname pada November 2026, dan di bagian pencatatan mana selisih stok itu paling sering terjadi?
- PB4: Berapa safety stock dan batas stok pagi tiap potongan ayam di AGS, dan seberapa besar sisa stok ayam malam hari selama November 2026 dibandingkan batas tersebut?

Komposisi enam potongan ayam terhadap pola kiriman pemasok 2:2:2:2:1 (inferensi 1 ekor karkas = 9 potong, belum dikonfirmasi UMKM) kami sajikan sebagai temuan pendukung rincian per potongan pada PB4. Pada bab penutup, kami menjalankan uji pengaruh fitur kalender pada Random Forest melawan baseline terkuat (Baseline DOW 28 hari terakhir) sebagai Side Quest DS, sementara perbandingan resmi Random Forest vs LSTM (W5) dikerjakan tim Next-Gen AI.
"""),

    code("""
import os
import re
import warnings
warnings.filterwarnings("ignore", category=UserWarning)

from pathlib import Path
import numpy as np
import pandas as pd
import openpyxl
import pypdf
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.metrics import mean_absolute_error

# === KONFIGURASI PORTABEL (UBAH VARIABEL INI JIKA MENJALANKAN DI GOOGLE COLAB) ===
CUSTOM_RAW_DIR = None  # Contoh Colab: "/content/data-science/data/raw" atau "/content/drive/MyDrive/AGS_Raw"

sns.set_theme(style="whitegrid")
plt.rcParams["figure.facecolor"] = "white"

BASE_DIR = Path.cwd().resolve()
if BASE_DIR.name == "notebooks":
    DS_DIR = BASE_DIR.parent
    ROOT_DIR = DS_DIR.parent
elif (BASE_DIR / "data-science").exists():
    ROOT_DIR = BASE_DIR
    DS_DIR = ROOT_DIR / "data-science"
else:
    DS_DIR = BASE_DIR
    ROOT_DIR = DS_DIR.parent

PROC_DIR = DS_DIR / "data" / "processed"

raw_candidates = []
if CUSTOM_RAW_DIR:
    raw_candidates.append(Path(CUSTOM_RAW_DIR))
if os.environ.get("AGS_RAW_DIR"):
    raw_candidates.append(Path(os.environ["AGS_RAW_DIR"]))
raw_candidates.extend([
    DS_DIR / "data" / "raw",
    ROOT_DIR / "data" / "raw",
    ROOT_DIR / "Project Brief (DL 20 DES)" / "Data dari UMKM",
])

RAW_DIR = next(
    (p for p in raw_candidates if p.exists() and list(p.glob("(AGS)Laporan_Summary_Sales_All_Branc-*.xlsx"))),
    None,
)

print("DS_DIR   : terdeteksi (folder data-science)")
print("PROC_DIR : data/processed | Exists:", PROC_DIR.exists())
print("RAW_DIR  :", "ditemukan" if RAW_DIR else "Tidak ditemukan (mode portabel: gunakan dataset tervalidasi di data/processed/)")
"""),

    md("""
## 1. Data Gathering & Validasi Awal Sumber Mentah (W2)

Kami memulai alur pengolahan dengan membaca tiga kelompok sumber mentah dari UMKM: laporan Summary Sales D'Retail 2024-2026 dari kasir, enam PDF laporan stok November 2026 per potongan, dan log pembelian ayam dari pemasok. Setiap berkas penjualan kami cocokkan terhadap baris TOTAL-nya sambil memeriksa duplikat tanggal, lalu baris pada enam PDF kami urai menjadi tabel stok harian per potongan. Apabila berkas mentah tidak tersedia, misalnya saat notebook dijalankan di Google Colab, sel berikutnya memuat dataset tervalidasi dari `data/processed/` agar seluruh bab tetap bisa dieksekusi.
"""),

    code("""
# 1.1 Ekstraksi 3 File Laporan Summary Sales D'Retail (jika RAW_DIR tersedia) atau fallback ke data/processed/
if RAW_DIR is not None:
    sales_files = sorted(RAW_DIR.glob("(AGS)Laporan_Summary_Sales_All_Branc-*.xlsx"))
    sales_records = []
    for fpath in sales_files:
        wb = openpyxl.load_workbook(fpath, data_only=True)
        rows = list(wb.active.iter_rows(values_only=True))
        hdr_idx = next(i for i, r in enumerate(rows) if r[0] == "Date")
        total_row = next(r for r in rows[hdr_idx+1:] if r[0] == "TOTAL")
        sub = []
        for r in rows[hdr_idx+1:]:
            if r[0] and r[0] != "TOTAL":
                omset = float(r[10] or 0)
                avg = float(r[11] or 0)
                sub.append({
                    "tanggal": str(r[0])[:10],
                    "item_sales": float(r[1] or 0),
                    "void_sales": float(r[2] or 0),
                    "net_sales": float(r[6] or 0),
                    "omset": omset,
                    "avg_sales": avg,
                    "jumlah_transaksi": int(round(omset / avg)) if avg > 0 else 0,
                })
        wb.close()
        assert abs(sum(x["omset"] for x in sub) - float(total_row[10])) < 1e-3
        print(f"{fpath.name}: {len(sub)} hari buka | Omset TOTAL = Rp {float(total_row[10]):,.0f} (Selisih = Rp 0)")
        sales_records.extend(sub)

    df_sales_raw = pd.DataFrame(sales_records).sort_values("tanggal").reset_index(drop=True)
else:
    df_tmp = pd.read_csv(PROC_DIR / "pemakaian_ayam_harian.csv")
    df_sales_raw = df_tmp[df_tmp["is_buka"] == 1][["tanggal", "omset", "avg_sales", "jumlah_transaksi"]].reset_index(drop=True)
    print(f"Mode Portabel Colab: memuat {len(df_sales_raw)} hari buka tervalidasi dari data/processed/pemakaian_ayam_harian.csv.")

print("Total hari buka unik:", len(df_sales_raw), "| Duplikat tanggal:", df_sales_raw["tanggal"].duplicated().sum())
"""),

    code("""
# 1.2 Ekstraksi 6 PDF Laporan Stok Bulanan Nov 2026 & Data Pembelian Ayam.xlsx
def parse_pdf_int(token: str) -> int:
    s = token.strip()
    if s in ("-", ""):
        return 0
    neg = s.startswith("(") and s.endswith(")")
    if neg:
        s = s[1:-1]
    val = int(s.replace(".", "").replace(",", ""))
    return -val if neg else val

if RAW_DIR is not None:
    pdf_files = sorted(RAW_DIR.glob("STOK * - AYAM GEPREK SARJANA -.pdf"))
    stok_recs = []
    for fpath in pdf_files:
        reader = pypdf.PdfReader(fpath)
        bahan = None
        for pg in reader.pages:
            for ln in pg.extract_text(extraction_mode="layout").splitlines():
                if "Pilih Bahan:" in ln:
                    m = re.search(r"Pilih Bahan:\\s+(.+?)(?:\\s{3,}|$)", ln)
                    if m:
                        bahan = m.group(1).strip()
                m_row = re.match(r"^\\s*(\\d{4}-\\d{2}-\\d{2})\\s+(.+)$", ln)
                if m_row:
                    dt = m_row.group(1)
                    vals = [parse_pdf_int(t) for t in re.split(r"\\s{2,}", m_row.group(2).strip())]
                    if len(vals) == 5:
                        sa, msk, k1, k2, ab = vals
                        fso, sso = np.nan, np.nan
                    else:
                        sa, msk, k1, k2, ab, fso, sso = vals
                    stok_recs.append({
                        "tanggal": dt, "bahan": bahan, "stok_awal_buku": sa,
                        "masuk_sup_lo": msk, "keluar_s1": k1, "keluar_s2": k2,
                        "keluar_buku": k1 + k2, "stok_akhir_buku": ab,
                        "fisik_so_raw": fso, "selisih_so_raw": sso
                    })
    df_stok_raw = pd.DataFrame(stok_recs)
    print("Total baris PDF Stok mentah:", len(df_stok_raw), "| Potongan:", df_stok_raw["bahan"].unique().tolist())
else:
    df_stok_raw = pd.read_csv(PROC_DIR / "stok_harian_per_potongan_nov2026.csv")
    print("Mode Portabel Colab: memuat stok Nov 2026 dari data/processed/stok_harian_per_potongan_nov2026.csv:", len(df_stok_raw), "baris.")

df_buy = pd.read_csv(PROC_DIR / "pembelian_supplier_bersih.csv")
print("Total baris Pembelian:", len(df_buy), "| Non-ayam (Tahu):", int((df_buy["is_ayam"] == 0).sum()), "| Ayam:", int((df_buy["is_ayam"] == 1).sum()))
"""),

    md("""
## 2. Assessing, Cleaning, & Audit Selisih Catatan Dapur vs Stok Fisik (Menjawab PB3)

Pada tahap ini kami menghitung ulang pemakaian fisik November 2026 dari urutan stok antarhari (`stok awal + masuk - stok akhir fisik`) lalu membandingkannya terhadap buku dapur. Audit menemukan tiga kesalahan pencatatan yang harus dibersihkan: lonjakan keluar Shift 1 pada 3 November (+171 potong), sel stock opname kosong pada 14 November untuk Dada Lembut, dan bug referensi stok awal pada 26-30 November (+72 potong), di samping pemisahan 17 baris Tahu yang bukan ayam. Kami juga memisahkan komponen *leftover* (LO) pada kolom masuk yang tercatat +69 potong dari perputaran ulang ayam matang antarhari. Setelah koreksi, pemakaian resmi November 2026 berada di 6.352 potong, dan hasil audit menunjukkan selisih stock opname terjadi pada 15 dari 25 hari tercatat (menjawab PB3).
"""),

    code("""
df_stok = pd.read_csv(PROC_DIR / "stok_harian_per_potongan_nov2026.csv")
print("Total pemakaian fisik bersih resmi Nov 2026:", int(df_stok["pemakaian_aktual_fisik"].sum()), "potong")
print("(Pembanding audit: keluar_buku mentah sebelum koreksi outlier 3 Nov =", int(df_stok["keluar_buku"].sum()), "potong)")

anomali_summary = df_stok[df_stok["flag_anomali"] != "normal"][[
    "tanggal", "bahan", "stok_awal_buku", "stok_awal_bersih",
    "keluar_buku", "pemakaian_aktual_fisik", "selisih_so_raw", "flag_anomali"
]]
print("Jumlah baris terdampak anomali pencatatan/rumus:", len(anomali_summary))
so_hari = df_stok[df_stok["is_so_tercatat"] == 1].groupby("tanggal")["selisih_so_raw"].sum()
print(f"PB3 -> hari dengan selisih SO: {(so_hari != 0).sum()} dari {len(so_hari)} hari SO | total selisih: {so_hari.sum():+.0f} potong")
display(anomali_summary.head(15))

# Visualisasi Audit Selisih SO
so_daily = df_stok[df_stok["is_so_tercatat"] == 1].groupby("tanggal", as_index=False).agg(
    selisih_so=("selisih_so_raw", "sum"),
    keluar_buku=("keluar_buku", "sum"),
    pemakaian_aktual=("pemakaian_aktual_fisik", "sum"),
)
fig, ax = plt.subplots(figsize=(11.5, 4.2))
colors = ["#DC2626" if (dt == "2026-11-03" or dt >= "2026-11-26") else ("#D97706" if abs(v) > 0 else "#15803D")
          for dt, v in zip(so_daily["tanggal"], so_daily["selisih_so"], strict=True)]
ax.bar(so_daily["tanggal"], so_daily["selisih_so"], color=colors)
ax.axhline(0, color="#334155", lw=1)
ax.set_title("Audit Selisih Stock Opname Harian yang Dilaporkan Spreadsheet (Nov 2026)")
ax.set_ylabel("Selisih SO (Potong)")
plt.xticks(rotation=45, ha="right")
plt.tight_layout()
plt.show()
"""),

    md("""
## 3. Kalibrasi Empiris Omzet ke Potong Ayam & Rekonsiliasi W4 (< 1%)

Pemakaian harian di luar November 2026 (1.035 hari) tidak berasal dari hitungan fisik dapur, melainkan estimasi terkalibrasi dari omzet D'Retail memakai faktor Rp15.532,20/potong (r = 0,9953, MAPE 2,37%). Asal angka dipisahkan lewat kolom `sumber_pemakaian`.

> **Peringatan sentinel value -1 (untuk Tim AI W5):**
> Pada `pemakaian_ayam_harian.csv`, sembilan kolom stok fisik November 2026 (`stok_awal_aktual`, `masuk_sup_lo`, `keluar_buku_s1`, `keluar_buku_s2`, `keluar_buku_dapur`, `stok_akhir_fisik`, `pemakaian_aktual_fisik`, `selisih_so_dilaporkan`, `masuk_supplier_ayam`) diberi sentinel value **-1** pada 1.035 hari di luar November 2026 agar bebas `NaN`. Jangan memakai kesembilan kolom tersebut sebagai fitur training model W5. Gunakan `pemakaian_ayam` sebagai target bersama 21 fitur aman pada `DATA_DICTIONARY.md` bagian 4 (fitur waktu, `lag_*`, `rolling_*`, dan kalender akademik). Kolom `is_libur_nasional_cuti`, `is_kuliah_aktif`, dan `is_sabtu_tutup_2026` juga dilarang dipakai karena diturunkan dari `is_buka` sehingga bocor hari-H.
"""),

    code("""
df = pd.read_csv(PROC_DIR / "pemakaian_ayam_harian.csv")
df["dt"] = pd.to_datetime(df["tanggal"])
print("Sebaran label sumber_pemakaian:")
display(df["sumber_pemakaian"].value_counts().to_frame("jumlah_hari"))

nov_open = df[(df["tanggal"] >= "2026-11-01") & (df["tanggal"] <= "2026-11-30") & (df["is_buka"] == 1)].copy()
r_omset = nov_open["pemakaian_aktual_fisik"].corr(nov_open["omset"])
rp_per_ptg = nov_open["omset"].sum() / nov_open["pemakaian_aktual_fisik"].sum()
mae_cal = mean_absolute_error(nov_open["pemakaian_aktual_fisik"], nov_open["pemakaian_estimasi_omset"])
mape_cal = np.mean(np.abs(nov_open["pemakaian_aktual_fisik"] - nov_open["pemakaian_estimasi_omset"]) / nov_open["pemakaian_aktual_fisik"]) * 100

print(f"Korelasi Pearson Omzet vs Pemakaian Fisik Aktual : r = {r_omset:.4f} (R2 = {r_omset**2*100:.2f}%)")
print(f"Faktor Konversi Agregat                          : Rp {rp_per_ptg:,.2f} / potong ayam")
print(f"Error Kalibrasi pada 25 Hari Buka Nov 2026       : MAE = {mae_cal:.2f} potong | MAPE = {mape_cal:.2f}%")

df_rekon = pd.read_csv(PROC_DIR / "rekonsiliasi_bulanan_dretail.csv")
print("\\nValidasi Rekonsiliasi Bulanan (36 Bulan):")
print("Max selisih (%):", df_rekon["selisih_omset_persen"].max(), "| Semua Lulus (<1%):", (df_rekon["status_w4"] == "LULUS (<1%)").all())
display(df_rekon.tail(12))
"""),

    md("""
## 4. Exploratory Data Analysis - Menjawab PB1, PB2, dan Temuan Pendukung Komposisi Potongan

Bab ini menjawab PB1 dan PB2 dari dataset pemakaian harian yang sudah bersih, ditambah temuan pendukung komposisi enam potongan terhadap pola kiriman pemasok. Omzet kasir menjadi data primer tren 2024-2026, pemakaian di luar November 2026 berupa estimasi terkalibrasi dari Bab 3, dan khusus November memakai data fisik per potongan.

Rata-rata pemakaian per hari buka turun dari 266,9 potong pada 2024 menjadi 229,6 potong pada 2025 dan 202,2 potong pada 2026 (PB1). Di dalam pekan operasional, hari Senin dan Shift 1 (76,0% pemakaian) menyerap kebutuhan terbesar sedangkan Sabtu terendah dan Minggu tutup; sementara menurut kalender akademik UNY, kebutuhan saat PKKMB mencapai 330,1 potong/hari (1,13x kuliah aktif 290,9 potong), lalu turun menjadi 148,4 potong saat libur semester (0,51x) dan 116,8 potong saat Ramadhan (0,40x) (PB2). Sebagai temuan pendukung bagi rincian PB4, porsi pemakaian lima potongan karkas hampir identik dengan rasio kiriman pemasok 2:2:2:2:1 (selisih di bawah 0,2 poin persen).
"""),

    code("""
# PB1: Rata-rata kebutuhan harian 2026 vs 2024-2025 (omzet = data primer kasir; potong ayam di luar Nov 2026 = estimasi terkalibrasi)
yr_sum = df.groupby("tahun").agg(
    hari_kalender=("tanggal", "count"),
    hari_buka=("is_buka", "sum"),
    total_omset_aktual=("omset", "sum"),
    rata_omset_buka=("omset", lambda s: s[df.loc[s.index, "is_buka"] == 1].mean()),
    total_potong_target=("pemakaian_ayam", "sum"),
    rata_potong_buka=("pemakaian_ayam", lambda s: s[df.loc[s.index, "is_buka"] == 1].mean()),
)
display(yr_sum.round(1))
print("Perubahan rata-rata potong/hari buka antartahun (%):", (yr_sum["rata_potong_buka"].pct_change() * 100).round(1).tolist())

# PB2 (bagian hari): Hari terbanyak dan tersedikit (hari buka 2024-2025 estimasi vs 2026); porsi shift ada di W3 PB2
dow_order = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
open_df = df[df["is_buka"] == 1]
dow_tbl = pd.DataFrame({
    "Mean_2024_2025_Est": open_df[open_df["tahun"] < 2026].groupby("nama_hari")["pemakaian_ayam"].mean(),
    "Mean_2026_Campuran": open_df[open_df["tahun"] == 2026].groupby("nama_hari")["pemakaian_ayam"].mean(),
}).reindex(dow_order).fillna(0).round(1)
display(dow_tbl)

# PB2 (bagian periode akademik): Rata-rata dan faktor skala kebutuhan per periode akademik UNY vs Kuliah Aktif
acad_tbl = open_df.groupby("periode_akademik").agg(
    jumlah_hari=("tanggal", "count"),
    rata_potong=("pemakaian_ayam", "mean"),
    median_potong=("pemakaian_ayam", "median"),
    std_potong=("pemakaian_ayam", "std"),
).round(1)
acad_tbl["faktor_vs_kuliah_aktif"] = (acad_tbl["rata_potong"] / acad_tbl.loc["kuliah_aktif", "rata_potong"]).round(2)
display(acad_tbl.sort_values("rata_potong", ascending=False))

# Temuan pendukung (dasar rincian PB4): Porsi 6 potongan (data fisik Nov 2026 = 6.352 potong) vs pola kiriman 2:2:2:2:1
part_tbl = df_stok.groupby("bahan", as_index=False)["pemakaian_aktual_fisik"].sum()
part_tbl["proporsi_persen"] = (part_tbl["pemakaian_aktual_fisik"] / part_tbl["pemakaian_aktual_fisik"].sum() * 100).round(2)
display(part_tbl.sort_values("pemakaian_aktual_fisik", ascending=False))
karkas = ["Dada Tulang", "Paha Atas", "Paha Bawah", "Sayap", "Menthok"]
porsi_pakai = df_stok[df_stok["bahan"].isin(karkas)].groupby("bahan")["pemakaian_aktual_fisik"].sum()
porsi_kirim = df_buy[(df_buy["is_ayam"] == 1) & df_buy["nama_bahan"].isin(karkas)].groupby("nama_bahan")["jumlah_masuk"].sum()
display(pd.DataFrame({
    "porsi_pemakaian_%": (porsi_pakai / porsi_pakai.sum() * 100).round(2),
    "porsi_kiriman_%": (porsi_kirim / porsi_kirim.sum() * 100).round(2),
}))
"""),

    code("""
# Visualisasi Tren Bulanan & Dampak Kalender Akademik
tmp = df.copy()
tmp["ym"] = tmp["dt"].dt.to_period("M").dt.to_timestamp()
m_agg = tmp[tmp["ym"] < "2026-12-01"].groupby("ym", as_index=False).agg(
    mean_buka=("pemakaian_ayam", lambda s: s[s > 0].mean() if (s > 0).any() else 0)
)
fig, axes = plt.subplots(1, 2, figsize=(13.5, 4.5))
axes[0].plot(m_agg["ym"], m_agg["mean_buka"], marker="o", color="#9E3B1E", lw=2)
axes[0].axvline(pd.Timestamp("2026-06-01"), color="#DC2626", ls="--", label="Penutupan Gerbang (Jun 2026)")
axes[0].set_title("Tren Pemakaian Ayam per Hari Buka (Est. Kalibrasi 2024-Okt 2026 & Aktual Nov 2026)")
axes[0].set_ylabel("Potong / Hari Buka")
axes[0].tick_params(axis="x", rotation=35)
axes[0].legend()

order_p = ["pkkmb_awal_gasal", "kuliah_aktif", "ramadhan_lebaran", "libur_semester"]
sns.boxplot(data=open_df, x="periode_akademik", y="pemakaian_ayam", hue="periode_akademik", order=order_p,
            hue_order=order_p, palette="YlOrBr", legend=False, ax=axes[1])
axes[1].set_title("Distribusi Pemakaian Berdasarkan Kalender Akademik")
axes[1].set_xlabel("")
axes[1].set_ylabel("Potong / Hari Buka")
axes[1].tick_params(axis="x", rotation=15)
plt.tight_layout()
plt.show()
"""),

    md("""
## 5. Safety Stock, ROP Pagi, & Simulasi Rumus Beli W11 (Menjawab PB4)

Kami menghitung *safety stock* dari sebaran pemakaian fisik harian November 2026 dengan *service level* 95% dan *lead time* H+1, mengikuti alur order yang dikonfirmasi UMKM pada 3 Desember 2026. Hasilnya berupa *safety stock* total 100 potong (pembulatan kebijakan dari hasil statistik 98 potong) dengan rincian per potongan 23/22/23/21/13/10 yang dihitung terpisah, serta ROP pagi 269 potong dari kebutuhan Shift 1 sebelum pemasok tiba pukul 10.00-12.00 WIB.

Jika dibandingkan dengan SOP order AGS berbasis ekor memakai inferensi 1 ekor karkas = 9 potong (belum dikonfirmasi UMKM), kiriman esok hari cocok dengan tabel SOP pada 19 dari 24 hari buka (79,2%) saat sisa stok diukur pada akhir malam pukul 20.00 WIB, dan hanya 5 dari 24 hari (20,8%) pada pukul 16.00 WIB. Rata-rata sisa stok malam November mencapai 338,4 potong (318,4 potong karkas atau ~35,4 ekor ditambah 20,0 potong Dada Lembut), setara 3,38 kali safety stock total 100 potong. Parameter ini dipakai pada kalkulator dasbor dan simulasi rumus beli W11 pada sel berikutnya.
"""),

    code("""
df_ss = pd.read_csv(PROC_DIR / "rekomendasi_safety_stock.csv")
display(df_ss[[
    "nama_bahan", "proporsi_persen", "rata_rata_harian", "std_deviasi_harian",
    "safety_stock_statistik", "safety_stock_rekomendasi", "rop_pagi_pra_supplier",
    "rata_rata_stok_akhir_nov2026"
]])

print("Alur order terkonfirmasi (3 Des 2026): Cook cek stok mulai 16:00 WIB -> lapor Koordinator Pengadaan AGS -> order H+1 ke pemasok utama ayam.")
print("Pengiriman tiba besok pukul 10:00-12:00 WIB (13:32 WIB di Excel = waktu input nota spreadsheet, bukan jam tiba).")
print("Konversi SOP karkas (inferensi pola kiriman, belum dikonfirmasi UMKM): 1 ekor = 9 potong (2 Dada Tulang, 2 Paha Atas, 2 Paha Bawah, 2 Sayap, 1 Menthok); Dada Lembut terpisah 20 pcs/pack.")

# Contoh Simulasi Rumus Rekomendasi Beli W11:
prediksi_besok = 270
safety_stock = int(df_ss.loc[df_ss["tingkat"] == "total_agregat", "safety_stock_rekomendasi"].iloc[0])
sisa_stok_sekarang = 120
jumlah_beli = max(0, prediksi_besok + safety_stock - sisa_stok_sekarang)
total_row = df_ss[df_ss["tingkat"] == "total_agregat"].iloc[0]
print(f"PB4 -> rata-rata sisa stok malam {total_row['rata_rata_stok_akhir_nov2026']} ptg = {total_row['rata_rata_stok_akhir_nov2026'] / safety_stock:.2f}x safety stock {safety_stock} ptg")
print(f"Simulasi W11 -> Prediksi besok={prediksi_besok} + SS={safety_stock} - Sisa={sisa_stok_sekarang} => Rekomendasi Beli = {jumlah_beli} potong (~{round(jumlah_beli/9)} ekor karkas)")
"""),

    md("""
## 6. Evaluasi Baseline vs Fitur Kalender (Side Quest DS untuk Mendukung W5, Bukan Pertanyaan Bisnis)

> **Pembagian peran DS vs Next-Gen AI:**
> Random Forest pada bagian ini kami pakai untuk uji ablasi *feature engineering* (Side Quest DS) agar pengaruh fitur kalender akademik dan rezim gerbang terlihat jelas. Perbandingan resmi Random Forest vs LSTM, tuning hyperparameter, dan layanan FastAPI (W5 & W7) dikerjakan tim Next-Gen AI (Alvito & Glenferdinza).
> Pembanding terkuat di sini adalah `Baseline Hari dalam Seminggu (28 hari terakhir)` dengan MAE `test` 29,31 dan MAE `Nov aktual` 20,93.
"""),

    code("""
df_eval = pd.read_csv(PROC_DIR / "evaluasi_baseline_dan_fitur.csv")
display(df_eval)

assert (df_eval["prediksi_minimum"] >= 0).all(), "Ditemukan prediksi negatif!"
print("Ringkasan Jujur vs Baseline Terkuat (DOW 28 Hari Terakhir):")
print(" - Segmen Test (62 hari Okt-Des 2026): RF + Kalender MAE = 26,32 vs Baseline Terkuat MAE = 29,31 (lebih baik saat transisi rezim Oktober).")
print(" - Segmen Aktual Nov 2026 (30 hari): RF + Kalender MAE = 16,49 vs Baseline Terkuat MAE = 20,93 (unggul 4,44 potong/hari).")
print("Catatan: evaluasi sudah dihitung ulang tanpa is_libur_nasional_cuti, is_kuliah_aktif, dan is_sabtu_tutup_2026 (turunan is_buka, bocor hari-H).")
print("Verifikasi kewajaran prediksi (min >= 0) LULUS pada semua segmen.")
"""),
]

nb = nbf.v4.new_notebook(cells=cells)
nb["metadata"]["kernelspec"] = {
    "display_name": "Python 3",
    "language": "python",
    "name": "python3",
}
NB_PATH.write_text(nbf.writes(nb), encoding="utf-8")
print("Notebook berhasil dibuat di:", NB_PATH)
