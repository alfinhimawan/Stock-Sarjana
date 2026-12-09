# W2 - Catatan Wrangling dan Dataset

| Keterangan | Detail |
| :--- | :--- |
| Tim Capstone | A26-CS281 (StokSarjana) |
| Penanggung Jawab W2 | Afzaal Mawla Syamsher Ulhaq (DS015B6Y0067), bersama Muhamad Anggara Ramadhan (DS318B6Y1913) |
| Skrip Pipeline | `data-science/src/build_ds_deliverables.py` dan notebook `Analisis_Data_dan_Safety_Stock_AGS.ipynb` |

Dokumen ini menjelaskan sumber data mentah dari UMKM Ayam Geprek Sarjana (AGS), tahapan pembersihan data langkah demi langkah, serta daftar berkas bersih yang diserahkan ke tim Next-Gen AI dan AI Full-Stack.

## 1. Sumber Data Mentah

Seluruh data berasal dari catatan operasional primer AGS yang terbagi ke enam kelompok berkas:

1. **Tiga berkas Excel Laporan Summary Sales D'Retail** (`2024`, `2025`, dan `2026` s.d. 1 Desember 2026) yang memuat 861 hari buka, omzet bersih harian, dan rata-rata nilai struk (`Average Sales`).
2. **Enam berkas PDF laporan stok ayam bulanan November 2026** untuk keenam potongan ayam (`Dada Tulang`, `Paha Atas`, `Paha Bawah`, `Sayap`, `Menthok`, dan `Dada Lembut`), berisi 180 baris catatan stok awal ayam, stok masuk, ayam keluar Shift 1, ayam keluar Shift 2, stok akhir buku, fisik stock opname (SO), dan selisih stok ayam SO. Pencatatan stok ayam harian baru diterapkan AGS mulai November 2026.
3. **Berkas `Data Pembelian Ayam.xlsx`** berisi 162 baris pencatatan stok masuk tanggal 2 November-2 Desember 2026, terdiri atas 145 baris potongan ayam (120 baris kiriman 5 potongan karkas ayam dari pemasok serta 25 baris hasil *fillet* internal `Dada Lembut` @20 potong dari 10 potong `Menthok`) dan 17 baris item `Tahu` (bahan non-ayam di luar cakupan MVP).
4. **Tiga foto faktur penjualan PT. Saliman Riyanto Raharjo** tanggal 3, 4, dan 7 Desember 2026 sebagai bukti fisik satuan kemasan ayam karkas (ayam utuh 1 ekor yang dipotong 9 pada item `AYAM POTONG 9 SARJANA BEKU` kemasan 20 ekor) serta struktur nota asli pemasok.
5. **Tiga berkas sampel `Laporan_Sales_by_Item_April` (`2024`, `2025`, dan `2026`)** dari D'Retail (total 25.299 baris detail transaksi selama 65 hari buka) untuk memvalidasi stabilitas harga menu lintas tahun, menguji akurasi faktor kalibrasi terhadap porsi ayam terjual di kasir, serta menyusun daftar konversi menu ke potong ayam bagi fitur T2.
6. **Berkas `SO AGS OKTOBER 2026.xlsx`** berisi hasil hitung fisik *stock opname* mingguan (tanggal 7, 14, 21, dan 30 Oktober 2026) sebagai pembanding kondisi stok 5 potongan karkas sebelum sistem pencatatan harian diterapkan pada November 2026.

Sepanjang pengolahan data, kami mempertahankan satuan stok operasional dapur yaitu **potong** (`pcs`), tanpa mengubahnya ke kilogram.

## 2. Tahapan Pembersihan dan Konstruksi Dataset

Skrip `build_ds_deliverables.py` menjalankan pembersihan data secara berurutan dan dapat diulang (*reproducible*) melalui enam langkah berikut:

1. **Validasi ekstraksi terhadap baris total asli:** Setiap berkas Excel D'Retail dicocokkan jumlah omzet hariannya terhadap baris `TOTAL` di akhir lembar kerja (selisih omzet Rp0 di ketiga berkas, 0 duplikat tanggal). Pada keenam PDF stok ayam November 2026, hasil pembacaan 30 hari per potongan dicocokkan dengan baris `REKAP TOTAL BULANAN` dan seluruh 180 baris cocok dengan selisih pencatatan 0 potong.
2. **Pemisahan bahan non-ayam pada log pembelian pemasok:** Pada `Data Pembelian Ayam.xlsx`, 17 baris item `Tahu` diberi penanda `is_ayam = 0` agar terpisah tegas dari 145 baris pembelian ayam (`is_ayam = 1`).
3. **Perhitungan ulang pemakaian ayam aktual dan pembersihan empat kejadian selisih stok ayam buku dapur & spreadsheet:** Karena angka keluar di buku kertas mengandung salah tulis, pemakaian ayam harian November 2026 dihitung ulang langsung dari selisih stok fisik ayam berurutan `Stok Fisik Akhir(t-1) + Masuk(t) - Stok Fisik Akhir(t)` yang menghasilkan **6.352 potong bersih** (angka kolom keluar buku mentah 6.554 potong tetap disimpan untuk audit). Langkah ini mengoreksi empat kejadian pada berkas asli (dua selisih pencatatan stok ayam buku dapur dan dua masalah sel/rumus spreadsheet):
   - *3 November 2026 (buku dapur):* catatan kertas Shift 1 menulis 479 potong ayam keluar padahal stok fisik hanya berkurang 308 potong (koreksi outlier +171 potong);
   - *23 November 2026 (buku dapur):* `Dada Lembut` tertulis keluar 20 potong sementara kolom stok masuk 0 dan fisik SO malam hari tetap utuh 20 potong (koreksi selisih pencatatan stok ayam +20 potong);
   - *14-16 November 2026 (spreadsheet):* sel Fisik SO `Dada Lembut` pada 14 November kosong (`-`) padahal stok buku masih 20 potong (-20 pada 14 Nov yang memantul +20 pada 16 Nov karena Stok Awal ayam ikut terbaca 0), sehingga diisi 20 potong mengikuti stok bukunya;
   - *26-29 November 2026 (spreadsheet):* rumus kolom Stok Awal ayam di lima PDF karkas bergeser mengambil Fisik SO dua hari sebelumnya (H-2) dan memicu selisih stok ayam SO bersih +67 potong (-5 pada 26 Nov, +43 pada 27 Nov, dan +29 pada 28 Nov), sehingga stok awal ayam bersih ditarik langsung dari stok fisik akhir H-1.
4. **Penanganan hari Minggu, dekomposisi *fillet* internal, dan pemeriksaan *leftover* (LO):** Karena outlet tutup rutin setiap Minggu (masuk = 0, keluar = 0), nilai stok akhir fisik ayam hari Minggu diisi dari sisa stok fisik Sabtu sore (*forward-fill*) agar deret tanggal tetap utuh. Kami juga mencocokkan kolom `Masuk (Sup + LO)` di enam PDF November (`6.199` potong) terhadap catatan stok masuk ayam di `Data Pembelian Ayam.xlsx` pada periode yang sama (`6.130` potong, yang terdiri atas `5.670` potong karkas murni dari pemasok PT. Saliman Riyanto Raharjo setara `630` ekor dan `460` potong `Dada Lembut` hasil *fillet* internal dapur dari `230` potong `Menthok` meskipun kolom Excel masih mencantumkan label `Pembelian Supplier`). Selisih stok masuk `+69` potong (23 Paha Atas, 18 Paha Bawah, 15 Dada Tulang, 8 Menthok, 5 Sayap, dan 0 Dada Lembut) merupakan ayam matang sisa malam sebelumnya yang disimpan di kulkas dan disajikan ulang keesokan harinya sesuai SOP LO UMKM. Dengan demikian, angka `6.352` potong pada `pemakaian_aktual_fisik` mencerminkan **total pergerakan keluar gabungan 6 buku stok** (terdiri atas `5.892` potong keluar dari 5 boks karkas pemasok termasuk `230` `Menthok` bahan *fillet* dan `69` LO, ditambah `460` potong `Dada Lembut` hasil *fillet*). Jika `230` `Menthok` bahan *fillet* dikeluarkan dari penjumlahan ganda, porsi ayam siap jual bersih selama November 2026 berjumlah **`6.122` porsi** (`6.053` porsi tanpa `69` LO), sedangkan pemakaian karkas mentah murni dari pemasok tanpa LO berjumlah **`5.823` potong** (`~647,0` ekor). Basis `6.352` tetap dipertahankan pada dataset serah terima agar konsisten 100% dengan rumus agregasi 6 potongan (`SUM(stock_out_items.quantity)`) pada *view* `v_daily_usage_unified` di `core-api`, sementara `Safety Stock` total terbukti invarian di `100` potong pada ketiga basis tersebut.
5. **Kalibrasi omzet kasir ke potong ayam dan pembentukan deret 1.065 hari:** Dari 25 hari buka November 2026 (omzet Rp98.660.550 dan total pergerakan keluar 6 buku 6.352 potong), diperoleh faktor konversi `1 potong = Rp15.532,20` (r = 0,9953; MAE 5,32 potong/hari; MAPE 2,37%; sebagai pembanding, pada basis porsi siap jual bersih `6.122` porsi faktornya `Rp16.115,74/porsi` dengan r = 0,9966, MAE 4,28, dan MAPE 1,89%). Faktor `Rp15.532,20/potong` dipakai untuk mengestimasi pemakaian ayam pada hari buka di luar November 2026 di atas deret tanggal berurutan tanpa putus `2024-01-02` sampai `2026-12-01` (1.065 hari). Kolom `sumber_pemakaian` membedakan tiga jenis baris: `aktual_so_nov2026` (25 hari buka Nov 2026), `estimasi_terkalibrasi_dretail` (836 hari buka lainnya), dan `tutup_operasional` (204 hari tutup, bernilai 0).
6. **Pembentukan fitur kalender dan lag bebas kebocoran data:** Seluruh fitur `lag_1` s.d. `lag_28` serta `rolling_*` dihitung dari deret pemakaian ayam yang sudah digeser satu hari ke belakang (`shift(1)`), lalu data dibagi secara kronologis ke `train` (`2024-01-02..2026-06-30`), `val` (`2026-07-01..2026-09-30`), dan `test` (`2026-10-01..2026-12-01`).

## 3. Berkas Keluaran (`data/processed/` dan `sql/`)

Pipeline menghasilkan delapan berkas CSV bersih di `data/processed/` beserta dua berkas SQL di `sql/`:

- `pemakaian_ayam_harian.csv` (1.065 baris, 58 kolom): dataset harian utama untuk pelatihan model AI dan riwayat pemakaian ayam di aplikasi.
- `stok_harian_per_potongan_nov2026.csv` (180 baris, 17 kolom): catatan stok ayam harian enam potongan ayam selama November 2026 beserta kolom `flag_anomali`.
- `pembelian_supplier_bersih.csv` (162 baris, 9 kolom): log stok masuk bahan dari pemasok dengan pemisah `is_ayam` (`1` ayam, `0` Tahu).
- `rekomendasi_safety_stock.csv` (7 baris, 15 kolom): parameter *safety stock* ayam, `rop_pagi_pra_supplier`, dan pengali periode kampus (1 baris total + 6 baris potongan ayam).
- `rekonsiliasi_bulanan_dretail.csv` (36 baris, 11 kolom): bukti validasi W4 kecocokan omzet bulanan terhadap D'Retail (selisih omzet 0,0000%).
- `evaluasi_baseline_dan_fitur.csv` (15 baris, 7 kolom): perbandingan MAE dan RMSE kelima skema baseline dan Random Forest pada tiga segmen uji.
- `prediksi_evaluasi_harian.csv` (154 baris, 3 kolom): kurva prediksi pemakaian ayam harian bebas *data leakage* pada segmen `val` (92 hari) dan `test` (62 hari) untuk evaluasi visual dan dasbor Streamlit tanpa melatih ulang model saat runtime.
- `referensi_konversi_menu_dretail.csv` (96 baris, 8 kolom): tabel pemetaan 96 nama menu kasir D'Retail (`menu_name`) ke `potong_per_porsi` (`1.0` untuk porsi ayam dan `0.0` untuk minuman/pelengkap non-ayam) dari sampel *Sales by Item* April 2024-2026 sebagai referensi siap pakai fitur T2.
- `sql/01_schema_postgresql.sql` dan `sql/02_seed_data_postgresql.sql`: skrip pembuatan tabel/view dan pemuatan data awal ke Neon PostgreSQL.

## 4. Catatan Penting untuk Tim Penerima

Pada `pemakaian_ayam_harian.csv`, sembilan kolom audit stok fisik ayam November 2026 diisi dengan *sentinel value* `-1` pada 1.035 hari di luar November 2026 untuk menandakan tidak ada observasi stok ayam dapur pada tanggal tersebut (bukan stok negatif) sekaligus menjaga dataset bebas `NaN`. Kesembilan kolom tersebut, bersama tiga kolom turunan catatan tutup hari-H (`is_libur_nasional_cuti`, `is_kuliah_aktif`, dan `is_sabtu_tutup_2026`), dilarang dipakai sebagai fitur pelatihan model W5. Daftar lengkap 21 fitur aman dijelaskan di `docs/DATA_DICTIONARY.md` Bagian 4.
