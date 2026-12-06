# W3 - Laporan Analisis Data, Temuan Bisnis, dan Rekomendasi Safety Stock

Tim Capstone: A26-CS281 (StokSarjana)
PIC Deliverable W3: Muhamad Anggara Ramadhan (DS318B6Y1913, Data Science Specialist)
Pendamping Data Science: Afzaal Mawla Syamsher Ulhaq (DS015B6Y0067)
Cakupan Data: 2 Januari 2024 sampai 1 Desember 2026 (1.065 hari kalender, 861 hari buka kasir D'Retail, dan 30 hari observasi stok fisik November 2026)

> **Transparansi jenis data dan angka resmi**
> Seluruh angka dalam laporan ini berasal dari tiga jenis sumber yang kami pisahkan tegas. Angka omzet (Rp) dan jumlah transaksi 2024-2026 adalah data primer aktual dari kasir D'Retail. Data fisik aktual pemakaian ayam baru tersedia pada 1-30 November 2026 dengan total resmi 6.352 potong setelah kami membersihkan outlier catatan kertas 3 November dan bug referensi sel 26-30 November, sehingga angka buku mentah 6.554 potong tidak kami jadikan acuan operasional. Untuk 1.035 hari di luar November 2026 (Januari 2024-Oktober 2026 dan 1 Desember 2026), pemakaian ayam merupakan estimasi terkalibrasi dari omzet D'Retail, bukan hitungan fisik di dapur, dengan nilai 0 saat outlet tutup.

---

## 1. Kalibrasi Omzet Kasir ke Pemakaian Ayam

Ekspor Laporan Summary Sales D'Retail mencatat penjualan harian dalam rupiah (kolom `Omset` dan `Average Sales`), sedangkan dapur mencatat persediaan dalam satuan potong ayam. Untuk menyamakan perbedaan satuan itu, kami menghitung faktor konversi dari 25 hari buka November 2026 yang memiliki kedua data sekaligus: pemakaian fisik 6.352 potong dan total omzet Rp98.660.550.

Hubungan antara omzet kasir dan pemakaian fisik bersih sangat erat, dengan korelasi Pearson r = 0,9953 (R² = 99,07%). Bila dihitung dari kolom keluar buku dapur, korelasinya hanya r = 0,9006 karena buku dapur masih mengandung kesalahan tulis. Dari pasangan data tersebut, kami memperoleh faktor konversi empiris sebesar Rp15.532,20 per potong ayam. Karena dihitung murni dari total omzet dibagi total potong aktual, nilai itu sudah mencakup nasi, sambal, saus, serta menu pendamping dalam satu struk. Saat diuji kembali pada 25 hari buka November 2026, faktor konversi ini menghasilkan MAE 5,32 potong/hari dan MAPE 2,37%.

![Kalibrasi Omset ke Potong Ayam](../reports/figures/06_kalibrasi_omzet_ke_potong_ayam.png)

---

## 2. Jawaban Pertanyaan Bisnis (PB1 - PB4)

### PB1 - Rata-rata Kebutuhan Ayam Harian 2026 Dibandingkan 2024 dan 2025

**Pertanyaan:** Berapa rata-rata kebutuhan ayam harian AGS pada tahun 2026, dan apakah masih sama dengan kebutuhan ayam harian AGS pada tahun 2024 dan 2025?

Perbandingan omzet kasir aktual dan pemakaian ayam per hari buka selama tiga tahun terakhir menunjukkan bahwa kebutuhan harian pada 2026 tidak lagi sama dengan dua tahun sebelumnya.

| Tahun | Hari Buka | Total Omzet Kasir (Rp) | Rata-rata Omzet / Hari Buka (Rp) | Total Potong | Rata-rata Potong / Hari Buka | Total Transaksi |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **2024** | 301 | 1.247.964.915 | 4.146.063 | 80.340 (estimasi) | **266,9** | 63.945 |
| **2025** | 301 | 1.073.373.250 | 3.566.024 | 69.110 (estimasi) | **229,6** | 55.113 |
| **2026 (s.d. 1 Des)** | 259 | 813.612.505 | 3.141.361 | 52.381 (estimasi + 6.352 aktual Nov) | **202,2** | 44.511 |

Rata-rata pemakaian per hari buka pada 2026 berada di angka 202,2 potong, lebih rendah dari 229,6 potong pada 2025 (turun 11,9%) dan jauh di bawah 266,9 potong pada 2024 (turun 24,2% dalam dua tahun, setelah sebelumnya turun 14,0% dari 2024 ke 2025). Pengelola UMKM menyampaikan saat wawancara bahwa kebijakan penutupan akses gerbang kampus turut menekan volume penjualan pada 2026.

Selain penurunan volume harian, jadwal buka outlet ikut berubah pada pertengahan 2026. Setelah masih beroperasi pada Sabtu 6 Juni 2026, outlet tercatat tutup setiap hari Sabtu selama 18 minggu berturut-turut pada 13 Juni-10 Oktober 2026, lalu kembali buka rutin mulai Sabtu 17 Oktober 2026. Penyebab penutupan Sabtu tersebut masih kami konfirmasi kepada pengelola. Sejalan dengan itu, jumlah hari tutup di luar hari Minggu naik dari 13 hari (2024) dan 12 hari (2025) menjadi 28 hari pada 2026.

Kondisi ini berarti koordinator perlu menurunkan patokan belanja harian mengikuti pola permintaan 2026, bukan memakai kebiasaan tahun lalu. Agar model forecasting dapat menangkap pergeseran rezim tersebut, kami menyertakan kolom `is_setelah_penutupan_gerbang` sebagai fitur rezim 2026.

![Tren Omzet dan Pemakaian Bulanan 2024-2026](../reports/figures/01_tren_omzet_dan_pemakaian_bulanan_2024_2026.png)

---

### PB2 - Pola Hari, Shift, dan Perbandingan Kebutuhan Antarperiode Akademik

**Pertanyaan:** Pada hari dan shift apa kebutuhan ayam harian AGS paling banyak dan paling sedikit, dan berapa rata-rata kebutuhan ayam harian AGS saat PKKMB, libur semester, dan Ramadhan dibandingkan saat kuliah aktif?

Pertanyaan ini menyangkut dua sisi pola permintaan, yakni pola harian beserta pembagian shift dan perubahan volume mengikuti kalender kampus UNY.

Sepanjang 2024-2026, AGS tutup rutin setiap hari Minggu dan hanya tercatat buka satu kali pada hari tersebut, sehingga aplikasi dan model forecasting menetapkan prediksi hari Minggu sebesar 0 potong. Di antara enam hari buka, Senin selalu menjadi hari tersibuk dengan rata-rata 261,4 potong untuk gabungan 2024-2026 dan 228,5 potong pada 2026. Permintaan pada Selasa sampai Kamis masih bertahan tinggi di kisaran 211-222 potong pada 2026, lalu turun pada Jumat menjadi 176,5 potong dan mencapai titik terendah pada Sabtu sebesar 138,5 potong.

Jika dilihat menurut jam kerja dari 24 hari buka November 2026 yang bersih (tanpa outlier catatan kertas 3 November), porsi pemakaian paling besar berada di Shift 1 (pagi-siang). Staf dapur mencatat keluar Shift 1 sebanyak 4.616 potong atau 76,0% (rata-rata 192 potong/hari), jauh melampaui Shift 2 (sore-malam) yang hanya memakai 1.459 potong atau 24,0% (rata-rata 61 potong/hari). Kesiapan stok karena itu paling menentukan menjelang pembukaan Shift 1 dan menjelang hari Senin, dan porsi 76,0% ini pula yang menjadi dasar perhitungan ROP pagi pada PB4.

![Pola Hari dan Shift Pemakaian Ayam](../reports/figures/02_pola_hari_dan_shift_pemakaian_ayam.png)

Untuk melihat pengaruh kalender kampus, kami mengelompokkan seluruh 861 hari buka (836 hari estimasi terkalibrasi dan 25 hari aktual November 2026) mengacu pada Kalender Akademik UNY resmi (keputusan rektor) serta penetapan resmi Ramadhan dan Idul Fitri pemerintah.

| Periode Akademik UNY | Hari Buka | Rata-rata Pemakaian / Hari | Median | Std. Deviasi | Faktor Skala vs Kuliah Aktif |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **PKKMB & Awal Semester Gasal** | 53 | 330,1 | 342,0 | 106,6 | **1,13x** |
| **Kuliah Aktif Reguler** | 468 | 290,9 | 298,5 | 85,4 | **1,00x (pembanding)** |
| **Libur Semester** | 269 | 148,4 | 135,0 | 59,5 | **0,51x** |
| **Ramadhan & Syawal Awal** | 71 | 116,8 | 117,0 | 43,0 | **0,40x** |

Dibandingkan masa kuliah aktif (290,9 potong/hari), rata-rata kebutuhan ayam harian AGS pada periode PKKMB dan awal semester gasal naik menjadi 330,1 potong/hari atau 1,13 kali lipat. Meski rentangnya pendek (mulai hari pertama PKKMB hingga 14 hari setelah awal kuliah gasal), jendela ini menangkap hari-hari paling padat pada awal semester.

Pada periode sepi, kebutuhan ayam harian AGS turun sebesar 49%-60%. Rata-rata pemakaian ayam saat libur semester berada di 148,4 potong/hari (0,51 kali kuliah aktif), sedangkan saat Ramadhan dan Syawal awal hanya 116,8 potong/hari (0,40 kali kuliah aktif). Pergantian fase kampus sebaiknya diikuti penyesuaian besar pesanan dan ambang stok minimum. Di aplikasi, kami menyediakan pengali 1,13x untuk PKKMB dan 0,49x untuk gabungan libur semester serta Ramadhan, dengan rincian penerapan pada bagian PB4.

![Dampak Kalender Akademik UNY](../reports/figures/03_dampak_kalender_akademik_uny.png)

---

### PB3 - Frekuensi dan Sumber Selisih Catatan Buku Dapur terhadap Stock Opname

**Pertanyaan:** Seberapa sering catatan stok ayam di buku dapur tidak cocok dengan hasil stock opname pada November 2026, dan di bagian pencatatan mana selisih stok itu paling sering terjadi?

Audit terhadap enam berkas PDF laporan stok November 2026 memperlihatkan bahwa ketidakcocokan muncul cukup sering: spreadsheet mencatat selisih pada 15 dari 25 hari yang memiliki catatan stock opname (SO). Jumlah total selisih bersih sepanjang bulan mencapai +268 potong, dengan total selisih absolut 326 potong.

Sebagian besar selisih besar bukan berasal dari kehilangan fisik di dapur, melainkan dari tiga bagian pencatatan yang membuat total buku mentah (6.554 potong) meleset jauh dari pemakaian fisik bersih (6.352 potong):

1. Pencatatan kertas keluar Shift 1 pada 3 November 2026 menulis 479 potong keluar, padahal stok fisik hanya berkurang 308 potong. Satu kesalahan ini memunculkan selisih +171 potong, yang terbesar sepanjang bulan.
2. Pengisian kolom Fisik SO pada 14 November 2026 untuk Dada Lembut dibiarkan kosong dengan tanda `-`, padahal stok akhir buku masih 20 potong. Spreadsheet membaca kondisi itu sebagai selisih palsu -20 potong pada 14 November lalu berbalik +20 potong pada 16 November.
3. Rumus kolom Stok Awal pada lima potongan karkas selama 26-30 November 2026 bergeser satu baris, sehingga tidak mengambil Fisik SO hari sebelumnya melainkan dua hari sebelumnya. Bug referensi ini menimbulkan selisih palsu +43 potong pada 27 November dan +29 potong pada 28 November.

Di luar tanggal 3, 27, dan 28 November serta kasus Dada Lembut, selisih pada lima potongan karkas tergolong kecil dan hanya tersebar di 24 baris dengan selisih terbesar 6 potong per potongan per hari. Temuan ini memberi arahan jelas bagi pengembangan fitur pencatatan stok StokSarjana (W9-W10): aplikasi perlu menarik stok awal dari stok fisik hari sebelumnya tanpa input ulang, menolak form stock opname bila kolom fisik dibiarkan kosong, serta memberi peringatan apabila catatan keluar per shift menyimpang jauh dari pola harian.

Sebagai batasan, data kasir yang kami miliki baru berupa omzet harian, bukan jumlah porsi per menu. Kami belum bisa membandingkan catatan dapur terhadap hitungan porsi di kasir sebelum ekspor *Sales by Item* tersedia.

![Audit Selisih SO dan Bug Spreadsheet](../reports/figures/05_audit_selisih_so_dan_bug_spreadsheet_nov2026.png)

---

### Temuan Pendukung: Komposisi Enam Potongan Ayam dan Pola Kiriman Pemasok

Sebelum masuk ke perhitungan *safety stock* per potongan pada PB4, kami memeriksa porsi pemakaian keenam potongan ayam selama November 2026 (6.352 potong) dan membandingkannya dengan 145 baris pembelian ayam di `Data Pembelian Ayam.xlsx` (setelah 17 baris Tahu dipisahkan).

Empat potongan karkas utama memiliki pemakaian yang hampir merata di kisaran 20,48%-20,72%: Paha Bawah 1.316 potong (20,72%), Paha Atas 1.312 potong (20,65%), Dada Tulang 1.308 potong (20,59%), dan Sayap 1.301 potong (20,48%). Dua bagian lainnya mengisi sisa porsi dengan pola yang stabil, yaitu Menthok 655 potong (10,31%) dan Dada Lembut 460 potong (7,24%), di mana Dada Lembut hampir selalu terpakai 20 potong pada 23 hari dan 0 potong pada 7 hari sisanya.

Pada log pembelian, seluruh 24 dari 24 hari kiriman karkas selalu mengikuti rasio Dada Tulang : Paha Atas : Paha Bawah : Sayap : Menthok = 2 : 2 : 2 : 2 : 1, sedangkan seluruh 25 dari 25 kiriman Dada Lembut selalu berjumlah 20 potong per pack. Dari pola tetap kiriman itu, kami menurunkan konversi **1 ekor karkas = 9 potong** (contohnya kiriman 270 potong berisi 60 Dada Tulang, 60 Paha Atas, 60 Paha Bawah, 60 Sayap, dan 30 Menthok). Konversi 1 ekor = 9 potong ini merupakan inferensi dari pola kiriman pada data pembelian dan statusnya belum dikonfirmasi oleh UMKM.

Jika dilihat khusus di dalam lima potongan karkas, porsi pemakaian November berada di 22,08%-22,34% untuk empat potongan utama dan 11,12% untuk Menthok, hampir identik dengan rasio kiriman 2:2:2:2:1 (22,22% dan 11,11%). Karena selisihnya di bawah 0,2 poin persen, koordinator tidak perlu memesan potongan tertentu di luar paket karkas.

Konfirmasi operasional 3 Desember 2026 juga memperjelas beberapa detail penting dari log pembelian. Staf dapur (*cook*) memeriksa stok mulai pukul 16.00 WIB, lalu Koordinator Pengadaan AGS memesan ke Pemasok Utama Ayam dengan sistem H+1 sehingga ayam tiba esok hari pukul 10.00-12.00 WIB beserta nota, sementara pembayaran nota ke kasir pusat disetor setiap hari Rabu. Kolom timestamp di berkas pembelian (rentang 13:03-14:05 WIB, median 13:32 WIB) ternyata merekam waktu koordinator menginput nota ke spreadsheet, bukan jam ayam datang. Adapun hari Senin yang tampak tidak seragam (2 dan 9 November hanya menerima Dada Lembut, sedangkan 23 November tanpa kiriman sama sekali) ternyata cocok dengan SOP internal AGS, karena sisa stok karkas pada Sabtu sebelumnya masing-masing mencapai 54,0 ekor (7 November) dan 49,1 ekor (21 November), keduanya melebihi ambang 45 ekor.

![Komposisi 6 Potongan dan Jadwal Supplier](../reports/figures/04_komposisi_6_potongan_dan_jadwal_supplier.png)

---

### PB4 - Safety Stock, Batas Stok Pagi, dan Perbandingan dengan Sisa Stok Malam

**Pertanyaan:** Berapa safety stock dan batas stok pagi tiap potongan ayam di AGS, dan seberapa besar sisa stok ayam malam hari selama November 2026 dibandingkan batas tersebut?

Kami menghitung *safety stock* dari 25 hari buka November 2026 sebagai gambaran kondisi operasional terbaru pasca-penutupan gerbang kampus, memakai *service level* 95% (Z = 1,645) dan *lead time* H+1 (L = 1 hari) yang sudah dikonfirmasi UMKM:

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

Seluruh angka pada tabel memakai satuan potong. Hasil statistik *safety stock* total sebesar 98 potong kami bulatkan ke atas ke kelipatan 10 menjadi 100 potong supaya mudah dipantau koordinator di lapangan. Angka total dan rincian per potongan kami hitung dari distribusi masing-masing. Karena itu, jumlah rincian per potongan (23 + 22 + 23 + 21 + 13 + 10 = 112 potong) tidak menggantikan angka total 100 potong; aplikasi memakai 100 potong untuk ambang total dan rincian pada tabel untuk ambang tiap bagian.

Batas stok pagi (`ROP Pagi`) kami hitung dari kebutuhan Shift 1 menggunakan rumus `rata-rata keluar Shift 1 + Z × standar deviasi keluar Shift 1` setelah mengeluarkan outlier 3 November. Angka totalnya 269 potong, sedangkan jumlah rincian per potongan 282 potong karena keduanya dihitung dari distribusi masing-masing. Batas ini berfungsi menjaga kesiapan pagi sebelum kiriman pemasok tiba paling lambat pukul 12.00 WIB sekaligus menghadapi puncak makan siang pukul 11.30-14.00 WIB.

Jika dibandingkan dengan kondisi lapangan November 2026, sisa stok malam hari AGS berada jauh di atas batas cadangan tersebut. Rata-rata sisa stok akhir malam mencapai **338,4 potong**, terdiri dari 318,4 potong karkas (sekitar 35,4 ekor berdasarkan inferensi 1 ekor = 9 potong) dan 20,0 potong Dada Lembut. Angka ini setara **3,38 kali** *safety stock* total 100 potong (sekitar 10-11 ekor karkas ditambah 10 potong Dada Lembut). Di tiap potongan karkas, rata-rata stok malam berada di kisaran 38,8 sampai 71,5 potong, atau sekitar tiga kali lipat batas minimumnya, sementara Dada Lembut bertahan rata-rata 20,0 potong atau dua kali batas minimumnya.

Kelebihan stok malam ini berkaitan erat dengan SOP order AGS yang berlaku saat ini (konfirmasi 3 Desember 2026). Dapur belum memiliki *safety stock* per potongan, melainkan mengandalkan tabel SOP berbasis ekor yang dicek mulai pukul 16.00 WIB: sisa di atas 45 ekor tidak memesan, 35-44 ekor memesan 20 ekor, 25-34 ekor memesan 30 ekor, dan di bawah 25 ekor memesan 40 ekor. Ketika kami uji silang pada data November 2026 memakai inferensi 1 ekor karkas = 9 potong, kuantitas kiriman esok hari cocok dengan tabel SOP pada **19 dari 24 hari buka (79,2%)** jika sisa stok diukur pada akhir malam pukul 20.00 WIB, tetapi hanya cocok 5 dari 24 hari (20,8%) jika diukur pada pukul 16.00 WIB. Artinya, di lapangan staf dapur sebenarnya sudah memperhitungkan perkiraan pemakaian Shift 2 (sekitar 61 potong/hari) atau memastikan pesanan menjelang tutup. Karena tabel SOP statis menahan stok di rentang 25-45 ekor tanpa menyesuaikan hari sepi maupun tren penurunan 2026, sisa stok malam menumpuk di sekitar 35,4 ekor karkas.

Di luar bahan mentah, staf dapur menjalankan SOP *warmer* untuk ayam matang di etalase (09.00-11.00 minimal 20 potong, 11.00-14.00 minimal 30 potong, 14.00-17.00 minimal 20 potong) dan melayani khusus *takeaway* mulai pukul 19.30 WIB. Sisa ayam mentah masuk *freezer* agar aman melewati hari libur, sedangkan sisa ayam matang disimpan di kulkas bila besok buka atau dibuang bila besok libur. Di luar aturan itu, data PDF November mencatat kolom `Masuk (Sup + LO)` melebihi pembelian pemasok sebesar 1-6 potong pada 4 dari 5 hari Senin (9, 16, 23, dan 30 November) meski hari Minggu libur.

Hasil perhitungan PB4 kami turunkan ke empat aturan pemakaian di aplikasi dan dapur:

1. Pada fitur peringatan stok minimum (W10), aplikasi menetapkan ambang total 100 potong atau rincian 23/22/23/21/13/10 per potongan. Saat memasuki PKKMB, koordinator mengalikan ambang tersebut dengan 1,13 (menjadi 113 potong), sedangkan pada libur semester dan Ramadhan mengalikannya dengan 0,49 (menjadi 49 potong). Faktor 0,49 diperoleh dari rata-rata gabungan libur semester dan Ramadhan (340 hari buka) dibagi rata-rata kuliah aktif, dan kedua pengali sudah tersimpan di `rekomendasi_safety_stock.csv`.
2. Koordinator dapat menurunkan target sisa stok malam mendekati batas stok minimum agar tidak lagi menahan rata-rata 338,4 potong seperti pada November 2026.
3. Kesiapan pagi dijaga memakai ROP pagi 269 potong (atau rincian per potongan pada tabel) agar Shift 1 tetap aman hingga pemasok tiba pukul 10.00-12.00 WIB.
4. Pada fitur rekomendasi jumlah beli (W11), aplikasi menghitung pesanan memakai rumus:
   $$\text{Jumlah Beli} = \max\Big(0,\; \text{Prediksi Pemakaian sampai Belanja Berikutnya} + \text{Safety Stock} - \text{Sisa Stok Saat Ini}\Big)$$
   Jika koordinator menghitung pesanan pada pukul 20.00 WIB, kolom Sisa Stok Saat Ini diisi dengan stok fisik akhir malam. Jika perhitungan dilakukan pukul 16.00 WIB, koordinator perlu mengurangi stok fisik tersebut dengan perkiraan pemakaian Shift 2 (sekitar 24% kebutuhan harian atau 61 potong) agar kiriman H+1 tidak kurang.

![Rekomendasi Safety Stock per Potongan](../reports/figures/07_rekomendasi_safety_stock_per_potongan.png)

---

## 3. Evaluasi Baseline dan Pengaruh Fitur Kalender (Side Quest DS untuk Mendukung W5)

> **Pembagian peran:** Pada bagian ini kami memakai Random Forest hanya sebagai uji ablasi pengaruh fitur kalender akademik dan rezim gerbang (Side Quest DS). Perbandingan resmi Random Forest vs LSTM, tuning parameter, serta deployment FastAPI (W5 dan W7) menjadi tanggung jawab tim Next-Gen AI (Alvito dan Glenferdinza).

Kami menyusun evaluasi menurut urutan waktu agar bebas dari kebocoran data, lalu menjadikan rata-rata hari yang sama pada 28 hari terakhir (`Baseline DOW 28 hari`) pembanding terkuat. Dari daftar fitur model, kami mengeluarkan tiga kolom turunan catatan tutup hari-H (`is_libur_nasional_cuti`, `is_kuliah_aktif`, dan `is_sabtu_tutup_2026`) karena ketiganya diturunkan dari `is_buka` sehingga membocorkan kondisi hari-H. Baris cadangan (*fallback*) memakai definisi yang sama persis dengan versi produk (view SQL `v_fallback_7hari_terakhir` dan dasbor), yakni rata-rata 7 hari buka terakhir dengan hari Minggu bernilai 0.

| Model / Baseline | MAE Data Uji (62 hari, Okt-Des 2026) | RMSE Data Uji | MAE Nov Aktual (30 hari) | RMSE Nov Aktual | Prediksi Min |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Fallback rata-rata 7 hari buka terakhir (cadangan W11) | 49,91 | 82,10 | 36,71 | 52,35 | 0,0 |
| Baseline hari dalam seminggu (rata-rata data latih) | 57,93 | 76,02 | 38,87 | 47,04 | 0,0 |
| **Baseline DOW 28 hari terakhir (terkuat)** | **29,31** | **44,65** | **20,93** | **28,84** | 0,0 |
| Random Forest tanpa fitur kalender | 29,33 | 43,62 | 22,32 | 30,33 | 0,0 |
| **Random Forest dengan fitur kalender dan rezim** | **26,32** | **41,95** | **16,49** | **23,46** | 0,0 |

Penambahan fitur kalender akademik dan penanda rezim terbukti menurunkan error di kedua segmen. Pada data uji 62 hari yang memuat masa peralihan jadwal Sabtu dari tutup menjadi buka pada pertengahan Oktober 2026, MAE Random Forest turun dari 29,33 menjadi 26,32 dan mengungguli baseline terkuat (29,31).

Pada November aktual (30 hari) yang pola bukanya stabil, selisihnya makin tampak: Random Forest dengan fitur kalender mencatat MAE 16,49, lebih rendah 4,44 potong/hari dibandingkan baseline terkuat (20,93). Meski begitu, karena selisih pada data uji penuh hanya 2,99 potong/hari, baseline adaptif 28 hari tetap layak dianggap pembanding yang kuat, sehingga kami tidak mengklaim Random Forest selalu unggul di segala kondisi. Seluruh model juga memenuhi syarat kewajaran prediksi dengan nilai minimum 0,0 dan hari Minggu selalu 0 potong.

![Evaluasi Baseline vs Forecasting Test](../reports/figures/08_evaluasi_baseline_vs_forecasting_test.png)
