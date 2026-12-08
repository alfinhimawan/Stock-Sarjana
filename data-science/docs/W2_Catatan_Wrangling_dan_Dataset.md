# W2 - Catatan Wrangling dan Dataset

| Keterangan | Detail |
| :--- | :--- |
| Tim Capstone | A26-CS281 (StokSarjana) |
| Penanggung Jawab W2 | Afzaal Mawla Syamsher Ulhaq (DS015B6Y0067), bersama Muhamad Anggara Ramadhan (DS318B6Y1913) |
| Skrip Pipeline | `data-science/src/build_ds_deliverables.py` dan notebook `Analisis_Data_dan_Safety_Stock_AGS.ipynb` |

Dokumen ini menjelaskan sumber data mentah dari UMKM Ayam Geprek Sarjana (AGS), tahapan pembersihan data langkah demi langkah, serta daftar berkas bersih yang diserahkan ke tim Next-Gen AI dan AI Full-Stack.

## 1. Sumber Data Mentah

Seluruh data berasal dari catatan operasional primer AGS yang terbagi ke empat kelompok berkas:

1. **Tiga berkas Excel Laporan Summary Sales D'Retail** (`2024`, `2025`, dan `2026` s.d. 1 Desember 2026) yang memuat 861 hari buka, omzet bersih harian, dan rata-rata nilai struk (`Average Sales`).
2. **Enam berkas PDF laporan stok bulanan November 2026** untuk keenam potongan ayam (`Dada Tulang`, `Paha Atas`, `Paha Bawah`, `Sayap`, `Menthok`, dan `Dada Lembut`), berisi 180 baris catatan stok awal, stok masuk, keluar Shift 1, keluar Shift 2, stok akhir buku, fisik stock opname (SO), dan selisih SO.
3. **Berkas `Data Pembelian Ayam.xlsx`** berisi 162 baris pencatatan stok masuk tanggal 2 November-2 Desember 2026, terdiri atas 145 baris potongan ayam dan 17 baris item `Tahu` (bahan non-ayam di luar cakupan MVP).
4. **Tiga foto faktur penjualan PT. Saliman Riyanto Raharjo** tanggal 3, 4, dan 7 Desember 2026 sebagai bukti fisik satuan kemasan ayam karkas (ayam utuh 1 ekor yang dipotong 9 pada item `AYAM POTONG 9 SARJANA BEKU` kemasan 20 ekor) serta struktur nota asli pemasok.

Sepanjang pengolahan data, kami mempertahankan satuan stok operasional dapur yaitu **potong** (`pcs`), tanpa mengubahnya ke kilogram.

## 2. Tahapan Pembersihan dan Konstruksi Dataset

Skrip `build_ds_deliverables.py` menjalankan pembersihan data secara berurutan dan dapat diulang (*reproducible*) melalui enam langkah berikut:

1. **Validasi ekstraksi terhadap baris total asli:** Setiap berkas Excel D'Retail dicocokkan jumlah hariannya terhadap baris `TOTAL` di akhir lembar kerja (selisih Rp0 di ketiga berkas, 0 duplikat tanggal). Pada keenam PDF stok November 2026, hasil pembacaan 30 hari per potongan dicocokkan dengan baris `REKAP TOTAL BULANAN` dan seluruh 180 baris cocok dengan selisih 0 potong.
2. **Pemisahan bahan non-ayam pada log pembelian:** Pada `Data Pembelian Ayam.xlsx`, 17 baris item `Tahu` diberi penanda `is_ayam = 0` agar terpisah tegas dari 145 baris pembelian ayam (`is_ayam = 1`).
3. **Perhitungan ulang pemakaian ayam aktual dan pembersihan empat anomali buku dapur & spreadsheet:** Karena angka keluar di buku kertas mengandung salah tulis, pemakaian ayam harian November 2026 tidak diambil dari kolom keluar buku (6.554 potong), melainkan dihitung ulang dari selisih stok berurutan `Stok Fisik Akhir(t-1) + Masuk(t) - Stok Fisik Akhir(t)` yang menghasilkan **6.352 potong bersih**. Langkah ini sekaligus mengoreksi empat kejadian anomali pada berkas asli (dua selisih catat buku dapur dan dua masalah sel/rumus spreadsheet):
   - *3 November 2026 (buku dapur):* catatan kertas Shift 1 menulis 479 potong keluar padahal fisik hanya berkurang 308 potong (koreksi outlier +171 potong);
   - *23 November 2026 (buku dapur):* `Dada Lembut` tertulis keluar 20 potong sementara kolom masuk 0 dan fisik SO malam hari tetap utuh 20 potong (koreksi selisih catat +20 potong);
   - *14-16 November 2026 (spreadsheet):* sel Fisik SO `Dada Lembut` pada 14 November kosong (`-`) padahal stok buku masih 20 potong (-20 pada 14 Nov yang memantul +20 pada 16 Nov karena Stok Awal ikut terbaca 0), sehingga diisi 20 potong mengikuti stok bukunya;
   - *26-29 November 2026 (spreadsheet):* rumus kolom Stok Awal di lima PDF karkas bergeser mengambil Fisik SO dua hari sebelumnya (H-2) dan memicu selisih SO bersih +67 potong (-5 pada 26 Nov, +43 pada 27 Nov, dan +29 pada 28 Nov), sehingga stok awal bersih ditarik langsung dari fisik akhir H-1.
4. **Penanganan hari Minggu dan pemeriksaan komponen *leftover* (LO):** Karena outlet tutup rutin setiap Minggu (masuk = 0, keluar = 0), nilai stok akhir fisik hari Minggu diisi dari sisa fisik Sabtu sore (*forward-fill*) agar deret tanggal tetap utuh. Kami juga mencocokkan kolom `Masuk (Sup + LO)` di enam PDF November (6.199 potong) terhadap pembelian ayam murni di Excel pada periode yang sama (6.130 potong). Selisih +69 potong (23 Paha Atas, 18 Paha Bawah, 15 Dada Tulang, 8 Menthok, 5 Sayap, dan 0 Dada Lembut) merupakan ayam matang sisa malam sebelumnya yang disimpan di kulkas dan disajikan ulang keesokan harinya sesuai SOP LO UMKM. Artinya, `pemakaian_aktual_fisik = 6.352 potong` mencerminkan porsi ayam siap jual yang terpakai, sedangkan serapan ayam mentah murni berjumlah 6.283 potong (selisih 1,09%, keduanya berkorelasi r > 0,995 terhadap omzet kasir).
5. **Kalibrasi omzet kasir ke potong ayam dan pembentukan deret 1.065 hari:** Dari 25 hari buka November 2026 (omzet Rp98.660.550 dan pemakaian ayam aktual 6.352 potong), diperoleh faktor konversi `1 potong = Rp15.532,20` (r = 0,9953; MAE 5,32 potong/hari; MAPE 2,37%). Faktor ini dipakai untuk mengestimasi pemakaian ayam pada hari buka di luar November 2026 di atas deret tanggal berurutan tanpa putus `2024-01-02` sampai `2026-12-01` (1.065 hari). Kolom `sumber_pemakaian` membedakan tiga jenis baris: `aktual_so_nov2026` (25 hari buka Nov 2026), `estimasi_terkalibrasi_dretail` (836 hari buka lainnya), dan `tutup_operasional` (204 hari tutup, bernilai 0).
6. **Pembentukan fitur kalender dan lag bebas kebocoran data:** Seluruh fitur `lag_1` s.d. `lag_28` serta `rolling_*` dihitung dari deret pemakaian ayam yang sudah digeser satu hari ke belakang (`shift(1)`), lalu data dibagi secara kronologis ke `train` (`2024-01-02..2026-06-30`), `val` (`2026-07-01..2026-09-30`), dan `test` (`2026-10-01..2026-12-01`).

## 3. Berkas Keluaran (`data/processed/` dan `sql/`)

Pipeline menghasilkan enam berkas CSV bersih di `data/processed/` beserta dua berkas SQL di `sql/`:

- `pemakaian_ayam_harian.csv` (1.065 baris, 58 kolom): dataset harian utama untuk pelatihan model AI dan riwayat pemakaian ayam di aplikasi.
- `stok_harian_per_potongan_nov2026.csv` (180 baris, 17 kolom): stok harian enam potongan ayam selama November 2026 beserta kolom `flag_anomali`.
- `pembelian_supplier_bersih.csv` (162 baris, 9 kolom): log stok masuk pemasok dengan pemisah `is_ayam` (`1` ayam, `0` Tahu).
- `rekomendasi_safety_stock.csv` (7 baris, 15 kolom): parameter *safety stock*, `rop_pagi_pra_supplier`, dan pengali periode kampus (1 baris total + 6 baris potongan).
- `rekonsiliasi_bulanan_dretail.csv` (36 baris, 11 kolom): bukti validasi W4 kecocokan omzet bulanan terhadap D'Retail (selisih 0,0000%).
- `evaluasi_baseline_dan_fitur.csv` (15 baris, 7 kolom): perbandingan MAE dan RMSE kelima skema baseline dan Random Forest pada tiga segmen uji.
- `sql/01_schema_postgresql.sql` dan `sql/02_seed_data_postgresql.sql`: skrip pembuatan tabel/view dan pemuatan data awal ke Neon PostgreSQL.

## 4. Catatan Penting untuk Tim Penerima

Pada `pemakaian_ayam_harian.csv`, sembilan kolom audit stok fisik November 2026 diisi dengan *sentinel value* `-1` pada 1.035 hari di luar November 2026 untuk menandakan tidak ada observasi stok dapur pada tanggal tersebut (bukan stok negatif) sekaligus menjaga dataset bebas `NaN`. Kesembilan kolom tersebut, bersama tiga kolom turunan catatan tutup hari-H (`is_libur_nasional_cuti`, `is_kuliah_aktif`, dan `is_sabtu_tutup_2026`), dilarang dipakai sebagai fitur pelatihan model W5. Daftar lengkap 21 fitur aman dijelaskan di `docs/DATA_DICTIONARY.md` Bagian 4.
