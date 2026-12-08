# W4 - Laporan Validasi Ketepatan Data, Pengujian, dan Kesiapan Serah Terima

| Keterangan | Detail |
| :--- | :--- |
| Tim Capstone | A26-CS281 (StokSarjana) |
| PIC Pengujian Data (W1-W4) | Afzaal Mawla Syamsher Ulhaq (DS015B6Y0067) dan Muhamad Anggara Ramadhan (DS318B6Y1913) |
| Skrip Pemeriksaan Otomatis | `data-science/src/build_ds_deliverables.py` |

## 1. Ringkasan Hasil Pengujian Ketepatan Data

Setiap kali dijalankan, skrip `build_ds_deliverables.py` memverifikasi tujuh kriteria kualitas data dari Project Plan melalui pemeriksaan otomatis (`assert`) sebelum menyimpan berkas keluaran.

| Kode Uji | Aspek yang Diuji | Kriteria Kelulusan (Project Plan) | Hasil Aktual | Status |
| :--- | :--- | :--- | :--- | :---: |
| **DS-01** | Rekonsiliasi total bulanan terhadap Laporan Summary Sales D'Retail (2024-2026, 36 bulan) | Selisih bulanan < 1% dan dijelaskan bila ada | Selisih maksimum 0,0000% (Rp0) di seluruh 36 bulan. Total tahunan cocok 100% dengan baris `TOTAL` Excel: Rp1.247.964.915 (2024), Rp1.073.373.250 (2025), dan Rp813.612.505 (2026) | **LULUS** |
| **DS-02** | Rekonsiliasi 6 PDF laporan stok bulanan Nov 2026 terhadap baris `REKAP TOTAL BULANAN` | Cocok dengan angka rekap PDF | Selisih 0 potong pada kolom `Masuk`, `Keluar Shift 1`, dan `Keluar Shift 2` di keenam potongan (180 baris = 30 hari x 6 potongan) | **LULUS** |
| **DS-03** | Pemeriksaan duplikat tanggal, kelengkapan deret waktu, dan nilai kosong (`NaN`) | 0 duplikat tanggal dan 0 nilai kosong | 0 duplikat pada 1.065 tanggal berurutan (`2024-01-02` s.d. `2026-12-01`) dan 0 `NaN` di semua kolom (sembilan kolom stok khusus Nov memakai sentinel `-1` di luar Nov 2026) | **LULUS** |
| **DS-04** | Pembersihan anomali pencatatan dan pemisahan item non-ayam (`Data Pembelian Ayam.xlsx` dan `STOK *.pdf`) | Outlier, sel kosong, bug rumus, dan bahan non-ayam tertangani | 17 baris `Tahu` ditandai `is_ayam = 0`. Dua selisih buku dapur (`2026-11-03` +171 potong & `2026-11-23` Dada Lembut +20 potong) serta dua anomali spreadsheet (sel kosong `14-16 Nov` Dada Lembut -20/+20 & bug rumus Stok Awal H-2 `26-29 Nov` bersih +67 potong) dikoreksi menjadi pemakaian bersih 6.352 potong (`keluar_buku` 6.554 potong disimpan untuk audit) | **LULUS** |
| **DS-05** | Kelengkapan jawaban pertanyaan bisnis (W1 dan W3) | Minimal 4 pertanyaan bisnis terjawab lengkap dengan visualisasi dan *safety stock* | PB1-PB4 terjawab lengkap dengan keputusan koordinator yang dibantu, komposisi 6 potongan vs kiriman pemasok (terkonfirmasi 3 faktur PT. Saliman Riyanto Raharjo 3/4/7 Des 2026), 8 grafik PNG, *safety stock* 100 ptg (rincian 23/22/23/21/13/10), dan ROP pagi 269 ptg | **LULUS** |
| **DS-06** | Uji kewajaran prediksi dan bebas *data leakage* pada evaluasi fitur (Side Quest DS) | Tidak ada prediksi negatif, bebas kebocoran hari-H, dan dibandingkan dengan baseline terkuat | Pada `test` (62 hari), RF + Kalender (MAE 26,32) lebih rendah dari baseline terkuat DOW 28 hari (29,31) dan RF Tanpa Kalender (29,33); pada Nov aktual (30 hari) MAE 16,49 vs 20,93. `prediksi_minimum = 0,0`, serta 9 kolom sentinel `-1` dan 3 kolom bocor hari-H dikeluarkan dari fitur | **LULUS** |
| **DS-07** | Kesiapan skema SQL PostgreSQL (Neon), seed data, dan kamus data serah terima | Dataset siap dimuat tim Back-end dan dipakai tim AI | `01_schema_postgresql.sql`, `02_seed_data_postgresql.sql` (*idempotent*), dan `docs/DATA_DICTIONARY.md` (termasuk aturan ekstraksi faktur W6) siap pakai | **LULUS** |

## 2. Bukti Rekonsiliasi Omzet D'Retail dan Laporan Stok PDF

### A. Rekonsiliasi per Berkas Ekspor D'Retail (`rekonsiliasi_bulanan_dretail.csv`)

| Berkas Ekspor D'Retail | Hari Buka | Total Omzet Baris `TOTAL` (Rp) | Total Harian Dataset (Rp) | Selisih (Rp) | Selisih (%) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `(AGS)Laporan_Summary_Sales_All_Branc-12-31-2024_23_59_59.xlsx` | 301 | 1.247.964.915 | 1.247.964.915 | 0 | 0,0000% |
| `(AGS)Laporan_Summary_Sales_All_Branc-12-31-2025_23_59_59.xlsx` | 301 | 1.073.373.250 | 1.073.373.250 | 0 | 0,0000% |
| `(AGS)Laporan_Summary_Sales_All_Branc-12-01-2026_23_59_59.xlsx` | 259 | 813.612.505 | 813.612.505 | 0 | 0,0000% |
| **Total Gabungan (2024-2026)** | **861** | **3.134.950.670** | **3.134.950.670** | **0** | **0,0000%** |

### B. Rekonsiliasi 6 PDF Laporan Stok Ayam Bulanan November 2026

| Potongan Ayam | Rekap Ayam Masuk PDF | Total Masuk Terbaca | Rekap Keluar Shift 1 PDF | Total Shift 1 | Rekap Keluar Shift 2 PDF | Total Shift 2 | Pemakaian Ayam Bersih (Potong) | Selisih Validasi |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Dada Tulang | 1.275 | 1.275 | 976 | 976 | 371 | 371 | 1.308 | 0 |
| Paha Atas | 1.283 | 1.283 | 986 | 986 | 373 | 373 | 1.312 | 0 |
| Paha Bawah | 1.278 | 1.278 | 1.035 | 1.035 | 332 | 332 | 1.316 | 0 |
| Sayap | 1.265 | 1.265 | 989 | 989 | 317 | 317 | 1.301 | 0 |
| Menthok | 638 | 638 | 489 | 489 | 186 | 186 | 655 | 0 |
| Dada Lembut | 460 | 460 | 500 | 500 | 0 | 0 | 460 | 0 |
| **Total Nov 2026** | **6.199** | **6.199** | **4.975** | **4.975** | **1.579** | **1.579** | **6.352** | **0** |

## 3. Catatan Audit Selisih Stok Ayam Dapur, Keterbatasan Kalibrasi, dan Perputaran Leftover

Total ayam keluar di buku dapur selama November 2026 tercatat 6.554 potong, berselisih +202 potong di atas pemakaian ayam bersih 6.352 potong. Sebesar +171 potong (84,7%) dari selisih itu terjadi pada `2026-11-03` akibat salah tulis angka keluar Shift 1 di kertas dapur, ditambah +20 potong pada `2026-11-23` ketika `Dada Lembut` tertulis keluar 20 potong tanpa catatan stok masuk padahal stok kulkas malam hari masih utuh 20 potong. Di luar dua tanggal tersebut, akumulasi selisih bersih pencatatan keluar selama 28 hari lainnya hanya +11 potong (rata-rata +0,39 potong/hari).

Sementara itu, pada rekap `Selisih SO` PDF (+268 potong bersih), dua kejadian tambahan murni berasal dari sel dan rumus spreadsheet koordinator: sel `Fisik SO` `Dada Lembut` tanggal `2026-11-14` yang dikosongkan (`-20` pada 14 November lalu memantul `+20` pada 16 November, bersih 0 potong), serta pergeseran rumus kolom `Stok Awal` ke `Fisik SO` dua hari sebelumnya (H-2) pada lima lembar potongan karkas (ayam utuh 1 ekor yang dipotong 9, di luar `Dada Lembut`) tanggal 26-29 November yang menimbulkan selisih SO bersih +67 potong (-5 pada 26 November, +43 pada 27 November, dan +29 pada 28 November). Ditambah selisih kecil harian wajar +10 potong, seluruh +268 potong rekap SO PDF terjelaskan 100%. Setelah kami menghitung ulang pemakaian harian langsung dari stok berurutan (`Stok Fisik Akhir(t-1) + Masuk(t) - Stok Fisik Akhir(t)`), korelasi pemakaian ayam terhadap omzet kasir D'Retail naik dari r = 0,9006 menjadi r = 0,9953.

Karena laporan fisik dapur baru tersedia untuk November 2026, pemakaian ayam pada `2024-01-02` sampai `2026-10-31` serta `2026-12-01` diestimasi dari omzet D'Retail memakai faktor Rp15.532,20/potong (MAPE 2,37% pada November 2026) dan diberi label `estimasi_terkalibrasi_dretail`. Faktor ini diturunkan saat rata-rata nilai struk November 2026 berada di Rp18.170, sehingga pemakaiannya ke belakang mengasumsikan harga efektif per porsi dan bauran menu pendamping relatif stabil. Sebagai catatan transparansi, rata-rata nilai struk di D'Retail tercatat Rp19.516 pada 2024 dan Rp19.476 pada 2025 sebelum turun ke Rp18.279 pada 2026; riwayat penyesuaian harga menu tahun 2024-2025 masih dikonfirmasi ke pihak UMKM.

Kami juga memverifikasi komponen *leftover* (LO) pada kolom `Masuk (Sup + LO)` berdasarkan konfirmasi SOP tanggal 3 Desember 2026. Sisa ayam mentah malam hari masuk ke *freezer* dan terhitung di dalam `Fisik SO`, sedangkan ayam matang sisa yang masih layak disimpan di kulkas sebagai LO untuk dijual keesokan harinya bila outlet buka (atau dibuang bila besok libur) lalu dicatat masuk kembali pada `Masuk (Sup + LO)`. Sepanjang 1-30 November 2026, total `Masuk (Sup + LO)` di enam PDF berjumlah 6.199 potong, sedangkan pembelian murni dari pemasok di `Data Pembelian Ayam.xlsx` berjumlah 6.130 potong. Selisih +69 potong merupakan perputaran ayam matang LO antarhari, sehingga 6.352 potong merepresentasikan total porsi siap jual yang terpakai dan 6.283 potong merepresentasikan serapan ayam mentah murni (selisih 1,09%, keduanya berkorelasi r > 0,995 terhadap omzet kasir).
