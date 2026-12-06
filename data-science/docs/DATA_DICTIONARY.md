# Kamus Data (Data Dictionary) dan Panduan Serah Terima Dataset (W4)

Tim Capstone: A26-CS281 (StokSarjana)
PIC Data Science: Muhamad Anggara Ramadhan (DS318B6Y1913) dan Afzaal Mawla Syamsher Ulhaq (DS015B6Y0067)
Pengguna dataset: Tim Next-Gen AI (Alvito dan Glenferdinza) dan Tim AI Full-Stack (Alfin dan Naufal)

Kamus data ini merupakan daftar berkas dataset pada paket Data Science ini beserta arti setiap kolomnya, yang dilanjutkan dengan panduan pemakaian dataset bagi tim penerima. Sebelum melatih model forecasting pemakaian ayam, tim Next-Gen AI perlu membaca peringatan sentinel value -1 pada Bagian 2 dan daftar 21 fitur aman pada Bagian 4.

---

## 1. Daftar Berkas dan Tabel PostgreSQL

Hasil pengolahan data ayam tim Data Science tersimpan dalam enam berkas CSV beserta versi tabel dan *view* PostgreSQL dengan isi yang sama.

| Nama File CSV (`data/processed/`) | Tabel PostgreSQL (`sql/01_schema_postgresql.sql`) | Jumlah Baris | Deskripsi Singkat |
| :--- | :--- | :---: | :--- |
| `pemakaian_ayam_harian.csv` | `ds_pemakaian_ayam_harian` | `1.065` | Deret waktu harian berurutan (`2024-01-02` s.d. `2026-12-01`) berisi data penjualan kasir D'Retail, target `pemakaian_ayam`, fitur kalender akademik UNY, fitur *lag/rolling*, baseline pemakaian ayam, dan label `split_set`. |
| `stok_harian_per_potongan_nov2026.csv` | `ds_stok_potongan_harian` | `180` | Data observasi stok per 6 potongan ayam (`30` hari × `6` potongan, Nov 2026) lengkap dengan penanda audit anomali pencatatan di spreadsheet dan `pemakaian_aktual_fisik`. |
| `pembelian_supplier_bersih.csv` | `ds_pembelian_supplier` | `162` | Log pembelian ayam pemasok (`2026-11-02` s.d. `2026-12-02`) termasuk kolom `is_ayam` untuk memisahkan `17` baris `Tahu`. |
| `rekomendasi_safety_stock.csv` | `ds_safety_stock_parameter` | `7` | Parameter `safety_stock_rekomendasi`, `rop_pagi_pra_supplier`, dan faktor skala periode akademik untuk total semua potongan (`1` baris) dan per 6 potongan (`6` baris). |
| `rekonsiliasi_bulanan_dretail.csv` | *View* `v_rekonsiliasi_bulanan` | `36` | Bukti validasi W4: kecocokan 100% (`selisih 0,0000%`) antara dataset pemakaian ayam harian dan laporan bulanan D'Retail. |
| `evaluasi_baseline_dan_fitur.csv` | - | `15` | Perbandingan MAE/RMSE 5 konfigurasi model forecasting pemakaian ayam pada segmen `val`, `test`, dan `test_aktual_nov2026`. |

---

## 2. Kamus Kolom `pemakaian_ayam_harian.csv` (Dataset Utama AI & FS)

> **Peringatan sentinel value -1 (wajib dibaca Tim Next-Gen AI W5, Alvito dan Glenferdinza):**
> Berkas `pemakaian_ayam_harian.csv` memuat 1.065 baris data harian. Di dalamnya, sembilan kolom observasi stok ayam November 2026 (`stok_awal_aktual`, `masuk_sup_lo`, `keluar_buku_s1`, `keluar_buku_s2`, `keluar_buku_dapur`, `stok_akhir_fisik`, `pemakaian_aktual_fisik`, `selisih_so_dilaporkan`, dan `masuk_supplier_ayam`) kami isi dengan sentinel value -1 pada 1.035 hari di luar November 2026 agar tidak ada nilai NaN.
> Kesembilan kolom tersebut tidak boleh dijadikan fitur pelatihan model forecasting pemakaian ayam (W5). Sebagai gantinya, kolom `pemakaian_ayam` dipakai sebagai target di seluruh 1.065 hari data, dengan asal nilai target yang sudah kami pisahkan melalui `sumber_pemakaian`, yaitu observasi fisik stok ayam aktual khusus November 2026 (`aktual_so_nov2026`) dan estimasi pemakaian ayam terkalibrasi dari omzet D'Retail untuk 2024-Oktober 2026 serta 1 Desember 2026 (`estimasi_terkalibrasi_dretail`).

| Kolom | Tipe | Rentang / Nilai Valid | Penjelasan |
| :--- | :--- | :--- | :--- |
| `tanggal` | `DATE` / `str` | `2024-01-02` .. `2026-12-01` | Tanggal kalender unik (berurutan, tanpa *gap* tanggal). |
| `is_buka` | `int` | `0` atau `1` | `1` jika outlet memiliki transaksi tercatat di D'Retail, `0` jika tutup operasional. |
| `omset` | `float` | `0` .. `7.115.700` | Omzet bersih harian (Rupiah) dari `Laporan Summary Sales` D'Retail, data primer aktual kasir (`0` saat tutup). |
| `jumlah_transaksi` | `int` | `0` .. `386` | Jumlah struk kasir harian (`round(omset / avg_sales)`), data primer aktual kasir. |
| `avg_sales` | `float` | `>= 0` | Rata-rata nilai belanja per transaksi (Rupiah). |
| `pemakaian_estimasi_omset` | `int` | `>= 0` | Estimasi pemakaian ayam dari kalibrasi `round(omset / 15532.20)`. |
| `pemakaian_aktual_fisik` | `int` | `-1` atau `>= 0` | Pemakaian ayam fisik bersih dari SO Nov 2026 (`6.352` potong ayam total; sentinel value `-1` di luar Nov 2026). |
| `stok_awal_aktual`, `masuk_sup_lo`, `keluar_buku_s1`, `keluar_buku_s2`, `keluar_buku_dapur`, `stok_akhir_fisik`, `selisih_so_dilaporkan`, `masuk_supplier_ayam` | `int` | `-1` atau nilai Nov 2026 | Kolom audit stok ayam khusus Nov 2026 dengan sentinel value `-1` di luar Nov 2026. Dilarang dijadikan fitur training W5. |
| `pemakaian_ayam` | `int` | `>= 0` | Kolom target utama (`y`). Memakai `pemakaian_aktual_fisik` pada `2026-11-01..2026-11-30`, `pemakaian_estimasi_omset` pada hari buka lain, dan nilai pemakaian ayam `0` saat tutup. |
| `sumber_pemakaian` | `str` | `aktual_so_nov2026`, `estimasi_terkalibrasi_dretail`, `tutup_operasional` | Pelabelan transparan asal nilai target sesuai aturan kejujuran data. |
| `tahun`, `bulan`, `hari_dalam_bulan`, `hari_ke` | `int` | `hari_ke`: `0` (Senin) .. `6` (Minggu) | Komponen kalender standar. |
| `nama_hari` | `str` | `Senin` .. `Minggu` | Nama hari dalam bahasa Indonesia. |
| `is_akhir_pekan`, `is_minggu_tutup` | `int` | `0` atau `1` | Penanda Sabtu/Minggu dan penutupan rutin hari Minggu. |
| `is_setelah_penutupan_gerbang` | `int` | `0` atau `1` | `1` sejak `2026-06-01` (periode pasca-penutupan gerbang kampus UNY). |
| `is_sabtu_tutup_2026` | `int` | `0` atau `1` | `1` pada 18 hari Sabtu tutup (`2026-06-13` s.d. `2026-10-10`). Jangan dipakai sebagai fitur training karena batas periodenya diturunkan dari pola tutup yang teramati pada data pemakaian ayam itu sendiri sehingga membocorkan segmen uji. |
| `is_libur_nasional_cuti` | `int` | `0` atau `1` | `1` pada hari tutup non-Minggu di luar Sabtu tutup rutin. Kolom ini diturunkan dari catatan tutup outlet (`is_buka = 0` hari berjalan), bukan dari kalender tanggal merah pemerintah, sehingga nilainya baru diketahui setelah hari berakhir. Jangan dipakai sebagai fitur training karena bocor hari-H. |
| `is_ramadhan_lebaran`, `is_pkkmb_awal_gasal`, `is_libur_semester` | `int` | `0` atau `1` | Indikator biner periode akademik dari Kalender Akademik UNY (SK Rektor 20.1/UN34/II/2023, 31.1/UN34/III/2024, 18.2/UN34/V/2025, 3.13/UN34/V/2026) dan tanggal Ramadhan/Idul Fitri pemerintah (SKB 3 Menteri). Ramadhan dan Lebaran = 1 Ramadhan s.d. akhir cuti bersama Idul Fitri; PKKMB = hari pertama PKKMB s.d. 14 hari setelah awal kuliah gasal; Libur Semester = sehari setelah UAS berakhir s.d. sehari sebelum awal kuliah berikutnya. |
| `is_kuliah_aktif` | `int` | `0` atau `1` | Label turunan periode akademik (`1` bila bukan libur semester dan bukan hari tutup non-Minggu). Karena salah satu turunannya (`is_libur_nasional_cuti`) berasal dari catatan tutup outlet hari-H, kolom ini ikut tidak aman sebagai fitur training. |
| `periode_akademik` | `str` | `pkkmb_awal_gasal`, `kuliah_aktif`, `ramadhan_lebaran`, `libur_semester`, `tutup_operasional` | Label kategori tunggal periode kampus. |
| `dow_sin`, `dow_cos`, `month_sin`, `month_cos` | `float` | `-1.0` .. `1.0` | *Cyclical encoding* untuk model forecasting berbasis jarak, LSTM, atau neural network. |
| `lag_1`, `lag_2`, `lag_3`, `lag_7`, `lag_14`, `lag_28` | `float` | `>= 0` | Pemakaian ayam `1..28` hari sebelumnya (sudah di-`shift` sehingga bebas *data leakage*). |
| `rolling_mean_7`, `rolling_std_7`, `rolling_mean_14`, `rolling_mean_30` | `float` | `>= 0` | Statistik bergerak pemakaian ayam yang dihitung dari `pemakaian_ayam.shift(1)` (bebas *data leakage*). |
| `baseline_dow_train` | `float` | `>= 0` | Rata-rata pemakaian ayam per `hari_ke` yang dihitung hanya dari `split_set == 'train'` (`Minggu = 0`). |
| `baseline_dow_recent28` | `float` | `>= 0` | Rata-rata pemakaian ayam pada 4 kemunculan terakhir pada `hari_ke` yang sama (`shift(1)`). |
| `fallback_7_hari_buka` | `float` | `>= 0` | Prediksi cadangan pemakaian ayam W11 versi produk: rata-rata `pemakaian_ayam` pada 7 hari buka terakhir sebelum hari berjalan (hari Minggu bernilai `0`). Definisi yang sama dipakai view SQL `v_fallback_7hari_terakhir` dan dasbor agar angka prediksi cadangan konsisten di seluruh sistem. |
| `split_set` | `str` | `train`, `val`, `test` | Pembagian kronologis data: `train` (`2024-01-02..2026-06-30`, 911 hari), `val` (`2026-07-01..2026-09-30`, 92 hari), `test` (`2026-10-01..2026-12-01`, 62 hari). |

---

## 3. Kamus Kolom `stok_harian_per_potongan_nov2026.csv` dan `pembelian_supplier_bersih.csv`

Kedua berkas ini menyimpan catatan observasi fisik stok ayam dapur dan log pembelian ayam pemasok selama November sampai awal Desember 2026.

### `stok_harian_per_potongan_nov2026.csv`

Berkas ini berisi 180 baris catatan stok ayam harian November 2026:

- `tanggal` dan `bahan` (`Dada Tulang`, `Paha Atas`, `Paha Bawah`, `Sayap`, `Menthok`, `Dada Lembut`).
- `stok_awal_buku`, `masuk_sup_lo`, `keluar_shift_1`, `keluar_shift_2`, `keluar_buku`, `stok_akhir_buku`, `fisik_so_raw`, dan `selisih_so_raw`: nilai stok ayam mentah hasil ekstraksi enam PDF AGS.
- `stok_awal_bersih`, `stok_akhir_fisik_bersih`, dan `pemakaian_aktual_fisik`: nilai stok ayam bersih sesudah perbaikan referensi sel bergeser (26-30 Nov) dan sel SO kosong (`2026-11-14` Dada Lembut).
- `selisih_pencatatan_dapur`: selisih antara `keluar_buku` dan `pemakaian_aktual_fisik`.
- `flag_anomali`: kategori audit baris stok ayam, yaitu `normal`, `outlier_pencatatan_shift1`, `fisik_so_kosong_di_spreadsheet`, atau `bug_referensi_stok_awal`.

### `pembelian_supplier_bersih.csv`

Berkas ini memuat 162 baris catatan stok ayam masuk dari berkas Excel pembelian UMKM. Kolom utamanya terdiri atas `timestamp_input`, `tanggal`, `jam_masuk`, `jam_desimal`, `nama_bahan`, `jumlah_masuk`, `satuan` (`Pcs`), dan `jenis_masuk` (`Pembelian Supplier`), ditambah kolom `is_ayam` yang bernilai `1` untuk enam potongan ayam (145 baris) dan `0` untuk Tahu (17 baris non-ayam di luar cakupan MVP).

Dari kolom-kolom tersebut, `timestamp_input` dan `jam_masuk` merekam waktu input nota pembelian ayam ke spreadsheet (nilai tengah (median) 13:32:33 WIB). Konfirmasi UMKM pada 3 Desember 2026 memastikan bahwa waktu tersebut merupakan jam pencatatan nota oleh Koordinator Pengadaan AGS, bukan jam kurir tiba di dapur, sehingga nama kolom `jam_masuk` tetap mengikuti berkas asal dengan makna jam pencatatan. Alur nyatanya, staf dapur dan Koordinator Pengadaan AGS memesan ayam ke Pemasok Utama Ayam mulai pukul 16.00 WIB dengan sistem H+1, sehingga kiriman ayam tiba besok pukul 10.00-12.00 WIB, sedangkan pembayaran nota pembelian ayam ke kasir pusat dilakukan setiap hari Rabu (frekuensi pembayaran per bulan tidak tercatat di berkas ini). Dengan jadwal kedatangan tersebut, kami mempertahankan `rop_pagi_pra_supplier` (`269` potong ayam) sebagai batas atas aman untuk kebutuhan Shift 1 penuh.

Karena catatan stok ayam dan pembelian ayam UMKM memakai satuan potong, sedangkan SOP order memakai satuan ekor, kami memakai konversi `1 ekor karkas = 9 potong ayam` yang kami simpulkan dari pola kiriman data pembelian ayam (`2` Dada Tulang, `2` Paha Atas, `2` Paha Bawah, `2` Sayap, dan `1` Menthok), dan status konversi ini belum dikonfirmasi UMKM. Khusus `Dada Lembut`, pembelian potongan ini terpisah per pack berisi `20` potong ayam.

---

## 4. Panduan Penggunaan untuk Tim Lain (Serah Terima W4)

### A. Untuk Tim Next-Gen AI (Alvito dan Glenferdinza) - Tugas W5 dan W7

Untuk melatih model forecasting pemakaian ayam dengan Random Forest dan LSTM serta menjalankan layanan FastAPI, lima ketentuan berikut perlu diikuti agar bebas dari kebocoran data.

Pertama, dataset pemakaian ayam harian dibagi memakai kolom `split_set` (`train`, `val`, `test`), lalu model forecasting dilatih pada gabungan `train + val` saat melakukan evaluasi akhir di `test` (`2026-10-01..2026-12-01`) supaya segmen uji tidak bocor ke pelatihan.

Kedua, keluarkan seluruh kolom bocor dan kolom sentinel value -1 dari input fitur `X`:
- Kolom bocor hari-H: `omset`, `item_sales`, `net_sales`, `jumlah_transaksi`, `avg_sales`, `pemakaian_estimasi_omset`, dan `is_buka`.
- Kolom turunan `is_buka` yang ikut bocor hari-H: `is_libur_nasional_cuti` (dihitung dari `is_buka = 0` hari berjalan), `is_kuliah_aktif` (diturunkan dari `is_libur_nasional_cuti`), dan `is_sabtu_tutup_2026` (batas periodenya diturunkan dari pola tutup pada data pemakaian ayam itu sendiri).
- Kolom dengan sentinel value -1 (hanya tersedia pada Nov 2026): `stok_awal_aktual`, `masuk_sup_lo`, `keluar_buku_s1`, `keluar_buku_s2`, `keluar_buku_dapur`, `stok_akhir_fisik`, `pemakaian_aktual_fisik`, `selisih_so_dilaporkan`, dan `masuk_supplier_ayam`.

Ketiga, daftar 21 fitur aman berikut dipakai sebagai input `X` karena tersedia lengkap di seluruh 1.065 hari data dan hanya bergantung pada informasi masa lalu atau kalender (bebas *data leakage*): `hari_ke`, `bulan`, `dow_sin`, `dow_cos`, `month_sin`, `month_cos`, `lag_1`, `lag_2`, `lag_3`, `lag_7`, `lag_14`, `lag_28`, `rolling_mean_7`, `rolling_std_7`, `rolling_mean_14`, `rolling_mean_30`, `is_akhir_pekan`, `is_ramadhan_lebaran`, `is_pkkmb_awal_gasal`, `is_libur_semester`, `is_setelah_penutupan_gerbang`. Evaluasi model Random Forest pada paket Data Science ini telah dihitung ulang memakai tepat 21 fitur aman tersebut.

Keempat, aturan *post-processing* hasil prediksi dan pembanding baseline diterapkan (W5/W7): pastikan `pred = np.clip(pred, 0, None)` dan paksa `pred = 0` setiap `hari_ke == 6` (Minggu). Selain `baseline_dow_train` (MAE 57,93 di `test`), `baseline_dow_recent28` dipakai sebagai baseline terkuat (MAE 29,31 di `test`; MAE 20,93 di data Nov aktual). Untuk pembagian peran, uji model Random Forest pada paket Data Science ini hanyalah uji pengaruh fitur (Side Quest DS); perbandingan model Random Forest vs LSTM dan pemilihan model produksi tetap berada di tim Next-Gen AI (W5).

Kelima, saat back-end `/api/v1` mengirimkan riwayat pemakaian ayam 30 hari terakhir (`history_30d`), layanan FastAPI dapat menghitung fitur `lag_*` dan `rolling_*` pemakaian ayam langsung saat dibutuhkan memakai fungsi yang sama dengan `build_ds_deliverables.py`.

### B. Untuk Tim AI Full-Stack (Alfin dan Naufal) - Tugas W8-W12

Tim AI Full-Stack memuat dataset dan parameter stok ayam ke basis data Neon untuk dipakai back-end Express lewat empat langkah berikut.

1. Muat skema `sql/01_schema_postgresql.sql` lebih dulu di Neon PostgreSQL, lalu jalankan `sql/02_seed_data_postgresql.sql`.
2. Baca tabel `ds_safety_stock_parameter` untuk fitur peringatan stok minimum (W10), dengan nilai `safety_stock_rekomendasi = 100` untuk total semua potongan atau rincian 23, 22, 23, 21, 13, dan 10 potong per potongan ayam.
3. Terapkan rumus rekomendasi jumlah beli ayam (W11) pada jalur utama dengan `MAX(0, SUM(prediksi_fastapi_horizon) + safety_stock - sisa_stok_saat_ini)`. Apabila layanan FastAPI tidak merespons, gunakan jalur cadangan dengan mengambil rata-rata pemakaian ayam 7 hari buka terakhir dari view `v_fallback_7hari_terakhir` lalu memasukkannya ke rumus yang sama.
4. Sertakan filter `WHERE is_ayam = 1` saat mengimpor `pembelian_supplier_bersih.csv` agar 17 baris Tahu tidak ikut masuk ke stok ayam.
