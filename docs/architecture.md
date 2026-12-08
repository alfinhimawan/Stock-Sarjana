# Arsitektur Sistem — StokSarjana (Tim A26-CS281)

## 1. Gambaran Decoupled Client-Server
```mermaid
flowchart LR
  FE["web-client (React + Vite, Vercel)"]
  API["core-api (Express.js /api/v1, Layered MVC)"]
  DB[("PostgreSQL Neon (app tables + ds_* read-only)")]
  AI["ai-service (FastAPI, HF Spaces)"]
  LLM["Vision / Gemini API (key hanya di ai-service)"]

  FE -- "HTTPS + Bearer JWT (Axios)" --> API
  API -- "pg Pool SSL + SQL terparameter" --> DB
  API -- "HTTPS + X-API-Key (Axios)" --> AI
  AI --> LLM
```

## 2. Alur Inti End-to-End (W8–W14)
1. **Autentikasi (W8):** Koordinator login lewat `POST /api/v1/auth/login` → menerima JWT minimal `{ sub, username }` tanpa multi-role.
2. **Stok Masuk & Scan Nota (W9 & W6):**
   - Manual: `POST /api/v1/stock-in` (`source: 'manual'`).
   - Scan Nota: `POST /api/v1/receipts/scan` mengirim gambar di memori (maks 5 MB, tanpa simpan ke disk) ke `ai-service /scan-receipt` → mencocokkan 6 potongan ayam resmi & membuang non-ayam → mengembalikan **draf** + `ai_log_id`. Stok baru tersimpan saat koordinator mengonfirmasi via `POST /api/v1/stock-in` (`source: 'scan_nota'`).
3. **Stok Keluar Anti-Negatif (W9):** `POST /api/v1/stock-out` dijalankan dalam `withTransaction` dengan `SELECT ... FOR UPDATE` pada `items`; menolak otomatis `400 INSUFFICIENT_STOCK` bila melebihi sisa.
4. **Sisa Stok, Peringatan DS, & Opname (W10):** `GET /api/v1/stock/balance` membandingkan saldo per 6 potongan & total terhadap ambang efektif (`stock_thresholds` default DS `100` & `23/22/23/21/13/10`, dapat diubah & di-reset). `POST /api/v1/opname` mencatat selisih fisik vs sistem tanpa mengubah stok sistem.
5. **Rekomendasi Pembelian & Fallback 7 Hari (W11):** `GET /api/v1/recommendations/purchase` menyusun `history_30d` dari `v_daily_usage_unified` → memanggil `ai-service /predict` → menghitung `MAX(0, CEIL(Σprediksi + safety_stock_total − sisa_stok_total))`. Bila `ai-service` gagal/timeout, otomatis menggunakan rata-rata 7 hari buka terakhir (`pemakaian_ayam > 0`) × hari non-Minggu horizon, tetap mengembalikan HTTP 200 dengan `source: 'fallback_7d'` dan `warning`.
