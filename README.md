# StokSarjana (Tim A26-CS281)

Aplikasi web pengendalian stok dan pembelian ayam untuk Ayam Geprek Sarjana (Kopma UNY), program Asah 2026.

## Peta monorepo

| Folder | Isi | Pemilik |
|---|---|---|
| `ai-fullstack/core-api/` | REST API Express `/api/v1` + PostgreSQL Neon | Alfin, Naufal |
| `ai-fullstack/web-client/` | React + Vite + Tailwind + shadcn/ui | Naufal, Alfin |
| `data-science/` | Dataset bersih, SQL `ds_*`, safety stock, dasbor Streamlit | Anggara, Afzaal |
| `ai-service/` | FastAPI (forecasting + scan nota Gemini), placeholder | Alvito, Glenferdinza |
| `docs/` | Dokumentasi lintas service | Seluruh tim |

Acuan eksekusi: `.antigravityrules` (aturan, skema, kontrak, fase) dan `ARTIFACT-1_Struktur-Folder-StokSarjana.md` (pohon folder).

## Mulai cepat

1. `git init` lalu commit awal.
2. Buka folder ini di Antigravity; `.antigravityrules` terbaca otomatis dari root.
3. Jalankan **Fase P0** dari bagian 12 `.antigravityrules` (scaffold `core-api`).
4. Jangan pernah commit `.env` atau folder `Data Mentah AGS/`.
