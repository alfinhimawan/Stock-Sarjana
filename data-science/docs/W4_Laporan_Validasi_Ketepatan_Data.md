# W4 - Laporan Validasi Ketepatan Data, Pengujian, dan Kesiapan Serah Terima

Tim Capstone: `A26-CS281` (StokSarjana)
PIC Pengujian Data (W1-W4): Afzaal Mawla Syamsher Ulhaq (`DS015B6Y0067`) dan Muhamad Anggara Ramadhan (`DS318B6Y1913`)
Skrip Otomasi dan Pengecekan: build_ds_deliverables.py (folder src di dalam paket ini)

---

## 1. Ringkasan Hasil Pengujian Ketepatan Data (Rencana Pengujian Project Plan)

Skrip pipeline menjalankan tujuh pemeriksaan ketepatan data setelah proses pembersihan selesai dan berkas akhir tersimpan.

| Kode Uji | Aspek yang Diuji | Kriteria Kelulusan (Project Plan) | Hasil Aktual | Status |
| :--- | :--- | :--- | :--- | :---: |
| **DS-01** | Rekonsiliasi total bulanan terhadap *Laporan Summary Sales* D'Retail (`2024-2026`, `36` bulan) | Selisih bulanan `< 1%` dan dijelaskan bila ada | Selisih maksimum `0,0000%` (Rp 0) di seluruh 36 bulan. Jumlah tahunan cocok 100% dengan baris `TOTAL`: Rp 1.247.964.915 di 2024, Rp 1.073.373.250 di 2025, dan Rp 813.612.505 di 2026 | **LULUS** |
| **DS-02** | Rekonsiliasi 6 PDF Laporan Stok Bulanan Nov 2026 terhadap `REKAP TOTAL BULANAN` | Cocok dengan angka rekap PDF | Selisih 0 potong pada `Masuk`, `Keluar Shift 1`, dan `Keluar Shift 2` untuk ke-6 potongan (180 baris = 30 hari x 6 potongan) | **LULUS** |
| **DS-03** | Cek duplikat tanggal, kelengkapan grid waktu, dan nilai kosong (`NaN`) | Tidak ada duplikat tanggal dan tidak ada nilai kosong | 0 duplikat tanggal pada 1.065 baris kontinu (`2024-01-02` s.d. `2026-12-01`), dan 0 nilai `NaN` di semua kolom. Nol `NaN` ini tercapai karena sembilan kolom observasi stok November memakai sentinel value -1 pada hari di luar November 2026 sebagai penanda tidak ada observasi, bukan nilai kosong | **LULUS** |
| **DS-04** | Pembersihan nilai tidak wajar dan item di luar scope MVP (`Data Pembelian Ayam.xlsx` dan `STOK *.pdf`) | Outlier, sel kosong, bug referensi, dan non-ayam tertangani | 17 baris `Tahu` diberi penanda `is_ayam = 0`. Outlier `2026-11-03` (+171 ptg), sel kosong `2026-11-14` Dada Lembut, dan bug referensi `26-30 Nov` terdeteksi lalu direkonstruksi menjadi angka resmi 6.352 ptg. Angka `keluar_buku` mentah 6.554 ptg hanya disimpan sebagai kolom audit | **LULUS** |
| **DS-05** | Kelengkapan jawaban pertanyaan bisnis (W1 dan W3) | Minimal 4 pertanyaan bisnis terjawab dengan visualisasi dan *safety stock* | 4 pertanyaan bisnis (PB1-PB4), masing-masing terhubung ke keputusan koordinator, terjawab lengkap disertai temuan pendukung komposisi 6 potongan vs kiriman pemasok, 8 grafik PNG, tabel *safety stock* resmi (100 potong total; rincian 23/22/23/21/13/10), dan *ROP* pagi 269 potong sebagai batas konservatif sebelum pemasok tiba (kedatangan pukul 10.00-12.00 WIB terkonfirmasi UMKM) | **LULUS** |
| **DS-06** | Uji kewajaran prediksi, evaluasi fitur (Side Quest DS), dan bebas *data leakage* (dukungan W3 dan W5) | Tidak ada prediksi negatif, tidak ada kebocoran fitur, dan perbandingan jujur terhadap baseline terkuat | Pada `test (62 hari)`, RF + Kalender resmi UNY (MAE 26,32) mengalahkan baseline terkuat DOW 28 hari terakhir (MAE 29,31) dan RF Tanpa Kalender (29,33). Pada Nov aktual (30 hari), RF + Kalender juga lebih rendah (MAE 16,49 lawan 20,93). Nilai `prediksi_minimum = 0,0`, kolom stok Nov dengan sentinel value `-1` dipisahkan dari fitur training, dan tiga kolom turunan catatan tutup (`is_libur_nasional_cuti`, `is_kuliah_aktif`, `is_sabtu_tutup_2026`) dikeluarkan dari fitur karena bocor hari-H | **LULUS** |
| **DS-07** | Validasi skema dan *seed* SQL PostgreSQL (Neon) plus serah terima kamus data | Dataset siap dipakai tim AI dan Back-end | 01_schema_postgresql.sql, 02_seed_data_postgresql.sql, dan DATA_DICTIONARY.md sudah lengkap | **LULUS** |

---

## 2. Bukti Rekonsiliasi Tahunan dan Sampel Rekonsiliasi Bulanan (`rekonsiliasi_bulanan_dretail.csv`)

### A. Rekonsiliasi Per Berkas Ekspor D'Retail

| Berkas Ekspor D'Retail | Hari Buka | Total Omzet Baris `TOTAL` (Rp) | Jumlah Agregasi Harian Dataset (Rp) | Selisih (Rp) | Selisih (%) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `(AGS)Laporan_Summary_Sales_All_Branc-12-31-2024_23_59_59.xlsx` | 301 | 1.247.964.915 | 1.247.964.915 | 0 | `0,0000%` |
| `(AGS)Laporan_Summary_Sales_All_Branc-12-31-2025_23_59_59.xlsx` | 301 | 1.073.373.250 | 1.073.373.250 | 0 | `0,0000%` |
| `(AGS)Laporan_Summary_Sales_All_Branc-12-01-2026_23_59_59.xlsx` | 259 | 813.612.505 | 813.612.505 | 0 | `0,0000%` |
| **Total Gabungan (2024-2026)** | **861** | **3.134.950.670** | **3.134.950.670** | **0** | **`0,0000%`** |

### B. Rekonsiliasi 6 PDF Laporan Stok Bulanan November 2026

| Bahan (Potongan Ayam) | Rekap Masuk PDF | Agregasi Masuk | Rekap Keluar S1 PDF | Agregasi S1 | Rekap Keluar S2 PDF | Agregasi S2 | Pemakaian Fisik Bersih | Selisih Validasi |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Dada Tulang | 1.275 | 1.275 | 976 | 976 | 371 | 371 | 1.308 | 0 |
| Paha Atas | 1.283 | 1.283 | 986 | 986 | 373 | 373 | 1.312 | 0 |
| Paha Bawah | 1.278 | 1.278 | 1.035 | 1.035 | 332 | 332 | 1.316 | 0 |
| Sayap | 1.265 | 1.265 | 989 | 989 | 317 | 317 | 1.301 | 0 |
| Menthok | 638 | 638 | 489 | 489 | 186 | 186 | 655 | 0 |
| Dada Lembut | 460 | 460 | 500 | 500 | 0 | 0 | 460 | 0 |
| **Total Nov 2026** | **6.199** | **6.199** | **4.975** | **4.975** | **1.579** | **1.579** | **6.352** | **0** |

---

## 3. Penjelasan Selisih Catatan Buku Dapur, SO Spreadsheet, dan Fisik Bersih

Total keluar pada buku dapur selama November 2026 tercatat 6.554 potong, berselisih +202 potong dari angka fisik bersih 6.352 potong. Mayoritas selisih itu, sebesar +171 potong (84,7%), berasal dari satu hari saja pada `2026-11-03` akibat kesalahan catat Shift 1 di kertas. Di luar tanggal tersebut, selisih bersih selama 29 hari kalender tinggal +31 potong atau rata-rata +1,07 potong per hari.

Pada 26-30 November 2026, sel `Stok Awal` di spreadsheet dapur mengalami pergeseran referensi baris sehingga memunculkan selisih SO palsu sebesar +43 potong pada 27 November dan +29 potong pada 28 November. Setelah kami menghitung ulang pemakaian harian lewat rumus `Stok Fisik Akhir(t-1) + Masuk(t) - Stok Fisik Akhir(t)`, korelasi data fisik November 2026 terhadap omzet D'Retail mencapai r = 0,9953.

Karena catatan fisik per potongan baru tersedia selama November 2026 (30 hari), pemakaian harian pada periode `2024-01-02` sampai `2026-10-31` dan `2026-12-01` merupakan estimasi terkalibrasi dari omzet D'Retail (Rp 15.532,20/potong, MAPE 2,37% pada uji kalibrasi November 2026), bukan hitungan fisik di dapur. Kami menandai seluruh baris estimasi tersebut dengan label `estimasi_terkalibrasi_dretail` pada kolom `sumber_pemakaian`.

Penerapan faktor konversi Rp 15.532,20/potong ke data historis 2024-Oktober 2026 memiliki asumsi keterbatasan yang perlu dicatat. Faktor tersebut diturunkan dari pasangan data kasir dan stok fisik November 2026 saat rata-rata nilai struk berada di Rp 18.170, sehingga penggunaannya pada tahun sebelumnya mengasumsikan struktur harga efektif per porsi dan komposisi menu pendamping relatif tetap. Pada catatan kasir, rata-rata nilai struk tercatat Rp 19.516 di 2024 dan Rp 19.476 di 2025 sebelum menjadi Rp 18.279 di 2026; riwayat perubahan harga menu sedang kami konfirmasi kepada pengelola UMKM.

Kami juga memverifikasi komponen *leftover* (LO) di kolom `Masuk (Sup + LO)` mengikuti konfirmasi SOP UMKM tanggal 3 Desember 2026. Sisa ayam mentah malam hari masuk ke *freezer* dan terhitung dalam `Fisik SO`, sedangkan sisa ayam matang yang belum terjual disimpan di kulkas sebagai LO untuk dijual esok hari bila outlet buka (atau dibuang bila besok libur) lalu dicatat bergabung di kolom `Masuk (Sup + LO)`. Pencocokan periode 1-30 November 2026 memperlihatkan total `Masuk (Sup + LO)` pada enam PDF stok sebesar 6.199 potong, sedangkan total pembelian murni dari pemasok pada `Data Pembelian Ayam.xlsx` pada rentang yang sama berjumlah 6.130 potong. Selisih +69 potong (23 Paha Atas, 18 Paha Bawah, 15 Dada Tulang, 8 Menthok, 5 Sayap, dan 0 Dada Lembut) merupakan perputaran ulang ayam matang LO antarhari. Angka resmi `pemakaian_aktual_fisik = 6.352 potong` menunjukkan total porsi ayam siap jual yang terpakai selama November 2026, sedangkan pengurangan bahan mentah murni tercatat 6.283 potong (selisih 1,09% dan sama-sama berkorelasi r > 0,995 terhadap omzet kasir).
