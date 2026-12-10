# Kontrak API `ai-service`

- **Spesifikasi OpenAPI Live (FastAPI):** `ai-service/openapi.json` (dapat juga dicoba langsung via Swagger UI di `GET /docs`).
- **Kontrak Lintas Divisi (`core-api` ↔ `ai-service`):** `ai-fullstack/core-api/contracts/ai-service.openapi.yaml` (dan `.antigravityrules` bagian 7.4).

## Ringkasan Endpoint

| Method | Path | Auth | Fungsi |
|---|---|---|---|
| `GET` | `/health` | Publik | Status layanan, model forecasting, dan provider Vision terkonfigurasi |
| `POST` | `/predict` | `X-API-Key` | Prediksi pemakaian ayam harian (`horizon_days` 1–7) |
| `POST` | `/scan-receipt` | `X-API-Key` | Ekstraksi JSON item nota pembelian (Gemini utama + fallback Groq/HF) |
