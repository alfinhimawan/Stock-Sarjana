# Paket Data Science - StokSarjana (A26-CS281)

Folder ini menyimpan seluruh pekerjaan tim Data Science untuk proyek capstone StokSarjana dengan judul use case "Pengendalian Stok dan Pembelian Bahan Baku Ayam Geprek Sarjana - Unit Usaha Kopma UNY".

- PIC Data Science: Muhamad Anggara Ramadhan (DS318B6Y1913) dan Afzaal Mawla Syamsher Ulhaq (DS015B6Y0067)
- Cakupan Project Plan: W1, W2, W3, W4, Side Quest DS (evaluasi fitur dan dasbor T3), dan W14

> **Pembagian peran di tim:** Random Forest pada paket Data Science ini hanya kami pakai untuk menguji pengaruh fitur kalender akademik dan periode pasca-penutupan gerbang terhadap pemakaian ayam (Side Quest DS). Perbandingan model Random Forest vs LSTM, tuning parameter, pemilihan model produksi, dan layanan API FastAPI (W5 dan W7) dikerjakan tim Next-Gen AI (Alvito dan Glenferdinza) memakai dataset dari paket Data Science ini.

---

## 1. Ringkasan Temuan dan Hasil Utama

### Kalibrasi data kasir ke pemakaian ayam

Data kasir bersumber dari Laporan Summary Sales D'Retail selama 2024-2026 yang mencakup 861 hari buka dan 163.569 transaksi. Data kasir tersebut kami pasangkan dengan observasi stok fisik ayam November 2026 yang sudah dibersihkan, yakni 6.352 potong ayam yang terbagi ke enam potongan. Hasil kalibrasi tersebut menunjukkan korelasi r = 0,9953 dan faktor konversi Rp15.532,20 per potong ayam (MAE 5,32 potong/hari, MAPE 2,37%).

Agar asal setiap angka pemakaian ayam tetap terlacak, pelabelan sumber data tersebut kami jaga di kolom `sumber_pemakaian`. Data fisik aktual ayam hanya tersedia untuk 1-30 November 2026 (6.352 potong ayam bersih). Untuk 1.035 hari lainnya (Januari 2024-Oktober 2026 dan 1 Desember 2026), pemakaian ayam berupa estimasi terkalibrasi dari omzet D'Retail, bukan hitungan stok fisik ayam di dapur, dengan label `estimasi_terkalibrasi_dretail` dan nilai pemakaian ayam 0 saat outlet tutup.

### Audit pencatatan dapur November 2026

Audit laporan stok ayam November 2026 menemukan selisih antara catatan buku dapur dan hasil stock opname pada 15 dari 25 hari stock opname yang tercatat. Tiga kesalahan pencatatan menjadi penyebab utama perbedaan antara total buku mentah (6.554 potong ayam) dan angka pemakaian ayam fisik bersih (6.352 potong ayam):

- kesalahan catat kertas Shift 1 pada 3 November 2026 dengan selisih +171 potong ayam;
- sel Fisik SO yang dibiarkan kosong pada 14 November 2026 untuk Dada Lembut;
- bug referensi sel stok awal yang bergeser satu baris pada 26-30 November 2026, menimbulkan selisih palsu +72 potong ayam.

### Tren tahunan, pola hari, dan kalender akademik UNY

Angka pemakaian ayam harian pada hari buka (gabungan estimasi pemakaian ayam terkalibrasi 2024-Oktober 2026 dan data aktual November 2026) memperlihatkan penurunan bertahap dari 266,9 potong/hari pada 2024 menjadi 229,6 potong/hari pada 2025 dan 202,2 potong/hari pada 2026. Selain itu, penutupan gerbang kampus serta tutupnya outlet setiap Sabtu selama 13 Juni-10 Oktober 2026 ikut menekan rata-rata pemakaian ayam tahun 2026. Di dalam pekan operasional, Senin dan Shift 1 (76,0% pemakaian ayam) merupakan waktu paling padat, sedangkan Sabtu merupakan hari dengan pemakaian ayam terendah dan Minggu tutup rutin.

Bila dikelompokkan berdasarkan Kalender Akademik UNY, PKKMB dan Awal Gasal menjadi periode tertinggi dengan rata-rata 330,1 potong/hari (1,13x Kuliah Aktif), diikuti Kuliah Aktif 290,9 potong/hari, Libur Semester 148,4 potong/hari (0,51x), dan Ramadhan/Syawal 116,8 potong/hari (0,40x).

### Safety stock, ROP pagi, dan perbandingan dengan SOP AGS

Kami menetapkan batas stok minimum ayam untuk sistem (W10) sebesar 100 potong ayam untuk total semua potongan (dari hasil statistik 98 potong ayam, *service level* 95%, *lead time* H+1 terkonfirmasi). Rincian per potongan, dalam potong ayam, adalah Dada Tulang 23, Paha Atas 22, Paha Bawah 23, Sayap 21, Menthok 13, dan Dada Lembut 10. Angka total 100 potong ayam dihitung dari total semua potongan, sedangkan rinciannya dihitung dari sebaran pemakaian ayam tiap potongan, sehingga penjumlahan rincian (112 potong ayam) tidak menggantikan angka total; aplikasi memakai 100 potong ayam untuk ambang total dan angka rincian safety stock untuk ambang tiap potongan.

Angka-angka tersebut didukung konfirmasi UMKM pada 3 Desember 2026, yang memastikan bahwa staf dapur memeriksa stok ayam mulai pukul 16.00 WIB hingga tutup pukul 20.00 WIB, lalu Koordinator Pengadaan AGS memesan ayam H+1 ke Pemasok Utama Ayam. Kiriman ayam tiba esok hari pukul 10.00-12.00 WIB beserta nota, sedangkan pembayaran nota pembelian ayam ke kasir pusat dilakukan setiap hari Rabu (frekuensi per bulan tidak tercatat di berkas pembelian). Nilai tengah (median) timestamp di `Data Pembelian Ayam.xlsx`, yaitu 13:32 WIB, merupakan waktu input nota pembelian ayam ke spreadsheet, bukan jam tiba ayam. Karena itu, kami tetap memakai `rop_pagi_pra_supplier` 269 potong ayam sebagai batas atas aman kebutuhan Shift 1 penuh sebelum pemasok datang.

Sebagai pembanding, SOP order AGS memakai tabel berbasis ekor dari sisa stok ayam pukul 16.00 WIB: di atas 45 ekor tidak memesan, 35-44 ekor memesan 20 ekor, 25-34 ekor memesan 30 ekor, dan di bawah 25 ekor memesan 40 ekor. Untuk membandingkan satuan ekor dan potong, kami menyimpulkan konversi `1 ekor karkas = 9 potong ayam` dari pola kiriman data pembelian ayam (rasio 2:2:2:2:1; belum dikonfirmasi UMKM), sedangkan Dada Lembut terpisah 20 potong ayam per pack. Uji silang pada November 2026 menunjukkan kiriman ayam besok cocok dengan tabel SOP pada 19 dari 24 hari buka (79,2%) bila sisa stok ayam diukur pada akhir malam pukul 20.00 WIB, dan hanya 5 dari 24 hari (20,8%) bila sisa stok ayam diukur pukul 16.00 WIB. Dengan aturan statis tersebut, stok ayam bergerak pada rentang 25-45 ekor. Akibatnya, rata-rata sisa stok ayam malam mencapai 338,4 potong ayam, yakni 318,4 potong karkas (sekitar 35,4 ekor) dan 20,0 potong Dada Lembut, atau 3,38 kali safety stock total 100 potong ayam. Menjelang tutup, mulai pukul 19.30 WIB outlet melayani khusus *takeaway*; sisa ayam mentah masuk *freezer*, sedangkan ayam matang sisa (*leftover*/LO) masuk kulkas bila besok buka atau dibuang bila besok libur.

### Validasi W4 dan evaluasi fitur kalender

Untuk validasi W4, rekonsiliasi bulanan terhadap tiga berkas Summary Sales D'Retail selama 36 bulan menghasilkan selisih rekonsiliasi maksimum 0,0000%, sehingga lolos syarat di bawah 1%.

Selain validasi tersebut, pada evaluasi fitur (Side Quest DS) dibandingkan dengan baseline terkuat, yaitu Baseline DOW 28 hari terakhir (rata-rata pemakaian ayam pada hari yang sama dalam 4 minggu terakhir), Random Forest dengan 21 fitur aman mencapai MAE 26,32 dan RMSE 41,95 pada data uji 62 hari (Oktober-Desember 2026), lebih rendah dari baseline (29,31 dan 44,65), Random Forest tanpa kalender (MAE 29,33), maupun fallback prediksi pemakaian ayam 7 hari buka terakhir (MAE 49,91). Pada data November aktual (30 hari), MAE Random Forest mencapai 16,49, sedangkan MAE baseline 20,93 dan MAE fallback 36,71. Semua prediksi pemakaian ayam bernilai 0 atau lebih, dan tiga kolom turunan catatan tutup hari-H telah dikeluarkan dari daftar fitur (lihat kamus data).

---

## 2. Peringatan Penting Dataset (`pemakaian_ayam_harian.csv`)

> PERINGATAN SENTINEL VALUE -1 UNTUK TRAINING MODEL AI (W5):
> Di `pemakaian_ayam_harian.csv` terdapat sembilan kolom stok fisik ayam November 2026: `stok_awal_aktual`, `masuk_sup_lo`, `keluar_buku_s1`, `keluar_buku_s2`, `keluar_buku_dapur`, `stok_akhir_fisik`, `pemakaian_aktual_fisik`, `selisih_so_dilaporkan`, dan `masuk_supplier_ayam`. Pada 1.035 hari di luar November 2026, kesembilan kolom ini diisi dengan sentinel value -1 agar tidak mengandung NaN.
> Kesembilan kolom tersebut tidak boleh dipakai sebagai fitur training model forecasting pemakaian ayam. Fitur yang aman untuk training W5 adalah 21 fitur berikut: fitur waktu, kalender akademik dan periode pasca-penutupan gerbang, serta `lag_*` dan `rolling_*`, yang tersedia di seluruh 1.065 hari data tanpa sentinel value -1. Tiga kolom turunan catatan tutup hari-H (`is_libur_nasional_cuti`, `is_kuliah_aktif`, `is_sabtu_tutup_2026`) juga dilarang dipakai karena diturunkan dari `is_buka` sehingga membocorkan informasi hari-H. Daftar lengkapnya ada di kamus data (DATA_DICTIONARY).

---

## 3. Struktur Direktori

```text
data-science/
├── .streamlit/config.toml              # Tema Streamlit ramah embed React (root kerja)
├── README.md
├── requirements.txt
├── src/
│   ├── build_ds_deliverables.py        # Pipeline yang dapat dijalankan ulang (path portabel RAW_DIR)
│   ├── ds_config.py                    # Konstanta bersama: kalender akademik, potongan, Z
│   └── generate_notebook.py            # Generator notebook portabel Colab & lokal
├── data/processed/                     # 6 CSV bersih siap pakai AI & FS
├── sql/                                # DDL & DML PostgreSQL (Neon)
├── notebooks/
│   └── Analisis_Data_dan_Safety_Stock_AGS.ipynb
├── reports/figures/                    # 8 grafik PNG resolusi 180 DPI
├── docs/                               # W1, W2, W3, W4, Data Dictionary, & Draf Brief
└── dashboard/
    ├── .streamlit/config.toml          # Salinan tema saat dijalankan dari folder dashboard/
    └── app.py                          # Dasbor interaktif Streamlit (T3 + Side Quest DS)
```

---

## 4. Cara Menjalankan (Lokal dan Google Colab)

```bash
# 1. Instal dependensi
pip install -r data-science/requirements.txt

# 2. Jalankan pipeline end-to-end (opsional: set AGS_RAW_DIR atau taruh data mentah di data-science/data/raw/)
python data-science/src/build_ds_deliverables.py

# 3. Jalankan ulang notebook (di Google Colab memakai data/processed/ bila data mentah tidak tersedia)
python -m nbconvert --to notebook --execute --inplace data-science/notebooks/Analisis_Data_dan_Safety_Stock_AGS.ipynb

# 4. Jalankan dasbor interaktif Streamlit (T3)
streamlit run data-science/dashboard/app.py
```

### Memuat Dataset ke PostgreSQL (Neon)

1. `data-science/sql/01_schema_postgresql.sql`
2. `data-science/sql/02_seed_data_postgresql.sql`

---

## 5. Pemenuhan Checklist Tech Stack (Data Science)

- Main Quest (wajib): `W1_Analisis_Masalah_dan_Pertanyaan_Bisnis`, `W2_Catatan_Wrangling_dan_Dataset`, `src/build_ds_deliverables.py`, `Analisis_Data_dan_Safety_Stock_AGS.ipynb`, `W3_Laporan_Analisis_Temuan_dan_Safety_Stock`, `DATA_DICTIONARY`, `sql/`, dan `W4_Laporan_Validasi_Ketepatan_Data`.
- Side Quest (nilai tambah): dasbor interaktif Streamlit dengan tema `.streamlit/config.toml` dan fitur unggah file D'Retail untuk pembaruan data (`dashboard/app.py`), pelabelan sumber data pemakaian ayam lewat `sumber_pemakaian`, daftar 21 fitur aman bebas kebocoran data, serta uji pengaruh fitur kalender akademik terhadap pemakaian ayam (`evaluasi_baseline_dan_fitur.csv`).
