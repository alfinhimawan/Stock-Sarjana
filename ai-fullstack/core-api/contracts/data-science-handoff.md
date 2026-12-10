# Kontrak Serah Terima Data Science -> `core-api`

Sumber asli (READ-ONLY): `data-science/sql/01_schema_postgresql.sql` dan `data-science/sql/02_seed_data_postgresql.sql`.
Dimuat ke Neon PostgreSQL secara idempotent via `npm run db:load-ds` (**wajib dijalankan sebelum `npm run db:migrate`**).

## Tabel & View yang Dikonsumsi `core-api` (Read-Only)

| Objek DS | Jumlah Baris | Cara Pemakaian di `core-api` | Aturan Keras |
|---|---:|---|---|
| `ds_safety_stock_parameter` | 7 | Seed awal `stock_thresholds` (`002_thresholds_from_ds.sql`) & `ds-safety-stock.repository.js` | Total = `100` (`'Semua Potongan Ayam (Total)'`), per potongan = `23/22/23/21/13/10`. Jumlah rincian (`112`) tidak menggantikan total (`100`). `rop_pagi_pra_supplier` (`269`) tidak dipakai MVP. |
| `ds_pemakaian_ayam_harian` | 1.065 (`2024-01-02`..`2026-12-01`) | Digabung dengan `stock_out` aplikasi lewat view `v_daily_usage_unified` untuk `history_30d` & fallback 7 hari buka | Hanya baca kolom `tanggal` dan `pemakaian_ayam`. **DILARANG keras menyentuh `pemakaian_aktual_fisik`** (memuat sentinel `-1` pada 1.035 hari). Hari Minggu dikunci tutup (`0`). |
| `ds_pembelian_supplier` | 162 | Referensi opsional (`ds-usage.repository.js`) | **WAJIB `WHERE is_ayam = 1`** untuk mengecualikan 17 baris `Tahu`. |
| `ds_stok_potongan_harian` | 180 | Audit referensi saja | Tidak dipakai pada logika MVP. |
| `v_fallback_7hari_terakhir` | 1 | **Tidak dipakai produksi** | Hanya membaca tabel DS yang berhenti 1 Des 2026. Produksi memakai `v_daily_usage_unified`. |

## Enam Potongan Ayam Resmi (Identik dengan `items.name`)
1. `Dada Tulang` (`dada-tulang`, default SS `23`)
2. `Paha Atas` (`paha-atas`, default SS `22`)
3. `Paha Bawah` (`paha-bawah`, default SS `23`)
4. `Sayap` (`sayap`, default SS `21`)
5. `Menthok` (`menthok`, default SS `13`)
6. `Dada Lembut` (`dada-lembut`, default SS `10`)

Satuan tunggal MVP: **`potong`** (tanpa konversi ekor/pack).
