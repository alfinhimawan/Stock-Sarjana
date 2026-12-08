# StokSarjana Core API (`ai-fullstack/core-api`)

REST API inti untuk **StokSarjana** (Tim A26-CS281, mitra Ayam Geprek Sarjana Kopma UNY), dibangun menggunakan **Node.js ≥ 20 LTS (CommonJS)**, **Express.js**, dan **PostgreSQL (Neon)** dengan pola **Layered MVC**.

## 1. Arsitektur Layered MVC
```text
Request -> routes/ -> middlewares/ (request-id, rate-limit, auth, upload, validate)
        -> controllers/ (tipis <= 15 baris)
        -> services/ (+ calculators/ murni)
        -> repositories/ (SQL terparameter) | integrations/ (Axios -> ai-service)
        -> api-response.js / error-handler.middleware.js
```
Aturan batas dependensi antar-layer ditegakkan otomatis oleh [eslint.config.js](./eslint.config.js).

## 2. Prasyarat & Setup Lokal
```bash
cd ai-fullstack/core-api
npm install
cp .env.example .env
```

Isi variabel pada `.env`:
- `DATABASE_URL`: connection string PostgreSQL Neon (`postgresql://...?sslmode=require`)
- `JWT_SECRET`: string acak minimal 16 karakter (disarankan 64 karakter hex)
- `JWT_EXPIRES_IN`: durasi sesi JWT (default `8h`)
- `CORS_ORIGINS`: daftar origin frontend dipisah koma (mis. `http://localhost:5173,https://stoksarjana.vercel.app`)
- `AI_SERVICE_MODE`: `mock` (pengembangan tanpa FastAPI) atau `live` (terhubung ke FastAPI `ai-service`)
- `AI_SERVICE_URL` & `AI_SERVICE_API_KEY`: wajib diisi saat `AI_SERVICE_MODE=live` (**jangan menaruh `GEMINI_API_KEY` di `core-api`**)

## 3. Urutan Wajib Setup Database (Neon PostgreSQL)
> **PENTING:** Jalankan `db:load-ds` lebih dulu sebelum `db:migrate` agar tabel `ds_pemakaian_ayam_harian` sudah tersedia saat migrasi `010` membuat view `v_daily_usage_unified`.

```bash
npm run db:load-ds && npm run db:migrate && npm run db:seed

# Buat satu-satunya akun koordinator (tanpa endpoint register):
npm run db:create-coordinator -- --username koordinator --password <min-8-karakter> --name "Koordinator AGS"

# Opsional — isi data demo berlabel is_dummy=true lalu hapus sebelum uji koordinator:
npm run db:seed-demo
npm run db:purge-demo
```

## 4. Menjalankan Server, Lint, & Pengujian
```bash
npm run dev      # Mode pengembangan (node --watch)
npm start        # Mode produksi
npm run lint     # ESLint + verifikasi aturan layer MVC
npm test         # Unit test + integration test (Jest + Supertest)
```

## 5. Daftar Endpoint Utama (`/api/v1`)
Semua endpoint di bawah ini memerlukan header `Authorization: Bearer <JWT>` kecuali ditandai **(publik)**:

| Modul | Endpoint |
|---|---|
| System & Auth (W8) | `GET /health` *(publik)*, `POST /auth/login` *(publik)*, `GET /auth/me` |
| Master & Stok (W9) | `GET /items`, `GET /stock/opening`, `PUT /stock/opening`, `POST /stock-in`, `GET /stock-in`, `GET /stock-in/summary`, `GET /stock-in/:id`, `POST /stock-out`, `GET /stock-out`, `GET /stock-out/:id`, `GET /stock/movements` |
| Saldo, Ambang, & Opname (W10) | `GET /stock/balance`, `GET /thresholds`, `PATCH /thresholds/:key`, `POST /thresholds/:key/reset`, `POST /opname`, `GET /opname`, `GET /opname/:batchId` |
| Rekomendasi & Scan Nota AI (W11 / W6) | `GET /recommendations/purchase`, `GET /recommendations`, `POST /receipts/scan` |

## 6. Kontrak & Koleksi Uji
- Spesifikasi OpenAPI Core API: [contracts/core-api.openapi.yaml](./contracts/core-api.openapi.yaml)
- Spesifikasi OpenAPI AI Service: [contracts/ai-service.openapi.yaml](./contracts/ai-service.openapi.yaml)
- Katalog Kode Error: [contracts/error-codes.md](./contracts/error-codes.md)
- Panduan Handoff Data Science: [contracts/data-science-handoff.md](./contracts/data-science-handoff.md)
- Koleksi Postman (W8–W13): [tests/postman/StokSarjana.postman_collection.json](./tests/postman/StokSarjana.postman_collection.json)
