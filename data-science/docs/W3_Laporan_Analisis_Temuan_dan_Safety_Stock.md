# W3 - Laporan Analisis Data, Temuan Bisnis, dan Rekomendasi Safety Stock

| Keterangan | Detail |
| :--- | :--- |
| Tim Capstone | A26-CS281 (StokSarjana) |
| PIC Deliverable W3 | Muhamad Anggara Ramadhan (DS318B6Y1913, Data Science Specialist) |
| Pendamping Data Science | Afzaal Mawla Syamsher Ulhaq (DS015B6Y0067) |
| Cakupan Data | 2 Januari 2024 sampai 1 Desember 2026 (1.065 hari kalender, 861 hari buka kasir D'Retail, dan 30 hari observasi stok fisik November 2026) |

> **Transparansi jenis data dan angka bersih**
> Seluruh angka dalam laporan ini berasal dari tiga jenis sumber yang kami bedakan satu sama lain. Angka omzet (Rp) dan jumlah transaksi pada tahun 2024-2026 merupakan data primer aktual dari kasir D'Retail. Data fisik aktual pemakaian ayam baru tersedia pada 1-30 November 2026 dengan total bersih 6.352 potong ayam setelah kami membersihkan outlier catatan kertas 3 November dan bug referensi sel 26-30 November, sehingga angka pemakaian ayam buku mentah 6.554 potong ayam tidak kami jadikan acuan operasional. Untuk 1.035 hari di luar November 2026 (Januari 2024-Oktober 2026 dan 1 Desember 2026), pemakaian ayam merupakan estimasi terkalibrasi dari omzet D'Retail, bukan hitungan fisik pemakaian ayam di dapur, dengan pemakaian 0 potong ayam saat outlet tutup.

---

## 1. Kalibrasi Omzet Kasir ke Pemakaian Ayam

Ekspor Laporan Summary Sales D'Retail mencatat penjualan harian dalam rupiah (kolom `Omset` dan `Average Sales`), sedangkan dapur mencatat stok ayam dalam satuan potong ayam. Untuk menyamakan satuan tersebut, faktor konversi dihitung dari 25 hari buka pada bulan November 2026 yang memiliki kedua jenis data sekaligus, yaitu pemakaian fisik ayam 6.352 potong ayam dan total omzet Rp98.660.550.

Hubungan antara omzet kasir dan pemakaian fisik ayam bersih sangat erat, dengan korelasi Pearson r = 0,9953 (R² = 99,07%). Bila pemakaian ayam dihitung dari kolom keluar buku dapur, korelasinya hanya r = 0,9006 karena buku dapur masih mengandung kesalahan tulis. Dari pasangan data tersebut diperoleh faktor konversi sebesar Rp15.532,20 per potong ayam. Karena faktor tersebut dihitung murni dari total omzet dibagi total potong ayam aktual, faktor itu sudah mencakup nasi, sambal, saus, serta menu pendamping dalam satu struk. Saat diuji kembali pada 25 hari buka pada bulan November 2026, faktor konversi ini menghasilkan MAE estimasi pemakaian ayam 5,32 potong/hari dan MAPE 2,37%.

![Kalibrasi Omset ke Potong Ayam](../reports/figures/06_kalibrasi_omzet_ke_potong_ayam.png)

---

## 2. Jawaban Pertanyaan Bisnis (PB1 - PB4)

### PB1 - Rata-rata Kebutuhan Ayam Harian 2026 Dibandingkan 2024 dan 2025

**Pertanyaan:** Berapa rata-rata kebutuhan ayam harian AGS pada tahun 2026, dan apakah masih sama dengan kebutuhan ayam harian AGS pada tahun 2024 dan 2025?

Perbandingan omzet kasir aktual dan pemakaian ayam per hari buka selama tiga tahun terakhir menunjukkan bahwa kebutuhan ayam harian pada 2026 tidak lagi sama dengan dua tahun sebelumnya.

| Tahun | Hari Buka | Total Omzet Kasir (Rp) | Rata-rata Omzet / Hari Buka (Rp) | Total Potong | Rata-rata Potong / Hari Buka | Total Transaksi |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **2024** | 301 | 1.247.964.915 | 4.146.063 | 80.340 (estimasi) | **266,9** | 63.945 |
| **2025** | 301 | 1.073.373.250 | 3.566.024 | 69.110 (estimasi) | **229,6** | 55.113 |
| **2026 (s.d. 1 Des)** | 259 | 813.612.505 | 3.141.361 | 52.381 (estimasi + 6.352 aktual Nov) | **202,2** | 44.511 |

Berdasarkan tabel di atas, rata-rata pemakaian ayam per hari buka pada 2026 sebesar 202,2 potong ayam, lebih rendah dari 229,6 potong ayam pada 2025 (turun 11,9%) dan jauh di bawah 266,9 potong ayam pada 2024 (turun 24,2% dalam dua tahun, setelah sebelumnya turun 14,0% dari 2024 ke 2025). Pengelola UMKM menyampaikan saat wawancara bahwa kebijakan penutupan akses gerbang kampus turut menekan volume penjualan ayam pada 2026.

Selain penurunan volume penjualan ayam harian, jadwal buka outlet ikut berubah pada pertengahan 2026. Outlet masih beroperasi pada Sabtu 6 Juni 2026, lalu tercatat tutup setiap hari Sabtu selama 18 minggu berturut-turut pada 13 Juni-10 Oktober 2026, sebelum kembali buka rutin mulai Sabtu 17 Oktober 2026. Penyebab penutupan Sabtu tersebut masih kami tanyakan kepada pengelola. Sejalan dengan itu, jumlah hari tutup di luar hari Minggu naik dari 13 hari (2024) dan 12 hari (2025) menjadi 28 hari pada 2026.

Karena itu, koordinator perlu menurunkan patokan belanja ayam harian mengikuti pola permintaan ayam 2026, bukan memakai kebiasaan tahun-tahun sebelumnya. Agar model forecasting dapat menangkap pergeseran periode tersebut, kami menyertakan kolom `is_setelah_penutupan_gerbang` sebagai fitur periode 2026.

![Tren Omzet dan Pemakaian Bulanan 2024-2026](../reports/figures/01_tren_omzet_dan_pemakaian_bulanan_2024_2026.png)

---

### PB2 - Pola Hari, Shift, dan Perbandingan Kebutuhan Antarperiode Akademik

**Pertanyaan:** Pada hari dan shift apa kebutuhan ayam harian AGS paling banyak dan paling sedikit, dan berapa rata-rata kebutuhan ayam harian AGS saat PKKMB, libur semester, dan Ramadhan dibandingkan saat kuliah aktif?

Pertanyaan ini menyangkut dua sisi pola permintaan ayam, yakni pola harian beserta pembagian shift dan perubahan volume pemakaian ayam mengikuti kalender kampus UNY.

Sepanjang 2024-2026, AGS tutup rutin setiap hari Minggu dan hanya tercatat buka satu kali pada hari tersebut, sehingga aplikasi dan model forecasting menetapkan prediksi hari Minggu sebesar 0 potong ayam. Di antara enam hari buka, Senin menjadi hari tersibuk dengan rata-rata 261,4 potong ayam untuk gabungan 2024-2026 dan 228,5 potong ayam pada 2026. Permintaan ayam pada Selasa sampai Kamis masih bertahan tinggi di kisaran 211-222 potong ayam pada 2026, lalu turun pada Jumat menjadi 176,5 potong ayam dan mencapai titik terendah pada Sabtu sebesar 138,5 potong ayam.

Jika pemakaian ayam dilihat menurut shift kerja dari 24 hari buka pada bulan November 2026 yang bersih (tanpa outlier catatan kertas 3 November), porsi pemakaian ayam paling besar berada di Shift 1 (pagi-siang). Staf dapur mencatat ayam keluar Shift 1 sebanyak 4.616 potong ayam atau 76,0% (rata-rata 192 potong ayam/hari), jauh melampaui Shift 2 (sore-malam) yang hanya memakai 1.459 potong ayam atau 24,0% (rata-rata 61 potong ayam/hari). Akibatnya, kesiapan stok ayam paling menentukan kelancaran layanan menjelang pembukaan Shift 1 dan menjelang hari Senin, dan porsi 76,0% ini pula yang menjadi dasar perhitungan ROP pagi pada PB4.

![Pola Hari dan Shift Pemakaian Ayam](../reports/figures/02_pola_hari_dan_shift_pemakaian_ayam.png)

Untuk melihat pengaruh kalender kampus terhadap pemakaian ayam, seluruh 861 hari buka (836 hari estimasi terkalibrasi dan 25 hari aktual November 2026) kami kelompokkan mengacu pada Kalender Akademik UNY (keputusan rektor) serta penetapan Ramadhan dan Idul Fitri pemerintah.

| Periode Akademik UNY | Hari Buka | Rata-rata Pemakaian / Hari | Median | Std. Deviasi | Faktor Skala vs Kuliah Aktif |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **PKKMB & Awal Semester Gasal** | 53 | 330,1 | 342,0 | 106,6 | **1,13x** |
| **Kuliah Aktif Reguler** | 468 | 290,9 | 298,5 | 85,4 | **1,00x (pembanding)** |
| **Libur Semester** | 269 | 148,4 | 135,0 | 59,5 | **0,51x** |
| **Ramadhan & Syawal Awal** | 71 | 116,8 | 117,0 | 43,0 | **0,40x** |

Berdasarkan tabel di atas, dibandingkan masa kuliah aktif (290,9 potong ayam/hari), rata-rata kebutuhan ayam harian AGS pada periode PKKMB dan awal semester gasal naik menjadi 330,1 potong ayam/hari atau 1,13 kali lipat. Meski rentangnya pendek (mulai hari pertama PKKMB hingga 14 hari setelah awal kuliah gasal), rentang waktu ini mencakup hari-hari paling padat pada awal semester.

Sebaliknya, pada periode sepi, kebutuhan ayam harian AGS turun sebesar 49%-60% dibandingkan masa kuliah aktif. Rata-rata pemakaian ayam saat libur semester sebesar 148,4 potong ayam/hari (0,51 kali kuliah aktif), sedangkan saat Ramadhan dan Syawal awal hanya 116,8 potong ayam/hari (0,40 kali kuliah aktif). Pergantian periode akademik sebaiknya diikuti penyesuaian besar pada pesanan ayam dan ambang stok minimum. Sebagai tindak lanjut, di aplikasi kami menyediakan pengali 1,13x untuk kebutuhan ayam saat PKKMB dan 0,49x untuk gabungan libur semester serta Ramadhan, dengan rincian penerapan pada bagian PB4.

![Dampak Kalender Akademik UNY](../reports/figures/03_dampak_kalender_akademik_uny.png)

---

### PB3 - Frekuensi dan Sumber Selisih Catatan Buku Dapur terhadap Stock Opname

**Pertanyaan:** Seberapa sering catatan stok ayam di buku dapur tidak cocok dengan hasil stock opname pada November 2026, dan di bagian pencatatan mana selisih stok itu paling sering terjadi?

Audit terhadap enam berkas PDF laporan stok ayam November 2026 memperlihatkan bahwa ketidakcocokan muncul cukup sering, yaitu selisih tercatat pada 15 dari 25 hari yang memiliki catatan stock opname (SO). Jumlah total selisih bersih sepanjang bulan mencapai +268 potong ayam, dengan total selisih absolut 326 potong ayam.

Sebagian besar selisih besar bukan berasal dari kehilangan fisik ayam di dapur, melainkan dari tiga bagian pencatatan yang membuat total pemakaian ayam buku mentah (6.554 potong ayam) meleset jauh dari pemakaian fisik ayam bersih (6.352 potong ayam):

1. Pencatatan kertas keluar Shift 1 pada 3 November 2026 mencatat 479 potong ayam keluar, padahal stok fisik ayam hanya berkurang 308 potong ayam. Satu kesalahan ini menimbulkan selisih +171 potong ayam, yang terbesar sepanjang bulan.
2. Kolom Fisik SO pada 14 November 2026 untuk Dada Lembut dibiarkan kosong dengan tanda `-`, padahal stok akhir buku Dada Lembut masih 20 potong ayam. Spreadsheet menghitung kondisi itu sebagai selisih palsu -20 potong ayam pada 14 November lalu berbalik +20 potong ayam pada 16 November.
3. Rumus kolom Stok Awal pada lima potongan karkas selama 26-30 November 2026 bergeser satu baris, sehingga rumus itu tidak merujuk Fisik SO hari sebelumnya melainkan dua hari sebelumnya. Bug referensi ini menimbulkan selisih palsu +43 potong ayam pada 27 November dan +29 potong ayam pada 28 November.

Di luar tanggal 3, 27, dan 28 November serta kasus Dada Lembut, selisih pada lima potongan karkas tergolong kecil dan hanya tersebar di 24 baris data stok dengan selisih terbesar 6 potong ayam per potongan per hari. Karena itu, fitur pencatatan stok ayam StokSarjana (W9-W10) perlu mengambil stok awal dari stok fisik ayam hari sebelumnya tanpa input ulang, menolak form stock opname bila kolom fisik dibiarkan kosong, serta memberi peringatan apabila catatan ayam keluar per shift menyimpang jauh dari pola harian pemakaian ayam.

Sebagai batasan, data kasir yang kami miliki baru berupa omzet harian, bukan jumlah porsi ayam per menu. Kami belum bisa membandingkan catatan stok ayam dapur terhadap hitungan porsi ayam di kasir sebelum ekspor *Sales by Item* tersedia.

![Audit Selisih SO dan Bug Spreadsheet](../reports/figures/05_audit_selisih_so_dan_bug_spreadsheet_nov2026.png)

---

### Temuan Pendukung: Komposisi Enam Potongan Ayam dan Pola Kiriman Pemasok

Sebelum masuk ke perhitungan *safety stock* per potongan ayam pada PB4, porsi pemakaian keenam potongan ayam selama November 2026 (6.352 potong ayam) kami periksa dan bandingkan dengan 145 baris pembelian ayam di `Data Pembelian Ayam.xlsx` (setelah 17 baris Tahu dipisahkan).

Empat potongan karkas utama memiliki pemakaian ayam yang hampir merata di kisaran 20,48%-20,72%, yaitu Paha Bawah 1.316 potong ayam (20,72%), Paha Atas 1.312 potong ayam (20,65%), Dada Tulang 1.308 potong ayam (20,59%), dan Sayap 1.301 potong ayam (20,48%). Dua potongan lainnya melengkapi sisanya dengan pola yang stabil, yaitu Menthok 655 potong ayam (10,31%) dan Dada Lembut 460 potong ayam (7,24%), sedangkan Dada Lembut hampir selalu terpakai 20 potong ayam pada 23 hari dan 0 potong ayam pada 7 hari sisanya.

Pada log pembelian ayam, 24 dari 24 hari kiriman karkas selalu mengikuti rasio Dada Tulang : Paha Atas : Paha Bawah : Sayap : Menthok = 2 : 2 : 2 : 2 : 1, sedangkan 25 dari 25 kiriman Dada Lembut selalu berjumlah 20 potong ayam per pack. Dari pola tetap kiriman tersebut, kami menurunkan konversi **1 ekor karkas = 9 potong ayam** (contohnya kiriman 270 potong ayam berisi 60 potong Dada Tulang, 60 potong Paha Atas, 60 potong Paha Bawah, 60 potong Sayap, dan 30 potong Menthok). Konversi 1 ekor = 9 potong ayam ini kami simpulkan dari pola kiriman pada data pembelian ayam dan statusnya belum dikonfirmasi oleh UMKM.

Jika hanya lima potongan karkas yang dilihat, porsi pemakaian ayam November sebesar 22,08%-22,34% untuk empat potongan utama dan 11,12% untuk Menthok, hampir identik dengan rasio kiriman 2:2:2:2:1 (22,22% dan 11,11%). Karena selisihnya di bawah 0,2 poin persen, koordinator tidak perlu memesan potongan ayam tertentu di luar paket karkas.

Konfirmasi operasional 3 Desember 2026 juga memperjelas beberapa detail penting dari log pembelian ayam. Staf dapur (*cook*) memeriksa stok ayam mulai pukul 16.00 WIB, lalu Koordinator Pengadaan AGS memesan ke Pemasok Utama Ayam dengan sistem H+1 sehingga ayam tiba esok hari pukul 10.00-12.00 WIB beserta nota, sementara pembayaran nota pembelian ayam ke kasir pusat disetor setiap hari Rabu. Kolom timestamp di berkas pembelian ayam (rentang 13:03-14:05 WIB, median 13:32 WIB) ternyata merekam waktu koordinator menginput nota ke spreadsheet, bukan jam ayam datang. Adapun hari Senin yang tampak tidak seragam (2 dan 9 November hanya menerima kiriman Dada Lembut, sedangkan 23 November tanpa kiriman ayam sama sekali) ternyata cocok dengan SOP internal AGS, karena sisa stok karkas pada Sabtu sebelumnya masing-masing mencapai 54,0 ekor (7 November) dan 49,1 ekor (21 November), keduanya melebihi ambang 45 ekor.

![Komposisi 6 Potongan dan Jadwal Supplier](../reports/figures/04_komposisi_6_potongan_dan_jadwal_supplier.png)

---

### PB4 - Safety Stock, Batas Stok Pagi, dan Perbandingan dengan Sisa Stok Malam

**Pertanyaan:** Berapa safety stock dan batas stok pagi tiap potongan ayam di AGS, dan seberapa besar sisa stok ayam malam hari selama November 2026 dibandingkan batas tersebut?

*Safety stock* kami hitung dari 25 hari buka pada bulan November 2026 sebagai gambaran kondisi operasional terbaru pasca-penutupan gerbang kampus, memakai *service level* 95% (Z = 1,645) dan *lead time* H+1 (L = 1 hari) yang sudah dikonfirmasi UMKM:

$$\text{Safety Stock} = \lceil Z \times \sigma_{\text{harian}} \times \sqrt{L} \rceil$$

| Potongan Ayam | Proporsi | Rata-rata Pakai / Hari | Safety Stock Statistik | **Batas Stok Minimum Aplikasi (W10)** | **ROP Pagi** | Rata-rata Stok Akhir Nov 2026 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Semua Potongan (Total)** | 100% | 254,1 | 98 | **100** | **269** | **338,4** |
| Dada Tulang | 20,6% | 52,3 | 23 | **23** | 56 | 70,1 |
| Paha Atas | 20,7% | 52,5 | 22 | **22** | 55 | 68,7 |
| Paha Bawah | 20,7% | 52,6 | 23 | **23** | 59 | 71,5 |
| Sayap | 20,5% | 52,0 | 21 | **21** | 57 | 69,2 |
| Menthok | 10,3% | 26,2 | 13 | **13** | 29 | 38,8 |
| Dada Lembut | 7,2% | 18,4 | 10 | **10** | 26 | 20,0 |

Seluruh angka pada tabel memakai satuan potong ayam. Hasil statistik *safety stock* total sebesar 98 potong ayam kami bulatkan ke atas ke kelipatan 10 menjadi 100 potong ayam supaya mudah dipantau koordinator di lapangan. Angka total dan rincian per potongan ayam kami hitung dari sebaran pemakaian ayam masing-masing. Karena itu, jumlah rincian per potongan ayam (23 + 22 + 23 + 21 + 13 + 10 = 112 potong ayam) tidak menggantikan angka total 100 potong ayam; aplikasi memakai 100 potong untuk ambang total dan rincian pada tabel untuk ambang tiap potongan ayam.

Batas stok pagi (`ROP Pagi`) kami hitung dari kebutuhan ayam Shift 1 menggunakan rumus `rata-rata keluar Shift 1 + Z × standar deviasi keluar Shift 1` setelah mengeluarkan outlier catatan kertas 3 November. Angka totalnya 269 potong ayam, sedangkan jumlah rincian per potongan 282 potong ayam karena keduanya dihitung dari sebaran pemakaian ayam masing-masing. Batas ini berfungsi menjaga kesiapan pagi sebelum kiriman ayam pemasok tiba paling lambat pukul 12.00 WIB sekaligus menghadapi puncak makan siang pukul 11.30-14.00 WIB.

Jika dibandingkan dengan kondisi lapangan November 2026, sisa stok ayam malam hari AGS berada jauh di atas batas *safety stock* tersebut. Rata-rata sisa stok ayam akhir malam mencapai **338,4 potong ayam**, terdiri dari 318,4 potong ayam karkas (sekitar 35,4 ekor berdasarkan konversi 1 ekor = 9 potong ayam) dan 20,0 potong ayam Dada Lembut. Angka ini setara **3,38 kali** *safety stock* total 100 potong ayam (sekitar 10-11 ekor karkas ditambah 10 potong ayam Dada Lembut). Di tiap potongan karkas, rata-rata stok ayam malam berada di kisaran 38,8 sampai 71,5 potong ayam, atau sekitar tiga kali lipat batas minimum stok ayam tiap potongan, sementara Dada Lembut tercatat rata-rata 20,0 potong ayam atau dua kali batas minimum stok ayamnya.

Kelebihan stok ayam malam ini berkaitan erat dengan SOP order AGS yang berlaku saat ini (konfirmasi 3 Desember 2026). Dapur belum memiliki *safety stock* per potongan ayam, melainkan mengandalkan tabel SOP berbasis ekor yang dicek mulai pukul 16.00 WIB, yaitu sisa di atas 45 ekor tidak memesan, sisa 35-44 ekor memesan 20 ekor, sisa 25-34 ekor memesan 30 ekor, dan sisa di bawah 25 ekor memesan 40 ekor. Ketika kami uji silang pada data November 2026 memakai konversi 1 ekor karkas = 9 potong ayam, kuantitas kiriman ayam esok hari cocok dengan tabel SOP pada **19 dari 24 hari buka (79,2%)** jika sisa stok ayam diukur pada akhir malam pukul 20.00 WIB, tetapi hanya cocok 5 dari 24 hari (20,8%) jika diukur pada pukul 16.00 WIB. Artinya, di lapangan staf dapur sebenarnya sudah memperhitungkan perkiraan pemakaian ayam Shift 2 (sekitar 61 potong ayam/hari) atau memastikan pesanan ayam menjelang tutup. Tabel SOP statis tersebut membuat stok ayam bergerak di rentang 25-45 ekor tanpa menyesuaikan hari sepi maupun tren penurunan pemakaian ayam 2026. Akibatnya, sisa stok ayam malam menumpuk di sekitar 35,4 ekor karkas.

Selain persediaan ayam mentah, staf dapur menjalankan SOP *warmer* untuk ayam matang di etalase (09.00-11.00 minimal 20 potong ayam, 11.00-14.00 minimal 30 potong ayam, 14.00-17.00 minimal 20 potong ayam) dan melayani khusus *takeaway* mulai pukul 19.30 WIB. Sisa ayam mentah disimpan di *freezer* agar aman melewati hari libur, sedangkan sisa ayam matang disimpan di kulkas bila outlet buka besok atau dibuang bila besok libur. Di luar aturan itu, kolom `Masuk (Sup + LO)` pada data PDF November melebihi pembelian ayam pemasok sebesar 1-6 potong ayam pada 4 dari 5 hari Senin (9, 16, 23, dan 30 November) meski hari Minggu libur.

Hasil perhitungan PB4 kami rumuskan menjadi empat aturan pemakaian ayam di aplikasi dan dapur:

1. Pada fitur peringatan stok minimum (W10), aplikasi menetapkan ambang total 100 potong ayam atau rincian 23/22/23/21/13/10 per potongan ayam. Saat memasuki periode PKKMB, koordinator mengalikan ambang tersebut dengan 1,13 (menjadi 113 potong ayam), sedangkan pada libur semester dan Ramadhan mengalikannya dengan 0,49 (menjadi 49 potong ayam). Faktor 0,49 diperoleh dari rata-rata pemakaian ayam gabungan libur semester dan Ramadhan (340 hari buka) dibagi rata-rata pemakaian ayam kuliah aktif, dan kedua pengali sudah tersimpan di `rekomendasi_safety_stock.csv`.
2. Koordinator dapat menurunkan target sisa stok ayam malam mendekati batas stok minimum ayam agar tidak lagi menahan rata-rata 338,4 potong ayam seperti pada November 2026.
3. Kesiapan pagi dijaga memakai ROP pagi 269 potong ayam (atau rincian per potongan ayam pada tabel) agar Shift 1 tetap aman hingga kiriman ayam pemasok tiba pukul 10.00-12.00 WIB.
4. Pada fitur rekomendasi jumlah beli ayam (W11), aplikasi menghitung pesanan ayam memakai rumus:
   $$\text{Jumlah Beli} = \max\Big(0,\; \text{Prediksi Pemakaian sampai Belanja Berikutnya} + \text{Safety Stock} - \text{Sisa Stok Saat Ini}\Big)$$
   Jika koordinator menghitung pesanan ayam pada pukul 20.00 WIB, kolom Sisa Stok Saat Ini diisi dengan stok fisik ayam akhir malam. Jika perhitungan pesanan ayam dilakukan pukul 16.00 WIB, koordinator perlu mengurangi stok fisik ayam tersebut dengan perkiraan pemakaian ayam Shift 2 (sekitar 24% kebutuhan harian atau 61 potong ayam) agar kiriman ayam H+1 tidak kurang.

![Rekomendasi Safety Stock per Potongan](../reports/figures/07_rekomendasi_safety_stock_per_potongan.png)

---

## 3. Evaluasi Baseline dan Pengaruh Fitur Kalender (Side Quest DS untuk Mendukung W5)

> **Pembagian peran:** Pada bagian ini kami memakai Random Forest hanya sebagai uji pengaruh fitur kalender akademik dan periode gerbang (Side Quest DS). Perbandingan Random Forest vs LSTM, tuning parameter, serta deployment FastAPI (W5 dan W7) menjadi tanggung jawab tim Next-Gen AI (Alvito dan Glenferdinza).

Evaluasi disusun menurut urutan waktu agar bebas dari kebocoran data, lalu rata-rata pemakaian ayam hari yang sama pada 28 hari terakhir (`Baseline DOW 28 hari`) dijadikan pembanding terkuat. Dari daftar fitur model, kami mengeluarkan tiga kolom turunan catatan tutup hari-H (`is_libur_nasional_cuti`, `is_kuliah_aktif`, dan `is_sabtu_tutup_2026`) karena ketiganya diturunkan dari `is_buka` sehingga membocorkan kondisi buka hari-H. Baris cadangan (*fallback*) memakai definisi yang sama persis dengan versi produk (view SQL `v_fallback_7hari_terakhir` dan dasbor), yakni rata-rata 7 hari buka terakhir dengan hari Minggu berjumlah 0 potong ayam.

| Model / Baseline | MAE Data Uji (62 hari, Okt-Des 2026) | RMSE Data Uji | MAE Nov Aktual (30 hari) | RMSE Nov Aktual | Prediksi Min |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Fallback rata-rata 7 hari buka terakhir (cadangan W11) | 49,91 | 82,10 | 36,71 | 52,35 | 0,0 |
| Baseline hari dalam seminggu (rata-rata data latih) | 57,93 | 76,02 | 38,87 | 47,04 | 0,0 |
| **Baseline DOW 28 hari terakhir (terkuat)** | **29,31** | **44,65** | **20,93** | **28,84** | 0,0 |
| Random Forest tanpa fitur kalender | 29,33 | 43,62 | 22,32 | 30,33 | 0,0 |
| **Random Forest dengan fitur kalender dan rezim** | **26,32** | **41,95** | **16,49** | **23,46** | 0,0 |

Penambahan fitur kalender akademik dan penanda periode terbukti menurunkan error prediksi pemakaian ayam di kedua segmen. Pada data uji 62 hari yang memuat masa peralihan jadwal Sabtu dari tutup menjadi buka pada pertengahan Oktober 2026, MAE prediksi pemakaian ayam Random Forest turun dari 29,33 menjadi 26,32 dan mengungguli baseline terkuat (29,31).

Pada November aktual (30 hari) yang pola bukanya stabil, selisih MAE-nya makin tampak, yaitu Random Forest dengan fitur kalender mencatat MAE 16,49, lebih rendah 4,44 potong ayam/hari dibandingkan baseline terkuat (20,93). Meski begitu, karena selisih MAE pada data uji penuh hanya 2,99 potong ayam/hari, baseline adaptif 28 hari tetap layak dianggap pembanding yang kuat, sehingga kami tidak mengklaim Random Forest selalu unggul di segala kondisi. Selain itu, seluruh model memenuhi syarat kewajaran prediksi dengan nilai minimum prediksi 0,0 dan hari Minggu selalu 0 potong ayam.

![Evaluasi Baseline vs Forecasting Test](../reports/figures/08_evaluasi_baseline_vs_forecasting_test.png)
