# Kontrak Lintas Divisi — StokSarjana (`core-api`)

Folder ini menjadi sumber kebenaran (*single source of truth*) kontrak komunikasi lintas divisi pada monorepo StokSarjana (Tim A26-CS281):

| Berkas | Cakupan | Pihak Terkait | Status |
|---|---|---|---|
| `core-api.openapi.yaml` | Kontrak REST API `/api/v1` antara `web-client` dan `core-api` | AI Full-Stack (Alfin & Naufal) | **Final MVP (W8–W14)** |
| `ai-service.openapi.yaml` | Kontrak HTTP antara `core-api` dan `ai-service` (FastAPI) | AI Full-Stack & Next-Gen AI (Alvito & Glenferdinza) | **Final — Disetujui** |
| `data-science-handoff.md` | Tabel/kolom DS yang dikonsumsi `core-api` + aturan keras (sentinel `-1`, `is_ayam = 1`) | AI Full-Stack & Data Science (Anggara & Afzaal) | **Final — Terverifikasi** |
| `error-codes.md` | Katalog kode error & HTTP status standar `/api/v1` | Seluruh tim | **Final MVP** |
| `mocks/*.json` | Payload tiruan untuk mode `AI_SERVICE_MODE=mock` & pengujian otomatis | AI Full-Stack | **Aktif** |

## Aturan Perubahan Kontrak
1. `core-api` tidak mengubah bentuk request/response atau kode error secara sepihak.
2. Setiap perubahan kontrak wajib menyinkronkan berkas OpenAPI terkait, mock JSON, dan pengujian otomatis di `tests/`.
