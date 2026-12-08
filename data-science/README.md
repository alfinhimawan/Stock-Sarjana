# Paket Data Science - StokSarjana (A26-CS281)

Folder ini berisi seluruh kode pengolahan data, dataset bersih, skema SQL, notebook analisis, laporan W1-W4, dan dasbor Streamlit untuk proyek capstone StokSarjana ("Pengendalian Stok dan Pembelian Bahan Baku Ayam Geprek Sarjana - Unit Usaha Kopma UNY").

- PIC Data Science: Muhamad Anggara Ramadhan (DS318B6Y1913) dan Afzaal Mawla Syamsher Ulhaq (DS015B6Y0067)
- Cakupan Project Plan: W1, W2, W3, W4, Side Quest DS (evaluasi fitur dan dasbor T3), serta kontribusi dokumentasi W14

> **Pembagian peran di tim:** Model Random Forest pada paket ini hanya kami pakai untuk menguji pengaruh fitur kalender akademik dan periode pasca-penutupan gerbang kampus terhadap prediksi pemakaian ayam (Side Quest DS). Perbandingan model Random Forest vs LSTM, tuning parameter, pemilihan model produksi, dan layanan FastAPI (W5 dan W7) dikerjakan oleh tim Next-Gen AI (Alvito dan Glenferdinza) memakai dataset dari folder ini.

## 1. Ringkasan Temuan dan Hasil Utama

### Kalibrasi data kasir ke pemakaian ayam

Data penjualan kasir berasal dari tiga berkas Laporan Summary Sales D'Retail tahun 2024-2026 yang mencakup 861 hari buka dan 163.569 transaksi. Data kasir pada November 2026 kami pasangkan dengan hasil perhitungan ulang stok fisik dapur pada bulan yang sama, yaitu 6.352 potong bersih untuk enam potongan ayam. Pasangan data selama 25 hari buka tersebut menghasilkan korelasi Pearson r = 0,9953 dengan faktor konversi Rp15.532,20 per potong ayam (MAE 5,32 potong/hari, MAPE 2,37%).

Asal setiap angka pemakaian ayam dicatat pada kolom `sumber_pemakaian`. Data stok ayam aktual hanya tersedia pada 1-30 November 2026 (`aktual_so_nov2026`, total 6.352 potong bersih). Untuk 1.035 hari lainnya (Januari 2024-Oktober 2026 dan 1 Desember 2026), nilai pemakaian ayam dihitung dari omzet kasir D'Retail memakai faktor kalibrasi di atas (`estimasi_terkalibrasi_dretail`), sedangkan hari tutup bernilai 0 (`tutup_operasional`).

### Audit pencatatan stok ayam dapur November 2026

Pemeriksaan terhadap enam PDF laporan stok ayam November 2026 menemukan selisih antara buku dapur dan hasil stock opname (SO) pada 15 dari 25 hari SO yang tercatat (total selisih SO bersih +268 potong). Empat kejadian utama—terdiri atas dua selisih pencatatan buku dapur dan dua masalah sel/rumus spreadsheet—menjelaskan selisih laporan SO (+268 potong) maupun selisih antara total ayam keluar di buku mentah (6.554 potong) dan pemakaian ayam bersih di dapur (6.352 potong, selisih +202 potong):

- *Buku dapur (3 November 2026):* salah tulis angka keluar Shift 1 di kertas dapur (tertulis 479 potong keluar padahal stok hanya berkurang 308 potong) yang menimbulkan selisih +171 potong;
- *Buku dapur (23 November 2026):* `Dada Lembut` tertulis keluar 20 potong tanpa catatan stok masuk pada hari itu, padahal stok nyata di kulkas malam hari masih utuh 20 potong (+20 potong);
- *Spreadsheet (14-16 November 2026):* sel Fisik SO `Dada Lembut` pada 14 November dibiarkan kosong (`-`) padahal sisa buku 20 potong sehingga memicu selisih -20 potong pada 14 November yang memantul +20 potong pada 16 November (efek bersih 0 potong);
- *Spreadsheet (26-29 November 2026):* rumus kolom Stok Awal pada lima potongan karkas (ayam utuh 1 ekor yang dipotong 9, di luar Dada Lembut) bergeser ke stok fisik dua hari sebelumnya (H-2) sehingga memunculkan selisih bersih +67 potong (-5 pada 26 November, +43 pada 27 November, dan +29 pada 28 November; lonjakan positif pada 27-28 November sebesar +72 potong). Di luar keempat kejadian ini, akumulasi selisih kecil harian wajar sepanjang bulan hanya +10 potong pada SO (+11 potong pada selisih keluar buku).

### Tren pemakaian ayam tahunan, pola hari, dan kalender akademik UNY

Rata-rata pemakaian ayam pada hari buka turun dari 266,9 potong/hari pada 2024 menjadi 229,6 potong/hari pada 2025 dan 202,2 potong/hari pada 2026. Penurunan pada 2026 terjadi bersamaan dengan kebijakan penutupan akses gerbang kampus mulai Juni 2026 serta tutupnya outlet setiap Sabtu pada 13 Juni-10 Oktober 2026. Dalam sepekan operasional, permintaan ayam paling tinggi jatuh pada hari Senin dan Shift 1 (76,0% pemakaian ayam harian), titik terendah pada hari Sabtu, dan hari Minggu tutup rutin.

Pengelompokan menurut Kalender Akademik UNY menempatkan periode PKKMB dan Awal Gasal sebagai masa paling ramai dengan rata-rata 330,1 potong/hari (1,13x Kuliah Aktif), disusul Kuliah Aktif 290,9 potong/hari, Libur Semester 148,4 potong/hari (0,51x), serta Ramadhan dan Syawal 116,8 potong/hari (0,40x).

### Safety stock, ROP pagi, dan perbandingan dengan SOP AGS

Batas stok minimum sistem (W10) kami tetapkan sebesar 100 potong untuk total semua potongan, dibulatkan ke atas dari hasil statistik 98 potong pada *service level* 95% dan *lead time* H+1. Rincian ambang per potongan adalah Dada Tulang 23, Paha Atas 22, Paha Bawah 23, Sayap 21, Menthok 13, dan Dada Lembut 10 potong. Angka total (100) dan rincian per potongan (berjumlah 112) masing-masing dihitung dari simpangan baku pemakaiannya sendiri, sehingga aplikasi memakai 100 potong untuk peringatan stok total dan angka rincian tersebut untuk peringatan tiap potongan.

Konfirmasi pengelola UMKM pada 3 Desember 2026 memastikan alur pemesanan H+1: staf dapur (*cook*) mengecek sisa stok mulai pukul 16.00 WIB hingga tutup pukul 20.00 WIB, lalu Koordinator Pengadaan AGS memesan ayam ke pemasok utama untuk dikirim besok pukul 10.00-12.00 WIB beserta nota. Pembayaran nota disetor ke kasir pusat setiap hari Rabu. Nilai tengah (*median*) timestamp di `Data Pembelian Ayam.xlsx`, yakni pukul 13:32 WIB, merupakan waktu koordinator menyalin nota ke spreadsheet, bukan jam ayam tiba di dapur. Karena pengiriman baru datang menjelang tengah hari, kami menetapkan `rop_pagi_pra_supplier` sebesar 269 potong sebagai batas aman stok pagi untuk menutup kebutuhan Shift 1 penuh.

Saat ini dapur masih memakai tabel SOP berbasis ekor yang dicek pukul 16.00 WIB: sisa di atas 45 ekor tidak memesan, 35-44 ekor memesan 20 ekor, 25-34 ekor memesan 30 ekor, dan di bawah 25 ekor memesan 40 ekor. Untuk menyetarakan ekor ke potong, kami memakai konversi `1 ekor karkas = 9 potong` dari rasio tetap kiriman karkas `2:2:2:2:1` (2 Dada Tulang, 2 Paha Atas, 2 Paha Bawah, 2 Sayap, 1 Menthok), sedangkan Dada Lembut dibeli terpisah 20 potong per pack. Konversi ini sesuai dengan tiga faktur penjualan PT. Saliman Riyanto Raharjo tanggal 3, 4, dan 7 Desember 2026 yang mencantumkan item `AYAM POTONG 9 SARJANA BEKU` (kode `APK94`) dalam kemasan 20 ekor. Uji silang terhadap data November 2026 menunjukkan kiriman hari buka berikutnya cocok dengan tabel SOP pada 19 dari 24 pasangan hari buka (79,2%) bila sisa stok dihitung pukul 20.00 WIB, dan hanya 5 dari 24 hari (20,8%) bila dihitung pukul 16.00 WIB. Aturan tetap 25-45 ekor tersebut membuat rata-rata sisa stok akhir malam menumpuk di 338,4 potong (318,4 potong karkas atau sekitar 35,4 ekor ditambah 20,0 potong Dada Lembut), setara 3,38 kali safety stock total 100 potong. Mulai pukul 19.30 WIB outlet hanya melayani *takeaway*; sisa ayam mentah disimpan di *freezer*, sedangkan ayam matang sisa (*leftover*/LO) disimpan di kulkas bila besok buka atau dibuang bila besok libur.

### Validasi W4 dan evaluasi fitur kalender

Rekonsiliasi bulanan terhadap tiga berkas Summary Sales D'Retail selama 36 bulan menghasilkan selisih maksimum 0,0000% (Rp0), memenuhi batas kelulusan W4 di bawah 1%.

Pada evaluasi fitur (Side Quest DS), Random Forest dengan 21 fitur aman menghasilkan MAE 26,32 dan RMSE 41,95 pada data uji 62 hari (Oktober-1 Desember 2026). Angka error ini lebih rendah dibandingkan pembanding terkuat Baseline DOW 28 hari terakhir (MAE 29,31; RMSE 44,65), Random Forest tanpa fitur kalender (MAE 29,33), maupun fallback rata-rata 7 hari buka terakhir (MAE 49,91). Pada segmen November aktual (30 hari), MAE Random Forest turun ke 16,49 dibanding 20,93 pada baseline terkuat dan 36,71 pada fallback. Seluruh prediksi bernilai 0 atau lebih, dan tiga kolom turunan catatan tutup hari-H telah dikeluarkan dari fitur pelatihan.

## 2. Peringatan Penting Dataset (`pemakaian_ayam_harian.csv`)

> **Peringatan sentinel value -1 untuk pelatihan model AI (W5):**
> Di dalam `pemakaian_ayam_harian.csv` terdapat sembilan kolom observasi stok fisik November 2026: `stok_awal_aktual`, `masuk_sup_lo`, `keluar_buku_s1`, `keluar_buku_s2`, `keluar_buku_dapur`, `stok_akhir_fisik`, `pemakaian_aktual_fisik`, `selisih_so_dilaporkan`, dan `masuk_supplier_ayam`. Pada 1.035 hari di luar November 2026, kesembilan kolom tersebut diisi nilai `-1` agar bebas `NaN`.
> Jangan memakai kesembilan kolom tersebut sebagai fitur input `X` saat melatih model W5. Tiga kolom turunan catatan tutup hari-H (`is_libur_nasional_cuti`, `is_kuliah_aktif`, dan `is_sabtu_tutup_2026`) juga dilarang dipakai karena diturunkan dari `is_buka` sehingga membocorkan status buka hari-H. Gunakan `pemakaian_ayam` sebagai target `y` bersama 21 fitur aman yang tercantum di `docs/DATA_DICTIONARY.md` Bagian 4.

## 3. Struktur Direktori

```text
data-science/
├── .streamlit/config.toml              # Tema Streamlit ramah embed React (root kerja)
├── README.md
├── requirements.txt
├── src/
│   ├── build_ds_deliverables.py        # Pipeline end-to-end pembuat CSV, grafik, & SQL
│   └── ds_config.py                    # Konstanta bersama: kalender akademik, potongan, Z
├── data/processed/                     # 6 CSV bersih siap pakai AI & Full-Stack
├── sql/                                # Skema DDL & seed DML PostgreSQL (Neon)
├── notebooks/
│   └── Analisis_Data_dan_Safety_Stock_AGS.ipynb
├── reports/figures/                    # 8 grafik PNG resolusi 180 DPI
├── docs/                               # Laporan resmi W1-W4 & Data Dictionary
└── dashboard/
    ├── .streamlit/config.toml          # Salinan tema saat dijalankan dari folder dashboard/
    └── app.py                          # Dasbor interaktif Streamlit (T3 + Side Quest DS)
```

## 4. Langkah Menjalankan Pipeline, Notebook, Dasbor, dan SQL

Jalankan perintah berikut dari root repositori `Stock-Sarjana`:

```bash
# 1. Pasang seluruh dependensi Python
pip install -r data-science/requirements.txt

# 2. Jalankan pipeline end-to-end dari data mentah menjadi 6 CSV, 8 grafik PNG, dan 2 berkas SQL
#    Skrip otomatis mencari folder "Data Mentah AGS" atau "data-science/data/raw/".
#    Jika data mentah ditaruh di lokasi lain, isi variabel lingkungan AGS_RAW_DIR terlebih dahulu.
python data-science/src/build_ds_deliverables.py

# 3. Jalankan ulang notebook analisis (di Google Colab otomatis memakai data/processed/ bila data mentah tidak ada)
python -m nbconvert --to notebook --execute --inplace data-science/notebooks/Analisis_Data_dan_Safety_Stock_AGS.ipynb

# 4. Buka dasbor interaktif Streamlit (T3) di browser lokal
streamlit run data-science/dashboard/app.py
```

### Langkah memuat dataset ke PostgreSQL (Neon)

Jalankan kedua berkas SQL secara berurutan pada database Neon sebelum menjalankan migrasi aplikasi back-end:

1. `psql "$DATABASE_URL" -f data-science/sql/01_schema_postgresql.sql` (membuat 4 tabel `ds_*` dan 2 *view*)
2. `psql "$DATABASE_URL" -f data-science/sql/02_seed_data_postgresql.sql` (memuat parameter safety stock, 1.065 baris harian, 180 baris stok potongan, dan 162 baris pembelian secara *idempotent*)

## 5. Pemenuhan Checklist Tech Stack (Data Science)

- Main Quest (wajib): `docs/W1_Analisis_Masalah_dan_Pertanyaan_Bisnis.md`, `docs/W2_Catatan_Wrangling_dan_Dataset.md`, `src/build_ds_deliverables.py`, `notebooks/Analisis_Data_dan_Safety_Stock_AGS.ipynb`, `docs/W3_Laporan_Analisis_Temuan_dan_Safety_Stock.md`, `docs/DATA_DICTIONARY.md`, `sql/`, dan `docs/W4_Laporan_Validasi_Ketepatan_Data.md`.
- Side Quest (nilai tambah): dasbor interaktif Streamlit responsif laptop dan ponsel lengkap dengan fitur unggah berkas D'Retail (`dashboard/app.py` dan `.streamlit/config.toml`), pelabelan sumber data lewat `sumber_pemakaian`, daftar 21 fitur bebas *data leakage*, serta evaluasi pengaruh fitur kalender akademik pada Random Forest (`data/processed/evaluasi_baseline_dan_fitur.csv`).
