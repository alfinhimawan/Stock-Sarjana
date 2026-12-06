# W1 - Analisis Masalah UMKM, Peran Data, dan Pertanyaan Bisnis

| Keterangan | Detail |
| :--- | :--- |
| Tim Capstone | A26-CS281 (StokSarjana) |
| Mitra UMKM | Koperasi Konsumen Mahasiswa Universitas Negeri Yogyakarta (Kopma UNY) - Divisi Ayam Geprek Sarjana (AGS) |
| PIC Deliverable W1 | Muhamad Anggara Ramadhan (DS318B6Y1913 - Data Science Specialist) |
| Pendamping Data Science | Afzaal Mawla Syamsher Ulhaq (DS015B6Y0067) |

---

## 1. Gambaran Bisnis dan Alur Operasional Saat Ini

Ayam Geprek Sarjana (AGS) merupakan unit bisnis makanan dan minuman milik Kopma UNY yang beroperasi di kawasan kampus UNY sejak Mei 2019, hasil rebranding dari Garden Cafe. Menu utama yang ditawarkan berupa ayam geprek dengan berbagai pilihan saus dan sambal, dan sambal bawang menjadi varian yang paling laris menurut pengelola. Mengingat sebagian besar pembelinya adalah mahasiswa, AGS menetapkan harga menu yang terjangkau dan menyediakan *free refill* nasi, dan ke depan pengelola juga berencana memperluas layanan ke pasar B2B serta katering untuk kepanitiaan dan unit kampus.

Untuk memahami kondisi AGS lebih jauh, wawancara dengan pengelola AGS dilaksanakan pada 27 Oktober 2026, yaitu Ahmad Sakti Wibowo selaku Asisten Bidang Usaha / PJ AGS dan Pasha selaku Ketua Bidang Usaha Kopma UNY, yang kemudian dilengkapi dengan konfirmasi SOP order, SOP *warmer*, dan alur *leftover* (LO) pada 3 Desember 2026. Berdasarkan kedua keterangan tersebut, alur pencatatan stok ayam dan pengadaan ayam di AGS saat ini terlihat masih cukup panjang dan terpisah antarbagian.

Dari wawancara tersebut diketahui bahwa pencatatan stok ayam di dapur masih dilakukan secara manual, yaitu stok awal, ayam masuk, dan ayam keluar untuk Shift 1 serta Shift 2 dituliskan di kertas oleh staf sambil memasak dan melayani pembeli. Setelah outlet tutup, hasil stock opname (SO) dilaporkan staf dapur kepada koordinator, lalu angka stok ayam dari kertas dapur disalin ulang ke Google Sheets atau Excel agar selisih antara catatan buku dapur dan hasil stock opname fisik ayam dapat dilihat, beserta perkiraan jumlah persediaan ayam yang masih tersimpan.

Berbeda dengan pencatatan stok ayam yang masih manual, pengadaan bahan baku ayam sudah diatur melalui SOP order yang didasarkan pada sisa stok ayam pukul 16.00 WIB pada akhir Shift 1, yaitu sisa stok ayam diperiksa oleh staf dapur (*cook*) lalu dilaporkan kepada Koordinator Pengadaan AGS untuk memesan ayam ke Pemasok Utama Ayam dengan sistem H+1, sehingga kiriman ayam datang pada keesokan hari pukul 10.00-12.00 WIB, sedangkan pembayaran nota pembelian ayam ke kasir pusat dikumpulkan setiap hari Rabu. Aturan pemesanan tersebut memakai satuan ekor, dengan jumlah pesanan ayam yang menyesuaikan sisa stok ayam, yaitu sisa di atas 45 ekor tidak memesan, sisa 35-44 ekor memesan 20 ekor, sisa 25-34 ekor memesan 30 ekor, dan sisa di bawah 25 ekor memesan 40 ekor.

Meskipun SOP order tersebut memudahkan pengambilan keputusan, aturannya tetap, hanya menghitung total ekor ayam tanpa membedakan enam potongan ayam, dan belum menggunakan data histori pemakaian ayam. Oleh karena itu, belanja ayam masih sering berlebih hingga rasio pembelian ayam terhadap omzet berada di sekitar 70%, padahal menurut AGS angka yang sehat ada di kisaran 40-60%.

Di luar pengelolaan ayam mentah, staf dapur juga menjalankan SOP *warmer* untuk ayam matang di etalase, yaitu minimal 20 potong ayam matang pada pukul 09.00-11.00 WIB, minimal 30 potong pada 11.00-14.00 WIB, dan minimal 20 potong pada 14.00-17.00 WIB, sedangkan mulai pukul 19.30 WIB hingga tutup pukul 20.00 WIB outlet hanya melayani *takeaway*. Setelah tutup, sisa ayam mentah disimpan oleh staf dapur di *freezer* agar aman melewati hari libur, sedangkan sisa ayam matang disimpan di kulkas sebagai *leftover* (LO) untuk dipakai pada keesokan hari apabila outlet buka, atau dibuang apabila besok libur. Mengingat cakupan tersebut, pada tahap MVP StokSarjana difokuskan pada pengendalian stok ayam per potongan dan per shift serta rekomendasi belanja ayam ke pemasok, sehingga pemantauan isi *warmer* ayam matang per jam belum masuk dalam cakupan.

---

## 2. Akar Masalah Prioritas dan Dampaknya

Berdasarkan prioritas pertama dari pihak UMKM, pengendalian stok ayam dan pembelian bahan baku ayam dipilih sebagai fokus MVP StokSarjana, dengan empat aspek masalah yang dijabarkan pada tabel berikut.

| Aspek Masalah | Kondisi Faktual di AGS | Dampak Bisnis dan Operasional |
| :--- | :--- | :--- |
| Belanja melebihi kebutuhan (*overstock*) | Menurut pengelola AGS saat wawancara, rasio pembelian ayam terhadap omzet mencapai sekitar 70%, padahal batas sehat yang mereka harapkan 40%-60%. Angka 70% ini berasal dari perkiraan UMKM, bukan hitungan dari data kasir pada paket ini. | Pengelola menyampaikan bahwa margin keuntungan menipis. Karena besaran margin dalam rupiah atau persen tidak disebutkan saat wawancara, kami mencatat dampak ini sebagai keterangan kualitatif UMKM. |
| Ketidakcocokan catatan dapur, stok fisik, dan kasir | Pengelola mencontohkan bahwa catatan kertas dapur bisa mencatat ayam keluar sebanyak 10 potong, sementara kasir mencatat 8 atau 11 potong ayam. Audit kami pada data November 2026 juga menemukan outlier tulis tangan (+171 potong ayam pada 3 Nov) serta bug rumus spreadsheet (+72 potong ayam pada 26-28 Nov). | Karena staf dapur, koordinator, dan kasir menyimpan catatan stok ayam di berkas yang terpisah, selisih antarcatatan stok ayam tidak bisa segera terlihat setiap hari pada satu tempat. |
| Beban administrasi dan antrean layanan | Koordinator harus menyalin ulang catatan kertas stok ayam ke spreadsheet, sedangkan fitur HPP dan pembelian di D'Retail belum dipakai karena keterbatasan SDM untuk menginput transaksi satu per satu. | Pengelola menyebut waktu kerja staf dapur tersita untuk rekap stok ayam sehingga pengisian ulang (*refill*) ayam di *warmer* bisa terlambat saat jam ramai. Karena wawancara tidak mencatat durasi keterlambatan atau jumlah pembeli yang batal, dampak ini kami catat sebagai temuan kualitatif. |
| Naik-turunnya permintaan antarhari dan antarperiode | Permintaan ayam berubah mengikuti hari dalam seminggu, kalender akademik UNY (saat PKKMB fakultas omzet mencapai Rp4-5 juta/hari dibandingkan hari biasa Rp2-3 juta/hari dan masa libur semester), serta kebijakan penutupan gerbang kampus tahun 2026. | Jika koordinator hanya mengandalkan rata-rata sederhana atau aturan statis, pesanan ayam mudah meleset menjadi kelebihan stok ayam saat sepi atau kekurangan stok ayam saat ramai. |

---

## 3. Peran Data Science dalam Solusi StokSarjana

StokSarjana dibangun dengan arsitektur client-server yang terbagi menjadi tiga bagian, yaitu front-end (React), back-end (Express dan PostgreSQL Neon), dan layanan AI (FastAPI). Hasil kerja tim Data Science, yaitu dataset pemakaian ayam harian, safety stock, dan baseline, menjadi masukan bagi layanan AI dan back-end tersebut, dan pada tahap awal sistem tim Data Science mengerjakan empat bagian utama berikut.

Pertama, ekspor kasir D'Retail dan laporan stok ayam dapur diolah menjadi dataset pemakaian ayam harian yang bersih (W2 dan W4). Tantangan utama dalam tahap ini terletak pada perbedaan satuan antara rupiah dan potong ayam, yaitu ekspor D'Retail hanya berupa Laporan Summary Sales harian dalam rupiah (`Omset` dan `Average Sales`), sedangkan laporan dapur menyimpan catatan fisik enam potongan ayam khusus untuk November 2026. Oleh karena itu, kalibrasi dilakukan untuk mengubah omzet harian menjadi estimasi potong ayam dengan memakai data aktual November 2026 sebagai acuan, membersihkan anomali pencatatan stok ayam, lalu menyerahkan dataset pemakaian ayam harian dalam format CSV dan skema PostgreSQL agar dapat dipakai oleh tim lain.

Kedua, *feature engineering* kalender akademik UNY (PKKMB, kuliah aktif, Ramadhan/Lebaran, dan libur semester) serta penanda periode pasca-penutupan gerbang kampus disusun pada tahap ini untuk menjelaskan pola pemakaian ayam (W3). Selain itu, fitur *lag* dan *rolling* pemakaian ayam juga ditambahkan dengan pergeseran waktu yang ketat agar bebas dari *data leakage*, yakni kondisi ketika model mengintip informasi pemakaian ayam pada hari yang sedang diprediksi atau hari sesudahnya. Sebagai tolok ukur objektif bagi tim Next-Gen AI saat melatih Random Forest dan LSTM (W5), *baseline* rata-rata pemakaian ayam per hari dalam seminggu disiapkan.

Ketiga, batas stok minimum (*safety stock*) dan batas kesiapan Shift 1 (W3) dihitung dari sebaran pemakaian fisik ayam November 2026, baik untuk total maupun keenam potongan (`Dada Tulang`, `Paha Atas`, `Paha Bawah`, `Sayap`, `Menthok`, `Dada Lembut`). Perhitungan ini memakai *service level* 95% dan *lead time* H+1 (1 hari) sesuai konfirmasi operasional 3 Desember 2026, ketika staf dapur dan Koordinator Pengadaan AGS mengecek stok ayam mulai pukul 16.00 WIB dan ayam dari Pemasok Utama Ayam tiba pada keesokan hari pukul 10.00-12.00 WIB. Nilai *safety stock* tersebut menjadi ambang peringatan stok ayam di aplikasi web (W10) sekaligus masukan rumus rekomendasi jumlah beli ayam (W11).

Keempat, dasbor pemantauan dan simulasi bisnis berbasis Streamlit dibangun pada tahap ini (T3), dan melalui dasbor tersebut tren permintaan ayam dapat dilihat, hasil audit stock opname dapat diperiksa, serta kebutuhan belanja ayam harian dapat disimulasikan oleh manajemen Kopma UNY dan koordinator AGS.

---

## 4. Pertanyaan Bisnis (PB1 - PB4)

Empat pertanyaan bisnis dirumuskan berdasarkan keputusan operasional koordinator AGS, yaitu berapa banyak ayam yang perlu dipesan, kapan stok ayam harus paling siap, dan validasi pencatatan stok apa yang perlu dipasang di aplikasi, dengan masing-masing pertanyaan dilengkapi sumber data, ukuran jawaban, dan keputusan yang dibantu.

| Kode | Pertanyaan Bisnis | Sumber Data Utama | Metrik / Output Jawaban | Keputusan yang Dibantu |
| :--- | :--- | :--- | :--- | :--- |
| **PB1** | Berapa rata-rata kebutuhan ayam harian AGS pada tahun 2026, dan apakah masih sama dengan kebutuhan ayam harian AGS pada tahun 2024 dan 2025? | Laporan Summary Sales 2024-2026 (861 hari buka) dan stok fisik Nov 2026 | Rata-rata pemakaian ayam per hari buka tiap tahun, perubahan persentase antartahun, serta catatan perubahan hari operasional 2026 (tutup Sabtu dan hari tutup non-Minggu). | Koordinator menyesuaikan patokan pesanan ayam harian mengikuti kondisi permintaan terbaru, bukan memakai kebiasaan tahun sebelumnya. |
| **PB2** | Pada hari dan shift apa kebutuhan ayam harian AGS paling banyak dan paling sedikit, dan berapa rata-rata kebutuhan ayam harian AGS saat PKKMB, libur semester, dan Ramadhan dibandingkan saat kuliah aktif? | Laporan Summary Sales 2024-2026, 6 PDF stok Nov 2026, dan Kalender Akademik UNY | Rata-rata pemakaian ayam Senin-Sabtu, porsi Shift 1 dan Shift 2, serta rata-rata, median, sebaran, dan faktor skala kebutuhan tiap periode akademik terhadap kuliah aktif. | Koordinator mengatur jumlah stok ayam yang harus siap sebelum Shift 1, menyesuaikan pesanan menjelang hari sibuk, dan mengubah patokan stok saat periode kampus berganti. |
| **PB3** | Seberapa sering catatan stok ayam di buku dapur tidak cocok dengan hasil stock opname pada November 2026, dan di bagian pencatatan mana selisih stok itu paling sering terjadi? | 6 PDF stok Nov 2026 (kolom Fisik SO, Selisih, dan catatan keluar per shift) | Jumlah hari yang memiliki selisih SO ayam, besar selisih bersih dan absolut, sebaran selisih per bagian pencatatan, serta sumber kesalahan utamanya. | Tim pengembang merancang aturan validasi yang wajib ada pada fitur pencatatan stok dan stock opname di aplikasi (W9-W10). |
| **PB4** | Berapa safety stock dan batas stok pagi tiap potongan ayam di AGS, dan seberapa besar sisa stok ayam malam hari selama November 2026 dibandingkan batas tersebut? | 6 PDF stok Nov 2026, `Data Pembelian Ayam.xlsx`, dan SOP order AGS (konfirmasi 3 Des 2026) | *Safety stock* dan ROP pagi total serta per enam potongan (*service level* 95%, *lead time* H+1), rata-rata sisa stok ayam malam, serta perbandingan terhadap SOP order berbasis ekor. | Tim menetapkan ambang peringatan stok ayam minimum (W10) dan rumus rekomendasi jumlah beli ayam (W11). |

Perlu dicatat bahwa data kasir yang diterima berupa Summary Sales harian dalam rupiah, bukan penjualan per menu (*Sales by Item*), sehingga PB3 hanya membandingkan catatan buku dapur stok ayam dengan hasil stock opname fisik ayam, dan perbandingan terhadap jumlah porsi ayam di kasir baru dapat dilakukan apabila ekspor *Sales by Item* telah tersedia. Sementara itu, komposisi pemakaian enam potongan ayam beserta kesesuaiannya terhadap pola kiriman ayam pemasok dibahas sebagai temuan pendukung di Laporan W3 yang menjadi dasar rincian per potongan pada PB4, sedangkan evaluasi *baseline* dan uji pengaruh fitur kalender terhadap pemakaian ayam untuk tim Next-Gen AI ditempatkan terpisah pada Bagian 3 Laporan W3 karena berada di ranah Side Quest DS, bukan bagian dari pertanyaan bisnis.
