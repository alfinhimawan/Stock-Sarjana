# web-client — StokSarjana

Aplikasi web frontend responsif (**React + Vite + Tailwind CSS + shadcn/ui + Recharts + Axios**) untuk koordinator Ayam Geprek Sarjana (Kopma UNY). Hanya berkomunikasi ke `core-api` (`/api/v1`) dan tidak menyimpan kunci AI apa pun.

## Fitur & Halaman

1. **Login** (`/login`) — Autentikasi koordinator dengan validasi dan toggle tampilkan kata sandi.
2. **Dashboard & Sisa Stok** (`/dashboard`) — Ringkasan KPI stok, peringatan stok di bawah batas minimum, dan riwayat mutasi dengan filter tipe & tanggal.
3. **Catat Stok Masuk** (`/stok-masuk`) — Unggah/tarik foto nota (Scan Nota AI) + formulir konfirmasi manual & riwayat pembelian.
4. **Catat Stok Keluar** (`/stok-keluar`) — Input pemakaian dapur per shift dengan validasi real-time terhadap sisa stok tersedia.
5. **Stock Opname** (`/stock-opname`) — Pencocokan stok sistem vs hasil hitung fisik otomatis (`Balance` / `Tidak Balance`) beserta riwayat.
6. **Rekomendasi Jumlah Beli** (`/rekomendasi-beli`) — Kartu rekomendasi beli + rumus transparan, grafik Aktual vs Prediksi AI, serta Ringkasan Stok Mingguan.
7. **Bandingkan Kasir** (`/bandingkan-kasir`) — Unggah file ekspor Sales by Item D'Retail, grafik perbandingan 7 hari, dan tabel selisih harian.
8. **Dasbor Analisis** (`/dasbor-analisis`) — Visualisasi pola pemakaian harian (Masa Kuliah vs Libur) dengan filter rentang tanggal.
9. **Pengaturan Stok** (`/pengaturan-stok`) — Kelola stok awal, batas stok minimum (safety stock), reset ke rekomendasi Data Science, dan info akun.

## Menjalankan Secara Lokal

```bash
cp .env.example .env
npm install
npm run dev
```

Aplikasi berjalan di `http://localhost:5173`. Apabila `core-api` belum aktif, tampilan tetap dapat dicoba secara penuh dalam mode pratinjau interaktif lokal (gunakan akun `koordinator@ags.uny.ac.id` dengan kata sandi apa saja minimal 4 karakter, atau ketik `salah` untuk menguji pesan error login).

## Perintah Penting

```bash
npm run lint    # Cek kualitas kode dengan ESLint
npm run build   # Build produksi (output di dist/)
npm run preview # Pratinjau hasil build produksi
```
