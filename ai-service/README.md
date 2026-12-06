# ai-service (StokSarjana — Tim Next-Gen AI: W5, W6, W7)

Layanan FastAPI untuk:
1. **Forecasting pemakaian ayam harian (`POST /predict`)** menggunakan 21 fitur aman bebas *data leakage* dari dataset Data Science (`pemakaian_ayam_harian.csv`).
2. **Scan nota pembelian (`POST /scan-receipt`)** dengan arsitektur multi-provider (`groq`, `gemini`, `huggingface`), rotasi API key cadangan, dan auto-fallback.
3. **Health check (`GET /health`)** untuk monitoring status model dan provider Vision.

## Menjalankan Secara Lokal

```bash
cd ai-service
python -m venv .venv
# Windows: .venv\Scripts\activate  |  Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # isi AI_SERVICE_API_KEY & GROQ_API_KEYS / GEMINI_API_KEYS
```

### 1. Training Model Forecasting (W5)
```bash
python training/train_forecast.py
```
Menghasilkan artefak model terbaik di `artifacts/forecast_model.joblib`.

### 2. Menjalankan Server FastAPI (W7)
```bash
uvicorn app.main:app --reload --port 8000
```
Dokumentasi interaktif Swagger tersedia di `http://localhost:8000/docs`.

### 3. Menjalankan Automated Tests
```bash
pytest -v
```
