# Kamus Data (Data Dictionary) dan Panduan Serah Terima Dataset (W4)

- Tim Capstone: A26-CS281 (StokSarjana)
- PIC Data Science: Muhamad Anggara Ramadhan (DS318B6Y1913) dan Afzaal Mawla Syamsher Ulhaq (DS015B6Y0067)
- Pengguna Dataset: Tim Next-Gen AI (Alvito dan Glenferdinza) serta Tim AI Full-Stack (Alfin dan Naufal)

Dokumen ini merinci seluruh berkas dataset bersih pada paket Data Science, arti setiap kolom, serta langkah pemakaian dataset bagi tim Next-Gen AI (W5-W7) dan tim AI Full-Stack (W8-W12). Sebelum melatih model atau memuat database, perhatikan aturan *sentinel value* `-1` di Bagian 2 serta panduan integrasi lintas-tim di Bagian 4.

## 1. Daftar Berkas CSV dan Tabel PostgreSQL

Hasil pengolahan data tersimpan dalam delapan berkas CSV di `data/processed/` serta skrip skema dan *seed* PostgreSQL di `sql/`. Khusus tabel `ds_pemakaian_ayam_harian`, skema SQL memuat 40 kolom inti yang dibutuhkan aplikasi web dan pelatihan model, sedangkan 18 kolom rincian struk kasir (`item_sales`, `net_sales`, `gross_sales`, `void_sales`, `discount_*`, `hari_dalam_bulan`, `minggu_ke`, `kuartal`, `is_minggu_tutup`) dan kolom audit stok fisik ayam November tetap disimpan lengkap di versi CSV (58 kolom).

| Nama File CSV (`data/processed/`) | Tabel / View PostgreSQL (`sql/01_schema_postgresql.sql`) | Jumlah Baris | Deskripsi Singkat |
| :--- | :--- | :---: | :--- |
| `pemakaian_ayam_harian.csv` | `ds_pemakaian_ayam_harian` (40 kolom inti) | 1.065 | Deret waktu harian berurutan (`2024-01-02` s.d. `2026-12-01`) berisi omzet kasir D'Retail, target `pemakaian_ayam`, fitur kalender akademik UNY, fitur `lag_*` dan `rolling_*`, baseline, serta label `split_set`. |
| `stok_harian_per_potongan_nov2026.csv` | `ds_stok_potongan_harian` | 180 | Catatan stok ayam harian 6 potongan selama November 2026 (30 hari x 6 potongan) lengkap dengan `pemakaian_aktual_fisik` dan kategori `flag_anomali`. |
| `pembelian_supplier_bersih.csv` | `ds_pembelian_supplier` | 162 | Log pembelian bahan pemasok (`2026-11-02` s.d. `2026-12-02`) dengan penanda `is_ayam` untuk memisahkan 145 baris potongan ayam dari 17 baris `Tahu`. |
| `rekomendasi_safety_stock.csv` | `ds_safety_stock_parameter` | 7 | Nilai `safety_stock_rekomendasi`, `rop_pagi_pra_supplier`, dan pengali periode kampus untuk stok ayam total (1 baris) serta tiap potongan ayam (6 baris). |
| `rekonsiliasi_bulanan_dretail.csv` | View `v_rekonsiliasi_bulanan` | 36 | Bukti validasi W4: kecocokan omzet bulanan 100% (selisih omzet 0,0000%) terhadap laporan Summary Sales D'Retail. |
| `evaluasi_baseline_dan_fitur.csv` | - | 15 | Ringkasan MAE dan RMSE 5 skema baseline dan Random Forest pada segmen `val`, `test`, dan `test_aktual_nov2026`. |
| `prediksi_evaluasi_harian.csv` | - | 154 | Kurva prediksi pemakaian ayam harian bebas *data leakage* pada segmen `val` (92 hari) dan `test` (62 hari) untuk evaluasi visual dan dasbor Streamlit tanpa melatih ulang model saat runtime. |
| `referensi_konversi_menu_dretail.csv` | Referensi seed `menu_chicken_mapping` (T2) | 96 | Pemetaan 96 nama menu kasir D'Retail (`menu_name`) ke `potong_per_porsi` (`1.0` ayam vs `0.0` non-ayam) dengan volume bersih `Item Sold - Item Void` (`18.538` porsi ayam bersih) dari sampel *Sales by Item* April 2024-2026. |

## 2. Kamus Kolom `pemakaian_ayam_harian.csv` (Dataset Utama AI & Full-Stack)

> **Peringatan sentinel value -1 (wajib dibaca Tim Next-Gen AI W5, Alvito dan Glenferdinza):**
> Sembilan kolom observasi stok fisik ayam November 2026 di `pemakaian_ayam_harian.csv` (`stok_awal_aktual`, `masuk_sup_lo`, `keluar_buku_s1`, `keluar_buku_s2`, `keluar_buku_dapur`, `stok_akhir_fisik`, `pemakaian_aktual_fisik`, `selisih_so_dilaporkan`, dan `masuk_supplier_ayam`) diisi dengan nilai `-1` pada 1.035 hari di luar November 2026 agar dataset tidak mengandung `NaN`.
> Kesembilan kolom tersebut **dilarang dijadikan fitur input `X`** pada pelatihan model W5. Gunakan `pemakaian_ayam` sebagai target `y` di seluruh 1.065 baris; asal nilai target dibedakan lewat `sumber_pemakaian`, yaitu fisik aktual November 2026 (`aktual_so_nov2026`), estimasi terkalibrasi omzet D'Retail di luar November 2026 (`estimasi_terkalibrasi_dretail`), dan hari tutup (`tutup_operasional`).

| Kolom | Tipe | Rentang / Nilai Valid | Penjelasan |
| :--- | :--- | :--- | :--- |
| `tanggal` | `DATE` / `str` | `2024-01-02` .. `2026-12-01` | Tanggal kalender unik dan berurutan tanpa tanggal yang terlewat. |
| `is_buka` | `int` | `0` atau `1` | `1` bila outlet memiliki transaksi di D'Retail, `0` bila tutup operasional. |
| `omset` | `float` | `0` .. `18.101.000` | Omzet bersih harian (Rupiah) dari Laporan Summary Sales D'Retail (`0` saat tutup; puncak Rp18.101.000 pada `2025-05-05` dengan rata-rata struk Rp67.290, indikasi pesanan borongan/katering acara kampus). |
| `jumlah_transaksi` | `int` | `0` .. `426` | Jumlah struk kasir harian (`round(omset / avg_sales)`; puncak `426` struk pada `2024-08-12` saat PKKMB). |
| `avg_sales` | `float` | `>= 0` | Rata-rata nilai transaksi per struk (Rupiah). |
| `pemakaian_estimasi_omset` | `int` | `>= 0` | Estimasi porsi siap jual bersih dari kalibrasi omzet `round(omset / 16115.74)`. |
| `pemakaian_aktual_fisik` | `int` | `-1` atau `>= 0` | Porsi ayam siap jual bersih hasil perhitungan ulang SO Nov 2026 (total **`6.122` porsi** = pergerakan 6 buku `6.352` dikurangi `230` Menthok bahan *fillet* `Dada Lembut`; bernilai `-1` di luar Nov 2026). |
| `stok_awal_aktual`, `masuk_sup_lo`, `keluar_buku_s1`, `keluar_buku_s2`, `keluar_buku_dapur`, `stok_akhir_fisik`, `selisih_so_dilaporkan`, `masuk_supplier_ayam` | `int` | `-1` atau nilai Nov 2026 | Kolom audit stok khusus Nov 2026 di berkas CSV (sentinel `-1` di luar Nov 2026). Dilarang dipakai sebagai fitur training W5. |
| `pemakaian_ayam` | `int` | `>= 0` | Target utama (`y`): berisi `pemakaian_aktual_fisik` pada `2026-11-01..2026-11-30`, `pemakaian_estimasi_omset` pada hari buka lain, dan `0` saat tutup. |
| `sumber_pemakaian` | `str` | `aktual_so_nov2026`, `estimasi_terkalibrasi_dretail`, `tutup_operasional` | Penanda asal angka pada kolom `pemakaian_ayam`. |
| `tahun`, `bulan`, `hari_dalam_bulan`, `hari_ke` | `int` | `hari_ke`: `0` (Senin) .. `6` (Minggu) | Komponen tanggal kalender standar. |
| `nama_hari` | `str` | `Senin` .. `Minggu` | Nama hari dalam bahasa Indonesia. |
| `is_akhir_pekan`, `is_minggu_tutup` | `int` | `0` atau `1` | Penanda hari Sabtu/Minggu dan tutup rutin hari Minggu. |
| `is_setelah_penutupan_gerbang` | `int` | `0` atau `1` | Bernilai `1` mulai `2026-06-01` (periode setelah penutupan gerbang kampus UNY). |
| `is_sabtu_tutup_2026` | `int` | `0` atau `1` | Bernilai `1` pada 18 hari Sabtu tutup (`2026-06-13` s.d. `2026-10-10`). Jangan dijadikan fitur training karena rentang tanggalnya diketahui dari pengamatan pola tutup di data itu sendiri. |
| `is_libur_nasional_cuti` | `int` | `0` atau `1` | Bernilai `1` pada hari tutup non-Minggu di luar Sabtu tutup 2026. Kolom ini diturunkan dari `is_buka == 0` hari berjalan (bukan daftar tanggal merah tahunan), sehingga dilarang dijadikan fitur training karena bocor hari-H. |
| `is_ramadhan_lebaran`, `is_pkkmb_awal_gasal`, `is_libur_semester` | `int` | `0` atau `1` | Penanda periode kampus dari SK Rektor Kalender Akademik UNY (20.1/UN34/II/2023, 31.1/UN34/III/2024, 18.2/UN34/V/2025, 3.13/UN34/V/2026) dan SKB 3 Menteri. Ramadhan/Lebaran = 1 Ramadhan s.d. akhir cuti bersama Idul Fitri; PKKMB = hari pertama PKKMB s.d. 14 hari setelah awal kuliah gasal; Libur Semester = sehari seusai UAS s.d. sehari sebelum kuliah berikutnya. |
| `is_kuliah_aktif` | `int` | `0` atau `1` | Bernilai `1` bila bukan libur semester dan bukan `is_libur_nasional_cuti`. Karena ikut bergantung pada `is_libur_nasional_cuti`, kolom ini juga dilarang dijadikan fitur training. |
| `periode_akademik` | `str` | `pkkmb_awal_gasal`, `kuliah_aktif`, `ramadhan_lebaran`, `libur_semester`, `tutup_operasional` | Kategori tunggal periode operasional untuk pelaporan dan filter dasbor. |
| `dow_sin`, `dow_cos`, `month_sin`, `month_cos` | `float` | `-1.0` .. `1.0` | *Cyclical encoding* hari dan bulan untuk model Neural Network/LSTM atau model berbasis jarak. |
| `lag_1`, `lag_2`, `lag_3`, `lag_7`, `lag_14`, `lag_28` | `float` | `>= 0` | Pemakaian ayam `1..28` hari sebelumnya (`shift(lag)` murni masa lalu, bebas *data leakage*). |
| `rolling_mean_7`, `rolling_std_7`, `rolling_mean_14`, `rolling_mean_30` | `float` | `>= 0` | Rata-rata dan simpangan baku bergerak pemakaian ayam yang dihitung dari `pemakaian_ayam.shift(1)` (bebas *data leakage*). |
| `baseline_dow_train` | `float` | `>= 0` | Rata-rata pemakaian ayam per `hari_ke` pada segmen `train` (`Minggu = 0`). |
| `baseline_dow_recent28` | `float` | `>= 0` | Rata-rata pemakaian ayam dari 4 kemunculan terakhir pada `hari_ke` yang sama sebelum hari berjalan (`shift(1)`). |
| `fallback_7_hari_buka` | `float` | `>= 0` | Rata-rata `pemakaian_ayam` dari 7 hari buka terakhir sebelum hari berjalan (`Minggu = 0`). Definisi yang sama dipakai *view* referensi `v_fallback_7hari_terakhir` (batas statis DS) dan *view* gabungan `v_daily_usage_unified` di aplikasi produksi serta dasbor. |
| `split_set` | `str` | `train`, `val`, `test` | Pembagian kronologis: `train` (`2024-01-02..2026-06-30`, 911 hari), `val` (`2026-07-01..2026-09-30`, 92 hari), dan `test` (`2026-10-01..2026-12-01`, 62 hari). |

## 3. Kamus Kolom Berkas CSV Pendukung Lainnya

### `stok_harian_per_potongan_nov2026.csv` (180 baris, 17 kolom)

- `tanggal` dan `bahan`: tanggal observasi November 2026 serta nama potongan resmi (`Dada Tulang`, `Paha Atas`, `Paha Bawah`, `Sayap`, `Menthok`, `Dada Lembut`).
- `stok_awal_buku`, `masuk_sup_lo`, `keluar_shift_1`, `keluar_shift_2`, `keluar_buku`, `stok_akhir_buku`, `fisik_so_raw`, `selisih_so_raw`, dan `is_so_tercatat`: angka mentah hasil ekstraksi enam PDF stok AGS beserta penanda hari yang memiliki catatan hitung fisik SO (`1` ada SO, `0` tutup Minggu).
- `fisik_so_bersih`, `stok_awal_bersih`, `stok_akhir_fisik_bersih`, dan `pemakaian_aktual_fisik`: angka fisik bersih per boks sesudah perbaikan sel SO kosong (`14-16 Nov` Dada Lembut), pengisian *forward-fill* stok akhir hari Minggu, koreksi selisih pencatatan stok `Dada Lembut` (`23 Nov`), dan perbaikan pergeseran rumus stok awal ayam H-2 (`26-29 Nov`).
- `selisih_pencatatan_dapur`: selisih `keluar_buku - pemakaian_aktual_fisik`.
- `flag_anomali`: label audit baris (`normal`, `outlier_pencatatan_shift1`, `selisih_catat_dada_lembut`, `fisik_so_kosong_di_spreadsheet`, atau `bug_referensi_stok_awal`).

### `pembelian_supplier_bersih.csv` (162 baris)

Berkas ini berisi `timestamp_input`, `tanggal`, `jam_masuk`, `jam_desimal`, `nama_bahan`, `jumlah_masuk`, `satuan` (`Pcs`), `jenis_masuk` (`Pembelian Supplier`), serta `is_ayam` (`1` untuk 145 baris potongan ayam dan `0` untuk 17 baris `Tahu`).

Berdasarkan konfirmasi pengelola pada 3 Desember 2026, `timestamp_input` dan `jam_masuk` (median pukul 13:32:33 WIB) adalah waktu koordinator menginput nota ke spreadsheet, bukan jam kedatangan kurir. Pemesanan ayam dilakukan mulai pukul 16.00 WIB dengan sistem H+1, ayam tiba besok pukul 10.00-12.00 WIB, dan pembayaran nota disetor ke kasir pusat setiap hari Rabu. Karena kiriman ayam baru tiba menjelang siang, batas `rop_pagi_pra_supplier` (**`257` potong total** pada basis porsi siap jual bersih `6.122`) dipertahankan untuk menjamin kebutuhan ayam Shift 1 penuh.

Untuk menyetarakan stok satuan potong dengan aturan pemesanan ayam dalam satuan ekor ayam utuh, kami memakai konversi `1 ekor karkas = 9 potong` (karkas adalah ayam utuh 1 ekor yang dipotong menjadi `2` Dada Tulang, `2` Paha Atas, `2` Paha Bawah, `2` Sayap, dan `1` Menthok). Konversi ini sesuai dengan tiga faktur penjualan pemasok utama ayam karkas AGS tanggal 3, 4, dan 7 Desember 2026 yang mencantumkan item `AYAM POTONG 9 SARJANA BEKU` (kode `APK94`) dalam kemasan `Packaging: 20 Ekor` (180 potong karkas), dengan penagihan menurut berat timbangan 19,36 sampai 20,50 kg pada harga Rp34.000 sampai Rp36.000/kg (total Rp696.960 sampai Rp715.400 per faktur). Berdasarkan konfirmasi pengelola pada 8 Desember 2026, `Dada Lembut` **dibuat sendiri setiap hari di dapur** dengan mem-*fillet* stok `Menthok` (`10 potong Menthok -> 20 potong Dada Lembut`, dicatat masuk dalam batch 20 potong dan tidak dibeli terpisah dari pemasok meskipun di Excel masih berlabel `Pembelian Supplier`; di kasir D'Retail `Dada Lembut` tetap tercatat sebagai menu `Dada Lembut`, sedangkan sisa `Menthok` utuh yang tidak di-*fillet* masuk ke menu `Dada`). Pada cabang rekalibrasi **`feat/ds-net-portion-recalibration`**, target utama `pemakaian_ayam` memakai **`6.122` porsi siap jual bersih** (tanpa hitungan ganda `230` Menthok bahan *fillet*), sehingga bila cabang ini di-merge ke `main`, tim Next-Gen AI perlu melatih ulang `forecast_model.joblib` dan tim AI Full-Stack perlu memuat ulang seed SQL serta menyelaraskan pencatatan `stock_out` di `v_daily_usage_unified` agar 10 Menthok bahan *fillet* tidak ikut dijumlahkan ganda bersama 20 Dada Lembut.

### `rekomendasi_safety_stock.csv` (7 baris, 15 kolom)

- `tingkat` dan `nama_bahan`: level parameter (`total_agregat` untuk `'Semua Potongan Ayam (Total)'` pada basis `6.122` porsi siap jual bersih, atau `per_potongan` untuk keenam boks potongan ayam).
- `proporsi_persen`, `rata_rata_harian`, `std_deviasi_harian`, dan `maksimum_harian`: proporsi porsi siap jual bersih (`6.122`), rata-rata keluar boks harian, simpangan baku harian, dan keluar tertinggi selama 25 hari buka November 2026 (khusus `Menthok`, `proporsi_persen = 6.94%` adalah porsi jual utuh `425/6.122`, sedangkan `rata_rata_harian = 26.20` potong/hari adalah arus keluar boks fisik termasuk `230` bahan *fillet*).
- `service_level_persen` (`95.0`) dan `lead_time_hari` (`1.0`): parameter tingkat layanan 95% (`Z = 1,645`) dan waktu tunggu pemesanan ayam H+1.
- `safety_stock_statistik`, `safety_stock_rekomendasi`, dan `rop_pagi_pra_supplier`: hasil hitung `CEIL(Z × std_harian × √L)`, nilai ambang rekomendasi W10 (`100` potong total; `23/22/23/21/13/10` per boks potongan), serta batas kesiapan stok ayam pagi Shift 1 `CEIL(rata-rata Shift 1 + Z × std Shift 1)` (`257` potong total; rincian per boks `56/55/59/57/29/28` berjumlah `284` potong).
- `rata_rata_stok_akhir_nov2026`, `faktor_pkkmb` (`1.13`), `faktor_libur_ramadhan` (`0.49`), dan `catatan_operasional`: pembanding sisa stok malam aktual November 2026, pengali penyesuaian musim kampus, serta ringkasan aturan pakai parameter di aplikasi.

### `rekonsiliasi_bulanan_dretail.csv` (36 baris, 11 kolom)

- `ym`: periode tahun-bulan (`2024-01` s.d. `2026-12`).
- `hari_buka_dretail`, `omset_dretail`, dan `transaksi_dretail`: jumlah hari buka, total omzet (Rp), dan total transaksi langsung dari berkas Excel *Summary Sales* D'Retail.
- `hari_buka_dataset`, `omset_dataset`, `transaksi_dataset`, dan `total_pemakaian_ayam`: agregat bulanan dari `pemakaian_ayam_harian.csv`.
- `selisih_omset_rp`, `selisih_omset_persen`, dan `status_w4`: selisih omzet rupiah serta persentase (`0,0000%` di seluruh 36 bulan) beserta status kelulusan syarat W4 (`LULUS (<1%)`).

### `evaluasi_baseline_dan_fitur.csv` (15 baris, 7 kolom) dan `prediksi_evaluasi_harian.csv` (154 baris, 3 kolom)

- Pada `evaluasi_baseline_dan_fitur.csv`: `segmen_evaluasi` (`val (Jul-Sep 2026, 92 hari)`, `test (Okt-Des 2026, 62 hari)`, `test_aktual_nov2026 (30 hari)`), `model` (nama kelima metode baseline dan Random Forest), `jumlah_hari`, `mae`, `rmse`, `prediksi_minimum` (`0.0`), dan `prediksi_maksimum`.
- Pada `prediksi_evaluasi_harian.csv`: `tanggal` (`2026-07-01` s.d. `2026-12-01`), `pred_rf_tanpa_kalender`, dan `pred_rf_dengan_kalender` (prediksi pemakaian ayam harian bebas *data leakage* untuk visualisasi kurva evaluasi di dasbor tanpa melatih ulang model saat runtime).

### `referensi_konversi_menu_dretail.csv` (96 baris, 8 kolom)

- `menu_name` dan `kategori_dretail`: nama menu persis pada ekspor *Sales by Item* D'Retail beserta kategori kasirnya (`Makanan`, `Minuman`, `TAKE AWAY`, `PROMO`, `Lain-Lain`).
- `potong_per_porsi` dan `kelompok_potongan_pos`: faktor konversi menu ke potong ayam (`1.0` untuk 77 menu ayam dan `0.0` untuk 19 menu minuman/pelengkap/kemasan) serta kelompok potongannya di kasir (`Dada (Dada Tulang / Menthok Utuh)`, `Dada Lembut (Fillet Menthok 1:2)`, `Paha Atas`, `Paha Bawah`, `Sayap`, `Ayam Belum Dirinci Potongannya (Paket/Promo)`, atau `Non-Ayam`).
- `harga_median_rp`, `total_terjual_sampel_april`, `tahun_sampel`, dan `catatan_konversi`: harga satuan median (Rp), volume terjual bersih (`Item Sold - Item Void`) selama sampel April 2024-2026, tahun kemunculan menu, serta aturan pemetaan untuk fitur rekonsiliasi T2.

## 4. Langkah Integrasi untuk Tim Penerima (Serah Terima W4)

### A. Untuk Tim Next-Gen AI (Alvito dan Glenferdinza) - Tugas W5, W6, dan W7

Ikuti enam langkah berikut saat melatih kandidat model forecasting (Random Forest, Gradient Boosting, dan Neural Network/LSTM) serta membangun endpoint FastAPI:

1. **Gunakan pembagian waktu `split_set`:** latih model pada `train` saat menyetel hyperparameter di `val`, lalu latih ulang pada gabungan `train + val` untuk pengujian akhir di `test` (`2026-10-01..2026-12-01`) agar tidak ada kebocoran dari masa depan.
2. **Buang seluruh kolom bocor hari-H dan kolom sentinel `-1` dari matriks fitur `X`:**
   - Kolom transaksi hari-H: `omset`, `item_sales`, `net_sales`, `gross_sales`, `void_sales`, `discount_bill`, `discount_item`, `jumlah_transaksi`, `avg_sales`, `pemakaian_estimasi_omset`, dan `is_buka`.
   - Kolom turunan pola tutup hari-H: `is_libur_nasional_cuti`, `is_kuliah_aktif`, dan `is_sabtu_tutup_2026`.
   - Kolom stok khusus November dengan sentinel `-1`: `stok_awal_aktual`, `masuk_sup_lo`, `keluar_buku_s1`, `keluar_buku_s2`, `keluar_buku_dapur`, `stok_akhir_fisik`, `pemakaian_aktual_fisik`, `selisih_so_dilaporkan`, dan `masuk_supplier_ayam`.
3. **Pakai tepat 21 fitur aman berikut sebagai input `X`:** `hari_ke`, `bulan`, `dow_sin`, `dow_cos`, `month_sin`, `month_cos`, `lag_1`, `lag_2`, `lag_3`, `lag_7`, `lag_14`, `lag_28`, `rolling_mean_7`, `rolling_std_7`, `rolling_mean_14`, `rolling_mean_30`, `is_akhir_pekan`, `is_ramadhan_lebaran`, `is_pkkmb_awal_gasal`, `is_libur_semester`, dan `is_setelah_penutupan_gerbang`.
4. **Terapkan aturan *post-processing* dan pembanding baseline (W5/W7):** potong prediksi negatif dengan `np.clip(pred, 0, None)` dan paksa prediksi pemakaian ayam `0` setiap `hari_ke == 6` (Minggu). Bandingkan hasil model terhadap `baseline_dow_train` (MAE 56,23 di `test`) dan pembanding terkuat `baseline_dow_recent28` (MAE 28,55 di `test`; MAE 20,65 di Nov aktual).
5. **Hitung fitur inferensi dari `history_30d` (W7):** saat back-end `/api/v1` mengirim riwayat 30 hari terakhir ke `POST /predict`, susun fitur `lag_*` dan `rolling_*` memakai pergeseran `shift(1)` yang sama dengan fungsi `tambah_fitur_historis_dan_baseline()` di `src/build_ds_deliverables.py`.
6. **Aturan ekstraksi foto faktur asli (`POST /scan-receipt` - W6):** ketiga faktur asli pemasok utama ayam karkas AGS (3, 4, dan 7 Desember 2026) mencantumkan satu baris gabungan `AYAM POTONG 9 SARJANA BEKU` dengan `Qty` desimal dalam `KG` (contoh: `20.50 KG`) dan kolom `Packaging: 20 Ekor` (tanpa merinci lima nama potongan satu per satu). Agar keluaran AI cocok dengan stok masuk aplikasi yang bersatuan bulat `potong` per potongan, prompt/parser Vision (`Groq`/`Gemini`/`Hugging Face`) harus mengambil angka bulat `N` pada kolom `Packaging` (`N Ekor`) lalu memecahnya dengan rasio `2:2:2:2:1` menjadi lima baris draf (`2N` Dada Tulang, `2N` Paha Atas, `2N` Paha Bawah, `2N` Sayap, dan `1N` Menthok = total `9N` potong; untuk `20 Ekor` menjadi `40, 40, 40, 40, 20` potong dengan `Sub Total` dibagi proporsional per potong). Jangan mengirim angka berat kilogram sebagai `quantity`.

### B. Untuk Tim AI Full-Stack (Alfin dan Naufal) - Tugas W8-W12

1. **Muat database awal di Neon PostgreSQL:** jalankan `sql/01_schema_postgresql.sql` terlebih dahulu, lalu `sql/02_seed_data_postgresql.sql` sebelum menjalankan migrasi tabel aplikasi.
2. **Ambil nilai ambang stok ayam minimum (W10):** baca `safety_stock_rekomendasi` dari tabel `ds_safety_stock_parameter` (`100` potong untuk baris `'Semua Potongan Ayam (Total)'`, serta `23, 22, 23, 21, 13, 10` potong untuk masing-masing dari enam potongan ayam).
3. **Hitung rekomendasi jumlah beli ayam dan jalur cadangan (W11):** gunakan rumus `MAX(0, CEIL(SUM(prediksi_harian_horizon) + safety_stock - sisa_stok_saat_ini))`. Bila layanan FastAPI gagal merespons, hitung rata-rata pemakaian ayam 7 hari buka terakhir dari *view* gabungan `v_daily_usage_unified` (sedangkan `v_fallback_7hari_terakhir` hanya ditujukan untuk memverifikasi angka statis pada batas data DS 1 Desember 2026).
4. **Filter bahan non-ayam, pencocokan draf nota (W6/W9), dan pemetaan menu D'Retail (T2):** selalu pasang `WHERE is_ayam = 1` saat membaca `ds_pembelian_supplier` agar 17 baris `Tahu` tidak ikut terhitung, pastikan alur draf `POST /receipts/scan` menerima hasil pemecahan `AYAM POTONG 9 SARJANA BEKU` (`Packaging: N Ekor` -> rasio `2:2:2:2:1` = `9N` potong) untuk diperiksa koordinator sebelum disimpan ke `stock_in`, serta gunakan `data/processed/referensi_konversi_menu_dretail.csv` (96 nama menu kasir D'Retail lengkap dengan `potong_per_porsi` `1.0` atau `0.0`) sebagai data awal tabel `menu_chicken_mapping` apabila mengaktifkan fitur unggah *Sales by Item* (T2).
