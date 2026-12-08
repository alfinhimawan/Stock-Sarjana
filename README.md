# StokSarjana (Tim A26-CS281)

Aplikasi web pengendalian stok dan perencanaan pembelian bahan baku ayam untuk **Ayam Geprek Sarjana (Kopma UNY)**, proyek Capstone program **Asah led by Dicoding 2026**.

## Tautan Layanan Live

| Layanan | URL | Keterangan |
|---|---|---|
| **Web Client (FE)** | https://stock-sarjana.vercel.app | Aplikasi operasional koordinator (React + Vite) |
| **Core API (BE)** | https://stock-sarjana-api.vercel.app/api/v1 | REST API Express + PostgreSQL Neon |
| **Swagger / OpenAPI Docs** | https://stock-sarjana-api.vercel.app/api/v1/docs | Dokumentasi kontrak API interaktif |
| **Dasbor Analisis Streamlit** | https://stoksarjana-analytics.streamlit.app | Visualisasi & analisis historis tim Data Science |

## Peta Monorepo

| Folder | Isi | Pemilik |
|---|---|---|
| `ai-fullstack/core-api/` | REST API Express `/api/v1`, migrasi & seed PostgreSQL Neon, Swagger UI, test suite | Alfin, Naufal |
| `ai-fullstack/web-client/` | Antarmuka web responsif (React + Vite + Tailwind + Recharts + Axios) | Naufal, Alfin |
| `data-science/` | Dataset bersih, skema & seed SQL `ds_*`, parameter safety stock, notebook, laporan W1–W4, dasbor Streamlit | Anggara, Afzaal |
| `ai-service/` | Layanan FastAPI untuk forecasting pemakaian ayam & ekstraksi nota pembelian (Gemini AI) | Alvito, Glenferdinza |
| `docs/` | Dokumentasi arsitektur, batasan cakupan (*scope guard*), matriks ketertelusuran, & dokumen proyek | Seluruh tim |

## Panduan Menjalankan Lokal

1. **Backend (`ai-fullstack/core-api/`)**: salin `.env.example` menjadi `.env`, isi `DATABASE_URL` dan `JWT_SECRET`, lalu jalankan `npm install && npm run dev`. Detail lengkap ada di `ai-fullstack/core-api/README.md`.
2. **Frontend (`ai-fullstack/web-client/`)**: salin `.env.example` menjadi `.env`, pastikan `VITE_API_BASE_URL` mengarah ke API lokal/produksi, lalu jalankan `npm install && npm run dev`.
3. **AI Service (`ai-service/`)**: salin `.env.example` menjadi `.env`, instal dependensi Python (`pip install -r requirements.txt`), lalu jalankan FastAPI sesuai `ai-service/README.md`.
4. **Data Science (`data-science/`)**: jalankan dasbor lokal dengan `streamlit run data-science/dashboard/app.py` (lihat `data-science/README.md`).

> **Catatan privasi & keamanan:** jangan pernah meng-commit `.env`, rahasia API, foto nota asli, atau data mentah UMKM (`Data Mentah AGS/`, `data/raw/`). Setiap ruang kerja sudah dilengkapi `.gitignore` masing-masing.
