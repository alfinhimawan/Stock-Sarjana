# 📊 StokSarjana Data Science (`data-science`)

[![Python](https://img.shields.io/badge/Python-3.11-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![Pandas](https://img.shields.io/badge/Pandas-2.2+-150458?style=for-the-badge&logo=pandas&logoColor=white)](https://pandas.pydata.org/)
[![Scikit-Learn](https://img.shields.io/badge/Scikit--Learn-1.5+-F7931E?style=for-the-badge&logo=scikitlearn&logoColor=white)](https://scikit-learn.org/)
[![Streamlit](https://img.shields.io/badge/Streamlit-1.57+-FF4B4B?style=for-the-badge&logo=streamlit&logoColor=white)](https://stoksarjana-analytics.streamlit.app)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-316192?style=for-the-badge&logo=postgresql&logoColor=white)](https://neon.tech/)

> **Paket Data Science & Dasbor Analitik:** _Pengolahan Data, Kalibrasi, Safety Stock, Skema SQL, Laporan W1–W4, & Dasbor Streamlit (T3)_  
> Proyek Capstone Tim **A26-CS281** · Program **Asah led by Dicoding Supported by GoTo**

---

## 📑 Daftar Isi

- [Tentang Ruang Kerja](#-tentang-ruang-kerja)
- [Tautan Dasbor Live](#-tautan-dasbor-live)
- [Alur Tahapan & Metode End-to-End](#-alur-tahapan--metode-end-to-end)
- [Ringkasan Temuan & Hasil Utama](#-ringkasan-temuan--hasil-utama)
  - [Kalibrasi Data Kasir ke Pemakaian Ayam](#kalibrasi-data-kasir-ke-pemakaian-ayam)
  - [Audit Pencatatan Stok Ayam Dapur November 2026](#audit-pencatatan-stok-ayam-dapur-november-2026)
  - [Tren Pemakaian Ayam Tahunan, Pola Hari, & Kalender Akademik](#tren-pemakaian-ayam-tahunan-pola-hari--kalender-akademik)
  - [Safety Stock, ROP Pagi, & Perbandingan dengan SOP AGS](#safety-stock-rop-pagi--perbandingan-dengan-sop-ags)
  - [Validasi W4 & Evaluasi Fitur Kalender](#validasi-w4--evaluasi-fitur-kalender)
- [Peringatan Penting Dataset (`pemakaian_ayam_harian.csv`)](#-peringatan-penting-dataset-pemakaian_ayam_hariancsv)
- [Struktur Direktori](#-struktur-direktori)
- [Teknologi yang Digunakan](#-teknologi-yang-digunakan)
- [Panduan Menjalankan Pipeline, Notebook, Dasbor, & SQL](#-panduan-menjalankan-pipeline-notebook-dasbor--sql)
- [Pemenuhan Checklist Tech Stack](#-pemenuhan-checklist-tech-stack)
- [Tim Developer](#-tim-developer)

---

## 📖 Tentang Ruang Kerja

Folder `data-science/` berisi seluruh kode pengolahan data, 8 dataset bersih siap pakai, skema & seed SQL PostgreSQL, notebook analisis, laporan resmi **W1–W4**, serta dasbor interaktif **Streamlit** untuk proyek capstone **StokSarjana** (*Pengendalian Stok dan Pembelian Bahan Baku Ayam Geprek Sarjana*).

- **Cakupan Project Plan:** W1, W2, W3, W4, Side Quest DS (evaluasi fitur kalender & dasbor T3), serta kontribusi dokumentasi W14.

> [!NOTE]
> **Pembagian peran di tim:** Model Random Forest pada paket ini hanya dipakai untuk menguji pengaruh fitur kalender akademik dan periode pasca-penutupan gerbang kampus terhadap prediksi pemakaian ayam (Side Quest DS). Perbandingan kandidat model forecasting (Random Forest, Gradient Boosting, dan Neural Network/LSTM), *tuning* parameter, pemilihan model produksi, dan layanan FastAPI (W5–W7) dikerjakan oleh tim Next-Gen AI memakai dataset dari folder ini.

---

## 🌐 Tautan Dasbor Live

- **Dasbor Analisis Streamlit:** [https://stoksarjana-analytics.streamlit.app](https://stoksarjana-analytics.streamlit.app)
- **Terintegrasi di Web Client:** [https://stock-sarjana.vercel.app](https://stock-sarjana.vercel.app) (menu *Dasbor Analisis*)

---

## 🧭 Alur Tahapan & Metode End-to-End

Seluruh tahapan pengolahan data dijalankan secara deterministik oleh [`src/build_ds_deliverables.py`](./src/build_ds_deliverables.py) dan disajikan langkah demi langkah pada [`notebooks/Analisis_Data_dan_Safety_Stock_AGS.ipynb`](./notebooks/Analisis_Data_dan_Safety_Stock_AGS.ipynb):

1. **Perumusan Masalah & Pertanyaan Bisnis ([`docs/W1`](./docs/W1_Analisis_Masalah_dan_Pertanyaan_Bisnis.md)):** memetakan alur pemesanan ayam H+1 AGS dari wawancara pengelola (27 Oktober, 3 Desember, dan 8 Desember 2026) menjadi empat pertanyaan bisnis terukur (PB1 tren tahunan, PB2 pola hari/shift/kalender kampus, PB3 audit selisih stok buku vs SO, PB4 *safety stock* & `ROP Pagi`).
2. **Data Wrangling, Rekalkulasi Fisik, & Dekomposisi Fillet ([`docs/W2`](./docs/W2_Catatan_Wrangling_dan_Dataset.md)):** mengekstrak 3 berkas *Summary Sales* D'Retail (2024-2026), 6 PDF stok bulanan November 2026, `Data Pembelian Ayam.xlsx` (memisahkan 17 baris `Tahu` lewat `is_ayam = 0`), dan 3 sampel *Sales by Item* April 2024-2026. Pemakaian ayam aktual November 2026 dihitung ulang dari selisih fisik berurutan `Stok Fisik Akhir(t-1) + Masuk(t) - Stok Fisik Akhir(t)` untuk membersihkan 4 kejadian anomali (2 selisih catat buku dapur dan 2 masalah sel/rumus spreadsheet), dengan pengisian *forward-fill* pada hari Minggu tutup serta penghapusan hitungan ganda `230` `Menthok` bahan *fillet* `Dada Lembut` sehingga target harian terkunci di `6.122` porsi ayam siap jual bersih.
3. **Kalibrasi Omzet ke Porsi Ayam Bersih ([`docs/W2`](./docs/W2_Catatan_Wrangling_dan_Dataset.md), [`docs/W3`](./docs/W3_Laporan_Analisis_Temuan_dan_Safety_Stock.md)):** memasangkan omzet kasir dan porsi siap jual bersih pada 25 hari buka November 2026 (`Faktor = Total Omzet Nov / Total Porsi Bersih Nov = Rp16.115,74/porsi`, r = 0,9966, MAPE 1,89%), lalu membentuk deret harian utuh 1.065 hari (`2024-01-02` s.d. `2026-12-01`) dengan penanda asal angka pada `sumber_pemakaian` serta uji silang terhadap porsi ayam bersih (`Item Sold - Item Void`) sampel *Sales by Item* April 2024-2026.
4. **Feature Engineering Bebas Kebocoran Data ([`src/ds_config.py`](./src/ds_config.py), [`docs/DATA_DICTIONARY.md`](./docs/DATA_DICTIONARY.md)):** memetakan tanggal resmi SK Rektor Kalender Akademik UNY & SKB 3 Menteri, *cyclical encoding* hari/bulan, penanda pasca-penutupan gerbang (`2026-06-01`), serta fitur historis `lag_1..28` dan `rolling_*` berbasis pergeseran masa lalu murni (`shift(1)`). Data dibagi secara kronologis menjadi `train` (911 hari), `val` (92 hari), dan `test` (62 hari).
5. **Perhitungan Safety Stock, ROP Pagi, & Rumus Beli W11 ([`docs/W3`](./docs/W3_Laporan_Analisis_Temuan_dan_Safety_Stock.md)):** menetapkan parameter stok ayam pada *service level* 95% (`Z = 1,645`) dan *lead time* H+1 (`L = 1` hari):
   - `Safety Stock = CEIL(Z × std_harian × √L)` (total dibulatkan ke atas ke kelipatan 10 menjadi `100` potong; rincian per boks potongan dihitung dari simpangan baku keluar fisik boks masing-masing).
   - `ROP Pagi = CEIL(rata-rata Shift 1 + Z × std Shift 1)` (`257` potong total pada basis porsi siap jual bersih `6.122`) agar stok pagi cukup sebelum kiriman pemasok tiba pukul 10.00-12.00 WIB.
   - `Jumlah Beli Ayam (W11) = max(0, CEIL(Prediksi Pemakaian Ayam + Safety Stock - Sisa Stok Ayam Saat Ini))` (bila stok dicek pukul 16.00 WIB, sisa stok dikurangi estimasi pemakaian Shift 2 terlebih dahulu; konversi pesanan ekor pemasok memakai `(rekom_beli - 0,5 × beli_dl) / 9`).
6. **Validasi W4, Evaluasi Fitur, & Handoff Produksi ([`docs/W4`](./docs/W4_Laporan_Validasi_Ketepatan_Data.md), [`sql/`](./sql/), [`dashboard/`](./dashboard/)):** menjalankan 8 pemeriksaan otomatis (`DS-01` s.d. `DS-08`), membandingkan Random Forest 21 fitur aman terhadap 3 baseline naif bebas *data leakage*, menghasilkan skrip PostgreSQL Neon *idempotent*, serta menyajikan seluruh analisis pada dasbor interaktif 5 tab Streamlit.

---

## 🔍 Ringkasan Temuan & Hasil Utama

> [!IMPORTANT]
> **Cabang Rekalibrasi Porsi Bersih (`feat/ds-net-portion-recalibration`):** Cabang ini merekalibrasi target pemakaian ayam harian dari pergerakan keluar 6 buku (`6.352` potong di `main`) menjadi **porsi siap jual bersih (`6.122` porsi)** tanpa hitungan ganda 230 `Menthok` bahan *fillet* `Dada Lembut` (`Rp16.115,74/porsi`, `r = 0,9966`, MAPE `1,89%`, `Safety Stock` tetap `100` potong, `ROP Pagi` `257` potong). Jika tim sepakat menggabungkan cabang ini ke `main`, tim Next-Gen AI perlu melatih ulang `forecast_model.joblib` dan tim AI Full-Stack perlu memuat ulang seed SQL serta menyelaraskan pencatatan *fillet* pada `v_daily_usage_unified`.

### Kalibrasi Data Kasir ke Pemakaian Ayam

Data penjualan kasir berasal dari tiga berkas Laporan *Summary Sales* D'Retail tahun 2024–2026 yang mencakup **861 hari buka** dan **163.569 transaksi**. Data kasir pada November 2026 dipasangkan dengan hasil perhitungan ulang stok fisik ayam di dapur setelah mengeluarkan hitungan ganda 230 `Menthok` bahan *fillet* `Dada Lembut`, yaitu **6.122 porsi ayam siap jual bersih** (dari total pergerakan keluar 6 buku `6.352` potong dan konsumsi karkas pemasok `5.892` potong). Pasangan data selama 25 hari buka tersebut menghasilkan korelasi Pearson **r = 0,9966** dengan faktor konversi **Rp16.115,74 per porsi ayam** (MAE `4,28` porsi/hari, MAPE `1,89%`, membaik 20% dari basis 6 buku `6.352` yang mencatat `r = 0,9953` dan MAPE `2,37%`).

Asal setiap angka pemakaian ayam dicatat pada kolom `sumber_pemakaian`. Data stok ayam aktual hanya tersedia pada 1–30 November 2026 (`aktual_so_nov2026`, total 6.122 porsi siap jual bersih). Untuk 1.035 hari lainnya (Januari 2024–Oktober 2026 dan 1 Desember 2026), nilai pemakaian ayam dihitung dari omzet kasir D'Retail memakai faktor kalibrasi di atas (`estimasi_terkalibrasi_dretail`), sedangkan hari tutup bernilai `0` (`tutup_operasional`).

### Audit Pencatatan Stok Ayam Dapur November 2026

Pemeriksaan terhadap enam PDF laporan stok ayam November 2026 menemukan selisih stok ayam antara buku dapur dan hasil *stock opname* (SO) pada **15 dari 25 hari SO** yang tercatat (total selisih stok ayam SO bersih **+268 potong**). Empat kejadian utama, yang terdiri atas dua selisih pencatatan stok ayam buku dapur dan dua masalah sel/rumus spreadsheet, menjelaskan selisih stok ayam laporan SO (`+268` potong) maupun selisih antara total ayam keluar di buku mentah (`6.554` potong) dan pemakaian ayam bersih di dapur (`6.352` potong, selisih pencatatan `+202` potong):

- **Buku dapur (3 November 2026):** salah tulis jumlah ayam keluar Shift 1 di kertas dapur (tertulis 479 potong keluar padahal stok fisik ayam hanya berkurang 308 potong) yang menimbulkan selisih stok ayam `+171` potong.
- **Buku dapur (23 November 2026):** potongan `Dada Lembut` tertulis keluar 20 potong tanpa catatan stok masuk pada hari itu, padahal stok fisik ayam di kulkas malam hari masih utuh 20 potong (selisih `+20` potong).
- **Spreadsheet (14–16 November 2026):** sel Fisik SO `Dada Lembut` pada 14 November dibiarkan kosong (`-`) padahal sisa stok buku 20 potong sehingga memicu selisih stok ayam `-20` potong pada 14 November yang memantul `+20` potong pada 16 November (efek bersih `0` potong).
- **Spreadsheet (26–29 November 2026):** rumus kolom Stok Awal ayam pada lima potongan karkas (ayam utuh 1 ekor yang dipotong 9, di luar Dada Lembut) bergeser ke stok fisik ayam dua hari sebelumnya (H-2) sehingga memunculkan selisih stok ayam bersih `+67` potong (`-5` pada 26 Nov, `+43` pada 27 Nov, dan `+29` pada 28 Nov; lonjakan positif 27–28 Nov sebesar `+72` potong). Di luar keempat kejadian ini, akumulasi selisih kecil harian wajar sepanjang bulan hanya `+10` potong pada SO (`+11` potong pada selisih keluar buku).

### Tren Pemakaian Ayam Tahunan, Pola Hari, & Kalender Akademik

Rata-rata pemakaian ayam harian AGS pada hari buka turun dari **257,3 porsi/hari** pada 2024 menjadi **221,3 porsi/hari** pada 2025 dan **194,9 porsi/hari** pada 2026. Penurunan pemakaian ayam pada 2026 terjadi bersamaan dengan kebijakan penutupan akses gerbang kampus mulai Juni 2026 serta tutupnya outlet setiap Sabtu pada 13 Juni–10 Oktober 2026 sebagai langkah efisiensi beban operasional (pembelian bahan baku ayam, gaji karyawan, dan biaya operasional demi menjaga margin). Dalam sepekan operasional, permintaan ayam paling tinggi jatuh pada hari **Senin** dan **Shift 1 (75,0% porsi siap jual harian)**, titik terendah pada hari **Sabtu**, dan hari **Minggu tutup rutin**.

Pengelompokan pemakaian ayam menurut kalender akademik kampus menempatkan periode **PKKMB dan Awal Gasal** sebagai masa paling ramai dengan rata-rata pemakaian ayam harian AGS sebesar **318,2 porsi/hari** (`1,13x` Kuliah Aktif), disusul **Kuliah Aktif** `280,4` porsi/hari, **Libur Semester** `143,0` porsi/hari (`0,51x`), serta **Ramadhan dan Syawal** `112,5` porsi/hari (`0,40x`).

### Safety Stock, ROP Pagi, & Perbandingan dengan SOP AGS

Batas stok ayam minimum sistem (W10) tetap invarian sebesar **100 potong** untuk total semua potongan (dibulatkan ke atas dari hasil statistik 97 potong pada *service level* 95% dan *lead time* H+1), dengan rincian per potongan:

| Potongan Ayam | Safety Stock (Potong) |
| :------------ | :-------------------: |
| **Total Semua Potongan** | **100** |
| Dada Tulang | 23 |
| Paha Atas | 22 |
| Paha Bawah | 23 |
| Sayap | 21 |
| Menthok | 13 |
| Dada Lembut | 10 |

Angka total (`100` potong) dan rincian per potongan (berjumlah `112` potong) masing-masing dihitung dari simpangan baku pemakaian ayamnya sendiri, sehingga aplikasi memakai `100` potong untuk peringatan stok ayam total dan angka rincian tersebut untuk peringatan tiap potongan ayam.

Konfirmasi pengelola UMKM pada 3 Desember 2026 memastikan alur pemesanan ayam H+1: staf dapur (*cook*) mengecek sisa stok ayam mulai pukul 16.00 WIB hingga tutup pukul 20.00 WIB, lalu Koordinator Pengadaan AGS memesan ayam ke pemasok utama untuk dikirim besok pukul 10.00–12.00 WIB beserta nota (pembayaran disetor ke kasir pusat setiap hari Rabu). Nilai tengah (*median*) timestamp di `Data Pembelian Ayam.xlsx` (pukul 13:32 WIB) merupakan waktu koordinator menyalin nota ke spreadsheet, bukan jam ayam tiba di dapur. Karena pengiriman ayam baru datang menjelang tengah hari, ditetapkan `rop_pagi_pra_supplier` sebesar **257 potong** sebagai batas aman stok ayam pagi untuk menutup kebutuhan ayam Shift 1 penuh (basis porsi siap jual bersih `6.122`).

Selama ini dapur memesan ayam memakai patokan tetap dalam hitungan ekor ayam utuh yang dicek pukul 16.00 WIB (sisa >45 ekor tidak memesan, 35–44 ekor memesan 20 ekor, 25–34 ekor memesan 30 ekor, <25 ekor memesan 40 ekor). Konversi `1 ekor karkas = 9 potong` mengikuti rasio tetap kiriman karkas `2:2:2:2:1` (2 Dada Tulang, 2 Paha Atas, 2 Paha Bawah, 2 Sayap, 1 Menthok), sesuai tiga faktur penjualan pemasok utama ayam karkas AGS tanggal 3, 4, dan 7 Desember 2026 (`AYAM POTONG 9 SARJANA BEKU`, kode `APK94`, kemasan 20 ekor). Adapun `Dada Lembut` dibuat sendiri setiap hari di dapur dengan mem-*fillet* stok `Menthok` (`10 potong Menthok -> 20 potong Dada Lembut`, sedangkan sisa `Menthok` utuh masuk ke menu `Dada` di kasir). Uji silang data November 2026 menunjukkan kecocokan aturan pemesanan tersebut pada **19 dari 24 hari buka (79,2%)** bila sisa stok ayam dihitung pukul 20.00 WIB, dan hanya **5 dari 24 hari (20,8%)** bila dihitung pukul 16.00 WIB. Patokan tetap 25–45 ekor membuat rata-rata sisa stok ayam akhir malam menumpuk di **338,4 potong** (`3,38x` safety stock total 100 potong; sejalan dengan data `SO AGS OKTOBER 2026.xlsx` yang berayun dari 40 potong pada 7 Oktober hingga menumpuk 486 potong pada 30 Oktober). Mulai pukul 19.30 WIB outlet hanya melayani *takeaway*; sisa ayam mentah disimpan di *freezer*, sedangkan ayam matang sisa (*leftover*/LO) disimpan di kulkas bila besok buka atau dibuang bila besok libur.

### Validasi W4 & Evaluasi Fitur Kalender

- **Rekonsiliasi bulanan W4** terhadap tiga berkas *Summary Sales* D'Retail selama 36 bulan menghasilkan selisih omzet maksimum **0,0000% (Rp0)**, memenuhi batas kelulusan `< 1%`. Uji silang tambahan pada tiga berkas sampel `Laporan_Sales_by_Item_April` (2024–2026; 65 hari buka, bersih setelah mengurangkan `Item Void`) mengonfirmasi stabilitas tarif makan di tempat sejak kenaikan `22 April 2024` hingga 2026 serta korelasi harian sangat tinggi terhadap porsi ayam terjual bersih di kasir (`r = 0,9975` pada April 2025 dengan selisih `-6,87%`, dan `r = 0,9994` pada April 2026 dengan selisih `-7,21%` akibat kenaikan riil `omset/porsi` Nov 2026 sebesar `+7,8%`), sekaligus menghasilkan `referensi_konversi_menu_dretail.csv` (96 menu, `18.538` porsi ayam bersih) untuk mendukung fitur rekonsiliasi T2.
- **Evaluasi fitur kalender (Side Quest DS):** Random Forest dengan 21 fitur aman menghasilkan **MAE 25,51** dan **RMSE 40,64** pada data uji 62 hari (Oktober–1 Desember 2026), lebih rendah dibanding Baseline DOW 28 hari terakhir (`MAE 28,55; RMSE 43,21`), Random Forest tanpa fitur kalender (`MAE 28,65`), maupun *fallback* rata-rata pemakaian ayam 7 hari buka (`MAE 48,71`). Pada segmen November aktual (30 hari), MAE Random Forest turun ke **15,57** (`RMSE 21,00`) dibanding `20,65` pada baseline terkuat dan `36,41` pada fallback. Seluruh prediksi pemakaian ayam bernilai `≥ 0`, dan tiga kolom turunan catatan tutup hari-H telah dikeluarkan dari fitur pelatihan.

---

## ⚠️ Peringatan Penting Dataset (`pemakaian_ayam_harian.csv`)

> [!CAUTION]
> **Peringatan sentinel value `-1` untuk pelatihan model AI (W5):**  
> Di dalam `pemakaian_ayam_harian.csv` terdapat sembilan kolom observasi stok fisik ayam November 2026: `stok_awal_aktual`, `masuk_sup_lo`, `keluar_buku_s1`, `keluar_buku_s2`, `keluar_buku_dapur`, `stok_akhir_fisik`, `pemakaian_aktual_fisik`, `selisih_so_dilaporkan`, dan `masuk_supplier_ayam`. Pada 1.035 hari di luar November 2026, kesembilan kolom tersebut diisi nilai `-1` agar bebas `NaN`.
>
> **Jangan** memakai kesembilan kolom tersebut sebagai fitur input `X` saat melatih model W5. Tiga kolom turunan catatan tutup hari-H (`is_libur_nasional_cuti`, `is_kuliah_aktif`, dan `is_sabtu_tutup_2026`) juga dilarang dipakai karena diturunkan dari `is_buka` sehingga membocorkan status buka hari-H. Gunakan `pemakaian_ayam` sebagai target `y` bersama **21 fitur aman** yang tercantum di [`docs/DATA_DICTIONARY.md`](./docs/DATA_DICTIONARY.md) Bagian 4.

---

## 📂 Struktur Direktori

```text
data-science/
├── .streamlit/config.toml              # Tema Streamlit ramah embed React (root kerja)
├── .gitignore
├── README.md
├── requirements.txt
├── src/
│   ├── build_ds_deliverables.py        # Pipeline end-to-end pembuat CSV, grafik, & SQL
│   └── ds_config.py                    # Konstanta bersama & resolusi path data mentah portabel
├── data/processed/                     # 8 CSV bersih siap pakai AI, Full-Stack, & Streamlit
│   ├── pemakaian_ayam_harian.csv       # Dataset utama 1.065 hari x 58 kolom
│   ├── stok_harian_per_potongan_nov2026.csv
│   ├── pembelian_supplier_bersih.csv
│   ├── rekomendasi_safety_stock.csv
│   ├── rekonsiliasi_bulanan_dretail.csv
│   ├── evaluasi_baseline_dan_fitur.csv
│   ├── prediksi_evaluasi_harian.csv
│   └── referensi_konversi_menu_dretail.csv
├── sql/                                # Skema DDL (01) & seed DML (02) PostgreSQL Neon
├── notebooks/
│   └── Analisis_Data_dan_Safety_Stock_AGS.ipynb
├── reports/figures/                    # 8 grafik PNG resolusi 180 DPI
├── docs/                               # Laporan resmi W1–W4 & DATA_DICTIONARY.md
│   ├── W1_Analisis_Masalah_dan_Pertanyaan_Bisnis.md
│   ├── W2_Catatan_Wrangling_dan_Dataset.md
│   ├── W3_Laporan_Analisis_Temuan_dan_Safety_Stock.md
│   ├── W4_Laporan_Validasi_Ketepatan_Data.md
│   └── DATA_DICTIONARY.md
└── dashboard/
    ├── .streamlit/config.toml          # Salinan tema saat dijalankan dari folder dashboard/
    ├── requirements.txt                # Dependensi ringan khusus runtime Streamlit Community Cloud
    ├── ui_theme.py                     # Tema warna, CSS responsif desktop/HP, & helper Apache ECharts
    ├── data_utils.py                   # Pemuat CSV ter-cache, parameter kalibrasi, filter, & parser unggahan
    └── app.py                          # Dasbor interaktif 5 tab Streamlit (T3 + Side Quest DS)
```

---

## 💻 Teknologi yang Digunakan

- **Bahasa & Analisis Data:** Python, Pandas (`pandas`), NumPy (`numpy`), Scikit-learn (`scikit-learn`)
- **Visualisasi & Dasbor:** Streamlit (`streamlit>=1.57.0` dengan Apache ECharts bawaan `st.echarts_chart`), Matplotlib (`matplotlib`), Seaborn (`seaborn`)
- **Ekstraksi Dokumen & Notebook:** OpenPyXL (`openpyxl`), PyPDF (`pypdf`), NBFormat (`nbformat`), NBClient (`nbclient`), IPyKernel (`ipykernel`)
- **Database Handoff:** PostgreSQL Serverless (Neon) melalui skrip SQL `01_schema_postgresql.sql` & `02_seed_data_postgresql.sql`

---

## 🛠️ Panduan Menjalankan Pipeline, Notebook, Dasbor, & SQL

Jalankan perintah berikut dari root repositori `Stock-Sarjana`:

```bash
# 1. Pasang seluruh dependensi Python
pip install -r data-science/requirements.txt

# 2. Jalankan pipeline end-to-end dari data mentah menjadi 8 CSV, 8 grafik PNG, dan 2 berkas SQL
#    Taruh berkas mentah di "data-science/data/raw/" atau isi variabel lingkungan AGS_RAW_DIR.
python data-science/src/build_ds_deliverables.py

# 3. Buka notebook analisis di Jupyter / Google Colab
#    (Bila dibuka langsung di Google Colab tanpa folder lokal, notebook otomatis memuat CSV dari GitHub)

# 4. Buka dasbor interaktif Streamlit (T3) di browser lokal
streamlit run data-science/dashboard/app.py
```

### Memuat Dataset ke PostgreSQL (Neon)

Jalankan kedua berkas SQL secara berurutan pada database Neon sebelum menjalankan migrasi aplikasi back-end (atau lewat `npm run db:load-ds` di `ai-fullstack/core-api/`):

1. `psql "$DATABASE_URL" -f data-science/sql/01_schema_postgresql.sql`: membuat 4 tabel `ds_*` dan 2 *view*
2. `psql "$DATABASE_URL" -f data-science/sql/02_seed_data_postgresql.sql`: memuat parameter *safety stock* ayam, 1.065 baris pemakaian ayam harian, 180 baris stok potongan ayam, dan 162 baris pembelian bahan pemasok secara *idempotent*

---

## ✅ Pemenuhan Checklist Tech Stack

- **Main Quest (Wajib):** `docs/W1_Analisis_Masalah_dan_Pertanyaan_Bisnis.md`, `docs/W2_Catatan_Wrangling_dan_Dataset.md`, `src/build_ds_deliverables.py`, `notebooks/Analisis_Data_dan_Safety_Stock_AGS.ipynb`, `docs/W3_Laporan_Analisis_Temuan_dan_Safety_Stock.md`, `docs/DATA_DICTIONARY.md`, `sql/`, dan `docs/W4_Laporan_Validasi_Ketepatan_Data.md`.
- **Side Quest (Nilai Tambah):** dasbor interaktif Streamlit responsif laptop dan ponsel lengkap dengan fitur unggah berkas D'Retail (`dashboard/app.py`, `dashboard/ui_theme.py`, `dashboard/data_utils.py`, dan `.streamlit/config.toml`), pelabelan sumber data lewat `sumber_pemakaian`, daftar 21 fitur bebas *data leakage*, serta evaluasi pengaruh fitur kalender akademik pada Random Forest (`data/processed/evaluasi_baseline_dan_fitur.csv` & `data/processed/prediksi_evaluasi_harian.csv`).

---

## 👨‍💻 Tim Developer

| # | Nama | ID | Learning Path | Role |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **Afzaal Mawla Syamsher Ulhaq** | `ds015b6y0067` | Data Science Specialist | Member |
| 2 | **Muhamad Anggara Ramadhan** | `ds318b6y1913` | Data Science Specialist | Member |
