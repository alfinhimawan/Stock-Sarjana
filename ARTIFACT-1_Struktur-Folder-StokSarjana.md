# StokSarjana (A26-CS281) — Arsitektur Struktur Folder Monorepo

Dokumen acuan eksekusi untuk AI Full-Stack (Alfin & Naufal). Disusun dari analisis isi `Capstone-Project | Stock-Sarjana.zip` (folder `DataScience/data-science/`) yang dicocokkan dengan Project Plan A26-CS281, Checklist Tech Stack, dan Template Interview/Use Case UMKM.

Cakupan: **W8–W14 + T2** (Full-Stack). T1 (mockup/Figma) tidak punya kode di repo; T3 (Streamlit) milik DS; T4 (ringkasan mingguan Gemini) di luar cakupan yang Anda tetapkan.

---

## 0. Temuan dari analisis ZIP yang mengubah desain

| # | Temuan di ZIP / dokumen | Dampak ke struktur |
|---|---|---|
| 1 | `sql/01_schema_postgresql.sql` mendefinisikan 4 tabel `ds_*` + 2 view (`v_rekonsiliasi_bulanan`, `v_fallback_7hari_terakhir`). `02_seed_data_postgresql.sql` idempotent (UPSERT; hanya `ds_pembelian_supplier` di-`TRUNCATE`). | `core-api` **tidak menyalin** SQL DS. Skrip `scripts/load-ds-data.js` mengeksekusi file asli dari `data-science/sql/` agar sumber kebenaran tunggal. Tabel `ds_*` bersifat **read-only** bagi aplikasi. |
| 2 | Kolom `pemakaian_aktual_fisik` di `ds_pemakaian_ayam_harian` berisi sentinel **-1** pada 1.035 hari (di luar Nov 2026). | Repository DS wajib memakai `pemakaian_ayam` (target), tidak pernah `SUM/AVG` kolom sentinel. Ditulis sebagai aturan keras. |
| 3 | `ds_pembelian_supplier` ikut memuat 17 baris **Tahu** (`is_ayam = 0`). | Setiap query ke tabel ini wajib `WHERE is_ayam = 1` (guard scope "bahan selain ayam"). |
| 4 | Safety stock: total **100** potong; per potongan **23/22/23/21/13/10** (jumlah 112 ≠ 100, disengaja). Nama potongan: Dada Tulang, Paha Atas, Paha Bawah, Sayap, Menthok, Dada Lembut. | Master `items` berisi 6 potongan dengan nama **identik** dengan `ds_safety_stock_parameter.nama_bahan`. Ambang total (100) dan ambang per potongan dipakai terpisah. |
| 5 | Dataset DS berakhir **2026-12-01**; hari ini 6 Des 2026, jadi ada celah 2–5 Des. | View `v_daily_usage_unified` menggabungkan `stock_out` aplikasi (diprioritaskan) dengan tabel DS, plus aturan penanganan celah. View DS `v_fallback_7hari_terakhir` hanya membaca tabel DS sehingga akan basi; fallback produksi dihitung dari view gabungan. |
| 6 | Project Plan: alur scan nota = FE → Express → **FastAPI → Gemini**. Kunci Gemini hanya di server. | `core-api` **tidak memanggil Gemini langsung** dan tidak memegang `GEMINI_API_KEY`. Ia memanggil `ai-service` lewat Axios. Hasil AI dicatat di tabel `ai_request_logs`. |
| 7 | `Data Mentah AGS/` (xlsx D'Retail, PDF stok) ikut di ZIP. Project Plan melarang data mentah masuk repo publik. | `.gitignore` memblokir `data-science/data/raw/`, `Data Mentah AGS/`, foto nota, dan folder upload. |
| 8 | Data kasir yang dimiliki baru **Summary Sales** (omzet harian), bukan **Sales by Item** (W1/W3 DS mengakui ini). Format file T2 belum pernah dilihat tim. | T2 dibangun dengan **column-mapping yang dapat dikonfigurasi** dan tabel `menu_chicken_mapping`, serta ditandai **BLOCKED sampai ada contoh file**. Dikerjakan paling akhir. |
| 9 | Konversi 1 ekor = 9 potong **belum dikonfirmasi UMKM**. | Aplikasi bekerja penuh dalam satuan **potong**. Tidak ada konversi ekor di kode MVP. |
| 10 | Uji W10 di Project Plan menyebut "mengatur stok minimum 20 potong". | Ambang bisa diubah koordinator: tabel `stock_thresholds` (default dari DS, boleh di-override, bisa di-reset). |

---

## 1. Pohon direktori lengkap

```text
stoksarjana/                                   # ROOT repo GitHub (monorepo)
├── .antigravityrules                          # Aturan proyek untuk IDE Antigravity (Artifact 2)
├── .gitignore                                 # Blokir data mentah, .env, uploads, foto nota
├── .editorconfig
├── README.md                                  # Peta monorepo + cara menjalankan tiap service (W14)
├── .github/
│   ├── CODEOWNERS                             # ai-fullstack/ -> Alfin,Naufal | data-science/ -> DS | ai-service/ -> AI
│   ├── pull_request_template.md
│   └── workflows/
│       ├── core-api-ci.yml                    # lint + unit + integration test core-api
│       └── web-client-ci.yml                  # lint + build web-client
├── docs/
│   ├── architecture.md                        # Diagram alur FE -> Express -> FastAPI/Neon
│   ├── scope-guard.md                         # Daftar "tidak dikerjakan" (rujukan Project Plan)
│   ├── traceability-W8-W14-T2.md              # Peta W/T -> file -> test
│   └── user-guide/                            # Sumber panduan PDF bergambar (W14)
│
├── ai-fullstack/                              # PAYUNG jalur AI Full-Stack
│   ├── README.md
│   ├── core-api/                              # >>> FOKUS UTAMA: REST API Express + PostgreSQL Neon
│   │   ├── package.json
│   │   ├── .env.example
│   │   ├── .eslintrc.cjs / eslint.config.js
│   │   ├── .prettierrc
│   │   ├── jest.config.js
│   │   ├── node-pg-migrate.config.js
│   │   ├── README.md                          # Wajib: tujuan, setup, env, endpoint, cara tes (W14)
│   │   │
│   │   ├── contracts/                         # KONTRAK LINTAS DIVISI (sumber kebenaran)
│   │   │   ├── README.md                      # Cara membaca, versioning, aturan perubahan
│   │   │   ├── core-api.openapi.yaml          # Kontrak FE <-> core-api (/api/v1)
│   │   │   ├── ai-service.openapi.yaml        # Kontrak core-api <-> FastAPI (disepakati dgn Next-Gen AI)
│   │   │   ├── data-science-handoff.md        # Tabel/kolom DS yang dipakai + larangan (sentinel, is_ayam)
│   │   │   ├── error-codes.md                 # Katalog kode error + HTTP status
│   │   │   └── mocks/
│   │   │       ├── ai-predict.success.json
│   │   │       ├── ai-predict.timeout.json
│   │   │       ├── ai-scan-receipt.success.json
│   │   │       ├── ai-scan-receipt.unreadable.json
│   │   │       └── ai-scan-receipt.quota.json
│   │   │
│   │   ├── db/
│   │   │   ├── migrations/                    # Tabel APLIKASI saja (bukan ds_*)
│   │   │   │   ├── 001_create_users.sql
│   │   │   │   ├── 002_create_items.sql
│   │   │   │   ├── 003_create_stock_opening.sql
│   │   │   │   ├── 004_create_stock_in.sql          # header + stock_in_items
│   │   │   │   ├── 005_create_stock_out.sql         # header + stock_out_items
│   │   │   │   ├── 006_create_stock_opname.sql
│   │   │   │   ├── 007_create_stock_thresholds.sql
│   │   │   │   ├── 008_create_ai_request_logs.sql
│   │   │   │   ├── 009_create_purchase_recommendations.sql
│   │   │   │   ├── 010_create_view_daily_usage_unified.sql
│   │   │   │   └── 011_create_dretail_tables.sql    # T2: JANGAN dijalankan sebelum Fase 9
│   │   │   └── seeds/
│   │   │       ├── 001_items.sql                    # 6 potongan ayam
│   │   │       ├── 002_thresholds_from_ds.sql       # baca ds_safety_stock_parameter
│   │   │       └── menu_mapping.template.csv        # T2: diisi setelah konfirmasi koordinator
│   │   │
│   │   ├── scripts/
│   │   │   ├── load-ds-data.js                # Jalankan data-science/sql/01 lalu 02 ke Neon
│   │   │   ├── create-coordinator.js          # Buat satu-satunya akun koordinator (tanpa endpoint register)
│   │   │   ├── seed-demo-data.js              # Data dummy BERLABEL (is_dummy = true)
│   │   │   └── purge-demo-data.js             # Hapus semua baris is_dummy = true
│   │   │
│   │   ├── src/
│   │   │   ├── server.js                      # Bootstrap: listen, graceful shutdown
│   │   │   ├── app.js                         # Factory Express (middleware global, mount /api/v1)
│   │   │   │
│   │   │   ├── config/                        # Konfigurasi & konstanta
│   │   │   │   ├── env.js                     # Parsing + validasi env (Joi), fail-fast
│   │   │   │   ├── db.js                      # pg.Pool (SSL Neon) + helper withTransaction()
│   │   │   │   ├── constants.js               # Konstanta bisnis (horizon, jendela fallback, limit file)
│   │   │   │   ├── cors.js                    # Allowlist origin (domain Vercel + localhost)
│   │   │   │   └── logger.js                  # pino
│   │   │   │
│   │   │   ├── routes/                        # HANYA pemetaan URL -> middleware -> controller
│   │   │   │   ├── index.js                   # router.use('/api/v1', ...)
│   │   │   │   ├── health.routes.js
│   │   │   │   ├── auth.routes.js
│   │   │   │   ├── item.routes.js
│   │   │   │   ├── stock-in.routes.js
│   │   │   │   ├── stock-out.routes.js
│   │   │   │   ├── stock.routes.js            # balance, movements, opening
│   │   │   │   ├── opname.routes.js
│   │   │   │   ├── threshold.routes.js
│   │   │   │   ├── recommendation.routes.js
│   │   │   │   ├── receipt.routes.js          # scan nota
│   │   │   │   └── dretail.routes.js          # T2
│   │   │   │
│   │   │   ├── middlewares/
│   │   │   │   ├── request-id.middleware.js
│   │   │   │   ├── auth.middleware.js         # verifikasi JWT -> req.user
│   │   │   │   ├── validate.middleware.js     # jalankan skema Joi (body/query/params)
│   │   │   │   ├── upload-image.middleware.js # multer memory, <=5 MB, jpeg/png/webp
│   │   │   │   ├── upload-sheet.middleware.js # T2: xlsx/csv
│   │   │   │   ├── rate-limit.middleware.js   # login + endpoint AI
│   │   │   │   ├── not-found.middleware.js    # 404 JSON
│   │   │   │   └── error-handler.middleware.js# Satu-satunya pembentuk respons error
│   │   │   │
│   │   │   ├── validators/                    # Skema Joi (satu file per resource)
│   │   │   │   ├── common.validator.js        # id, pagination, rentang tanggal, tanggal<=hari ini (WIB)
│   │   │   │   ├── auth.validator.js
│   │   │   │   ├── stock-in.validator.js
│   │   │   │   ├── stock-out.validator.js
│   │   │   │   ├── opening.validator.js
│   │   │   │   ├── opname.validator.js
│   │   │   │   ├── threshold.validator.js
│   │   │   │   ├── recommendation.validator.js
│   │   │   │   └── dretail.validator.js
│   │   │   │
│   │   │   ├── controllers/                   # TIPIS: ambil input -> panggil service -> kirim respons
│   │   │   │   ├── auth.controller.js
│   │   │   │   ├── item.controller.js
│   │   │   │   ├── stock-in.controller.js
│   │   │   │   ├── stock-out.controller.js
│   │   │   │   ├── stock.controller.js
│   │   │   │   ├── opname.controller.js
│   │   │   │   ├── threshold.controller.js
│   │   │   │   ├── recommendation.controller.js
│   │   │   │   ├── receipt.controller.js
│   │   │   │   ├── dretail.controller.js
│   │   │   │   └── health.controller.js
│   │   │   │
│   │   │   ├── services/                      # SEMUA logika bisnis & orkestrasi
│   │   │   │   ├── auth.service.js
│   │   │   │   ├── item.service.js
│   │   │   │   ├── stock-in.service.js
│   │   │   │   ├── stock-out.service.js       # tolak jika melebihi sisa stok
│   │   │   │   ├── stock-opening.service.js
│   │   │   │   ├── stock-balance.service.js   # sisa stok per potongan + total
│   │   │   │   ├── stock-alert.service.js     # bandingkan sisa vs ambang -> daftar peringatan
│   │   │   │   ├── threshold.service.js       # ambang efektif: manual ?? default DS
│   │   │   │   ├── opname.service.js
│   │   │   │   ├── usage-history.service.js   # history_30d + rata-rata 7 hari buka (gabungan app + DS)
│   │   │   │   ├── recommendation.service.js  # ORKESTRATOR: AI -> fallback -> simpan
│   │   │   │   ├── receipt-scan.service.js    # validasi -> AI -> normalisasi -> log (belum simpan stok)
│   │   │   │   ├── ai-log.service.js
│   │   │   │   ├── dretail-import.service.js          # T2
│   │   │   │   ├── dretail-reconciliation.service.js  # T2
│   │   │   │   ├── menu-mapping.service.js            # T2
│   │   │   │   └── calculators/               # FUNGSI MURNI (tanpa DB/HTTP) -> unit test langsung
│   │   │   │       ├── stock-balance.calculator.js
│   │   │   │       ├── stock-alert.calculator.js
│   │   │   │       ├── opname-diff.calculator.js
│   │   │   │       ├── usage-average.calculator.js
│   │   │   │       ├── purchase-recommendation.calculator.js
│   │   │   │       ├── receipt-item-matcher.js
│   │   │   │       └── dretail-reconcile.calculator.js    # T2
│   │   │   │
│   │   │   ├── integrations/                  # Adapter keluar (satu-satunya tempat Axios)
│   │   │   │   ├── index.js                   # Factory: AI_SERVICE_MODE = live | mock
│   │   │   │   ├── ai-service.client.js       # Axios -> FastAPI (/predict, /scan-receipt, /health)
│   │   │   │   ├── ai-service.mock.client.js  # Baca contracts/mocks/*.json (dipakai W8–W10)
│   │   │   │   └── ai-error.mapper.js         # timeout/429/5xx/422 -> AppError terstandar
│   │   │   │
│   │   │   ├── repositories/                  # LAYER MODEL: SQL terparameter, tanpa logika bisnis
│   │   │   │   ├── user.repository.js
│   │   │   │   ├── item.repository.js
│   │   │   │   ├── stock-in.repository.js
│   │   │   │   ├── stock-out.repository.js
│   │   │   │   ├── stock-opening.repository.js
│   │   │   │   ├── stock-movement.repository.js   # agregat masuk/keluar + riwayat gabungan
│   │   │   │   ├── opname.repository.js
│   │   │   │   ├── threshold.repository.js
│   │   │   │   ├── ds-safety-stock.repository.js  # READ-ONLY ds_safety_stock_parameter
│   │   │   │   ├── ds-usage.repository.js         # READ-ONLY ds_pemakaian_ayam_harian / view gabungan
│   │   │   │   ├── ai-log.repository.js
│   │   │   │   ├── recommendation.repository.js
│   │   │   │   ├── dretail.repository.js          # T2
│   │   │   │   └── menu-mapping.repository.js     # T2
│   │   │   │
│   │   │   └── utils/
│   │   │       ├── app-error.js               # class AppError(code, httpStatus, message, details)
│   │   │       ├── api-response.js           # ok(), created(), paginated()
│   │   │       ├── async-handler.js
│   │   │       ├── date.util.js               # zona Asia/Jakarta, isFuture, enumerasi hari
│   │   │       ├── pagination.util.js
│   │   │       └── file.util.js               # sha256 + metadata gambar untuk log (bukan isi gambar)
│   │   │
│   │   └── tests/
│   │       ├── unit/
│   │       │   ├── calculators/               # Skenario angka dari Project Plan Bagian F
│   │       │   └── validators/                # kosong, 0, negatif, huruf, tanggal masa depan
│   │       ├── integration/                   # supertest per endpoint (DB uji terpisah)
│   │       ├── fixtures/
│   │       ├── helpers/
│   │       └── postman/
│   │           └── StokSarjana.postman_collection.json   # Koleksi uji W8 (400/401/404/201)
│   │
│   └── web-client/                            # React + Vite (dikerjakan bersama Naufal)
│       ├── package.json  vite.config.js  tailwind.config.js  components.json
│       ├── .env.example                       # HANYA VITE_API_BASE_URL (tanpa kunci apa pun)
│       ├── index.html
│       ├── public/
│       └── src/
│           ├── main.jsx   App.jsx
│           ├── api/                           # Satu-satunya tempat Axios di FE
│           │   ├── http.client.js             # baseURL, header Bearer, interceptor 401 -> /login
│           │   ├── auth.api.js  stock.api.js  stock-in.api.js  stock-out.api.js
│           │   ├── opname.api.js  threshold.api.js  recommendation.api.js
│           │   ├── receipt.api.js  dretail.api.js
│           ├── routes/                        # AppRouter.jsx, ProtectedRoute.jsx
│           ├── pages/                         # Login, SisaStok, StokMasuk, StokKeluar, Riwayat,
│           │                                  # Opname, Rekomendasi, RekonsiliasiDRetail (T2)
│           ├── features/                      # Komponen & hook per fitur (stock-in, opname, ...)
│           ├── components/                    # ui/ (shadcn), layout/, feedback/ (Loading, Toast, ErrorState)
│           ├── hooks/                         # useAsyncAction (idle|loading|success|error, cegah klik ganda)
│           ├── context/                       # AuthContext
│           ├── lib/                           # format Rupiah & tanggal WIB
│           └── styles/
│
├── data-science/                              # SUDAH ADA (pindahkan dari DataScience/data-science/)
│   ├── README.md  requirements.txt
│   ├── sql/01_schema_postgresql.sql           # DIJALANKAN oleh core-api/scripts/load-ds-data.js
│   ├── sql/02_seed_data_postgresql.sql
│   ├── data/processed/*.csv                   # 6 CSV bersih (boleh di repo)
│   ├── data/raw/                              # DI-GITIGNORE (data mentah D'Retail/PDF/xlsx)
│   ├── docs/  notebooks/  reports/  src/  dashboard/
│
└── ai-service/                                # PLACEHOLDER milik tim Next-Gen AI (FastAPI)
    ├── README.md                              # Pemilik, status, URL Space, cara jalan (diisi tim AI)
    ├── CONTRACT.md                            # Tautan ke ai-fullstack/core-api/contracts/ai-service.openapi.yaml
    └── .gitkeep
```

Catatan penempatan: ZIP Anda memiliki `DataScience/data-science/`. Di repo, **angkat `data-science/` ke root** agar sejajar dengan `ai-fullstack/` dan `ai-service/`. Folder `Data Mentah AGS/`, `Kalender Akademik UNY/`, dan dokumen `.docx` di level `DataScience/` tidak ikut dipindah ke repo (arsip Drive tim).

---

## 2. Fungsi direktori tingkat atas

| Direktori | Fungsi | Pemilik |
|---|---|---|
| `ai-fullstack/core-api/` | Satu-satunya jalur ke database aplikasi dan penyedia `/api/v1`. Mengorkestrasi data DS, AI, dan stok. | Alfin (W8, W11, W12), Naufal (W9, W10) |
| `ai-fullstack/web-client/` | UI React + Vite + Tailwind + shadcn/ui + Recharts. Hanya bicara ke `core-api` lewat Axios. | Naufal, Alfin |
| `data-science/` | Sumber dataset, DDL/seed `ds_*`, safety stock. Tidak diubah oleh jalur FS. | Anggara, Afzaal |
| `ai-service/` | FastAPI model forecasting + scan nota Gemini. Hanya kontrak yang dipegang FS. | Alvito, Glenferdinza |
| `docs/` | Dokumentasi lintas service dan sumber panduan PDF. | Seluruh tim |

Alasan pemisahan (decoupled client-server, sesuai Checklist Side Quest "Arsitektur & Teknologi"): setiap service punya `package.json`/`requirements` sendiri, di-deploy sendiri (Vercel untuk `web-client`, host free-tier untuk `core-api`, Hugging Face Spaces untuk `ai-service`), dan berkomunikasi hanya lewat HTTP berkontrak.

---

## 3. `core-api/`: isi tiap layer

### 3.1 Alur satu request

```text
Request -> routes -> [request-id, rate-limit, auth, upload, validate] -> controller
        -> service -> (calculators | repositories | integrations) -> controller -> api-response
Kegagalan di mana pun -> throw AppError -> error-handler.middleware -> JSON error seragam
```

### 3.2 Aturan dependensi antar layer (dipaksa lewat ESLint `no-restricted-imports`)

| Layer | Boleh meng-import | DILARANG |
|---|---|---|
| `routes` | middlewares, validators, controllers | services, repositories |
| `controllers` | services, utils | repositories, integrations, `pg`, `axios`, SQL |
| `services` | repositories, integrations, `calculators`, utils, config/constants | `req`/`res`, Express, Joi |
| `calculators` | utils murni saja | DB, HTTP, `process.env`, tanggal sistem (terima `asOfDate` sebagai argumen) |
| `repositories` | `config/db`, utils | services, logika bisnis, rumus |
| `integrations` | `config/env`, utils | repositories, DB |

### 3.3 `config/`

| File | Isi |
|---|---|
| `env.js` | Validasi env dengan Joi; proses berhenti saat env wajib hilang. Variabel: `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `AI_SERVICE_URL`, `AI_SERVICE_API_KEY`, `AI_SERVICE_MODE`, `AI_PREDICT_TIMEOUT_MS`, `AI_SCAN_TIMEOUT_MS`, `CORS_ORIGINS`, `PORT`. **Tidak ada `GEMINI_API_KEY` di sini.** |
| `db.js` | `pg.Pool` dengan SSL Neon, `query()`, `withTransaction(fn)` (BEGIN/COMMIT/ROLLBACK). |
| `constants.js` | `ITEM_CATEGORY_MVP='ayam'`, `TIMEZONE='Asia/Jakarta'`, `FORECAST_HISTORY_DAYS=30`, `FALLBACK_OPEN_DAYS=7`, `DEFAULT_HORIZON_DAYS`, `MAX_HORIZON_DAYS=7`, `MAX_RECEIPT_BYTES=5*1024*1024`, `SHIFTS=[1,2]`, enum sumber/status. |
| `cors.js`, `logger.js` | Allowlist origin; pino + redaksi `authorization`. |

### 3.4 `routes/`

Satu file per resource. Tidak ada logika. Contoh pola:

```js
router.post('/', auth, validate(stockInSchema.create), stockInController.create);
```

Semua router, kecuali `health` dan `POST /auth/login`, dipasang di belakang `auth.middleware`.

### 3.5 `middlewares/`

| File | Tugas |
|---|---|
| `auth.middleware.js` | Ambil Bearer token, verifikasi JWT, set `req.user`; gagal -> `401 UNAUTHENTICATED` / `TOKEN_EXPIRED`. |
| `validate.middleware.js` | Terima `{body, query, params}` Joi; `abortEarly:false`, `stripUnknown:true`; hasilkan `400 VALIDATION_ERROR` dengan `details[]` per kolom (memenuhi "pesan di kolom terkait"). |
| `upload-image.middleware.js` | multer memory storage, batas 5 MB, MIME jpeg/png/webp; selain itu `400 FILE_TOO_LARGE` / `UNSUPPORTED_FILE_TYPE`. |
| `rate-limit.middleware.js` | Pembatas pada `/auth/login`, `/receipts/scan`, `/recommendations/purchase` (melindungi kuota Gemini free tier). |
| `error-handler.middleware.js` | Memetakan `AppError`, galat Joi, multer, `pg` (mis. kode 23xxx), dan Axios ke format error tunggal. Tidak membocorkan stack trace di production. |

### 3.6 `validators/`

Joi hanya hidup di sini (dan `config/env.js`). Aturan kunci:

- `quantity`: `Joi.number().integer().min(1).required()` (menolak kosong, 0, negatif, huruf, desimal).
- `entry_date` / `usage_date` / `opname_date`: tidak boleh lebih dari hari ini (WIB).
- `stock-in.create`: `items[]` minimal 1, tiap baris `{item_id, quantity, total_price>=0}`, `source` ∈ `manual|scan_nota`, `ai_log_id` hanya boleh bila `source=scan_nota`.
- `opname.create`: `physical_stock` integer `>=0` **wajib** (kolom kosong ditolak).
- `recommendation.query`: `horizon_days` integer 1..`MAX_HORIZON_DAYS`.

### 3.7 `controllers/`

Maksimal ±15 baris per handler: `const result = await service.x(req.user, req.body); return created(res, result);`. Tidak ada `if` bisnis, tidak ada SQL.

### 3.8 `services/` + `calculators/`: tempat logika bisnis yang diminta

| Kebutuhan bisnis | File | Perilaku |
|---|---|---|
| **Sisa stok** (W10) | `calculators/stock-balance.calculator.js` + `stock-balance.service.js` | `sisa = stok_awal + Σmasuk − Σkeluar` per potongan; total = jumlah semua potongan. Service mengambil agregat dari repository, calculator yang menghitung. |
| **Tolak stok keluar melebihi sisa** (W9) | `stock-out.service.js` | Dalam satu transaksi DB (kunci baris `items`), hitung sisa terkini; bila `qty > sisa` lempar `400 INSUFFICIENT_STOCK` dengan `details.current_stock`. |
| **Pemicu peringatan safety stock DS** (W10) | `threshold.service.js` + `calculators/stock-alert.calculator.js` + `stock-alert.service.js` | Ambang efektif = override manual bila ada, selain itu `ds_safety_stock_parameter.safety_stock_rekomendasi` (total 100; 23/22/23/21/13/10). Peringatan aktif bila `sisa < ambang` (benar-benar di bawah). |
| **Stock opname** (W10) | `calculators/opname-diff.calculator.js` + `opname.service.js` | `selisih = fisik − sistem`; `0` -> `balance`, selain itu `tidak_balance`. Snapshot `system_stock` disimpan. Opname **tidak mengubah** stok sistem. |
| **Riwayat pemakaian 30 hari + rata-rata 7 hari buka** | `usage-history.service.js` + `calculators/usage-average.calculator.js` | Membaca view `v_daily_usage_unified`. Hari buka = pemakaian > 0. |
| **Rekomendasi jumlah beli** (W11) | `calculators/purchase-recommendation.calculator.js` | `MAX(0, ceil(Σprediksi_horizon + safety_stock_total − sisa_stok_total))`. Fungsi murni; angka dapat dicocokkan dengan hitungan manual. |
| **Integrasi forecasting FastAPI + fallback 7 hari saat AI down** | `recommendation.service.js` | Urutan: (1) susun `history_30d`; (2) panggil `integrations.ai.predict`; (3) sukses -> `source='forecast'`; (4) timeout/5xx/koneksi/422 -> `fallback_avg_7d × jumlah_hari_buka_dalam_horizon` masuk ke **rumus yang sama**, `source='fallback_7d'`, sertakan `warning`; (5) simpan ke `purchase_recommendations` dan `ai_request_logs`. Endpoint tetap `200`. |
| **Integrasi scan nota Gemini** (W6/W7 sisi FS) | `receipt-scan.service.js` + `calculators/receipt-item-matcher.js` | Kirim gambar ke `ai-service`; hasil JSON dinormalisasi: nama dicocokkan ke 6 potongan, **item non-ayam dibuang**, qty/harga divalidasi. Mengembalikan **draf**; stok baru tersimpan lewat `POST /stock-in` setelah koordinator konfirmasi. Semua hasil (sukses/gagal) dicatat via `ai-log.service.js`. |
| **Komparasi file D'Retail** (T2) | `dretail-import.service.js`, `menu-mapping.service.js`, `dretail-reconciliation.service.js`, `calculators/dretail-reconcile.calculator.js` | Impor file ekspor (bukan API), ubah porsi menu -> potong lewat `menu_chicken_mapping`, bandingkan dengan `stock_out` pada tanggal yang sama; hasil `{dapur, kasir, selisih, status}`. |

### 3.9 `repositories/` (lapisan Model)

Dipilih `repositories/` (SQL `pg` terparameter, tanpa ORM) karena skema DS sudah berupa SQL mentah dan tim perlu kontrol penuh atas query `ds_*`. "View" pada MVC adalah JSON dari `api-response`. Aturan: tanpa logika bisnis, tanpa string-concat SQL, setiap fungsi menerima `client` opsional agar bisa ikut transaksi.

Dua repository DS bersifat **read-only** dan membawa guard:

- `ds-safety-stock.repository.js`: `SELECT` dari `ds_safety_stock_parameter`.
- `ds-usage.repository.js`: hanya kolom `tanggal, pemakaian_ayam`; **dilarang** menyentuh `pemakaian_aktual_fisik` (sentinel -1).

### 3.10 `integrations/`

`ai-service.client.js` menyediakan `predict(payload)`, `scanReceipt(file)`, `health()`. Fitur wajib: timeout dari env, header `X-API-Key`, retry satu kali **hanya** untuk scan nota (sesuai Project Plan), tidak ada retry untuk `predict` (agar fallback cepat). `ai-error.mapper.js` memetakan: timeout -> `504 AI_SERVICE_TIMEOUT`; 429 -> `429 AI_QUOTA_EXCEEDED`; 5xx/ECONNREFUSED -> `503 AI_SERVICE_UNAVAILABLE`; 422 -> `422 RECEIPT_UNREADABLE` / `502 AI_BAD_REQUEST`.

> `integrations/` adalah satu-satunya penambahan di luar daftar layer yang Anda tetapkan, agar Axios tidak bocor ke `services/` dan mudah di-mock (`AI_SERVICE_MODE=mock` dipakai selama W8–W10 saat FastAPI belum online).

### 3.11 `utils/`, `db/`, `scripts/`, `tests/`

- `utils/`: `AppError`, helper respons, `asyncHandler`, helper tanggal WIB (semua perbandingan "hari ini" lewat sini), paginasi, hash/metadata file.
- `db/migrations/`: tabel aplikasi saja, dijalankan dengan `node-pg-migrate`. Tabel `ds_*` **tidak** dimigrasikan di sini.
- `scripts/load-ds-data.js`: menjalankan `../../data-science/sql/01_schema_postgresql.sql` lalu `02_seed_data_postgresql.sql`; aman dijalankan ulang.
- `tests/unit/calculators/`: kasus dari Project Plan Bagian F (lihat §4).

---

## 4. Skenario uji Project Plan yang wajib menjadi test otomatis

| Fitur | Input | Ekspektasi |
|---|---|---|
| Stok masuk (W9) | 50 potong, Rp750.000 | tersimpan; sisa +50. Input kosong/0/negatif/huruf/tanggal masa depan -> `400` dengan pesan per kolom |
| Stok keluar (W9) | sisa 50, keluar 30, lalu 60 | sisa 20; 60 ditolak `INSUFFICIENT_STOCK` berisi sisa terkini |
| Sisa stok (W10) | awal 20, masuk 50, keluar 30 dan 25 | sisa **15**; riwayat urut waktu input |
| Opname (W10) | sistem 15; fisik 13 / 15 / kosong | `−2 tidak_balance` / `balance` / ditolak |
| Peringatan (W10) | min 20; sisa 25, keluar 10 -> 15 | peringatan muncul di 15; tidak muncul saat masih di atas ambang |
| Rekomendasi (W11) | angka manual vs API; lalu AI dimatikan | angka sama; saat AI mati: pesan + `source='fallback_7d'` |
| API (W8) | body kosong, tipe salah, token tidak valid | `400` / `401`; rute tak dikenal `404`; sukses `201` |
| Login (W8) | kata sandi salah; akses tanpa token | pesan salah sandi (`401`); `401` |

---

## 5. Pemenuhan Checklist Tech Stack (Full-Stack)

| Butir checklist | Wujud di struktur |
|---|---|
| FE & BE terpisah (decoupled), networking call | `web-client/` dan `core-api/` terpisah; hanya HTTP |
| Vite | `web-client/vite.config.js` |
| Express + `/api/v1/resource` | `routes/index.js` memasang prefix `/api/v1` |
| CSS framework + UI component modern | Tailwind + shadcn/ui di `web-client/` |
| Axios | `web-client/src/api/http.client.js` dan `core-api/src/integrations/ai-service.client.js` |
| Data persisten | PostgreSQL Neon (`db/migrations`) |
| Gen AI lewat Backend, bukan FE | `receipts/scan` di `core-api`; FE tanpa kunci; Gemini hanya di `ai-service` |
| Hasil DS tampil di fitur relevan | `threshold.service` + `usage-history.service` memakai tabel `ds_*` |
| Riwayat Gen AI tersimpan di DB | tabel `ai_request_logs` |
| Joi schema validation | `validators/` |
| Penanganan kegagalan app & layanan AI | `error-handler.middleware` + `ai-error.mapper` + fallback 7 hari |
| Git & GitHub | `.github/` (CI, CODEOWNERS, PR template) |
| Kontrak API disepakati sebelum dev | `core-api/contracts/` |
| Deploy free tier | Vercel (FE), host free-tier (BE, **belum ditentukan**), Neon (DB) |

---

## 6. Yang SENGAJA tidak ada di struktur (guard scope)

| Tidak ada | Sumber larangan | Cara struktur menegakkannya |
|---|---|---|
| Client/endpoint API langsung ke D'Retail | Project Plan "Yang tidak dikerjakan" + Use Case | T2 hanya `POST /dretail/uploads` (file). Tidak ada `dretail.client.js`. |
| Multi-role / manajemen pengguna | Project Plan | Tabel `users` tanpa kolom role; tidak ada route register; akun dibuat via `scripts/create-coordinator.js`. |
| Bahan selain ayam | Project Plan + Use Case | `items.category` di-`CHECK (category='ayam')`; tidak ada endpoint tambah bahan; query `ds_pembelian_supplier` selalu `is_ayam=1`. |
| Chatbot WhatsApp / pemesanan online | Project Plan | Tidak ada modul `whatsapp/`, `orders/`. |
| HPP / laba rugi / rasio beli-vs-omzet | Project Plan | Hanya ringkasan jumlah dan nilai pembelian; tidak ada modul `finance/`/`hpp/`. |
| Gemini langsung dari `core-api` atau FE | Project Plan + Checklist | Tidak ada paket Gemini SDK di `core-api`/`web-client`. |
| Ringkasan mingguan Gemini (T4), dasbor Streamlit (T3) | Di luar cakupan Anda / milik tim lain | Tidak ada file terkait di `core-api`. |

---

## 7. Hal yang masih perlu dikonfirmasi (jangan ditebak saat coding)

1. **Horizon rekomendasi** (`horizon_days` default). Draf: 1 hari (pesan 16.00, tiba H+1 10.00–12.00). Sepakati dengan Alvito/Glenferdinza.
2. **Aturan pembulatan** rekomendasi. Draf: dibulatkan ke atas ke potong utuh, tanpa konversi ekor.
3. **Penanganan celah riwayat** (tanggal tanpa data, mis. 2–5 Des 2026) di `history_30d`. Draf: Minggu = 0, tanggal lain dikirim `pemakaian_ayam: null` + `is_missing: true`, dan ai-service mengisinya dengan rata-rata 7 hari buka.
4. **Kontrak final `ai-service.openapi.yaml`** (field, kode error, header auth) menunggu persetujuan tim Next-Gen AI.
5. **Host Express** free tier (Render/Railway/Koyeb): belum ditetapkan di Project Plan; keputusan Alfin (W12).
6. **Format file Sales by Item D'Retail** dan **daftar konversi menu -> potong**: dibutuhkan sebelum T2.
7. **Edit/hapus transaksi**: draf MVP **append-only** (tidak ada PUT/DELETE) agar catatan dapat diaudit; konfirmasi ke koordinator.
