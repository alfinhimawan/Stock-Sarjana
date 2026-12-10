# 🍗 StokSarjana — Sistem Pengendalian Stok & Perencanaan Pembelian Ayam

[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-22_LTS-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.x-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-316192?style=for-the-badge&logo=postgresql&logoColor=white)](https://neon.tech/)
[![FastAPI](https://img.shields.io/badge/FastAPI-Python-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Streamlit](https://img.shields.io/badge/Streamlit-Analytics-FF4B4B?style=for-the-badge&logo=streamlit&logoColor=white)](https://streamlit.io/)

> **Proyek Capstone Tim A26-CS281:** _StokSarjana — Pengendalian Stok dan Pembelian Bahan Baku Ayam Geprek Sarjana (AGS)_  
> Program **Asah led by Dicoding Supported by GoTo**

---

## 📑 Daftar Isi

- [Tentang Proyek](#-tentang-proyek)
- [Tautan Layanan Live](#-tautan-layanan-live)
- [Fitur Utama](#-fitur-utama)
- [Arsitektur Sistem](#-arsitektur-sistem)
- [Peta Monorepo & Ruang Kerja](#-peta-monorepo--ruang-kerja)
- [Teknologi yang Digunakan](#-teknologi-yang-digunakan)
- [Panduan Instalasi & Menjalankan Lokal](#-panduan-instalasi--menjalankan-lokal)
- [Keamanan & Privasi Data](#-keamanan--privasi-data)
- [Tim Developer](#-tim-developer)

---

## 📖 Tentang Proyek

**StokSarjana** adalah sistem berbasis web yang dirancang khusus untuk membantu koordinator **Ayam Geprek Sarjana (AGS)** mengendalikan stok harian 6 potongan ayam resmi (**Dada Tulang, Paha Atas, Paha Bawah, Sayap, Menthok, dan Dada Lembut**), mencegah kehabisan maupun kelebihan belanja, serta menyederhanakan pencatatan pembelian dan pemakaian dapur.

Sistem ini memadukan tiga disiplin secara terpisah (*decoupled*):

- **AI Full-Stack (`ai-fullstack/`):** aplikasi web responsif (`web-client`) dan REST API berlapis (`core-api`) berbasis PostgreSQL Neon dengan validasi anti-stok negatif dan dokumentasi OpenAPI/Swagger.
- **Data Science (`data-science/`):** pembersihan & kalibrasi 1.065 hari data historis pemakaian ayam, perhitungan ambang batas *safety stock* (total `100` potong serta batas per 6 potongan), dan dasbor analisis interaktif Streamlit.
- **Next-Gen AI (`ai-service/`):** layanan FastAPI untuk prediksi kebutuhan pemakaian ayam (*forecasting* 1–7 hari) dan ekstraksi draf nota pembelian bahan baku berbasis Gemini AI.

---

## 🌐 Tautan Layanan Live

| Layanan | URL | Keterangan |
| :------ | :-- | :--------- |
| **Web Client (Frontend)** | [stock-sarjana.vercel.app](https://stock-sarjana.vercel.app) | Aplikasi operasional koordinator (React + Vite) |
| **Core API (Backend)** | [stock-sarjana-api.vercel.app/api/v1](https://stock-sarjana-api.vercel.app/api/v1/health) | REST API Express + PostgreSQL Neon |
| **Core API Swagger Docs** | [stock-sarjana-api.vercel.app/api/v1/docs](https://stock-sarjana-api.vercel.app/api/v1/docs) | Dokumentasi kontrak REST API interaktif |
| **AI Service (HF Spaces)** | [alvitodev-stoksarjana-ai-service.hf.space](https://alvitodev-stoksarjana-ai-service.hf.space/health) | Layanan FastAPI forecasting & scan nota AI ([Swagger Docs](https://alvitodev-stoksarjana-ai-service.hf.space/docs)) |
| **Dasbor Analisis Streamlit** | [stoksarjana-analytics.streamlit.app](https://stoksarjana-analytics.streamlit.app) | Dasbor analitik historis tim Data Science |

---

## ✨ Fitur Utama

- **Autentikasi Koordinator Tunggal (JWT):** login aman berbasis Bearer token + bcrypt tanpa registrasi publik.
- **Pencatatan Stok Masuk & Scan Nota AI:** input manual atau unggah foto nota pembelian (`JPG`/`PNG`/`WebP`, maks 5 MB) yang dipindai menjadi draf otomatis (item non-ayam diabaikan) sebelum dikonfirmasi koordinator.
- **Pencatatan Stok Keluar per Shift Anti-Negatif:** pemakaian dapur Shift 1 (Pagi) dan Shift 2 (Sore) dikunci dengan transaksi database (`SELECT ... FOR UPDATE`) sehingga stok tidak pernah negatif.
- **Saldo Real-Time & Peringatan Stok Minimum:** pemantauan sisa 6 potongan dan total beserta ambang *safety stock* dinamis dari Data Science (dapat disesuaikan maupun di-reset kembali ke default DS).
- **Stock Opname (Audit Fisik):** pencocokan stok sistem vs stok fisik harian (`Balance` / `Tidak Balance`) sebagai catatan audit tanpa mengubah saldo sistem secara otomatis.
- **Rekomendasi Jumlah Beli Harian:** menghitung saran belanja berdasarkan rumus transparan $\max(0,\ \lceil \text{Prediksi} + \text{Safety Stock} - \text{Sisa Stok} \rceil)$ dengan mekanisme *fallback* otomatis rata-rata 7 hari buka jika layanan AI tidak tersedia.
- **Dasbor Analisis Pemakaian:** visualisasi tren pemakaian harian, mingguan, dan bulanan langsung dari data historis Neon DB serta terhubung ke dasbor analitik Streamlit.

---

## 🏛️ Arsitektur Sistem

```text
[ Koordinator AGS ]
         │  HTTPS (Browser)
         ▼
┌──────────────────────────────┐
│  web-client (React + Vite)   │  ──▶  [ Streamlit Analytics Dashboard ]
│  Vercel Static / SPA         │        (stoksarjana-analytics.streamlit.app)
└──────────────┬───────────────┘
               │  REST API (/api/v1) + Bearer JWT
               ▼
┌──────────────────────────────┐        HTTP + X-API-Key
│  core-api (Express MVC)      │ ──────────────────────────▶ ┌─────────────────────────┐
│  Vercel Serverless           │                             │  ai-service (FastAPI)   │
└──────────────┬───────────────┘ ◀────────────────────────── │  Forecast + Gemini OCR  │
               │  SQL (pg Pool)        JSON Predictions/Draft└─────────────────────────┘
               ▼
┌──────────────────────────────┐
│  PostgreSQL (Neon Serverless)│
│  Tabel app_* + Tabel ds_*    │
└──────────────────────────────┘
```

---

## 📂 Peta Monorepo & Ruang Kerja

```text
stoksarjana/
├── ai-fullstack/                 # Ruang kerja AI Full-Stack (lihat ai-fullstack/README.md)
│   ├── core-api/                 # Backend REST API Express + PostgreSQL Neon
│   └── web-client/               # Frontend React + Vite + Tailwind CSS
├── ai-service/                   # Ruang kerja Next-Gen AI (FastAPI forecasting & scan nota)
├── data-science/                 # Ruang kerja Data Science (dataset bersih, SQL, notebook, Streamlit)
│   └── dashboard/                # Aplikasi Streamlit + requirements.txt deploy
├── .github/                      # Workflow CI GitHub Actions & template PR
├── .editorconfig
├── .gitignore
└── README.md
```

Panduan rinci masing-masing ruang kerja:

| Ruang Kerja | Dokumentasi | Fokus |
| :---------- | :---------- | :---- |
| **AI Full-Stack** | [`ai-fullstack/README.md`](./ai-fullstack/README.md) | Ikhtisar integrasi `core-api` ↔ `web-client` |
| **Core API (Backend)** | [`ai-fullstack/core-api/README.md`](./ai-fullstack/core-api/README.md) | Endpoint `/api/v1`, migrasi DB, OpenAPI, & pengujian |
| **Web Client (Frontend)** | [`ai-fullstack/web-client/README.md`](./ai-fullstack/web-client/README.md) | Halaman antarmuka, integrasi API, & build Vite |
| **AI Service** | [`ai-service/README.md`](./ai-service/README.md) | FastAPI forecasting & ekstraksi nota Gemini |
| **Data Science** | [`data-science/README.md`](./data-science/README.md) | Analisis W1–W4, *safety stock*, SQL, & Streamlit |

---

## 💻 Teknologi yang Digunakan

- **Frontend (`ai-fullstack/web-client`):** React 18, React Router DOM 6, Vite 6, Tailwind CSS 3.4 (`postcss`, `autoprefixer`), `class-variance-authority`, `clsx`, `tailwind-merge`, Lucide React, Recharts, Axios
- **Backend (`ai-fullstack/core-api`):** Node.js 22 LTS (CommonJS), Express.js 4, Joi, `jsonwebtoken`, `bcryptjs`, Multer 2, Helmet, CORS, `express-rate-limit`, Axios, `dotenv`, Pino & `pino-http`, OpenAPI 3.0.3 (Swagger UI)
- **Database:** PostgreSQL Serverless (Neon), `pg`, `node-pg-migrate`
- **AI Service (`ai-service`):** Python 3.11 (Docker), FastAPI, Uvicorn, Pydantic (`pydantic-settings`), `python-multipart`, `httpx` (integrasi REST Vision API: Groq, Gemini, Hugging Face), Pillow, NumPy, Pandas, Scikit-learn, Joblib
- **Data Science (`data-science`):** Python, Pandas, NumPy, Scikit-learn, Matplotlib, Seaborn, OpenPyXL, PyPDF, NBFormat, NBClient, IPyKernel, Streamlit ≥ 1.57 (Apache ECharts via `st.echarts_chart`)
- **Pengujian, Linting, & CI/CD:** Jest, Supertest, Pytest, ESLint 9, Prettier, GitHub Actions, Vercel, Streamlit Community Cloud

---

## 🛠️ Panduan Instalasi & Menjalankan Lokal

### 1. Clone Repositori

```bash
git clone https://github.com/alfinhimawan/Stock-Sarjana.git
cd Stock-Sarjana
```

### 2. Jalankan Backend (`ai-fullstack/core-api`)

```bash
cd ai-fullstack/core-api
npm install
cp .env.example .env
# Isi DATABASE_URL dan JWT_SECRET pada .env
npm run db:load-ds && npm run db:migrate && npm run db:seed
npm run dev
```

### 3. Jalankan Frontend (`ai-fullstack/web-client`)

```bash
cd ai-fullstack/web-client
npm install
cp .env.example .env
npm run dev
```

### 4. Jalankan AI Service (`ai-service`) *(Opsional — `core-api` mendukung `AI_SERVICE_MODE=mock`)*

```bash
cd ai-service
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

### 5. Jalankan Dasbor Streamlit (`data-science`)

```bash
pip install -r data-science/dashboard/requirements.txt
streamlit run data-science/dashboard/app.py
```

---

## 🔒 Keamanan & Privasi Data

- Setiap ruang kerja dilengkapi `.gitignore` khusus sehingga kredensial (`.env`, `.streamlit/secrets.toml`), dependensi, hasil build, foto nota asli, dan data mentah mitra UMKM tidak pernah ter-commit ke repositori publik.
- Kunci API Gemini (`GEMINI_API_KEY`) hanya hidup di `ai-service` dan tidak pernah disimpan di `core-api` maupun `web-client`.
- Seluruh query SQL menggunakan *parameterized query* dan riwayat transaksi bersifat *append-only* demi integritas audit stok.

---

## 👨‍💻 Tim Developer

Proyek ini dikembangkan oleh **Tim A26-CS281** pada program **Asah led by Dicoding Supported by GoTo**:

| # | Nama | ID | Learning Path | Role |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **Alfin Himawan Santosa** | `fs015b6y0140` | AI Full-Stack Developer | Member |
| 2 | **Naufal Akramziyad Putra Heryadi** | `fs015b6y1342` | AI Full-Stack Developer | Member |
| 3 | **Afzaal Mawla Syamsher Ulhaq** | `ds015b6y0067` | Data Science Specialist | Member |
| 4 | **Muhamad Anggara Ramadhan** | `ds318b6y1913` | Data Science Specialist | Member |
| 5 | **Muhammad Alvito Devanova** | `ae015b6y1089` | Next-Gen AI Engineer | Leader |
| 6 | **Glenferdinza Aghis Asyadda Rayndika Efian** | `ae015b6y0679` | Next-Gen AI Engineer | Member |
