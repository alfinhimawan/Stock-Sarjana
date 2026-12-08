# 🖥️ StokSarjana Web Client (`ai-fullstack/web-client`)

[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Recharts](https://img.shields.io/badge/Recharts-Charts-22B5BF?style=for-the-badge)](https://recharts.org/)
[![Vercel](https://img.shields.io/badge/Vercel-Live-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://stock-sarjana.vercel.app)

> **Frontend Aplikasi Web:** _Antarmuka Operasional Koordinator Ayam Geprek Sarjana (AGS)_  
> Proyek Capstone Tim **A26-CS281** — Program **Asah led by Dicoding**

---

## 📑 Daftar Isi

- [Tentang Aplikasi](#-tentang-aplikasi)
- [Tautan Live](#-tautan-live)
- [Daftar Halaman & Fitur](#-daftar-halaman--fitur)
- [Struktur Direktori](#-struktur-direktori)
- [Integrasi API & Manajemen State](#-integrasi-api--manajemen-state)
- [Teknologi yang Digunakan](#-teknologi-yang-digunakan)
- [Panduan Instalasi & Menjalankan Lokal](#-panduan-instalasi--menjalankan-lokal)
  - [Prasyarat](#prasyarat)
  - [Langkah Instalasi](#langkah-instalasi)
  - [Konfigurasi Environment](#konfigurasi-environment)
  - [Skrip NPM](#skrip-npm)
- [Deploy ke Vercel](#-deploy-ke-vercel)
- [Tim Developer](#-tim-developer)

---

## 📖 Tentang Aplikasi

**StokSarjana Web Client** adalah aplikasi web responsif (*mobile-first* & desktop) yang digunakan koordinator **Ayam Geprek Sarjana (AGS)** untuk memantau sisa stok 6 potongan ayam, mencatat stok masuk/keluar harian, melakukan *stock opname*, melihat rekomendasi jumlah beli berbasis AI, serta mengakses dasbor analisis pemakaian.

Aplikasi ini berkomunikasi secara eksklusif ke **`core-api` (`/api/v1`)** menggunakan JWT Bearer token dan tidak menyimpan kunci API AI maupun kredensial database apa pun di sisi klien.

---

## 🌐 Tautan Live

- **Aplikasi Web Produksi:** [https://stock-sarjana.vercel.app](https://stock-sarjana.vercel.app)
- **Backend API Terhubung:** [https://stock-sarjana-api.vercel.app/api/v1/docs](https://stock-sarjana-api.vercel.app/api/v1/docs)
- **Dasbor Analitik Streamlit:** [https://stoksarjana-analytics.streamlit.app](https://stoksarjana-analytics.streamlit.app)

---

## ✨ Daftar Halaman & Fitur

| # | Halaman | Rute | Fitur Utama |
| :-: | :------ | :--- | :---------- |
| 1 | **Login** | `/login` | Autentikasi koordinator (`POST /auth/login`), validasi input, toggle sandi, dan proteksi rute |
| 2 | **Dashboard & Sisa Stok** | `/dashboard` | KPI sisa stok total, rincian 6 potongan, banner peringatan stok minimum, KPI masuk/keluar hari ini, dan tabel mutasi dengan filter tipe & tanggal |
| 3 | **Catat Stok Masuk** | `/stok-masuk` | *Dropzone* unggah foto nota (`JPG`/`PNG`/`WebP` maks 5 MB) untuk **Scan Nota AI** (`POST /receipts/scan`), formulir konfirmasi manual (`POST /stock-in`), dan riwayat pembelian |
| 4 | **Catat Stok Keluar** | `/stok-keluar` | Pencatatan pemakaian dapur per potongan & per shift (Shift 1 Pagi / Shift 2 Sore) dengan validasi real-time anti-stok negatif (`POST /stock-out`) |
| 5 | **Stock Opname** | `/stock-opname` | Pencocokan stok sistem vs hitung fisik nyata (`Balance` / `Tidak Balance`), distribusi per potongan, dan riwayat batch opname (`POST/GET /opname`) |
| 6 | **Rekomendasi Jumlah Beli** | `/rekomendasi-beli` | Selector horizon 1–7 hari, kartu saran beli + rumus transparan, banner *fallback* 7 hari bila AI offline, grafik Aktual (7H/14H/30H) vs Prediksi AI, dan riwayat rekomendasi |
| 7 | **Dasbor Analisis** | `/dasbor-analisis` | Grafik tren pemakaian langsung dari data historis Neon DB (`1Mgg`, `1Bln`, `3Bln`, `YTD`, `1Thn`), pita periode kuliah/libur, KPI puncak & tren, serta tautan langsung ke **Streamlit** |
| 8 | **Bandingkan Kasir** | `/bandingkan-kasir` | Modul rekonsiliasi pemakaian dapur vs ekspor *Sales by Item* D'Retail (pratinjau & baca CSV lokal, siap integrasi endpoint lanjutan T2) |
| 9 | **Pengaturan Stok** | `/pengaturan-stok` | Pengaturan stok awal (`PUT /stock/opening`), ambang batas minimum (`PATCH /thresholds/total`), reset ke default Data Science (`POST /thresholds/total/reset`), simulasi dampak real-time, dan status koneksi |

---

## 📂 Struktur Direktori

```text
ai-fullstack/web-client/
├── public/
│   ├── favicon.svg
│   └── logo-ags.jpg                  # Logo resmi Ayam Geprek Sarjana
├── src/
│   ├── api/                          # Klien Axios & modul endpoint core-api
│   │   ├── http.client.js            # Axios instance, Bearer JWT interceptor, 401 handler
│   │   ├── auth.api.js               # /auth/login, /auth/me
│   │   ├── stock.api.js              # /items, /stock/balance, /opening, /movements, /usage-history
│   │   ├── stock-in.api.js           # /stock-in, /stock-in/summary
│   │   ├── stock-out.api.js          # /stock-out
│   │   ├── threshold.api.js          # /thresholds, /reset
│   │   ├── opname.api.js             # /opname, /opname/:batchId
│   │   ├── recommendation.api.js     # /recommendations/purchase, /recommendations
│   │   ├── receipt.api.js            # /receipts/scan (multipart, timeout 45s)
│   │   └── dretail.api.js            # Kontrak antarmuka modul T2
│   ├── components/
│   │   ├── feedback/                 # ToastProvider, LoadingState, ErrorState
│   │   ├── layout/                   # AppLayout, SidebarContent, MobileNavDrawer, PageHeader
│   │   └── ui/                       # Alert, Badge, BrandLogo, Button, Card, Input, Select, Table, TimeframeTabs
│   ├── context/
│   │   ├── AuthContext.jsx           # Manajemen sesi JWT & profil koordinator
│   │   └── StockStoreContext.jsx     # Hidrasi data live core-api, sinkronisasi saldo & mutasi
│   ├── hooks/                        # useAsyncAction.js
│   ├── lib/
│   │   ├── analytics.js              # Agregasi grafik live dari GET /stock/usage-history
│   │   ├── format.js                 # Formatter tanggal/waktu WIB, Rupiah, angka Indonesia
│   │   ├── mock-data.js              # Generator data mode pratinjau lokal (localhost offline)
│   │   └── utils.js                  # Helper className (clsx + tailwind-merge)
│   ├── pages/                        # 9 halaman utama aplikasi
│   ├── routes/                       # Konfigurasi React Router & ProtectedRoute
│   ├── styles/                       # Gaya global & token warna Tailwind
│   ├── App.jsx
│   └── main.jsx
├── .env.example
├── .gitignore
├── index.html
├── package.json
├── tailwind.config.js
├── vercel.json                       # Rewrite SPA React Router (/(.*) -> /index.html)
├── vite.config.js
└── README.md
```

---

## 🔗 Integrasi API & Manajemen State

- **`AuthContext.jsx`:** mengelola penyimpanan token JWT, validasi sesi melalui `GET /auth/me`, auto-logout ketika menerima `401`, dan menampilkan error jaringan/CORS secara eksplisit saat terhubung ke server produksi.
- **`StockStoreContext.jsx`:** saat login dengan JWT asli, otomatis menghidrasi seluruh data operasional dari `core-api` (`/items`, `/stock/balance`, `/stock/opening`, `/thresholds`, `/stock/movements`, `/opname`, `/recommendations`, `/recommendations/purchase`, dan `/stock/usage-history`) serta menjaga saldo tetap sinkron dengan server setelah setiap transaksi.

---

## 💻 Teknologi yang Digunakan

- **Core UI & Routing:** React 18 (`react`, `react-dom`), React Router DOM 6 (`react-router-dom`), Vite 6 (`vite`, `@vitejs/plugin-react`)
- **Styling & Ikon:** Tailwind CSS 3.4 (`tailwindcss`, `postcss`, `autoprefixer`), `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`
- **Visualisasi & HTTP Client:** Recharts 2 (`recharts`), Axios (`axios`)
- **Kualitas Kode & Deploy:** ESLint 9 (`@eslint/js`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `globals`), Prettier 3, Vercel

---

## 🛠️ Panduan Instalasi & Menjalankan Lokal

### Prasyarat

- **Node.js 22 LTS** (atau ≥ 20) dan **npm**

### Langkah Instalasi

```bash
cd ai-fullstack/web-client
npm install
cp .env.example .env
npm run dev
```

Aplikasi berjalan di `http://localhost:5173`.

### Konfigurasi Environment

| Variabel | Contoh Nilai | Keterangan |
| :------- | :----------- | :--------- |
| `VITE_API_BASE_URL` | `https://stock-sarjana-api.vercel.app/api/v1` | URL base `core-api` (gunakan `http://localhost:3000/api/v1` untuk backend lokal) |
| `VITE_STREAMLIT_DASHBOARD_URL` | `https://stoksarjana-analytics.streamlit.app` | Tautan dasbor analitik Streamlit tim Data Science |

### Skrip NPM

| Skrip | Fungsi |
| :---- | :----- |
| `npm run dev` | Menjalankan dev server Vite dengan HMR |
| `npm run build` | Membangun bundle produksi ke folder `dist/` |
| `npm run preview` | Pratinjau lokal hasil build produksi |
| `npm run lint` | Memeriksa kualitas kode dengan ESLint |
| `npm run lint:fix` | Memperbaiki pelanggaran ESLint otomatis |
| `npm run format` | Merapikan format kode dengan Prettier |

---

## ☁️ Deploy ke Vercel

Proyek ini sudah dilengkapi [`vercel.json`](./vercel.json) dengan aturan *rewrite* SPA (`/(.*)` → `/index.html`) agar *refresh* pada rute React Router mana pun tidak menghasilkan `404`.

- **Root Directory:** `ai-fullstack/web-client`
- **Framework Preset:** `Vite`
- **Environment Variables:** `VITE_API_BASE_URL` dan `VITE_STREAMLIT_DASHBOARD_URL`

---

## 👨‍💻 Tim Developer

| # | Nama | ID | Learning Path | Role |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **Alfin Himawan Santosa** | `fs015b6y0140` | AI Full-Stack Developer | Member |
| 2 | **Naufal Akramziyad Putra Heryadi** | `fs015b6y1342` | AI Full-Stack Developer | Member |
| 3 | **Afzaal Mawla Syamsher Ulhaq** | `ds015b6y0067` | Data Science Specialist | Member |
| 4 | **Muhamad Anggara Ramadhan** | `ds318b6y1913` | Data Science Specialist | Member |
| 5 | **Muhammad Alvito Devanova** | `ae015b6y1089` | Next-Gen AI Engineer | Leader |
| 6 | **Glenferdinza Aghis Asyadda Rayndika Efian** | `ae015b6y0679` | Next-Gen AI Engineer | Member |
