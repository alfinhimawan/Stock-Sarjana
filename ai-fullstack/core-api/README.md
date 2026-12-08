# ⚙️ StokSarjana Core API (`ai-fullstack/core-api`)

[![Node.js](https://img.shields.io/badge/Node.js-22_LTS-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.x-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-316192?style=for-the-badge&logo=postgresql&logoColor=white)](https://neon.tech/)
[![JWT](https://img.shields.io/badge/JWT-Bearer_Token-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white)](https://jwt.io/)
[![OpenAPI](https://img.shields.io/badge/OpenAPI-3.0.3-85EA2D?style=for-the-badge&logo=swagger&logoColor=black)](https://stock-sarjana-api.vercel.app/api/v1/docs)

> **Backend RESTful API:** _StokSarjana Core API (`/api/v1`)_  
> Proyek Capstone Tim **A26-CS281** — Program **Asah led by Dicoding**

---

## 📑 Daftar Isi

- [Tentang Layanan](#-tentang-layanan)
- [Fitur & Standar Arsitektur](#-fitur--standar-arsitektur)
- [Daftar Endpoint REST API](#-daftar-endpoint-rest-api)
- [Format Response & Kode Status](#-format-response--kode-status)
- [Struktur Direktori](#-struktur-direktori)
- [Skema Database PostgreSQL](#-skema-database-postgresql)
- [Teknologi yang Digunakan](#-teknologi-yang-digunakan)
- [Panduan Instalasi & Menjalankan Layanan](#-panduan-instalasi--menjalankan-layanan)
  - [Prasyarat](#prasyarat)
  - [Langkah Instalasi](#langkah-instalasi)
  - [Konfigurasi Environment](#konfigurasi-environment)
  - [Setup Database & Migrasi](#setup-database--migrasi)
  - [Menjalankan Server & Skrip NPM](#menjalankan-server--skrip-npm)
- [Pengujian & Kontrak API](#-pengujian--kontrak-api)
- [Dokumentasi Arsitektur](#-dokumentasi-arsitektur)
- [Tim Developer](#-tim-developer)

---

## 📖 Tentang Layanan

**StokSarjana Core API** adalah layanan back-end REST API (`/api/v1`) untuk sistem pengendalian stok dan perencanaan pembelian bahan baku ayam **Ayam Geprek Sarjana (AGS)**.

Seluruh layanan dirancang dengan standar produksi:

- **Layered MVC** yang ditegakkan secara otomatis lewat aturan ESLint (`eslint.config.js`).
- **PostgreSQL (Neon Serverless)** dengan skema terkelola penuh melalui migrasi `node-pg-migrate` (`001`–`010`) dan *view* gabungan `v_daily_usage_unified` (transaksi aplikasi + 1.065 hari data historis Data Science).
- **Transaksi terkunci (`SELECT ... FOR UPDATE`)** pada pencatatan stok keluar untuk mencegah *race condition* dan stok negatif.
- **Autentikasi JWT (Bearer token)** + `bcryptjs`, rate limiting, `helmet`, dan allowlist `CORS_ORIGINS`.
- **Dokumentasi Swagger UI interaktif** langsung pada endpoint `/api/v1/docs` dan spesifikasi OpenAPI 3.0.3 pada `/api/v1/openapi.yaml`.

---

## 🏆 Fitur & Standar Arsitektur

- **Keamanan & Akses:** login koordinator tunggal (tanpa endpoint registrasi publik), hashing `bcryptjs`, *rate limiting* terpisah untuk `/auth/login` dan endpoint AI, serta `helmet` & `cors`.
- **Integritas Transaksi (*Append-Only*):** tidak ada endpoint `PUT`/`DELETE` untuk mengubah atau menghapus transaksi stok masuk/keluar demi keutuhan jejak audit.
- **Anti-Stok Negatif:** `POST /api/v1/stock-out` mengunci baris `items` terkait dalam transaksi PostgreSQL sebelum memvalidasi dan menyimpan pemakaian Shift 1 / Shift 2.
- **Ambang Batas Dinamis Data Science:** memuat parameter resmi *safety stock* (`100` total; `23/22/23/21/13/10` per 6 potongan), dapat disesuaikan koordinator maupun dikembalikan ke default DS lewat `POST /thresholds/:key/reset`.
- **Resiliensi Layanan AI:** `GET /recommendations/purchase` otomatis beralih ke *fallback* rata-rata 7 hari buka terakhir (HTTP `200` + peringatan berbahasa Indonesia) apabila `ai-service` tidak tersedia atau *timeout*, dengan seluruh panggilan tercatat di `ai_request_logs`.
- **Pemindaian Nota Aman:** `POST /receipts/scan` menerima `JPG`/`PNG`/`WebP` maks 5 MB di memori (`multer.memoryStorage()`), menghasilkan **draf saja** (tidak langsung menyimpan stok), mengabaikan item non-ayam, dan mencatat hash `sha256` pada log audit.

---

## 🌐 Daftar Endpoint REST API

- **Produksi:** `https://stock-sarjana-api.vercel.app/api/v1`
- **Swagger UI:** [https://stock-sarjana-api.vercel.app/api/v1/docs](https://stock-sarjana-api.vercel.app/api/v1/docs)
- **Lokal:** `http://localhost:3000/api/v1`

### Endpoint Publik

| Method | Endpoint | Deskripsi |
| :----- | :------- | :-------- |
| `GET` | `/health` | Status kesehatan layanan & konektivitas database |
| `GET` | `/docs` | Halaman dokumentasi interaktif Swagger UI |
| `GET` | `/openapi.yaml` | Berkas spesifikasi mentah OpenAPI 3.0.3 |
| `POST` | `/auth/login` | Login koordinator, mengembalikan JWT Bearer token |

### Endpoint Terproteksi (`Authorization: Bearer <token>`)

| Method | Endpoint | Deskripsi |
| :----- | :------- | :-------- |
| `GET` | `/auth/me` | Profil koordinator yang sedang login |
| `GET` | `/items` | Daftar 6 potongan ayam resmi urut `sort_order` |
| `GET` | `/stock/opening` | Daftar stok awal per potongan |
| `PUT` | `/stock/opening` | Simpan/perbarui stok awal per potongan (`effective_date`) |
| `GET` | `/stock/balance` | Saldo terkini per 6 potongan & total beserta peringatan minimum |
| `GET` | `/stock/movements` | Riwayat gabungan mutasi masuk & keluar (filter & paginasi) |
| `GET` | `/stock/usage-history` | Riwayat pemakaian harian gabungan (aplikasi + historis DS, `days=1..730`) |
| `POST` | `/stock-in` | Catat transaksi stok masuk (`manual` atau hasil konfirmasi `scan_nota`) |
| `GET` | `/stock-in` | Daftar transaksi stok masuk (filter & paginasi) |
| `GET` | `/stock-in/summary` | Ringkasan total potong & nilai pembelian (`day`/`week`/`month`) |
| `GET` | `/stock-in/:id` | Detail satu transaksi stok masuk |
| `POST` | `/stock-out` | Catat pemakaian dapur Shift 1 / Shift 2 (terkunci `FOR UPDATE`) |
| `GET` | `/stock-out` | Daftar transaksi stok keluar (filter & paginasi) |
| `GET` | `/stock-out/:id` | Detail satu transaksi stok keluar |
| `GET` | `/thresholds` | Ambang batas minimum aktif (total & per 6 potongan) |
| `PATCH` | `/thresholds/:key` | Ubah batas minimum (`key` = `total` atau `item_id` 1–6) |
| `POST` | `/thresholds/:key/reset` | Kembalikan batas minimum ke rekomendasi resmi Data Science |
| `POST` | `/opname` | Simpan snapshot audit *stock opname* tanpa mengubah saldo sistem |
| `GET` | `/opname` | Daftar riwayat batch *stock opname* |
| `GET` | `/opname/:batchId` | Detail hasil opname per potongan dalam satu batch |
| `GET` | `/recommendations/purchase` | Hitung & simpan rekomendasi jumlah beli (`horizon_days=1..7`) + fallback 7 hari |
| `GET` | `/recommendations` | Riwayat rekomendasi pembelian tersimpan |
| `POST` | `/receipts/scan` | Pindai foto nota (`multipart/form-data`, field `image`) menjadi draf stok masuk |

---

## 📦 Format Response & Kode Status

```json
// Sukses
{ "success": true, "data": {}, "meta": { "page": 1, "limit": 20, "total": 42, "total_pages": 3 } }

// Gagal
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "Pesan error dalam Bahasa Indonesia", "request_id": "..." } }
```

| Status Code | Arti |
| :---------- | :--- |
| `200` | Permintaan berhasil diproses |
| `201` | Data transaksi / batch baru berhasil dibuat |
| `400` | Input tidak valid (`VALIDATION_ERROR`) atau stok tidak mencukupi (`INSUFFICIENT_STOCK`) |
| `401` | Token tidak ada / tidak valid (`UNAUTHENTICATED`) atau kredensial salah (`INVALID_CREDENTIALS`) |
| `404` | Data atau endpoint tidak ditemukan (`NOT_FOUND`) |
| `413` | Ukuran berkas foto nota melebihi 5 MB |
| `422` | Foto nota tidak terbaca (`RECEIPT_UNREADABLE`) |
| `429` | Melebihi batas permintaan (*rate limit*) |
| `502` / `504` | Layanan AI gagal merespons atau melewati batas waktu |
| `500` | Kesalahan internal server (detail dicatat hanya di log server) |

---

## 📂 Struktur Direktori

```text
ai-fullstack/core-api/
├── api/
│   └── index.js                      # Entrypoint Vercel Serverless Function
├── contracts/
│   ├── core-api.openapi.yaml         # Spesifikasi OpenAPI 3.0.3 Core API
│   ├── ai-service.openapi.yaml       # Kontrak Core API <-> FastAPI AI Service
│   ├── error-codes.md                # Katalog kode error seragam
│   ├── data-science-handoff.md       # Catatan integrasi tabel & view ds_*
│   └── mocks/                        # Respons mock AI untuk pengembangan lokal
├── db/
│   ├── migrations/                   # 10 migrasi SQL (001..010) via node-pg-migrate
│   └── seeds/                        # Seed idempoten items & stock_thresholds
├── scripts/
│   ├── load-ds-data.js               # Muat skema & data resmi Data Science ke PostgreSQL
│   ├── seed.js                       # Jalankan seed master items & thresholds
│   ├── create-coordinator.js         # Buat/perbarui akun koordinator tunggal
│   ├── seed-demo-data.js             # Isi data demo berlabel is_dummy=true
│   └── purge-demo-data.js            # Bersihkan seluruh data demo sebelum produksi
├── src/
│   ├── config/                       # env.js (Joi), db.js (pg.Pool), cors.js, constants.js
│   ├── controllers/                  # Handler HTTP tipis (tanpa SQL & tanpa logika bisnis)
│   ├── integrations/                 # Klien HTTP Axios -> ai-service + mock + error mapper
│   ├── middlewares/                  # auth, validate, rate-limit, upload-image, request-id, error-handler
│   ├── repositories/                 # Seluruh query SQL terparameter (ds_* read-only)
│   ├── routes/                       # Definisi rute per modul (/api/v1)
│   ├── services/                     # Orkestrasi bisnis & pure calculators/
│   ├── utils/                        # api-response, app-error, async-handler, date, file, logger, pagination
│   ├── validators/                   # Skema validasi Joi per modul
│   ├── app.js                        # Inisialisasi Express app
│   └── server.js                     # Server HTTP lokal
├── tests/
│   ├── unit/                         # Unit test calculators, validators, schema, & contracts
│   ├── integration/                  # Integration test Supertest seluruh modul W8–W11 & W6
│   └── postman/                      # Koleksi Postman siap impor
├── .env.example
├── .gitignore
├── eslint.config.js                  # Penegakan aturan batas layer MVC
├── jest.config.js
├── node-pg-migrate.config.js
├── package.json
├── vercel.json
└── README.md
```

---

## 🗄️ Skema Database PostgreSQL

| Tabel / View | Keterangan |
| :----------- | :--------- |
| `users` | Akun koordinator tunggal (`username` unik, `password_hash` bcrypt) |
| `items` | Master 6 potongan ayam resmi (`id` 1–6, `code`, `name`, `unit = 'potong'`) |
| `stock_opening` | Stok awal per potongan & tanggal efektif (`effective_date`) |
| `stock_in` & `stock_in_items` | Header & rincian transaksi stok masuk (`manual` / `scan_nota`, `ai_log_id`) |
| `stock_out` & `stock_out_items` | Header & rincian pemakaian dapur (`shift IN (1, 2)`) |
| `stock_thresholds` | Batas stok minimum (`scope = 'total'` & `'item'`, menyimpan `ds_default_value`) |
| `stock_opname` | Snapshot audit fisik per `batch_id` (`system_stock`, `physical_stock`, `difference`, `status`) |
| `purchase_recommendations` | Riwayat rekomendasi jumlah beli beserta komponen rumus & sumber (`forecast`/`fallback_7d`) |
| `ai_request_logs` | Log audit panggilan AI (`feature`, `status`, `latency_ms`, metadata, hash foto) |
| `ds_*` *(read-only)* | Tabel historis & parameter dari Data Science (`ds_pemakaian_ayam_harian`, `ds_safety_stock_parameter`, dll.) |
| `v_daily_usage_unified` | View gabungan pemakaian harian dari aplikasi (`stock_out`) dan historis Data Science |

---

## 💻 Teknologi yang Digunakan

- **Runtime & Framework:** Node.js 22 LTS (CommonJS), Express.js 4 (`express`)
- **Database & Migration:** PostgreSQL Serverless (Neon), `pg`, `node-pg-migrate`
- **Validasi & Keamanan:** Joi (`joi`), `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`, `express-rate-limit`
- **Upload, Integrasi HTTP, & Konfigurasi:** `multer` 2 (`memoryStorage`), `axios`, `dotenv`
- **Logging:** `pino` dan `pino-http`
- **Dokumentasi API:** OpenAPI 3.0.3 (`/api/v1/openapi.yaml`) + Swagger UI (`/api/v1/docs`)
- **Pengujian & Tooling:** Jest 29, Supertest 7, ESLint 9 (`@eslint/js`, `globals`), Prettier 3, Vercel Serverless Functions

---

## 🛠️ Panduan Instalasi & Menjalankan Layanan

### Prasyarat

- **Node.js 22 LTS** (atau ≥ 20) dan **npm**
- Database **PostgreSQL** (lokal atau [Neon Serverless](https://neon.tech/))

### Langkah Instalasi

```bash
cd ai-fullstack/core-api
npm install
cp .env.example .env
```

### Konfigurasi Environment

| Variabel | Keterangan |
| :------- | :--------- |
| `NODE_ENV`, `PORT` | Lingkungan (`development`/`production`) dan port lokal (default `3000`) |
| `DATABASE_URL` | Connection string PostgreSQL (`postgresql://...?sslmode=require`) |
| `DATABASE_URL_TEST` *(opsional)* | Connection string PostgreSQL terpisah untuk pengujian database |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Secret penandatanganan JWT (minimal 16 karakter, disarankan 64 hex) & durasi (default `8h`) |
| `CORS_ORIGINS` | Daftar origin frontend yang diizinkan, dipisah koma (contoh: `https://stock-sarjana.vercel.app,http://localhost:5173`) |
| `AI_SERVICE_MODE` | `mock` (tanpa FastAPI aktif) atau `live` (terhubung ke `ai-service`) |
| `AI_SERVICE_URL`, `AI_SERVICE_API_KEY` | URL & kunci shared secret menuju `ai-service` saat `AI_SERVICE_MODE=live` |
| `AI_PREDICT_TIMEOUT_MS`, `AI_SCAN_TIMEOUT_MS` | Batas waktu permintaan prediksi (`8000` ms) dan scan nota (`20000` ms) |

> [!WARNING]
> Jangan pernah menyimpan `GEMINI_API_KEY` di `core-api` dan jangan pernah meng-commit berkas `.env`.

### Setup Database & Migrasi

> [!IMPORTANT]
> Jalankan `db:load-ds` terlebih dahulu sebelum `db:migrate` agar tabel `ds_pemakaian_ayam_harian` sudah tersedia ketika migrasi `010` membuat view `v_daily_usage_unified`.

```bash
npm run db:load-ds && npm run db:migrate && npm run db:seed

# Membuat akun koordinator tunggal:
npm run db:create-coordinator -- --username koordinator --password <min-8-karakter> --name "Koordinator AGS"
```

### Menjalankan Server & Skrip NPM

| Skrip | Fungsi |
| :---- | :----- |
| `npm run dev` | Menjalankan server pengembangan (`node --watch`) |
| `npm start` | Menjalankan server produksi |
| `npm run lint` | Menjalankan ESLint sekaligus menegakkan aturan batas layer MVC |
| `npm test` | Menjalankan seluruh unit test & integration test (Jest + Supertest) |
| `npm run db:load-ds` | Memuat skema & seed tabel `ds_*` dari Data Science (idempoten) |
| `npm run db:migrate` | Menjalankan seluruh migrasi SQL aplikasi (`001`–`010`) |
| `npm run db:seed` | Memuat seed 6 potongan ayam & ambang default Data Science |
| `npm run db:seed-demo` | Mengisi data demo berlabel `is_dummy=true` |
| `npm run db:purge-demo` | Menghapus seluruh data demo tanpa mengganggu data asli |

---

## 🧪 Pengujian & Kontrak API

- **Pengujian Otomatis (Jest + Supertest):** `npm test` menjalankan **18 test suite (79 test)** mencakup seluruh calculator murni, validator Joi, skema SQL, validasi spesifikasi OpenAPI, dan integration test end-to-end.
- **Koleksi Postman:** tersedia di [`tests/postman/StokSarjana.postman_collection.json`](./tests/postman/StokSarjana.postman_collection.json).
- **Kontrak OpenAPI & Dokumentasi Teknis:**
  - [`contracts/core-api.openapi.yaml`](./contracts/core-api.openapi.yaml)
  - [`contracts/ai-service.openapi.yaml`](./contracts/ai-service.openapi.yaml)
  - [`contracts/error-codes.md`](./contracts/error-codes.md)
  - [`contracts/data-science-handoff.md`](./contracts/data-science-handoff.md)

---

## 🏛️ Dokumentasi Arsitektur

```text
HTTP Request
  → helmet / cors / request-id / json
  → routes/ → [rate-limit] → [auth (JWT)] → [upload (Multer)] → [validate (Joi)]
  → controllers/ (tipis)
  → services/ (+ pure calculators/)
  → repositories/ (SQL terparameter) | integrations/ (Axios -> ai-service)
  → api-response.js / error-handler.middleware.js → HTTP Response
```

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
