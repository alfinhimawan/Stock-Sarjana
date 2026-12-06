# W2 - Catatan Wrangling dan Dataset

| Keterangan | Detail |
| :--- | :--- |
| Penanggung jawab | Afzaal Mawla Syamsher Ulhaq (dibantu Anggara) |

Tahap *data wrangling* merupakan rangkaian pengumpulan berkas mentah, pemeriksaan kualitas, pembersihan anomali, dan pembentukan dataset bersih sebelum analisis dimulai. Dokumen ini merangkum sumber data primer dari UMKM Ayam Geprek Sarjana yang kami olah, langkah perbaikan datanya, serta berkas CSV bersih yang kami serahkan kepada tim lain, sedangkan penjelasan kode wrangling tahap demi tahap tersedia di dalam notebook pipeline (Tahap 2).

## Sumber data

Seluruh data yang diolah pada tahap ini merupakan data primer dari UMKM Ayam Geprek Sarjana yang terdiri atas tiga kelompok berkas:

1. Tiga berkas Summary Sales D'Retail (2024, 2025, dan 2026 sampai 1 Desember) yang merekam omzet harian total outlet beserta rata-rata nilai transaksi.
2. Enam berkas PDF laporan stok bulanan November 2026 untuk masing-masing potongan ayam (Dada Tulang, Paha Atas, Paha Bawah, Sayap, Menthok, dan Dada Lembut), berisi stok awal ayam, stok masuk ayam, stok keluar ayam per shift, stok akhir buku ayam, stok fisik ayam hasil stock opname (SO), dan selisih SO ayam.
3. Berkas `Data Pembelian Ayam.xlsx` berisi 162 baris log stok masuk ayam pada 2 November-2 Desember 2026, termasuk 17 baris item Tahu yang berada di luar cakupan ayam MVP.

Sepanjang pengolahan, satuan pencatatan ayam asli UMKM, yaitu potong (pcs), kami pertahankan tanpa mengonversinya ke kilogram.

## Langkah pembersihan

Pemeriksaan awal dilakukan dengan mencocokkan penjumlahan stok harian pada enam PDF laporan stok ayam terhadap baris rekap total stok masing-masing berkas. Seluruh 180 dari 180 baris stok cocok tanpa selisih, sehingga hasil ekstraksi data stok dari PDF dapat dipercaya sebelum masuk ke tahap koreksi angka stok.

Meskipun penjumlahan stok hariannya rapi, kolom ayam keluar pada buku dapur tidak kami pakai sebagai angka pemakaian ayam November 2026 karena catatan kertas dapur memuat kesalahan tulis. Oleh karena itu, pemakaian ayam harian dihitung ulang dari perubahan stok fisik ayam antarhari memakai rumus `Fisik(t-1) + Masuk - Fisik(t)`, yang menghasilkan total bersih 6.352 potong ayam.

Perhitungan ulang berbasis stok fisik ayam ini sekaligus membersihkan tiga cacat pencatatan pada berkas stok UMKM. Pertama, pada 3 November catatan kertas Shift 1 mencatat 479 potong ayam keluar, padahal stok fisik ayam hanya berkurang 308 potong ayam (selisih +171 potong ayam). Kedua, sel Fisik SO Dada Lembut pada 14 November dibiarkan kosong di spreadsheet, sehingga dalam perhitungan ulang kami memakai angka fisik stok ayam 20 potong mengikuti stok buku Dada Lembut hari itu (rincian audit ada di W3, bagian PB3). Ketiga, pada 26-30 November rumus stok awal buku di lima PDF bergeser satu baris sehingga menimbulkan selisih palsu +72 potong ayam.

Selain ketiga cacat pencatatan tersebut, hari Minggu juga memerlukan penanganan khusus: karena outlet tutup rutin, angka stok fisik ayam diisi mengikuti hari Sabtu sebelumnya (*forward-fill*) agar deret tanggal dataset tetap bersambung, sedangkan pemakaian ayam, stok masuk ayam, dan stok keluar ayam tetap berjumlah 0 potong. Selain itu, untuk periode di luar November 2026, omzet D'Retail dikonversi menjadi estimasi pemakaian ayam memakai faktor 1 potong = Rp15.532,20 yang diturunkan dari 25 hari buka pada bulan November 2026 (korelasi r = 0,9953, MAE 5,32 potong/hari, MAPE 2,37%). Supaya asal setiap angka pemakaian ayam tetap jelas, kolom `sumber_pemakaian` membedakan ketiganya menjadi `aktual_so_nov2026` (pengamatan fisik stok ayam), `estimasi_terkalibrasi_dretail` (estimasi dari omzet, bukan hitungan fisik stok ayam), dan `tutup_operasional`.

Selain memastikan asal angka pemakaian ayam tersebut, satu detail penting lain yang kami periksa adalah komponen *leftover* (LO) di kolom `Masuk (Sup + LO)`. Berdasarkan konfirmasi SOP order dan alur *leftover* (LO) pada 3 Desember 2026, staf dapur menyimpan sisa ayam mentah malam hari di *freezer* sehingga tercatat di dalam `Fisik SO`. Di sisi lain, sisa ayam matang yang belum terjual disimpan di kulkas sebagai *leftover* (LO) untuk dijual esok hari bila outlet buka, atau dibuang bila besok libur, lalu perputaran LO tersebut dicatat bersama kiriman pemasok di kolom `Masuk (Sup + LO)`.

Untuk menguji perputaran LO tersebut, periode 1-30 November 2026 dicocokkan dan total `Masuk (Sup + LO)` pada enam PDF stok ayam mencapai 6.199 potong ayam, sedangkan pembelian ayam murni dari pemasok di `Data Pembelian Ayam.xlsx` pada rentang yang sama berjumlah 6.130 potong ayam. Selisih +69 potong ayam (23 Paha Atas, 18 Paha Bawah, 15 Dada Tulang, 8 Menthok, 5 Sayap, dan 0 Dada Lembut) tersebut merupakan perputaran ulang ayam matang LO antarhari. Artinya, angka bersih `pemakaian_aktual_fisik = 6.352 potong` menunjukkan total porsi ayam siap jual yang terpakai selama November 2026, sedangkan pengurangan bahan mentah ayam murni berjumlah 6.283 potong ayam (selisih 1,09% dan sama-sama berkorelasi r > 0,995 terhadap omzet kasir).

## Berkas hasil

Rangkaian pembersihan di atas menghasilkan tiga berkas CSV bersih yang siap dipakai oleh tim lain:

- `pemakaian_ayam_harian.csv`: dataset utama berisi 1.065 hari kalender berurutan (2 Januari 2024-1 Desember 2026), termasuk 861 hari buka.
- `stok_harian_per_potongan_nov2026.csv`: catatan stok ayam harian per potongan selama November 2026 sebanyak 180 baris (30 hari x 6 potongan).
- `pembelian_supplier_bersih.csv`: log pembelian sebanyak 162 baris, dengan 17 baris Tahu diberi penanda `is_ayam = 0` untuk memisahkannya dari 145 baris ayam.

## Catatan pemakaian untuk tim lain

Sebagai catatan tambahan bagi tim lain, di dalam `pemakaian_ayam_harian.csv`, sembilan kolom observasi stok ayam November (daftar lengkap ada di kamus data (DATA_DICTIONARY) bagian 2) kami isi dengan nilai -1 pada 1.035 hari di luar November 2026. Nilai -1 itu adalah sentinel value yang menandakan tidak ada observasi stok ayam pada hari berjalan, bukan stok minus atau jumlah persediaan ayam. Oleh karena itu, tim Next-Gen AI tidak boleh memakai kesembilan kolom tersebut sebagai fitur pelatihan model forecasting (W5).
