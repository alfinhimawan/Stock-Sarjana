# Modul Data Science - StokSarjana (A26-CS281)

Folder ini menyimpan seluruh pekerjaan Data Science untuk proyek capstone StokSarjana dengan judul use case "Pengendalian Stok dan Pembelian Bahan Baku Ayam Geprek Sarjana - Unit Usaha Kopma UNY".

- PIC Data Science: Muhamad Anggara Ramadhan (DS318B6Y1913) dan Afzaal Mawla Syamsher Ulhaq (DS015B6Y0067)
- Cakupan Project Plan: W1, W2, W3, W4, Side Quest DS (evaluasi fitur dan dasbor T3), dan W14

> **Pembagian peran di tim:** Random Forest pada modul ini hanya kami pakai untuk menguji pengaruh fitur kalender akademik dan rezim gerbang (Side Quest DS). Perbandingan resmi Random Forest vs LSTM, tuning parameter, pemilihan model produksi, dan layanan API FastAPI (W5 dan W7) dikerjakan tim Next-Gen AI (Alvito dan Glenferdinza) memakai dataset dari modul ini.

---

## 1. Ringkasan Temuan dan Hasil Utama

### Kalibrasi data kasir ke pemakaian ayam

Data kasir bersumber dari Laporan Summary Sales D'Retail selama 2024-2026 yang mencakup 861 hari buka dan 163.569 transaksi. Kami memasangkannya dengan observasi stok fisik November 2026 yang sudah dibersihkan, yakni 6.352 potong untuk enam potongan ayam. Hasil kalibrasinya mencatat korelasi r = 0,9953 dan faktor konversi Rp15.532,20 per potong ayam (MAE 5,32 potong/hari, MAPE 2,37%).

Pelabelan sumber data dijaga transparan di kolom `sumber_pemakaian`. Data fisik aktual hanya tersedia untuk 1-30 November 2026 (6.352 potong bersih). Untuk 1.035 hari lainnya (Januari 2024-Oktober 2026 dan 1 Desember 2026), pemakaian ayam berupa estimasi terkalibrasi dari omzet D'Retail, bukan hitungan fisik di dapur, dengan label `estimasi_terkalibrasi_dretail` dan nilai 0 saat outlet tutup.

### Audit pencatatan dapur November 2026

Audit laporan stok November 2026 menemukan selisih antara catatan buku dapur dan hasil stock opname pada 15 dari 25 hari tercatat. Tiga kesalahan pencatatan menjadi penyebab utama perbedaan antara total buku mentah (6.554 potong) dan angka fisik resmi (6.352 potong):

- kesalahan catat kertas Shift 1 pada 3 November 2026 dengan selisih +171 potong;
- sel Fisik SO yang dibiarkan kosong pada 14 November 2026 untuk Dada Lembut;
- bug referensi sel stok awal yang bergeser satu baris pada 26-30 November 2026, memunculkan selisih palsu +72 potong.

### Tren tahunan, pola hari, dan kalender akademik UNY

Angka pemakaian harian pada hari buka (gabungan estimasi terkalibrasi 2024-Oktober 2026 dan data aktual November 2026) memperlihatkan penurunan bertahap dari 266,9 potong/hari pada 2024 menjadi 229,6 potong pada 2025 dan 202,2 potong pada 2026. Penutupan gerbang kampus serta tutupnya outlet setiap Sabtu selama 13 Juni-10 Oktober 2026 ikut menekan rata-rata tahun 2026. Di dalam pekan operasional, Senin dan Shift 1 (76,0% pemakaian) merupakan waktu paling padat, sedangkan Sabtu terendah dan Minggu tutup rutin.

Pengelompokan mengacu pada Kalender Akademik UNY resmi menempatkan PKKMB dan Awal Gasal sebagai periode tertinggi dengan rata-rata 330,1 potong/hari (1,13x Kuliah Aktif), diikuti Kuliah Aktif 290,9 potong, Libur Semester 148,4 potong (0,51x), dan Ramadhan/Syawal 116,8 potong (0,40x).

### Safety stock, ROP pagi, dan perbandingan dengan SOP AGS

Kami menetapkan batas stok minimum untuk sistem (W10) sebesar 100 potong untuk total agregat (dari hasil statistik 98 potong, *service level* 95%, *lead time* H+1 terkonfirmasi). Rincian per potongan adalah Dada Tulang 23, Paha Atas 22, Paha Bawah 23, Sayap 21, Menthok 13, dan Dada Lembut 10. Angka total 100 potong dihitung dari agregat seluruh potongan, sedangkan rinciannya dihitung dari distribusi tiap potongan, sehingga penjumlahan rincian (112 potong) tidak menggantikan angka total; aplikasi memakai 100 potong untuk ambang total dan angka rincian untuk ambang tiap potongan.

Konfirmasi UMKM pada 3 Desember 2026 memastikan bahwa staf dapur memeriksa stok mulai pukul 16.00 WIB hingga tutup pukul 20.00 WIB, lalu Koordinator Pengadaan AGS memesan H+1 ke Pemasok Utama Ayam. Kiriman tiba esok hari pukul 10.00-12.00 WIB beserta nota, sedangkan pembayaran nota ke kasir pusat dilakukan setiap hari Rabu (frekuensi per bulan tidak tercatat di berkas pembelian). Median timestamp 13:32 WIB di `Data Pembelian Ayam.xlsx` adalah waktu input nota ke spreadsheet, bukan jam tiba ayam. Kami tetap memakai `rop_pagi_pra_supplier` 269 potong sebagai batas atas konservatif kebutuhan Shift 1 penuh sebelum pemasok datang.

SOP order AGS sendiri memakai tabel berbasis ekor dari sisa stok pukul 16.00 WIB: di atas 45 ekor tidak memesan, 35-44 ekor memesan 20 ekor, 25-34 ekor memesan 30 ekor, dan di bawah 25 ekor memesan 40 ekor. Untuk membandingkan satuan ekor dan potong, kami menurunkan konversi `1 ekor karkas = 9 potong` sebagai inferensi dari pola kiriman data pembelian (rasio empiris 2:2:2:2:1; belum dikonfirmasi UMKM), sedangkan Dada Lembut terpisah 20 potong per pack. Uji silang pada November 2026 menunjukkan kiriman besok cocok dengan tabel SOP pada 19 dari 24 hari buka (79,2%) bila sisa stok diukur pada akhir malam pukul 20.00 WIB, dan hanya 5 dari 24 hari (20,8%) bila diukur pukul 16.00 WIB. Karena SOP statis menahan stok pada rentang 25-45 ekor, rata-rata sisa stok malam mencapai 338,4 potong, yakni 318,4 potong karkas (sekitar 35,4 ekor) dan 20,0 potong Dada Lembut, atau 3,38 kali safety stock total 100 potong. Mulai pukul 19.30 WIB outlet melayani khusus *takeaway*; sisa ayam mentah masuk *freezer*, sedangkan ayam matang sisa (*leftover*/LO) masuk kulkas bila besok buka atau dibuang bila besok libur.

### Validasi W4 dan evaluasi fitur kalender

Rekonsiliasi bulanan terhadap tiga berkas Summary Sales D'Retail selama 36 bulan menghasilkan selisih maksimum 0,0000%, lolos syarat di bawah 1%.

Pada evaluasi fitur (Side Quest DS) melawan baseline terkuat yaitu Baseline DOW 28 hari terakhir (rata-rata hari yang sama dalam 4 minggu terakhir), Random Forest dengan 21 fitur aman mencapai MAE 26,32 dan RMSE 41,95 pada data uji 62 hari (Oktober-Desember 2026), lebih rendah dari baseline (29,31 dan 44,65), Random Forest tanpa kalender (MAE 29,33), maupun fallback 7 hari buka terakhir (MAE 49,91). Pada November aktual (30 hari), MAE Random Forest tercatat 16,49 dibandingkan 20,93 milik baseline dan 36,71 milik fallback. Semua prediksi bernilai 0 atau lebih, dan tiga kolom turunan catatan tutup hari-H telah dikeluarkan dari fitur (lihat `DATA_DICTIONARY.md`).

---

## 2. Peringatan Penting Dataset (`pemakaian_ayam_harian.csv`)

> PERINGATAN SENTINEL VALUE -1 UNTUK TRAINING MODEL AI (W5):
> Di `pemakaian_ayam_harian.csv` terdapat sembilan kolom stok fisik November 2026: `stok_awal_aktual`, `masuk_sup_lo`, `keluar_buku_s1`, `keluar_buku_s2`, `keluar_buku_dapur`, `stok_akhir_fisik`, `pemakaian_aktual_fisik`, `selisih_so_dilaporkan`, dan `masuk_supplier_ayam`. Pada 1.035 hari di luar November 2026, kesembilan kolom ini diisi dengan sentinel value -1 agar tidak mengandung NaN.
> Kesembilan kolom tersebut tidak boleh dipakai sebagai fitur training model. Fitur yang aman untuk training W5 adalah 21 fitur waktu, kalender akademik/rezim, serta `lag_*` dan `rolling_*` yang tersedia di seluruh 1.065 hari tanpa sentinel value -1. Tiga kolom turunan catatan tutup hari-H (`is_libur_nasional_cuti`, `is_kuliah_aktif`, `is_sabtu_tutup_2026`) juga dilarang dipakai karena diturunkan dari `is_buka` sehingga membocorkan informasi hari-H. Daftar lengkapnya ada di [docs/DATA_DICTIONARY.md](./docs/DATA_DICTIONARY.md).

---

## 3. Struktur Direktori

```text
data-science/
├── .streamlit/config.toml              # Tema Streamlit ramah embed React (root kerja)
├── README.md
├── requirements.txt
├── src/
│   ├── build_ds_deliverables.py        # Pipeline reproducible (path portabel RAW_DIR)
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

- Main Quest (wajib): [W1_Analisis_Masalah_dan_Pertanyaan_Bisnis.md](./docs/W1_Analisis_Masalah_dan_Pertanyaan_Bisnis.md), [W2_Catatan_Wrangling_dan_Dataset.md](./docs/W2_Catatan_Wrangling_dan_Dataset.md), [src/build_ds_deliverables.py](./src/build_ds_deliverables.py), [Analisis_Data_dan_Safety_Stock_AGS.ipynb](./notebooks/Analisis_Data_dan_Safety_Stock_AGS.ipynb), [W3_Laporan_Analisis_Temuan_dan_Safety_Stock.md](./docs/W3_Laporan_Analisis_Temuan_dan_Safety_Stock.md), [DATA_DICTIONARY.md](./docs/DATA_DICTIONARY.md), [sql/](./sql/), dan [W4_Laporan_Validasi_Ketepatan_Data.md](./docs/W4_Laporan_Validasi_Ketepatan_Data.md).
- Side Quest (nilai tambah): dasbor interaktif Streamlit dengan tema `.streamlit/config.toml` dan fitur unggah file pembaruan data ([dashboard/app.py](./dashboard/app.py)), pelabelan sumber data lewat `sumber_pemakaian`, daftar 21 fitur aman bebas kebocoran data, serta uji ablasi pengaruh fitur kalender akademik ([evaluasi_baseline_dan_fitur.csv](./data/processed/evaluasi_baseline_dan_fitur.csv)).
