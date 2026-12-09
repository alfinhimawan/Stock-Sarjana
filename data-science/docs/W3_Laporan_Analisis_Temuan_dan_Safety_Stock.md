# W3 - Laporan Analisis Data, Temuan Bisnis, dan Rekomendasi Safety Stock

| Keterangan | Detail |
| :--- | :--- |
| Tim Capstone | A26-CS281 (StokSarjana) |
| PIC Deliverable W3 | Muhamad Anggara Ramadhan (DS318B6Y1913, Data Science Specialist) |
| Pendamping Data Science | Afzaal Mawla Syamsher Ulhaq (DS015B6Y0067) |
| Cakupan Data | 2 Januari 2024 sampai 1 Desember 2026 (1.065 hari kalender, 861 hari buka kasir D'Retail, dan 30 hari observasi stok fisik ayam November 2026) |

> **Keterangan sumber angka dalam laporan ini:**
> Omzet (Rp) dan jumlah transaksi tahun 2024-2026 merupakan data primer kasir D'Retail. Angka pemakaian ayam aktual berasal dari perhitungan ulang stok opname 1-30 November 2026 sebesar 6.352 potong bersih (total pergerakan keluar 6 buku potongan: `5.892` potong karkas pemasok termasuk `230` `Menthok` bahan *fillet* ditambah `460` `Dada Lembut`, atau setara `6.122` porsi ayam siap jual bersih) setelah koreksi dua selisih pencatatan stok ayam buku dapur (3 November dan 23 November) serta dua masalah sel/rumus spreadsheet (14-16 November dan 26-29 November); angka ayam keluar buku mentah 6.554 potong tetap disimpan untuk audit. Untuk 1.035 hari di luar November 2026, angka pemakaian ayam merupakan estimasi terkalibrasi dari omzet D'Retail (Rp15.532,20/potong), dengan nilai 0 saat outlet tutup.

## 1. Kalibrasi Omzet Kasir ke Pemakaian Ayam

Laporan Summary Sales D'Retail mencatat penjualan harian dalam rupiah (`Omset` dan `Average Sales`), sedangkan dapur menghitung persediaan dalam satuan potong ayam. Untuk menjembatani kedua satuan tersebut, kami menghitung faktor konversi dari 25 hari buka November 2026 yang memiliki data kasir dan stok dapur sekaligus, yakni total omzet Rp98.660.550 dan pemakaian ayam bersih 6.352 potong.

Korelasi Pearson antara omzet kasir dan pemakaian ayam bersih mencapai r = 0,9953 (R² = 99,07%). Sebagai pembanding, jika memakai kolom keluar buku dapur sebelum dibersihkan, korelasinya turun ke r = 0,9006 akibat gangguan salah tulis. Pembagian total omzet dengan total potong ayam terpakai menghasilkan faktor konversi Rp15.532,20 per potong ayam yang sudah mencerminkan harga paket nasi, sambal, saus, dan menu pendamping rata-rata dalam satu struk. Pengujian balik faktor ini pada 25 hari buka November 2026 menghasilkan MAE 5,32 potong/hari dan MAPE 2,37%. Sebagai catatan sensitivitas metode pasca-konfirmasi *fillet* internal `10 Menthok -> 20 Dada Lembut` (8 Desember 2026), apabila 230 potong `Menthok` yang di-*fillet* dikeluarkan dari penjumlahan 6 buku (sehingga target menjadi `6.122` porsi siap jual bersih), kalibrasi meningkat menjadi Rp16.115,74/porsi dengan korelasi lebih rapat (`r = 0,9966`; MAE `4,28`; MAPE `1,89%`). Basis `6.352` tetap dipertahankan pada kontrak dataset lintas tim agar selaras 100% dengan agregasi 6 potongan (`SUM(stock_out_items)`) pada *view* `v_daily_usage_unified` di `core-api`, dan nilai `Safety Stock` total tetap invarian di `100` potong di kedua basis.

![Kalibrasi Omset ke Potong Ayam](../reports/figures/06_kalibrasi_omzet_ke_potong_ayam.png)

## 2. Jawaban Pertanyaan Bisnis (PB1 - PB4)

### PB1 - Rata-rata Kebutuhan Ayam Harian 2026 Dibandingkan 2024 dan 2025

**Pertanyaan:** Berapa rata-rata kebutuhan ayam harian AGS pada tahun 2026, dan apakah masih sama dengan kebutuhan ayam harian AGS pada tahun 2024 dan 2025?

Kebutuhan ayam harian AGS pada 2026 turun cukup tajam dibandingkan dua tahun sebelumnya, seiring penurunan omzet dan jumlah transaksi harian di kasir.

| Tahun | Hari Buka | Total Omzet Kasir (Rp) | Rata-rata Omzet / Hari Buka (Rp) | Total Pemakaian Ayam (Potong) | Rata-rata Pemakaian Ayam / Hari Buka (Potong) | Total Transaksi Kasir |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **2024** | 301 | 1.247.964.915 | 4.146.063 | 80.340 (estimasi) | **266,9** | 63.945 |
| **2025** | 301 | 1.073.373.250 | 3.566.024 | 69.110 (estimasi) | **229,6** | 55.113 |
| **2026 (s.d. 1 Des)** | 259 | 813.612.505 | 3.141.361 | 52.381 (estimasi + 6.352 aktual Nov) | **202,2** | 44.511 |

Rata-rata pemakaian ayam per hari buka pada 2026 tercatat 202,2 potong, turun 11,9% dari 2025 (229,6 potong) dan turun 24,2% dibandingkan 2024 (266,9 potong, setelah turun 14,0% dari 2024 ke 2025). Dalam wawancara, pengelola menyebutkan bahwa penutupan akses gerbang kampus di dekat lokasi outlet mulai pertengahan 2026 ikut mengurangi arus pembeli harian.

Pola hari buka juga berubah pada pertengahan 2026. Outlet masih buka pada Sabtu 6 Juni 2026, lalu tutup setiap Sabtu selama 18 minggu berturut-turut pada 13 Juni-10 Oktober 2026, sebelum kembali buka rutin mulai Sabtu 17 Oktober 2026. Konfirmasi pengelola pada 8 Desember 2026 memastikan bahwa penutupan hari Sabtu tersebut merupakan kebijakan efisiensi beban operasional (penyesuaian pembelian bahan baku ayam, gaji karyawan, dan biaya operasional demi menjaga margin) menyusul turunnya arus konsumen akibat penutupan akses pintu masuk kampus. Jumlah hari tutup di luar hari Minggu pun bertambah dari 13 hari pada 2024 dan 12 hari pada 2025 menjadi 28 hari pada 2026.

Temuan ini menunjukkan bahwa koordinator perlu menyesuaikan patokan pesanan ayam harian mengikuti level permintaan ayam 2026, bukan lagi memakai kebiasaan stok ayam tahun 2024-2025. Untuk membantu model prediksi mengenali perubahan struktur permintaan ayam tersebut, kami menambahkan fitur `is_setelah_penutupan_gerbang` sejak `2026-06-01`.

![Tren Omzet dan Pemakaian Ayam Bulanan 2024-2026](../reports/figures/01_tren_omzet_dan_pemakaian_bulanan_2024_2026.png)

### PB2 - Pola Hari, Shift, dan Perbandingan Kebutuhan Ayam Antarperiode Akademik

**Pertanyaan:** Pada hari dan shift apa kebutuhan ayam harian AGS paling banyak dan paling sedikit, dan berapa rata-rata kebutuhan ayam harian AGS saat PKKMB, libur semester, dan Ramadhan dibandingkan saat kuliah aktif?

Sepanjang 2024-2026, AGS tutup rutin setiap hari Minggu (hanya pernah tercatat buka satu kali), sehingga aplikasi dan model forecasting mengunci prediksi pemakaian ayam hari Minggu sebesar 0 potong. Di antara enam hari operasional, Senin merupakan hari paling ramai dengan rata-rata pemakaian ayam 261,4 potong untuk gabungan 2024-2026 dan 228,5 potong sepanjang 2026. Rata-rata permintaan ayam Selasa hingga Kamis bertahan di kisaran 211-222 potong pada 2026, lalu melandai pada Jumat (176,5 potong) dan mencapai titik terendah pada Sabtu (138,5 potong).

Pembagian per shift dari 24 hari buka November 2026 yang bersih (tanpa outlier kertas 3 November) memperlihatkan bahwa sebagian besar pemakaian ayam harian terjadi pada Shift 1 (pagi-siang). Sebanyak 4.616 potong atau 76,0% pemakaian ayam harian habis pada Shift 1 (rata-rata pemakaian ayam 192 potong/hari), sedangkan Shift 2 (sore-malam) memakai 1.459 potong atau 24,0% (rata-rata pemakaian ayam 61 potong/hari). Artinya, ketersediaan stok ayam paling kritis berada pada pagi hari sebelum Shift 1 dimulai dan menjelang hari Senin. Porsi Shift 1 sebesar 76,0% ini menjadi dasar perhitungan batas stok ayam pagi (`ROP Pagi`) pada PB4.

![Pola Hari dan Shift Pemakaian Ayam](../reports/figures/02_pola_hari_dan_shift_pemakaian_ayam.png)

Untuk mengukur dampak kalender kampus, seluruh 861 hari buka (836 hari estimasi terkalibrasi dan 25 hari catatan dapur November 2026) kami petakan ke tanggal resmi SK Rektor Kalender Akademik UNY dan SKB 3 Menteri untuk Ramadhan serta Idul Fitri.

| Periode Akademik UNY | Hari Buka | Rata-rata Pemakaian Ayam / Hari (Potong) | Median Pemakaian Ayam (Potong) | Simpangan Baku (Potong) | Faktor Skala vs Kuliah Aktif |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **PKKMB & Awal Semester Gasal** | 53 | 330,1 | 342,0 | 106,6 | **1,13x** |
| **Kuliah Aktif Reguler** | 468 | 290,9 | 298,5 | 85,4 | **1,00x (pembanding)** |
| **Libur Semester** | 269 | 148,4 | 135,0 | 59,5 | **0,51x** |
| **Ramadhan & Syawal Awal** | 71 | 116,8 | 117,0 | 43,0 | **0,40x** |

Dibandingkan masa kuliah aktif (290,9 potong/hari), rata-rata kebutuhan ayam harian AGS selama PKKMB hingga dua pekan awal semester gasal naik ke 330,1 potong/hari (1,13x). Sebaliknya, rata-rata permintaan ayam harian turun sekitar setengahnya saat libur semester menjadi 148,4 potong/hari (0,51x), dan turun lebih dalam saat Ramadhan serta Syawal awal menjadi 116,8 potong/hari (0,40x). Agar koordinator mudah menyesuaikan cadangan stok ayam saat pergantian masa kampus, kami menyimpan faktor pengali `1,13` untuk masa PKKMB dan `0,49` untuk gabungan masa sepi (libur semester + Ramadhan, 340 hari buka) di dalam tabel parameter *safety stock*.

![Dampak Kalender Akademik UNY terhadap Pemakaian Ayam](../reports/figures/03_dampak_kalender_akademik_uny.png)

### PB3 - Frekuensi dan Sumber Selisih Catatan Stok Ayam di Buku Dapur terhadap Stock Opname

**Pertanyaan:** Seberapa sering catatan stok ayam di buku dapur tidak cocok dengan hasil stock opname pada November 2026, dan di bagian pencatatan mana selisih stok ayam itu paling sering terjadi?

Pada enam PDF laporan stok ayam November 2026, ketidaksesuaian antara stok buku dapur dan hasil hitung fisik ayam terjadi pada 15 dari 25 hari yang memiliki catatan stock opname (SO), dengan akumulasi selisih stok ayam bersih +268 potong dan selisih absolut 326 potong sepanjang bulan.

Penelusuran per baris menunjukkan bahwa selisih stok ayam yang mencolok tersebut berasal dari **empat kejadian pencatatan yang terbagi atas dua selisih pencatatan buku dapur dan dua masalah sel/rumus spreadsheet** (ayam fisik di kulkas tidak hilang):

1. **Salah tulis ayam keluar Shift 1 di buku dapur pada 3 November 2026 (+171 potong):** kertas dapur mencatat 479 potong ayam keluar, padahal stok fisik ayam hanya berkurang 308 potong sehingga memicu selisih stok ayam +171 potong dalam satu hari.
2. **Selisih pencatatan 1 batch *fillet* `Dada Lembut` di buku dapur pada 23 November 2026 (+20 potong):** buku mencatat ayam keluar Shift 1 sebesar 20 potong sementara kolom stok masuk tercatat 0 (tidak ada penambahan batch *fillet* pada tanggal tersebut), padahal hitung fisik malam hari di kulkas masih utuh 20 potong. Kedua selisih pencatatan buku dapur ini (+171 dan +20 = +191 potong), ditambah akumulasi selisih kecil harian (+11 potong), menjelaskan seluruh selisih pencatatan +202 potong antara keluar buku mentah (6.554 potong) dan pemakaian ayam bersih (6.352 potong).
3. **Sel Fisik SO kosong di spreadsheet pada 14 November yang memantul ke 16 November (-20 lalu +20 potong, bersih 0 potong):** kolom Fisik SO `Dada Lembut` tanggal 14 November diisi tanda `-` meskipun sisa stok buku masih 20 potong, sehingga rumus menghitung selisih stok palsu -20 potong pada 14 November, lalu memantul menjadi +20 potong pada 16 November karena Stok Awal ayam 15-16 November ikut terbaca 0.
4. **Pergeseran rumus Stok Awal ayam ke H-2 di spreadsheet pada 26-29 November 2026 (-5, +43, dan +29 potong; bersih +67 potong):** rumus Stok Awal ayam pada lima potongan karkas (ayam utuh 1 ekor yang dipotong 9, di luar `Dada Lembut`) merujuk ke Fisik SO dua hari sebelumnya (H-2), sehingga memunculkan selisih stok ayam SO -5 potong pada 26 November (termasuk +1 selisih fisik Menthok), +43 potong pada 27 November, dan +29 potong pada 28 November (lonjakan positif 27-28 November sebesar +72 potong, atau +67 potong bersih; pada Senin 30 November rumus H-2 kebetulan menunjuk kembali ke Fisik SO Sabtu 28 November).

Di luar keempat kejadian di atas, selisih kecil harian wajar sepanjang bulan hanya berjumlah bersih +10 potong pada rekap SO (`171 + 20 + 0 + 67 + 10 = +268 potong`, cocok 100% dengan rekap PDF) dengan simpangan per potongan ayam paling besar 6 potong. Temuan ini langsung menjadi dasar aturan validasi fitur stok di aplikasi StokSarjana (W9-W10): stok awal ayam hari berikutnya wajib ditarik otomatis dari posisi sistem tanpa rumus manual yang rawan bergeser, formulir stock opname wajib menolak input kosong, dan pencatatan stok ayam keluar per shift perlu menampilkan peringatan jika angkanya tidak sejalan dengan sisa stok ayam tersedia.

Karena ekspor kasir per menu (*Sales by Item*) yang tersedia baru berupa sampel bulan April 2024-2026 dan belum mencakup November 2026, audit PB3 membandingkan buku dapur terhadap stok fisik ayam SO November 2026; tabel pemetaan 96 nama menu kasir dari sampel April tersebut (`referensi_konversi_menu_dretail.csv`) telah kami siapkan untuk mendukung modul unggah rekonsiliasi dapur lawan kasir (T2).

![Audit Selisih Stok Ayam SO dan Bug Spreadsheet](../reports/figures/05_audit_selisih_so_dan_bug_spreadsheet_nov2026.png)

### Temuan Pendukung: Komposisi Pemakaian Enam Potongan Ayam dan Pola Kiriman Ayam Pemasok

Sebagai pijakan sebelum menghitung *safety stock* per potongan pada PB4, kami membandingkan proporsi pemakaian ayam aktual keenam potongan selama November 2026 (6.352 potong) terhadap 145 baris pembelian ayam di `Data Pembelian Ayam.xlsx` (setelah 17 baris `Tahu` dikeluarkan).

Empat potongan karkas utama terpakai hampir merata di kisaran 20,48%-20,72%, yakni Paha Bawah 1.316 potong (20,72%), Paha Atas 1.312 potong (20,65%), Dada Tulang 1.308 potong (20,59%), dan Sayap 1.301 potong (20,48%). Menthok menyumbang 655 potong (10,31%) dan Dada Lembut 460 potong (7,24%), dengan pola pemakaian Dada Lembut yang konsisten habis 20 potong (1 batch *fillet*) pada 23 hari dan 0 potong pada 7 hari sisanya.

Pada catatan stok masuk, seluruh 24 hari kiriman karkas dari pemasok selalu mengikuti rasio Dada Tulang : Paha Atas : Paha Bawah : Sayap : Menthok = 2 : 2 : 2 : 2 : 1, sedangkan seluruh 25 baris `Dada Lembut` selalu tercatat masuk sebanyak 20 potong per batch. Sebagai contoh, kiriman 270 potong karkas selalu terbagi menjadi 60 Dada Tulang, 60 Paha Atas, 60 Paha Bawah, 60 Sayap, dan 30 Menthok, sehingga satu ekor karkas setara dengan **9 potong ayam**. Konversi **1 ekor karkas = 9 potong** ini sesuai dengan tiga faktur penjualan pemasok utama ayam karkas AGS tanggal 3, 4, dan 7 Desember 2026 yang mencantumkan item `AYAM POTONG 9 SARJANA BEKU` (kode `APK94`). Setiap faktur mencatat kemasan 20 ekor (180 potong karkas) dengan penagihan menurut berat timbangan 19,36 sampai 20,50 kg pada harga Rp34.000 sampai Rp36.000/kg, atau Rp696.960 sampai Rp715.400 per 20 ekor. Konfirmasi pengelola pada 8 Desember 2026 juga meluruskan asal-usul `Dada Lembut`: bagian ini **dibuat sendiri setiap hari di dapur** dengan mem-*fillet* stok `Menthok` pada rasio **10 potong `Menthok` menghasilkan 20 potong `Dada Lembut`** (tidak dibeli terpisah dari pemasok; di kasir D'Retail `Dada Lembut` tetap dicatat pada menu `Dada Lembut`, sedangkan sisa `Menthok` utuh yang tidak di-*fillet* masuk ke menu `Dada`).

Bila dihitung khusus di antara lima potongan karkas saja (`5.892` potong, setara `~654,7` ekor), porsi pemakaian ayam aktual November berada di 22,08%-22,34% untuk empat potongan utama dan 11,12% untuk Menthok (`655` potong, terdiri atas `230` potong yang di-*fillet* menjadi `460` potong `Dada Lembut` dan `425` potong yang digoreng utuh), sangat dekat dengan rasio kiriman karkas `2:2:2:2:1` (22,22% dan 11,11%). Pada basis porsi siap jual bersih (`6.122` porsi), gabungan menu `Dada` (`1.308` Dada Tulang + `425` Menthok utuh = `1.733` porsi atau `28,31%`) dan `Dada Lembut` (`460` porsi atau `7,51%`) cocok rapat dengan komposisi menu kasir *Sales by Item* April 2024 (`Dada 28,33%`, `Dada Lembut 7,10%`) dan April 2026 (`Dada 27,80%`, `Dada Lembut 7,21%`). Karena selisih porsi pemakaian karkasnya di bawah 0,2 poin persen dan bahan baku `Dada Lembut` berasal dari `Menthok` di dalam paket karkas itu sendiri, koordinator cukup memesan paket ekor utuh ke pemasok utama ayam karkas AGS tanpa perlu membeli potongan tambahan secara terpisah.

Konfirmasi pengelola pada 3 Desember 2026 juga meluruskan arti kolom waktu pada log pembelian ayam. Staf dapur memeriksa sisa stok ayam mulai pukul 16.00 WIB, lalu koordinator memesan ayam H+1 sehingga ayam tiba besok pukul 10.00-12.00 WIB bersama nota, sedangkan pembayaran disetor ke kasir pusat tiap Rabu. Timestamp di Excel yang berkisar pukul 13:03-14:05 WIB (median 13:32 WIB) adalah jam koordinator menginput nota ke spreadsheet. Adapun tiga hari Senin tanpa kiriman karkas ayam (2 dan 9 November hanya masuk Dada Lembut, sedangkan 23 November tanpa kiriman ayam sama sekali) ternyata konsisten dengan SOP internal karena sisa stok karkas pada Sabtu sebelumnya masih 54,0 ekor (7 November) dan 49,1 ekor (21 November), keduanya di atas batas 45 ekor.

![Komposisi Pemakaian 6 Potongan Ayam dan Jadwal Supplier](../reports/figures/04_komposisi_6_potongan_dan_jadwal_supplier.png)

### PB4 - Safety Stock Ayam, Batas Stok Pagi, dan Perbandingan dengan Sisa Stok Ayam Malam

**Pertanyaan:** Berapa safety stock dan batas stok pagi tiap potongan ayam di AGS, dan seberapa besar sisa stok ayam malam hari selama November 2026 dibandingkan batas tersebut?

Kami menghitung *safety stock* dari simpangan baku pemakaian ayam aktual selama 25 hari buka November 2026 (mewakili kondisi operasional terbaru setelah penutupan gerbang kampus) dengan *service level* 95% (Z = 1,645) dan *lead time* H+1 (L = 1 hari):

$$\text{Safety Stock} = \lceil Z \times \sigma_{\text{harian}} \times \sqrt{L} \rceil$$

| Potongan Ayam | Proporsi Pemakaian Ayam | Rata-rata Pemakaian Ayam / Hari | Safety Stock Statistik | **Batas Stok Ayam Minimum (W10)** | **Batas Stok Ayam Pagi (ROP)** | Rata-rata Sisa Stok Ayam Malam (Nov 2026) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Semua Potongan (Total)** | 100% | 254,1 | 98 | **100** | **269** | **338,4** |
| Dada Tulang | 20,6% | 52,3 | 23 | **23** | 56 | 70,1 |
| Paha Atas | 20,7% | 52,5 | 22 | **22** | 55 | 68,7 |
| Paha Bawah | 20,7% | 52,6 | 23 | **23** | 59 | 71,5 |
| Sayap | 20,5% | 52,0 | 21 | **21** | 57 | 69,2 |
| Menthok | 10,3% | 26,2 | 13 | **13** | 29 | 38,8 |
| Dada Lembut | 7,2% | 18,4 | 10 | **10** | 26 | 20,0 |

Seluruh angka dinyatakan dalam satuan potong. Hasil statistik *safety stock* total sebesar 98 potong dibulatkan ke atas ke kelipatan 10 menjadi **100 potong** agar mudah diingat dan dipantau koordinator. Karena simpangan baku total dan simpangan baku tiap potongan ayam dihitung sendiri-sendiri dari deretnya masing-masing, penjumlahan rincian enam potongan (23 + 22 + 23 + 21 + 13 + 10 = 112 potong) tidak dipakai untuk menggantikan ambang total; sistem W10 memakai 100 potong untuk peringatan stok ayam gabungan dan angka pada baris masing-masing untuk peringatan per potongan ayam.

Batas stok ayam pagi (`ROP Pagi`) dihitung dari kebutuhan ayam Shift 1 bersih (tanpa outlier 3 November) memakai rumus pembulatan ke atas `CEIL(rata-rata keluar Shift 1 + Z × std keluar Shift 1)`, menghasilkan **269 potong** untuk total (jumlah rincian per potongan 282 potong). Ambang ini memastikan dapur aman melayani Shift 1 pagi hingga puncak makan siang pukul 11.30-14.00 WIB seandainya kurir pemasok ayam baru tiba mendekati pukul 12.00 WIB. Sebagai catatan audit sensitivitas, apabila baris anomali `Dada Lembut` tanggal `23 November` (`keluar_shift_1 = 20`, fisik `0`) ikut dikeluarkan dari perhitungan Shift 1, porsi Shift 1 bergeser tipis dari `76,0%` menjadi `75,9%` dan `ROP Pagi` total menjadi `267` potong (atau `257` potong pada basis porsi siap jual bersih `6.122`); nilai `269` potong tetap dipertahankan pada parameter SQL sebagai batas aman konservatif.

Selama November 2026, rata-rata sisa stok ayam akhir malam AGS tercatat **338,4 potong**, terdiri atas 318,4 potong karkas (sekitar 35,4 ekor) dan 20,0 potong Dada Lembut. Sisa stok ayam malam ini mencapai **3,38 kali** *safety stock* total 100 potong. Pada tiap potongan karkas, sisa stok ayam malam berkisar 38,8 sampai 71,5 potong (sekitar tiga kali batas minimumnya), sedangkan Dada Lembut rata-rata tersisa 20,0 potong (dua kali batas minimumnya). Pola ketidakseimbangan sebelum adanya kendali stok harian juga tampak pada berkas `SO AGS OKTOBER 2026.xlsx` (4 titik SO mingguan tanggal 7, 14, 21, dan 30 Oktober 2026): total stok fisik 5 potongan karkas sempat anjlok ke **40 potong** pada SO 1 (dengan `Dada Tulang` dan `Paha Atas` habis `0 potong`), lalu melonjak tinggi ke **390 potong** (SO 2), **427 potong** (SO 3), hingga **486 potong** pada SO 4 (`4,86 kali` *safety stock* 100 potong).

Tingginya sisa stok ayam malam tersebut terjadi karena pesanan ayam harian selama ini masih memakai patokan tetap dalam hitungan ekor ayam utuh (sisa di atas 45 ekor tidak pesan; 35-44 ekor pesan 20 ekor; 25-34 ekor pesan 30 ekor; di bawah 25 ekor pesan 40 ekor). Saat diuji silang pada 24 pasangan hari buka berurutan di November 2026 memakai konversi 1 ekor = 9 potong, jumlah kiriman ayam hari buka berikutnya cocok dengan aturan pemesanan tersebut pada **19 dari 24 hari (79,2%)** apabila sisa stok ayam dihitung pukul 20.00 WIB, namun hanya cocok pada **5 dari 24 hari (20,8%)** apabila dihitung pukul 16.00 WIB. Artinya, staf dapur dalam praktiknya sudah memperkirakan pengurangan pemakaian ayam Shift 2 (sekitar 61 potong/hari) atau memastikan pesanan ayam menjelang tutup, tetapi batas patokan 25-45 ekor yang tidak pernah diturunkan membuat sisa stok ayam malam terus tertahan di sekitar 35,4 ekor karkas.

Untuk pengelolaan ayam matang, dapur menjalankan SOP *warmer* (minimal 20 potong pukul 09.00-11.00, 30 potong pukul 11.00-14.00, dan 20 potong pukul 14.00-17.00 WIB) serta khusus *takeaway* mulai 19.30 WIB, menyimpan ayam mentah di *freezer*, dan menyimpan ayam matang sisa (LO) di kulkas bila besok buka atau membuangnya bila besok libur. Sebagai catatan audit tambahan, kolom `Masuk (Sup + LO)` di PDF November tercatat melebihi pembelian ayam dari pemasok sebesar 1-6 potong pada 4 dari 5 hari Senin (9, 16, 23, dan 30 November) walaupun hari Minggu outlet tutup.

Dari hasil PB4, kami menetapkan empat panduan operasional bagi aplikasi StokSarjana dan koordinator AGS:

1. **Ambang peringatan stok ayam minimum (W10):** gunakan default 100 potong untuk stok ayam total dan 23/22/23/21/13/10 potong per potongan ayam. Saat memasuki masa PKKMB, koordinator dapat menyesuaikan ambang dengan pengali `1,13` (menjadi 113 potong), sedangkan saat libur semester atau Ramadhan dengan pengali `0,49` (menjadi 49 potong) sebagaimana tersimpan di `rekomendasi_safety_stock.csv`.
2. **Penurunan stok ayam mengendap malam hari:** arahkan sisa stok ayam akhir malam mendekati kisaran *safety stock* 100 potong agar modal belanja ayam harian tidak tertahan di kisaran 338,4 potong seperti pada November 2026.
3. **Kesiapan stok ayam sebelum buka pagi:** jaga posisi stok awal ayam pagi minimal di sekitar `ROP Pagi` 269 potong agar operasional Shift 1 aman sampai kiriman ayam dari pemasok tiba pukul 10.00-12.00 WIB.
4. **Rumus rekomendasi jumlah beli ayam harian (W11):**
   $$\text{Jumlah Beli Ayam} = \max\Big(0,\; \lceil \text{Prediksi Pemakaian Ayam} + \text{Safety Stock} - \text{Sisa Stok Ayam Saat Ini} \rceil\Big)$$
   Apabila koordinator menghitung pesanan ayam setelah outlet tutup pukul 20.00 WIB, `Sisa Stok Ayam Saat Ini` langsung memakai posisi stok ayam akhir malam. Apabila pesanan ayam dihitung pukul 16.00 WIB sebelum Shift 2 berjalan, kurangi dulu sisa stok ayam sore itu dengan estimasi pemakaian ayam Shift 2 (sekitar 24% kebutuhan ayam harian toko atau ~61 potong untuk simulasi total, dan mengikuti proporsi keluar Shift 2 masing-masing potongan pada simulasi per potongan, termasuk `0%` untuk `Dada Lembut` yang seluruh batch *fillet*-nya disiapkan pada Shift 1) supaya kiriman ayam H+1 tidak kurang.

![Rekomendasi Safety Stock per Potongan Ayam](../reports/figures/07_rekomendasi_safety_stock_per_potongan.png)

## 3. Evaluasi Baseline dan Pengaruh Fitur Kalender (Side Quest DS untuk Mendukung W5)

> **Pembagian peran:** Pengujian Random Forest di bagian ini ditujukan untuk mengukur kontribusi fitur kalender akademik dan penanda gerbang kampus (Side Quest DS). Eksperimen perbandingan kandidat model forecasting (Random Forest, Gradient Boosting, dan Neural Network/LSTM), tuning parameter, dan deployment FastAPI (W5 dan W7) dikerjakan oleh tim Next-Gen AI (Alvito dan Glenferdinza).

Pembagian data dilakukan berurutan menurut waktu (`train`, `val`, `test`) agar bebas *data leakage*, dengan rata-rata pemakaian ayam hari yang sama dalam 4 minggu terakhir (`Baseline DOW 28 hari terakhir`) sebagai tolok ukur terkuat. Tiga kolom yang diturunkan dari catatan tutup hari-H (`is_libur_nasional_cuti`, `is_kuliah_aktif`, dan `is_sabtu_tutup_2026`) dikeluarkan dari daftar fitur input. Sementara itu, skema *fallback* memakai rata-rata pemakaian ayam 7 hari buka terakhir sebelum hari berjalan (dengan Minggu = 0), selaras dengan logika cadangan W11 di aplikasi dan dasbor.

| Model / Baseline | MAE Data Uji (62 hari, Okt-Des 2026) | RMSE Data Uji | MAE Nov Aktual (30 hari) | RMSE Nov Aktual | Prediksi Min |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Fallback rata-rata 7 hari buka terakhir (cadangan W11) | 49,91 | 82,10 | 36,71 | 52,35 | 0,0 |
| Baseline hari dalam seminggu (rata-rata data latih) | 57,93 | 76,02 | 38,87 | 47,04 | 0,0 |
| **Baseline DOW 28 hari terakhir (terkuat)** | **29,31** | **44,65** | **20,93** | **28,84** | 0,0 |
| Random Forest tanpa fitur kalender | 29,33 | 43,62 | 22,32 | 30,33 | 0,0 |
| **Random Forest dengan fitur kalender dan penutupan gerbang** | **26,32** | **41,95** | **16,49** | **23,46** | 0,0 |

Penambahan fitur kalender akademik UNY dan penanda periode pasca-penutupan gerbang menurunkan selisih prediksi pemakaian ayam di kedua segmen uji. Pada data uji penuh 62 hari yang mencakup masa transisi kembalinya jadwal buka hari Sabtu pada pertengahan Oktober 2026, MAE Random Forest turun dari 29,33 menjadi 26,32 dan lebih akurat dibanding baseline terkuat (29,31).

Pada segmen fisik aktual November 2026 (30 hari) yang jadwal bukanya stabil, Random Forest dengan 21 fitur mencatat MAE 16,49 (unggul 4,44 potong/hari dari baseline terkuat 20,93). Mengingat selisih MAE pada rentang uji 62 hari hanya 2,99 potong/hari, `Baseline DOW 28 hari terakhir` tetap merupakan pembanding sederhana yang kompetitif. Seluruh konfigurasi juga lolos uji kewajaran prediksi pemakaian ayam tanpa nilai negatif (`prediksi_minimum = 0,0`) dan selalu memprediksi 0 potong pada hari Minggu.

![Evaluasi Prediksi Pemakaian Ayam pada Data Uji](../reports/figures/08_evaluasi_baseline_vs_forecasting_test.png)
