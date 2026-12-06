# W2 - Catatan Wrangling dan Dataset

Penanggung jawab: Afzaal Mawla Syamsher Ulhaq (dibantu Anggara)

Tahap *data wrangling* terdiri dari pengumpulan berkas mentah, pemeriksaan kualitas, pembersihan anomali, dan pembentukan dataset bersih sebelum analisis dimulai. Dokumen ini merangkum sumber data primer UMKM yang kami olah, langkah perbaikannya, serta berkas hasil yang kami serahkan kepada tim lain. Penjelasan kode tahap demi tahap tersedia di dalam notebook pipeline (Tahap 2).

## Sumber data

Seluruh bahan baku pengolahan pada tahap ini merupakan data primer dari UMKM Ayam Geprek Sarjana yang terdiri atas tiga kelompok berkas:

1. Tiga berkas Summary Sales D'Retail (2024, 2025, dan 2026 sampai 1 Desember) yang merekam omzet harian total outlet beserta rata-rata nilai transaksi.
2. Enam berkas PDF laporan stok bulanan November 2026 untuk masing-masing potongan ayam (Dada Tulang, Paha Atas, Paha Bawah, Sayap, Menthok, dan Dada Lembut), berisi stok awal, stok masuk, stok keluar per shift, stok akhir buku, stok fisik hasil stock opname (SO), dan selisih SO.
3. Berkas `Data Pembelian Ayam.xlsx` berisi 162 baris log stok masuk pada 2 November-2 Desember 2026, termasuk 17 baris item Tahu yang berada di luar cakupan ayam MVP.

Sepanjang pengolahan, kami mempertahankan satuan asli UMKM yaitu potong (pcs) tanpa mengonversinya ke kilogram.

## Langkah pembersihan

Pemeriksaan awal kami awali dengan mencocokkan penjumlahan harian pada enam PDF laporan stok terhadap baris rekap total masing-masing berkas. Seluruh 180 dari 180 baris cocok tanpa selisih, sehingga ekstraksi PDF dapat dipercaya sebelum masuk ke tahap koreksi angka.

Meski penjumlahan barisnya rapi, kolom keluar pada buku dapur tidak kami pakai sebagai angka pemakaian November 2026 karena catatan kertas di dalamnya memuat kesalahan tulis. Kami menghitung ulang pemakaian harian dari urutan stok fisik antarhari memakai rumus `Fisik(t-1) + Masuk - Fisik(t)`, yang menghasilkan total bersih 6.352 potong.

Perhitungan ulang berbasis stok fisik ini sekaligus membersihkan tiga cacat pencatatan pada berkas UMKM. Pertama, pada 3 November catatan kertas Shift 1 menulis 479 potong keluar, padahal stok fisik hanya berkurang 308 potong (selisih +171 potong). Kedua, sel Fisik SO Dada Lembut pada 14 November dibiarkan kosong di spreadsheet; dalam perhitungan ulang kami memakai nilai fisik 20 potong mengikuti stok buku hari itu (rincian audit ada di W3, bagian PB3). Ketiga, pada 26-30 November rumus stok awal buku di lima PDF bergeser satu baris sehingga memunculkan selisih palsu +72 potong.

Untuk hari Minggu, karena outlet tutup rutin, kami mengisi nilai stok fisik mengikuti hari Sabtu sebelumnya (*forward-fill*) agar deret tanggal tetap bersambung, sementara pemakaian, stok masuk, dan stok keluar tetap bernilai 0 potong. Di luar November 2026, kami mengonversi omzet D'Retail menjadi estimasi pemakaian ayam memakai faktor 1 potong = Rp15.532,20 yang diturunkan dari 25 hari buka November 2026 (korelasi r = 0,9953, MAE 5,32 potong/hari, MAPE 2,37%). Supaya asal setiap nilai tetap jelas, kolom `sumber_pemakaian` membedakan ketiganya menjadi `aktual_so_nov2026` (pengamatan fisik), `estimasi_terkalibrasi_dretail` (estimasi dari omzet, bukan hitungan fisik), dan `tutup_operasional`.

Satu detail penting lain yang kami periksa adalah komponen *leftover* (LO) di kolom `Masuk (Sup + LO)`. Berdasarkan konfirmasi SOP UMKM pada 3 Desember 2026, staf dapur menyimpan sisa ayam mentah malam hari di *freezer* sehingga tercatat di dalam `Fisik SO`. Untuk sisa ayam matang yang belum terjual, mereka menyimpannya di kulkas sebagai *leftover* (LO) untuk dijual esok hari bila outlet buka, atau membuangnya bila besok libur, lalu mencatat perputarannya bergabung di kolom `Masuk (Sup + LO)`.

Saat kami mencocokkan periode 1-30 November 2026, total `Masuk (Sup + LO)` pada enam PDF stok mencapai 6.199 potong, sedangkan pembelian murni dari pemasok di `Data Pembelian Ayam.xlsx` pada rentang yang sama berjumlah 6.130 potong. Selisih +69 potong (23 Paha Atas, 18 Paha Bawah, 15 Dada Tulang, 8 Menthok, 5 Sayap, dan 0 Dada Lembut) tersebut merupakan perputaran ulang ayam matang LO antarhari. Artinya, angka resmi `pemakaian_aktual_fisik = 6.352 potong` menunjukkan total porsi ayam siap jual yang terpakai selama November 2026, sedangkan pengurangan bahan mentah murni berjumlah 6.283 potong (selisih 1,09% dan sama-sama berkorelasi r > 0,995 terhadap omzet kasir).

## Berkas hasil

Rangkaian pembersihan di atas menghasilkan tiga berkas CSV bersih yang siap dipakai tim lain:

- `pemakaian_ayam_harian.csv`: dataset utama berisi 1.065 hari kalender kontinu (2 Januari 2024-1 Desember 2026), termasuk 861 hari buka.
- `stok_harian_per_potongan_nov2026.csv`: catatan stok harian per potongan selama November 2026 sebanyak 180 baris (30 hari x 6 potongan).
- `pembelian_supplier_bersih.csv`: log pembelian sebanyak 162 baris, dengan 17 baris Tahu diberi penanda `is_ayam = 0` untuk memisahkannya dari 145 baris ayam.

## Catatan pemakaian untuk tim lain

Di dalam `pemakaian_ayam_harian.csv`, sembilan kolom observasi stok November (daftar lengkap ada di `DATA_DICTIONARY.md` bagian 2) kami isi dengan nilai -1 pada 1.035 hari di luar November 2026. Nilai -1 itu adalah sentinel value yang menandakan tidak ada observasi stok pada hari berjalan, bukan stok minus atau angka persediaan. Tim Next-Gen AI tidak boleh memakai kesembilan kolom tersebut sebagai fitur pelatihan model forecasting (W5).
