# W1 - Analisis Masalah UMKM, Peran Data, dan Pertanyaan Bisnis

Tim Capstone: `A26-CS281` (StokSarjana)
Mitra UMKM: Koperasi Konsumen Mahasiswa Universitas Negeri Yogyakarta (Kopma UNY) - Divisi Ayam Geprek Sarjana (AGS)
PIC Deliverable W1: Muhamad Anggara Ramadhan (`DS318B6Y1913` - Data Science Specialist)
Pendamping Data Science: Afzaal Mawla Syamsher Ulhaq (`DS015B6Y0067`)

---

## 1. Gambaran Bisnis dan Alur Operasional Saat Ini

Ayam Geprek Sarjana (AGS) adalah unit usaha kuliner milik Kopma UNY yang beroperasi di kawasan kampus UNY sejak Mei 2019 sebagai hasil pembaruan dari Garden Cafe. Menu utamanya berupa ayam crispy geprek dengan pilihan saus dan sambal, dengan sambal bawang sebagai varian paling laris menurut pengelola. Karena sebagian besar pembelinya mahasiswa, AGS memasang harga terjangkau dan menyediakan *free refill* nasi. Ke depan, pengelola juga berencana memperluas layanan ke pasar B2B serta katering untuk kepanitiaan dan unit kampus.

Kami mewawancarai pengelola AGS pada 27 Oktober 2026, yaitu Ahmad Sakti Wibowo selaku Asisten Bidang Usaha / PJ AGS dan Pasha selaku Ketua Bidang Usaha Kopma UNY, lalu melengkapinya dengan konfirmasi SOP operasional pada 3 Desember 2026. Dari kedua keterangan itu, alur pencatatan stok dan pengadaan ayam di AGS saat ini berjalan cukup panjang dan masih terpisah antarbagian.

Di dapur, staf menuliskan stok awal, ayam masuk, dan ayam keluar untuk Shift 1 serta Shift 2 di kertas sambil memasak dan melayani pembeli. Begitu outlet tutup, staf dapur melaporkan hasil stock opname (SO) kepada koordinator, lalu koordinator menyalin ulang angka dari kertas ke Google Sheets atau Excel agar bisa melihat selisih stok dan perkiraan nilai persediaan.

Untuk pengadaan bahan baku, AGS sudah memiliki SOP order berbasis sisa stok pukul 16.00 WIB pada akhir Shift 1. Staf dapur (*cook*) memeriksa sisa stok, kemudian melapor kepada Koordinator Pengadaan AGS untuk memesan ayam ke Pemasok Utama Ayam dengan sistem H+1 sehingga kiriman datang besok pukul 10.00-12.00 WIB, sedangkan pembayaran nota ke kasir pusat dikumpulkan setiap hari Rabu. Aturan pemesanan itu memakai satuan ekor: sisa di atas 45 ekor tidak memesan, 35-44 ekor memesan 20 ekor, 25-34 ekor memesan 30 ekor, dan di bawah 25 ekor memesan 40 ekor.

Meski SOP tersebut memberi patokan cepat, aturannya bersifat tetap, hanya menghitung total ekor tanpa membedakan enam potongan ayam, dan belum memakai data histori pemakaian. Pengelola menyampaikan bahwa belanja bahan baku masih sering berlebih hingga rasio pembelian terhadap omzet mencapai sekitar 70%, padahal kisaran yang mereka nilai sehat berada pada 40-60%.

Di luar pengelolaan ayam mentah, staf dapur juga menjalankan SOP *warmer* untuk ayam matang di etalase: minimal 20 potong pada pukul 09.00-11.00 WIB, minimal 30 potong pada 11.00-14.00 WIB, dan minimal 20 potong pada 14.00-17.00 WIB. Mulai pukul 19.30 WIB hingga tutup pukul 20.00 WIB, outlet hanya melayani *takeaway*. Setelah tutup, staf dapur menyimpan sisa ayam mentah di *freezer* agar aman melewati hari libur, sedangkan sisa ayam matang disimpan di kulkas sebagai *leftover* (LO) untuk dipakai besok apabila outlet buka, atau dibuang apabila besok libur. Pada tahap MVP, kami memfokuskan StokSarjana pada pengendalian stok ayam per potongan dan per shift serta rekomendasi belanja ke pemasok, sehingga pemantauan isi *warmer* per jam belum masuk cakupan.

---

## 2. Akar Masalah Prioritas dan Dampaknya

Mengikuti prioritas pertama dari pihak UMKM, kami memilih pengendalian stok dan pembukuan pembelian ayam sebagai fokus MVP StokSarjana.

| Aspek Masalah | Kondisi Faktual di AGS | Dampak Bisnis dan Operasional |
| :--- | :--- | :--- |
| Belanja melebihi kebutuhan (*overstock*) | Menurut pengelola AGS saat wawancara, rasio pembelian bahan baku terhadap omzet mencapai sekitar 70%, padahal batas sehat yang mereka harapkan 40%-60%. Angka 70% ini berasal dari perkiraan UMKM, bukan hitungan dari data kasir pada paket ini. | Pengelola menyampaikan bahwa margin keuntungan menipis. Karena besaran margin dalam rupiah atau persen tidak disebutkan saat wawancara, kami mencatat dampak ini sebagai keterangan kualitatif UMKM. |
| Ketidakcocokan catatan dapur, stok fisik, dan kasir | Pengelola mencontohkan bahwa catatan kertas dapur bisa menulis keluar 10 potong, sementara kasir mencatat 8 atau 11 potong. Audit kami pada data November 2026 juga menemukan outlier tulis tangan (+171 potong pada 3 Nov) serta bug rumus spreadsheet (+72 potong pada 26-28 Nov). | Karena staf dapur, koordinator, dan kasir menyimpan catatan di berkas yang terpisah, selisih antarcatatan tidak bisa segera terlihat setiap hari pada satu tempat. |
| Beban administrasi dan antrean layanan | Koordinator harus menyalin ulang catatan kertas ke spreadsheet, sedangkan fitur HPP dan pembelian di D'Retail belum dipakai karena keterbatasan kesiapan SDM untuk menginput transaksi satu per satu. | Pengelola menyebut waktu kerja staf dapur tersita untuk rekap sehingga pengisian ulang (*refill*) ayam di *warmer* bisa terlambat saat jam ramai. Karena wawancara tidak mencatat durasi keterlambatan atau jumlah pembeli yang batal, dampak ini kami catat sebagai temuan kualitatif. |
| Naik-turunnya permintaan antarhari dan antarperiode | Permintaan berubah mengikuti hari dalam seminggu, kalender akademik UNY (saat PKKMB fakultas omzet mencapai Rp4-5 juta/hari dibandingkan hari biasa Rp2-3 juta/hari dan masa libur semester), serta kebijakan penutupan gerbang kampus tahun 2026. | Jika koordinator hanya mengandalkan rata-rata sederhana atau aturan statis, pesanan mudah meleset menjadi kelebihan stok saat sepi atau kekurangan stok saat ramai. |

---

## 3. Peran Data Science dalam Solusi StokSarjana

Di dalam arsitektur StokSarjana, hasil olahan modul Data Science diteruskan ke layanan Next-Gen AI (FastAPI), lalu dipakai oleh aplikasi Full-Stack (React, Express, dan PostgreSQL Neon). Kami mengerjakan empat bagian utama pada tahap awal sistem.

Pertama, kami mengolah ekspor kasir D'Retail dan laporan stok dapur menjadi dataset pemakaian ayam harian yang bersih (W2 dan W4). Tantangannya terletak pada perbedaan satuan: ekspor D'Retail hanya berupa Laporan Summary Sales harian dalam rupiah (`Omset` dan `Average Sales`), sedangkan laporan dapur menyimpan catatan fisik enam potongan ayam khusus untuk November 2026. Kami melakukan kalibrasi untuk mengubah omzet harian menjadi estimasi potong ayam memakai data aktual November 2026 sebagai acuan, membersihkan anomali pencatatan, lalu menyerahkan dataset dalam format CSV dan skema PostgreSQL agar siap dipakai tim lain.

Kedua, kami menyusun *feature engineering* kalender akademik UNY (PKKMB, kuliah aktif, Ramadhan/Lebaran, dan libur semester) serta penanda rezim pasca-penutupan gerbang kampus (W3). Kami juga menambahkan fitur *lag* dan *rolling* dengan pergeseran waktu yang disiplin agar bebas dari *data leakage*, yakni kondisi ketika model mengintip informasi hari yang sedang diprediksi atau hari sesudahnya. Sebagai tolok ukur objektif bagi tim Next-Gen AI saat melatih Random Forest dan LSTM (W5), kami menyiapkan *baseline* rata-rata per hari dalam seminggu.

Ketiga, kami menghitung batas stok minimum (*safety stock*) dan batas kesiapan Shift 1 (W3) dari sebaran pemakaian fisik November 2026, baik untuk total maupun keenam potongan (`Dada Tulang`, `Paha Atas`, `Paha Bawah`, `Sayap`, `Menthok`, `Dada Lembut`). Perhitungan ini memakai *service level* 95% dan *lead time* H+1 (1 hari) sesuai konfirmasi operasional 3 Desember 2026, ketika staf dapur dan Koordinator Pengadaan AGS mengecek stok mulai pukul 16.00 WIB dan ayam dari Pemasok Utama Ayam tiba besok pukul 10.00-12.00 WIB. Nilai *safety stock* menjadi ambang peringatan stok di aplikasi web (W10) sekaligus masukan rumus rekomendasi jumlah beli (W11).

Keempat, kami membangun dasbor pemantauan dan simulasi bisnis berbasis Streamlit (T3). Lewat dasbor ini, manajemen Kopma UNY dan koordinator AGS dapat melihat tren permintaan, memeriksa hasil audit stock opname, serta mensimulasikan kebutuhan belanja harian.

---

## 4. Pertanyaan Bisnis (PB1 - PB4)

Kami merumuskan empat pertanyaan bisnis yang terhubung ke keputusan operasional koordinator AGS, yaitu berapa banyak ayam yang perlu dipesan, kapan stok harus paling siap, dan validasi apa yang perlu dipasang di aplikasi. Setiap pertanyaan memiliki sumber data, ukuran jawaban, dan keputusan yang dibantu.

| Kode | Pertanyaan Bisnis | Sumber Data Utama | Metrik / Output Jawaban | Keputusan yang Dibantu |
| :--- | :--- | :--- | :--- | :--- |
| **PB1** | Berapa rata-rata kebutuhan ayam harian AGS pada tahun 2026, dan apakah masih sama dengan kebutuhan ayam harian AGS pada tahun 2024 dan 2025? | Laporan Summary Sales 2024-2026 (861 hari buka) dan stok fisik Nov 2026 | Rata-rata pemakaian per hari buka tiap tahun, perubahan persentase antartahun, serta catatan perubahan hari operasional 2026 (tutup Sabtu dan hari tutup non-Minggu). | Koordinator menyesuaikan patokan pesanan harian mengikuti kondisi permintaan terbaru, bukan memakai kebiasaan tahun sebelumnya. |
| **PB2** | Pada hari dan shift apa kebutuhan ayam harian AGS paling banyak dan paling sedikit, dan berapa rata-rata kebutuhan ayam harian AGS saat PKKMB, libur semester, dan Ramadhan dibandingkan saat kuliah aktif? | Laporan Summary Sales 2024-2026, 6 PDF stok Nov 2026, dan Kalender Akademik UNY resmi | Rata-rata pemakaian Senin-Sabtu, porsi Shift 1 dan Shift 2, serta rata-rata, median, sebaran, dan faktor skala kebutuhan tiap periode akademik terhadap kuliah aktif. | Koordinator mengatur jumlah stok yang harus siap sebelum Shift 1, menyesuaikan pesanan menjelang hari sibuk, dan mengubah patokan stok saat periode kampus berganti. |
| **PB3** | Seberapa sering catatan stok ayam di buku dapur tidak cocok dengan hasil stock opname pada November 2026, dan di bagian pencatatan mana selisih stok itu paling sering terjadi? | 6 PDF stok Nov 2026 (kolom Fisik SO, Selisih, dan catatan keluar per shift) | Jumlah hari yang memiliki selisih SO, besar selisih bersih dan absolut, sebaran selisih per bagian pencatatan, serta sumber kesalahan utamanya. | Tim pengembang merancang aturan validasi yang wajib ada pada fitur pencatatan stok dan stock opname di aplikasi (W9-W10). |
| **PB4** | Berapa safety stock dan batas stok pagi tiap potongan ayam di AGS, dan seberapa besar sisa stok ayam malam hari selama November 2026 dibandingkan batas tersebut? | 6 PDF stok Nov 2026, `Data Pembelian Ayam.xlsx`, dan SOP order AGS (konfirmasi 3 Des 2026) | *Safety stock* dan ROP pagi total serta per enam potongan (*service level* 95%, *lead time* H+1), rata-rata sisa stok malam, serta perbandingan terhadap SOP order berbasis ekor. | Tim menetapkan ambang peringatan stok minimum (W10) dan rumus rekomendasi jumlah beli (W11). |

Data kasir yang kami terima berupa Summary Sales harian dalam rupiah, bukan penjualan per menu (*Sales by Item*), sehingga PB3 hanya membandingkan catatan buku dapur dengan hasil stock opname fisik; perbandingan terhadap jumlah porsi di kasir baru bisa dilakukan bila ekspor *Sales by Item* tersedia. Komposisi pemakaian enam potongan ayam beserta kesesuaiannya terhadap pola kiriman pemasok kami bahas sebagai temuan pendukung di Laporan W3 yang menjadi dasar rincian per potongan pada PB4. Evaluasi *baseline* dan uji pengaruh fitur kalender untuk tim Next-Gen AI juga kami tempatkan terpisah pada Bagian 3 Laporan W3 karena berada di ranah Side Quest DS, bukan bagian dari pertanyaan bisnis.
